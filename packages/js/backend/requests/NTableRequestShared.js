/**
 * @file NTableRequestShared.js
 * @module @nlib/js-backend/requests/NTableRequestShared
 * @description Constantes, codes d'erreur, utilitaires et contrats partagés par `NTableRequest` et `NTableSyncEngine`.
 */

import NStr from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';

// =============================================================================
// Énumérations
// =============================================================================

/**
 * Types d'opération de requête de table.
 * @readonly
 * @enum {string}
 */
export const NTableOperation = Object.freeze({
    FIND_ONE: 'GET',
    FIND_MANY: 'GETS',
    INSERT: 'INSERT',
    UPDATE: 'UPDATE',
    DELETE: 'DELETE',
    SYNC_INSERT: 'SYNC_INSERT',
    SYNC_UPDATE: 'SYNC_UPDATE',
    SYNC_DELETE: 'SYNC_DELETE',
    SYNC_PULL: 'SYNCDATAS'
});

/**
 * Source de données demandée pour une requête.
 * @readonly
 * @enum {string}
 */
export const NDataSource = Object.freeze({
    AUTO: 'auto',
    LOCAL: 'local',
    REMOTE: 'remote'
});

/**
 * État de synchronisation d'une ligne locale (colonne `n_local`).
 * @readonly
 * @enum {number}
 */
export const NSyncState = Object.freeze({
    SYNCED: 1,
    PENDING_INSERT: 2,
    PENDING_UPDATE: 3
});

/**
 * Type d'événement du journal (ancienne colonne `event_type`).
 * @readonly
 * @enum {number}
 */
export const NJournalEventType = Object.freeze({
    CHECKPOINT: 0,
    INSERT: 1,
    UPDATE: 2,
    DELETE: 3
});

/**
 * Statut d'une entrée du journal (ancienne colonne `statut`).
 * - `PENDING`     : la copie locale est périmée, un rafraîchissement réseau est nécessaire.
 * - `IN_PROGRESS` : un rafraîchissement est en cours.
 * - `DONE`        : traité.
 * - `DELETED`     : suppression confirmée par le serveur.
 * @readonly
 * @enum {number}
 */
export const NJournalStatus = Object.freeze({
    PENDING: 0,
    IN_PROGRESS: 1,
    DONE: 2,
    DELETED: 3
});

/**
 * Noms des colonnes techniques de suivi de synchronisation.
 * @readonly
 * @enum {string}
 */
export const NTableColumn = Object.freeze({
    SYNC_STATE: 'n_local',
    JOURNAL_ID: 'nevent_id'
});

/**
 * Clés de requête réservées au traitement local.
 * @readonly
 * @enum {string}
 */
export const NTableLocalKey = Object.freeze({
    SQL: 'sql',
    PARAMS: 'params',
    COUNT_SQL: 'countSql',
    COUNT_PARAMS: 'countParams',
    WHERE: 'where',
    DATA_SOURCE: 'dataSource',
    REQUEST_KEY: 'requestKey',
    FILES: 'files'
});

/**
 * Codes d'erreur transmis à `NLog`.
 * @readonly
 * @enum {string}
 */
export const NTableErrorCode = Object.freeze({
    UNKNOWN_OPERATION: 'UNKNOWN_OPERATION_TYPE',
    INVALID_DATA: 'INVALID_DATA',
    INVALID_UPDATE_REQUEST: 'INVALID_UPDATE_REQUEST',
    INVALID_DELETE_REQUEST: 'INVALID_DELETE_REQUEST',
    REMOTE_REQUEST_FAILED: 'REMOTE_REQUEST_FAILED',
    BACKGROUND_SYNC_FAILED: 'BACKGROUND_SYNC_FAILED',
    SYNC_FAILED: 'SYNC_FAILED',
    FILE_PREFETCH_FAILED: 'FILE_PREFETCH_FAILED'
});

// =============================================================================
// Utilitaires
// =============================================================================

