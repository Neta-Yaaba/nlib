/**
 * @file NService.js
 * @module @nlib/js-backend/requests/NService
 * @description Service statique de synchronisation d'identifiant d'événement entier (`lastId`).
 * @see NEvent
 * @see NIDB
 * @see NEnv
 * @see NNetwork
 * @see NJson
 * @see NStr
 * @see NArray
 * @see NNumber
 * @see NDate
 */

import { NEvent } from '../core/NEvent.js';
import { NLog } from '../log/NLog.js';
import { NIDB } from '../database/NIDB.js';
import { NEnv } from '../environment/NEnv.js';
import { NNetwork } from './NNetwork.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NNumber } from '../utils/NNumber.js';
import { NDate } from '../utils/NDate.js';

/**
 * @class NService
 * @classdesc Gestionnaire statique de synchronisation d'identifiants d'événements.
 *
 * @example <caption>Exemple 1 : Démarrage en mode automatique et écoute des changements</caption>
 * NService.on('change', (newId) => {
 *     console.log('Nouvel identifiant serveur :', newId);
 * });
 * const status = await NService.start({
 *     id: 'commandes_sync',
 *     url: 'https://api.monapp.com/events'
 * });
 * console.log('Moteur actif :', status.driver, 'Dernier ID :', status.lastId);
 *
 * @example <caption>Exemple 2 : Envoi bidirectionnel via WebSocket</caption>
 * await NService.start({
 *     id: 'caisse_01',
 *     url: 'wss://api.monapp.com/realtime',
 *     driver: 'websocket',
 *     lastId: 100
 * });
 * const sent = await NService.send(105);
 * console.log('Transmis :', sent, 'lastId :', NService.lastId);
 *
 * @example <caption>Exemple 3 : Actualisation ponctuelle en HTTP</caption>
 * NService.configure({ id: 'catalogue_version', url: 'https://api.monapp.com/version' });
 * await NService.loadLastId();
 * const updatedId = await NService.refreshId();
 * console.log('ID synchronisé :', updatedId);
 */
export class NService {

    // =========================================================================
    // Propriétés statiques privées
    // =========================================================================

    /** @type {NEvent|null} */
    static #event = null;

    /** @type {string} */
    static #serviceId = 'default';

    /** @type {string} */
    static #url = '';

    /** @type {'auto'|'websocket'|'sse'|'polling'} */
    static #preferredDriver = 'auto';

    /** @type {'websocket'|'sse'|'polling'|null} */
    static #activeDriver = null;

    /** @type {number} */
    static #lastId = 0;

    /** @type {boolean} */
    static #persistLastId = true;

    /** @type {number} */
    static #pollingInterval = 5000;

    /** @type {number} */
    static #reconnectDelay = 3000;

    /** @type {boolean} */
    static #isRunning = false;

    /** @type {WebSocket|null} */
    static #ws = null;

    /** @type {EventSource|null} */
    static #sse = null;

    /** @type {any} */
    static #pollingTimer = null;

    /** @type {any} */
    static #reconnectTimer = null;

    // =========================================================================
    // Getters statiques
    // =========================================================================

    /**
     * Retourne le bus d'événements interne.
     *
     * @static
     * @readonly
     * @type {NEvent}
     *
     * @example <caption>Exemple 1 : Accéder au bus d'événements</caption>
     * NService.event.on('id', (id) => console.log('ID reçu :', id));
     *
     * @example <caption>Exemple 2 : Vérifier le type</caption>
     * console.log(NService.event instanceof NEvent); // true
     */
    static get event() {
        if (!NService.#event) {
            NService.#event = NEvent.create();
        }
        return NService.#event;
    }

    /**
     * Retourne l'identifiant logique du service.
     *
     * @static
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Lire l'identifiant par défaut</caption>
     * console.log(NService.serviceId); // 'default'
     *
     * @example <caption>Exemple 2 : Lire l'identifiant après configuration</caption>
     * NService.configure({ id: 'facturation' });
     * console.log(NService.serviceId); // 'facturation'
     */
    static get serviceId() {
        return NService.#serviceId;
    }

    /**
     * Retourne l'URL du point d'entrée serveur configurée.
     *
     * @static
     * @readonly
     * @type {string}
     *
     * @example <caption>Exemple 1 : Obtenir l'URL configurée</caption>
     * NService.configure({ url: 'https://api.monapp.com/events' });
     * console.log(NService.url); // 'https://api.monapp.com/events'
     *
     * @example <caption>Exemple 2 : Vérifier l'URL après mise à jour</caption>
     * NService.configure({ url: 'https://api2.monapp.com/events' });
     * console.log(NService.url); // 'https://api2.monapp.com/events'
     */
    static get url() {
        return NService.#url;
    }

    /**
     * Retourne le dernier identifiant d'événement enregistré.
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Consulter l'identifiant configuré</caption>
     * NService.configure({ lastId: 42 });
     * console.log(NService.lastId); // 42
     *
     * @example <caption>Exemple 2 : Consulter après réinitialisation</caption>
     * await NService.resetLastId(100);
     * console.log(NService.lastId); // 100
     */
    static get lastId() {
        return NService.#lastId;
    }

    /**
     * Indique si le service maintient un canal d'écoute actif.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : État avant démarrage</caption>
     * console.log(NService.isRunning); // false
     *
     * @example <caption>Exemple 2 : État après démarrage et arrêt</caption>
     * await NService.start({ url: 'https://api.monapp.com/events' });
     * await NService.stop();
     * console.log(NService.isRunning); // false
     */
    static get isRunning() {
        return NService.#isRunning;
    }

