/**
 * @file NJournal.js
 * @module @nlib/js-backend/log/NJournal
 * @description Gestionnaire du journal des mutations stocké avec NIDB.
 * @see NIDB
 */

import { NArray } from '../utils/NArray.js';
import { NDate } from '../utils/NDate.js';
import { NJson } from '../utils/NJson.js';
import { NNumber } from '../utils/NNumber.js';
import { NStr } from '../utils/NStr.js';
import { NIDB } from '../database/NIDB.js';

/**
 * @class NJournal
 * @classdesc Gestionnaire statique des entrées du journal.
 *
 * @example <caption>Exemple 1 : Enregistrer une mutation</caption>
 * const event = await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
 *
 * @example <caption>Exemple 2 : Enregistrer plusieurs mutations</caption>
 * const events = await NJournal.recordMany([
 *     { table: 'users', recordId: 1, type: 'insert' },
 *     { table: 'users', recordId: 2, type: 'insert' }
 * ]);
 *
 * @example <caption>Exemple 3 : Consulter les mutations récentes</caption>
 * const events = await NJournal.getAll(0, 'users');
 */
export class NJournal {
    /**
     * Préfixe des clés des entrées du journal.
     * @type {string}
     * @private
     */
    static #entryPrefix = 'nlib_journal:entry:';

    /**
     * Clé de stockage du dernier identifiant du journal.
     * @type {string}
     * @private
     */
    static #sequenceKey = 'nlib_journal:meta:lastId';

    /**
     * Clé de stockage du dernier identifiant du journal en ligne.
     * @type {string}
     * @private
     */
    static #onlineLastIdKey = 'nlib_journal:meta:onlineLastId';

    /**
     * Dernier identifiant utilisé par le journal.
     * @type {number}
     * @private
     */
    static #lastId = 0;

    /**
     * Dernier identifiant du journal en ligne.
     * @type {number|null}
     * @private
     */
    static #onlineLastId = null;

    /**
     * Indicateur d'initialisation du compteur du journal.
     * @type {boolean}
     * @private
     */
    static #sequenceInitialized = false;

    /**
     * File des opérations d'écriture du journal.
     * @type {Promise<void>}
     * @private
     */
    static #writeQueue = Promise.resolve();

    /**
     * Fusionne une nouvelle entrée avec l'entrée existante du journal.
     *
     * @static
     * @async
     * @method buildJournal
     * @param {Object} journal - Entrée du journal à fusionner.
     * @param {string} table - Table du journal.
     * @param {string|number|null} [recordId=null] - Identifiant de ligne.
     * @returns {Promise<Object>} Entrée fusionnée du journal.
     *
     * @example <caption>Exemple 1 : Fusionner avec une entrée de ligne existante</caption>
     * const merged = await NJournal.buildJournal({ type: 'update', status: 2 }, 'users', 1);
     *
     * @example <caption>Exemple 2 : Fusionner avec une entrée de table</caption>
     * const tableEntry = await NJournal.buildJournal({ type: 'refresh', state: 3 }, 'users');
     */
    static async buildJournal(journal, table, recordId = null) {
        const oldJournal = await NJournal.get(table, recordId);
        if (oldJournal) {
            return NJson.merge(oldJournal, journal);
        }
        return journal;
    }

    /**
     * Enregistre une entrée dans le journal.
     *
     * @static
     * @async
     * @method record
     * @param {Object} entry - Entrée du journal.
     * @returns {Promise<Object|null>} Entrée enregistrée.
     *
     * @example <caption>Exemple 1 : Enregistrer une insertion</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
     *
     * @example <caption>Exemple 2 : Enregistrer une mise à jour</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'update', after: { name: 'Ada' } });
     */
    static async record(entry) {
        const normalizedEntry = this.#normalizeEntry(entry);
        if (normalizedEntry === null) {
            return null;
        }

        const entries = await this.#enqueueWrite(() => this.#writeNormalizedEntries([normalizedEntry]));
        const entrie = entries === null ? null : entries[0];
        if (NJson.has(entrie, 'id')) {
            const { NWorker } = await import('../worker/NWorker.js');
            NWorker.requestMain('window', {
                type: 'recordJounal',
                entry: entrie
            });
        }
        return entrie;
    }

