/**
 * @file NTableSyncEngine.js
 * @module @nlib/js-backend/requests/NTableSyncEngine
 * @description Moteur de synchronisation d'une table locale avec un serveur distant.
 *
 * @see NObject
 * @see NTableRequest
 * @see NTableRequestShared
 */

import { NObject } from '../core/NObject.js';
import NJson from '../utils/NJson.js';
import NNumber from '../utils/NNumber.js';
import NStr from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NLog } from '../log/NLog.js';
import {
    NTableOperation,
    NDataSource,
    NSyncState,
    NJournalEventType,
    NJournalStatus,
    NTableColumn,
    NTableLocalKey,
    NTableErrorCode,
    NFileLinks
} from './NTableRequestShared.js';

/**
 * Contexte fourni par la table synchronisée.
 *
 * @typedef {Object} NTableSyncContext
 * @property {string} table - Nom de la table (getter).
 * @property {string} primaryKey - Clé primaire (getter).
 * @property {Object} repository - Instance de `NTableRequest`.
 * @property {function(): {sql: *, journal: *, syncStore: *, fileStore: *}} getPorts - Dépendances résolues.
 * @property {function(): ({fileFields?: Array<string>}|null)} getSyncInfo - Configuration de synchronisation.
 * @property {function(): boolean} isOnline - Connectivité active.
 * @property {function(Object, string=, Array=): Promise<*>} fetchRemote - Appel réseau.
 * @property {function(Object): Promise<Object>} persistRemoteRecord - Enregistre une ligne serveur en local.
 * @property {function(): void} notifySynced - Notifie qu'une synchronisation a abouti.
 */

/**
 * @class NTableSyncEngine
 * @extends NObject
 * @classdesc Orchestre la synchronisation bidirectionnelle d'une table.
 *
 * @example <caption>Exemple 1 : création et exécution du moteur</caption>
 * const engine = new NTableSyncEngine({ context });
 * const ok = await engine.run();
 *
 * @example <caption>Exemple 2 : exécution avec paramètres de pagination</caption>
 * const engine = new NTableSyncEngine({ context, batchSize: 50, throttleMs: 250 });
 * const ok = await engine.run({ limit: 50 });
 *
 * @example <caption>Exemple 3 : arrêt du moteur</caption>
 * const engine = new NTableSyncEngine({ context });
 * engine.dispose();
 */
export class NTableSyncEngine extends NObject {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /** @type {NTableSyncContext|null} */
    #context = null;

    /** @type {number} */
    #batchSize;

    /** @type {number} */
    #throttleMs;

    /** @type {number} */
    #prefetchDelayMs;

    /** @type {boolean} */
    #running = false;

    /** @type {boolean} */
    #disposed = false;

    /** @type {Promise<void>} */
    #prefetchQueue = Promise.resolve();

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance du moteur de synchronisation.
     *
     * @constructor
     * @param {Object} [options={}] - Options du moteur.
     * @param {NTableSyncContext} [options.context] - Contexte de la table.
     * @param {number} [options.batchSize=20] - Taille d'une page de récupération.
     * @param {number} [options.throttleMs=500] - Pause entre deux opérations.
     * @param {number} [options.prefetchDelayMs=1000] - Pause entre deux téléchargements de fichiers.
     *
     * @example <caption>Exemple 1 : configuration par défaut</caption>
     * const engine = new NTableSyncEngine({ context });
     *
     * @example <caption>Exemple 2 : configuration personnalisée</caption>
     * const engine = new NTableSyncEngine({ context, batchSize: 50, throttleMs: 200 });
     */
    constructor(options = {}) {
        const opts = NJson.isNJson(options) && !NArray.isArray(options) ? options : {};
        super(opts);
        const context = NJson.get(opts, 'context', null);
        if (!context || typeof context !== 'object' || NArray.isArray(context)) {
            NLog.error('NTableSyncEngine : le contexte est obligatoire.', {
                code: NTableErrorCode.SYNC_FAILED
            });
            this.#context = null;
        } else {
            this.#context = context;
        }
        const batchSize = NJson.getInt(opts, 'batchSize', 20);
        const throttleMs = NJson.getInt(opts, 'throttleMs', 500);
        const prefetchDelayMs = NJson.getInt(opts, 'prefetchDelayMs', 1000);
        this.#batchSize = batchSize > 0 ? batchSize : 20;
        this.#throttleMs = throttleMs >= 0 ? throttleMs : 500;
        this.#prefetchDelayMs = prefetchDelayMs >= 0 ? prefetchDelayMs : 1000;
    }

