import { describe, it, assert } from '../index.js';
import { NSql, NObject, NIDB } from '../../index.js';

/**
 * Crée un mock minimal d'`indexedDB` (un seul magasin `ntable`) partagé entre les connexions.
 */
function createMockIndexedDB() {
    const dataMap = new Map();
    const stores = [];

    const makeTx = () => {
        const tx = { oncomplete: null, onerror: null, pending: 0 };
        const mk = (value) => {
            const req = { result: value, onsuccess: null, onerror: null };
            tx.pending++;
            queueMicrotask(() => {
                if (req.onsuccess) req.onsuccess({ target: req });
                tx.pending--;
                if (tx.pending === 0 && tx.oncomplete) queueMicrotask(() => tx.oncomplete());
            });
            return req;
        };
        const store = {
            keyPath: 'ntable_KEY',
            indexNames: { contains: () => false },
            createIndex() {},
            put: (v) => { dataMap.set(v.ntable_KEY, v); return mk(v.ntable_KEY); },
            add: (v) => { dataMap.set(v.ntable_KEY, v); return mk(v.ntable_KEY); },
            get: (k) => mk(dataMap.get(k)),
            getAll: () => mk(Array.from(dataMap.values())),
            getAllKeys: () => mk(Array.from(dataMap.keys())),
            delete: (k) => { dataMap.delete(k); return mk(undefined); },
            count: () => mk(dataMap.size)
        };
        tx.objectStore = () => store;
        return tx;
    };

    return {
        dataMap,
        indexedDB: {
            open(_name, version) {
                const req = { result: null, onupgradeneeded: null, onsuccess: null, onerror: null };
                const db = {
                    objectStoreNames: { contains: (n) => stores.includes(n) },
                    createObjectStore(n) {
                        stores.push(n);
                        return { indexNames: { contains: () => false }, createIndex() {} };
                    },
                    transaction: () => makeTx(),
                    close() {}
                };
                req.result = db;
                queueMicrotask(() => {
                    if (req.onupgradeneeded) req.onupgradeneeded({ target: req, oldVersion: 0, newVersion: version });
                    if (req.onsuccess) req.onsuccess({ target: req });
                });
                return req;
            }
        }
    };
}

/**
 * Crée un mock léger de `sql.js` pour tester le cycle de vie, les requêtes,
 * les transactions, les savepoints et les événements de `NSql` en environnement Node.js.
 */