    /**
     * Retourne le moteur de transport actif.
     *
     * @static
     * @readonly
     * @type {'websocket'|'sse'|'polling'|null}
     *
     * @example <caption>Exemple 1 : Valeur nulle à l'arrêt</caption>
     * console.log(NService.activeDriver); // null
     *
     * @example <caption>Exemple 2 : Identifier le moteur actif après démarrage</caption>
     * await NService.start({ url: 'https://api.monapp.com/events', driver: 'polling' });
     * console.log(NService.activeDriver); // 'polling'
     */
    static get activeDriver() {
        return NService.#activeDriver;
    }

    /**
     * Retourne le moteur de transport retenu pour le service.
     *
     * @static
     * @readonly
     * @type {'websocket'|'sse'|'polling'}
     *
     * @example <caption>Exemple 1 : Obtenir le moteur résolu automatiquement</caption>
     * console.log(['websocket', 'sse', 'polling'].includes(NService.driver)); // true
     *
     * @example <caption>Exemple 2 : Obtenir le moteur configuré</caption>
     * NService.configure({ driver: 'polling' });
     * console.log(NService.driver); // 'polling'
     */
    static get driver() {
        if (NService.#activeDriver) {
            return NService.#activeDriver;
        }
        return NService.#resolveBestDriver(NService.#preferredDriver);
    }

    /**
     * Indique si l'API `WebSocket` est disponible.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester le support WebSocket</caption>
     * console.log(typeof NService.isWebSocketAvailable); // 'boolean'
     *
     * @example <caption>Exemple 2 : Vérifier avant de forcer websocket</caption>
     * if (NService.isWebSocketAvailable) { NService.configure({ driver: 'websocket' }); }
     */
    static get isWebSocketAvailable() {
        return typeof WebSocket === 'function';
    }

    /**
     * Indique si l'API `EventSource` est disponible.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester le support SSE</caption>
     * console.log(typeof NService.isSseAvailable); // 'boolean'
     *
     * @example <caption>Exemple 2 : Vérifier avant de forcer sse</caption>
     * if (NService.isSseAvailable) { NService.configure({ driver: 'sse' }); }
     */
    static get isSseAvailable() {
        return typeof EventSource === 'function';
    }

    /**
     * Indique si le transport HTTP est disponible.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Tester le support HTTP Polling</caption>
     * console.log(NService.isPollingAvailable); // true
     *
     * @example <caption>Exemple 2 : Vérification de type</caption>
     * console.log(typeof NService.isPollingAvailable); // 'boolean'
     */
    static get isPollingAvailable() {
        return Boolean(NNetwork) && (
            typeof fetch === 'function' ||
            typeof XMLHttpRequest === 'function' ||
            NEnv.isWebView
        );
    }

    /**
     * Retourne l'intervalle entre deux requêtes de polling.
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Lire l'intervalle par défaut</caption>
     * console.log(NService.pollingInterval); // 5000
     *
     * @example <caption>Exemple 2 : Lire l'intervalle après configuration</caption>
     * NService.configure({ pollingInterval: 2000 });
     * console.log(NService.pollingInterval); // 2000
     */
    static get pollingInterval() {
        return NService.#pollingInterval;
    }

    // =========================================================================
    // Configuration & Abonnement aux événements
    // =========================================================================

    /**
     * Met à jour les paramètres de configuration du service.
     *
     * @static
     * @method configure
     * @param {Object|string} [options={}] - Dictionnaire ou JSON des options à modifier.
     * @returns {typeof NService} La classe `NService` pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir l'URL et l'identifiant initial</caption>
     * NService.configure({ id: 'sync_tarifs', url: 'https://api.monapp.com/tarifs-id', lastId: 15 });
     * console.log(NService.serviceId, NService.lastId); // 'sync_tarifs' 15
     *
     * @example <caption>Exemple 2 : Ajuster l'intervalle de polling</caption>
     * NService.configure({ driver: 'polling', pollingInterval: 10000, reconnectDelay: 5000 });
     * console.log(NService.pollingInterval); // 10000
     */
    static configure(options = {}) {
        const opts = NService.#toOptions(options);
        if (!opts) {
            return NService;
        }

        if (NStr.isString(opts.id) && !NStr.isEmpty(NStr.trim(opts.id))) {
            NService.#serviceId = NStr.trim(opts.id);
        } else if (NStr.isString(opts.serviceId) && !NStr.isEmpty(NStr.trim(opts.serviceId))) {
            NService.#serviceId = NStr.trim(opts.serviceId);
        }

        if (NStr.isString(opts.url)) {
            NService.#url = NStr.trim(opts.url);
        }

        if (NStr.isString(opts.driver)) {
            const drv = NStr.toLower(NStr.trim(opts.driver));
            if (NArray.contains(['auto', 'websocket', 'sse', 'polling'], drv)) {
                NService.#preferredDriver = drv;
            }
        }

        if (opts.lastId !== undefined) {
            const parsed = NService.#parseIntId(opts.lastId);
            if (parsed !== null) {
                NService.#lastId = parsed;
            }
        }

        if (typeof opts.persistLastId === 'boolean') {
            NService.#persistLastId = opts.persistLastId;
        }

        if (NNumber.isNumber(opts.pollingInterval) && opts.pollingInterval >= 500) {
            NService.#pollingInterval = NNumber.floor(opts.pollingInterval, 0);
        }

        if (NNumber.isNumber(opts.reconnectDelay) && opts.reconnectDelay >= 100) {
            NService.#reconnectDelay = NNumber.floor(opts.reconnectDelay, 0);
        }

        return NService;
    }

