/**
 * @file NDataSynchronizer.js
 * @module @nlib/js-backend/requests/NDataSynchronizer
 * @description Moteur de synchronisation bidirectionnelle offline-first via `NNetwork`.
 * @see NObject
 * @see NIDB
 * @see NNetwork
 */

import { NObject } from '../core/NObject.js';
import { NIDB } from '../database/NIDB.js';
import NJson from '../utils/NJson.js';
import { NLog } from '../log/NLog.js';
import { NNetwork } from './NNetwork.js';

/**
 * @class NDataSynchronizer
 * @extends NObject
 * @classdesc Moteur événementiel de synchronisation bidirectionnelle (Push/Pull) offline-first pour NLib.
 *
 * @example <caption>Exemple 1 : Configuration multi-collections et application des changements via événements</caption>
 * const syncEngine = new NDataSynchronizer({ network: myNetwork });
 * syncEngine.register('clients', { endpoint: 'https://api.app.com/sync/clients' });
 * syncEngine.on('apply', async ({ collection, action, recordId, record }) => {
 *     if (action === 'delete') await myDb.delete(collection, recordId);
 *     else await myDb.put(collection, record);
 * });
 * await syncEngine.sync();
 *
 * @example <caption>Exemple 2 : Suivi explicite d'une modification locale et écoute des confirmations</caption>
 * syncEngine.on('confirmed', ({ collection, confirmed }) => console.log('Confirmés :', collection, confirmed));
 * await syncEngine.trackChange('clients', 'create', { id: 'c1', nom: 'Dupont', version: 0 });
 * await syncEngine.push('clients');
 *
 * @example <caption>Exemple 3 : Synchronisation automatique au retour en ligne</caption>
 * const autoSync = new NDataSynchronizer({
 *     network: myNetwork,
 *     autoSync: { enabled: true, onOnline: true, onLocalChange: true, interval: 60000 }
 * });
 * autoSync.register('commandes', { endpoint: 'https://api.app.com/sync/orders' });
 */
export class NDataSynchronizer extends NObject {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Instance `NNetwork` utilisée pour les échanges HTTP/HTTPS avec le serveur.
     * @type {any}
     * @private
     */
    #network = null;

    /**
     * Instance `NIndexedDB` dédiée uniquement aux métadonnées internes du moteur
     * (`outbox`, `cursors`, `conflicts`).
     * @type {NIndexedDB|null}
     * @private
     */
    #metaDb = null;