function createMockSqlJs() {
    class MockStatement {
        #sql;
        #db;
        #params = [];
        #rows = [];
        #index = -1;

        constructor(db, sql) {
            this.#db = db;
            this.#sql = sql;
        }

        bind(params = []) {
            this.#params = Array.isArray(params) ? params : [];
            this.#db.boundLog.push({ sql: this.#sql, params: [...this.#params] });
            return true;
        }

        step() {
            if (this.#index === -1) {
                this.#rows = this.#db.executeStatement(this.#sql, this.#params);
            }
            this.#index++;
            return this.#index < this.#rows.length;
        }

        getAsObject() {
            return { ...this.#rows[this.#index] };
        }

        free() {
            return true;
        }
    }

    class MockDatabase {
        constructor(initialBytes = null) {
            this.initialBytes = initialBytes;
            this.closed = false;
            this.runLog = [];
            this.boundLog = [];
            this.tables = new Map();
            this.lastInsertId = 0;
            this.rowsModified = 0;
            this.failOnCreateTable = false;
        }

        run(sql) {
            this.runLog.push(sql);
            if (/^CREATE\s+TABLE/i.test(sql)) {
                if (sql.includes('__FAIL__')) {
                    throw new Error('Syntax error in CREATE TABLE');
                }
                const match = sql.match(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"']?(\w+)[`"']?/i);
                if (match && !this.tables.has(match[1])) {
                    this.tables.set(match[1], []);
                }
            } else if (/^DELETE\s+FROM\s+`?(\w+)`?/i.test(sql)) {
                const match = sql.match(/^DELETE\s+FROM\s+`?(\w+)`?/i);
                if (match && this.tables.has(match[1])) {
                    this.tables.set(match[1], []);
                }
            } else if (/^DROP\s+TABLE\s+IF\s+EXISTS\s+`?(\w+)`?/i.test(sql)) {
                const match = sql.match(/^DROP\s+TABLE\s+IF\s+EXISTS\s+`?(\w+)`?/i);
                if (match) {
                    this.tables.delete(match[1]);
                }
            }
        }

        prepare(sql) {
            return new MockStatement(this, sql);
        }

        executeStatement(sql, params) {
            const trimmed = sql.trim();

            if (/^INSERT\s+INTO\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/^INSERT\s+INTO\s+`?(\w+)`?\s*\(([^)]+)\)/i);
                const table = match[1];
                const cols = match[2].split(',').map((c) => c.trim().replace(/^`|`$/g, ''));
                if (!this.tables.has(table)) this.tables.set(table, []);
                const rows = this.tables.get(table);
                const row = {};
                cols.forEach((c, idx) => { row[c] = params[idx]; });
                if (row.id === undefined) {
                    this.lastInsertId = rows.length + 1;
                    row.id = this.lastInsertId;
                } else {
                    this.lastInsertId = row.id;
                }
                rows.push(row);
                this.rowsModified = 1;
                return [];
            }

            if (/^UPDATE\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/^UPDATE\s+`?(\w+)`?/i);
                const rows = this.tables.get(match[1]) || [];
                this.rowsModified = rows.length > 0 ? 1 : 0;
                return [];
            }

            if (/^DELETE\s+FROM\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/^DELETE\s+FROM\s+`?(\w+)`?/i);
                const rows = this.tables.get(match[1]) || [];
                const count = rows.length;
                if (count > 0) rows.pop();
                this.rowsModified = count > 0 ? 1 : 0;
                return [];
            }

            if (/FROM\s+sqlite_master/i.test(trimmed)) {
                return Array.from(this.tables.keys()).sort().map((name) => ({ name }));
            }

            if (/^PRAGMA\s+table_info\(`?(\w+)`?\)/i.test(trimmed)) {
                return [
                    { name: 'id', type: 'INTEGER', notnull: 1, dflt_value: null, pk: 1 },
                    { name: 'label', type: 'TEXT', notnull: 0, dflt_value: null, pk: 0 }
                ];
            }

            if (/FROM\s+sqlite_sequence/i.test(trimmed)) {
                const table = params[0];
                const rows = this.tables.get(table) || [];
                return rows.length > 0 ? [{ seq: rows.length }] : [];
            }

            if (/^SELECT\s+COUNT\(\*\)\s+AS\s+total\s+FROM\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/FROM\s+`?(\w+)`?/i);
                return [{ total: (this.tables.get(match[1]) || []).length }];
            }

            if (/^SELECT\s+\*\s+FROM\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/FROM\s+`?(\w+)`?/i);
                return [...(this.tables.get(match[1]) || [])];
            }

            if (/^SELECT\s+id\s+FROM\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/FROM\s+`?(\w+)`?/i);
                return (this.tables.get(match[1]) || []).map((r) => ({ id: r.id }));
            }

            if (/^SELECT\s+id,\s*label\s+FROM\s+`?(\w+)`?/i.test(trimmed)) {
                const match = trimmed.match(/FROM\s+`?(\w+)`?/i);
                return (this.tables.get(match[1]) || []).map((r) => ({ id: r.id, label: r.label }));
            }

            return [];
        }

        exec(sql) {
            if (/last_insert_rowid/i.test(sql)) {
                return [{ columns: ['lastId'], values: [[this.lastInsertId]] }];
            }
            return [];
        }

        getRowsModified() {
            return this.rowsModified;
        }

        export() {
            return new Uint8Array([83, 81, 76, 105, 116, 101]); // "SQLite"
        }

        close() {
            this.closed = true;
        }
    }

    return async () => ({ Database: MockDatabase });
}

