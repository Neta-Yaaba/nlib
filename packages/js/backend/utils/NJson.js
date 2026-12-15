/**
 * @file NJson.js
 * @module @nlib/js-backend/utils/NJson
 * @description Classe utilitaire statique pour la validation, la sérialisation, la désérialisation et la manipulation de données JSON.
 */

import { NNumber } from './NNumber.js';

/**
 * @class NJson
 * @classdesc Utilitaire statique de validation, sérialisation et manipulation de structures JSON.
 *
 * @example <caption>Exemple 1 : Validation, parsing et sérialisation</caption>
 * console.log(NJson.isValid('{"id":1,"name":"NLib"}')); // true
 * console.log(NJson.parse('invalide', { default: true })); // { default: true }
 * console.log(NJson.stringify({ b: 2, a: 1 }, { sortKeys: true })); // '{"a":1,"b":2}'
 *
 * @example <caption>Exemple 2 : Accès et écriture par clé ou chemin</caption>
 * const data = { 'cle.cle.cle': 'valeurSimple', user: { profile: { name: 'Neta' } } };
 * console.log(NJson.get(data, 'cle.cle.cle'));                // 'valeurSimple'
 * console.log(NJson.get(data, ['user', 'profile', 'name'])); // 'Neta'
 * NJson.set(data, ['user', 'settings', 'theme'], 'dark');
 *
 * @example <caption>Exemple 3 : Clonage, fusion et aplatissement</caption>
 * const merged = NJson.merge({ a: 1, cfg: { x: 10 } }, { cfg: { y: 20 } });
 * console.log(NJson.flatten(merged)); // { a: 1, 'cfg.x': 10, 'cfg.y': 20 }
 */
export class NJson {

    // =========================================================================
    // Méthodes privées internes (Tri de clés & Helpers)
    // =========================================================================

    /**
     * Trie récursivement les clés d'un objet par ordre alphabétique.
     *
     * @static
     * @private
     * @method #sortObjectKeys
     * @param {any} value - Valeur ou objet dont les clés doivent être triées.
     * @param {WeakSet} [seen=new WeakSet()] - Ensemble de suivi pour éviter les boucles infinies.
     * @returns {any} Valeur avec clés d'objets triées.
     *
     * @example <caption>Exemple 1 : Trier un objet</caption>
     * // Interne : #sortObjectKeys({ b: 1, a: 2 }) -> { a: 2, b: 1 }
     *
     * @example <caption>Exemple 2 : Tableau d'objets</caption>
     * // Interne : #sortObjectKeys([{ z: 1, a: 2 }]) -> [{ a: 2, z: 1 }]
     */
    static #sortObjectKeys(value, seen = new WeakSet()) {
        if (typeof value === 'bigint') {
            return value.toString();
        }
        if (value === null || typeof value !== 'object') {
            return value;
        }
        if (value instanceof Date) {
            return value.toISOString();
        }
        if (seen.has(value)) {
            return '[Circular]';
        }
        seen.add(value);