/**
 * Utilitaire de manipulation des listes de liens de fichiers.
 *
 * @example <caption>Exemple 1 : découper une chaîne de liens</caption>
 * const list = NFileLinks.split('a.png, b.png');
 *
 * @example <caption>Exemple 2 : normaliser un tableau de liens</caption>
 * const list = NFileLinks.split([' a.png ', 'b.png']);
 *
 * @example <caption>Exemple 3 : recomposer une chaîne de liens</caption>
 * const text = NFileLinks.join(['a.png', 'b.png']);
 */
export const NFileLinks = Object.freeze({
    /**
     * Découpe une chaîne ou un tableau de liens en éléments nettoyés.
     *
     * @param {string|Array<string>|null|undefined} value - Valeur source de liens.
     * @returns {Array<string>} Tableau de liens nettoyés.
     *
     * @example <caption>Exemple 1 : depuis une chaîne</caption>
     * const links = NFileLinks.split('a.png, b.png');
     *
     * @example <caption>Exemple 2 : depuis un tableau</caption>
     * const links = NFileLinks.split(['a.png', ' b.png ']);
     */
    split(value) {
        if (NArray.isArray(value)) {
            return value
                .map((item) => NStr.trim(item == null ? '' : String(item)))
                .filter((item) => !NStr.isEmpty(item));
        }
        if (NStr.isString(value)) {
            return NStr.split(value, ',')
                .map((item) => NStr.trim(item))
                .filter((item) => !NStr.isEmpty(item));
        }
        return [];
    },

    /**
     * Regroupe un tableau de liens en une chaîne séparée par des virgules.
     *
     * @param {Array<string>} links - Liens à regrouper.
     * @returns {string} Chaîne de liens formatée.
     *
     * @example <caption>Exemple 1 : joindre plusieurs liens</caption>
     * const joined = NFileLinks.join(['a.png', 'b.png']);
     *
     * @example <caption>Exemple 2 : valeur vide</caption>
     * const empty = NFileLinks.join([]);
     */
    join(links) {
        return NArray.isArray(links) ? NFileLinks.split(links).join(',') : '';
    }
});

// =============================================================================
// Contrats (typedefs) — ce que NTableRequest attend de son environnement
// =============================================================================

/**
 * Requête normalisée construite à partir des paramètres fournis à `NTableRequest`.
 *
 * @typedef {Object} NTableQuery
 * @property {string} operation - Valeur de {@link NTableOperation}.
 * @property {string} dataSource - Valeur de {@link NDataSource}.
 * @property {string} sql - Requête SQL locale.
 * @property {Object|Array|null} params - Paramètres de `sql`.
 * @property {string} countSql - Requête SQL de comptage locale.
 * @property {Object|Array|null} countParams - Paramètres de `countSql`.
 * @property {string} where - Clause WHERE pour les mises à jour et suppressions locales.
 * @property {Object|null} data - Données à écrire.
 * @property {string} requestKey - Clé de dédoublonnage réseau.
 * @property {boolean} asList - Indique si les lignes sont retournées sous forme de listes.
 * @property {Array<string>|null} fileFields - Colonnes contenant des liens de fichiers.
 * @property {Array<{name?: string, url: string, file: *}>|null} files - Fichiers à téléverser.
 * @property {Object} remotePayload - Charge utile transmise au serveur.
 */

/**
 * Résultat d'une sélection multiple.
 *
 * @typedef {Object} NTableListResult
 * @property {Array<Object>} items - Lignes retournées.
 * @property {number} total - Nombre de lignes correspondant à la requête de comptage.
 * @property {number} tableTotal - Nombre total de lignes de la table.
 * @property {boolean} isUpToDate - Indique si les données proviennent du serveur ou du mode local exclusif.
 * @property {string} origin - Valeur de {@link NDataSource}.
 */

/**
 * Résultat d'une suppression : liste des identifiants supprimés sous la clé primaire,
 * et lignes supprimées sous `data` (même forme que la réponse du serveur).
 *
 * @typedef {Object} NTableDeleteResult
 * @property {Array<string|number>} [primaryKeyName] - Identifiants supprimés (la clé porte le nom de la clé primaire).
 * @property {Array<Object>} data - Lignes supprimées.
 */

