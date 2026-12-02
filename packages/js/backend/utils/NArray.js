/**
 * @file NArray.js
 * @module @nlib/js-backend/utils/NArray
 * @description Classe utilitaire statique pour la validation, la manipulation, le tri et le requêtage de tableaux.
 */

import { NLog } from '../log/NLog.js';

/**
 * @class NArray
 * @classdesc Utilitaire statique de gestion, transformation et filtrage de tableaux.
 *
 * @example <caption>Exemple 1 : Accès, dédoublonnage et nettoyage</caption>
 * console.log(NArray.get(['a', 'b', 'c'], -1));          // 'c'
 * console.log(NArray.unique([1, 2, 2, 3, 1]));           // [1, 2, 3]
 * console.log(NArray.compact([0, 1, null, '', 'NLib'])); // [0, 1, 'NLib']
 *
 * @example <caption>Exemple 2 : Extraction et tri d'objets</caption>
 * const users = [
 *     { id: 1, name: 'Neta', role: 'admin' },
 *     { id: 2, name: 'Ali', role: 'user' },
 *     { id: 3, name: 'Sara', role: 'admin' }
 * ];
 * console.log(NArray.pluck(users, 'name'));  // ['Neta', 'Ali', 'Sara']
 * console.log(NArray.sortBy(users, 'name'));
 *
 * @example <caption>Exemple 3 : Découpage par lots et pagination</caption>
 * console.log(NArray.chunk([1, 2, 3, 4, 5], 2)); // [[1, 2], [3, 4], [5]]
 * console.log(NArray.paginate([10, 20, 30, 40, 50], 2, 2));
 */
