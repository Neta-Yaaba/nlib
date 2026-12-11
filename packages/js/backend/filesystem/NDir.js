/**
 * @file NDir.js
 * @module @nlib/js-backend/filesystem/NDir
 * @description Gestionnaire statique de répertoires.
 * @see NEnv
 * @see NFile
 * @see NSys
 * @see NIDB
 * @see NNumber
 * @see NStr
 * @see NArray
 * @see NJson
 * @see NDate
 */

import { NLog } from '../log/NLog.js';
import { NEnv } from '../environment/NEnv.js';
import { NJson } from '../utils/NJson.js';
import { NStr } from '../utils/NStr.js';
import { NArray } from '../utils/NArray.js';
import { NNumber } from '../utils/NNumber.js';
import { NDate } from '../utils/NDate.js';
import { NIDB } from '../database/NIDB.js';
import { NFile } from './NFile.js';
import { NSys } from '../system/NSys.js';

/**
 * Métadonnées descriptives d'un répertoire ou d'une entrée listée.
 * @typedef {Object} NDirectoryEntry
 * @property {string} path - Chemin complet normalisé.
 * @property {string} name - Nom de l'entrée.
 * @property {string} parent - Chemin du dossier parent.
 * @property {boolean} isFile - Indique si l'entrée est un fichier.
 * @property {boolean} isDirectory - Indique si l'entrée est un répertoire.
 * @property {number} [size=0] - Taille en octets.
 * @property {string} [formattedSize='0 B'] - Taille formatée lisible.
 * @property {string} [extension=''] - Extension du fichier.
 * @property {string} [mimeType=''] - Type MIME de l'entrée.
 * @property {number} [createdAt] - Horodatage de création en millisecondes.
 * @property {number} [updatedAt] - Horodatage de modification en millisecondes.
 * @property {'native'|'fs'|'idb'} driver - Moteur de stockage utilisé.
 */

/**
 * @class NDir
 * @classdesc Gestionnaire statique de répertoires.
 *
 * @example <caption>Exemple 1 : Créer un dossier et lister son contenu</caption>
 * await NDir.create('projets/2026/rapports');
 * const entries = await NDir.list('projets/2026');
 * console.log(entries.length);
 *
 * @example <caption>Exemple 2 : Explorer l'arborescence, copier et vider un dossier</caption>
 * const tree = await NDir.tree('projets');
 * await NDir.copy('projets/2026', 'projets/archive_2026');
 * await NDir.clear('projets/2026/rapports');
 *
 * @example <caption>Exemple 3 : Rechercher des entrées et calculer la taille d'un dossier</caption>
 * const found = await NDir.find('projets', { extension: 'txt' });
 * const totalBytes = await NDir.size('projets');
 * console.log(found.length, NNumber.formatBytes(totalBytes));
 */
export class NDir {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Préfixe de clé pour les dossiers stockés dans IndexedDB.
     * @type {string}
     * @private
     */
    static #idbDirPrefix = '__ndir__:';

    /**
     * Préfixe de clé pour les fichiers stockés dans IndexedDB.
     * @type {string}
     * @private
     */
    static #idbFilePrefix = '__nfile__:';

    // =========================================================================
    // Accesseurs statiques
    // =========================================================================

    /**
     * Retourne le moteur de stockage actif sélectionné automatiquement.
     *
     * @readonly
     * @static
     * @type {'native'|'fs'|'idb'}
     *
     * @example <caption>Exemple 1 : Lire le moteur actif</caption>
     * console.log(NDir.driver);
     *
     * @example <caption>Exemple 2 : Vérifier le type du moteur</caption>
     * console.log(NArray.contains(['native', 'fs', 'idb'], NDir.driver)); // true
     */
    static get driver() {
        if (NDir.isNativeAvailable) {
            return 'native';
        }
        if (NDir.isFsApiAvailable) {
            return 'fs';
        }
        return 'idb';
    }

    /**
     * Indique la disponibilité du pont natif OS.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support natif</caption>
     * console.log(NDir.isNativeAvailable);
     *
     * @example <caption>Exemple 2 : Vérifier le type de retour</caption>
     * console.log(typeof NDir.isNativeAvailable); // 'boolean'
     */
    static get isNativeAvailable() {
        return Boolean(NEnv.isWebView);
    }

    /**
     * Indique la disponibilité de l'API File System Access / OPFS.
     *
     * @readonly
     * @static
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier le support OPFS</caption>
     * console.log(NDir.isFsApiAvailable);
     *
     * @example <caption>Exemple 2 : Vérifier le type de retour</caption>
     * console.log(typeof NDir.isFsApiAvailable); // 'boolean'
     */
    static get isFsApiAvailable() {
        return (
            typeof navigator !== 'undefined' &&
            navigator.storage !== null &&
            typeof navigator.storage === 'object' &&
            typeof navigator.storage.getDirectory === 'function'
        );
    }

    // =========================================================================
    // Chemins de Répertoires
    // =========================================================================

    /**
     * Normalise un chemin de répertoire.
     *
     * @static
     * @method normalizePath
     * @param {string} [path=''] - Chemin du répertoire à normaliser.
     * @returns {string} Chemin normalisé.
     *
     * @example <caption>Exemple 1 : Normaliser un chemin mixte</caption>
     * console.log(NDir.normalizePath('exports\\2026//factures/')); // 'exports/2026/factures'
     *
     * @example <caption>Exemple 2 : Normaliser la racine</caption>
     * console.log(NDir.normalizePath('/')); // ''
     */
    static normalizePath(path = '') {
        if (!NStr.isString(path)) {
            return '';
        }
        return NFile.normalizePath(path);
    }

    /**
     * Assemble plusieurs segments en un chemin normalisé.
     *
     * @static
     * @method joinPath
     * @param {...string} segments - Segments à assembler.
     * @returns {string} Chemin assemblé et normalisé.
     *
     * @example <caption>Exemple 1 : Joindre des sous-dossiers</caption>
     * console.log(NDir.joinPath('storage', 'images', 'avatars')); // 'storage/images/avatars'
     *
     * @example <caption>Exemple 2 : Assembler avec des segments vides</caption>
     * console.log(NDir.joinPath('', 'logs', '/2026/')); // 'logs/2026'
     */
    static joinPath(...segments) {
        return NFile.joinPath(...segments);
    }

    /**
     * Retourne le nom propre d'un répertoire.
     *
     * @static
     * @method getName
     * @param {string} path - Chemin du répertoire.
     * @returns {string} Nom du répertoire.
     *
     * @example <caption>Exemple 1 : Obtenir le nom d'un dossier</caption>
     * console.log(NDir.getName('projets/2026/rapports')); // 'rapports'
     *
     * @example <caption>Exemple 2 : Obtenir le nom de la racine</caption>
     * console.log(NDir.getName('/')); // ''
     */
    static getName(path) {
        const norm = NDir.normalizePath(path);
        if (NStr.isEmpty(norm)) {
            return '';
        }
        const idx = norm.lastIndexOf('/');
        return idx === -1 ? norm : norm.slice(idx + 1);
    }