/**
 * Entrée du journal d'événements.
 *
 * @typedef {Object} NJournalEntry
 * @property {number} id - Identifiant de l'entrée.
 * @property {number} type - Valeur de {@link NJournalEventType}.
 * @property {number} status - Valeur de {@link NJournalStatus}.
 * @property {string|number} recordId - Identifiant de la ligne concernée.
 */

/**
 * Journal d'événements (ancien `Util.log()`).
 *
 * @typedef {Object} NEventJournal
 * @property {number} lastId - Identifiant de la dernière entrée (ancien `getLastId()`).
 * @property {number} previousLastId - Identifiant précédent (ancien `getOldLastId()`).
 * @property {function(Object): Promise<void>} record - `({ table, recordId, type, before, after, status })` (ancien `addNevent`). `status` est le 7e paramètre historique.
 * @property {function({afterId: number, table: string, recordId: *}): Promise<NJournalEntry|null>} findLastEntry - Dernière entrée d'une ligne après `afterId` (ancien `getLastNevent`).
 * @property {function(number, number): Promise<void>} setStatus - `(entryId, status)` (ancien `setNeventStatut`).
 * @property {function(string): Promise<number>} getCheckpoint - Point de contrôle de la table, `-1` si aucun (ancien `getTableIdNevent`).
 * @property {function(string, number): Promise<void>} setCheckpoint - `(table, entryId)` (ancien `setTableIdNevent`).
 * @property {function(number, string): Promise<Array<NJournalEntry>>} listSince - Entrées à traiter après le point de contrôle (ancien `getNevent`, avec son filtre `n_local != 1`).
 */

/**
 * File des suppressions locales en attente d'envoi au serveur.
 *
 * @typedef {Object} NSyncStore
 * @property {function(string): Promise<Array<*>>} getPendingDeletes - Liste des identifiants en attente pour une table.
 * @property {function(string, Array<*>): Promise<void>} addPendingDeletes - Ajoute des identifiants à la file de suppression.
 * @property {function(string, Array<*>): Promise<void>} removePendingDeletes - Retire des identifiants de la file de suppression.
 * @property {function(string, *): Promise<boolean>} [hasPendingDelete] - Vérifie la présence d'un identifiant en attente.
 */

/**
 * Stockage local des fichiers avec comptage de références.
 *
 * @typedef {Object} NFileStore
 * @property {function(string): Promise<boolean>} has - Vérifie la présence locale d'un fichier.
 * @property {function(string): Promise<*>} read - Lit un fichier stocké localement.
 * @property {function(string, *): Promise<string>} save - Enregistre un fichier localement et retourne son nom.
 * @property {function(string): Promise<number>} retain - Incrémente le compteur de références d'un fichier.
 * @property {function(string): Promise<number>} release - Décrémente le compteur de références d'un fichier.
 * @property {function(string): Promise<void>} remove - Supprime un fichier et son compteur.
 * @property {function(*): string} toUrl - Génère l'URL locale d'un fichier.
 * @property {function(string): Promise<boolean>} [prefetch] - Précharge un fichier distant en cache local.
 */

/**
 * Passerelle réseau. Le gestionnaire de requêtes (`this.request()`) l'implémente.
 *
 * @typedef {Object} NRemoteGateway
 * @property {function(Object, string=, Array=): Promise<*>} fetchRemote - `(payload, requestCode?, files?)`.
 * @property {function(): boolean} [isOnlineMode] - Mode en ligne autorisé.
 * @property {function(string): boolean} [hasPendingRequest] - Une requête de même `requestCode` est en cours.
 * @property {function(string): Promise<*>} [awaitPendingRequest] - Attend le résultat de cette requête.
 * @property {function(string): void} [notifyTableSynced] - Appelé après une synchronisation réussie (ancien `NWorker.toMainThread({ type: 'toService' })`).
 * @property {function(Object): *} [toNewEvent] - Diffuse un changement de donnée.
 * @property {function(string): ({fileFields?: Array<string>}|null)} [getSyncTableInfo] - Configuration de synchronisation de la table.
 */