    // =========================================================================
    // API publique
    // =========================================================================

    /**
     * Indique si une passe de synchronisation est en cours.
     *
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : consulter l'état</caption>
     * console.log(engine.isRunning);
     *
     * @example <caption>Exemple 2 : vérifier avant lancement</caption>
     * if (!engine.isRunning) { await engine.run(); }
     */
    get isRunning() {
        return this.#running;
    }

    /**
     * Exécute une passe de synchronisation de la table.
     *
     * @async
     * @method run
     * @param {Object} [request={}] - Paramètres transmis à la récupération.
     * @returns {Promise<boolean>} Résultat de la synchronisation.
     *
     * @example <caption>Exemple 1 : synchronisation complète</caption>
     * const ok = await engine.run();
     *
     * @example <caption>Exemple 2 : synchronisation ciblée</caption>
     * const ok = await engine.run({ listId: ['1', '2'] });
     */
    async run(request = {}) {
        if (!this.#context || this.#running || this.#disposed) {
            return false;
        }
        const syncInfo = this.#context.getSyncInfo();
        if (!syncInfo || !this.#context.isOnline()) {
            return false;
        }

        this.#running = true;
        try {
            const fileFields = NArray.isArray(syncInfo.fileFields) ? syncInfo.fileFields : null;
            await this.#flushPendingDeletes(fileFields);
            await this.#pushPendingChanges(fileFields);

            const pullRequest = NJson.isNJson(request) && !NArray.isArray(request) ? NJson.omit(request, []) : {};
            if (fileFields) {
                NJson.set(pullRequest, 'fileFields', fileFields);
            }
            return await this.#pull(pullRequest, fileFields);
        } catch (error) {
            NLog.error(`NTableSyncEngine.run : synchronisation interrompue (${this.#context.table}).`, {
                code: NTableErrorCode.SYNC_FAILED,
                table: this.#context.table,
                error
            });
            return false;
        } finally {
            this.#running = false;
        }
    }

    /**
     * Arrête les opérations du moteur de synchronisation.
     *
     * @method dispose
     * @returns {void}
     *
     * @example <caption>Exemple 1 : arrêter le moteur</caption>
     * engine.dispose();
     *
     * @example <caption>Exemple 2 : libérer en fin d'usage</caption>
     * if (engine.isRunning) { engine.dispose(); }
     */
    dispose() {
        this.destroy();
    }

    /**
     * Libère les ressources du moteur de synchronisation.
     *
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : détruire le moteur</caption>
     * engine.destroy();
     *
     * @example <caption>Exemple 2 : nettoyage lors de la fermeture</caption>
     * engine.destroy();
     */
    destroy() {
        this.#disposed = true;
        super.destroy();
    }

    // =========================================================================
    // Étape 1 — Suppressions locales en attente
    // =========================================================================

    /**
     * Envoie au serveur les identifiants supprimés localement.
     * @private
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : purger la file des suppressions</caption>
     * // await engine.#flushPendingDeletes(['photo']);
     *
     * @example <caption>Exemple 2 : purger la file de table simple</caption>
     * // await engine.#flushPendingDeletes(null);
     */
    async #flushPendingDeletes(fileFields) {
        const { syncStore } = this.#context.getPorts();
        if (!syncStore) return;

        const table = this.#context.table;
        const pendingIds = await syncStore.getPendingDeletes(table);
        if (!NArray.isArray(pendingIds) || pendingIds.length === 0) return;

