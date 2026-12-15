/**
 * @file NArray.js
 * @module @nlib/js-backend/utils/NArray
 * @description Classe utilitaire statique de validation, de consultation, de transformation et de tri de tableaux.
 */

/**
 * @class NArray
 * @classdesc Utilitaire statique de validation, de consultation, de transformation et de tri de tableaux. Les méthodes renvoient de nouveaux tableaux et ne modifient jamais leur entrée.
 *
 * @example <caption>Exemple 1 : Accès et comparaison</caption>
 * console.log(NArray.get(['a', 'b', 'c'], -1));      // 'c'
 * console.log(NArray.equals([1, 2], [2, 1], true));  // true
 *
 * @example <caption>Exemple 2 : Tri et fusion</caption>
 * console.log(NArray.sortBy([30, 10, 20], 'asc'));   // [10, 20, 30]
 * console.log(NArray.union([1, 2], [2, 3]));         // [1, 2, 3]
 *
 * @example <caption>Exemple 3 : Parcours avec interruption</caption>
 * NArray.forEach([1, 2, 3], (n) => {
 *     if (n === 2) return false;
 * });
 */
export class NArray {

    // =========================================================================
    // Méthodes privées internes
    // =========================================================================

    /**
     * Compare deux valeurs avec l'égalité `SameValueZero` (`NaN` est égal à `NaN`, `0` égal à `-0`).
     *
     * @static
     * @method #sameValueZero
     * @param {any} a - Première valeur.
     * @param {any} b - Seconde valeur.
     * @returns {boolean} `true` si les valeurs sont égales.
     *
     * @example <caption>Exemple 1 : Valeurs simples</caption>
     * // Interne : #sameValueZero(NaN, NaN) -> true
     *
     * @example <caption>Exemple 2 : Valeurs différentes</caption>
     * // Interne : #sameValueZero('1', 1) -> false
     */
    static #sameValueZero(a, b) {
        return a === b || (a !== a && b !== b);
    }

    /**
     * Vérifie si une valeur est un objet non nul (tableau compris).
     *
     * @static
     * @method #isObject
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si la valeur est un objet non nul.
     *
     * @example <caption>Exemple 1 : Objet</caption>
     * // Interne : #isObject({ a: 1 }) -> true
     *
     * @example <caption>Exemple 2 : Valeur primitive ou null</caption>
     * // Interne : #isObject(null) -> false
     */
    static #isObject(value) {
        return value !== null && typeof value === 'object';
    }

    /**
     * Convertit une valeur de compte en entier positif ou nul ; toute valeur non numérique vaut `0`.
     *
     * @static
     * @method #toCount
     * @param {any} value - Nombre d'éléments demandé.
     * @returns {number} Entier positif ou nul.
     *
     * @example <caption>Exemple 1 : Nombre décimal</caption>
     * // Interne : #toCount(2.9) -> 2
     *
     * @example <caption>Exemple 2 : Valeur invalide</caption>
     * // Interne : #toCount('2') -> 0
     */
    static #toCount(value) {
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            return 0;
        }
        return Math.max(0, Math.trunc(value));
    }

    /**
     * Compare deux valeurs structurellement : dates par leur instant, ensembles et tables par leur contenu, objets par leurs propriétés énumérables.
     *
     * @static
     * @method #deepEqual
     * @param {any} a - Première valeur.
     * @param {any} b - Seconde valeur.
     * @param {Map<Object, Set<Object>>} seen - Paires déjà en cours de comparaison (protection contre les cycles).
     * @returns {boolean} `true` si les valeurs sont structurellement égales.
     *
     * @example <caption>Exemple 1 : Objets imbriqués</caption>
     * // Interne : #deepEqual({ a: [1] }, { a: [1] }, new Map()) -> true
     *
     * @example <caption>Exemple 2 : Dates de même instant</caption>
     * // Interne : #deepEqual(new Date(1), new Date(1), new Map()) -> true
     */
    static #deepEqual(a, b, seen) {
        if (NArray.#sameValueZero(a, b)) {
            return true;
        }
        if (!NArray.#isObject(a) || !NArray.#isObject(b)) {
            return false;
        }
        if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) {
            return false;
        }
        if (!seen.has(a)) {
            seen.set(a, new Set());
        }
        if (seen.get(a).has(b)) {
            return true;
        }
        seen.get(a).add(b);

        if (a instanceof Date) {
            return NArray.#sameValueZero(a.getTime(), b.getTime());
        }
        if (a instanceof RegExp) {
            return a.source === b.source && a.flags === b.flags;
        }
        if (Array.isArray(a)) {
            if (a.length !== b.length) {
                return false;
            }
            for (let i = 0; i < a.length; i++) {
                if (!NArray.#deepEqual(a[i], b[i], seen)) {
                    return false;
                }
            }
            return true;
        }
        if (a instanceof Set) {
            if (a.size !== b.size) {
                return false;
            }
            for (const item of a) {
                if (!b.has(item) && !NArray.#someDeepEqual(item, b)) {
                    return false;
                }
            }
            return true;
        }
        if (a instanceof Map) {
            if (a.size !== b.size) {
                return false;
            }
            for (const [key, value] of a) {
                if (!b.has(key) || !NArray.#deepEqual(value, b.get(key), seen)) {
                    return false;
                }
            }
            return true;
        }

        const keysA = Object.keys(a);
        if (keysA.length !== Object.keys(b).length) {
            return false;
        }
        for (const key of keysA) {
            if (!Object.prototype.hasOwnProperty.call(b, key) || !NArray.#deepEqual(a[key], b[key], seen)) {
                return false;
            }
        }
        return true;
    }

    /**
     * Vérifie si une valeur est structurellement égale à un membre d'un ensemble.
     *
     * @static
     * @method #someDeepEqual
     * @param {any} value - Valeur recherchée.
     * @param {Set<any>} set - Ensemble parcouru.
     * @returns {boolean} `true` si un membre est structurellement égal.
     *
     * @example <caption>Exemple 1 : Membre objet correspondant</caption>
     * // Interne : #someDeepEqual({ id: 1 }, new Set([{ id: 1 }])) -> true
     *
     * @example <caption>Exemple 2 : Aucun membre correspondant</caption>
     * // Interne : #someDeepEqual({ id: 2 }, new Set([{ id: 1 }])) -> false
     */
    static #someDeepEqual(value, set) {
        for (const candidate of set) {
            if (NArray.#deepEqual(value, candidate, new Map())) {
                return true;
            }
        }
        return false;
    }

    /**
     * Extrait la clé de tri d'une valeur : `null` pour une valeur absente ou non comparable, sinon son rang de type et sa valeur comparable.
     *
     * @static
     * @method #sortKey
     * @param {any} value - Valeur à classer.
     * @returns {{rank: number, value: any}|null} Clé de tri ou `null`.
     *
     * @example <caption>Exemple 1 : Nombre</caption>
     * // Interne : #sortKey(5) -> { rank: 0, value: 5 }
     *
     * @example <caption>Exemple 2 : Valeur absente</caption>
     * // Interne : #sortKey(undefined) -> null
     */
    static #sortKey(value) {
        if (value === null || value === undefined) {
            return null;
        }
        if (value instanceof Date) {
            const time = value.getTime();
            return Number.isNaN(time) ? null : { rank: 0, value: time };
        }
        if (typeof value === 'number') {
            return Number.isNaN(value) ? null : { rank: 0, value };
        }
        if (typeof value === 'bigint') {
            return { rank: 0, value };
        }
        if (typeof value === 'string') {
            return { rank: 1, value };
        }
        if (typeof value === 'boolean') {
            return { rank: 2, value: value ? 1 : 0 };
        }
        return { rank: 3, value: 0 };
    }

    /**
     * Compare deux clés de tri déjà de même rang.
     *
     * @static
     * @method #compareKeys
     * @param {{rank: number, value: any}} x - Première clé.
     * @param {{rank: number, value: any}} y - Seconde clé.
     * @returns {number} Négatif, nul ou positif selon l'ordre croissant.
     *
     * @example <caption>Exemple 1 : Chaînes</caption>
     * // Interne : #compareKeys({ rank: 1, value: 'a' }, { rank: 1, value: 'b' }) -> négatif
     *
     * @example <caption>Exemple 2 : Nombres</caption>
     * // Interne : #compareKeys({ rank: 0, value: 2 }, { rank: 0, value: 1 }) -> positif
     */
    static #compareKeys(x, y) {
        if (x.rank === 1) {
            return x.value.localeCompare(y.value, undefined, { numeric: true, sensitivity: 'base' });
        }
        if (x.rank === 2) {
            return x.value - y.value;
        }
        if (x.rank === 3) {
            return 0;
        }
        if (x.value < y.value) {
            return -1;
        }
        return x.value > y.value ? 1 : 0;
    }

    // =========================================================================
    // Méthodes publiques — Validation & Vérifications
    // =========================================================================

    /**
     * Vérifie si une valeur est un tableau.
     *
     * @static
     * @method isArray
     * @param {any} value - Valeur à tester.
     * @returns {boolean} `true` si `value` est un tableau, sinon `false`.
     *
     * @example <caption>Exemple 1 : Tableau valide</caption>
     * console.log(NArray.isArray([1, 2, 3])); // true
     *
     * @example <caption>Exemple 2 : Objet ou chaîne</caption>
     * console.log(NArray.isArray({ a: 1 })); // false
     * console.log(NArray.isArray('texte'));  // false
     */
    static isArray(value) {
        return Array.isArray(value);
    }

    /**
     * Vérifie si un tableau est vide ou invalide.
     *
     * @static
     * @method isEmpty
     * @param {any} list - Tableau à vérifier.
     * @returns {boolean} `true` si le tableau est vide ou invalide, sinon `false`.
     *
     * @example <caption>Exemple 1 : Tableau vide ou null</caption>
     * console.log(NArray.isEmpty([]));   // true
     * console.log(NArray.isEmpty(null)); // true
     *
     * @example <caption>Exemple 2 : Tableau non vide</caption>
     * console.log(NArray.isEmpty([1])); // false
     */
    static isEmpty(list) {
        return !Array.isArray(list) || list.length === 0;
    }

    /**
     * Retourne le nombre d'éléments d'un tableau, avec prédicat optionnel. Une entrée invalide donne `0`.
     *
     * @static
     * @method size
     * @param {any} list - Tableau à mesurer.
     * @param {Function} [predicate] - Fonction de sélection `(item, index) => boolean`.
     * @returns {number} Nombre d'éléments correspondants.
     *
     * @example <caption>Exemple 1 : Taille d'un tableau</caption>
     * console.log(NArray.size(['a', 'b', 'c'])); // 3
     * console.log(NArray.size(null));            // 0
     *
     * @example <caption>Exemple 2 : Compter avec une condition</caption>
     * console.log(NArray.size([10, 25, 30, 5], (n) => n >= 20)); // 2
     */
    static size(list, predicate) {
        if (!Array.isArray(list)) {
            return 0;
        }
        if (typeof predicate === 'function') {
            let total = 0;
            for (let i = 0; i < list.length; i++) {
                if (predicate(list[i], i)) {
                    total++;
                }
            }
            return total;
        }
        return list.length;
    }

    /**
     * Alias de `size()` retournant le nombre d'éléments d'un tableau.
     *
     * @static
     * @method count
     * @param {any} list - Tableau à compter.
     * @param {Function} [predicate] - Fonction de sélection `(item, index) => boolean`.
     * @returns {number} Nombre d'éléments.
     *
     * @example <caption>Exemple 1 : Compter tous les éléments</caption>
     * console.log(NArray.count([1, 2, 3, 4])); // 4
     *
     * @example <caption>Exemple 2 : Compter les utilisateurs actifs</caption>
     * const users = [{ active: true }, { active: false }, { active: true }];
     * console.log(NArray.count(users, (u) => u.active)); // 2
     */
    static count(list, predicate) {
        return NArray.size(list, predicate);
    }

    /**
     * Compare deux tableaux structurellement : `NaN` est égal à `NaN`, les dates par leur instant, les ensembles et tables par leur contenu, les objets par leurs propriétés énumérables. Les fonctions, symboles et objets sans structure commune sont comparés par identité.
     *
     * @static
     * @method equals
     * @param {Array} listA - Premier tableau.
     * @param {Array} listB - Second tableau.
     * @param {boolean} [ignoreOrder=false] - Ignore l'ordre des éléments si `true` (chaque élément doit trouver un correspondant distinct).
     * @returns {boolean} `true` si les deux tableaux sont égaux, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison dans l'ordre</caption>
     * console.log(NArray.equals([1, 2, 3], [1, 2, 3])); // true
     * console.log(NArray.equals([1, 2, 3], [3, 2, 1])); // false
     *
     * @example <caption>Exemple 2 : Comparaison sans tenir compte de l'ordre</caption>
     * console.log(NArray.equals([1, 2, 3], [3, 2, 1], true)); // true
     * console.log(NArray.equals([new Date(1)], [new Date(1)])); // true
     */
    static equals(listA, listB, ignoreOrder = false) {
        if (!Array.isArray(listA) || !Array.isArray(listB) || listA.length !== listB.length) {
            return false;
        }
        if (!ignoreOrder) {
            for (let i = 0; i < listA.length; i++) {
                if (!NArray.#deepEqual(listA[i], listB[i], new Map())) {
                    return false;
                }
            }
            return true;
        }
        const used = new Array(listB.length).fill(false);
        for (const item of listA) {
            let found = false;
            for (let j = 0; j < listB.length && !found; j++) {
                if (!used[j] && NArray.#deepEqual(item, listB[j], new Map())) {
                    used[j] = true;
                    found = true;
                }
            }
            if (!found) {
                return false;
            }
        }
        return true;
    }

    /**
     * Vérifie si un tableau contient une valeur, ou un objet dont la clé vaut cette valeur. `NaN` est reconnu.
     *
     * @static
     * @method contains
     * @param {Array} list - Tableau dans lequel chercher.
     * @param {any} target - Valeur recherchée.
     * @param {string} [key] - Clé d'objet optionnelle.
     * @returns {boolean} `true` si l'élément est présent, sinon `false`.
     *
     * @example <caption>Exemple 1 : Rechercher une valeur</caption>
     * console.log(NArray.contains(['js', 'php', 'node'], 'php')); // true
     *
     * @example <caption>Exemple 2 : Rechercher par clé dans des objets</caption>
     * const users = [{ id: 1, name: 'Neta' }, { id: 2, name: 'Ali' }];
     * console.log(NArray.contains(users, 'Neta', 'name')); // true
     */
    static contains(list, target, key) {
        if (!Array.isArray(list)) {
            return false;
        }
        if (typeof key === 'string' && key.length > 0) {
            return list.some((item) => NArray.#isObject(item) && NArray.#sameValueZero(item[key], target));
        }
        return list.some((item) => NArray.#sameValueZero(item, target));
    }

    // =========================================================================
    // Méthodes publiques — Accès par Index (Positif / Négatif) & Extrémités
    // =========================================================================

    /**
     * Retourne l'élément situé à l'index entier spécifié, ou `fallback` s'il est hors limites ou si l'index n'est pas un entier.
     *
     * @static
     * @method get
     * @param {Array} list - Tableau source.
     * @param {number} index - Index entier positif ou négatif (`-1` désigne le dernier élément).
     * @param {any} [fallback=undefined] - Valeur par défaut si l'élément est absent.
     * @returns {any} Élément trouvé ou `fallback`.
     *
     * @example <caption>Exemple 1 : Index positif et négatif</caption>
     * console.log(NArray.get(['a', 'b', 'c'], 0));  // 'a'
     * console.log(NArray.get(['a', 'b', 'c'], -1)); // 'c'
     *
     * @example <caption>Exemple 2 : Index hors limites ou non entier</caption>
     * console.log(NArray.get(['a', 'b'], 10, 'aucun'));   // 'aucun'
     * console.log(NArray.get(['a', 'b'], '1', 'aucun'));  // 'aucun'
     */
    static get(list, index, fallback) {
        if (!Array.isArray(list) || !Number.isInteger(index)) {
            return fallback;
        }
        const resolved = index < 0 ? list.length + index : index;
        if (resolved < 0 || resolved >= list.length) {
            return fallback;
        }
        return list[resolved] === undefined ? fallback : list[resolved];
    }

    /**
     * Retourne le premier élément sans `count`, ou un tableau des `count` premiers éléments si `count` est fourni.
     *
     * @static
     * @method first
     * @param {Array} list - Tableau source.
     * @param {number} [count] - Nombre d'éléments à récupérer ; s'il est fourni, la méthode renvoie toujours un tableau.
     * @returns {any|Array} Premier élément, ou tableau des premiers éléments.
     *
     * @example <caption>Exemple 1 : Premier élément</caption>
     * console.log(NArray.first([10, 20, 30])); // 10
     *
     * @example <caption>Exemple 2 : Plusieurs éléments, toujours sous forme de tableau</caption>
     * console.log(NArray.first([10, 20, 30], 2)); // [10, 20]
     * console.log(NArray.first([10, 20, 30], 1)); // [10]
     */
    static first(list, count) {
        const items = Array.isArray(list) ? list : [];
        if (count === undefined) {
            return items.length > 0 ? items[0] : undefined;
        }
        return items.slice(0, NArray.#toCount(count));
    }

    /**
     * Retourne le dernier élément sans `count`, ou un tableau des `count` derniers éléments si `count` est fourni.
     *
     * @static
     * @method last
     * @param {Array} list - Tableau source.
     * @param {number} [count] - Nombre d'éléments à récupérer ; s'il est fourni, la méthode renvoie toujours un tableau.
     * @returns {any|Array} Dernier élément, ou tableau des derniers éléments.
     *
     * @example <caption>Exemple 1 : Dernier élément</caption>
     * console.log(NArray.last([10, 20, 30])); // 30
     *
     * @example <caption>Exemple 2 : Plusieurs éléments, toujours sous forme de tableau</caption>
     * console.log(NArray.last([10, 20, 30], 2)); // [20, 30]
     * console.log(NArray.last([10, 20, 30], 1)); // [30]
     */
    static last(list, count) {
        const items = Array.isArray(list) ? list : [];
        if (count === undefined) {
            return items.length > 0 ? items[items.length - 1] : undefined;
        }
        const n = NArray.#toCount(count);
        return n === 0 ? [] : items.slice(-n);
    }

    // =========================================================================
    // Méthodes publiques — Ajout, Insertion & Suppression
    // =========================================================================

    /**
     * Insère un ou plusieurs éléments à l'index entier spécifié dans une copie du tableau. Un index négatif se compte depuis la fin, comme `Array.prototype.splice`. Un index non entier ne provoque aucune insertion.
     *
     * @static
     * @method insertAt
     * @param {Array} list - Tableau original.
     * @param {number} index - Position d'insertion entière.
     * @param {...any} items - Éléments à insérer.
     * @returns {Array} Nouveau tableau avec les éléments insérés.
     *
     * @example <caption>Exemple 1 : Insérer au milieu d'un tableau</caption>
     * console.log(NArray.insertAt(['a', 'c'], 1, 'b')); // ['a', 'b', 'c']
     *
     * @example <caption>Exemple 2 : Insérer avant le dernier élément avec un index négatif</caption>
     * console.log(NArray.insertAt(['a', 'b', 'c'], -1, 'x')); // ['a', 'b', 'x', 'c']
     */
    static insertAt(list, index, ...items) {
        const source = Array.isArray(list) ? list : [];
        if (!Number.isInteger(index)) {
            return source.slice();
        }
        const position = index < 0
            ? Math.max(0, source.length + index)
            : Math.min(index, source.length);
        return source.slice(0, position).concat(items, source.slice(position));
    }

    /**
     * Supprime l'élément situé à l'index entier spécifié dans une copie du tableau. Un index hors limites ou non entier ne supprime rien.
     *
     * @static
     * @method removeAt
     * @param {Array} list - Tableau original.
     * @param {number} index - Index entier positif ou négatif à supprimer.
     * @returns {Array} Nouveau tableau sans l'élément.
     *
     * @example <caption>Exemple 1 : Supprimer à l'index 1</caption>
     * console.log(NArray.removeAt(['a', 'b', 'c'], 1)); // ['a', 'c']
     *
     * @example <caption>Exemple 2 : Supprimer le dernier élément</caption>
     * console.log(NArray.removeAt(['a', 'b', 'c'], -1)); // ['a', 'b']
     */
    static removeAt(list, index) {
        const source = Array.isArray(list) ? list : [];
        if (!Number.isInteger(index)) {
            return source.slice();
        }
        const resolved = index < 0 ? source.length + index : index;
        if (resolved < 0 || resolved >= source.length) {
            return source.slice();
        }
        return source.slice(0, resolved).concat(source.slice(resolved + 1));
    }

    /**
     * Supprime toutes les occurrences d'une valeur, ou les objets dont la clé vaut cette valeur. `NaN` est reconnu.
     *
     * @static
     * @method removeValue
     * @param {Array} list - Tableau original.
     * @param {any} valueToRemove - Valeur à supprimer.
     * @param {string} [key] - Clé d'objet optionnelle.
     * @returns {Array} Nouveau tableau filtré.
     *
     * @example <caption>Exemple 1 : Supprimer une valeur</caption>
     * console.log(NArray.removeValue([1, 2, 3, 2], 2)); // [1, 3]
     *
     * @example <caption>Exemple 2 : Supprimer un objet par clé</caption>
     * const items = [{ id: 1 }, { id: 2 }, { id: 3 }];
     * console.log(NArray.removeValue(items, 2, 'id')); // [{ id: 1 }, { id: 3 }]
     */
    static removeValue(list, valueToRemove, key) {
        if (!Array.isArray(list)) {
            return [];
        }
        if (typeof key === 'string' && key.length > 0) {
            return list.filter((item) => !(NArray.#isObject(item) && NArray.#sameValueZero(item[key], valueToRemove)));
        }
        return list.filter((item) => !NArray.#sameValueZero(item, valueToRemove));
    }

    // =========================================================================
    // Méthodes publiques — Tri
    // =========================================================================

    /**
     * Retourne une copie triée. Les valeurs sont rangées par type (nombres et dates, puis chaînes, puis booléens, puis autres valeurs laissées dans leur ordre). Les valeurs absentes, `null`, `undefined` et `NaN` restent toujours en fin de tableau. Les chaînes utilisent la comparaison `localeCompare` de l'environnement d'exécution.
     *
     * @static
     * @method sortBy
     * @param {Array} list - Tableau à trier.
     * @param {'asc'|'desc'} [order='asc'] - Ordre de tri.
     * @param {string} [key] - Clé d'objet optionnelle à utiliser comme valeur de tri.
     * @returns {Array} Nouveau tableau trié.
     *
     * @example <caption>Exemple 1 : Trier des nombres</caption>
     * console.log(NArray.sortBy([30, 10, 20]));         // [10, 20, 30]
     * console.log(NArray.sortBy([30, 10, 20], 'desc')); // [30, 20, 10]
     *
     * @example <caption>Exemple 2 : Trier des objets par clé</caption>
     * const users = [{ name: 'Sara' }, { name: 'Ali' }, { name: 'Neta' }];
     * console.log(NArray.sortBy(users, 'asc', 'name').map((u) => u.name)); // ['Ali', 'Neta', 'Sara']
     */
    static sortBy(list, order = 'asc', key) {
        if (!Array.isArray(list)) {
            return [];
        }
        const direction = String(order).toLowerCase() === 'desc' ? -1 : 1;
        const hasKey = typeof key === 'string' && key.length > 0;

        const entries = list.map((item, index) => {
            const value = hasKey ? (NArray.#isObject(item) ? item[key] : undefined) : item;
            return { index, sortKey: NArray.#sortKey(value) };
        });

        entries.sort((x, y) => {
            if (x.sortKey === null || y.sortKey === null) {
                if (x.sortKey === null && y.sortKey === null) {
                    return x.index - y.index;
                }
                return x.sortKey === null ? 1 : -1;
            }
            if (x.sortKey.rank !== y.sortKey.rank) {
                return (x.sortKey.rank - y.sortKey.rank) * direction;
            }
            const comparison = NArray.#compareKeys(x.sortKey, y.sortKey);
            return comparison === 0 ? x.index - y.index : comparison * direction;
        });

        return entries.map((entry) => list[entry.index]);
    }

    // =========================================================================
    // Méthodes publiques — Aléatoire, Fusion & Itération
    // =========================================================================

    /**
     * Retourne une copie mélangée aléatoirement d'un tableau.
     *
     * @static
     * @method shuffle
     * @param {Array} list - Tableau à mélanger.
     * @returns {Array} Nouveau tableau mélangé.
     *
     * @example <caption>Exemple 1 : Mélanger une liste</caption>
     * const shuffled = NArray.shuffle([1, 2, 3, 4, 5]);
     * console.log(shuffled.length); // 5
     *
     * @example <caption>Exemple 2 : Conserver l'original intact</caption>
     * const orig = [1, 2, 3];
     * NArray.shuffle(orig);
     * console.log(orig); // [1, 2, 3]
     */
    static shuffle(list) {
        if (!Array.isArray(list)) {
            return [];
        }
        const copy = list.slice();
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    /**
     * Fusionne plusieurs tableaux en supprimant les doublons (`NaN` compris). Les arguments qui ne sont pas des tableaux sont ignorés.
     *
     * @static
     * @method union
     * @param {...Array} lists - Tableaux à fusionner.
     * @returns {Array} Tableau résultant sans doublons.
     *
     * @example <caption>Exemple 1 : Union de tableaux numériques</caption>
     * console.log(NArray.union([1, 2], [2, 3], [3, 4])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Union avec un argument invalide</caption>
     * console.log(NArray.union(['user'], null, ['editor', 'user'])); // ['user', 'editor']
     */
    static union(...lists) {
        const seen = new Set();
        const merged = [];
        for (const list of lists) {
            if (!Array.isArray(list)) {
                continue;
            }
            for (const item of list) {
                if (!seen.has(item)) {
                    seen.add(item);
                    merged.push(item);
                }
            }
        }
        return merged;
    }

    /**
     * Exécute une fonction de rappel sur chaque élément d'un tableau.
     * L'itération est interrompue si la fonction retourne strictement `false`.
     *
     * @static
     * @method forEach
     * @param {Array} list - Tableau à parcourir.
     * @param {Function} callback - Fonction appelée avec `(item, index, list)`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Parcourir les éléments</caption>
     * const items = [];
     * NArray.forEach(['a', 'b', 'c'], (val, idx) => items.push(`${idx}:${val}`));
     * console.log(items); // ['0:a', '1:b', '2:c']
     *
     * @example <caption>Exemple 2 : Interrompre le parcours avec false</caption>
     * const visited = [];
     * NArray.forEach([1, 2, 3, 4], (n) => {
     *     visited.push(n);
     *     if (n === 2) return false;
     * });
     * console.log(visited); // [1, 2]
     */
    static forEach(list, callback) {
        if (!Array.isArray(list) || typeof callback !== 'function') {
            return;
        }
        for (let i = 0; i < list.length; i++) {
            if (callback(list[i], i, list) === false) {
                break;
            }
        }
    }

    /**
     * Exécute une fonction de rappel asynchrone sur chaque élément d'un tableau.
     *
     * @static
     * @async
     * @method forEachAsync
     * @param {Array} list - Tableau à parcourir.
     * @param {Function} callback - Fonction asynchrone appelée avec `(item, index, list)`.
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Parcourir les éléments de façon asynchrone</caption>
     * const items = [];
     * await NArray.forEachAsync(['a', 'b'], async (val, idx) => {
     *     items.push(`${idx}:${val}`);
     * });
     *
     * @example <caption>Exemple 2 : Interrompre le parcours avec false</caption>
     * const visited = [];
     * await NArray.forEachAsync([1, 2, 3], async (n) => {
     *     visited.push(n);
     *     if (n === 2) return false;
     * });
     */
    static async forEachAsync(list, callback) {
        if (!Array.isArray(list) || typeof callback !== 'function') {
            return;
        }
        for (let i = 0; i < list.length; i++) {
            if ((await callback(list[i], i, list)) === false) {
                break;
            }
        }
    }


}

export default NArray;