    /**
     * Repli en mémoire utilisé lorsque IndexedDB est indisponible dans l'environnement.
     * @type {{ outbox: Map<string, Object>, cursors: Map<string, any>, conflicts: Map<string, Object> }}
     * @private
     */
    #memoryFallback = {
        outbox: new Map(),
        cursors: new Map(),
        conflicts: new Map()
    };

    /**
     * Tombstones mémoire des clés supprimées lorsque la persistance IndexedDB doit être réconciliée.
     * @type {{ outbox: Set<string>, cursors: Set<string>, conflicts: Set<string> }}
     * @private
     */
    #memoryTombstones = {
        outbox: new Set(),
        cursors: new Set(),
        conflicts: new Set()
    };

    /**
     * Registre des collections configurées (`collectionId -> config`).
     * @type {Map<string, Object>}
     * @private
     */
    #collections = new Map();

    /**
     * États et compteurs individuels par collection (`collectionId -> state`).
     * @type {Map<string, Object>}
     * @private
     */
    #collectionStates = new Map();

    /**
     * Promesses de synchronisation en cours par collection pour éviter la concurrence incompatible.
     * @type {Map<string, Promise<any>>}
     * @private
     */
    #activeSyncs = new Map();

    /**
     * Verrous d'arrêt / pause par collection (`collectionId -> 'paused'|'stopped'`).
     * @type {Map<string, string>}
     * @private
     */
    #controlFlags = new Map();

    /**
     * État global du moteur (`'idle'|'syncing'|'pushing'|'pulling'|'paused'|'completed'|'error'`).
     * @type {string}
     * @private
     */
    #globalStatus = 'idle';

    /**
     * Configuration des tentatives progressives (backoff exponentiel).
     * @type {{ maxAttempts: number, baseDelayMs: number, maxDelayMs: number }}
     * @private
     */
    #retryConfig = {
        maxAttempts: 3,
        baseDelayMs: 500,
        maxDelayMs: 10000
    };

    /**
     * Adaptateur de protocole personnalisable pour les échanges Push / Pull.
     * @type {Object}
     * @private
     */
    #protocol = null;

    /**
     * Configuration du déclenchement automatique.
     * @type {{ enabled: boolean, onStart: boolean, onOnline: boolean, onLocalChange: boolean, onLocalChangeDelay: number, interval: number }}
     * @private
     */
    #autoSync = {
        enabled: false,
        onStart: false,
        onOnline: true,
        onLocalChange: false,
        onLocalChangeDelay: 1000,
        interval: 0
    };

    /**
     * Références des écouteurs et minuteurs internes pour nettoyage dans `destroy()`.
     * @type {{ onlineHandler: Function|null, intervalId: any, debounceTimers: Map<string, any> }}
     * @private
     */
    #listeners = {
        onlineHandler: null,
        intervalId: null,
        debounceTimers: new Map()
    };

    /**
     * Écouteurs `'apply'` enregistrés via `on('apply', cb)` afin de contrôler leur retour synchrone/asynchrone et exceptions.
     * @type {Set<Function>}
     * @private
     */
    #applyListeners = new Set();

    /**
     * Autorise explicitement le Pull sans écouteur `'apply'` enregistré.
     * @type {boolean}
     * @private
     */
    #allowUnappliedPull = false;

    /**
     * Indique si le moteur utilise le repli mémoire non durable au lieu d'IndexedDB.
     * @type {boolean}
     * @private
     */
    #usingMemoryFallback = false;

    /**
     * Évite la répétition du journal d'avertissement de repli mémoire.
     * @type {boolean}
     * @private
     */
    #memoryWarningLogged = false;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance de `NDataSynchronizer`.
     *
     * @constructor
     * @param {Object} [options={}] - Options de configuration du moteur de synchronisation.
     * @param {any} [options.network] - Instance `NNetwork` (par défaut `NNetwork`).
     * @param {NIndexedDB} [options.metaDb] - Base `NIndexedDB` dédiée aux métadonnées de synchronisation.
     * @param {string} [options.metaDbName='nlib_sync_meta'] - Nom de la base de métadonnées créée automatiquement si `metaDb` est omis.
     * @param {Object} [options.retry] - Politique de tentatives (`{ maxAttempts, baseDelayMs, maxDelayMs }`).
     * @param {Object} [options.protocol] - Adaptateurs de sérialisation/désérialisation (`formatPushRequest`, `parsePushResponse`, `formatPullRequest`, `parsePullResponse`).
     * @param {Object|boolean} [options.autoSync] - Configuration de la synchronisation automatique (`enabled`, `onStart`, `onOnline`, `onLocalChange`, `onLocalChangeDelay`, `interval`).
     *
     * @example <caption>Exemple 1 : Instanciation avec réseau explicite</caption>
     * const sync = new NDataSynchronizer({ network: net });
     *
     * @example <caption>Exemple 2 : Instanciation avec backoff personnalisé et auto-sync</caption>
     * const sync = new NDataSynchronizer({
     *     network: net,
     *     retry: { maxAttempts: 5, baseDelayMs: 300, maxDelayMs: 8000 },
     *     autoSync: { enabled: true, onOnline: true, interval: 30000 }
     * });
     */
    constructor(options = {}) {
        super(options);
        const opts = NJson.isPlainObject(options) ? options : {};

        this.#network = opts.network || NNetwork || null;

        if (opts.metaDb) {
            this.#metaDb = opts.metaDb;
        } else {
            const metaName = NJson.getString(opts, 'metaDbName', '').trim() || 'nlib_sync_meta';
            const prefix = `__sync__:${metaName}:`;
            this.#metaDb = {
                isAvailable: NIDB.isAvailable,
                async put(storeName, value) {
                    const pk = storeName === 'outbox'
                        ? value?.operationId
                        : (storeName === 'conflicts' ? value?.conflictId : value?.collection);
                    return NIDB.put(`${prefix}${storeName}:${pk}`, value);
                },
                async get(storeName, key) {
                    return NIDB.get(`${prefix}${storeName}:${key}`);
                },
                async delete(storeName, key) {
                    return NIDB.delete(`${prefix}${storeName}:${key}`);
                },
                async getAll(storeName) {
                    const res = await NIDB.getAll();
                    if (!res?.ok || !Array.isArray(res.data)) {
                        return res;
                    }
                    const storePrefix = `${prefix}${storeName}:`;
                    return {
                        ...res,
                        data: res.data
                            .filter((item) => item && typeof item.id === 'string' && item.id.startsWith(storePrefix))
                            .map((item) => item.data)
                    };
                },
                close() {}
            };
        }

        if (NJson.isPlainObject(opts.retry)) {
            this.#retryConfig = {
                maxAttempts: Math.max(1, NJson.getInt(opts.retry, 'maxAttempts', 3)),
                baseDelayMs: Math.max(50, NJson.getInt(opts.retry, 'baseDelayMs', 500)),
                maxDelayMs: Math.max(500, NJson.getInt(opts.retry, 'maxDelayMs', 10000))
            };
        }

        this.#protocol = this.#buildProtocol(opts.protocol);
        this.#allowUnappliedPull = NJson.getBoolean(opts, 'allowUnappliedPull', false);
        this.#usingMemoryFallback = !this.#isMetaDbAvailable();
        this.configureAutoSync(opts.autoSync);
        this.#applyAutoSyncTriggers();
    }

    // =========================================================================
    // Cycle de vie (NObject)
    // =========================================================================

    /**
     * Arrête les synchronisations en cours, détache tous les minuteurs et écouteurs,
     * ferme la base de métadonnées interne et libère les ressources de l'instance.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le synchroniseur à la fermeture de l'application</caption>
     * sync.destroy();
     * console.log(sync.isDestroyed); // true
     *
     * @example <caption>Exemple 2 : Vérifier l'arrêt après destruction</caption>
     * if (!sync.isDestroyed) {
     *     sync.destroy();
     * }
     */
    destroy() {
        this.stop();
        this.#clearAutoSyncTriggers();
        if (this.#metaDb && typeof this.#metaDb.close === 'function') {
            this.#metaDb.close();
        }
        this.#collections.clear();
        this.#collectionStates.clear();
        this.#activeSyncs.clear();
        this.#controlFlags.clear();
        this.#applyListeners.clear();
        super.destroy();
    }

    // =========================================================================
    // Événements (délégation directe à NEvent via this.event)
    // =========================================================================

    /**
     * Enregistre un écouteur sur un événement du synchroniseur
     * (`'start'`, `'progress'`, `'push'`, `'confirmed'`, `'pull'`, `'apply'`, `'conflict'`, `'error'`, `'complete'`, `'pause'`, `'resume'`).
     *
     * @param {string} eventName - Nom de l'événement.
     * @param {Function} callback - Fonction de rappel.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter les changements distants à appliquer</caption>
     * sync.on('apply', async ({ collection, action, recordId, record }) => {
     *     console.log('À enregistrer :', collection, action, recordId, record);
     * });
     *
     * @example <caption>Exemple 2 : Écouter les conflits et erreurs</caption>
     * sync.on('conflict', (ev) => console.warn('Conflit :', ev))
     *     .on('error', (ev) => console.error('Erreur :', ev));
     */
    on(eventName, callback) {
        if (eventName === 'apply' && typeof callback === 'function') {
            this.#applyListeners.add(callback);
            return this;
        }
        this.event.on(eventName, callback);
        return this;
    }

    /**
     * Supprime un ou plusieurs écouteurs d'un événement du synchroniseur.
     *
     * @param {string} [eventName] - Nom de l'événement (tous si omis).
     * @param {Function} [callback] - Fonction à retirer (toutes pour cet événement si omise).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Retirer un écouteur spécifique</caption>
     * sync.off('apply', myHandler);
     *
     * @example <caption>Exemple 2 : Retirer tous les écouteurs d'un événement</caption>
     * sync.off('error');
     */
    off(eventName, callback) {
        if (!eventName) {
            this.#applyListeners.clear();
            this.event.off();
            return this;
        }
        if (eventName === 'apply') {
            if (typeof callback === 'function') {
                this.#applyListeners.delete(callback);
            } else {
                this.#applyListeners.clear();
            }
        }
        this.event.off(eventName, callback);
        return this;
    }

    // =========================================================================
    // Enregistrement et configuration des collections
    // =========================================================================

    /**
     * Enregistre et valide une collection à synchroniser avec sa configuration dédiée.
     *
     * @param {string} collectionId - Identifiant unique de la collection.
     * @param {Object} config - Configuration de synchronisation de la collection.
     * @param {string} config.endpoint - URL ou chemin d'endpoint distant pour la synchronisation.
     * @param {string} [config.primaryKey='id'] - Nom du champ clé primaire.
     * @param {string} [config.versionField='version'] - Nom du champ portant la version de l'enregistrement.
     * @param {boolean} [config.enabled=true] - Active ou désactive la synchronisation pour cette collection.
     * @param {'serverWins'|'clientWins'|'manual'|'merge'} [config.conflictStrategy='serverWins'] - Stratégie de résolution des conflits.
     * @param {Function} [config.mergeResolver] - Fonction de fusion personnalisée `(conflict) => mergedRecord` pour `'merge'`.
     * @param {number} [config.batchSize=50] - Nombre maximal d'opérations envoyées par lot lors du Push.
     * @param {number} [config.pullLimit=100] - Nombre maximal d'enregistrements demandés par page lors du Pull.
     * @param {number} [config.maxPages=50] - Nombre maximal de pages récupérées par cycle Pull.
     * @returns {boolean} `true` si la collection est validée et enregistrée, sinon `false`.
     *
     * @example <caption>Exemple 1 : Enregistrer une collection simple</caption>
     * const ok = sync.register('clients', { endpoint: 'https://api.app.com/sync/clients' });
     *
     * @example <caption>Exemple 2 : Enregistrer avec fusion personnalisée et pagination</caption>
     * sync.register('articles', {
     *     endpoint: 'https://api.app.com/sync/articles',
     *     primaryKey: 'code',
     *     versionField: 'rev',
     *     conflictStrategy: 'merge',
     *     mergeResolver: ({ clientRecord, serverRecord }) => ({ ...serverRecord, ...clientRecord }),
     *     batchSize: 25,
     *     pullLimit: 50
     * });
     */
    register(collectionId, config = {}) {
        if (typeof collectionId !== 'string' || !collectionId.trim()) {
            NLog?.warn?.('NDataSynchronizer.register: Identifiant de collection invalide.', { collectionId });
            return false;
        }

        const id = collectionId.trim();
        const cfg = NJson.isPlainObject(config) ? config : {};

        const endpoint = NJson.getString(cfg, 'endpoint', '').trim();
        if (!endpoint) {
            NLog?.warn?.(`NDataSynchronizer.register: Endpoint requis pour la collection "${id}".`);
            return false;
        }
        if (endpoint.startsWith('http://') && !endpoint.startsWith('http://localhost') && !endpoint.startsWith('http://127.0.0.1')) {
            NLog?.warn?.(`NDataSynchronizer.register: Il est recommandé d'utiliser HTTPS pour "${id}".`, { endpoint });
        }

        const allowedStrategies = ['serverWins', 'clientWins', 'manual', 'merge'];
        const conflictStrategy = NJson.getString(cfg, 'conflictStrategy', 'serverWins') || 'serverWins';
        if (!allowedStrategies.includes(conflictStrategy)) {
            NLog?.warn?.(`NDataSynchronizer.register: Stratégie de conflit invalide "${conflictStrategy}" pour "${id}".`);
            return false;
        }

        const normalized = {
            id,
            endpoint,
            primaryKey: NJson.getString(cfg, 'primaryKey', '').trim() || 'id',
            versionField: NJson.getString(cfg, 'versionField', '').trim() || 'version',
            enabled: NJson.getBoolean(cfg, 'enabled', true),
            conflictStrategy,
            mergeResolver: typeof cfg.mergeResolver === 'function' ? cfg.mergeResolver : null,
            batchSize: Math.max(1, NJson.getInt(cfg, 'batchSize', 50)),
            pullLimit: Math.max(1, NJson.getInt(cfg, 'pullLimit', 100)),
            maxPages: Math.max(1, NJson.getInt(cfg, 'maxPages', 50))
        };

        this.#collections.set(id, normalized);

        if (!this.#collectionStates.has(id)) {
            this.#collectionStates.set(id, this.#createInitialCollectionState(id));
        }

        return true;
    }

    /**
     * Désenregistre une collection et annule son minuteur automatique éventuel.
     *
     * @param {string} collectionId - Identifiant de la collection à retirer.
     * @returns {boolean} `true` si la collection existait et a été retirée, sinon `false`.
     *
     * @example <caption>Exemple 1 : Retirer une collection</caption>
     * const removed = sync.unregister('clients');
     *
     * @example <caption>Exemple 2 : Retirer une collection inexistante</caption>
     * console.log(sync.unregister('inconnue')); // false
     */
    unregister(collectionId) {
        if (typeof collectionId !== 'string' || !collectionId.trim()) {
            return false;
        }
        const id = collectionId.trim();
        const timer = this.#listeners.debounceTimers.get(id);
        if (timer) {
            clearTimeout(timer);
            this.#listeners.debounceTimers.delete(id);
        }
        this.#controlFlags.delete(id);
        this.#collectionStates.delete(id);
        return this.#collections.delete(id);
    }

    /**
     * Met à jour la configuration du déclenchement automatique de la synchronisation.
     *
     * @param {Object|boolean} [autoSyncOptions={}] - Paramètres de déclenchement automatique.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Activer la synchronisation automatique périodique</caption>
     * sync.configureAutoSync({ enabled: true, interval: 60000, onOnline: true });
     *
     * @example <caption>Exemple 2 : Désactiver la synchronisation automatique</caption>
     * sync.configureAutoSync(false);
     */
    configureAutoSync(autoSyncOptions = {}) {
        if (typeof autoSyncOptions === 'boolean') {
            this.#autoSync.enabled = autoSyncOptions;
        } else if (NJson.isPlainObject(autoSyncOptions)) {
            this.#autoSync = {
                enabled: NJson.getBoolean(autoSyncOptions, 'enabled', this.#autoSync.enabled),
                onStart: NJson.getBoolean(autoSyncOptions, 'onStart', this.#autoSync.onStart),
                onOnline: NJson.getBoolean(autoSyncOptions, 'onOnline', this.#autoSync.onOnline),
                onLocalChange: NJson.getBoolean(autoSyncOptions, 'onLocalChange', this.#autoSync.onLocalChange),
                onLocalChangeDelay: Math.max(100, NJson.getInt(autoSyncOptions, 'onLocalChangeDelay', this.#autoSync.onLocalChangeDelay)),
                interval: Math.max(0, NJson.getInt(autoSyncOptions, 'interval', this.#autoSync.interval))
            };
        }

        if (!this.isDestroyed) {
            this.#clearAutoSyncTriggers();
            this.#applyAutoSyncTriggers();
        }
        return this;
    }

    // =========================================================================
    // Suivi des modifications locales
    // =========================================================================

    /**
     * Enregistre une modification locale dans la file d'attente persistante (`outbox`).
     *
     * @param {string} collectionId - Identifiant de la collection concernée.
     * @param {'create'|'update'|'delete'} action - Type de modification locale.
     * @param {Object|string|number} recordOrKey - Enregistrement complet ou identifiant (pour `'delete'`).
     * @param {Object} [options={}] - Options complémentaires (`baseVersion`, `operationId`, `force`).
     * @returns {Promise<Object|null>} L'opération créée et persistée, ou `null` si invalide.
     *
     * @example <caption>Exemple 1 : Enregistrer une création locale</caption>
     * await sync.trackChange('clients', 'create', { id: 'c1', nom: 'Dupont', version: 0 });
     *
     * @example <caption>Exemple 2 : Enregistrer une suppression locale</caption>
     * await sync.trackChange('clients', 'delete', 'c1', { baseVersion: 2 });
     */
    async trackChange(collectionId, action, recordOrKey, options = {}) {
        const col = this.#collections.get(collectionId);
        if (!col || !col.enabled) {
            return null;
        }

        const normalizedAction = this.#normalizeAction(action);
        if (!normalizedAction) {
            return null;
        }

        const recordId = (recordOrKey && typeof recordOrKey === 'object')
            ? recordOrKey[col.primaryKey]
            : recordOrKey;

        if (recordId === undefined || recordId === null || recordId === '') {
            return null;
        }

        const opts = NJson.isPlainObject(options) ? options : {};
        const baseVersion = opts.baseVersion ?? (
            NJson.isPlainObject(recordOrKey) ? (recordOrKey[col.versionField] ?? null) : null
        );

        const operation = {
            operationId: opts.operationId || this.#generateUuid(),
            collection: col.id,
            action: normalizedAction,
            recordId,
            data: (normalizedAction !== 'delete' && NJson.isPlainObject(recordOrKey)) ? { ...recordOrKey } : null,
            baseVersion,
            force: NJson.getBoolean(opts, 'force', false),
            createdAt: Date.now(),
            attempts: 0,
            lastError: null
        };

        const saved = await this.#metaPut('outbox', operation);
        if (!saved) {
            return null;
        }

        await this.#refreshPendingCount(col.id);

        if (this.#autoSync.enabled && this.#autoSync.onLocalChange) {
            this.#scheduleLocalChangeSync(col.id);
        }

        return operation;
    }

    // =========================================================================
    // Synchronisation bidirectionnelle (Sync, Push, Pull)
    // =========================================================================

    /**
     * Exécute une synchronisation bidirectionnelle complète (Push puis Pull)
     * sur une collection spécifique ou sur toutes les collections activées.
     * Empêche les exécutions concurrentes incompatibles sur la même collection.
     *
     * @param {string|null} [collectionId=null] - Identifiant de la collection ciblée, ou `null` pour toutes.
     * @param {Object} [options={}] - Options d'exécution (`direction: 'both'|'push'|'pull'`).
     * @returns {Promise<Object>} Résumé d'exécution global ou de la collection ciblée.
     *
     * @example <caption>Exemple 1 : Synchroniser toutes les collections enregistrées</caption>
     * const report = await sync.sync();
     * console.log(report.ok, report.results);
     *
     * @example <caption>Exemple 2 : Synchroniser uniquement la collection 'clients'</caption>
     * const clientReport = await sync.sync('clients');
     * console.log(clientReport.pushed, clientReport.pulled);
     */
    async sync(collectionId = null, options = {}) {
        if (this.isDestroyed) {
            return { ok: false, status: 'destroyed', results: {} };
        }

        if (collectionId) {
            return await this.#syncSingleCollection(collectionId, options);
        }

        const ids = Array.from(this.#collections.keys()).filter((id) => this.#collections.get(id)?.enabled);
        this.#globalStatus = 'syncing';
        this.event.emit('start', { scope: 'all', collections: ids });

        const results = {};
        let allOk = true;

        for (const id of ids) {
            if (this.#controlFlags.get('*') === 'stopped' || this.#controlFlags.get('*') === 'paused') {
                break;
            }
            const res = await this.#syncSingleCollection(id, options);
            results[id] = res;
            if (!res.ok && res.status !== 'paused') {
                allOk = false;
            }
        }

        this.#globalStatus = this.#resolveGlobalStatusFromCollections();
        const summary = { ok: allOk, status: this.#globalStatus, results };
        this.event.emit('complete', summary);
        return summary;
    }

    /**
     * Exécute uniquement la phase Push (envoi des opérations locales en attente vers le serveur).
     *
     * @param {string|null} [collectionId=null] - Collection ciblée ou `null` pour toutes.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<Object>} Résultat de la phase Push.
     *
     * @example <caption>Exemple 1 : Envoyer les modifications locales de toutes les collections</caption>
     * const pushRes = await sync.push();
     *
     * @example <caption>Exemple 2 : Envoyer uniquement les modifications de 'clients'</caption>
     * const pushClients = await sync.push('clients');
     */
    async push(collectionId = null, options = {}) {
        return await this.sync(collectionId, { ...options, direction: 'push' });
    }

    /**
     * Exécute uniquement la phase Pull (récupération des changements distants depuis le dernier curseur).
     *
     * @param {string|null} [collectionId=null] - Collection ciblée ou `null` pour toutes.
     * @param {Object} [options={}] - Options complémentaires.
     * @returns {Promise<Object>} Résultat de la phase Pull.
     *
     * @example <caption>Exemple 1 : Récupérer les changements distants de toutes les collections</caption>
     * const pullRes = await sync.pull();
     *
     * @example <caption>Exemple 2 : Récupérer uniquement les changements de 'produits'</caption>
     * const pullProducts = await sync.pull('produits');
     */
    async pull(collectionId = null, options = {}) {
        return await this.sync(collectionId, { ...options, direction: 'pull' });
    }

    // =========================================================================
    // Contrôle d'exécution (Pause, Resume, Stop) et Statuts
    // =========================================================================

    /**
     * Met en pause la synchronisation d'une collection ou de l'ensemble du moteur.
     *
     * @param {string|null} [collectionId=null] - Collection ciblée ou `null` pour toutes.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Mettre en pause toutes les synchronisations</caption>
     * sync.pause();
     *
     * @example <caption>Exemple 2 : Mettre en pause une collection spécifique</caption>
     * sync.pause('produits');
     */
    pause(collectionId = null) {
        const key = collectionId || '*';
        this.#controlFlags.set(key, 'paused');

        if (collectionId) {
            const st = this.#collectionStates.get(collectionId);
            if (st) st.status = 'paused';
        } else {
            this.#globalStatus = 'paused';
            for (const st of this.#collectionStates.values()) {
                st.status = 'paused';
            }
        }

        this.event.emit('pause', { collection: collectionId || null });
        return this;
    }

    /**
     * Reprend la synchronisation après une mise en pause et relance `sync()`.
     *
     * @param {string|null} [collectionId=null] - Collection ciblée ou `null` pour toutes.
     * @returns {Promise<Object>} Résultat de la reprise de synchronisation.
     *
     * @example <caption>Exemple 1 : Reprendre toutes les synchronisations</caption>
     * await sync.resume();
     *
     * @example <caption>Exemple 2 : Reprendre une collection spécifique</caption>
     * await sync.resume('produits');
     */
    async resume(collectionId = null) {
        if (collectionId) {
            this.#controlFlags.delete(collectionId);
            const st = this.#collectionStates.get(collectionId);
            if (st && st.status === 'paused') st.status = 'idle';
        } else {
            this.#controlFlags.clear();
            this.#globalStatus = 'idle';
            for (const st of this.#collectionStates.values()) {
                if (st.status === 'paused') st.status = 'idle';
            }
        }

        this.event.emit('resume', { collection: collectionId || null });
        return await this.sync(collectionId);
    }

    /**
     * Interrompt la synchronisation en cours sans supprimer les opérations en attente.
     *
     * @param {string|null} [collectionId=null] - Collection ciblée ou `null` pour toutes.
     * @returns {this} L'instance courante.
     *
     * @example <caption>Exemple 1 : Arrêter toute synchronisation en cours</caption>
     * sync.stop();
     *
     * @example <caption>Exemple 2 : Arrêter la synchronisation d'une collection</caption>
     * sync.stop('clients');
     */
    stop(collectionId = null) {
        const key = collectionId || '*';
        this.#controlFlags.set(key, 'stopped');

        if (collectionId) {
            const st = this.#collectionStates.get(collectionId);
            if (st) st.status = 'idle';
        } else {
            this.#globalStatus = 'idle';
            for (const st of this.#collectionStates.values()) {
                st.status = 'idle';
            }
        }
        return this;
    }

    /**
     * Retourne l'état global et les statistiques agrégées de toutes les collections.
     *
     * @returns {Object} Statut global et détail par collection.
     *
     * @example <caption>Exemple 1 : Consulter le statut global</caption>
     * const status = sync.getStatus();
     * console.log(status.status, status.pendingCount);
     *
     * @example <caption>Exemple 2 : Inspecter le nombre de conflits non résolus</caption>
     * console.log(sync.getStatus().conflictCount);
     */
    getStatus() {
        const collections = {};
        let pendingCount = 0;
        let sentCount = 0;
        let receivedCount = 0;
        let confirmedCount = 0;
        let conflictCount = 0;
        let errorCount = 0;

        for (const [id, st] of this.#collectionStates.entries()) {
            collections[id] = { ...st };
            pendingCount += st.pendingCount;
            sentCount += st.sentCount;
            receivedCount += st.receivedCount;
            confirmedCount += st.confirmedCount;
            conflictCount += st.conflictCount;
            errorCount += st.errorCount;
        }

        return {
            status: this.#globalStatus,
            isSyncing: this.#activeSyncs.size > 0,
            isPersistent: !this.#usingMemoryFallback,
            persistenceMode: this.#usingMemoryFallback ? 'memory' : 'indexeddb',
            autoSync: { ...this.#autoSync },
            pendingCount,
            sentCount,
            receivedCount,
            confirmedCount,
            conflictCount,
            errorCount,
            collections
        };
    }

    /**
     * Retourne l'état détaillé et les compteurs d'une collection enregistrée.
     *
     * @param {string} collectionId - Identifiant de la collection.
     * @returns {Object|null} État de la collection, ou `null` si non enregistrée.
     *
     * @example <caption>Exemple 1 : Consulter l'état de 'clients'</caption>
     * const st = sync.getCollectionStatus('clients');
     * console.log(st?.status, st?.pendingCount);
     *
     * @example <caption>Exemple 2 : Vérifier le dernier curseur connu</caption>
     * console.log(sync.getCollectionStatus('clients')?.cursor);
     */
    getCollectionStatus(collectionId) {
        const st = this.#collectionStates.get(collectionId);
        return st ? { ...st } : null;
    }

    /**
     * Résout manuellement un conflit précédemment mis en attente (stratégie `'manual'`).
     * Émet `'apply'` pour que l'application applique la version retenue dans son propre stockage.
     *
     * @param {string} conflictId - Identifiant unique du conflit à résoudre.
     * @param {'serverWins'|'clientWins'|Object} resolution - Décision de résolution ou objet fusionné final.
     * @returns {Promise<boolean>} `true` si le conflit a été résolu, sinon `false`.
     *
     * @example <caption>Exemple 1 : Résoudre en choisissant la version serveur</caption>
     * await sync.resolveConflict(conflictId, 'serverWins');
     *
     * @example <caption>Exemple 2 : Résoudre en fournissant un objet fusionné personnalisé</caption>
     * await sync.resolveConflict(conflictId, { id: 'c1', nom: 'Dupont', tel: '0600000000' });
     */
    async resolveConflict(conflictId, resolution) {
        if (!conflictId) return false;

        const conflict = await this.#metaGet('conflicts', conflictId);
        if (!conflict) {
            return false;
        }

        const col = this.#collections.get(conflict.collection);
        if (!col) {
            return false;
        }

        if (resolution === 'serverWins') {
            const action = conflict.serverRecord === null ? 'delete' : 'update';
            const emittedOk = await this.#emitApply(col, {
                action,
                recordId: conflict.recordId,
                record: conflict.serverRecord,
                version: conflict.serverVersion,
                source: 'conflict-resolution'
            });
            if (!emittedOk) return false;

            if (conflict.operationId) {
                const deleted = await this.#metaDelete('outbox', conflict.operationId);
                if (!deleted) {
                    this.event.emit('error', {
                        collection: col.id,
                        phase: 'conflict-resolution',
                        code: 'OUTBOX_DELETE_FAILED',
                        operationId: conflict.operationId
                    });
                    return false;
                }
            }
        } else if (resolution === 'clientWins') {
            const enqueued = await this.#enqueueClientWin(col, conflict);
            if (!enqueued) return false;
        } else if (NJson.isPlainObject(resolution) && NJson.size(resolution) > 0) {
            const merged = {
                ...resolution,
                [col.primaryKey]: conflict.recordId,
                [col.versionField]: conflict.serverVersion ?? conflict.clientVersion
            };
            const emittedOk = await this.#emitApply(col, {
                action: 'update',
                recordId: conflict.recordId,
                record: merged,
                version: merged[col.versionField],
                source: 'conflict-resolution'
            });
            if (!emittedOk) return false;

            const newOp = await this.trackChange(col.id, 'update', merged, {
                baseVersion: merged[col.versionField],
                force: true
            });
            if (!newOp) return false;

            if (conflict.operationId && conflict.operationId !== newOp.operationId) {
                const deleted = await this.#metaDelete('outbox', conflict.operationId);
                if (!deleted) {
                    this.event.emit('error', {
                        collection: col.id,
                        phase: 'conflict-resolution',
                        code: 'OUTBOX_DELETE_FAILED',
                        operationId: conflict.operationId
                    });
                    return false;
                }
            }
        } else {
            return false;
        }

        const conflictDeleted = await this.#metaDelete('conflicts', conflictId);
        if (!conflictDeleted) {
            return false;
        }
        await this.#refreshPendingCount(col.id);
        await this.#refreshConflictCount(col.id);
        return true;
    }

    // =========================================================================
    // Méthodes privées — Orchestration Push / Pull par collection
    // =========================================================================

    /**
     * Synchronise une collection unique en garantissant l'exclusion mutuelle
     * contre les exécutions concurrentes sur la même collection.
     * @private
     */
    async #syncSingleCollection(collectionId, options = {}) {
        const col = this.#collections.get(collectionId);
        if (!col || !col.enabled) {
            return { ok: false, collection: collectionId, status: 'unregistered', pushed: 0, pulled: 0 };
        }

        if (this.#activeSyncs.has(collectionId)) {
            return await this.#activeSyncs.get(collectionId);
        }

        const direction = options.direction || 'both';
        const st = this.#collectionStates.get(collectionId);

        const task = (async () => {
            this.#controlFlags.delete(collectionId);
            st.status = 'syncing';
            st.lastError = null;
            let pushed = 0;
            let pulled = 0;
            let ok = true;

            try {
                if (this.#isPausedOrStopped(collectionId)) {
                    st.status = this.#getControlFlag(collectionId) === 'paused' ? 'paused' : 'idle';
                    return { ok: false, collection: collectionId, status: st.status, pushed, pulled };
                }

                if (direction === 'both' || direction === 'push') {
                    st.status = 'pushing';
                    const pushResult = await this.#pushCollection(col, st);
                    pushed = pushResult.confirmed;
                    if (!pushResult.ok) ok = false;
                }

                if (ok && !this.#isPausedOrStopped(collectionId) && (direction === 'both' || direction === 'pull')) {
                    st.status = 'pulling';
                    const pullResult = await this.#pullCollection(col, st);
                    pulled = pullResult.applied;
                    if (!pullResult.ok) ok = false;
                }

                if (this.#isPausedOrStopped(collectionId)) {
                    st.status = this.#getControlFlag(collectionId) === 'paused' ? 'paused' : 'idle';
                    return { ok: false, collection: collectionId, status: st.status, pushed, pulled };
                }

                st.status = ok ? 'completed' : 'error';
                if (ok) {
                    st.lastSyncAt = Date.now();
                }

                this.event.emit('progress', { ...st, collection: col.id });
                return { ok, collection: col.id, status: st.status, pushed, pulled };
            } catch (err) {
                st.status = 'error';
                st.errorCount += 1;
                st.lastError = err?.message || String(err);
                this.event.emit('error', { collection: col.id, error: st.lastError });
                return { ok: false, collection: col.id, status: 'error', pushed, pulled, error: st.lastError };
            } finally {
                this.#activeSyncs.delete(collectionId);
                await this.#refreshPendingCount(col.id);
                await this.#refreshConflictCount(col.id);
            }
        })();

        this.#activeSyncs.set(collectionId, task);
        return await task;
    }

    /**
     * Exécute la phase Push par lots sur une collection.
     * @private
     */
    async #pushCollection(col, st) {
        if (!this.#isOnline()) {
            return { ok: false, confirmed: 0, offline: true };
        }

        const pendingOps = await this.#getPendingOpsForCollection(col.id);
        st.pendingCount = pendingOps.length;
        if (!pendingOps.length) {
            return { ok: true, confirmed: 0 };
        }

        let totalConfirmed = 0;

        for (let i = 0; i < pendingOps.length; i += col.batchSize) {
            if (this.#isPausedOrStopped(col.id)) {
                return { ok: false, confirmed: totalConfirmed, interrupted: true };
            }

            const batch = pendingOps.slice(i, i + col.batchSize);
            const requestBody = this.#protocol.formatPushRequest(col, batch);
            st.sentCount += batch.length;

            const netRes = await this.#sendWithRetry(() => this.#network.post(col.endpoint, requestBody, { responseType: 'json' }), col.id);
            if (!netRes || !netRes.ok) {
                for (const op of batch) {
                    op.attempts += 1;
                    op.lastError = netRes?.statusText || 'NETWORK_ERROR';
                    await this.#metaPut('outbox', op);
                }
                st.errorCount += 1;
                st.lastError = netRes?.statusText || 'Échec réseau lors du Push';
                this.event.emit('error', { collection: col.id, phase: 'push', error: st.lastError });
                return { ok: false, confirmed: totalConfirmed };
            }

            const parsed = this.#protocol.parsePushResponse(netRes.data, batch);
            const batchById = new Map(batch.map((o) => [o.operationId, o]));
            const processedOpIds = new Set();
            const seenConfirmedIds = new Set();
            const confirmedItems = [];
            const ignoredConfirmations = [];
            let rejectedCount = 0;
            let conflictErrorCount = 0;
            let persistenceErrorCount = 0;

            // 1. Confirmations individuelles strictement validées contre le lot courant
            for (const conf of parsed.confirmed) {
                let opId = null;
                let confObj = null;

                if (typeof conf === 'string') {
                    opId = conf.trim() || null;
                } else if (conf && typeof conf === 'object' && !Array.isArray(conf)) {
                    if (
                        typeof conf.operationId === 'string' &&
                        conf.operationId.trim() &&
                        conf.ok !== false &&
                        conf.accepted !== false &&
                        conf.status !== 'rejected' &&
                        conf.status !== 'failed'
                    ) {
                        opId = conf.operationId.trim();
                        confObj = conf;
                    }
                }

                if (!opId) {
                    ignoredConfirmations.push({ raw: conf, reason: 'malformed' });
                    continue;
                }

                const matchingOp = batchById.get(opId);
                if (!matchingOp) {
                    ignoredConfirmations.push({ operationId: opId, reason: 'unknown_or_foreign' });
                    continue;
                }

                if (seenConfirmedIds.has(opId) || processedOpIds.has(opId)) {
                    ignoredConfirmations.push({ operationId: opId, reason: 'duplicate' });
                    continue;
                }

                seenConfirmedIds.add(opId);
                const deleted = await this.#metaDelete('outbox', opId);
                if (!deleted) {
                    persistenceErrorCount += 1;
                    st.errorCount += 1;
                    st.lastError = `Échec de suppression dans l'outbox pour l'opération confirmée "${opId}".`;
                    this.event.emit('error', {
                        collection: col.id,
                        phase: 'push',
                        code: 'OUTBOX_DELETE_FAILED',
                        operationId: opId,
                        error: st.lastError
                    });
                    continue;
                }

                processedOpIds.add(opId);
                totalConfirmed += 1;
                st.confirmedCount += 1;

                confirmedItems.push({
                    operationId: opId,
                    recordId: matchingOp.recordId ?? confObj?.recordId ?? null,
                    action: matchingOp.action ?? null,
                    version: confObj?.version ?? null,
                    record: confObj?.record ?? null
                });
            }

            if (confirmedItems.length > 0) {
                this.event.emit('confirmed', { collection: col.id, confirmed: confirmedItems });
            }

            // 2. Conflits signalés par le serveur
            for (const conflictData of parsed.conflicts) {
                if (!conflictData || typeof conflictData !== 'object') {
                    ignoredConfirmations.push({ raw: conflictData, reason: 'malformed_conflict' });
                    continue;
                }
                const confOpId = typeof conflictData.operationId === 'string' ? conflictData.operationId.trim() : null;
                if (confOpId && (!batchById.has(confOpId) || processedOpIds.has(confOpId) || seenConfirmedIds.has(confOpId))) {
                    ignoredConfirmations.push({ operationId: confOpId, reason: 'foreign_or_duplicate_conflict' });
                    continue;
                }
                const matchingOp = confOpId ? batchById.get(confOpId) : null;
                const resolvedOk = await this.#handleConflict(col, st, {
                    operationId: confOpId,
                    recordId: conflictData.recordId ?? matchingOp?.recordId,
                    clientVersion: conflictData.clientVersion ?? matchingOp?.baseVersion ?? null,
                    serverVersion: conflictData.serverVersion ?? null,
                    clientRecord: matchingOp?.data || null,
                    serverRecord: conflictData.serverRecord ?? null
                });
                if (resolvedOk) {
                    if (confOpId) {
                        processedOpIds.add(confOpId);
                    }
                } else {
                    conflictErrorCount += 1;
                    st.errorCount += 1;
                }
            }

            // 3. Opérations explicitement rejetées / échouées : conservées dans outbox
            for (const fail of parsed.failed) {
                const failOpId = (fail && typeof fail === 'object' && typeof fail.operationId === 'string')
                    ? fail.operationId.trim()
                    : null;
                if (!failOpId || !batchById.has(failOpId) || processedOpIds.has(failOpId) || seenConfirmedIds.has(failOpId)) {
                    ignoredConfirmations.push({ raw: fail, reason: 'invalid_or_duplicate_failed' });
                    continue;
                }
                processedOpIds.add(failOpId);
                const op = batchById.get(failOpId);
                op.attempts += 1;
                op.lastError = fail.error || 'SERVER_REJECTED';
                await this.#metaPut('outbox', op);
                st.errorCount += 1;
                rejectedCount += 1;
            }

            // 4. Opérations absentes de la réponse (ou dont la suppression locale a échoué) : restent dans outbox en attente
            const omittedCount = batch.filter((op) => !processedOpIds.has(op.operationId)).length;

            if (ignoredConfirmations.length > 0) {
                st.ignoredCount = (st.ignoredCount || 0) + ignoredConfirmations.length;
                NLog?.warn?.(`NDataSynchronizer: ${ignoredConfirmations.length} confirmation(s) ignorée(s) sur "${col.id}".`, {
                    ignoredConfirmations
                });
            }

            await this.#refreshPendingCount(col.id);
            this.event.emit('push', {
                collection: col.id,
                batchSize: batch.length,
                confirmed: confirmedItems.length,
                rejected: rejectedCount,
                ignored: ignoredConfirmations.length,
                conflictErrors: conflictErrorCount,
                persistenceErrors: persistenceErrorCount,
                pending: omittedCount
            });
            this.event.emit('progress', { ...st, collection: col.id });

            if (rejectedCount > 0 || conflictErrorCount > 0 || persistenceErrorCount > 0) {
                return {
                    ok: false,
                    confirmed: totalConfirmed,
                    rejected: rejectedCount,
                    ignored: ignoredConfirmations.length,
                    conflictErrors: conflictErrorCount,
                    persistenceErrors: persistenceErrorCount,
                    pending: omittedCount
                };
            }
        }

        return { ok: true, confirmed: totalConfirmed };
    }

    /**
     * Exécute la phase Pull paginée par curseur persistant sur une collection.
     * Émet `'apply'` pour chaque changement et n'avance le curseur que si l'application réussit.
     * @private
     */
    async #pullCollection(col, st) {
        if (!this.#isOnline()) {
            return { ok: false, applied: 0, offline: true };
        }

        const cursorDoc = await this.#metaGet('cursors', col.id);
        let currentCursor = cursorDoc?.cursor ?? null;
        st.cursor = currentCursor;

        let totalApplied = 0;
        let pages = 0;

        while (pages < col.maxPages) {
            if (this.#isPausedOrStopped(col.id)) {
                return { ok: false, applied: totalApplied, interrupted: true };
            }

            const pullParams = this.#protocol.formatPullRequest(col, currentCursor, col.pullLimit);
            const netRes = await this.#sendWithRetry(
                () => this.#network.get(col.endpoint, { params: pullParams, responseType: 'json' }),
                col.id
            );

            if (!netRes || !netRes.ok) {
                st.errorCount += 1;
                st.lastError = netRes?.statusText || 'Échec réseau lors du Pull';
                this.event.emit('error', { collection: col.id, phase: 'pull', error: st.lastError });
                return { ok: false, applied: totalApplied };
            }

            const page = this.#protocol.parsePullResponse(netRes.data);
            const changes = Array.isArray(page.changes) ? page.changes : [];
            st.receivedCount += changes.length;

            for (const change of changes) {
                if (this.#isPausedOrStopped(col.id)) {
                    return { ok: false, applied: totalApplied, interrupted: true };
                }

                const appliedOk = await this.#processRemoteChange(col, st, change);
                if (!appliedOk) {
                    st.errorCount += 1;
                    st.lastError = `Échec d'application locale pour la collection "${col.id}".`;
                    this.event.emit('error', { collection: col.id, phase: 'pull', error: st.lastError });
                    return { ok: false, applied: totalApplied };
                }
                totalApplied += 1;
            }

            if (page.nextCursor !== undefined && page.nextCursor !== null) {
                currentCursor = page.nextCursor;
                st.cursor = currentCursor;
                await this.#metaPut('cursors', {
                    collection: col.id,
                    cursor: currentCursor,
                    updatedAt: Date.now()
                });
            }

            this.event.emit('pull', { collection: col.id, changes, count: changes.length, cursor: currentCursor, hasMore: Boolean(page.hasMore) });
            this.event.emit('progress', { ...st, collection: col.id });

            pages += 1;
            if (!page.hasMore || changes.length === 0) {
                break;
            }
        }

        return { ok: true, applied: totalApplied };
    }

    /**
     * Vérifie un changement distant par rapport à la file `outbox`, gère un éventuel conflit,
     * et émet `'apply'` pour déléguer la persistance métier à l'application.
     *
     * @private
     * @async
     * @method #processRemoteChange
     * @param {Object} col - Configuration de la collection.
     * @param {Object} st - État de la collection.
     * @param {Object} change - Changement distant reçu.
     * @returns {Promise<boolean>} `true` si le changement a été appliqué ou géré.
     *
     * @example <caption>Exemple 1 : Traiter une mise à jour distante</caption>
     * await this.#processRemoteChange(col, st, { action: 'update', id: 'c1', data: { id: 'c1', nom: 'A' } });
     *
     * @example <caption>Exemple 2 : Traiter une suppression distante</caption>
     * await this.#processRemoteChange(col, st, { action: 'delete', id: 'c1' });
     */
    async #processRemoteChange(col, st, change) {
        if (!NJson.isPlainObject(change)) {
            NLog?.warn?.(`NDataSynchronizer: Modification distante invalide sur "${col.id}".`, {
                code: 'INVALID_REMOTE_CHANGE',
                change
            });
            this.event.emit('error', {
                collection: col.id,
                phase: 'pull',
                code: 'INVALID_REMOTE_CHANGE',
                error: 'Modification distante malformée.',
                change
            });
            return false;
        }

        const action = this.#normalizeAction(change.action || 'update');
        const remoteRecord = change.data || change.record || null;
        const recordId = change.recordId ?? change.id ?? remoteRecord?.[col.primaryKey];

        if (
            !action ||
            recordId === undefined ||
            recordId === null ||
            recordId === '' ||
            (action !== 'delete' && (!remoteRecord || typeof remoteRecord !== 'object' || Array.isArray(remoteRecord)))
        ) {
            NLog?.warn?.(`NDataSynchronizer: Modification distante sans identifiant ou charge valide sur "${col.id}".`, {
                code: 'INVALID_REMOTE_CHANGE',
                change
            });
            this.event.emit('error', {
                collection: col.id,
                phase: 'pull',
                code: 'INVALID_REMOTE_CHANGE',
                error: 'Modification distante incomplète (identifiant, action ou charge manquant).',
                change
            });
            return false;
        }

        const pendingOps = await this.#getPendingOpsForCollection(col.id);
        const pendingForRecord = pendingOps.find((op) => String(op.recordId) === String(recordId));

        if (pendingForRecord) {
            const serverVersion = change?.version ?? remoteRecord?.[col.versionField] ?? null;
            if (
                pendingForRecord.force === true &&
                serverVersion !== null &&
                pendingForRecord.baseVersion === serverVersion
            ) {
                return true;
            }
            return await this.#handleConflict(col, st, {
                operationId: pendingForRecord.operationId,
                recordId,
                clientVersion: pendingForRecord.baseVersion,
                serverVersion,
                clientRecord: pendingForRecord.data,
                serverRecord: action === 'delete' ? null : remoteRecord
            });
        }

        const record = (action !== 'delete' && remoteRecord && typeof remoteRecord === 'object')
            ? ((change?.version !== undefined && remoteRecord[col.versionField] === undefined)
                ? { ...remoteRecord, [col.versionField]: change.version }
                : remoteRecord)
            : null;

        return await this.#emitApply(col, {
            action,
            recordId,
            record,
            version: change?.version ?? record?.[col.versionField] ?? null,
            source: 'pull'
        });
    }

    /**
     * Émet `'apply'` auprès des écouteurs enregistrés, capture les erreurs synchrones/asynchrones
     * et attend les promesses retournées ou enregistrées via `waitUntil(...)`.
     * Retourne `false` s'il n'y a aucun écouteur (sauf `allowUnappliedPull: true`), si `reject()` est appelé,
     * si une exception est levée ou si un écouteur retourne `false` / `{ ok: false }`.
     * @private
     */
    async #emitApply(col, payload) {
        const directListeners = Array.from(this.#applyListeners);
        const busCount = this.event ? this.event.listenerCount('apply') : 0;

        if (directListeners.length === 0 && busCount === 0) {
            if (this.#allowUnappliedPull) {
                return true;
            }
            NLog?.warn?.(`NDataSynchronizer: Aucun écouteur 'apply' enregistré pour appliquer "${col.id}".`, {
                code: 'NO_APPLY_LISTENER',
                collection: col.id
            });
            return false;
        }

        const tasks = [];
        let rejected = false;

        const eventPayload = {
            collection: col.id,
            ...payload,
            waitUntil: (promise) => {
                if (promise && typeof promise.then === 'function') {
                    tasks.push(promise);
                }
            },
            reject: () => {
                rejected = true;
            }
        };

        for (const cb of directListeners) {
            try {
                const ret = cb.call(this, eventPayload);
                if (rejected || ret === false || (ret && typeof ret === 'object' && ret.ok === false)) {
                    return false;
                }
                if (ret && typeof ret.then === 'function') {
                    tasks.push(ret);
                }
            } catch {
                return false;
            }
        }

        if (busCount > 0) {
            this.event.emit('apply', eventPayload);
        }

        if (rejected) {
            return false;
        }

        if (tasks.length > 0) {
            try {
                const results = await Promise.all(tasks);
                for (const res of results) {
                    if (rejected || res === false || (res && typeof res === 'object' && res.ok === false)) {
                        return false;
                    }
                }
            } catch {
                return false;
            }
        }
        return true;
    }

    // =========================================================================
    // Méthodes privées — Gestion des conflits
    // =========================================================================

    /**
     * Détecte et résout un conflit selon la stratégie configurée sur la collection.
     *
     * @private
     * @async
     * @method #handleConflict
     * @param {Object} col - Configuration de la collection.
     * @param {Object} st - État de la collection.
     * @param {Object} rawConflict - Données brutes du conflit.
     * @returns {Promise<boolean>} `true` si le conflit est résolu ou persisté.
     *
     * @example <caption>Exemple 1 : Résoudre un conflit en mode serverWins</caption>
     * await this.#handleConflict(col, st, { recordId: 'c1', serverRecord: { id: 'c1' } });
     *
     * @example <caption>Exemple 2 : Enregistrer un conflit manuel</caption>
     * await this.#handleConflict(manualCol, st, { recordId: 'c2', clientVersion: 1, serverVersion: 2 });
     */
    async #handleConflict(col, st, rawConflict) {
        st.conflictCount += 1;
        const conflict = {
            conflictId: this.#generateUuid(),
            collection: col.id,
            operationId: rawConflict.operationId || null,
            recordId: rawConflict.recordId,
            clientVersion: rawConflict.clientVersion ?? null,
            serverVersion: rawConflict.serverVersion ?? null,
            clientRecord: rawConflict.clientRecord || null,
            serverRecord: rawConflict.serverRecord ?? null,
            strategy: col.conflictStrategy,
            createdAt: Date.now()
        };

        if (col.conflictStrategy === 'serverWins') {
            const action = conflict.serverRecord === null ? 'delete' : 'update';
            const appliedOk = await this.#emitApply(col, {
                action,
                recordId: conflict.recordId,
                record: conflict.serverRecord,
                version: conflict.serverVersion,
                source: 'conflict-resolution'
            });
            if (!appliedOk) return false;

            if (conflict.operationId) {
                const deleted = await this.#metaDelete('outbox', conflict.operationId);
                if (!deleted) {
                    this.event.emit('error', {
                        collection: col.id,
                        phase: 'conflict-resolution',
                        code: 'OUTBOX_DELETE_FAILED',
                        operationId: conflict.operationId
                    });
                    return false;
                }
            }
            this.event.emit('conflict', { ...conflict, resolved: true, resolution: 'serverWins' });
            return true;
        }

        if (col.conflictStrategy === 'clientWins') {
            const enqueued = await this.#enqueueClientWin(col, conflict);
            if (!enqueued) {
                return false;
            }
            this.event.emit('conflict', { ...conflict, resolved: true, resolution: 'clientWins' });
            return true;
        }

        let mergeError = null;
        if (col.conflictStrategy === 'merge' && typeof col.mergeResolver === 'function') {
            try {
                const merged = await col.mergeResolver(conflict);
                if (NJson.isPlainObject(merged) && NJson.size(merged) > 0) {
                    const finalRecord = {
                        ...merged,
                        [col.primaryKey]: conflict.recordId,
                        [col.versionField]: conflict.serverVersion ?? conflict.clientVersion
                    };
                    const appliedOk = await this.#emitApply(col, {
                        action: 'update',
                        recordId: conflict.recordId,
                        record: finalRecord,
                        version: finalRecord[col.versionField],
                        source: 'conflict-resolution'
                    });
                    if (!appliedOk) return false;

                    const newOp = await this.trackChange(col.id, 'update', finalRecord, {
                        baseVersion: finalRecord[col.versionField],
                        force: true
                    });
                    if (!newOp) return false;

                    if (conflict.operationId && conflict.operationId !== newOp.operationId) {
                        const deleted = await this.#metaDelete('outbox', conflict.operationId);
                        if (!deleted) {
                            this.event.emit('error', {
                                collection: col.id,
                                phase: 'conflict-resolution',
                                code: 'OUTBOX_DELETE_FAILED',
                                operationId: conflict.operationId
                            });
                            return false;
                        }
                    }
                    this.event.emit('conflict', { ...conflict, resolved: true, resolution: 'merge', mergedRecord: finalRecord });
                    return true;
                }
                mergeError = 'INVALID_MERGE_RESULT';
            } catch (err) {
                mergeError = err?.message || 'MERGE_RESOLVER_ERROR';
                NLog?.warn?.(`NDataSynchronizer: Échec du mergeResolver sur "${col.id}", bascule en mode manuel.`, err);
            }
        }

        // Mode 'manual' (ou repli si mergeResolver absent/invalide) : évite les doublons de conflit identique
        const existingConflicts = await this.#metaGetAll('conflicts');
        const duplicate = existingConflicts.find(
            (c) => c &&
                c.collection === col.id &&
                String(c.recordId) === String(conflict.recordId) &&
                c.serverVersion === conflict.serverVersion &&
                c.operationId === conflict.operationId
        );
        const persistedConflict = duplicate || conflict;
        if (mergeError) {
            persistedConflict.mergeError = mergeError;
        }
        if (!duplicate) {
            await this.#metaPut('conflicts', persistedConflict);
        }
        this.event.emit('conflict', { ...persistedConflict, resolved: false, resolution: 'manual', ...(mergeError ? { error: mergeError } : {}) });
        return true;
    }

    /**
     * Prépare la ré-émission d'une opération locale en mode `'clientWins'`.
     * @private
     * @returns {Promise<boolean>} `true` si l'opération est bien enregistrée dans l'outbox.
     */
    async #enqueueClientWin(col, conflict) {
        if (conflict.operationId) {
            const op = await this.#metaGet('outbox', conflict.operationId);
            if (op) {
                op.baseVersion = conflict.serverVersion ?? op.baseVersion;
                op.force = true;
                return await this.#metaPut('outbox', op);
            }
        }
        if (conflict.clientRecord) {
            const created = await this.trackChange(col.id, 'update', conflict.clientRecord, {
                baseVersion: conflict.serverVersion ?? conflict.clientVersion,
                force: true
            });
            return Boolean(created);
        }
        return false;
    }

    // =========================================================================
    // Méthodes privées — Déclencheurs AutoSync
    // =========================================================================

    /**
     * Attache les déclencheurs automatiques de synchronisation (démarrage, retour en ligne, intervalle).
     *
     * @private
     * @method #applyAutoSyncTriggers
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Activer les déclencheurs configurés</caption>
     * this.#applyAutoSyncTriggers();
     *
     * @example <caption>Exemple 2 : Réappliquer après modification de configuration</caption>
     * this.#clearAutoSyncTriggers();
     * this.#applyAutoSyncTriggers();
     */
    #applyAutoSyncTriggers() {
        if (!this.#autoSync.enabled) {
            return;
        }

        if (this.#autoSync.onStart) {
            setTimeout(() => {
                if (!this.isDestroyed) this.sync();
            }, 0);
        }

        if (this.#autoSync.onOnline && typeof globalThis !== 'undefined' && typeof globalThis.addEventListener === 'function') {
            this.#listeners.onlineHandler = () => {
                if (!this.isDestroyed) this.sync();
            };
            globalThis.addEventListener('online', this.#listeners.onlineHandler);
        }

        if (this.#autoSync.interval > 0) {
            this.#listeners.intervalId = setInterval(() => {
                if (!this.isDestroyed && this.#isOnline()) {
                    this.sync();
                }
            }, this.#autoSync.interval);
        }
    }

    /**
     * Détache tous les écouteurs et minuteurs de synchronisation automatique.
     *
     * @private
     * @method #clearAutoSyncTriggers
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Nettoyer les déclencheurs avant destruction</caption>
     * this.#clearAutoSyncTriggers();
     *
     * @example <caption>Exemple 2 : Réinitialiser avant reconfiguration</caption>
     * this.#clearAutoSyncTriggers();
     * this.#applyAutoSyncTriggers();
     */
    #clearAutoSyncTriggers() {
        if (this.#listeners.onlineHandler && typeof globalThis !== 'undefined' && typeof globalThis.removeEventListener === 'function') {
            globalThis.removeEventListener('online', this.#listeners.onlineHandler);
        }
        this.#listeners.onlineHandler = null;

        if (this.#listeners.intervalId) {
            clearInterval(this.#listeners.intervalId);
            this.#listeners.intervalId = null;
        }

        for (const timer of this.#listeners.debounceTimers.values()) {
            clearTimeout(timer);
        }
        this.#listeners.debounceTimers.clear();
    }

    /**
     * Planifie une synchronisation différée (debounce) suite à une modification locale.
     *
     * @private
     * @method #scheduleLocalChangeSync
     * @param {string} collectionId - Identifiant de la collection modifiée.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Planifier la synchronisation d'une collection</caption>
     * this.#scheduleLocalChangeSync('clients');
     *
     * @example <caption>Exemple 2 : Replanifier après une nouvelle modification</caption>
     * this.#scheduleLocalChangeSync('orders');
     */
    #scheduleLocalChangeSync(collectionId) {
        const existing = this.#listeners.debounceTimers.get(collectionId);
        if (existing) {
            clearTimeout(existing);
        }
        const timer = setTimeout(() => {
            this.#listeners.debounceTimers.delete(collectionId);
            if (!this.isDestroyed && this.#isOnline()) {
                this.sync(collectionId);
            }
        }, this.#autoSync.onLocalChangeDelay);
        this.#listeners.debounceTimers.set(collectionId, timer);
    }

    // =========================================================================
    // Méthodes privées — Persistance des métadonnées (IDB + repli mémoire)
    // =========================================================================

    /**
     * Indique si la base de métadonnées IndexedDB est disponible dans l'environnement courant.
     *
     * @private
     * @method #isMetaDbAvailable
     * @returns {boolean} `true` si `metaDb` est utilisable.
     *
     * @example <caption>Exemple 1 : Vérifier la disponibilité avant lecture</caption>
     * if (this.#isMetaDbAvailable()) { /* ... *\/ }
     *
     * @example <caption>Exemple 2 : Détecter le mode de repli</caption>
     * this.#usingMemoryFallback = !this.#isMetaDbAvailable();
     */
    #isMetaDbAvailable() {
        return Boolean(this.#metaDb && this.#metaDb.isAvailable !== false && typeof indexedDB !== 'undefined');
    }

    /**
     * Active le mode de repli mémoire et journalise un avertissement unique.
     *
     * @private
     * @method #markMemoryFallback
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Basculer en repli mémoire</caption>
     * this.#markMemoryFallback();
     *
     * @example <caption>Exemple 2 : Vérifier l'état du mode mémoire</caption>
     * this.#markMemoryFallback();
     * console.log(this.getStatus().persistenceMode); // 'memory'
     */
    #markMemoryFallback() {
        this.#usingMemoryFallback = true;
        if (!this.#memoryWarningLogged) {
            this.#memoryWarningLogged = true;
            NLog?.warn?.('NDataSynchronizer: IndexedDB indisponible, utilisation du stockage mémoire non durable (aucune reprise après rechargement).');
        }
    }

    /**
     * Retourne le nom du champ clé primaire pour un store de métadonnées donné.
     *
     * @private
     * @method #getMetaKeyField
     * @param {'outbox'|'cursors'|'conflicts'} storeName - Nom du store.
     * @returns {string} Nom du champ clé.
     *
     * @example <caption>Exemple 1 : Clé du store outbox</caption>
     * this.#getMetaKeyField('outbox'); // 'operationId'
     *
     * @example <caption>Exemple 2 : Clé du store cursors</caption>
     * this.#getMetaKeyField('cursors'); // 'collection'
     */
    #getMetaKeyField(storeName) {
        return storeName === 'outbox' ? 'operationId' : (storeName === 'conflicts' ? 'conflictId' : 'collection');
    }

    /**
     * Enregistre une entrée de métadonnées dans IndexedDB ou dans le repli mémoire.
     *
     * @private
     * @async
     * @method #metaPut
     * @param {'outbox'|'cursors'|'conflicts'} storeName - Nom du store cible.
     * @param {Object} value - Objet à persister.
     * @returns {Promise<boolean>} `true` si l'enregistrement a réussi.
     *
     * @example <caption>Exemple 1 : Enregistrer un curseur</caption>
     * await this.#metaPut('cursors', { collection: 'clients', cursor: 'c_10' });
     *
     * @example <caption>Exemple 2 : Enregistrer une opération outbox</caption>
     * await this.#metaPut('outbox', operation);
     */
    async #metaPut(storeName, value) {
        const keyField = this.#getMetaKeyField(storeName);
        const key = value?.[keyField];
        if (key !== undefined && key !== null) {
            this.#memoryTombstones[storeName].delete(key);
        }

        if (this.#isMetaDbAvailable()) {
            const res = await this.#metaDb.put(storeName, value);
            if (res?.ok) {
                if (key !== undefined && key !== null) {
                    this.#memoryFallback[storeName].delete(key);
                }
                return true;
            }
        }
        this.#markMemoryFallback();
        this.#memoryFallback[storeName].set(key, value);
        return true;
    }

    /**
     * Récupère une entrée de métadonnées par sa clé.
     *
     * @private
     * @async
     * @method #metaGet
     * @param {'outbox'|'cursors'|'conflicts'} storeName - Nom du store source.
     * @param {string} key - Clé recherchée.
     * @returns {Promise<Object|null>} Entrée trouvée ou `null`.
     *
     * @example <caption>Exemple 1 : Lire un curseur</caption>
     * const cursor = await this.#metaGet('cursors', 'clients');
     *
     * @example <caption>Exemple 2 : Lire un conflit</caption>
     * const conflict = await this.#metaGet('conflicts', conflictId);
     */
    async #metaGet(storeName, key) {
        if (this.#memoryTombstones[storeName].has(key)) {
            return null;
        }
        if (this.#memoryFallback[storeName].has(key)) {
            return this.#memoryFallback[storeName].get(key) || null;
        }
        if (this.#isMetaDbAvailable()) {
            const res = await this.#metaDb.get(storeName, key);
            if (res?.ok) return res.data ?? null;
            this.#markMemoryFallback();
        }
        return null;
    }

    /**
     * Supprime une entrée de métadonnées par sa clé.
     *
     * @private
     * @async
     * @method #metaDelete
     * @param {'outbox'|'cursors'|'conflicts'} storeName - Nom du store cible.
     * @param {string} key - Clé à supprimer.
     * @returns {Promise<boolean>} `true` si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer une opération confirmée</caption>
     * await this.#metaDelete('outbox', opId);
     *
     * @example <caption>Exemple 2 : Supprimer un conflit résolu</caption>
     * await this.#metaDelete('conflicts', conflictId);
     */
    async #metaDelete(storeName, key) {
        if (this.#isMetaDbAvailable()) {
            const res = await this.#metaDb.delete(storeName, key);
            if (res?.ok) {
                this.#memoryFallback[storeName].delete(key);
                this.#memoryTombstones[storeName].delete(key);
                return true;
            }
            return false;
        }
        this.#markMemoryFallback();
        this.#memoryFallback[storeName].delete(key);
        this.#memoryTombstones[storeName].add(key);
        return true;
    }

    /**
     * Récupère toutes les entrées d'un store de métadonnées (IndexedDB + repli mémoire).
     *
     * @private
     * @async
     * @method #metaGetAll
     * @param {'outbox'|'cursors'|'conflicts'} storeName - Nom du store source.
     * @returns {Promise<Array<Object>>} Liste des entrées actives.
     *
     * @example <caption>Exemple 1 : Lister toutes les opérations outbox</caption>
     * const ops = await this.#metaGetAll('outbox');
     *
     * @example <caption>Exemple 2 : Lister tous les conflits</caption>
     * const conflicts = await this.#metaGetAll('conflicts');
     */
    async #metaGetAll(storeName) {
        const keyField = this.#getMetaKeyField(storeName);
        const merged = new Map();

        if (this.#isMetaDbAvailable()) {
            const res = await this.#metaDb.getAll(storeName);
            if (res?.ok && Array.isArray(res.data)) {
                for (const item of res.data) {
                    const k = item?.[keyField];
                    if (k !== undefined && k !== null && !this.#memoryTombstones[storeName].has(k)) {
                        merged.set(k, item);
                    }
                }
            } else {
                this.#markMemoryFallback();
            }
        }

        for (const [k, item] of this.#memoryFallback[storeName].entries()) {
            if (!this.#memoryTombstones[storeName].has(k)) {
                merged.set(k, item);
            }
        }

        return Array.from(merged.values());
    }

    /**
     * Retourne les opérations en attente pour une collection, triées chronologiquement.
     *
     * @private
     * @async
     * @method #getPendingOpsForCollection
     * @param {string} collectionId - Identifiant de la collection.
     * @returns {Promise<Array<Object>>} Opérations en attente triées par `createdAt`.
     *
     * @example <caption>Exemple 1 : Lire la file d'attente d'une collection</caption>
     * const ops = await this.#getPendingOpsForCollection('clients');
     *
     * @example <caption>Exemple 2 : Compter les opérations en attente</caption>
     * const count = (await this.#getPendingOpsForCollection('orders')).length;
     */
    async #getPendingOpsForCollection(collectionId) {
        const all = await this.#metaGetAll('outbox');
        return all
            .filter((op) => op && op.collection === collectionId)
            .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    }

    /**
     * Met à jour le compteur `pendingCount` d'une collection.
     *
     * @private
     * @async
     * @method #refreshPendingCount
     * @param {string} collectionId - Identifiant de la collection.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Actualiser après trackChange</caption>
     * await this.#refreshPendingCount('clients');
     *
     * @example <caption>Exemple 2 : Actualiser après résolution de conflit</caption>
     * await this.#refreshPendingCount('orders');
     */
    async #refreshPendingCount(collectionId) {
        const st = this.#collectionStates.get(collectionId);
        if (st) {
            const ops = await this.#getPendingOpsForCollection(collectionId);
            st.pendingCount = ops.length;
        }
    }

    /**
     * Met à jour le compteur `conflictCount` d'une collection.
     *
     * @private
     * @async
     * @method #refreshConflictCount
     * @param {string} collectionId - Identifiant de la collection.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Actualiser après résolution de conflit</caption>
     * await this.#refreshConflictCount('clients');
     *
     * @example <caption>Exemple 2 : Actualiser en fin de cycle</caption>
     * await this.#refreshConflictCount('orders');
     */
    async #refreshConflictCount(collectionId) {
        const st = this.#collectionStates.get(collectionId);
        if (st) {
            const all = await this.#metaGetAll('conflicts');
            st.conflictCount = all.filter((c) => c && c.collection === collectionId).length;
        }
    }

    // =========================================================================
    // Méthodes privées — Protocole, Retry, Réseau & Utilitaires
    // =========================================================================

    /**
     * Construit l'adaptateur de protocole Push/Pull à partir des fonctions personnalisées ou par défaut.
     *
     * @private
     * @method #buildProtocol
     * @param {Object} [custom={}] - Fonctions personnalisées de formatage et de parsing.
     * @returns {Object} Adaptateur de protocole normalisé.
     *
     * @example <caption>Exemple 1 : Protocole par défaut</caption>
     * const proto = this.#buildProtocol();
     *
     * @example <caption>Exemple 2 : Protocole personnalisé</caption>
     * const proto = this.#buildProtocol({ formatPushRequest: (col, ops) => ({ items: ops }) });
     */
    #buildProtocol(custom = {}) {
        const p = NJson.isPlainObject(custom) ? custom : {};
        return {
            formatPushRequest: typeof p.formatPushRequest === 'function'
                ? p.formatPushRequest
                : (col, operations) => ({ collection: col.id, operations }),
            parsePushResponse: typeof p.parsePushResponse === 'function'
                ? p.parsePushResponse
                : (data) => ({
                    confirmed: Array.isArray(data?.confirmed) ? data.confirmed : [],
                    conflicts: Array.isArray(data?.conflicts) ? data.conflicts : [],
                    failed: Array.isArray(data?.failed) ? data.failed : []
                }),
            formatPullRequest: typeof p.formatPullRequest === 'function'
                ? p.formatPullRequest
                : (col, cursor, limit) => ({
                    collection: col.id,
                    ...(cursor !== null && cursor !== undefined ? { cursor } : {}),
                    limit
                }),
            parsePullResponse: typeof p.parsePullResponse === 'function'
                ? p.parsePullResponse
                : (data) => ({
                    changes: Array.isArray(data?.changes) ? data.changes : [],
                    nextCursor: data?.nextCursor ?? null,
                    hasMore: Boolean(data?.hasMore)
                })
        };
    }

    /**
     * Exécute une requête réseau avec réessais progressifs (backoff exponentiel).
     *
     * @private
     * @async
     * @method #sendWithRetry
     * @param {Function} fn - Fonction asynchrone exécutant la requête réseau.
     * @param {string} collectionId - Identifiant de la collection concernée.
     * @returns {Promise<Object|null>} Dernière réponse réseau reçue.
     *
     * @example <caption>Exemple 1 : Envoyer un lot Push avec retry</caption>
     * const res = await this.#sendWithRetry(() => this.#network.post(url, body), 'clients');
     *
     * @example <caption>Exemple 2 : Récupérer une page Pull avec retry</caption>
     * const res = await this.#sendWithRetry(() => this.#network.get(url, { params }), 'orders');
     */
    async #sendWithRetry(fn, collectionId) {
        let attempt = 0;
        let lastRes = null;

        while (attempt < this.#retryConfig.maxAttempts) {
            if (this.#isPausedOrStopped(collectionId)) {
                return lastRes;
            }
            attempt += 1;
            try {
                const res = await fn();
                lastRes = res;
                if (res && res.ok) {
                    return res;
                }
                if (res && res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
                    return res;
                }
            } catch (err) {
                lastRes = { ok: false, status: 0, statusText: err?.message || 'NETWORK_ERROR', data: null };
            }

            if (attempt < this.#retryConfig.maxAttempts) {
                const delay = Math.min(
                    this.#retryConfig.maxDelayMs,
                    this.#retryConfig.baseDelayMs * (2 ** (attempt - 1))
                );
                await new Promise((resolve) => setTimeout(resolve, delay));
            }
        }

        return lastRes;
    }

    /**
     * Génère un identifiant unique UUID v4.
     *
     * @private
     * @method #generateUuid
     * @returns {string} Identifiant unique généré.
     *
     * @example <caption>Exemple 1 : Générer un identifiant d'opération</caption>
     * const opId = this.#generateUuid();
     *
     * @example <caption>Exemple 2 : Générer un identifiant de conflit</caption>
     * const conflictId = this.#generateUuid();
     */
    #generateUuid() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
        }
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
            const r = Math.floor(Math.random() * 16);
            const v = c === 'x' ? r : ((r & 0x3) | 0x8);
            return v.toString(16);
        });
    }

    /**
     * Crée l'objet d'état initial pour une collection enregistrée.
     *
     * @private
     * @method #createInitialCollectionState
     * @param {string} id - Identifiant de la collection.
     * @returns {Object} État initial de la collection.
     *
     * @example <caption>Exemple 1 : Initialiser l'état de 'clients'</caption>
     * const st = this.#createInitialCollectionState('clients');
     *
     * @example <caption>Exemple 2 : Initialiser l'état de 'orders'</caption>
     * const st = this.#createInitialCollectionState('orders');
     */
    #createInitialCollectionState(id) {
        return {
            collection: id,
            status: 'idle',
            cursor: null,
            pendingCount: 0,
            sentCount: 0,
            receivedCount: 0,
            confirmedCount: 0,
            ignoredCount: 0,
            conflictCount: 0,
            errorCount: 0,
            lastSyncAt: null,
            lastError: null
        };
    }

    /**
     * Normalise un nom d'action de synchronisation vers `'create'`, `'update'` ou `'delete'`.
     *
     * @private
     * @method #normalizeAction
     * @param {string} action - Action brute reçue.
     * @returns {'create'|'update'|'delete'|null} Action normalisée ou `null`.
     *
     * @example <caption>Exemple 1 : Normaliser 'insert'</caption>
     * this.#normalizeAction('insert'); // 'create'
     *
     * @example <caption>Exemple 2 : Normaliser 'remove'</caption>
     * this.#normalizeAction('remove'); // 'delete'
     */
    #normalizeAction(action) {
        const a = String(action || '').toLowerCase().trim();
        if (a === 'add' || a === 'create' || a === 'insert') return 'create';
        if (a === 'put' || a === 'update' || a === 'upsert') return 'update';
        if (a === 'delete' || a === 'remove') return 'delete';
        return null;
    }

    /**
     * Indique si le navigateur ou l'environnement courant est en ligne.
     *
     * @private
     * @method #isOnline
     * @returns {boolean} `true` si la connectivité réseau est active.
     *
     * @example <caption>Exemple 1 : Vérifier avant un Push</caption>
     * if (!this.#isOnline()) return { ok: false, offline: true };
     *
     * @example <caption>Exemple 2 : Vérifier dans un intervalle AutoSync</caption>
     * if (this.#isOnline()) this.sync();
     */
    #isOnline() {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return false;
        }
        return true;
    }

    /**
     * Retourne le drapeau de contrôle actif (`'paused'` ou `'stopped'`) pour une collection ou globalement.
     *
     * @private
     * @method #getControlFlag
     * @param {string} collectionId - Identifiant de la collection.
     * @returns {string|null} Drapeau actif ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le drapeau d'une collection</caption>
     * const flag = this.#getControlFlag('clients');
     *
     * @example <caption>Exemple 2 : Vérifier l'état de pause</caption>
     * if (this.#getControlFlag('orders') === 'paused') { /* ... *\/ }
     */
    #getControlFlag(collectionId) {
        return this.#controlFlags.get(collectionId) || this.#controlFlags.get('*') || null;
    }

    /**
     * Indique si la synchronisation d'une collection est en pause ou arrêtée.
     *
     * @private
     * @method #isPausedOrStopped
     * @param {string} collectionId - Identifiant de la collection.
     * @returns {boolean} `true` si la collection est en pause ou arrêtée.
     *
     * @example <caption>Exemple 1 : Interrompre une boucle Push</caption>
     * if (this.#isPausedOrStopped(col.id)) return;
     *
     * @example <caption>Exemple 2 : Interrompre une boucle Pull</caption>
     * if (this.#isPausedOrStopped(col.id)) break;
     */
    #isPausedOrStopped(collectionId) {
        const flag = this.#getControlFlag(collectionId);
        return flag === 'paused' || flag === 'stopped';
    }

    /**
     * Détermine le statut global agrégé du moteur à partir des états de toutes les collections.
     *
     * @private
     * @method #resolveGlobalStatusFromCollections
     * @returns {string} Statut global (`'error'`, `'paused'`, `'completed'` ou `'idle'`).
     *
     * @example <caption>Exemple 1 : Calculer le statut global après sync</caption>
     * this.#globalStatus = this.#resolveGlobalStatusFromCollections();
     *
     * @example <caption>Exemple 2 : Retourner le résumé global</caption>
     * const status = this.#resolveGlobalStatusFromCollections();
     */
    #resolveGlobalStatusFromCollections() {
        const states = Array.from(this.#collectionStates.values());
        if (states.some((s) => s.status === 'error')) return 'error';
        if (states.some((s) => s.status === 'paused')) return 'paused';
        if (states.some((s) => s.status === 'completed')) return 'completed';
        return 'idle';
    }
}

export default NDataSynchronizer;
