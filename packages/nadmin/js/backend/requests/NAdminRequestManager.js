import { NRequestManager, NTableRequest, NNetwork, NStorage, NSql, NJson, NConfig } from '@nlib/js-backend';

/**
 * Gestionnaire de requêtes NAdmin étendant `NRequestManager`, conçu pour être exécuté
 * par `NWorker` (`NWorker.request('request', req)`).
 *
 * Centralise la communication AJAX (`NNetwork`) vers `NAdminServer` (`NRequestManager` PHP),
 * l'authentification Bearer (`NStorage`) et la mise en cache locale temporaire (`NSql`).
 *
 * @example
 * NWorker.setRequestManager(new NAdminRequestManager({ apiUrl: '/admin/api' }));
 * const res = await NWorker.request('request', { type: 'TABLES' });
 *
 * @example
 * const rows = await NWorker.request('request', { table: 'users', type: 'GETS', page: 1, limit: 25 });
 */
export class NAdminRequestManager extends NRequestManager {
    #storageKey = 'nadmin_token';
    #pendingStorageKey = 'nadmin_pending_token';
    #localCacheReady = false;

    /**
     * Initialise `NAdminRequestManager`.
     *
     * @param {Object} [options={}] - Options (`storageKey`, `tables`, `synchronizer`).
     *
     * @example
     * const manager = new NAdminRequestManager();
     *
     * @example
     * class CustomAdminManager extends NAdminRequestManager {}
     */
    constructor(options = {}) {
        super(options);
        this.#storageKey = String(options.storageKey || 'nadmin_token');
        this.#pendingStorageKey = `${this.#storageKey}_pending`;
    }

    /**
     * Retourne l'URL de l'endpoint AJAX `NAdminServer` construite depuis `NConfig.getString('baseUrl', '')`.
     *
     * @returns {string} URL de l'API (`${baseUrl}/admin/api` ou `'/admin/api'`).
     *
     * @example
     * const url = manager.apiUrl;
     *
     * @example
     * console.log(manager.apiUrl); // '/admin/api'
     */
    get apiUrl() {
        const baseUrl = NConfig.getString('baseUrl', '').replace(/\/+$/, '');
        return baseUrl ? `${baseUrl}/admin/api` : '/admin/api';
    }