    /**
     * Enregistre un écouteur sur un événement du service.
     *
     * @static
     * @method on
     * @param {string} eventName - Nom de l'événement à écouter.
     * @param {Function} callback - Fonction déclenchée à chaque émission.
     * @returns {typeof NService} La classe `NService` pour chaînage.
     *
     * @example <caption>Exemple 1 : Réagir aux changements de lastId</caption>
     * NService.on('change', (newId) => console.log('Nouvel ID :', newId));
     *
     * @example <caption>Exemple 2 : Surveiller la connexion</caption>
     * NService.on('connected', ({ driver, lastId }) => console.log(`Connecté via ${driver} (ID=${lastId})`));
     */
    static on(eventName, callback) {
        NService.event.on(eventName, callback);
        return NService;
    }

    /**
     * Supprime un écouteur spécifique ou l'ensemble des écouteurs d'un événement.
     *
     * @static
     * @method off
     * @param {string} [eventName] - Nom de l'événement ciblé.
     * @param {Function} [callback] - Référence de la fonction à détacher.
     * @returns {typeof NService} La classe `NService` pour chaînage.
     *
     * @example <caption>Exemple 1 : Détacher un écouteur précis</caption>
     * const onNewId = (id) => console.log(id);
     * NService.on('change', onNewId).off('change', onNewId);
     *
     * @example <caption>Exemple 2 : Retirer tous les écouteurs d'un événement</caption>
     * NService.off('error');
     */
    static off(eventName, callback) {
        NService.event.off(eventName, callback);
        return NService;
    }

    // =========================================================================
    // Persistance de `lastId` dans IndexedDB
    // =========================================================================