describe('NSql (database/NSql.js)', () => {
    it('hérite de NObject, expose ses propriétés d\'instance et valide les entrées', async () => {
        const db = NSql.create();
        assert.equal(db instanceof NObject, true);
        assert.equal(NObject.isNObject(db), true);
        assert.equal(db.name, 'sqldb');
        assert.equal(typeof db.isNative, 'boolean');
        assert.equal(db.isInitialized, false);
        assert.equal(db.isOpen, false);
        assert.equal(typeof db.save, 'undefined');
        assert.equal(typeof db.transaction, 'undefined');
        assert.equal(typeof db.execute, 'function');
        assert.equal(typeof db.flushAutoSave, 'function');

        const namedDb = NSql.create({ name: 'custom_db', wasmPath: 123 });
        assert.equal(await namedDb.open(), false);
        assert.equal(namedDb.name, 'custom_db');
        assert.equal(namedDb.isInitialized, false);
        namedDb.destroy();
        assert.equal(namedDb.name, 'sqldb');

        assert.equal(await db.open(), false);
        assert.deepEqual(await db.select('SELECT 1'), []);
        assert.equal(await db.insert('items', {}), false);
        assert.equal(await db.update('items', {}, 'id = 1'), 0);
        assert.equal(await db.query('   '), false);
        assert.deepEqual(await db.select('   '), []);
        assert.equal(await db.selectOne('   '), null);
        assert.deepEqual(await db.selectAll('   '), []);
        assert.equal(await db.countRows('   '), 0);
        assert.equal(await db.getPrimaryKey('   '), null);
        assert.equal(await db.getNextId('   '), 1);

        db.close();
        db.destroy();
    });

    it('construit les clauses SQL de recherche paramétrée et de pagination', () => {
        const db = NSql.create();
        const search = db.buildSearchClause('alice paris', ['nom', 'ville']);
        assert.equal(search.where.includes("LIKE LOWER(:n_word_0) ESCAPE '\\'"), true);
        assert.equal(search.order.includes('CASE WHEN'), true);
        assert.equal(search.order.includes(':n_exact_0'), true);
        assert.equal(search.params.n_exact_0, 'alice');
        assert.equal(search.params.n_word_0, '%alice%');
        assert.equal(Object.keys(search.params).length, 8);

        const escaped = db.buildSearchClause('100% user_1', ['', ' ', 'nom']);
        assert.equal(escaped.params.n_word_0, '%100\\%%');
        assert.equal(escaped.params.n_word_1, '%user\\_1%');
        assert.equal(db.buildSearchClause('   ', ['nom']), null);
        assert.equal(db.buildSearchClause('alice', []), null);
        assert.equal(db.buildSearchClause('alice', ['', '  ']), null);

        assert.equal(db.buildLimitClause(25, 50).trim(), 'LIMIT 50, 25');
        assert.equal(db.buildLimitClause(10).trim(), 'LIMIT 10');
        assert.equal(db.buildLimitClause(0, 50).trim(), 'LIMIT -1 OFFSET 50');
        assert.equal(db.buildLimitClause(0), '');

        db.destroy();
    });

    it('gère scheduleAutoSave / cancelAutoSave / flushAutoSave et execute quand la base est fermée', async () => {
        const db = NSql.create();
        let saveCalled = false;
        db.on('save', () => { saveCalled = true; });

        db.scheduleAutoSave(100);
        assert.equal(db.cancelAutoSave(), true);
        assert.equal(db.cancelAutoSave(), false);
        assert.equal(await db.flushAutoSave(), null);

        db.scheduleAutoSave(100);
        assert.equal(await db.flushAutoSave(), null);
        assert.equal(saveCalled, false);
        assert.equal(await db.execute('SELECT 1'), null);

        db.destroy();
    });

    it('initialise avec dbBinaryData, gère CRUD, execute, schéma, export, flushAutoSave, clear et deleteDb', async () => {
        const prevInitSqlJs = globalThis.initSqlJs;
        globalThis.initSqlJs = createMockSqlJs();

        try {
            // 1. Échec de createTables doit fermer la base et remettre isInitialized à false
            const failDb = NSql.create({
                name: 'fail_db',
                wasmPath: '/assets/sql-wasm.wasm',
                dbStructure: { broken: 'CREATE TABLE __FAIL__ (id INTEGER)' }
            });
            const failInit = await failDb.open();
            assert.equal(failInit, false);
            assert.equal(failDb.isInitialized, false);
            assert.equal(failDb.isOpen, false);
            failDb.destroy();

            // 2. Initialisation avec dbBinaryData et nom trimmé
            const loadedBytes = new Uint8Array([1, 2, 3, 4]);
            const db = NSql.create({
                name: '  shop_db  ',
                wasmPath: '/assets/sql-wasm.wasm',
                dbBinaryData: loadedBytes
            });
            const ok = await db.open();
            assert.equal(ok, true);
            assert.equal(db.name, 'shop_db');
            assert.equal(db.isOpen, true);
            assert.deepEqual(db.rawDatabase.initialBytes, loadedBytes);

            // 3. Création de table, CRUD, execute() retournant directement data
            assert.equal(await db.createTable('items', 'CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT)'), true);
            assert.equal(await db.insert('items', { label: 'Alpha' }), 1);
            assert.equal(await db.insert('items', { label: 'Beta' }), 2);
            assert.equal(await db.countRows('items'), 2);
            assert.equal((await db.selectAll('items')).length, 2);
            assert.deepEqual(await db.selectOne('SELECT * FROM items'), { id: 1, label: 'Alpha' });
            assert.deepEqual(await db.selectAsList('SELECT id FROM items'), [1, 2]);
            assert.deepEqual(await db.selectAsList('SELECT id, label FROM items'), {
                id: [1, 2],
                label: ['Alpha', 'Beta']
            });

            const execInsert = await db.execute('INSERT INTO items (label) VALUES (?)', ['Gamma']);
            assert.equal(execInsert.rowsModified, 1);
            assert.equal(execInsert.lastInsertRowId, 3);

            const execSelect = await db.execute('SELECT * FROM items');
            assert.equal(execSelect.rows.length, 3);
            assert.equal(execSelect.rowsModified, 0);
            assert.equal(execSelect.lastInsertRowId, null);

            await db.select(
                'SELECT val::int FROM `my``table` WHERE note != \':ignored\' AND id = :id AND code = :code -- :comment',
                { ':id': 42, code: 'ok' }
            );
            const lastBound = db.rawDatabase.boundLog[db.rawDatabase.boundLog.length - 1];
            assert.equal(lastBound.sql.includes("':ignored'"), true);
            assert.equal(lastBound.sql.includes('`my``table`'), true);
            assert.equal(lastBound.sql.includes('val::int'), true);
            assert.deepEqual(lastBound.params, [42, 'ok']);

            // 4. Schéma & métadonnées
            assert.deepEqual(await db.getTableFields('items'), ['id', 'label']);
            assert.equal(await db.getPrimaryKey('items'), 'id');
            assert.equal(await db.getNextId('items'), 4);
            const struct = await db.getDbStruct();
            assert.equal(struct.length, 1);
            assert.equal(struct[0].name, 'items');

            // 5. Export, événement 'save' et flushAutoSave() retournant Uint8Array
            const savedEvents = [];
            db.on('save', (evt) => savedEvents.push(evt));
            assert.equal((await db.export()) instanceof Uint8Array, true);
            assert.equal((await db.exportBase64()).length > 0, true);

            db.scheduleAutoSave(500);
            const flushed = await db.flushAutoSave();
            assert.equal(flushed instanceof Uint8Array, true);
            assert.equal(savedEvents.length, 1);
            assert.equal(savedEvents[0].name, 'shop_db');
            assert.equal(savedEvents[0].auto, true);
            assert.equal(savedEvents[0].data instanceof Uint8Array, true);

            // 6. clear() et deleteDb()
            assert.equal(await db.clear(), true);
            assert.equal(await db.countRows('items'), 0);
            assert.equal(await db.deleteDb(), true);
            assert.deepEqual(await db.getDbStruct(), []);

            db.destroy();
        } finally {
            globalThis.initSqlJs = prevInitSqlJs;
        }
    });

    it('persiste la base dans NIDB et la recharge à la réouverture', async () => {
        const prevInitSqlJs = globalThis.initSqlJs;
        const hadIndexedDB = Object.prototype.hasOwnProperty.call(globalThis, 'indexedDB');
        const prevIndexedDB = globalThis.indexedDB;
        const mock = createMockIndexedDB();
        globalThis.initSqlJs = createMockSqlJs();
        globalThis.indexedDB = mock.indexedDB;

        try {
            // 1. Première ouverture : sauvegarde automatique puis persistance
            const db = NSql.create({ name: 'persist_db', wasmPath: '/assets/sql-wasm.wasm' });
            assert.equal(await db.open(), true);
            await db.createTable('items', 'CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT)');
            const saved = await db.flushAutoSave();
            assert.equal(saved instanceof Uint8Array, true);

            const stored = await NIDB.get('__nsql__:persist_db');
            assert.equal(stored instanceof Uint8Array, true);
            assert.deepEqual(Array.from(stored), Array.from(saved));

            // 2. Fermeture avec sauvegarde en attente : l'état est persisté avant fermeture
            await db.insert('items', { label: 'Alpha' });
            db.close();
            await new Promise((resolve) => setTimeout(resolve, 30));
            assert.equal((await NIDB.get('__nsql__:persist_db')) instanceof Uint8Array, true);

            // 3. Réouverture : les données persistées sont rechargées (prioritaires sur dbBinaryData)
            const seed = new Uint8Array([9, 9, 9]);
            const reopened = NSql.create({
                name: 'persist_db',
                wasmPath: '/assets/sql-wasm.wasm',
                dbBinaryData: seed,
                dbStructure: { other: 'CREATE TABLE other (id INTEGER PRIMARY KEY)' }
            });
            assert.equal(await reopened.open(), true);
            assert.deepEqual(Array.from(reopened.rawDatabase.initialBytes), Array.from(stored));
            assert.equal(reopened.rawDatabase.runLog.some((sql) => sql.includes('CREATE TABLE other')), false);
            reopened.destroy();

            // 4. persist: false : aucune lecture ni écriture dans NIDB
            const before = mock.dataMap.size;
            const volatile = NSql.create({ name: 'volatile_db', wasmPath: '/assets/sql-wasm.wasm', persist: false });
            assert.equal(await volatile.open(), true);
            await volatile.createTable('t', 'CREATE TABLE t (id INTEGER PRIMARY KEY)');
            await volatile.flushAutoSave();
            assert.equal(mock.dataMap.size, before);
            volatile.destroy();

            // 5. ignorePersisted: true : ignore la base persistée au chargement tout en conservant persist
            const fresh = NSql.create({
                name: 'persist_db',
                wasmPath: '/assets/sql-wasm.wasm',
                ignorePersisted: true,
                dbStructure: { fresh_tbl: 'CREATE TABLE fresh_tbl (id INTEGER PRIMARY KEY)' }
            });
            assert.equal(await fresh.open(), true);
            assert.equal(fresh.rawDatabase.initialBytes, null);
            assert.equal(fresh.rawDatabase.runLog.some((sql) => sql.includes('CREATE TABLE fresh_tbl')), true);
            fresh.destroy();
        } finally {
            NIDB.close();
            globalThis.initSqlJs = prevInitSqlJs;
            if (hadIndexedDB) {
                globalThis.indexedDB = prevIndexedDB;
            } else {
                delete globalThis.indexedDB;
            }
        }
    });
});