    /**
     * Retourne le chemin du répertoire parent.
     *
     * @static
     * @method getParent
     * @param {string} path - Chemin du répertoire.
     * @returns {string} Chemin du dossier parent.
     *
     * @example <caption>Exemple 1 : Obtenir le dossier parent</caption>
     * console.log(NDir.getParent('projets/2026/rapports')); // 'projets/2026'
     *
     * @example <caption>Exemple 2 : Dossier de premier niveau</caption>
     * console.log(NDir.getParent('projets')); // ''
     */
    static getParent(path) {
        const norm = NDir.normalizePath(path);
        if (NStr.isEmpty(norm)) {
            return '';
        }
        const idx = norm.lastIndexOf('/');
        return idx === -1 ? '' : norm.slice(0, idx);
    }

    // =========================================================================
    // Opérations sur les Répertoires
    // =========================================================================

    /**
     * Vérifie l'existence d'un répertoire.
     *
     * @async
     * @static
     * @method exists
     * @param {string} [path=''] - Chemin du répertoire à tester.
     * @returns {Promise<boolean>} Indique si le répertoire existe.
     *
     * @example <caption>Exemple 1 : Vérifier un dossier existant</caption>
     * await NDir.create('archives/2026');
     * console.log(await NDir.exists('archives/2026')); // true
     *
     * @example <caption>Exemple 2 : Vérifier un dossier absent</caption>
     * console.log(await NDir.exists('archives/introuvable')); // false
     */
    static async exists(path = '') {
        const normPath = NDir.normalizePath(path);
        if (NStr.isEmpty(normPath)) {
            return true;
        }

        const activeDriver = NDir.driver;

        try {
            if (activeDriver === 'native') {
                const res = await NDir.#invokeNativeDir('exists', { path: normPath });
                if (!res.status) {
                    return false;
                }
                if (NJson.isNJson(res.data) && !NArray.isArray(res.data) && typeof res.data.exists === 'boolean') {
                    return res.data.exists;
                }
                return Boolean(res.data);
            }

            if (activeDriver === 'fs') {
                const dirHandle = await NDir.#getFsDirectoryHandle(normPath, false);
                return dirHandle !== null;
            }

            if (!NIDB.isAvailable) {
                return false;
            }
            const direct = await NIDB.get(NDir.#toIdbDirKey(normPath));
            if (direct) {
                return true;
            }

            const allRecords = await NDir.#getAllIdbRecords();
            const prefix = `${normPath}/`;
            return allRecords.some((rec) => NStr.isString(rec.path) && NStr.startsWith(rec.path, prefix));
        } catch {
            return false;
        }
    }

    /**
     * Crée un répertoire au chemin spécifié.
     *
     * @async
     * @static
     * @method create
     * @param {string} path - Chemin du répertoire à créer.
     * @param {boolean} [recursive=true] - Crée les dossiers parents intermédiaires.
     * @returns {Promise<NDirectoryEntry|null>} Descripteur du répertoire créé.
     *
     * @example <caption>Exemple 1 : Créer une arborescence de dossiers</caption>
     * const dir = await NDir.create('data/exports/pdf');
     * console.log(dir.path); // 'data/exports/pdf'
     *
     * @example <caption>Exemple 2 : Créer un dossier simple</caption>
     * const dir2 = await NDir.create('logs', false);
     * console.log(dir2.isDirectory); // true
     */
    static async create(path, recursive = true) {
        const normPath = NDir.normalizePath(path);
        const activeDriver = NDir.driver;
        const isRecursive = Boolean(recursive);
        const now = NDate.timestamp();

        if (NStr.isEmpty(normPath)) {
            return NDir.#buildDirInfo('', activeDriver, now, now);
        }

        try {
            if (!isRecursive) {
                const parent = NDir.getParent(normPath);
                if (!NStr.isEmpty(parent) && !(await NDir.exists(parent))) {
                    return null;
                }
            }

            if (activeDriver === 'native') {
                const res = await NDir.#invokeNativeDir('create', { path: normPath, recursive: isRecursive });
                return res.status ? NDir.#buildDirInfo(normPath, 'native', now, now) : null;
            }

            if (activeDriver === 'fs') {
                const handle = await NDir.#getFsDirectoryHandle(normPath, true);
                if (!handle) {
                    return null;
                }
                return NDir.#buildDirInfo(normPath, 'fs', now, now);
            }

            if (!NIDB.isAvailable) {
                return null;
            }
            const parts = NStr.split(normPath, '/');
            let current = '';
            let targetCreatedAt = now;
            for (let i = 0; i < parts.length; i++) {
                current = current ? `${current}/${parts[i]}` : parts[i];
                const dirKey = NDir.#toIdbDirKey(current);
                const existing = await NIDB.get(dirKey);
                if (!existing) {
                    const savedKey = await NIDB.put(dirKey, {
                        id: dirKey,
                        path: current,
                        name: NDir.getName(current),
                        parent: NDir.getParent(current),
                        createdAt: now,
                        updatedAt: now,
                        isFile: false,
                        isDirectory: true
                    });
                    if (savedKey === null) {
                        return null;
                    }
                } else if (current === normPath && NNumber.isNumber(existing.createdAt)) {
                    targetCreatedAt = existing.createdAt;
                }
            }

            return NDir.#buildDirInfo(normPath, 'idb', targetCreatedAt, now);
        } catch (err) {
            NLog.error(`NDir.create : Erreur lors de la création du dossier "${normPath}".`, {
                code: 'ERR_DIR_CREATE',
                path: normPath,
                error: NJson.getString(err, 'message', String(err))
            });
            return null;
        }
    }

    /**
     * Alias de `create` pour créer un répertoire.
     *
     * @async
     * @static
     * @method mkdir
     * @param {string} path - Chemin du répertoire à créer.
     * @param {boolean} [recursive=true] - Crée les dossiers parents intermédiaires.
     * @returns {Promise<NDirectoryEntry|null>} Descripteur du répertoire créé.
     *
     * @example <caption>Exemple 1 : Créer un répertoire</caption>
     * const dir = await NDir.mkdir('backups/sql');
     * console.log(dir.path); // 'backups/sql'
     *
     * @example <caption>Exemple 2 : Vérifier l'existence après création</caption>
     * await NDir.mkdir('backups/sql');
     * console.log(await NDir.exists('backups/sql')); // true
     */
    static async mkdir(path, recursive = true) {
        return await NDir.create(path, recursive);
    }

    /**
     * Garantit l'existence d'un répertoire en le créant si nécessaire.
     *
     * @async
     * @static
     * @method ensure
     * @param {string} path - Chemin du répertoire.
     * @returns {Promise<NDirectoryEntry|null>} Descripteur du répertoire.
     *
     * @example <caption>Exemple 1 : Garantir l'existence d'un dossier</caption>
     * const dir = await NDir.ensure('cache/thumbnails');
     * console.log(dir.isDirectory); // true
     *
     * @example <caption>Exemple 2 : Appeler sur un dossier déjà présent</caption>
     * const dir2 = await NDir.ensure('cache/thumbnails');
     * console.log(dir2.path); // 'cache/thumbnails'
     */
    static async ensure(path) {
        return await NDir.create(path, true);
    }

    /**
     * Récupère les métadonnées descriptives d'un répertoire.
     *
     * @async
     * @static
     * @method stat
     * @param {string} [path=''] - Chemin du répertoire.
     * @param {boolean} [computeSize=false] - Calcule la taille récursive totale.
     * @returns {Promise<NDirectoryEntry|null>} Métadonnées du répertoire.
     *
     * @example <caption>Exemple 1 : Obtenir les statistiques d'un répertoire</caption>
     * const stat = await NDir.stat('stats_dir', true);
     * console.log(stat.filesCount, stat.size);
     *
     * @example <caption>Exemple 2 : Inspecter un répertoire absent</caption>
     * const missing = await NDir.stat('dossier_absent');
     * console.log(missing); // null
     */
    static async stat(path = '', computeSize = false) {
        const normPath = NDir.normalizePath(path);
        const activeDriver = NDir.driver;

        try {
            const exists = await NDir.exists(normPath);
            if (!exists) {
                return null;
            }

            const entries = await NDir.list(normPath, { recursive: Boolean(computeSize) });
            let filesCount = 0;
            let directoriesCount = 0;
            let totalSize = 0;

            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                if (entry.isDirectory) {
                    directoriesCount++;
                } else {
                    filesCount++;
                    totalSize += NNumber.toFloat(entry.size, 0);
                }
            }

            const now = NDate.timestamp();
            let createdAt = now;
            let updatedAt = now;

            if (activeDriver === 'idb' && !NStr.isEmpty(normPath) && NIDB.isAvailable) {
                const rec = await NIDB.get(NDir.#toIdbDirKey(normPath));
                if (rec) {
                    if (NNumber.isNumber(rec.createdAt)) createdAt = rec.createdAt;
                    if (NNumber.isNumber(rec.updatedAt)) updatedAt = rec.updatedAt;
                }
            }

            return {
                ...NDir.#buildDirInfo(normPath, activeDriver, createdAt, updatedAt),
                filesCount,
                directoriesCount,
                entriesCount: filesCount + directoriesCount,
                size: totalSize,
                formattedSize: NNumber.formatBytes(totalSize)
            };
        } catch (err) {
            NLog.error(`NDir.stat : Erreur lors de l'inspection du répertoire "${normPath}".`, {
                code: 'ERR_DIR_STAT',
                path: normPath,
                error: NJson.getString(err, 'message', String(err))
            });
            return null;
        }
    }

    /**
     * Alias de `stat` retournant les métadonnées descriptives d'un répertoire.
     *
     * @async
     * @static
     * @method info
     * @param {string} [path=''] - Chemin du répertoire.
     * @param {boolean} [computeSize=false] - Calcule la taille récursive totale.
     * @returns {Promise<NDirectoryEntry|null>} Métadonnées du répertoire.
     *
     * @example <caption>Exemple 1 : Lire les informations d'un dossier</caption>
     * await NDir.create('medialib');
     * const res = await NDir.info('medialib');
     * console.log(res.name); // 'medialib'
     *
     * @example <caption>Exemple 2 : Calculer la taille totale</caption>
     * const res2 = await NDir.info('medialib', true);
     * console.log(res2.formattedSize);
     */
    static async info(path = '', computeSize = false) {
        return await NDir.stat(path, computeSize);
    }

    /**
     * Liste les entrées contenues dans un répertoire.
     *
     * @async
     * @static
     * @method list
     * @param {string} [path=''] - Chemin du répertoire à lister.
     * @param {Object} [options={}] - Options de listage.
     * @param {boolean} [options.recursive=false] - Parcourt récursivement les sous-répertoires.
     * @param {'all'|'files'|'directories'} [options.type='all'] - Filtre par type d'entrée.
     * @param {string|Array<string>} [options.extension] - Filtre les fichiers par extension.
     * @param {Function} [options.filter] - Prédicat de filtrage personnalisé.
     * @returns {Promise<Array<NDirectoryEntry>>} Liste des entrées trouvées.
     *
     * @example <caption>Exemple 1 : Lister les entrées directes d'un dossier</caption>
     * const entries = await NDir.list('docs');
     * console.log(entries.map((e) => e.name));
     *
     * @example <caption>Exemple 2 : Lister récursivement les fichiers</caption>
     * const files = await NDir.list('docs', { recursive: true, type: 'files' });
     * console.log(files.map((e) => e.path));
     */
    static async list(path = '', options = {}) {
        const normPath = NDir.normalizePath(path);
        const opts = NDir.#toOptions(options);
        const activeDriver = NDir.driver;
        const recursive = NJson.getBoolean(opts, 'recursive', false);
        const filterType = NJson.getString(opts, 'type', 'all') || 'all';

        try {
            let entries = [];

            if (activeDriver === 'native') {
                const res = await NDir.#invokeNativeDir('list', { path: normPath, recursive });
                if (!res.status) {
                    return [];
                }
                const rawList = NArray.isArray(res.data)
                    ? res.data
                    : (NJson.isNJson(res.data) && NArray.isArray(res.data.entries) ? res.data.entries : []);
                entries = rawList.map((item) => NDir.#normalizeRawEntry(item, normPath, 'native'));
            } else if (activeDriver === 'fs') {
                const dirHandle = await NDir.#getFsDirectoryHandle(normPath, false);
                if (!dirHandle) {
                    return [];
                }
                entries = await NDir.#listFsDirectory(dirHandle, normPath, recursive);
            } else {
                const exists = await NDir.exists(normPath);
                if (!exists) {
                    return [];
                }
                entries = await NDir.#listIdbDirectory(normPath, recursive);
            }

            if (filterType === 'files') {
                entries = entries.filter((e) => e.isFile);
            } else if (filterType === 'directories') {
                entries = entries.filter((e) => e.isDirectory);
            }

            if (opts.extension) {
                const exts = (NArray.isArray(opts.extension) ? opts.extension : [opts.extension])
                    .map((x) => NStr.toLower(NStr.trim(String(x), '.')))
                    .filter((x) => !NStr.isEmpty(x));
                if (exts.length > 0) {
                    entries = entries.filter((e) => e.isFile && NArray.contains(exts, e.extension));
                }
            }

            const filterFn = NJson.getFunction(opts, 'filter', null);
            if (filterFn) {
                entries = entries.filter((e) => {
                    try {
                        return Boolean(filterFn(e));
                    } catch {
                        return false;
                    }
                });
            }

            entries.sort((a, b) => {
                if (a.isDirectory !== b.isDirectory) {
                    return a.isDirectory ? -1 : 1;
                }
                return a.path.localeCompare(b.path);
            });

            return entries;
        } catch (err) {
            NLog.error(`NDir.list : Erreur lors du listage du répertoire "${normPath}".`, {
                code: 'ERR_DIR_LIST',
                path: normPath,
                error: NJson.getString(err, 'message', String(err))
            });
            return [];
        }
    }

    /**
     * Retourne la liste des fichiers contenus dans un répertoire.
     *
     * @async
     * @static
     * @method listFiles
     * @param {string} [path=''] - Chemin du répertoire.
     * @param {Object} [options={}] - Options de listage.
     * @returns {Promise<Array<NDirectoryEntry>>} Liste des fichiers.
     *
     * @example <caption>Exemple 1 : Lister les fichiers d'un dossier</caption>
     * const files = await NDir.listFiles('exports');
     * console.log(files.length);
     *
     * @example <caption>Exemple 2 : Lister récursivement les fichiers CSV</caption>
     * const csvs = await NDir.listFiles('exports', { recursive: true, extension: 'csv' });
     */
    static async listFiles(path = '', options = {}) {
        return await NDir.list(path, { ...NDir.#toOptions(options), type: 'files' });
    }

    /**
     * Retourne la liste des sous-répertoires contenus dans un répertoire.
     *
     * @async
     * @static
     * @method listDirectories
     * @param {string} [path=''] - Chemin du répertoire.
     * @param {Object} [options={}] - Options de listage.
     * @returns {Promise<Array<NDirectoryEntry>>} Liste des sous-répertoires.
     *
     * @example <caption>Exemple 1 : Obtenir les sous-dossiers directs</caption>
     * const dirs = await NDir.listDirectories('racine');
     * console.log(dirs.map((d) => d.name));
     *
     * @example <caption>Exemple 2 : Lister récursivement les sous-dossiers</caption>
     * const allDirs = await NDir.listDirectories('racine', { recursive: true });
     */
    static async listDirectories(path = '', options = {}) {
        return await NDir.list(path, { ...NDir.#toOptions(options), type: 'directories' });
    }

    /**
     * Construit l'arborescence hiérarchique d'un répertoire.
     *
     * @async
     * @static
     * @method tree
     * @param {string} [path=''] - Chemin du répertoire racine de l'arbre.
     * @param {number} [maxDepth=Infinity] - Profondeur maximale de parcours.
     * @returns {Promise<Object|null>} Nœud racine de l'arborescence avec ses enfants.
     *
     * @example <caption>Exemple 1 : Générer l'arbre complet d'un dossier</caption>
     * const root = await NDir.tree('app');
     * console.log(root.children.length);
     *
     * @example <caption>Exemple 2 : Limiter la profondeur de parcours</caption>
     * const shallow = await NDir.tree('app', 1);
     * console.log(shallow.path);
     */
    static async tree(path = '', maxDepth = Infinity) {
        const normPath = NDir.normalizePath(path);
        const activeDriver = NDir.driver;
        const limitDepth = NNumber.isNumber(maxDepth) && maxDepth >= 0 ? maxDepth : Infinity;

        const exists = await NDir.exists(normPath);
        if (!exists) {
            return null;
        }

        const buildNode = async (currentPath, depth) => {
            const now = NDate.timestamp();
            const node = {
                ...NDir.#buildDirInfo(currentPath, activeDriver, now, now),
                children: []
            };
            if (depth >= limitDepth) {
                return node;
            }
            const entries = await NDir.list(currentPath, { recursive: false });
            for (let i = 0; i < entries.length; i++) {
                const entry = entries[i];
                if (entry.isDirectory) {
                    const childTree = await buildNode(entry.path, depth + 1);
                    node.children.push(childTree);
                } else {
                    node.children.push(entry);
                }
            }
            return node;
        };

        return await buildNode(normPath, 0);
    }

    /**
     * Recherche récursivement des entrées correspondant aux critères fournis.
     *
     * @async
     * @static
     * @method find
     * @param {string} [path=''] - Répertoire de départ de la recherche.
     * @param {Object} [criteria={}] - Critères de recherche.
     * @param {string|RegExp} [criteria.query] - Mot-clé ou expression régulière sur le nom ou le chemin.
     * @param {string|Array<string>} [criteria.extension] - Extension recherchée.
     * @param {'all'|'files'|'directories'} [criteria.type='all'] - Type d'entrée recherché.
     * @param {Function} [criteria.filter] - Fonction de filtrage personnalisée.
     * @returns {Promise<Array<NDirectoryEntry>>} Liste des entrées trouvées.
     *
     * @example <caption>Exemple 1 : Rechercher des fichiers PDF par mot-clé</caption>
     * const results = await NDir.find('docs', { query: 'facture', extension: 'pdf' });
     * console.log(results.length);
     *
     * @example <caption>Exemple 2 : Rechercher avec une expression régulière</caption>
     * const jan = await NDir.find('docs', { query: /janvier/i });
     * console.log(jan.length);
     */
    static async find(path = '', criteria = {}) {
        const crit = NDir.#toOptions(criteria);
        let results = await NDir.list(path, {
            recursive: true,
            type: NJson.getString(crit, 'type', 'all') || 'all',
            extension: crit.extension
        });

        const query = crit.query;
        if (query) {
            if (query instanceof RegExp) {
                results = results.filter((entry) => query.test(entry.name) || query.test(entry.path));
            } else if (NStr.isString(query) && !NStr.isEmpty(NStr.trim(query))) {
                const needle = NStr.trim(query);
                results = results.filter(
                    (entry) =>
                        NStr.contains(entry.name, needle, false) ||
                        NStr.contains(entry.path, needle, false)
                );
            }
        }

        const filterFn = NJson.getFunction(crit, 'filter', null);
        if (filterFn) {
            results = results.filter((entry) => {
                try {
                    return Boolean(filterFn(entry));
                } catch {
                    return false;
                }
            });
        }

        return results;
    }

    /**
     * Calcule la taille totale en octets d'un répertoire.
     *
     * @async
     * @static
     * @method size
     * @param {string} [path=''] - Chemin du répertoire.
     * @returns {Promise<number>} Taille totale en octets.
     *
     * @example <caption>Exemple 1 : Calculer la taille d'un dossier</caption>
     * const total = await NDir.size('rapport_dir');
     * console.log(total);
     *
     * @example <caption>Exemple 2 : Formater la taille d'un dossier</caption>
     * console.log(NNumber.formatBytes(await NDir.size('rapport_dir')));
     */
    static async size(path = '') {
        const files = await NDir.listFiles(path, { recursive: true });
        let total = 0;
        for (let i = 0; i < files.length; i++) {
            total += NNumber.toFloat(files[i].size, 0);
        }
        return total;
    }

    /**
     * Vide le contenu d'un répertoire existant tout en le conservant.
     *
     * @async
     * @static
     * @method clear
     * @param {string} [path=''] - Chemin du répertoire à vider.
     * @returns {Promise<boolean>} Indique si le vidage a réussi.
     *
     * @example <caption>Exemple 1 : Vider un répertoire temporaire</caption>
     * await NDir.clear('tmp');
     * console.log((await NDir.listFiles('tmp')).length); // 0
     *
     * @example <caption>Exemple 2 : Vérifier le maintien du dossier après vidage</caption>
     * await NDir.clear('tmp');
     * console.log(await NDir.exists('tmp')); // true
     */
    static async clear(path = '') {
        const normPath = NDir.normalizePath(path);
        const activeDriver = NDir.driver;

        try {
            if (!NStr.isEmpty(normPath) && !(await NDir.exists(normPath))) {
                return false;
            }

            if (activeDriver === 'native') {
                const res = await NDir.#invokeNativeDir('clear', { path: normPath });
                return Boolean(res.status);
            }

            if (activeDriver === 'fs') {
                const dirHandle = await NDir.#getFsDirectoryHandle(normPath, false);
                if (!dirHandle) {
                    return false;
                }
                for await (const [entryName] of dirHandle.entries()) {
                    await dirHandle.removeEntry(entryName, { recursive: true });
                }
                return true;
            }

            if (!NIDB.isAvailable) {
                return false;
            }
            const allRecords = await NDir.#getAllIdbRecords();
            const prefix = normPath ? `${normPath}/` : '';
            for (let i = 0; i < allRecords.length; i++) {
                const rec = allRecords[i];
                if (NStr.isEmpty(normPath) || (NStr.isString(rec.path) && NStr.startsWith(rec.path, prefix))) {
                    await NIDB.delete(rec.id);
                }
            }
            return true;
        } catch (err) {
            NLog.error(`NDir.clear : Erreur lors du vidage du répertoire "${normPath}".`, {
                code: 'ERR_DIR_CLEAR',
                path: normPath,
                error: NJson.getString(err, 'message', String(err))
            });
            return false;
        }
    }

    /**
     * Supprime un répertoire.
     *
     * @async
     * @static
     * @method delete
     * @param {string} path - Chemin du répertoire à supprimer.
     * @param {boolean} [recursive=true] - Supprime également le contenu du répertoire.
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer un répertoire récursivement</caption>
     * const ok = await NDir.delete('old_dir');
     * console.log(ok, await NDir.exists('old_dir')); // true, false
     *
     * @example <caption>Exemple 2 : Supprimer uniquement un dossier vide</caption>
     * const ok = await NDir.delete('empty_dir', false);
     */
    static async delete(path, recursive = true) {
        const normPath = NDir.normalizePath(path);
        if (NStr.isEmpty(normPath)) {
            return false;
        }

        const activeDriver = NDir.driver;
        const isRecursive = Boolean(recursive);

        try {
            if (!(await NDir.exists(normPath))) {
                return false;
            }

            if (!isRecursive) {
                const entries = await NDir.list(normPath, { recursive: false });
                if (entries.length > 0) {
                    return false;
                }
            }

            if (activeDriver === 'native') {
                const res = await NDir.#invokeNativeDir('delete', { path: normPath, recursive: isRecursive });
                return Boolean(res.status);
            }

            if (activeDriver === 'fs') {
                return await NDir.#removeFsDirectoryEntry(normPath, isRecursive);
            }

            if (!NIDB.isAvailable) {
                return false;
            }
            await NIDB.delete(NDir.#toIdbDirKey(normPath));
            const allRecords = await NDir.#getAllIdbRecords();
            const prefix = `${normPath}/`;
            for (let i = 0; i < allRecords.length; i++) {
                const rec = allRecords[i];
                if (rec.path === normPath || (NStr.isString(rec.path) && NStr.startsWith(rec.path, prefix))) {
                    await NIDB.delete(rec.id);
                }
            }

            return true;
        } catch (err) {
            NLog.error(`NDir.delete : Erreur lors de la suppression du dossier "${normPath}".`, {
                code: 'ERR_DIR_DELETE',
                path: normPath,
                error: NJson.getString(err, 'message', String(err))
            });
            return false;
        }
    }

    /**
     * Alias de `delete` pour supprimer un répertoire.
     *
     * @async
     * @static
     * @method rmdir
     * @param {string} path - Chemin du répertoire à supprimer.
     * @param {boolean} [recursive=true] - Supprime également le contenu du répertoire.
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer un répertoire</caption>
     * const ok = await NDir.rmdir('temp_logs');
     * console.log(ok); // true
     *
     * @example <caption>Exemple 2 : Supprimer un répertoire vide</caption>
     * await NDir.rmdir('temp_empty', false);
     */
    static async rmdir(path, recursive = true) {
        return await NDir.delete(path, recursive);
    }

    /**
     * Copie récursivement un répertoire vers une destination.
     *
     * @async
     * @static
     * @method copy
     * @param {string} sourcePath - Chemin du répertoire source.
     * @param {string} destinationPath - Chemin du répertoire de destination.
     * @param {boolean} [overwrite=true] - Autorise l'écrasement d'une destination existante.
     * @returns {Promise<NDirectoryEntry|null>} Descripteur du répertoire copié.
     *
     * @example <caption>Exemple 1 : Copier un dossier complet</caption>
     * const copied = await NDir.copy('src_dir', 'dest_dir');
     * console.log(copied.path); // 'dest_dir'
     *
     * @example <caption>Exemple 2 : Préserver une destination existante</caption>
     * const copied = await NDir.copy('src_dir', 'dest_dir', false);
     */
    static async copy(sourcePath, destinationPath, overwrite = true) {
        const normSrc = NDir.normalizePath(sourcePath);
        const normDest = NDir.normalizePath(destinationPath);
        const allowOverwrite = Boolean(overwrite);

        if (NStr.isEmpty(normSrc) || NStr.isEmpty(normDest)) {
            return null;
        }
        if (normDest === normSrc || NStr.startsWith(normDest, `${normSrc}/`)) {
            return null;
        }

        if (!(await NDir.exists(normSrc))) {
            return null;
        }

        if (!allowOverwrite && (await NDir.exists(normDest))) {
            return null;
        }

        if (NDir.driver === 'native') {
            const nativeRes = await NDir.#invokeNativeDir('copy', {
                sourcePath: normSrc,
                destinationPath: normDest,
                overwrite: allowOverwrite
            });
            return nativeRes.status ? await NDir.stat(normDest) : null;
        }

        const createdDest = await NDir.create(normDest, true);
        if (!createdDest) {
            return null;
        }

        const entries = await NDir.list(normSrc, { recursive: true });
        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const relative = entry.path.slice(normSrc.length + 1);
            const targetPath = `${normDest}/${relative}`;

            if (entry.isDirectory) {
                const subDir = await NDir.create(targetPath, true);
                if (!subDir) {
                    return null;
                }
            } else {
                const fileRes = await NFile.copy(entry.path, targetPath, { overwrite: allowOverwrite });
                const fileOk = NJson.isNJson(fileRes) && NJson.has(fileRes, 'ok')
                    ? Boolean(fileRes.ok)
                    : Boolean(fileRes);
                if (!fileOk) {
                    return null;
                }
            }
        }

        return await NDir.stat(normDest);
    }

    /**
     * Déplace un répertoire et son contenu vers une destination.
     *
     * @async
     * @static
     * @method move
     * @param {string} sourcePath - Chemin actuel du répertoire.
     * @param {string} destinationPath - Nouveau chemin du répertoire.
     * @param {boolean} [overwrite=true] - Autorise l'écrasement d'une destination existante.
     * @returns {Promise<NDirectoryEntry|null>} Descripteur du répertoire déplacé.
     *
     * @example <caption>Exemple 1 : Déplacer un dossier</caption>
     * const moved = await NDir.move('drafts/2026', 'published/2026');
     * console.log(moved.path); // 'published/2026'
     *
     * @example <caption>Exemple 2 : Déplacer avec protection d'écrasement</caption>
     * const moved = await NDir.move('drafts/2026', 'published/2026', false);
     */
    static async move(sourcePath, destinationPath, overwrite = true) {
        const normSrc = NDir.normalizePath(sourcePath);
        const normDest = NDir.normalizePath(destinationPath);
        const allowOverwrite = Boolean(overwrite);

        if (NStr.isEmpty(normSrc) || NStr.isEmpty(normDest)) {
            return null;
        }
        if (normSrc === normDest) {
            return await NDir.stat(normSrc);
        }

        if (NDir.driver === 'native') {
            const nativeRes = await NDir.#invokeNativeDir('move', {
                sourcePath: normSrc,
                destinationPath: normDest,
                overwrite: allowOverwrite
            });
            return nativeRes.status ? await NDir.stat(normDest) : null;
        }

        const copied = await NDir.copy(normSrc, normDest, allowOverwrite);
        if (!copied) {
            return null;
        }

        const deleted = await NDir.delete(normSrc, true);
        return deleted ? copied : null;
    }

    /**
     * Renomme un répertoire dans son dossier parent.
     *
     * @async
     * @static
     * @method rename
     * @param {string} path - Chemin actuel du répertoire.
     * @param {string} newDirectoryName - Nouveau nom du répertoire.
     * @param {boolean} [overwrite=true] - Autorise l'écrasement d'une destination existante.
     * @returns {Promise<NDirectoryEntry|null>} Descripteur du répertoire renommé.
     *
     * @example <caption>Exemple 1 : Renommer un dossier</caption>
     * const renamed = await NDir.rename('projets/v1', 'v2');
     * console.log(renamed.path); // 'projets/v2'
     *
     * @example <caption>Exemple 2 : Renommer avec protection d'écrasement</caption>
     * const renamed = await NDir.rename('projets/v1', 'v2', false);
     */
    static async rename(path, newDirectoryName, overwrite = true) {
        const normPath = NDir.normalizePath(path);
        if (NStr.isEmpty(normPath) || !NStr.isString(newDirectoryName)) {
            return null;
        }

        const rawName = NStr.trim(newDirectoryName);
        if (NStr.isEmpty(rawName) || NStr.contains(rawName, '/') || NStr.contains(rawName, '\\') || rawName === '.' || rawName === '..') {
            return null;
        }

        const parent = NDir.getParent(normPath);
        const targetPath = parent ? `${parent}/${rawName}` : rawName;
        return await NDir.move(normPath, targetPath, overwrite);
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * Normalise un paramètre d'options en objet clé-valeur.
     *
     * @static
     * @private
     * @method #toOptions
     * @param {any} value - Valeur candidate.
     * @returns {Object} Objet d'options normalisé.
     *
     * @example <caption>Exemple 1 : Normaliser un objet valide</caption>
     * const opts = NDir.#toOptions({ recursive: true });
     *
     * @example <caption>Exemple 2 : Normaliser une valeur vide</caption>
     * const opts = NDir.#toOptions(null); // {}
     */
    static #toOptions(value) {
        return NJson.isNJson(value) && !NArray.isArray(value) ? value : {};
    }

    /**
     * Construit la clé IndexedDB pour un répertoire explicite.
     *
     * @static
     * @private
     * @method #toIdbDirKey
     * @param {string} normPath - Chemin normalisé.
     * @returns {string} Clé de stockage IndexedDB.
     *
     * @example <caption>Exemple 1 : Générer une clé pour un sous-dossier</caption>
     * const key = NDir.#toIdbDirKey('projets/2026');
     *
     * @example <caption>Exemple 2 : Générer une clé pour un dossier racine</caption>
     * const key = NDir.#toIdbDirKey('logs');
     */
    static #toIdbDirKey(normPath) {
        return `${NDir.#idbDirPrefix}${normPath}`;
    }

    /**
     * Transmet une opération sur répertoire au pont natif OS.
     *
     * @async
     * @static
     * @private
     * @method #invokeNativeDir
     * @param {string} action - Action à exécuter.
     * @param {Object} [params={}] - Paramètres de l'action.
     * @returns {Promise<any>} Réponse du pont natif.
     *
     * @example <caption>Exemple 1 : Vérifier l'existence d'un dossier natif</caption>
     * const res = await NDir.#invokeNativeDir('exists', { path: 'docs' });
     *
     * @example <caption>Exemple 2 : Lister un dossier natif</caption>
     * const res = await NDir.#invokeNativeDir('list', { path: 'docs', recursive: false });
     */
    static async #invokeNativeDir(action, params = {}) {
        return await NSys.invokeNative({
            type: ['app', 'directory', action],
            params
        });
    }