export class NArray {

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
     * Retourne le nombre d'éléments d'un tableau, avec prédicat optionnel.
     *
     * @static
     * @method size
     * @param {any} list - Tableau à mesurer.
     * @param {Function} [predicate] - Fonction de filtrage `(item, index) => boolean`.
     * @returns {number} Nombre d'éléments correspondants.
     *
     * @example <caption>Exemple 1 : Taille d'un tableau</caption>
     * console.log(NArray.size(['a', 'b', 'c'])); // 3
     * console.log(NArray.size(null));            // 0
     *
     * @example <caption>Exemple 2 : Compter avec une condition</caption>
     * console.log(NArray.size([10, 25, 30, 5], (n) => n >= 20)); // 2
     */
    static size(list, predicate = undefined) {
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
     * @param {Function} [predicate] - Fonction de filtrage `(item, index) => boolean`.
     * @returns {number} Nombre d'éléments.
     *
     * @example <caption>Exemple 1 : Compter tous les éléments</caption>
     * console.log(NArray.count([1, 2, 3, 4])); // 4
     *
     * @example <caption>Exemple 2 : Compter les utilisateurs actifs</caption>
     * const users = [{ active: true }, { active: false }, { active: true }];
     * console.log(NArray.count(users, (u) => u.active)); // 2
     */
    static count(list, predicate = undefined) {
        return this.size(list, predicate);
    }

    /**
     * Convertit une valeur en tableau.
     *
     * @static
     * @method toArray
     * @param {any} value - Valeur à convertir.
     * @returns {Array} Tableau résultant.
     *
     * @example <caption>Exemple 1 : Envelopper une valeur ou copier un tableau</caption>
     * console.log(NArray.toArray('NLib')); // ['NLib']
     * console.log(NArray.toArray([1, 2])); // [1, 2]
     *
     * @example <caption>Exemple 2 : Convertir null ou un Set</caption>
     * console.log(NArray.toArray(null));                // []
     * console.log(NArray.toArray(new Set(['a', 'b']))); // ['a', 'b']
     */
    static toArray(value) {
        if (value === null || value === undefined) {
            return [];
        }
        if (Array.isArray(value)) {
            return [...value];
        }
        if (value instanceof Set || value instanceof Map) {
            return Array.from(value);
        }
        return [value];
    }

    /**
     * Compare deux tableaux élément par élément.
     *
     * @static
     * @method equals
     * @param {Array} listA - Premier tableau.
     * @param {Array} listB - Second tableau.
     * @param {boolean} [ignoreOrder=false] - Ignore l'ordre des éléments si `true`.
     * @returns {boolean} `true` si les deux tableaux sont égaux, sinon `false`.
     *
     * @example <caption>Exemple 1 : Comparaison dans l'ordre</caption>
     * console.log(NArray.equals([1, 2, 3], [1, 2, 3])); // true
     * console.log(NArray.equals([1, 2, 3], [3, 2, 1])); // false
     *
     * @example <caption>Exemple 2 : Comparaison sans tenir compte de l'ordre</caption>
     * console.log(NArray.equals([1, 2, 3], [3, 2, 1], true)); // true
     */
    static equals(listA, listB, ignoreOrder = false) {
        if (!Array.isArray(listA) || !Array.isArray(listB) || listA.length !== listB.length) {
            return false;
        }
        const serialize = (item) => (item !== null && typeof item === 'object' ? JSON.stringify(item) : String(item));
        if (ignoreOrder) {
            const sortedA = listA.map(serialize).sort();
            const sortedB = listB.map(serialize).sort();
            return sortedA.every((val, i) => val === sortedB[i]);
        }
        for (let i = 0; i < listA.length; i++) {
            if (listA[i] !== listB[i] && serialize(listA[i]) !== serialize(listB[i])) {
                return false;
            }
        }
        return true;
    }

    /**
     * Vérifie si un tableau contient une valeur ou un objet correspondant à une clé.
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
    static contains(list, target, key = undefined) {
        if (!Array.isArray(list)) {
            return false;
        }
        if (typeof key === 'string' && key.length > 0) {
            return list.some((item) => item !== null && typeof item === 'object' && item[key] === target);
        }
        return list.includes(target);
    }

    // =========================================================================
    // Méthodes publiques — Accès par Index (Positif / Négatif) & Extrémités
    // =========================================================================

    /**
     * Retourne l'élément situé à l'index spécifié, ou `fallback` s'il est hors limites.
     *
     * @static
     * @method get
     * @param {Array} list - Tableau source.
     * @param {number} index - Index positif ou négatif.
     * @param {any} [fallback=undefined] - Valeur par défaut si l'index est hors limites.
     * @returns {any} Élément trouvé ou `fallback`.
     *
     * @example <caption>Exemple 1 : Index positif et négatif</caption>
     * console.log(NArray.get(['a', 'b', 'c'], 0));  // 'a'
     * console.log(NArray.get(['a', 'b', 'c'], -1)); // 'c'
     *
     * @example <caption>Exemple 2 : Index hors limites avec valeur de repli</caption>
     * console.log(NArray.get(['a', 'b'], 10, 'aucun')); // 'aucun'
     */
    static get(list, index, fallback = undefined) {
        if (!Array.isArray(list) || list.length === 0) {
            return fallback;
        }
        const idx = Number(index);
        if (!Number.isInteger(idx)) {
            return fallback;
        }
        const resolved = idx < 0 ? list.length + idx : idx;
        if (resolved < 0 || resolved >= list.length) {
            return fallback;
        }
        return list[resolved] === undefined ? fallback : list[resolved];
    }

    /**
     * Retourne le premier élément ou les `count` premiers éléments d'un tableau.
     *
     * @static
     * @method first
     * @param {Array} list - Tableau source.
     * @param {number} [count=1] - Nombre d'éléments à récupérer.
     * @returns {any|Array} Premier élément ou tableau des premiers éléments.
     *
     * @example <caption>Exemple 1 : Premier élément</caption>
     * console.log(NArray.first([10, 20, 30])); // 10
     *
     * @example <caption>Exemple 2 : Plusieurs éléments</caption>
     * console.log(NArray.first([10, 20, 30], 2)); // [10, 20]
     */
    static first(list, count = 1) {
        if (!Array.isArray(list) || list.length === 0) {
            return count === 1 ? undefined : [];
        }
        if (count === 1) {
            return list[0];
        }
        return list.slice(0, Math.max(0, Math.trunc(count)));
    }

    /**
     * Retourne le dernier élément ou les `count` derniers éléments d'un tableau.
     *
     * @static
     * @method last
     * @param {Array} list - Tableau source.
     * @param {number} [count=1] - Nombre d'éléments à récupérer.
     * @returns {any|Array} Dernier élément ou tableau des derniers éléments.
     *
     * @example <caption>Exemple 1 : Dernier élément</caption>
     * console.log(NArray.last([10, 20, 30])); // 30
     *
     * @example <caption>Exemple 2 : Plusieurs éléments</caption>
     * console.log(NArray.last([10, 20, 30], 2)); // [20, 30]
     */
    static last(list, count = 1) {
        if (!Array.isArray(list) || list.length === 0) {
            return count === 1 ? undefined : [];
        }
        if (count === 1) {
            return list[list.length - 1];
        }
        const n = Math.max(0, Math.trunc(count));
        return n === 0 ? [] : list.slice(-n);
    }

    // =========================================================================
    // Méthodes publiques — Ajout, Insertion & Suppression
    // =========================================================================

    /**
     * Insère un ou plusieurs éléments à l'index spécifié dans une copie du tableau.
     *
     * @static
     * @method insertAt
     * @param {Array} list - Tableau original.
     * @param {number} index - Position d'insertion.
     * @param {...any} items - Éléments à insérer.
     * @returns {Array} Nouveau tableau avec les éléments insérés.
     *
     * @example <caption>Exemple 1 : Insérer au milieu d'un tableau</caption>
     * console.log(NArray.insertAt(['a', 'c'], 1, 'b')); // ['a', 'b', 'c']
     *
     * @example <caption>Exemple 2 : Insérer plusieurs éléments</caption>
     * console.log(NArray.insertAt([1, 4], 1, 2, 3)); // [1, 2, 3, 4]
     */
    static insertAt(list, index, ...items) {
        if (!Array.isArray(list)) {
            return [...items];
        }
        const copy = [...list];
        const idx = Math.max(0, Math.min(copy.length, Math.trunc(Number(index) || 0)));
        copy.splice(idx, 0, ...items);
        return copy;
    }

    /**
     * Supprime l'élément situé à l'index spécifié dans une copie du tableau.
     *
     * @static
     * @method removeAt
     * @param {Array} list - Tableau original.
     * @param {number} index - Index positif ou négatif à supprimer.
     * @returns {Array} Nouveau tableau sans l'élément.
     *
     * @example <caption>Exemple 1 : Supprimer à l'index 1</caption>
     * console.log(NArray.removeAt(['a', 'b', 'c'], 1)); // ['a', 'c']
     *
     * @example <caption>Exemple 2 : Supprimer le dernier élément</caption>
     * console.log(NArray.removeAt(['a', 'b', 'c'], -1)); // ['a', 'b']
     */
    static removeAt(list, index) {
        if (!Array.isArray(list) || list.length === 0) {
            return [];
        }
        const copy = [...list];
        const idx = Number(index);
        if (!Number.isInteger(idx)) {
            return copy;
        }
        const resolved = idx < 0 ? copy.length + idx : idx;
        if (resolved >= 0 && resolved < copy.length) {
            copy.splice(resolved, 1);
        }
        return copy;
    }

    /**
     * Supprime toutes les occurrences d'une valeur ou d'un objet correspondant à une clé.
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
    static removeValue(list, valueToRemove, key = undefined) {
        if (!Array.isArray(list)) {
            return [];
        }
        if (typeof key === 'string' && key.length > 0) {
            return list.filter((item) => !(item !== null && typeof item === 'object' && item[key] === valueToRemove));
        }
        return list.filter((item) => item !== valueToRemove);
    }

    // =========================================================================
    // Méthodes publiques — Nettoyage, Dédoublonnage & Aplatissement
    // =========================================================================

    /**
     * Supprime les valeurs vides d'un tableau (`null`, `undefined`, `NaN`, `''`).
     *
     * @static
     * @method compact
     * @param {Array} list - Tableau à nettoyer.
     * @param {boolean} [removeFalsy=false] - Retire également `0` et `false` si `true`.
     * @returns {Array} Tableau nettoyé.
     *
     * @example <caption>Exemple 1 : Nettoyage standard</caption>
     * console.log(NArray.compact([0, false, null, undefined, '', 'NLib']));
     * // [0, false, 'NLib']
     *
     * @example <caption>Exemple 2 : Retirer toutes les valeurs falsy</caption>
     * console.log(NArray.compact([0, false, null, 'NLib'], true));
     * // ['NLib']
     */
    static compact(list, removeFalsy = false) {
        if (!Array.isArray(list)) {
            return [];
        }
        if (removeFalsy) {
            return list.filter(Boolean);
        }
        return list.filter((item) => item !== null && item !== undefined && item !== '' && !Number.isNaN(item));
    }

    /**
     * Élimine les doublons d'un tableau, éventuellement selon une clé ou une fonction.
     *
     * @static
     * @method unique
     * @param {Array} list - Tableau à dédoublonner.
     * @param {string|Function} [key] - Propriété ou fonction de sélection de clé unique.
     * @returns {Array} Nouveau tableau sans doublons.
     *
     * @example <caption>Exemple 1 : Valeurs primitives</caption>
     * console.log(NArray.unique([1, 2, 2, 3, 1, 4])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Objets par clé</caption>
     * const users = [{ id: 1, name: 'A' }, { id: 1, name: 'A bis' }, { id: 2, name: 'B' }];
     * console.log(NArray.unique(users, 'id')); // [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]
     */
    static unique(list, key = undefined) {
        if (!Array.isArray(list)) {
            return [];
        }
        if (!key) {
            return Array.from(new Set(list));
        }
        const seen = new Set();
        const result = [];
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            const identifier = typeof key === 'function'
                ? key(item)
                : (item !== null && typeof item === 'object' ? item[key] : item);
            if (!seen.has(identifier)) {
                seen.add(identifier);
                result.push(item);
            }
        }
        return result;
    }