    /**
     * Met à jour une entrée existante du journal.
     *
     * @static
     * @async
     * @method update
     * @param {Object} entry - Entrée du journal à mettre à jour.
     * @returns {Promise<Object|null>} Entrée mise à jour.
     *
     * @example <caption>Exemple 1 : Mettre à jour le statut d'une entrée</caption>
     * await NJournal.update({ table: 'users', recordId: 1, status: 2 });
     *
     * @example <caption>Exemple 2 : Mettre à jour les données d'une entrée</caption>
     * await NJournal.update({ table: 'users', recordId: 1, type: 'update', after: { name: 'Ada' } });
     */
    static async update(entry) {
        const normalizedEntry = this.#normalizeEntry(entry);
        if (normalizedEntry === null) {
            return null;
        }

        return this.#enqueueWrite(async () => {
            if (!NIDB.isAvailable) {
                return null;
            }

            const key = this.#entryKey(normalizedEntry.table, normalizedEntry.recordId);
            const existing = await NIDB.get(key);
            if (!NJson.isNJson(existing) || NArray.isArray(existing)) {
                return null;
            }

            const updatedEntry = {
                ...existing,
                ...normalizedEntry,
                id: existing.id,
                table: normalizedEntry.table,
                recordId: normalizedEntry.recordId,
                timestamp: NDate.now()
            };

            const written = await NIDB.putMany([{ key, data: updatedEntry }]);
            return written === 1 ? updatedEntry : null;
        });
    }



    /**
     * Enregistre plusieurs entrées dans le journal.
     *
     * @static
     * @async
     * @method recordMany
     * @param {Object[]} entries - Entrées du journal.
     * @returns {Promise<Object[]|null>} Entrées enregistrées.
     *
     * @example <caption>Exemple 1 : Enregistrer deux lignes</caption>
     * await NJournal.recordMany([
     *     { table: 'users', recordId: 1, type: 'insert' },
     *     { table: 'users', recordId: 2, type: 'insert' }
     * ]);
     *
     * @example <caption>Exemple 2 : Enregistrer plusieurs lignes</caption>
     * await NJournal.recordMany([
     *     { table: 'users', recordId: 1, type: 'update' },
     *     { table: 'users', recordId: 2, type: 'delete' }
     * ]);
     */
    static async recordMany(entries) {
        if (!NArray.isArray(entries)) {
            return null;
        }
        if (NArray.isEmpty(entries)) {
            return [];
        }

        const latestEntries = new Map();
        for (const entry of entries) {
            const normalizedEntry = this.#normalizeEntry(entry);
            if (normalizedEntry === null) {
                return null;
            }
            const key = this.#entryKey(normalizedEntry.table, normalizedEntry.recordId);
            latestEntries.delete(key);
            latestEntries.set(key, normalizedEntry);
        }

        return this.#enqueueWrite(() => this.#writeNormalizedEntries([...latestEntries.values()]));
    }

    /**
     * Récupère une entrée du journal selon la table et l'identifiant de ligne.
     *
     * @static
     * @async
     * @method get
     * @param {string} table - Table du journal.
     * @param {string|number|null} [recordId=null] - Identifiant de ligne.
     * @returns {Promise<Object|null>} Entrée du journal.
     *
     * @example <caption>Exemple 1 : Consulter l'entrée d'une table</caption>
     * const event = await NJournal.get('users');
     *
     * @example <caption>Exemple 2 : Consulter l'entrée d'une ligne</caption>
     * const userEvent = await NJournal.get('users', 1);
     */
    static async get(table, recordId = null) {
        if (typeof table !== 'string' || NStr.isEmpty(table)) {
            return null;
        }
        if (recordId !== null && recordId !== undefined
            && typeof recordId !== 'string' && typeof recordId !== 'number') {
            return null;
        }
        if (typeof recordId === 'number' && !NNumber.isNumber(recordId)) {
            return null;
        }

        await this.#writeQueue;
        if (!NIDB.isAvailable) {
            return null;
        }

        const cleanTable = NStr.trim(table);
        const cleanRecordId = recordId === null || recordId === undefined ? null : String(recordId);
        const entry = await NIDB.get(this.#entryKey(cleanTable, cleanRecordId));
        if (!NJson.isNJson(entry) || NArray.isArray(entry)) {
            return null;
        }
        return entry;
    }

    /**
     * Récupère des entrées du journal.
     *
     * @static
     * @async
     * @method getAll
     * @param {number} [id=0] - Identifiant servant de curseur.
     * @param {string|null} [table=null] - Table du journal.
     * @param {string|number|null} [recordId=null] - Identifiant de ligne.
     * @returns {Promise<Object[]|null>} Entrées du journal.
     *
     * @example <caption>Exemple 1 : Consulter une table</caption>
     * const events = await NJournal.getAll(0, 'users');
     *
     * @example <caption>Exemple 2 : Consulter une ligne</caption>
     * const userEvents = await NJournal.getAll(0, 'users', 1);
     */
    static async getAll(id = 0, table = null, recordId = null) {
        await this.#writeQueue;
        const events = await this.#readEntries();
        if (events === null) {
            return null;
        }

        if (recordId !== null && recordId !== undefined
            && typeof recordId !== 'string' && typeof recordId !== 'number') {
            return null;
        }
        if (typeof recordId === 'number' && !NNumber.isNumber(recordId)) {
            return null;
        }

        const cursor = NNumber.isNumber(id) ? id : 0;
        const cleanTable = typeof table === 'string' && !NStr.isEmpty(table) ? NStr.trim(table) : null;
        const cleanRecordId = recordId === null || recordId === undefined ? null : String(recordId);
        return events
            .filter((entry) => (
                entry.id > cursor
                && (cleanTable === null || entry.table === cleanTable)
                && (cleanRecordId === null || entry.recordId === cleanRecordId)
            ))
            .sort((left, right) => left.id - right.id);
    }

    /**
     * Récupère le dernier identifiant du journal.
     *
     * @static
     * @async
     * @method getLatestId
     * @returns {Promise<number|null>} Dernier identifiant.
     *
     * @example <caption>Exemple 1 : Lire le dernier identifiant</caption>
     * const lastId = await NJournal.getLatestId();
     *
     * @example <caption>Exemple 2 : Comparer avec un curseur</caption>
     * const lastId = await NJournal.getLatestId();
     * if (lastId !== null && lastId > cursor) console.log('Nouvelles entrées disponibles');
     */
    static async getLatestId() {
        await this.#writeQueue;
        if (!await this.#initializeSequence()) {
            return null;
        }
        return this.#lastId;
    }

    /**
     * Définit le dernier identifiant du journal en ligne.
     *
     * @async
     * @static
     * @method setOnlineLastId
     * @param {number|null} id - Identifiant en ligne.
     * @returns {Promise<boolean>} Résultat de l'enregistrement.
     *
     * @example <caption>Exemple 1 : Enregistrer l'identifiant reçu</caption>
     * await NJournal.setOnlineLastId(123);
     *
     * @example <caption>Exemple 2 : Réinitialiser l'identifiant</caption>
     * await NJournal.setOnlineLastId(null);
     */
    static async setOnlineLastId(id) {
        if (id !== null && (!NNumber.isInteger(id) || id < 0)) {
            return false;
        }
        return this.#enqueueWrite(async () => {
            if (!NIDB.isAvailable) {
                return false;
            }
            const written = await NIDB.putMany([
                { key: this.#onlineLastIdKey, data: id }
            ]);
            if (written !== 1) {
                return false;
            }
            this.#onlineLastId = id;
            return true;
        });
    }

    /**
     * Récupère le dernier identifiant du journal en ligne.
     *
     * @async
     * @static
     * @method getOnlineLastId
     * @returns {Promise<number|null>} Identifiant en ligne.
     *
     * @example <caption>Exemple 1 : Lire l'identifiant</caption>
     * const onlineLastId = await NJournal.getOnlineLastId();
     *
     * @example <caption>Exemple 2 : Vérifier la disponibilité</caption>
     * const onlineLastId = await NJournal.getOnlineLastId();
     * if (onlineLastId !== null) console.log(onlineLastId);
     */
    static async getOnlineLastId() {
        return this.#enqueueWrite(async () => {
            if (!NIDB.isAvailable) {
                return null;
            }
            const onlineLastId = await NIDB.get(this.#onlineLastIdKey);
            if (onlineLastId === null || onlineLastId === undefined) {
                this.#onlineLastId = null;
                return null;
            }
            if (!NNumber.isInteger(onlineLastId) || onlineLastId < 0) {
                return null;
            }
            this.#onlineLastId = onlineLastId;
            return this.#onlineLastId;
        });
    }

    /**
     * Compte les entrées du journal.
     *
     * @static
     * @async
     * @method count
     * @param {string|null} [table=null] - Table du journal.
     * @returns {Promise<number|null>} Nombre d'entrées.
     *
     * @example <caption>Exemple 1 : Compter toutes les entrées</caption>
     * const total = await NJournal.count();
     *
     * @example <caption>Exemple 2 : Compter les entrées d'une table</caption>
     * const userTotal = await NJournal.count('users');
     */
    static async count(table = null) {
        const entries = await this.getAll(0, table);
        return entries === null ? null : entries.length;
    }

    /**
     * Supprime des entrées du journal.
     *
     * @static
     * @async
     * @method clear
     * @param {string|null} [table=null] - Table du journal.
     * @returns {Promise<boolean>} Résultat de la suppression.
     *
     * @example <caption>Exemple 1 : Vider une table</caption>
     * await NJournal.clear('users');
     *
     * @example <caption>Exemple 2 : Vider le journal</caption>
     * await NJournal.clear();
     */
    static async clear(table = null) {
        return this.#enqueueWrite(async () => {
            if (!NIDB.isAvailable) {
                return false;
            }

            const cleanTable = typeof table === 'string' && !NStr.isEmpty(table) ? NStr.trim(table) : null;
            let keysToDelete = [];
            if (cleanTable === null) {
                const keys = await NIDB.getAllKeys();
                keysToDelete = keys.filter((key) => (
                    typeof key === 'string' && key.startsWith(this.#entryPrefix)
                ));
            } else {
                const entries = await this.#readEntries();
                if (entries === null) {
                    return false;
                }
                keysToDelete = entries
                    .filter((entry) => entry.table === cleanTable)
                    .map((entry) => this.#entryKey(entry.table, entry.recordId));
            }

            for (const key of keysToDelete) {
                if (!await NIDB.delete(key)) {
                    return false;
                }
            }
            return true;
        });
    }

    /**
     * Sérialise une opération d'écriture.
     *
     * @static
     * @method #enqueueWrite
     * @private
     * @param {Function} operation - Opération à exécuter.
     * @returns {Promise<any>} Résultat de l'écriture.
     *
     * @example <caption>Exemple 1 : Écriture d'une entrée</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
     *
     * @example <caption>Exemple 2 : Écriture par lot</caption>
     * await NJournal.recordMany([{ table: 'users', recordId: 1, type: 'update' }]);
     */
    static #enqueueWrite(operation) {
        const result = this.#writeQueue.then(operation);
        this.#writeQueue = result.then(() => undefined, () => undefined);
        return result;
    }

    /**
     * Prépare une entrée pour son enregistrement.
     *
     * @static
     * @method #normalizeEntry
     * @private
     * @param {Object} entry - Entrée JSON à normaliser.
     * @returns {Object|null} Entrée préparée.
     *
     * @example <caption>Exemple 1 : Préparer une entrée de ligne</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
     *
     * @example <caption>Exemple 2 : Préparer une entrée de table</caption>
     * await NJournal.recordMany([{ table: 'users', type: 'refresh' }]);
     */
    static #normalizeEntry(entry) {
        if (!NJson.isNJson(entry) || NArray.isArray(entry) || !NJson.has(entry, 'table')) {
            return null;
        }

        const table = NStr.trim(NJson.getString(entry, 'table', ''));
        if (NStr.isEmpty(table)) {
            return null;
        }

        const rawRecordId = NJson.get(entry, 'recordId', null);
        if (rawRecordId !== null && rawRecordId !== undefined
            && typeof rawRecordId !== 'string' && typeof rawRecordId !== 'number') {
            return null;
        }
        if (typeof rawRecordId === 'number' && !NNumber.isNumber(rawRecordId)) {
            return null;
        }

        return {
            ...entry,
            table,
            recordId: rawRecordId === null || rawRecordId === undefined ? null : String(rawRecordId)
        };
    }

    /**
     * Enregistre un groupe d'entrées préparées.
     *
     * @static
     * @async
     * @method #writeNormalizedEntries
     * @private
     * @param {Object[]} entries - Entrées normalisées à enregistrer.
     * @returns {Promise<Object[]|null>} Entrées enregistrées.
     *
     * @example <caption>Exemple 1 : Enregistrer une entrée préparée</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
     *
     * @example <caption>Exemple 2 : Enregistrer un groupe d'entrées</caption>
     * await NJournal.recordMany([{ table: 'users', type: 'refresh' }]);
     */
    static async #writeNormalizedEntries(entries) {
        if (!await this.#initializeSequence()) {
            return null;
        }

        let lastId = this.#lastId;
        const savedEntries = entries.map((entry) => {
            lastId = Math.max(NDate.timestamp(), lastId + 1);
            return {
                ...entry,
                id: lastId,
                timestamp: NDate.now()
            };
        });

        const items = [
            { key: this.#sequenceKey, data: lastId },
            ...savedEntries.map((entry) => ({
                key: this.#entryKey(entry.table, entry.recordId),
                data: entry
            }))
        ];
        if (await NIDB.putMany(items) !== items.length) {
            return null;
        }

        this.#lastId = lastId;
        return savedEntries;
    }

    /**
     * Initialise le compteur du journal.
     *
     * @static
     * @async
     * @method #initializeSequence
     * @private
     * @returns {Promise<boolean>} État d'initialisation.
     *
     * @example <caption>Exemple 1 : Lire le compteur</caption>
     * await NJournal.getLatestId();
     *
     * @example <caption>Exemple 2 : Enregistrer une mutation</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'update' });
     */
    static async #initializeSequence() {
        if (!NIDB.isAvailable) {
            return false;
        }
        if (this.#sequenceInitialized) {
            return true;
        }

        const storedId = Number(await NIDB.get(this.#sequenceKey));
        const entries = await this.#readEntries();
        if (entries === null) {
            return false;
        }

        const entryId = entries.reduce((latest, entry) => Math.max(latest, entry.id), 0);
        this.#lastId = Math.max(Number.isSafeInteger(storedId) ? storedId : 0, entryId);
        this.#sequenceInitialized = true;
        return true;
    }

    /**
     * Lit les entrées enregistrées.
     *
     * @static
     * @async
     * @method #readEntries
     * @private
     * @returns {Promise<Object[]|null>} Entrées du journal.
     *
     * @example <caption>Exemple 1 : Lire le journal</caption>
     * const events = await NJournal.getAll();
     *
     * @example <caption>Exemple 2 : Compter les entrées</caption>
     * const count = await NJournal.count();
     */
    static async #readEntries() {
        if (!NIDB.isAvailable) {
            return null;
        }

        const keys = await NIDB.getAllKeys();
        const entries = [];
        for (const key of keys) {
            if (typeof key !== 'string' || !key.startsWith(this.#entryPrefix)) {
                continue;
            }
            const entry = await NIDB.get(key);
            if (!NJson.isNJson(entry) || NArray.isArray(entry)) {
                continue;
            }
            const id = NJson.getNumber(entry, 'id', 0);
            const table = NJson.getString(entry, 'table', '');
            if (id > 0 && table) {
                entries.push({ ...entry, id, table });
            }
        }
        return entries;
    }

    /**
     * Construit une clé de stockage d'entrée.
     *
     * @static
     * @method #entryKey
     * @private
     * @param {string} table - Nom de la table.
     * @param {string|null} recordId - Identifiant de ligne.
     * @returns {string} Clé de stockage.
     *
     * @example <caption>Exemple 1 : Enregistrer une entrée de ligne</caption>
     * await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
     *
     * @example <caption>Exemple 2 : Enregistrer une entrée de table</caption>
     * await NJournal.record({ table: 'users', type: 'refresh' });
     */
    static #entryKey(table, recordId) {
        return `${this.#entryPrefix}${NJson.stringify([table, recordId])}`;
    }
}

export default NJournal;