        try {
            if (Array.isArray(value)) {
                return value.map((item) => NJson.#sortObjectKeys(item, seen));
            }
            if (value instanceof Set) {
                return Array.from(value, (item) => NJson.#sortObjectKeys(item, seen));
            }
            if (value instanceof Map) {
                return NJson.#sortObjectKeys(Object.fromEntries(value), seen);
            }

            const sorted = {};
            const keys = Object.keys(value).sort();
            for (let i = 0; i < keys.length; i++) {
                const k = keys[i];
                NJson.#setOwnProperty(sorted, k, NJson.#sortObjectKeys(value[k], seen));
            }
            return sorted;
        } finally {
            seen.delete(value);
        }
    }

    /**
     * Vérifie si une valeur est un objet simple (`{}`).
     *
     * @static
     * @private
     * @method #isPlainObject
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un objet simple, sinon `false`.
     *
     * @example <caption>Exemple 1 : Objet simple</caption>
     * // Interne : #isPlainObject({ id: 1 }) -> true
     *
     * @example <caption>Exemple 2 : Tableau ou null</caption>
     * // Interne : #isPlainObject([1, 2]) -> false
     */
    static #isPlainObject(value) {
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
            return false;
        }
        const proto = Object.getPrototypeOf(value);
        return proto === null || proto === Object.prototype;
    }

    /**
     * Définit une propriété de données propre sur un objet.
     *
     * @static
     * @private
     * @param {Object} target - Objet à mettre à jour.
     * @param {string} key - Nom de la propriété.
     * @param {any} value - Valeur de la propriété.
     * @returns {Object} Objet mis à jour.
     *
     * @example <caption>Exemple 1 : Ajouter une propriété</caption>
     * // Interne : #setOwnProperty({}, 'name', 'NLib') -> { name: 'NLib' }
     *
     * @example <caption>Exemple 2 : Préserver une clé spéciale</caption>
     * // Interne : #setOwnProperty({}, '__proto__', 1) crée une propriété propre.
     */
    static #setOwnProperty(target, key, value) {
        Object.defineProperty(target, key, {
            configurable: true,
            enumerable: true,
            value,
            writable: true
        });
        return target;
    }

    /**
     * Normalise un chemin ou une clé en un tableau de segments.
     * Si une chaîne est fournie (ex: `'cle.cle.cle'`), elle est conservée telle quelle comme une seule clé littérale en chaîne.
     * Pour naviguer dans des niveaux imbriqués, un tableau de clés/indices doit être fourni directement (ex: `['user', 'profile', 'name']`).
     *
     * @static
     * @private
     * @method #normalizePath
     * @param {string|number|Array<string|number>} path - Clé unique littérale ou tableau de segments hiérarchiques.
     * @returns {Array<string>} Tableau des segments de clés.
     *
     * @example <caption>Exemple 1 : Clé littérale sous forme de chaîne (y compris contenant des points) ou nombre</caption>
     * // Interne : #normalizePath('cle.cle.cle') -> ['cle.cle.cle']
     * // Interne : #normalizePath(1)             -> ['1']
     *
     * @example <caption>Exemple 2 : Tableau pour la navigation hiérarchique imbriquée</caption>
     * // Interne : #normalizePath(['user', 'profile', 'name']) -> ['user', 'profile', 'name']
     * // Interne : #normalizePath(['users', 1, 'name'])        -> ['users', '1', 'name']
     */
    static #normalizePath(path) {
        if (typeof path === 'string') {
            return path.length > 0 ? [path] : [];
        }
        if (typeof path === 'number' && Number.isFinite(path)) {
            return [String(Math.trunc(path))];
        }
        if (Array.isArray(path)) {
            const result = [];
            for (let i = 0; i < path.length; i++) {
                const item = path[i];
                if (typeof item === 'number' && Number.isFinite(item)) {
                    result.push(String(Math.trunc(item)));
                } else if (typeof item === 'string' && item.length > 0) {
                    result.push(item);
                }
            }
            return result;
        }
        return [];
    }

    // =========================================================================
    // Méthodes publiques — Validation & Vérifications de Types JSON
    // =========================================================================

    /**
     * Vérifie si une chaîne de caractères est un JSON valide.
     *
     * @static
     * @method isValid
     * @param {any} str - Chaîne à tester.
     * @param {Object} [options={}] - Options de validation.
     * @param {boolean} [options.requireObjectOrArray=false] - Exige un objet ou un tableau JSON si `true`.
     * @returns {boolean} `true` si la chaîne est un JSON valide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Chaînes JSON valides</caption>
     * console.log(NJson.isValid('{"nom":"NLib","version":1}')); // true
     * console.log(NJson.isValid('[1, 2, 3]'));                  // true
     *
     * @example <caption>Exemple 2 : Exiger un objet ou tableau</caption>
     * console.log(NJson.isValid('42', { requireObjectOrArray: true })); // false
     * console.log(NJson.isValid('{bad json}'));                         // false
     */
    static isValid(str, options = {}) {
        if (typeof str !== 'string' || str.trim().length === 0) {
            return false;
        }
        try {
            const parsed = JSON.parse(str);
            if (options?.requireObjectOrArray === true) {
                return parsed !== null && typeof parsed === 'object';
            }
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Vérifie si une valeur est une structure JSON valide (`{}` ou `[]`).
     *
     * @static
     * @method isNJson
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un objet simple `{}` ou un tableau `[]`, sinon `false`.
     *
     * @example <caption>Exemple 1 : Objet ou tableau valide</caption>
     * console.log(NJson.isNJson({ id: 1 })); // true
     * console.log(NJson.isNJson([1, 2]));    // true
     *
     * @example <caption>Exemple 2 : Types non JSON</caption>
     * console.log(NJson.isNJson(new Date())); // false
     * console.log(NJson.isNJson(null));       // false
     * console.log(NJson.isNJson('{"a":1}'));  // false
     */
    static isNJson(value) {
        if (value === null || typeof value !== 'object') {
            return false;
        }
        if (Array.isArray(value)) {
            return true;
        }
        const proto = Object.getPrototypeOf(value);
        return proto === null || proto === Object.prototype;
    }

    /**
     * Vérifie si une valeur est un objet simple.
     *
     * @static
     * @method isPlainObject
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un objet simple, sinon `false`.
     *
     * @example <caption>Exemple 1 : Objet simple</caption>
     * console.log(NJson.isPlainObject({ id: 1 })); // true
     *
     * @example <caption>Exemple 2 : Tableau ou valeur non objet simple</caption>
     * console.log(NJson.isPlainObject([1, 2])); // false
     * console.log(NJson.isPlainObject(null));   // false
     */
    static isPlainObject(value) {
        return NJson.#isPlainObject(value);
    }

    /**
     * Vérifie si un objet ou un tableau JSON est vide.
     *
     * @static
     * @method isEmpty
     * @param {Object|Array} value - Objet ou tableau à tester.
     * @returns {boolean} `true` si la structure est vide ou nulle, sinon `false`.
     *
     * @example <caption>Exemple 1 : Structures vides</caption>
     * console.log(NJson.isEmpty({}));   // true
     * console.log(NJson.isEmpty([]));   // true
     * console.log(NJson.isEmpty(null)); // true
     *
     * @example <caption>Exemple 2 : Structures non vides</caption>
     * console.log(NJson.isEmpty({ a: 1 })); // false
     * console.log(NJson.isEmpty([1]));      // false
     */
    static isEmpty(value) {
        if (value === null || value === undefined) {
            return true;
        }
        if (Array.isArray(value)) {
            return value.length === 0;
        }
        if (typeof value === 'object') {
            return Object.keys(value).length === 0;
        }
        return false;
    }

    /**
     * Retourne le nombre de clés ou d'éléments d'une structure JSON, éventuellement à un chemin donné.
     *
     * @static
     * @method size
     * @param {Object|Array} value - Objet ou tableau JSON.
     * @param {string|number|Array<string|number>} [path] - Chemin optionnel vers la cible.
     * @returns {number} Nombre d'entrées ou d'éléments.
     *
     * @example <caption>Exemple 1 : Taille directe</caption>
     * console.log(NJson.size({ a: 1, b: 2, c: 3 })); // 3
     * console.log(NJson.size([10, 20]));             // 2
     *
     * @example <caption>Exemple 2 : Taille d'un sous-chemin</caption>
     * const data = { user: { roles: ['admin', 'editor'] } };
     * console.log(NJson.size(data, ['user', 'roles'])); // 2
     */
    static size(value, path = undefined) {
        const target = path !== undefined ? NJson.get(value, path, null) : value;

        if (target === null || target === undefined) {
            return 0;
        }
        if (Array.isArray(target)) {
            return target.length;
        }
        if (target instanceof Map || target instanceof Set) {
            return target.size;
        }
        if (typeof target === 'object') {
            return Object.keys(target).length;
        }
        return 0;
    }

    /**
     * Alias de `size()` retournant le nombre de clés ou d'éléments d'une structure JSON.
     *
     * @static
     * @method count
     * @param {Object|Array} value - Objet ou tableau JSON.
     * @param {string|number|Array<string|number>} [path] - Chemin optionnel vers la cible.
     * @returns {number} Nombre de clés ou d'éléments.
     *
     * @example <caption>Exemple 1 : Compter les clés d'un objet</caption>
     * console.log(NJson.count({ id: 1, name: 'NLib' })); // 2
     *
     * @example <caption>Exemple 2 : Compter un sous-tableau</caption>
     * console.log(NJson.count({ items: [1, 2, 3, 4] }, 'items')); // 4
     */
    static count(value, path = undefined) {
        return NJson.size(value, path);
    }

    // =========================================================================
    // Méthodes publiques — Sérialisation (stringify) & Désérialisation (parse)
    // =========================================================================

    /**
     * Décode une chaîne JSON, ou retourne la valeur directement si elle est déjà un objet.
     *
     * @static
     * @method parse
     * @param {any} value - Chaîne JSON ou objet à analyser.
     * @param {any} [fallback=null] - Valeur retournée en cas d'échec.
     * @param {Function} [reviver] - Fonction de transformation optionnelle.
     * @returns {any} Donnée décodée ou `fallback`.
     *
     * @example <caption>Exemple 1 : Décoder un JSON valide</caption>
     * console.log(NJson.parse('{"status":"ok","count":5}')); // { status: 'ok', count: 5 }
     *
     * @example <caption>Exemple 2 : JSON invalide avec valeur par défaut</caption>
     * console.log(NJson.parse('non-json', [])); // []
     */
    static parse(value, fallback = null, reviver = undefined) {
        if (value === null || value === undefined) {
            return fallback;
        }
        if (typeof value === 'object') {
            return value;
        }
        if (typeof value !== 'string') {
            return fallback;
        }
        const trimmed = value.trim();
        if (trimmed.length === 0) {
            return fallback;
        }
        try {
            return typeof reviver === 'function'
                ? JSON.parse(trimmed, reviver)
                : JSON.parse(trimmed);
        } catch {
            return fallback;
        }
    }

    /**
     * Sérialise une valeur JavaScript en chaîne JSON.
     *
     * @static
     * @method stringify
     * @param {any} value - Donnée à sérialiser.
     * @param {Object} [options={}] - Options de sérialisation.
     * @param {boolean} [options.pretty=false] - Indente le JSON si `true`.
     * @param {number} [options.indent=2] - Nombre d'espaces d'indentation.
     * @param {boolean} [options.sortKeys=false] - Trie les clés par ordre alphabétique si `true`.
     * @param {string} [options.fallback=''] - Chaîne retournée en cas d'échec.
     * @returns {string} Chaîne JSON sérialisée.
     *
     * @example <caption>Exemple 1 : Sérialisation avec tri des clés</caption>
     * console.log(NJson.stringify({ z: 1, a: 2 }, { sortKeys: true })); // '{"a":2,"z":1}'
     *
     * @example <caption>Exemple 2 : Références circulaires et Set</caption>
     * const obj = { name: 'NLib', tags: new Set(['js', 'sql']) };
     * obj.self = obj;
     * console.log(NJson.stringify(obj));
     */
    static stringify(value, options = {}) {
        const fallback = typeof options?.fallback === 'string' ? options.fallback : '';
        if (value === undefined || typeof value === 'function' || typeof value === 'symbol') {
            return fallback;
        }

        const pretty = options?.pretty ?? false;
        const indent = pretty ? (options?.indent ?? 2) : 0;
        const sortKeys = options?.sortKeys ?? false;

        const ancestors = [];

        try {
            const target = sortKeys ? NJson.#sortObjectKeys(value) : value;
            return JSON.stringify(
                target,
                function (key, val) {
                    if (typeof val === 'bigint') {
                        return val.toString();
                    }
                    if (val instanceof Set) {
                        return Array.from(val);
                    }
                    if (val instanceof Map) {
                        return Object.fromEntries(val);
                    }
                    if (val !== null && typeof val === 'object') {
                        while (ancestors.length > 0 && ancestors[ancestors.length - 1] !== this) {
                            ancestors.pop();
                        }
                        if (ancestors.includes(val)) {
                            return '[Circular]';
                        }
                        ancestors.push(val);
                    }
                    return val;
                },
                indent
            ) ?? fallback;
        } catch {
            return fallback;
        }
    }

    /**
     * Formate un objet ou tableau JSON avec indentation.
     *
     * @static
     * @method prettify
     * @param {Object|Array} value - Objet ou tableau JSON à formater.
     * @param {number} [indent=2] - Nombre d'espaces d'indentation.
     * @returns {string} JSON indenté.
     *
     * @example <caption>Exemple 1 : Indenter un objet</caption>
     * console.log(NJson.prettify({ id: 1, name: 'NLib' }));
     *
     * @example <caption>Exemple 2 : Indenter avec 4 espaces</caption>
     * console.log(NJson.prettify({ a: 1 }, 4));
     */
    static prettify(value, indent = 2) {
        if (value === null || typeof value !== 'object') {
            return '';
        }
        return NJson.stringify(value, { pretty: true, indent });
    }

    /**
     * Minifie un objet ou tableau JSON sur une seule ligne.
     *
     * @static
     * @method minify
     * @param {Object|Array} value - Objet ou tableau JSON à compacter.
     * @returns {string} Chaîne JSON compacte.
     *
     * @example <caption>Exemple 1 : Minifier un tableau</caption>
     * console.log(NJson.minify([1, 2, 3])); // '[1,2,3]'
     *
     * @example <caption>Exemple 2 : Minifier un objet</caption>
     * console.log(NJson.minify({ x: 10, y: 20 })); // '{"x":10,"y":20}'
     */
    static minify(value) {
        if (value === null || typeof value !== 'object') {
            return '';
        }
        return NJson.stringify(value, { pretty: false });
    }

    // =========================================================================
    // Méthodes publiques — Clonage, Comparaison & Fusion (Deep Operations)
    // =========================================================================

    /**
     * Crée une copie profonde d'une valeur JSON.
     *
     * @static
     * @method clone
     * @param {any} value - Donnée à cloner.
     * @returns {any} Copie profonde.
     *
     * @example <caption>Exemple 1 : Cloner un objet imbriqué</caption>
     * const original = { user: { name: 'Neta' } };
     * const copy = NJson.clone(original);
     * copy.user.name = 'Autre';
     * console.log(original.user.name); // 'Neta'
     *
     * @example <caption>Exemple 2 : Cloner un tableau d'objets</caption>
     * const arr = [{ id: 1 }, { id: 2 }];
     * console.log(NJson.clone(arr));
     */
    static clone(value) {
        if (value === null || typeof value !== 'object') {
            return value;
        }
        if (typeof globalThis.structuredClone === 'function') {
            try {
                return globalThis.structuredClone(value);
            } catch {
                // Repli sur la sérialisation JSON
            }
        }
        return NJson.parse(NJson.stringify(value));
    }

    /**
     * Compare deux structures JSON (`{}` ou `[]`) en profondeur.
     *
     * @static
     * @method equals
     * @param {Object|Array} a - Première structure JSON.
     * @param {Object|Array} b - Seconde structure JSON.
     * @returns {boolean} `true` si les deux structures sont identiques, sinon `false`.
     *
     * @example <caption>Exemple 1 : Ordre des clés différent</caption>
     * console.log(NJson.equals({ a: 1, b: { x: 2, y: 3 } }, { b: { y: 3, x: 2 }, a: 1 })); // true
     *
     * @example <caption>Exemple 2 : Tableaux imbriqués</caption>
     * console.log(NJson.equals([{ id: 10 }], [{ id: 10 }])); // true
     */
    static equals(a, b) {
        if (a === null || typeof a !== 'object' || b === null || typeof b !== 'object') {
            return false;
        }
        const strA = NJson.stringify(a, { sortKeys: true });
        const strB = NJson.stringify(b, { sortKeys: true });
        return strA !== '' && strA === strB;
    }

    /**
     * Fusionne profondément plusieurs objets dans un nouvel objet.
     *
     * @static
     * @method merge
     * @param {...Object} objects - Objets à fusionner de gauche à droite.
     * @returns {Object} Nouvel objet fusionné.
     *
     * @example <caption>Exemple 1 : Fusionner des configurations</caption>
     * const defaults = { db: { host: 'localhost', port: 3306 }, debug: false };
     * const custom = { db: { port: 5432 }, debug: true };
     * console.log(NJson.merge(defaults, custom));
     *
     * @example <caption>Exemple 2 : Fusionner trois objets</caption>
     * console.log(NJson.merge({ a: 1 }, { b: 2 }, { c: 3 })); // { a: 1, b: 2, c: 3 }
     */
    static merge(...objects) {
        const result = {};
        for (let i = 0; i < objects.length; i++) {
            const source = objects[i];
            if (!NJson.#isPlainObject(source)) {
                continue;
            }
            const keys = Object.keys(source);
            for (let j = 0; j < keys.length; j++) {
                const key = keys[j];
                const srcVal = source[key];
                const dstVal = Object.prototype.hasOwnProperty.call(result, key) ? result[key] : undefined;
                if (NJson.#isPlainObject(srcVal) && NJson.#isPlainObject(dstVal)) {
                    NJson.#setOwnProperty(result, key, NJson.merge(dstVal, srcVal));
                } else {
                    NJson.#setOwnProperty(result, key, NJson.clone(srcVal));
                }
            }
        }
        return result;
    }

    // =========================================================================
    // Méthodes publiques — Accès et Manipulation par Chemin (Dot-Notation & Index)
    // =========================================================================

    /**
     * Lit une valeur dans un objet ou un tableau JSON par clé ou chemin.
     *
     * @static
     * @method get
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou tableau de segments.
     * @param {any} [fallback=undefined] - Valeur retournée si le chemin est introuvable.
     * @returns {any} Valeur trouvée ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lecture dans un tableau</caption>
     * const list = ['a', 'b', 'c'];
     * console.log(NJson.get(list, 1)); // 'b'
     * const matrix = [[10, 20], [30, 40]];
     * console.log(NJson.get(matrix, [1, 0])); // 30
     *
     * @example <caption>Exemple 2 : Clé littérale ou chemin imbriqué</caption>
     * const data = { 'cle.cle.cle': 'NLib', users: [{ name: 'Ali' }, { name: 'Neta' }] };
     * console.log(NJson.get(data, 'cle.cle.cle'));         // 'NLib'
     * console.log(NJson.get(data, ['users', 1, 'name'])); // 'Neta'
     */
    static get(data, path, fallback = undefined) {
        if (data === null || data === undefined || typeof data !== 'object') {
            return fallback;
        }
        const keys = NJson.#normalizePath(path);
        if (keys.length === 0) {
            return fallback;
        }

        let current = data;
        for (let i = 0; i < keys.length; i++) {
            if (current === null || current === undefined || typeof current !== 'object') {
                return fallback;
            }
            const k = keys[i];
            if (Array.isArray(current)) {
                const idx = Number(k);
                if (!Number.isInteger(idx)) {
                    return fallback;
                }
                const resolvedIdx = idx < 0 ? current.length + idx : idx;
                if (resolvedIdx < 0 || resolvedIdx >= current.length) {
                    return fallback;
                }
                current = current[resolvedIdx];
            } else {
                if (!Object.prototype.hasOwnProperty.call(current, k)) {
                    return fallback;
                }
                current = current[k];
            }
        }
        return current === undefined ? fallback : current;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en nombre fini.
     *
     * @static
     * @method getNumber
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {number|null} [fallback=0] - Valeur retournée si non numérique.
     * @returns {number|null} Nombre valide ou `fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un nombre</caption>
     * console.log(NJson.getNumber({ price: '150.5' }, 'price')); // 150.5
     * console.log(NJson.getNumber([10, 25, 40], 1));             // 25
     *
     * @example <caption>Exemple 2 : Valeur non numérique</caption>
     * console.log(NJson.getNumber({ price: 'abc' }, 'price', 0)); // 0
     */
    static getNumber(data, path, fallback = 0) {
        const val = NJson.get(data, path, undefined);
        if (typeof val === 'number') {
            return Number.isFinite(val) ? val : fallback;
        }
        if (typeof val === 'string' && val.trim().length > 0) {
            const num = Number(val.trim());
            return Number.isFinite(num) ? num : fallback;
        }
        return fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en entier.
     *
     * @static
     * @method getInt
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {number|null} [fallback=0] - Valeur retournée si invalide.
     * @returns {number|null} Nombre entier ou `fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un entier</caption>
     * console.log(NJson.getInt({ user: { age: '28' } }, ['user', 'age'])); // 28
     *
     * @example <caption>Exemple 2 : Troncature et valeur par défaut</caption>
     * console.log(NJson.getInt([12.9, 45.2], 0));      // 12
     * console.log(NJson.getInt({}, 'inexistant', -1)); // -1
     */
    static getInt(data, path, fallback = 0) {
        const num = NJson.getNumber(data, path, null);
        if (num === null) {
            return fallback;
        }
        return Math.trunc(num);
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en nombre décimal.
     *
     * @static
     * @method getFloat
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {number|null} [fallback=0.0] - Valeur retournée si invalide.
     * @returns {number|null} Nombre flottant ou `fallback`.
     *
     * @example <caption>Exemple 1 : Virgule décimale</caption>
     * console.log(NJson.getFloat({ item: { weight: '12,75' } }, ['item', 'weight'])); // 12.75
     *
     * @example <caption>Exemple 2 : Depuis un tableau</caption>
     * console.log(NJson.getFloat({ rates: [1.5, 2.75] }, ['rates', 1])); // 2.75
     *
     * @example <caption>Exemple 3 : Rejeter une chaîne mal formée</caption>
     * console.log(NJson.getFloat({ value: '12abc' }, 'value', -1)); // -1
     */
    static getFloat(data, path, fallback = 0.0) {
        const val = NJson.get(data, path, undefined);
        if (typeof val === 'number') {
            return Number.isFinite(val) ? val : fallback;
        }
        if (typeof val === 'string') {
            return NNumber.toFloat(val, fallback);
        }
        return fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la retourne sous forme de chaîne.
     *
     * @static
     * @method getString
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {string} [fallback=''] - Chaîne retournée par défaut.
     * @returns {string} Chaîne obtenue ou `fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer une chaîne</caption>
     * console.log(NJson.getString({ users: ['Ali', 'Neta'] }, ['users', 1])); // 'Neta'
     *
     * @example <caption>Exemple 2 : Conversion ou valeur par défaut</caption>
     * console.log(NJson.getString({ code: 226 }, 'code'));        // '226'
     * console.log(NJson.getString({}, 'absent', 'ValeurDéfaut')); // 'ValeurDéfaut'
     */
    static getString(data, path, fallback = '') {
        const val = NJson.get(data, path, undefined);
        if (typeof val === 'string') {
            return val;
        }
        if (typeof val === 'number' || typeof val === 'boolean' || typeof val === 'bigint') {
            return String(val);
        }
        return fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la convertit en booléen.
     *
     * @static
     * @method getBoolean
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {boolean} [fallback=false] - Booléen retourné par défaut.
     * @returns {boolean} Booléen obtenu ou `fallback`.
     *
     * @example <caption>Exemple 1 : Lire un booléen ou une chaîne reconnue</caption>
     * console.log(NJson.getBoolean({ active: true }, 'active'));  // true
     * console.log(NJson.getBoolean({ debug: 'oui' }, 'debug')); // true
     *
     * @example <caption>Exemple 2 : Valeur absente ou non reconnue</caption>
     * console.log(NJson.getBoolean({ flag: '0' }, 'flag', true));    // false
     * console.log(NJson.getBoolean({}, 'absent', true));             // true
     */
    static getBoolean(data, path, fallback = false) {
        const val = NJson.get(data, path, undefined);
        if (typeof val === 'boolean') {
            return val;
        }
        if (typeof val === 'number') {
            return val === 1 ? true : (val === 0 ? false : fallback);
        }
        if (typeof val === 'string') {
            const norm = val.trim().toLowerCase();
            if (['true', '1', 'yes', 'oui', 'on', 'vrai'].includes(norm)) {
                return true;
            }
            if (['false', '0', 'no', 'non', 'off', 'faux'].includes(norm)) {
                return false;
            }
        }
        return fallback;
    }

    /**
     * Lit une valeur à un chemin donné et la retourne si c'est une fonction.
     *
     * @static
     * @method getFunction
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {Function|null} [fallback=null] - Valeur retournée si la cible n'est pas une fonction.
     * @returns {Function|null} Fonction trouvée ou `fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer une fonction de rappel</caption>
     * const fn = NJson.getFunction({ onReady: () => 'ok' }, 'onReady');
     * console.log(fn()); // 'ok'
     *
     * @example <caption>Exemple 2 : Valeur absente ou non-fonction</caption>
     * console.log(NJson.getFunction({ onReady: 'invalid' }, 'onReady')); // null
     */
    static getFunction(data, path, fallback = null) {
        const val = NJson.get(data, path, undefined);
        if (typeof val === 'function') {
            return val;
        }
        return fallback;
    }

    /**
     * Lit une valeur à un chemin donné et retourne un tableau.
     *
     * @static
     * @method getArray
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {Array} [fallback=[]] - Tableau retourné par défaut.
     * @returns {Array} Tableau trouvé ou `fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un tableau</caption>
     * console.log(NJson.getArray({ group: { roles: ['admin', 'user'] } }, ['group', 'roles']));
     *
     * @example <caption>Exemple 2 : Valeur non-tableau</caption>
     * console.log(NJson.getArray({ group: { roles: 'admin' } }, ['group', 'roles'])); // []
     */
    static getArray(data, path, fallback = []) {
        const val = NJson.get(data, path, undefined);
        if (Array.isArray(val)) {
            return val;
        }
        return fallback;
    }

    /**
     * Lit une valeur à un chemin donné et retourne un objet simple.
     *
     * @static
     * @method getObject
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {Object|null} [fallback={}] - Objet retourné par défaut.
     * @returns {Object|null} Objet trouvé ou `fallback`.
     *
     * @example <caption>Exemple 1 : Récupérer un objet</caption>
     * const data = { users: [{ id: 1, name: 'Neta' }] };
     * console.log(NJson.getObject(data, ['users', 0])); // { id: 1, name: 'Neta' }
     *
     * @example <caption>Exemple 2 : Chemin invalide</caption>
     * console.log(NJson.getObject(data, ['users', 5])); // {}
     */
    static getObject(data, path, fallback = {}) {
        const val = NJson.get(data, path, undefined);
        if (NJson.#isPlainObject(val)) {
            return val;
        }
        return fallback;
    }

    /**
     * Vérifie si une clé, un index ou un chemin existe dans une structure JSON.
     *
     * @static
     * @method has
     * @param {Object|Array} data - Source de données.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin à vérifier.
     * @returns {boolean} `true` si la cible existe, sinon `false`.
     *
     * @example <caption>Exemple 1 : Clé ou chemin existant</caption>
     * console.log(NJson.has({ 'cle.cle.cle': 42 }, 'cle.cle.cle'));      // true
     * console.log(NJson.has({ user: [{ id: 1 }] }, ['user', 0, 'id'])); // true
     *
     * @example <caption>Exemple 2 : Index hors limites</caption>
     * console.log(NJson.has(['a', 'b'], 5)); // false
     *
     * @example <caption>Exemple 3 : Valeur présente et indéfinie</caption>
     * console.log(NJson.has({ value: undefined }, 'value')); // true
     */
    static has(data, path) {
        if (data === null || data === undefined || typeof data !== 'object') {
            return false;
        }
        const keys = NJson.#normalizePath(path);
        if (keys.length === 0) {
            return false;
        }

        let current = data;
        for (let i = 0; i < keys.length; i++) {
            if (current === null || current === undefined || typeof current !== 'object') {
                return false;
            }

            const key = keys[i];
            let targetKey = key;
            if (Array.isArray(current)) {
                const index = Number(key);
                if (!Number.isInteger(index)) {
                    return false;
                }
                targetKey = index < 0 ? current.length + index : index;
                if (targetKey < 0 || targetKey >= current.length) {
                    return false;
                }
            }
            if (!Object.prototype.hasOwnProperty.call(current, targetKey)) {
                return false;
            }
            current = current[targetKey];
        }
        return true;
    }

    /**
     * Définit une valeur à une clé, un index ou un chemin dans un objet ou un tableau.
     *
     * @static
     * @method set
     * @param {Object|Array} data - Objet ou tableau cible.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @param {any} value - Valeur à assigner.
     * @returns {Object|Array} Structure `data` mise à jour.
     *
     * @example <caption>Exemple 1 : Modifier un tableau</caption>
     * const arr = ['a', 'b'];
     * NJson.set(arr, 1, 'B');
     * console.log(arr); // ['a', 'B']
     *
     * @example <caption>Exemple 2 : Clé littérale ou chemin imbriqué</caption>
     * const obj = {};
     * NJson.set(obj, 'cle.cle.cle', 1);
     * NJson.set(obj, ['user', 1, 'name'], 'Neta');
     *
     * @example <caption>Exemple 3 : Dernier élément d'un tableau</caption>
     * const users = [{ name: 'Ali' }];
     * NJson.set(users, [-1, 'name'], 'Neta');
     */
    static set(data, path, value) {
        if (data === null || data === undefined || typeof data !== 'object') {
            return data;
        }
        const keys = NJson.#normalizePath(path);
        if (keys.length === 0) {
            return data;
        }

        let current = data;
        for (let i = 0; i < keys.length - 1; i++) {
            const key = keys[i];
            const nextKey = keys[i + 1];
            let targetKey = key;
            if (Array.isArray(current)) {
                if (!/^-?\d+$/.test(key)) {
                    return data;
                }
                const index = Number(key);
                targetKey = index < 0 ? current.length + index : index;
                if (targetKey < 0) {
                    return data;
                }
            }

            const hasTarget = Object.prototype.hasOwnProperty.call(current, targetKey);
            let next = hasTarget ? current[targetKey] : undefined;
            if (next === null || next === undefined || typeof next !== 'object') {
                if (/^-\d+$/.test(String(nextKey))) {
                    return data;
                }
                next = /^\d+$/.test(String(nextKey)) ? [] : {};
                if (Array.isArray(current)) {
                    current[targetKey] = next;
                } else {
                    NJson.#setOwnProperty(current, targetKey, next);
                }
            }
            current = next;
        }

        const lastKey = keys[keys.length - 1];
        if (Array.isArray(current)) {
            if (!/^-?\d+$/.test(lastKey)) {
                return data;
            }
            const index = Number(lastKey);
            const targetIndex = index < 0 ? current.length + index : index;
            if (targetIndex < 0) {
                return data;
            }
            current[targetIndex] = value;
        } else {
            NJson.#setOwnProperty(current, lastKey, value);
        }
        return data;
    }

    /**
     * Supprime une propriété ou un élément à une clé, un index ou un chemin.
     *
     * @static
     * @method remove
     * @param {Object|Array} data - Objet ou tableau cible.
     * @param {string|number|Array<string|number>} path - Clé, index ou chemin.
     * @returns {boolean} `true` si la suppression a réussi, sinon `false`.
     *
     * @example <caption>Exemple 1 : Supprimer un index dans un tableau</caption>
     * const list = ['a', 'b', 'c'];
     * console.log(NJson.remove(list, 1)); // true
     *
     * @example <caption>Exemple 2 : Supprimer une clé ou un élément imbriqué</caption>
     * const data = { 'cle.cle.cle': 'supprimer', user: ['Ali', 'Neta', 'Marc'] };
     * console.log(NJson.remove(data, 'cle.cle.cle')); // true
     * console.log(NJson.remove(data, ['user', 1]));   // true
     */
    static remove(data, path) {
        if (data === null || data === undefined || typeof data !== 'object') {
            return false;
        }
        const keys = NJson.#normalizePath(path);
        if (keys.length === 0) {
            return false;
        }

        let current = data;
        for (let i = 0; i < keys.length - 1; i++) {
            if (current === null || current === undefined || typeof current !== 'object') {
                return false;
            }
            const k = keys[i];
            let targetKey = k;
            if (Array.isArray(current)) {
                if (!/^-?\d+$/.test(k)) {
                    return false;
                }
                const index = Number(k);
                targetKey = index < 0 ? current.length + index : index;
                if (targetKey < 0 || targetKey >= current.length) {
                    return false;
                }
            }
            if (!Object.prototype.hasOwnProperty.call(current, targetKey)) {
                return false;
            }
            current = current[targetKey];
        }

        const lastKey = keys[keys.length - 1];
        if (!current || typeof current !== 'object') {
            return false;
        }
        if (Array.isArray(current)) {
            if (!/^-?\d+$/.test(String(lastKey))) {
                return false;
            }
            const index = Number(lastKey);
            const resolvedIdx = index < 0 ? current.length + index : index;
            if (resolvedIdx >= 0 && resolvedIdx < current.length) {
                current.splice(resolvedIdx, 1);
                return true;
            }
            return false;
        }

        if (Object.prototype.hasOwnProperty.call(current, lastKey)) {
            delete current[lastKey];
            return true;
        }
        return false;
    }

    // =========================================================================
    // Méthodes publiques — Filtrage de Clés & Transformation (Pick, Omit, Flatten)
    // =========================================================================

    /**
     * Extrait un nouvel objet ne contenant que les clés spécifiées.
     *
     * @static
     * @method pick
     * @param {Object} obj - Objet source.
     * @param {string[]} [keys=[]] - Clés à conserver.
     * @returns {Object} Nouvel objet filtré.
     *
     * @example <caption>Exemple 1 : Conserver id et name</caption>
     * const user = { id: 1, name: 'Neta', password: '123', role: 'admin' };
     * console.log(NJson.pick(user, ['id', 'name'])); // { id: 1, name: 'Neta' }
     *
     * @example <caption>Exemple 2 : Objet invalide</caption>
     * console.log(NJson.pick(null, ['id'])); // {}
     */
    static pick(obj, keys = []) {
        if (!NJson.#isPlainObject(obj) || !Array.isArray(keys)) {
            return {};
        }
        const out = {};
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (Object.prototype.hasOwnProperty.call(obj, k)) {
                NJson.#setOwnProperty(out, k, obj[k]);
            }
        }
        return out;
    }

    /**
     * Retourne une copie de l'objet sans les clés spécifiées.
     *
     * @static
     * @method omit
     * @param {Object} obj - Objet source.
     * @param {string[]} [keysToOmit=[]] - Clés à exclure.
     * @returns {Object} Nouvel objet sans les clés exclues.
     *
     * @example <caption>Exemple 1 : Exclure des champs sensibles</caption>
     * const user = { id: 1, name: 'Neta', password: 'secret', salt: 'xyz' };
     * console.log(NJson.omit(user, ['password', 'salt'])); // { id: 1, name: 'Neta' }
     *
     * @example <caption>Exemple 2 : Aucune clé exclue</caption>
     * console.log(NJson.omit({ a: 1 }, [])); // { a: 1 }
     */
    static omit(obj, keysToOmit = []) {
        if (!NJson.#isPlainObject(obj)) {
            return {};
        }
        const excluded = new Set(Array.isArray(keysToOmit) ? keysToOmit : [keysToOmit]);
        const out = {};
        const keys = Object.keys(obj);
        for (let i = 0; i < keys.length; i++) {
            const k = keys[i];
            if (!excluded.has(k)) {
                NJson.#setOwnProperty(out, k, obj[k]);
            }
        }
        return out;
    }

    /**
     * Aplatit un objet imbriqué en un objet à un seul niveau.
     *
     * @static
     * @method flatten
     * @param {Object} obj - Objet à aplatir.
     * @param {string} [separator='.'] - Séparateur de clés.
     * @param {string} [prefix=''] - Préfixe initial.
     * @returns {Object<string, any>} Objet aplati.
     *
     * @example <caption>Exemple 1 : Aplatir une configuration</caption>
     * console.log(NJson.flatten({ db: { host: 'localhost', port: 3306 } }));
     *
     * @example <caption>Exemple 2 : Séparateur personnalisé</caption>
     * console.log(NJson.flatten({ app: { env: 'prod' } }, '_'));
     */
    static flatten(obj, separator = '.', prefix = '') {
        if (!NJson.#isPlainObject(obj)) {
            return {};
        }
        const result = {};
        const keys = Object.keys(obj);

        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            const val = obj[key];
            const newKey = prefix ? `${prefix}${separator}${key}` : key;

            if (NJson.#isPlainObject(val) && Object.keys(val).length > 0) {
                const flattened = NJson.flatten(val, separator, newKey);
                const flattenedKeys = Object.keys(flattened);
                for (let j = 0; j < flattenedKeys.length; j++) {
                    const flattenedKey = flattenedKeys[j];
                    NJson.#setOwnProperty(result, flattenedKey, flattened[flattenedKey]);
                }
            } else {
                NJson.#setOwnProperty(result, newKey, val);
            }
        }
        return result;
    }

    /**
     * Reconstruit un objet imbriqué à partir d'un objet aplati.
     *
     * @static
     * @method unflatten
     * @param {Object<string, any>} flatObj - Objet aplati.
     * @param {string} [separator='.'] - Séparateur utilisé dans les clés.
     * @returns {Object} Objet imbriqué reconstruit.
     *
     * @example <caption>Exemple 1 : Reconstruire une configuration</caption>
     * console.log(NJson.unflatten({ 'db.host': 'localhost', 'db.port': 3306 }));
     *
     * @example <caption>Exemple 2 : Séparateur personnalisé</caption>
     * console.log(NJson.unflatten({ app_env: 'prod' }, '_'));
     */
    static unflatten(flatObj, separator = '.') {
        if (!NJson.#isPlainObject(flatObj)) {
            return {};
        }
        const result = {};
        const keys = Object.keys(flatObj);
        for (let i = 0; i < keys.length; i++) {
            const flatKey = keys[i];
            const pathParts = flatKey.split(separator);
            NJson.set(result, pathParts, flatObj[flatKey]);
        }
        return result;
    }

    /**
     * Parcourt les entrées d'un tableau ou d'un objet JSON.
     *
     * @static
     * @method forEach
     * @param {Array|Object} data - Structure à parcourir.
     * @param {Function} callback - Fonction appelée pour chaque entrée `(value, keyOrIndex, source) => boolean|void`.
     * @returns {boolean} `true` si le parcours a été exécuté, sinon `false`.
     *
     * @example <caption>Exemple 1 : Parcourir un tableau</caption>
     * NJson.forEach(['a', 'b', 'c'], (val, index) => {
     *     console.log(index, val);
     * });
     *
     * @example <caption>Exemple 2 : Arrêt anticipé sur un objet</caption>
     * NJson.forEach({ host: 'localhost', port: 3306, ssl: true }, (val, key) => {
     *     console.log(key, val);
     *     if (key === 'port') return false;
     * });
     */
    static forEach(data, callback) {
        if (typeof callback !== 'function' || data === null || typeof data !== 'object') {
            return false;
        }

        if (Array.isArray(data)) {
            for (let i = 0; i < data.length; i++) {
                if (callback(data[i], i, data) === false) {
                    break;
                }
            }
            return true;
        }

        const keys = Object.keys(data);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            if (callback(data[key], key, data) === false) {
                break;
            }
        }
        return true;
    }

    /**
     * Parcourt de façon asynchrone les entrées d'un tableau ou d'un objet JSON.
     *
     * @static
     * @async
     * @method forEachAsync
     * @param {Array|Object} data - Structure à parcourir.
     * @param {Function} callback - Fonction asynchrone appelée pour chaque entrée `(value, keyOrIndex, source) => Promise<boolean|void>|boolean|void`.
     * @returns {Promise<boolean>} `true` si le parcours a été exécuté, sinon `false`.
     *
     * @example <caption>Exemple 1 : Parcourir un tableau de façon asynchrone</caption>
     * await NJson.forEachAsync(['a', 'b'], async (val, index) => {
     *     console.log(index, val);
     * });
     *
     * @example <caption>Exemple 2 : Arrêt anticipé sur un objet</caption>
     * await NJson.forEachAsync({ host: 'localhost', port: 3306, ssl: true }, async (val, key) => {
     *     console.log(key, val);
     *     if (key === 'port') return false;
     * });
     */
    static async forEachAsync(data, callback) {
        if (typeof callback !== 'function' || data === null || typeof data !== 'object') {
            return false;
        }

        if (Array.isArray(data)) {
            for (let i = 0; i < data.length; i++) {
                if ((await callback(data[i], i, data)) === false) {
                    break;
                }
            }
            return true;
        }

        const keys = Object.keys(data);
        for (let i = 0; i < keys.length; i++) {
            const key = keys[i];
            if ((await callback(data[key], key, data)) === false) {
                break;
            }
        }
        return true;
    }


}

export default NJson;