    /**
     * Aplatit un tableau imbriqué jusqu'à la profondeur spécifiée.
     *
     * @static
     * @method flatten
     * @param {Array} list - Tableau à aplatir.
     * @param {number} [depth=Infinity] - Profondeur d'aplatissement.
     * @returns {Array} Tableau aplati.
     *
     * @example <caption>Exemple 1 : Aplatissement complet</caption>
     * console.log(NArray.flatten([1, [2, [3, [4]]]])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Aplatissement sur un niveau</caption>
     * console.log(NArray.flatten([1, [2, [3]]], 1)); // [1, 2, [3]]
     */
    static flatten(list, depth = Infinity) {
        if (!Array.isArray(list)) {
            return [];
        }
        return list.flat(depth);
    }

    // =========================================================================
    // Méthodes publiques — Extraction, Regroupement, Indexation & Tri d'Objets
    // =========================================================================

    /**
     * Extrait les valeurs d'une propriété donnée sur chaque objet d'un tableau.
     *
     * @static
     * @method pluck
     * @param {Array<Object>} list - Tableau d'objets.
     * @param {string} key - Nom de la propriété à extraire.
     * @returns {Array} Tableau des valeurs extraites.
     *
     * @example <caption>Exemple 1 : Extraire des identifiants</caption>
     * const rows = [{ id: 10, code: 'A' }, { id: 20, code: 'B' }];
     * console.log(NArray.pluck(rows, 'id')); // [10, 20]
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * console.log(NArray.pluck([], 'id')); // []
     */
    static pluck(list, key) {
        if (!Array.isArray(list) || typeof key !== 'string' || key.length === 0) {
            return [];
        }
        const out = [];
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item !== null && typeof item === 'object' && key in item) {
                out.push(item[key]);
            }
        }
        return out;
    }

    /**
     * Regroupe les éléments d'un tableau selon une clé ou une fonction.
     *
     * @static
     * @method groupBy
     * @param {Array} list - Tableau à regrouper.
     * @param {string|Function} keyOrFn - Nom de propriété ou fonction de regroupement.
     * @returns {Object<string, Array>} Dictionnaire des groupes.
     *
     * @example <caption>Exemple 1 : Regrouper par rôle</caption>
     * const users = [{ name: 'Neta', role: 'admin' }, { name: 'Ali', role: 'user' }, { name: 'Sara', role: 'admin' }];
     * console.log(NArray.groupBy(users, 'role'));
     *
     * @example <caption>Exemple 2 : Regrouper avec une fonction</caption>
     * console.log(NArray.groupBy([1, 2, 3, 4], (n) => (n % 2 === 0 ? 'even' : 'odd')));
     */
    static groupBy(list, keyOrFn) {
        if (!Array.isArray(list)) {
            return {};
        }
        const groups = {};
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            const groupKey = typeof keyOrFn === 'function'
                ? String(keyOrFn(item, i))
                : String(item !== null && typeof item === 'object' ? (item[keyOrFn] ?? 'undefined') : item);
            if (!Object.prototype.hasOwnProperty.call(groups, groupKey)) {
                groups[groupKey] = [];
            }
            groups[groupKey].push(item);
        }
        return groups;
    }

    /**
     * Indexe un tableau d'objets dans un dictionnaire selon une clé.
     *
     * @static
     * @method keyBy
     * @param {Array<Object>} list - Tableau d'objets.
     * @param {string} key - Propriété servant de clé.
     * @returns {Object<string, Object>} Dictionnaire indexé par `key`.
     *
     * @example <caption>Exemple 1 : Indexer par ID</caption>
     * const users = [{ id: 10, name: 'Neta' }, { id: 20, name: 'Ali' }];
     * console.log(NArray.keyBy(users, 'id'));
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * console.log(NArray.keyBy([], 'id')); // {}
     */
    static keyBy(list, key) {
        if (!Array.isArray(list) || typeof key !== 'string' || key.length === 0) {
            return {};
        }
        const map = {};
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            if (item !== null && typeof item === 'object' && key in item) {
                map[String(item[key])] = item;
            }
        }
        return map;
    }

    /**
     * Retourne une copie triée d'un tableau selon une clé ou une fonction.
     *
     * @static
     * @method sortBy
     * @param {Array} list - Tableau à trier.
     * @param {string|Function|null} [keyOrFn=null] - Clé ou fonction de tri.
     * @param {'asc'|'desc'} [order='asc'] - Ordre de tri (`'asc'` ou `'desc'`).
     * @returns {Array} Nouveau tableau trié.
     *
     * @example <caption>Exemple 1 : Trier des nombres</caption>
     * console.log(NArray.sortBy([30, 10, 20]));             // [10, 20, 30]
     * console.log(NArray.sortBy([30, 10, 20], null, 'desc')); // [30, 20, 10]
     *
     * @example <caption>Exemple 2 : Trier des objets par propriété</caption>
     * const items = [{ price: 50 }, { price: 10 }, { price: 30 }];
     * console.log(NArray.sortBy(items, 'price', 'asc'));
     */
    static sortBy(list, keyOrFn = null, order = 'asc') {
        if (!Array.isArray(list)) {
            return [];
        }
        const direction = String(order).toLowerCase() === 'desc' ? -1 : 1;
        const copy = [...list];

        return copy.sort((a, b) => {
            const valA = typeof keyOrFn === 'function'
                ? keyOrFn(a)
                : (typeof keyOrFn === 'string' && a !== null && typeof a === 'object' ? a[keyOrFn] : a);
            const valB = typeof keyOrFn === 'function'
                ? keyOrFn(b)
                : (typeof keyOrFn === 'string' && b !== null && typeof b === 'object' ? b[keyOrFn] : b);

            if (valA === valB) return 0;
            if (valA === null || valA === undefined) return 1;
            if (valB === null || valB === undefined) return -1;

            if (typeof valA === 'string' && typeof valB === 'string') {
                return valA.localeCompare(valB, undefined, { numeric: true, sensitivity: 'base' }) * direction;
            }
            return (valA < valB ? -1 : 1) * direction;
        });
    }

    // =========================================================================
    // Méthodes publiques — Découpage (Chunk), Pagination & Aléatoire
    // =========================================================================

    /**
     * Découpe un tableau en lots de taille `size`.
     *
     * @static
     * @method chunk
     * @param {Array} list - Tableau à découper.
     * @param {number} [size=2] - Taille maximale de chaque lot.
     * @returns {Array<Array>} Tableau de lots.
     *
     * @example <caption>Exemple 1 : Lots de 2 éléments</caption>
     * console.log(NArray.chunk([1, 2, 3, 4, 5], 2)); // [[1, 2], [3, 4], [5]]
     *
     * @example <caption>Exemple 2 : Lots de 3 éléments</caption>
     * console.log(NArray.chunk(['a', 'b', 'c', 'd'], 3)); // [['a', 'b', 'c'], ['d']]
     */
    static chunk(list, size = 2) {
        if (!Array.isArray(list) || list.length === 0) {
            return [];
        }
        const chunkSize = Math.max(1, Math.trunc(Number(size) || 1));
        const chunks = [];
        for (let i = 0; i < list.length; i += chunkSize) {
            chunks.push(list.slice(i, i + chunkSize));
        }
        return chunks;
    }

    /**
     * Pagine un tableau et retourne les données de la page avec les métadonnées associées.
     *
     * @static
     * @method paginate
     * @param {Array} list - Tableau complet des données.
     * @param {number} [page=1] - Numéro de page (à partir de `1`).
     * @param {number} [perPage=10] - Nombre d'éléments par page.
     * @returns {{
     *   data: Array,
     *   page: number,
     *   perPage: number,
     *   total: number,
     *   totalPages: number,
     *   hasNext: boolean,
     *   hasPrev: boolean
     * }} Résultat paginé.
     *
     * @example <caption>Exemple 1 : Paginer une liste</caption>
     * console.log(NArray.paginate([1, 2, 3, 4, 5], 2, 2));
     *
     * @example <caption>Exemple 2 : Tableau vide</caption>
     * console.log(NArray.paginate([], 1, 10).totalPages); // 0
     */
    static paginate(list, page = 1, perPage = 10) {
        const items = Array.isArray(list) ? list : [];
        const limit = Math.max(1, Math.trunc(Number(perPage) || 10));
        const total = items.length;
        const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
        const currentPage = Math.max(1, Math.trunc(Number(page) || 1));
        const offset = (currentPage - 1) * limit;
        const data = items.slice(offset, offset + limit);

        return {
            data,
            page: currentPage,
            perPage: limit,
            total,
            totalPages,
            hasNext: currentPage < totalPages,
            hasPrev: currentPage > 1 && total > 0
        };
    }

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
        const copy = [...list];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    /**
     * Tire aléatoirement un ou plusieurs éléments d'un tableau.
     *
     * @static
     * @method sample
     * @param {Array} list - Tableau source.
     * @param {number} [count=1] - Nombre d'éléments à tirer.
     * @returns {any|Array} Élément tiré ou tableau d'éléments tirés.
     *
     * @example <caption>Exemple 1 : Tirer un élément</caption>
     * console.log(['pile', 'face'].includes(NArray.sample(['pile', 'face']))); // true
     *
     * @example <caption>Exemple 2 : Tirer plusieurs éléments</caption>
     * console.log(NArray.sample([10, 20, 30, 40], 2).length); // 2
     */
    static sample(list, count = 1) {
        if (!Array.isArray(list) || list.length === 0) {
            return count === 1 ? undefined : [];
        }
        if (count === 1) {
            return list[Math.floor(Math.random() * list.length)];
        }
        return this.shuffle(list).slice(0, Math.max(0, Math.trunc(count)));
    }

    // =========================================================================
    // Méthodes publiques — Opérations Ensemblistes & Génération de Séquences
    // =========================================================================

    /**
     * Retourne les éléments communs à `listA` et `listB`.
     *
     * @static
     * @method intersection
     * @param {Array} listA - Premier tableau.
     * @param {Array} listB - Second tableau.
     * @returns {Array} Éléments communs sans doublons.
     *
     * @example <caption>Exemple 1 : Intersection de deux tableaux</caption>
     * console.log(NArray.intersection([1, 2, 3, 4], [3, 4, 5, 6])); // [3, 4]
     *
     * @example <caption>Exemple 2 : Aucun élément commun</caption>
     * console.log(NArray.intersection([1, 2], [3, 4])); // []
     */
    static intersection(listA, listB) {
        if (!Array.isArray(listA) || !Array.isArray(listB)) {
            return [];
        }
        const setB = new Set(listB);
        return this.unique(listA.filter((item) => setB.has(item)));
    }

    /**
     * Retourne les éléments présents dans `listA` et absents de `listB`.
     *
     * @static
     * @method difference
     * @param {Array} listA - Tableau de base.
     * @param {Array} listB - Éléments à exclure.
     * @returns {Array} Éléments filtrés.
     *
     * @example <caption>Exemple 1 : Différence numérique</caption>
     * console.log(NArray.difference([1, 2, 3, 4], [2, 4])); // [1, 3]
     *
     * @example <caption>Exemple 2 : Différence de chaînes</caption>
     * console.log(NArray.difference(['read', 'write', 'delete'], ['delete'])); // ['read', 'write']
     */
    static difference(listA, listB) {
        if (!Array.isArray(listA)) {
            return [];
        }
        if (!Array.isArray(listB) || listB.length === 0) {
            return [...listA];
        }
        const setB = new Set(listB);
        return listA.filter((item) => !setB.has(item));
    }

    /**
     * Fusionne plusieurs tableaux en supprimant les doublons.
     *
     * @static
     * @method union
     * @param {...Array} lists - Tableaux à fusionner.
     * @returns {Array} Tableau résultant sans doublons.
     *
     * @example <caption>Exemple 1 : Union de tableaux numériques</caption>
     * console.log(NArray.union([1, 2], [2, 3], [3, 4])); // [1, 2, 3, 4]
     *
     * @example <caption>Exemple 2 : Union de rôles</caption>
     * console.log(NArray.union(['user'], ['editor', 'user'])); // ['user', 'editor']
     */
    static union(...lists) {
        const merged = [];
        for (let i = 0; i < lists.length; i++) {
            if (Array.isArray(lists[i])) {
                merged.push(...lists[i]);
            }
        }
        return this.unique(merged);
    }

    /**
     * Génère une séquence de nombres de `start` à `end` selon un pas `step`.
     *
     * @static
     * @method range
     * @param {number} start - Valeur de départ.
     * @param {number} end - Valeur de fin.
     * @param {number} [step=1] - Pas d'incrémentation.
     * @returns {number[]} Séquence générée.
     *
     * @example <caption>Exemple 1 : Séquence croissante</caption>
     * console.log(NArray.range(1, 5)); // [1, 2, 3, 4, 5]
     *
     * @example <caption>Exemple 2 : Séquence avec pas ou décroissante</caption>
     * console.log(NArray.range(0, 10, 2)); // [0, 2, 4, 6, 8, 10]
     * console.log(NArray.range(5, 1, -1)); // [5, 4, 3, 2, 1]
     */
    static range(start, end, step = 1) {
        const s = Number(start);
        const e = Number(end);
        let st = Number(step);
        if (!Number.isFinite(s) || !Number.isFinite(e) || !Number.isFinite(st) || st === 0) {
            NLog.warn('NArray.range: Paramètres de plage invalides.', {
                code: 'WARN_ARRAY_RANGE_INVALID',
                start,
                end,
                step
            });
            return [];
        }
        if (s > e && st > 0) {
            st = -st;
        }
        const count = Math.floor(Math.abs(e - s) / Math.abs(st)) + 1;
        if (count > 100000) {
            NLog.warn('NArray.range: Plage trop volumineuse (maximum 100 000 éléments).', {
                code: 'WARN_ARRAY_RANGE_OVERFLOW',
                start,
                end,
                step,
                count
            });
            return [];
        }
        const out = [];
        if (st > 0) {
            for (let i = s; i <= e; i += st) {
                out.push(i);
            }
        } else {
            for (let i = s; i >= e; i += st) {
                out.push(i);
            }
        }
        return out;
    }
}

export default NArray;