        const response = await this.#context.repository.delete({
            type: NTableOperation.SYNC_DELETE,
            fileFields,
            data: pendingIds,
            [NTableLocalKey.DATA_SOURCE]: NDataSource.REMOTE
        });

        if (response && NJson.has(response, this.#context.primaryKey)) {
            const rawConfirmed = NJson.get(response, this.#context.primaryKey, null);
            const confirmedList = NArray.isArray(rawConfirmed) ? rawConfirmed : [rawConfirmed];
            const removedIds = pendingIds.filter((id) =>
                confirmedList.some((confirmed) => confirmed === id || NStr.equals(String(confirmed), String(id)))
            );
            if (removedIds.length > 0) {
                await syncStore.removePendingDeletes(table, removedIds);
            }
        }
    }

    // =========================================================================
    // Étape 2 — Insertions / modifications locales en attente
    // =========================================================================

    /**
     * Rejoue vers le serveur les lignes créées ou modifiées localement.
     * @private
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : envoyer les lignes locales en attente</caption>
     * // await engine.#pushPendingChanges(['photo']);
     *
     * @example <caption>Exemple 2 : envoyer les lignes d'une table simple</caption>
     * // await engine.#pushPendingChanges(null);
     */
    async #pushPendingChanges(fileFields) {
        const { sql, fileStore } = this.#context.getPorts();
        if (!sql) return;

        const table = this.#context.table;
        const pendingRows = await sql.select(
            `SELECT * FROM \`${table}\` WHERE \`${NTableColumn.SYNC_STATE}\` > ${NSyncState.SYNCED}`,
            {}
        );
        if (!NArray.isArray(pendingRows)) return;

        for (const row of pendingRows) {
            if (this.#disposed || !this.#context.isOnline()) return;
            await this.#pushRow(row, fileFields, fileStore);
            await this.#pause(this.#throttleMs);
        }
    }

    /**
     * Envoie une ligne locale en attente vers le serveur.
     * @private
     * @param {Object} row - Ligne locale.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @param {Object|null} fileStore - Stockage de fichiers.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : envoyer une insertion locale</caption>
     * // await engine.#pushRow({ id: 1, n_local: NSyncState.PENDING_INSERT }, null, null);
     *
     * @example <caption>Exemple 2 : envoyer une mise à jour avec fichier</caption>
     * // await engine.#pushRow({ id: 1, n_local: NSyncState.PENDING_UPDATE }, ['photo'], fileStore);
     */
    async #pushRow(row, fileFields, fileStore) {
        const state = NNumber.toInt(NJson.get(row, NTableColumn.SYNC_STATE, 0), 0);
        let operation = null;
        if (state === NSyncState.PENDING_INSERT) operation = NTableOperation.SYNC_INSERT;
        else if (state === NSyncState.PENDING_UPDATE) operation = NTableOperation.SYNC_UPDATE;
        if (!operation) return;

        const record = NJson.omit(row, [NTableColumn.JOURNAL_ID, NTableColumn.SYNC_STATE]);

        const uploads = await this.#attachLocalFiles(record, fileFields, fileStore);
        const request = {
            type: operation,
            data: record,
            fileFields,
            [NTableLocalKey.FILES]: uploads.length > 0 ? uploads : null,
            [NTableLocalKey.DATA_SOURCE]: NDataSource.REMOTE
        };

        const repository = this.#context.repository;
        const response = operation === NTableOperation.SYNC_INSERT
            ? await repository.insert(request)
            : await repository.update(request);

        if (response && NJson.has(response, this.#context.primaryKey) && fileStore) {
            for (const upload of uploads) {
                if (typeof fileStore.release === 'function') {
                    await fileStore.release(upload.name);
                } else if (typeof fileStore.remove === 'function') {
                    await fileStore.remove(upload.name);
                }
            }
        }
    }

    /**
     * Prépare les fichiers locaux d'une ligne en vue de leur téléversement.
     * @private
     * @param {Object} record - Ligne à envoyer.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @param {Object|null} fileStore - Stockage de fichiers.
     * @returns {Promise<Array<{name: string, url: string, file: *}>>} Fichiers à téléverser.
     *
     * @example <caption>Exemple 1 : attacher les fichiers d'une colonne</caption>
     * // const files = await engine.#attachLocalFiles(row, ['photo'], fileStore);
     *
     * @example <caption>Exemple 2 : ligne avec stockage nul</caption>
     * // const files = await engine.#attachLocalFiles(row, ['photo'], null);
     */
    async #attachLocalFiles(record, fileFields, fileStore) {
        const uploads = [];
        if (!fileStore || !NArray.isArray(fileFields)) return uploads;

        for (const field of fileFields) {
            const names = NFileLinks.split(NJson.get(record, field, null));
            if (names.length === 0) continue;

            const urls = [];
            for (const name of names) {
                const file = await fileStore.read(name);
                if (file) {
                    const url = fileStore.toUrl(file);
                    uploads.push({ name, url, file });
                    urls.push(url);
                } else {
                    urls.push(name);
                }
            }
            NJson.set(record, field, urls);
        }
        return uploads;
    }

    // =========================================================================
    // Étape 3 — Récupération des données serveur
    // =========================================================================

    /**
     * Récupère les données serveur de manière complète ou incrémentale.
     * @private
     * @param {Object} request - Paramètres de récupération.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @returns {Promise<boolean>} Résultat de la récupération.
     *
     * @example <caption>Exemple 1 : récupération complète initiale</caption>
     * // const ok = await engine.#pull({}, ['photo']);
     *
     * @example <caption>Exemple 2 : récupération ciblée par identifiants</caption>
     * // const ok = await engine.#pull({ listId: ['1', '2'] }, null);
     */
    async #pull(request, fileFields) {
        const { journal } = this.#context.getPorts();
        if (!journal) {
            return await this.#pullPages(request, fileFields);
        }

        const rawCheckpoint = await journal.getCheckpoint(this.#context.table);
        const checkpoint = (rawCheckpoint === null || rawCheckpoint === undefined || rawCheckpoint === '')
            ? -1
            : NNumber.toInt(rawCheckpoint, -1);
        if (checkpoint <= 0) {
            const completed = await this.#pullPages(request, fileFields);
            if (completed) {
                await this.#commitCheckpoint(journal, null);
            }
            return completed;
        }
        return await this.#pullIncremental(journal, checkpoint, request, fileFields);
    }

    /**
     * Récupère les mises à jour incrémentales pilotées par le journal d'événements.
     * @private
     * @param {Object} journal - Journal d'événements.
     * @param {number} checkpoint - Point de contrôle courant.
     * @param {Object} request - Paramètres de récupération.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @returns {Promise<boolean>} Résultat de la récupération incrémentale.
     *
     * @example <caption>Exemple 1 : appliquer le delta depuis un checkpoint</caption>
     * // const ok = await engine.#pullIncremental(journal, 5, {}, ['photo']);
     *
     * @example <caption>Exemple 2 : delta sur une table simple</caption>
     * // const ok = await engine.#pullIncremental(journal, 12, {}, null);
     */
    async #pullIncremental(journal, checkpoint, request, fileFields) {
        const { sql, fileStore } = this.#context.getPorts();
        const table = this.#context.table;
        const primaryKey = this.#context.primaryKey;

        const entries = await journal.listSince(checkpoint, table);
        if (!NArray.isArray(entries) || entries.length === 0) return true;

        const idsToPull = [];
        const pulledEntryIds = [];
        const deletedEntryIds = [];
        let lastProcessedEntryId = null;

        for (const entry of entries) {
            if (NJson.getInt(entry, 'status', 0) > NJournalStatus.IN_PROGRESS) continue;

            const entryId = NJson.get(entry, 'id', null);
            const recordId = NJson.get(entry, 'recordId', null);
            const type = NJson.getInt(entry, 'type', 0);
            if (type === NJournalEventType.INSERT || type === NJournalEventType.UPDATE) {
                if (recordId === null || recordId === undefined) continue;
                idsToPull.push(String(recordId));
                pulledEntryIds.push(entryId);
                lastProcessedEntryId = entryId;
            } else if (type === NJournalEventType.DELETE) {
                if (sql && recordId !== null && recordId !== undefined) {
                    if (fileStore && NArray.isArray(fileFields)) {
                        const existing = await sql.selectOne(
                            `SELECT * FROM \`${table}\` WHERE \`${primaryKey}\` = :id LIMIT 1`,
                            { id: recordId }
                        );
                        if (existing) {
                            for (const field of fileFields) {
                                for (const link of NFileLinks.split(NJson.get(existing, field, null))) {
                                    await fileStore.release(link);
                                }
                            }
                        }
                    }
                    await sql.delete(table, `\`${primaryKey}\` = :id`, { id: recordId });
                }
                deletedEntryIds.push(entryId);
                lastProcessedEntryId = entryId;
            }
        }

        let pulledOk = true;
        if (idsToPull.length > 0) {
            const pullParams = NJson.set(NJson.omit(request, []), 'listId', idsToPull);
            pulledOk = await this.#pullPages(pullParams, fileFields);
        }

        for (const entryId of deletedEntryIds) {
            await journal.setStatus(entryId, NJournalStatus.DONE);
        }

        if (pulledOk && (pulledEntryIds.length > 0 || deletedEntryIds.length > 0)) {
            for (const entryId of pulledEntryIds) {
                await journal.setStatus(entryId, NJournalStatus.DONE);
            }
            await this.#commitCheckpoint(journal, lastProcessedEntryId);
        }
        return pulledOk;
    }

    /**
     * Télécharge les pages de données serveur et les enregistre localement.
     *
     * @private
     * @param {Object} request - Paramètres de récupération.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @returns {Promise<boolean>} Résultat du téléchargement paginé.
     *
     * @example <caption>Exemple 1 : télécharger toutes les pages</caption>
     * // const ok = await engine.#pullPages({ limit: 20 }, ['photo']);
     *
     * @example <caption>Exemple 2 : télécharger à partir d'un décalage</caption>
     * // const ok = await engine.#pullPages({ limit: 20, limitChange: 20 }, null);
     */
    async #pullPages(request, fileFields) {
        const requestedSize = NJson.getInt(request, 'limit', 0);
        const pageSize = requestedSize > 0 ? requestedSize : this.#batchSize;
        const initialOffset = NJson.getInt(request, 'limitChange', 0);
        let offset = initialOffset > 0 ? initialOffset : 0;

        while (!this.#disposed && this.#context.isOnline()) {
            const payload = NJson.omit(request, []);
            NJson.set(payload, 'type', NJson.get(request, 'type', null) ?? NTableOperation.SYNC_PULL);
            NJson.set(payload, 'limit', pageSize);
            NJson.set(payload, 'limitChange', offset);

            const rows = await this.#context.fetchRemote(payload);
            if (!NArray.isArray(rows)) return false;
            if (rows.length === 0) return true;

            await this.#storePage(rows, fileFields);
            if (rows.length < pageSize) return true;

            offset += pageSize;
            await this.#pause(this.#throttleMs);
        }
        return false;
    }

    /**
     * Enregistre une page de lignes serveur et planifie le préchargement de leurs fichiers.
     * @private
     * @param {Array<Object>} rows - Lignes reçues.
     * @param {Array<string>|null} fileFields - Colonnes de fichiers.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : persister une page avec fichiers</caption>
     * // await engine.#storePage([{ id: 1, photo: 'a.png' }], ['photo']);
     *
     * @example <caption>Exemple 2 : persister une page simple</caption>
     * // await engine.#storePage([{ id: 2, name: 'Bob' }], null);
     */
    async #storePage(rows, fileFields) {
        const primaryKey = this.#context.primaryKey;
        const links = [];

        for (const row of rows) {
            if (!row || !NJson.has(row, primaryKey)) continue;
            const stored = await this.#context.persistRemoteRecord(NJson.omit(row, []));
            if (fileFields) {
                for (const field of fileFields) {
                    links.push(...NFileLinks.split(NJson.get(stored, field, null)));
                }
            }
        }

        if (links.length > 0) {
            this.#queueFilePrefetch(links);
        }
    }

    /**
     * Planifie le préchargement séquentiel des fichiers en arrière-plan.
     * @private
     * @param {Array<string>} links - Liens à précharger.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : mettre en file des fichiers</caption>
     * // engine.#queueFilePrefetch(['a.png', 'b.png']);
     *
     * @example <caption>Exemple 2 : mettre en file un fichier unique</caption>
     * // engine.#queueFilePrefetch(['avatar.jpg']);
     */
    #queueFilePrefetch(links) {
        const { fileStore } = this.#context.getPorts();
        if (!fileStore || typeof fileStore.prefetch !== 'function') return;

        this.#prefetchQueue = this.#prefetchQueue
            .then(async () => {
                for (const link of links) {
                    if (this.#disposed || !this.#context.isOnline()) return;
                    const downloaded = await fileStore.prefetch(link);
                    if (downloaded) {
                        await this.#pause(this.#prefetchDelayMs);
                    }
                }
            })
            .catch((error) => {
                NLog.error(`NTableSyncEngine : préchargement des fichiers échoué (${this.#context.table}).`, {
                    code: NTableErrorCode.FILE_PREFETCH_FAILED,
                    table: this.#context.table,
                    error
                });
            });
    }

    /**
     * Enregistre un point de contrôle dans le journal et notifie la fin de synchronisation.
     * @private
     * @param {Object} journal - Journal d'événements.
     * @param {number|null} entryId - Identifiant de l'entrée à retenir.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : enregistrer un checkpoint automatique</caption>
     * // await engine.#commitCheckpoint(journal, null);
     *
     * @example <caption>Exemple 2 : enregistrer un checkpoint précis</caption>
     * // await engine.#commitCheckpoint(journal, 42);
     */
    async #commitCheckpoint(journal, entryId) {
        const table = this.#context.table;
        await journal.record({ table, recordId: '', type: NJournalEventType.CHECKPOINT });
        await journal.setCheckpoint(table, entryId ?? journal.lastId);
        this.#context.notifySynced();
    }

    // =========================================================================
    // Utilitaires
    // =========================================================================

    /**
     * Suspend l'exécution pendant une durée donnée.
     * @private
     * @param {number} ms - Durée en millisecondes.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : pause de 500 ms</caption>
     * // await engine.#pause(500);
     *
     * @example <caption>Exemple 2 : pause minimale</caption>
     * // await engine.#pause(0);
     */
    #pause(ms) {
        return new Promise((resolve) => this.setTimeout(resolve, ms));
    }
}

export default NTableSyncEngine;