    /**
     * Charge le dernier identifiant persisté pour ce service.
     *
     * @static
     * @async
     * @method loadLastId
     * @returns {Promise<number>} La valeur entière restaurée de `lastId`.
     *
     * @example <caption>Exemple 1 : Charger le dernier identifiant sauvegardé</caption>
     * NService.configure({ id: 'commandes' });
     * const id = await NService.loadLastId();
     * console.log('Dernier ID :', id);
     *
     * @example <caption>Exemple 2 : Vérifier la restauration après écriture</caption>
     * await NService.saveLastId(84);
     * console.log(await NService.loadLastId()); // 84
     */
    static async loadLastId() {
        if (!NService.#persistLastId || !NIDB.isAvailable) {
            return NService.#lastId;
        }

        try {
            const stored = await NIDB.get(NService.#getStorageKey());
            if (stored !== null && stored !== undefined) {
                const candidate = NJson.isNJson(stored) ? (stored.lastId ?? stored.id ?? stored.data) : stored;
                const parsed = NService.#parseIntId(candidate);
                if (parsed !== null) {
                    NService.#lastId = parsed;
                }
            }
        } catch {
            // Conserver la valeur mémoire courante
        }

        return NService.#lastId;
    }

    /**
     * Enregistre le dernier identifiant en mémoire et en stockage local.
     *
     * @static
     * @async
     * @method saveLastId
     * @param {number} [id=NService.#lastId] - Nouvel identifiant entier à persister.
     * @returns {Promise<boolean>} `true` si l'écriture dans `NIDB` a abouti.
     *
     * @example <caption>Exemple 1 : Sauvegarder un identifiant entier</caption>
     * await NService.saveLastId(50);
     * console.log(NService.lastId); // 50
     *
     * @example <caption>Exemple 2 : Persister la valeur courante</caption>
     * const ok = await NService.saveLastId();
     * console.log(typeof ok); // 'boolean'
     */
    static async saveLastId(id = NService.#lastId) {
        const parsed = NService.#parseIntId(id);
        if (parsed !== null) {
            NService.#lastId = parsed;
        }

        if (!NService.#persistLastId || !NIDB.isAvailable) {
            return false;
        }

        try {
            const key = NService.#getStorageKey();
            const savedKey = await NIDB.put(key, {
                lastId: NService.#lastId,
                updatedAt: NDate.timestamp()
            });
            return savedKey !== null;
        } catch {
            return false;
        }
    }

    /**
     * Réinitialise le dernier identifiant du service.
     *
     * @static
     * @async
     * @method resetLastId
     * @param {number} [newId=0] - Valeur entière de réinitialisation.
     * @returns {Promise<number>} La nouvelle valeur entière de `lastId`.
     *
     * @example <caption>Exemple 1 : Remettre le compteur à zéro</caption>
     * const val = await NService.resetLastId();
     * console.log(val); // 0
     *
     * @example <caption>Exemple 2 : Repositionner à un identifiant précis</caption>
     * await NService.resetLastId(250);
     * console.log(NService.lastId); // 250
     */
    static async resetLastId(newId = 0) {
        const parsed = NService.#parseIntId(newId);
        NService.#lastId = parsed !== null ? parsed : 0;
        await NService.saveLastId(NService.#lastId);
        return NService.#lastId;
    }

    // =========================================================================
    // Cycle de vie : Démarrage, Arrêt, Envoi & Actualisation HTTP
    // =========================================================================

    /**
     * Démarre la synchronisation avec le moteur de transport retenu.
     *
     * @static
     * @async
     * @method start
     * @param {Object|string} [options={}] - Options de configuration (objet ou JSON).
     * @returns {Promise<boolean>} `true` si un moteur a démarré, sinon `false`.
     *
     * @example <caption>Exemple 1 : Démarrer avec les options courantes</caption>
     * const ok = await NService.start({ url: 'https://api.monapp.com/events' });
     * console.log(ok, NService.activeDriver, NService.lastId);
     *
     * @example <caption>Exemple 2 : Démarrer en forçant le polling</caption>
     * const ok2 = await NService.start({ url: 'https://api.monapp.com/poll', driver: 'polling' });
     * console.log(ok2, NService.activeDriver); // true 'polling'
     */
    static async start(options = {}) {
        NService.configure(options);

        await NService.stop();
        await NService.loadLastId();

        NService.#isRunning = true;

        const candidates = NService.#getCandidateDrivers(NService.#preferredDriver);
        for (let i = 0; i < candidates.length; i++) {
            const candidate = candidates[i];
            const started = await NService.#startSingleDriver(candidate);
            if (started) {
                NService.#activeDriver = candidate;
                NService.event.emit('connected', { driver: candidate, lastId: NService.#lastId });
                return true;
            }
        }

        NService.#isRunning = false;
        NService.#activeDriver = null;
        NLog.error('NService.start : aucun moteur de transport n\'a pu démarrer.', {
            url: NService.#url,
            preferredDriver: NService.#preferredDriver
        });
        return false;
    }

    /**
     * Arrête le moteur d'écoute actif et ferme la connexion.
     *
     * @static
     * @async
     * @method stop
     * @returns {Promise<boolean>} `true` une fois arrêté.
     *
     * @example <caption>Exemple 1 : Arrêter l'écoute active</caption>
     * await NService.stop();
     * console.log(NService.isRunning, NService.activeDriver); // false null
     *
     * @example <caption>Exemple 2 : Écouter l'événement disconnected</caption>
     * NService.on('disconnected', ({ driver, lastId }) => console.log(driver, lastId));
     * await NService.stop();
     */
    static async stop() {
        const wasRunning = NService.#isRunning;
        const previousDriver = NService.#activeDriver;

        NService.#isRunning = false;
        NService.#clearTimers();
        await NService.#cleanupCurrentDriver();

        if (wasRunning && previousDriver) {
            NService.event.emit('disconnected', { driver: previousDriver, lastId: NService.#lastId });
        }
        return true;
    }

    /**
     * Transmet un identifiant au serveur via le moteur actif.
     *
     * @static
     * @async
     * @method send
     * @param {number} [id=NService.#lastId] - Identifiant entier à transmettre.
     * @returns {Promise<boolean>} `true` si l'identifiant a été envoyé avec succès.
     *
     * @example <caption>Exemple 1 : Envoyer un identifiant entier</caption>
     * NService.configure({ url: 'https://api.monapp.com/events' });
     * const ok = await NService.send(120);
     * console.log(ok, NService.lastId);
     *
     * @example <caption>Exemple 2 : Envoyer le lastId courant</caption>
     * await NService.resetLastId(300);
     * await NService.send();
     */
    static async send(id = NService.#lastId) {
        const intId = NService.#parseIntId(id);
        if (intId === null) {
            return false;
        }

        if (intId !== NService.#lastId) {
            await NService.#handleIncomingId(intId, false);
        }

        const driver = NService.#activeDriver || NService.#resolveBestDriver(NService.#preferredDriver);

        if (driver === 'websocket' && NService.#ws && NService.#ws.readyState === 1) {
            try {
                NService.#ws.send(String(intId));
                return true;
            } catch {
                return false;
            }
        }

        if (NService.#url && NService.isPollingAvailable) {
            try {
                const targetUrl = NService.#buildUrlWithId(NService.#url, intId);
                const response = await NNetwork.post({
                    url: targetUrl,
                    body: String(intId),
                    headers: {
                        'Content-Type': 'text/plain;charset=UTF-8',
                        'Cache-Control': 'no-store, no-cache'
                    },
                    responseType: 'text'
                });

                if (response === null || response === undefined) {
                    NLog.error('NService.send : échec de transmission HTTP.', {
                        url: targetUrl,
                        id: intId
                    });
                    return false;
                }

                const returnedId = NService.#extractIntFromPayload(response);
                if (returnedId !== null) {
                    await NService.#handleIncomingId(returnedId);
                }
                return true;
            } catch (err) {
                NLog.error('NService.send : erreur lors de la transmission.', {
                    error: err?.message || String(err)
                });
                return false;
            }
        }

        return false;
    }

    /**
     * Actualise l'identifiant du service par requête HTTP.
     *
     * @static
     * @async
     * @method refreshId
     * @param {string} [customUrl=''] - URL cible optionnelle (utilise `NService.url` si omise).
     * @returns {Promise<number|null>} Le nouvel identifiant entier synchronisé, ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Actualiser depuis l'URL configurée</caption>
     * const newId = await NService.refreshId();
     * console.log('ID actualisé :', newId);
     *
     * @example <caption>Exemple 2 : Actualiser depuis un endpoint spécifique</caption>
     * const customId = await NService.refreshId('https://api.monapp.com/events/latest');
     * console.log('ID reçu :', customId);
     */
    static async refreshId(customUrl = '') {
        const baseUrl = (NStr.isString(customUrl) && !NStr.isEmpty(NStr.trim(customUrl))) ? NStr.trim(customUrl) : NService.#url;
        if (!baseUrl || !NService.isPollingAvailable) {
            return null;
        }

        try {
            const pollUrl = NService.#buildUrlWithId(baseUrl, NService.#lastId);
            const response = await NNetwork.get({
                url: pollUrl,
                headers: {
                    'Cache-Control': 'no-store, no-cache',
                    'Pragma': 'no-cache'
                },
                responseType: 'text'
            });

            if (response === null || response === undefined) {
                NLog.error('NService.refreshId : échec de récupération HTTP.', {
                    url: pollUrl
                });
                return null;
            }

            const incomingId = NService.#extractIntFromPayload(response);
            if (incomingId !== null) {
                await NService.#handleIncomingId(incomingId);
                return NService.#lastId;
            }
            return null;
        } catch (err) {
            NLog.error('NService.refreshId : erreur lors de l\'actualisation.', {
                error: err?.message || String(err)
            });
            NService.event.emit('error', { driver: 'polling', lastId: NService.#lastId });
            return null;
        }
    }

    /**
     * Alias de `refreshId()` pour actualiser l'identifiant du service.
     *
     * @static
     * @async
     * @method fetchId
     * @param {string} [customUrl=''] - URL cible optionnelle.
     * @returns {Promise<number|null>} Le nouvel identifiant entier synchronisé, ou `null` en cas d'échec.
     *
     * @example <caption>Exemple 1 : Récupérer l'identifiant via fetchId</caption>
     * const id = await NService.fetchId();
     *
     * @example <caption>Exemple 2 : Récupérer depuis une route dédiée</caption>
     * const id2 = await NService.fetchId('https://api.monapp.com/check-id');
     */
    static async fetchId(customUrl = '') {
        return await NService.refreshId(customUrl);
    }

    /**
     * Arrête le service et réinitialise sa configuration.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialiser NService</caption>
     * NService.destroy();
     * console.log(NService.isRunning); // false
     *
     * @example <caption>Exemple 2 : Nettoyage en fin de cycle</caption>
     * NService.destroy();
     * console.log(NService.serviceId); // 'default'
     */
    static destroy() {
        NService.stop();
        NService.#serviceId = 'default';
        NService.#url = '';
        NService.#preferredDriver = 'auto';
        NService.#lastId = 0;
        NService.#persistLastId = true;
        NService.#pollingInterval = 5000;
        NService.#reconnectDelay = 3000;
        NService.#event?.clear?.();
        NService.#event = null;
    }

    // =========================================================================
    // Méthodes privées — Sélection et démarrage d'un moteur unique
    // =========================================================================

    /**
     * Retourne la liste ordonnée des moteurs candidats.
     *
     * @static
     * @private
     * @method #getCandidateDrivers
     * @param {string} [preferred='auto'] - Moteur préféré.
     * @returns {Array<'websocket'|'sse'|'polling'>} Liste des moteurs candidats.
     *
     * @example <caption>Exemple 1 : Résolution automatique</caption>
     * // NService.#getCandidateDrivers('auto');
     *
     * @example <caption>Exemple 2 : Moteur forcé</caption>
     * // NService.#getCandidateDrivers('polling'); // ['polling']
     */
    static #getCandidateDrivers(preferred = 'auto') {
        if (preferred !== 'auto') {
            return [preferred];
        }

        const list = [];
        if (NService.isWebSocketAvailable) list.push('websocket');
        if (NService.isSseAvailable) list.push('sse');
        if (NService.isPollingAvailable) list.push('polling');
        return list;
    }

    /**
     * Résout le premier moteur disponible selon l'ordre de priorité.
     *
     * @static
     * @private
     * @method #resolveBestDriver
     * @param {string} [preferred='auto'] - Moteur préféré.
     * @returns {'websocket'|'sse'|'polling'} Moteur retenu.
     *
     * @example <caption>Exemple 1 : Résolution par défaut</caption>
     * // NService.#resolveBestDriver('auto');
     *
     * @example <caption>Exemple 2 : Moteur explicite</caption>
     * // NService.#resolveBestDriver('sse'); // 'sse'
     */
    static #resolveBestDriver(preferred = 'auto') {
        const candidates = NService.#getCandidateDrivers(preferred);
        return candidates[0] || 'polling';
    }

    /**
     * Démarre le moteur spécifié après fermeture de tout moteur précédent.
     *
     * @static
     * @private
     * @async
     * @method #startSingleDriver
     * @param {'websocket'|'sse'|'polling'} driver - Moteur à initialiser.
     * @returns {Promise<boolean>} `true` si le moteur a démarré.
     *
     * @example <caption>Exemple 1 : Démarrer le polling</caption>
     * // await NService.#startSingleDriver('polling');
     *
     * @example <caption>Exemple 2 : Démarrer WebSocket</caption>
     * // await NService.#startSingleDriver('websocket');
     */
    static async #startSingleDriver(driver) {
        await NService.#cleanupCurrentDriver();

        if (driver === 'websocket') {
            return await NService.#startWebSocketDriver();
        }
        if (driver === 'sse') {
            return await NService.#startSseDriver();
        }
        if (driver === 'polling') {
            return await NService.#startPollingDriver();
        }
        return false;
    }

    /**
     * Établit une connexion WebSocket et transmet `lastId`.
     *
     * @static
     * @private
     * @async
     * @method #startWebSocketDriver
     * @returns {Promise<boolean>} `true` si la connexion WebSocket est ouverte.
     *
     * @example <caption>Exemple 1 : Ouverture WebSocket</caption>
     * // await NService.#startWebSocketDriver();
     *
     * @example <caption>Exemple 2 : Sans URL configurée</caption>
     * // await NService.#startWebSocketDriver(); // false
     */
    static async #startWebSocketDriver() {
        if (!NService.isWebSocketAvailable || !NService.#url) {
            return false;
        }

        const wsUrl = NService.#toWebSocketUrl(NService.#buildUrlWithId(NService.#url, NService.#lastId));
        if (!wsUrl) {
            return false;
        }

        return new Promise((resolve) => {
            let settled = false;
            let socket = null;

            try {
                socket = new WebSocket(wsUrl);
            } catch {
                resolve(false);
                return;
            }

            const connectTimer = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    try { socket.close(); } catch { /* ignore */ }
                    resolve(false);
                }
            }, 5000);

            socket.onopen = () => {
                clearTimeout(connectTimer);
                NService.#ws = socket;
                try {
                    socket.send(String(NService.#lastId));
                } catch {
                    // ignore
                }
                if (!settled) {
                    settled = true;
                    resolve(true);
                }
            };

            socket.onmessage = (event) => {
                if (!NService.#isRunning || NService.#activeDriver !== 'websocket') {
                    return;
                }
                const incomingId = NService.#extractIntFromPayload(event?.data);
                if (incomingId !== null) {
                    NService.#handleIncomingId(incomingId);
                }
            };

            socket.onerror = () => {
                if (!settled) {
                    clearTimeout(connectTimer);
                    settled = true;
                    try { socket.close(); } catch { /* ignore */ }
                    resolve(false);
                } else {
                    NService.event.emit('error', { driver: 'websocket', lastId: NService.#lastId });
                }
            };

            socket.onclose = () => {
                if (!settled) {
                    clearTimeout(connectTimer);
                    settled = true;
                    resolve(false);
                    return;
                }
                if (NService.#isRunning && NService.#activeDriver === 'websocket') {
                    NService.#scheduleReconnectOrFallback('websocket');
                }
            };
        });
    }

    /**
     * Ouvre un flux Server-Sent Events (`EventSource`).
     *
     * @static
     * @private
     * @async
     * @method #startSseDriver
     * @returns {Promise<boolean>} `true` si le flux SSE est ouvert.
     *
     * @example <caption>Exemple 1 : Ouverture SSE</caption>
     * // await NService.#startSseDriver();
     *
     * @example <caption>Exemple 2 : Sans URL configurée</caption>
     * // await NService.#startSseDriver(); // false
     */
    static async #startSseDriver() {
        if (!NService.isSseAvailable || !NService.#url) {
            return false;
        }

        const sseUrl = NService.#buildUrlWithId(NService.#url, NService.#lastId);

        return new Promise((resolve) => {
            let settled = false;
            let source = null;

            try {
                source = new EventSource(sseUrl);
            } catch {
                resolve(false);
                return;
            }

            const connectTimer = setTimeout(() => {
                if (!settled) {
                    settled = true;
                    try { source.close(); } catch { /* ignore */ }
                    resolve(false);
                }
            }, 5000);

            source.onopen = () => {
                clearTimeout(connectTimer);
                NService.#sse = source;
                if (!settled) {
                    settled = true;
                    resolve(true);
                }
            };

            source.onmessage = (event) => {
                if (!NService.#isRunning || NService.#activeDriver !== 'sse') {
                    return;
                }
                const rawCandidate = event?.lastEventId || event?.data;
                const incomingId = NService.#extractIntFromPayload(rawCandidate);
                if (incomingId !== null) {
                    NService.#handleIncomingId(incomingId);
                }
            };

            source.onerror = () => {
                if (!settled) {
                    clearTimeout(connectTimer);
                    settled = true;
                    try { source.close(); } catch { /* ignore */ }
                    resolve(false);
                    return;
                }

                NService.event.emit('error', { driver: 'sse', lastId: NService.#lastId });
                if (NService.#isRunning && NService.#activeDriver === 'sse' && source.readyState === 2) {
                    NService.#scheduleReconnectOrFallback('sse');
                }
            };
        });
    }

    /**
     * Démarre la synchronisation HTTP périodique.
     *
     * @static
     * @private
     * @async
     * @method #startPollingDriver
     * @returns {Promise<boolean>} `true` si le polling est démarré.
     *
     * @example <caption>Exemple 1 : Démarrage polling</caption>
     * // await NService.#startPollingDriver();
     *
     * @example <caption>Exemple 2 : Sans URL</caption>
     * // await NService.#startPollingDriver(); // false
     */
    static async #startPollingDriver() {
        if (!NService.isPollingAvailable || !NService.#url) {
            return false;
        }

        await NService.#pollOnce();
        NService.#scheduleNextPoll();

        return true;
    }

    /**
     * Planifie le prochain cycle de polling après exécution du cycle courant.
     *
     * @static
     * @private
     * @method #scheduleNextPoll
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Planification du cycle suivant</caption>
     * // NService.#scheduleNextPoll();
     *
     * @example <caption>Exemple 2 : Ignoré si arrêté</caption>
     * // NService.#scheduleNextPoll();
     */
    static #scheduleNextPoll() {
        if (!NService.#isRunning) {
            return;
        }
        NService.#pollingTimer = setTimeout(async () => {
            if (!NService.#isRunning || NService.#activeDriver !== 'polling') {
                return;
            }
            await NService.#pollOnce();
            NService.#scheduleNextPoll();
        }, NService.#pollingInterval);
    }

    /**
     * Exécute un cycle de synchronisation HTTP via `refreshId()`.
     *
     * @static
     * @private
     * @async
     * @method #pollOnce
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Cycle unique</caption>
     * // await NService.#pollOnce();
     *
     * @example <caption>Exemple 2 : Appel interne lors du polling</caption>
     * // await NService.#pollOnce();
     */
    static async #pollOnce() {
        await NService.refreshId();
    }

    // =========================================================================
    // Méthodes privées — Nettoyage, Reconnexion & Traitement de l'entier `id`
    // =========================================================================

    /**
     * Ferme et nettoie le moteur actif.
     *
     * @static
     * @private
     * @async
     * @method #cleanupCurrentDriver
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Nettoyage avant arrêt</caption>
     * // await NService.#cleanupCurrentDriver();
     *
     * @example <caption>Exemple 2 : Nettoyage avant changement de moteur</caption>
     * // await NService.#cleanupCurrentDriver();
     */
    static async #cleanupCurrentDriver() {
        NService.#activeDriver = null;

        if (NService.#pollingTimer) {
            clearTimeout(NService.#pollingTimer);
            NService.#pollingTimer = null;
        }

        if (NService.#ws) {
            try {
                NService.#ws.onopen = null;
                NService.#ws.onmessage = null;
                NService.#ws.onerror = null;
                NService.#ws.onclose = null;
                NService.#ws.close();
            } catch {
                // ignore
            }
            NService.#ws = null;
        }

        if (NService.#sse) {
            try {
                NService.#sse.onopen = null;
                NService.#sse.onmessage = null;
                NService.#sse.onerror = null;
                NService.#sse.close();
            } catch {
                // ignore
            }
            NService.#sse = null;
        }
    }

    /**
     * Planifie une reconnexion ou bascule sur le moteur suivant lorsque `'auto'` est actif.
     *
     * @static
     * @private
     * @method #scheduleReconnectOrFallback
     * @param {'websocket'|'sse'|'polling'} failedDriver - Moteur interrompu.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Reconnexion après coupure WebSocket</caption>
     * // NService.#scheduleReconnectOrFallback('websocket');
     *
     * @example <caption>Exemple 2 : Bascule après coupure SSE</caption>
     * // NService.#scheduleReconnectOrFallback('sse');
     */
    static #scheduleReconnectOrFallback(failedDriver) {
        if (!NService.#isRunning) {
            return;
        }

        NService.#clearTimers();
        NService.#reconnectTimer = setTimeout(async () => {
            if (!NService.#isRunning) {
                return;
            }

            if (NService.#preferredDriver === 'auto') {
                const candidates = NService.#getCandidateDrivers('auto');
                const failedIdx = candidates.indexOf(failedDriver);
                const nextCandidates = failedIdx >= 0
                    ? [...candidates.slice(failedIdx + 1), ...candidates.slice(0, failedIdx + 1)]
                    : candidates;

                for (let i = 0; i < nextCandidates.length; i++) {
                    const candidate = nextCandidates[i];
                    const ok = await NService.#startSingleDriver(candidate);
                    if (ok) {
                        NService.#activeDriver = candidate;
                        NService.event.emit('connected', { driver: candidate, lastId: NService.#lastId });
                        return;
                    }
                }
            } else {
                const ok = await NService.#startSingleDriver(failedDriver);
                if (ok) {
                    NService.#activeDriver = failedDriver;
                    NService.event.emit('connected', { driver: failedDriver, lastId: NService.#lastId });
                }
            }
        }, NService.#reconnectDelay);
    }

    /**
     * Annule les minuteurs de polling et de reconnexion.
     *
     * @static
     * @private
     * @method #clearTimers
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Annulation des minuteurs</caption>
     * // NService.#clearTimers();
     *
     * @example <caption>Exemple 2 : Appel lors de stop()</caption>
     * // NService.#clearTimers();
     */
    static #clearTimers() {
        if (NService.#pollingTimer) {
            clearTimeout(NService.#pollingTimer);
            NService.#pollingTimer = null;
        }
        if (NService.#reconnectTimer) {
            clearTimeout(NService.#reconnectTimer);
            NService.#reconnectTimer = null;
        }
    }

    /**
     * Valide un identifiant reçu, le persiste et émet les événements associés.
     *
     * @static
     * @private
     * @async
     * @method #handleIncomingId
     * @param {number} incomingId - Identifiant entier reçu.
     * @param {boolean} [emitEvents=true] - Indique si les événements doivent être émis.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Réception d'un nouvel identifiant</caption>
     * // await NService.#handleIncomingId(42);
     *
     * @example <caption>Exemple 2 : Mise à jour silencieuse</caption>
     * // await NService.#handleIncomingId(42, false);
     */
    static async #handleIncomingId(incomingId, emitEvents = true) {
        const parsed = NService.#parseIntId(incomingId);
        if (parsed === null) {
            return;
        }

        const hasChanged = parsed !== NService.#lastId;
        if (hasChanged) {
            NService.#lastId = parsed;
            await NService.saveLastId(NService.#lastId);
        }

        if (emitEvents) {
            NService.event.emit('id', parsed);
            if (hasChanged) {
                NService.event.emit('change', NService.#lastId);
            }
        }
    }

    /**
     * Convertit une valeur en entier positif ou nul.
     *
     * @static
     * @private
     * @method #parseIntId
     * @param {any} value - Valeur à convertir.
     * @returns {number|null} Entier valide ou `null`.
     *
     * @example <caption>Exemple 1 : Chaîne numérique</caption>
     * // NService.#parseIntId('42') -> 42
     *
     * @example <caption>Exemple 2 : Valeur négative ou invalide</caption>
     * // NService.#parseIntId(-1) -> null
     */
    static #parseIntId(value) {
        if (NNumber.isNumber(value)) {
            const intVal = NNumber.floor(value, 0);
            return intVal >= 0 ? intVal : null;
        }
        if (NStr.isString(value)) {
            const trimmed = NStr.trim(value);
            if (/^\d+$/.test(trimmed)) {
                const intVal = NNumber.toInt(trimmed, -1, 10);
                return Number.isSafeInteger(intVal) && intVal >= 0 ? intVal : null;
            }
        }
        return null;
    }

    /**
     * Extrait un identifiant entier depuis une réponse brute.
     *
     * @static
     * @private
     * @method #extractIntFromPayload
     * @param {any} payload - Données reçues.
     * @returns {number|null} Entier extrait ou `null`.
     *
     * @example <caption>Exemple 1 : Objet JSON</caption>
     * // NService.#extractIntFromPayload('{"lastId":18}') -> 18
     *
     * @example <caption>Exemple 2 : Entier brut</caption>
     * // NService.#extractIntFromPayload(18) -> 18
     */
    static #extractIntFromPayload(payload) {
        const direct = NService.#parseIntId(payload);
        if (direct !== null) {
            return direct;
        }

        if (NStr.isString(payload)) {
            const trimmed = NStr.trim(payload);
            if (NStr.startsWith(trimmed, '{') || NStr.startsWith(trimmed, '[')) {
                const parsedJson = NJson.parse(trimmed, null);
                return parsedJson !== null ? NService.#extractIntFromPayload(parsedJson) : null;
            }
            return null;
        }

        if (payload && typeof payload === 'object') {
            return NService.#parseIntId(payload.id ?? payload.lastId ?? payload.data);
        }

        return null;
    }

    /**
     * Génère la clé de stockage IndexedDB associée au `serviceId`.
     *
     * @static
     * @private
     * @method #getStorageKey
     * @returns {string} Clé de stockage.
     *
     * @example <caption>Exemple 1 : Clé par défaut</caption>
     * // NService.#getStorageKey() -> '__nservice_last_id__:default'
     *
     * @example <caption>Exemple 2 : Clé personnalisée</caption>
     * // NService.#getStorageKey() -> '__nservice_last_id__:orders'
     */
    static #getStorageKey() {
        return `__nservice_last_id__:${NService.#serviceId}`;
    }

    /**
     * Ajoute le paramètre de requête d'identifiant à l'URL cible.
     *
     * @static
     * @private
     * @method #buildUrlWithId
     * @param {string} baseUrl - URL de base.
     * @param {number} id - Identifiant entier.
     * @returns {string} URL complétée.
     *
     * @example <caption>Exemple 1 : URL sans query string</caption>
     * // NService.#buildUrlWithId('https://api.nlib.dev/events', 5) -> 'https://api.nlib.dev/events?id=5'
     *
     * @example <caption>Exemple 2 : URL avec query string existante</caption>
     * // NService.#buildUrlWithId('https://api.nlib.dev/events?v=1', 5) -> 'https://api.nlib.dev/events?v=1&id=5'
     */
    static #buildUrlWithId(baseUrl, id) {
        if (NStr.isEmpty(baseUrl)) return '';
        const sep = NStr.contains(baseUrl, '?') ? '&' : '?';
        return `${baseUrl}${sep}id=${encodeURIComponent(String(id))}`;
    }

    /**
     * Convertit une URL HTTP en URL WebSocket.
     *
     * @static
     * @private
     * @method #toWebSocketUrl
     * @param {string} url - URL d'entrée.
     * @returns {string} URL WebSocket.
     *
     * @example <caption>Exemple 1 : Conversion HTTPS vers WSS</caption>
     * // NService.#toWebSocketUrl('https://api.nlib.dev/ws') -> 'wss://api.nlib.dev/ws'
     *
     * @example <caption>Exemple 2 : URL déjà en WSS</caption>
     * // NService.#toWebSocketUrl('wss://api.nlib.dev/ws') -> 'wss://api.nlib.dev/ws'
     */
    static #toWebSocketUrl(url) {
        if (NStr.isEmpty(url)) return '';
        if (NStr.startsWith(url, 'ws://') || NStr.startsWith(url, 'wss://')) {
            return url;
        }
        if (NStr.startsWith(url, 'https://')) {
            return `wss://${url.slice(8)}`;
        }
        if (NStr.startsWith(url, 'http://')) {
            return `ws://${url.slice(7)}`;
        }
        if (typeof location !== 'undefined' && location.origin) {
            const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
            const host = location.host;
            const path = NStr.startsWith(url, '/') ? url : `/${url}`;
            return `${proto}//${host}${path}`;
        }
        return url;
    }

    /**
     * Normalise un paramètre d'options en objet clé-valeur.
     *
     * @static
     * @private
     * @method #toOptions
     * @param {any} value - Objet ou chaîne JSON candidate.
     * @returns {Object|null} Objet d'options normalisé ou `null`.
     *
     * @example <caption>Exemple 1 : Normaliser un objet</caption>
     * // NService.#toOptions({ pollingInterval: 2000 });
     *
     * @example <caption>Exemple 2 : Normaliser une chaîne JSON</caption>
     * // NService.#toOptions('{"pollingInterval":2000}');
     */
    static #toOptions(value) {
        const parsed = NJson.isNJson(value) && !NArray.isArray(value)
            ? value
            : (NStr.isString(value) ? NJson.parse(value, null) : null);
        return NJson.isNJson(parsed) && !NArray.isArray(parsed) ? parsed : null;
    }
}

export default NService;