    /**
     * Obtient un handle de répertoire via l'API File System Access / OPFS.
     *
     * @async
     * @static
     * @private
     * @method #getFsDirectoryHandle
     * @param {string} normPath - Chemin normalisé du répertoire.
     * @param {boolean} [create=false] - Crée les répertoires intermédiaires.
     * @returns {Promise<any|null>} Instance FileSystemDirectoryHandle.
     *
     * @example <caption>Exemple 1 : Ouvrir un dossier existant</caption>
     * const handle = await NDir.#getFsDirectoryHandle('docs/2026', false);
     *
     * @example <caption>Exemple 2 : Créer un dossier et ses parents</caption>
     * const handle = await NDir.#getFsDirectoryHandle('docs/2026', true);
     */
    static async #getFsDirectoryHandle(normPath, create = false) {
        try {
            if (!NDir.isFsApiAvailable) {
                return null;
            }
            let currentDir = await navigator.storage.getDirectory();
            if (NStr.isEmpty(normPath)) {
                return currentDir;
            }
            const parts = NStr.split(normPath, '/').filter((p) => !NStr.isEmpty(p));
            for (let i = 0; i < parts.length; i++) {
                currentDir = await currentDir.getDirectoryHandle(parts[i], { create });
            }
            return currentDir;
        } catch {
            return null;
        }
    }

    /**
     * Liste les entrées d'un répertoire OPFS.
     *
     * @async
     * @static
     * @private
     * @method #listFsDirectory
     * @param {any} dirHandle - Handle du répertoire.
     * @param {string} basePath - Chemin de base normalisé.
     * @param {boolean} recursive - Parcourt récursivement.
     * @returns {Promise<Array<NDirectoryEntry>>} Entrées normalisées.
     *
     * @example <caption>Exemple 1 : Lister directement un handle OPFS</caption>
     * const entries = await NDir.#listFsDirectory(handle, 'docs', false);
     *
     * @example <caption>Exemple 2 : Lister récursivement un handle OPFS</caption>
     * const all = await NDir.#listFsDirectory(handle, 'docs', true);
     */
    static async #listFsDirectory(dirHandle, basePath, recursive) {
        const results = [];
        const now = NDate.timestamp();

        for await (const [entryName, handle] of dirHandle.entries()) {
            const entryPath = basePath ? `${basePath}/${entryName}` : entryName;
            if (handle.kind === 'directory') {
                results.push(NDir.#buildDirInfo(entryPath, 'fs', now, now));
                if (recursive) {
                    const subEntries = await NDir.#listFsDirectory(handle, entryPath, true);
                    results.push(...subEntries);
                }
            } else {
                let size = 0;
                let updatedAt = now;
                let mimeType = '';
                try {
                    const fileObj = await handle.getFile();
                    size = NNumber.toFloat(fileObj.size, 0);
                    updatedAt = NNumber.toFloat(fileObj.lastModified, now);
                    if (NStr.isString(fileObj.type) && !NStr.isEmpty(fileObj.type)) {
                        mimeType = fileObj.type;
                    }
                } catch {
                    // Conserver les métadonnées par défaut
                }
                results.push(NDir.#buildFileInfo(entryPath, 'fs', {
                    parent: basePath,
                    size,
                    mimeType,
                    createdAt: updatedAt,
                    updatedAt
                }));
            }
        }

        return results;
    }

    /**
     * Supprime une entrée de répertoire dans OPFS.
     *
     * @async
     * @static
     * @private
     * @method #removeFsDirectoryEntry
     * @param {string} normPath - Chemin normalisé.
     * @param {boolean} [recursive=true] - Suppression récursive.
     * @returns {Promise<boolean>} Indique si la suppression a réussi.
     *
     * @example <caption>Exemple 1 : Supprimer un dossier récursivement</caption>
     * const ok = await NDir.#removeFsDirectoryEntry('temp/cache', true);
     *
     * @example <caption>Exemple 2 : Supprimer un dossier vide</caption>
     * const ok = await NDir.#removeFsDirectoryEntry('temp/empty', false);
     */
    static async #removeFsDirectoryEntry(normPath, recursive = true) {
        try {
            if (!NDir.isFsApiAvailable || NStr.isEmpty(normPath)) {
                return false;
            }
            const parentPath = NDir.getParent(normPath);
            const dirName = NDir.getName(normPath);
            const parentHandle = await NDir.#getFsDirectoryHandle(parentPath, false);
            if (!parentHandle) {
                return true;
            }
            await parentHandle.removeEntry(dirName, { recursive });
            return true;
        } catch (err) {
            return NJson.getString(err, 'name', '') === 'NotFoundError';
        }
    }

    /**
     * Récupère les enregistrements de fichiers et dossiers dans IndexedDB.
     *
     * @async
     * @static
     * @private
     * @method #getAllIdbRecords
     * @returns {Promise<Array<Object>>} Liste des enregistrements trouvés.
     *
     * @example <caption>Exemple 1 : Lire tous les enregistrements virtuels</caption>
     * const records = await NDir.#getAllIdbRecords();
     *
     * @example <caption>Exemple 2 : Compter les entrées</caption>
     * console.log((await NDir.#getAllIdbRecords()).length);
     */
    static async #getAllIdbRecords() {
        if (!NIDB.isAvailable) {
            return [];
        }
        const items = await NIDB.getAll();
        if (!NArray.isArray(items)) {
            return [];
        }
        return items.filter(
            (item) =>
                item &&
                NStr.isString(item.id) &&
                (NStr.startsWith(item.id, NDir.#idbFilePrefix) || NStr.startsWith(item.id, NDir.#idbDirPrefix))
        );
    }

    /**
     * Reconstruit la liste des entrées d'un répertoire depuis IndexedDB.
     *
     * @async
     * @static
     * @private
     * @method #listIdbDirectory
     * @param {string} basePath - Chemin normalisé du répertoire.
     * @param {boolean} recursive - Inclut toute la descendance.
     * @returns {Promise<Array<NDirectoryEntry>>} Liste des entrées reconstruites.
     *
     * @example <caption>Exemple 1 : Lister un dossier IndexedDB</caption>
     * const entries = await NDir.#listIdbDirectory('docs', false);
     *
     * @example <caption>Exemple 2 : Lister récursivement depuis la racine</caption>
     * const all = await NDir.#listIdbDirectory('', true);
     */
    static async #listIdbDirectory(basePath, recursive) {
        const allRecords = await NDir.#getAllIdbRecords();
        const prefix = basePath ? `${basePath}/` : '';
        const entriesMap = new Map();
        const now = NDate.timestamp();

        for (let i = 0; i < allRecords.length; i++) {
            const rec = allRecords[i];
            const recPath = NStr.isString(rec.path) ? rec.path : '';
            if (NStr.isEmpty(recPath)) continue;

            if (!NStr.isEmpty(basePath) && !NStr.startsWith(recPath, prefix)) {
                continue;
            }

            const relative = basePath ? recPath.slice(prefix.length) : recPath;
            if (NStr.isEmpty(relative)) {
                continue;
            }

            const slashIdx = relative.indexOf('/');

            if (slashIdx === -1) {
                if (rec.isDirectory || NStr.startsWith(rec.id, NDir.#idbDirPrefix)) {
                    if (!entriesMap.has(recPath)) {
                        entriesMap.set(
                            recPath,
                            NDir.#buildDirInfo(recPath, 'idb', NNumber.toFloat(rec.createdAt, now), NNumber.toFloat(rec.updatedAt, now))
                        );
                    }
                } else {
                    entriesMap.set(recPath, NDir.#buildFileInfo(recPath, 'idb', {
                        parent: basePath,
                        size: rec.size,
                        mimeType: NJson.getString(rec, 'mimeType', ''),
                        createdAt: rec.createdAt,
                        updatedAt: rec.updatedAt
                    }));
                }
            } else {
                const subParts = NStr.split(relative, '/');
                const limit = recursive ? subParts.length - 1 : 1;
                let accum = basePath;

                for (let d = 0; d < limit; d++) {
                    accum = accum ? `${accum}/${subParts[d]}` : subParts[d];
                    if (!entriesMap.has(accum)) {
                        entriesMap.set(accum, NDir.#buildDirInfo(accum, 'idb', now, now));
                    }
                }

                if (recursive) {
                    if (rec.isDirectory || NStr.startsWith(rec.id, NDir.#idbDirPrefix)) {
                        if (!entriesMap.has(recPath)) {
                            entriesMap.set(
                                recPath,
                                NDir.#buildDirInfo(recPath, 'idb', NNumber.toFloat(rec.createdAt, now), NNumber.toFloat(rec.updatedAt, now))
                            );
                        }
                    } else {
                        entriesMap.set(recPath, NDir.#buildFileInfo(recPath, 'idb', {
                            size: rec.size,
                            mimeType: NJson.getString(rec, 'mimeType', ''),
                            createdAt: rec.createdAt,
                            updatedAt: rec.updatedAt
                        }));
                    }
                }
            }
        }

        return Array.from(entriesMap.values());
    }

    /**
     * Normalise une entrée brute issue du pont natif.
     *
     * @static
     * @private
     * @method #normalizeRawEntry
     * @param {Object|string} item - Entrée brute.
     * @param {string} parentPath - Dossier parent.
     * @param {'native'|'fs'|'idb'} driver - Moteur actif.
     * @returns {NDirectoryEntry} Entrée normalisée.
     *
     * @example <caption>Exemple 1 : Normaliser une chaîne simple</caption>
     * const entry = NDir.#normalizeRawEntry('rapport.pdf', 'docs', 'native');
     *
     * @example <caption>Exemple 2 : Normaliser un objet brut</caption>
     * const entry = NDir.#normalizeRawEntry({ name: 'sub', isDirectory: true }, 'docs', 'native');
     */
    static #normalizeRawEntry(item, parentPath, driver) {
        const now = NDate.timestamp();
        if (NStr.isString(item)) {
            const isDir = NStr.endsWith(item, '/') || NStr.endsWith(item, '\\');
            const fullPath = NDir.normalizePath(parentPath ? `${parentPath}/${item}` : item);
            return isDir
                ? NDir.#buildDirInfo(fullPath, driver, now, now)
                : NDir.#buildFileInfo(fullPath, driver, { parent: parentPath, createdAt: now, updatedAt: now });
        }

        const itemPath = NJson.getString(item, 'path', '');
        const itemName = NJson.getString(item, 'name', '');
        const entryPath = NDir.normalizePath(itemPath || (parentPath ? `${parentPath}/${itemName}` : itemName));
        const isDir = Boolean(
            NJson.getBoolean(item, 'isDirectory', false) ||
            NJson.getString(item, 'kind', '') === 'directory' ||
            NJson.getString(item, 'type', '') === 'directory'
        );
        if (isDir) {
            return NDir.#buildDirInfo(
                entryPath,
                driver,
                NNumber.toFloat(item.createdAt, now),
                NNumber.toFloat(item.updatedAt, now)
            );
        }

        return NDir.#buildFileInfo(entryPath, driver, {
            size: item.size,
            mimeType: NJson.getString(item, 'mimeType', ''),
            createdAt: item.createdAt,
            updatedAt: item.updatedAt
        });
    }

    /**
     * Construit le descripteur standardisé d'un fichier.
     *
     * @static
     * @private
     * @method #buildFileInfo
     * @param {string} normPath - Chemin normalisé.
     * @param {'native'|'fs'|'idb'} driver - Moteur utilisé.
     * @param {Object} [options={}] - Métadonnées optionnelles du fichier.
     * @returns {NDirectoryEntry} Descripteur de fichier.
     *
     * @example <caption>Exemple 1 : Construire un descripteur de fichier</caption>
     * const info = NDir.#buildFileInfo('docs/a.txt', 'fs', { size: 120 });
     *
     * @example <caption>Exemple 2 : Construire un descripteur minimal</caption>
     * const minInfo = NDir.#buildFileInfo('docs/b.txt', 'idb');
     */
    static #buildFileInfo(normPath, driver, options = {}) {
        const parts = NFile.splitPath(normPath);
        const now = NDate.timestamp();
        const size = NNumber.toFloat(options.size, 0);
        const parent = NStr.isString(options.parent) ? options.parent : parts.directory;
        const mimeType = NStr.isString(options.mimeType) && !NStr.isEmpty(options.mimeType)
            ? options.mimeType
            : NFile.getMimeType(normPath);

        return {
            path: normPath,
            name: parts.name,
            baseName: parts.baseName,
            extension: parts.extension,
            parent,
            directory: parent,
            size,
            formattedSize: NNumber.formatBytes(size),
            mimeType,
            createdAt: NNumber.toFloat(options.createdAt, now),
            updatedAt: NNumber.toFloat(options.updatedAt, now),
            isFile: true,
            isDirectory: false,
            driver
        };
    }

    /**
     * Construit le descripteur standardisé d'un répertoire.
     *
     * @static
     * @private
     * @method #buildDirInfo
     * @param {string} normPath - Chemin normalisé.
     * @param {'native'|'fs'|'idb'} driver - Moteur utilisé.
     * @param {number} createdAt - Horodatage de création.
     * @param {number} updatedAt - Horodatage de modification.
     * @returns {NDirectoryEntry} Descripteur de répertoire.
     *
     * @example <caption>Exemple 1 : Construire un descripteur de répertoire</caption>
     * const info = NDir.#buildDirInfo('docs/2026', 'fs', 0, 0);
     *
     * @example <caption>Exemple 2 : Construire un descripteur racine</caption>
     * const rootInfo = NDir.#buildDirInfo('', 'idb', 0, 0);
     */
    static #buildDirInfo(normPath, driver, createdAt, updatedAt) {
        return {
            path: normPath,
            name: NDir.getName(normPath),
            baseName: NDir.getName(normPath),
            extension: '',
            parent: NDir.getParent(normPath),
            directory: NDir.getParent(normPath),
            size: 0,
            formattedSize: '0 B',
            mimeType: 'inode/directory',
            createdAt,
            updatedAt,
            isFile: false,
            isDirectory: true,
            driver
        };
    }

}

export default NDir;