    /**
     * Retourne le jeton Bearer stocké dans `NStorage`.
     *
     * @returns {string} Jeton ou chaîne vide.
     *
     * @example
     * const token = manager.getToken();
     *
     * @example
     * const connected = manager.isAuthenticated();
     */
    getToken() {
        return NStorage.getString(this.#storageKey, '');
    }

    /**
     * Enregistre ou supprime le jeton Bearer dans `NStorage`.
     *
     * @param {string|null} token - Jeton ou `null`.
     * @returns {void}
     *
     * @example
     * manager.setToken('abc');
     *
     * @example
     * manager.setToken(null);
     */
    setToken(token) {
        if (!token) {
            NStorage.remove(this.#storageKey);
            return;
        }
        NStorage.set(this.#storageKey, String(token));
    }

    /**
     * Retourne le jeton temporaire d'attente de code d'accès stocké dans `NStorage`.
     *
     * @returns {string} Jeton temporaire ou chaîne vide.
     *
     * @example
     * const pending = manager.getPendingToken();
     *
     * @example
     * if (manager.getPendingToken()) { win.navigate('/access-code'); }
     */
    getPendingToken() {
        return NStorage.getString(this.#pendingStorageKey, '');
    }

    /**
     * Enregistre ou supprime le jeton temporaire d'attente de code d'accès dans `NStorage`.
     *
     * @param {string|null} token - Jeton temporaire ou `null`.
     * @returns {void}
     *
     * @example
     * manager.setPendingToken('pending-jwt');
     *
     * @example
     * manager.setPendingToken(null);
     */
    setPendingToken(token) {
        if (!token) {
            NStorage.remove(this.#pendingStorageKey);
            return;
        }
        NStorage.set(this.#pendingStorageKey, String(token));
    }

    /**
     * Indique si une session administrateur est active.
     *
     * @returns {boolean} `true` si un jeton est présent.
     *
     * @example
     * const ok = manager.isAuthenticated();
     *
     * @example
     * if (!manager.isAuthenticated()) { win.navigate('/login'); }
     */
    isAuthenticated() {
        return Boolean(this.getToken());
    }

    /**
     * Exécute une requête NAdmin : délègue aux `NTableRequest` locaux si enregistrés pour `isLocalOnly`,
     * ou envoie la requête AJAX au `NRequestManager` PHP de `NAdminServer`.
     *
     * @param {Object} [req={}] - Requête (`type`, `table`, `data`, `id`, `page`, `limit`, `search`, `sql`, etc.).
     * @returns {Promise<any>} Réponse du serveur ou du cache local `NSql`.
     *
     * @example
     * const res = await manager.execute({ type: 'LOGIN', username: 'admin', password: 'secret' });
     *
     * @example
     * const res = await manager.execute({ table: 'users', type: 'GETS', page: 1 });
     */
    async execute(req = {}) {
        const type = String(typeof req.type === 'object' && req.type ? (req.type.type || 'GET') : (req.type || 'GET')).toUpperCase();

        if (type === 'LOGOUT') {
            this.setToken(null);
            this.setPendingToken(null);
            return { ok: true };
        }

        if (req.isLocalOnly && req.table && this.hasTableRequest(req.table)) {
            return super.execute(req);
        }

        const headers = { 'Content-Type': 'application/json' };
        const token = type === 'VERIFY_ACCESS_CODE'
            ? (this.getPendingToken() || this.getToken())
            : this.getToken();
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const httpRes = await NNetwork.post(this.apiUrl, JSON.stringify(req), {
            headers,
            responseType: 'json'
        });

        if (httpRes && httpRes.status === 401 && type !== 'VERIFY_ACCESS_CODE') {
            this.setToken(null);
        }

        const data = (httpRes && httpRes.data) ?? { ok: false, error: (httpRes && httpRes.error) || 'Erreur réseau' };

        if (type === 'LOGIN' && data.ok) {
            if (data.accessCodeRequired && data.pendingToken) {
                this.setToken(null);
                this.setPendingToken(data.pendingToken);
            } else if (data.token) {
                this.setPendingToken(null);
                this.setToken(data.token);
            }
        } else if (type === 'VERIFY_ACCESS_CODE' && data.ok && data.token) {
            this.setPendingToken(null);
            this.setToken(data.token);
        } else if (type === 'TABLES' && data.ok && Array.isArray(data.tables)) {
            await this.#saveLocalCache('tables', data);
        } else if (type === 'SCHEMA' && data.ok && req.table) {
            await this.#saveLocalCache(`schema:${req.table}`, data);
        } else if (!data.ok && (type === 'TABLES' || type === 'SCHEMA')) {
            const cacheKey = type === 'TABLES' ? 'tables' : `schema:${req.table || ''}`;
            const cached = await this.#readLocalCache(cacheKey);
            if (cached) {
                return cached;
            }
        }

        return data;
    }

    /**
     * Prépare la table locale `_nadmin_cache` dans `NSql` et l'enregistre comme `NTableRequest`.
     *
     * @returns {Promise<boolean>} `true` si `NSql` est initialisé.
     *
     * @example
     * // Initialise _nadmin_cache dans NSql si disponible.
     *
     * @example
     * // Enregistre un NTableRequest local pour _nadmin_cache.
     */
    async #ensureLocalCache() {
        if (this.#localCacheReady) {
            return true;
        }
        if (!NSql.isInitialized) {
            return false;
        }
        try {
            await NSql.exec(
                'CREATE TABLE IF NOT EXISTS _nadmin_cache (cache_key TEXT PRIMARY KEY, payload TEXT NOT NULL, updated_at INTEGER NOT NULL)'
            );
            if (!this.hasTableRequest('_nadmin_cache')) {
                this.addTableRequest('_nadmin_cache', new NTableRequest({
                    table: '_nadmin_cache',
                    primaryKey: 'cache_key'
                }));
            }
            this.#localCacheReady = true;
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Sauvegarde une entrée JSON dans le cache local `NSql`.
     *
     * @param {string} key - Clé de cache.
     * @param {any} value - Valeur à stocker.
     * @returns {Promise<void>}
     *
     * @example
     * // Stocke les tables dans _nadmin_cache.
     *
     * @example
     * // Stocke le schéma d'une table dans _nadmin_cache.
     */
    async #saveLocalCache(key, value) {
        if (!(await this.#ensureLocalCache())) {
            return;
        }
        try {
            await NSql.exec(
                'INSERT OR REPLACE INTO _nadmin_cache (cache_key, payload, updated_at) VALUES (?, ?, ?)',
                [key, NJson.stringify(value), Date.now()]
            );
        } catch {
            // Silencieux si le cache local échoue
        }
    }

    /**
     * Lit une entrée JSON depuis le cache local `NSql` via `super.execute()`.
     *
     * @param {string} key - Clé de cache.
     * @returns {Promise<any|null>} Valeur décodée ou `null`.
     *
     * @example
     * // Lit 'tables' depuis _nadmin_cache via NTableRequest.
     *
     * @example
     * // Retourne null si absente.
     */
    async #readLocalCache(key) {
        if (!(await this.#ensureLocalCache())) {
            return null;
        }
        try {
            const row = await super.execute({
                table: '_nadmin_cache',
                type: 'GET',
                sql: 'SELECT payload FROM _nadmin_cache WHERE cache_key = :k LIMIT 1',
                params: { k: key },
                isLocalOnly: true
            });
            return row && row.payload ? NJson.parse(row.payload, null) : null;
        } catch {
            return null;
        }
    }
}

export default NAdminRequestManager;
