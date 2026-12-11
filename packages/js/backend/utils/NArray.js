/**
 * @file NArray.js
 * @module @nlib/js-backend/utils/NArray
 * @description Classe utilitaire statique pour la validation, la manipulation, le tri et le requêtage de tableaux.
 */

/**
 * @class NArray
 * @classdesc Utilitaire statique de gestion, transformation et filtrage de tableaux.
 *
 * @example <caption>Exemple 1 : Accès et comparaison</caption>
 * console.log(NArray.get(['a', 'b', 'c'], -1));    // 'c'
 * console.log(NArray.equals([1, 2], [2, 1], true));  // true
 *
 * @example <caption>Exemple 2 : Tri et fusion</caption>
 * console.log(NArray.sortBy([30, 10, 20], 'asc'));   // [10, 20, 30]
 * console.log(NArray.union([1, 2], [2, 3]));        // [1, 2, 3]
 *
 * @example <caption>Exemple 3 : Parcours avec interruption</caption>
 * NArray.forEach([1, 2, 3], (n) => {
 *     if (n === 2) return false;
 * });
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
        if (!this.isArray(listA) || !this.isArray(listB) || listA.length !== listB.length) {
            return false;
        }
        const serialize = (item) => {
            if (Number.isNaN(item)) {
                return 'NaN';
            }
            if (item === undefined) {
                return 'undefined';
            }
            if (item !== null && typeof item === 'object') {
                if (this.isArray(item)) {
                    return `[${item.map(serialize).join(',')}]`;
                }
                const keys = Object.keys(item).sort();
                return `{${keys.map((k) => `${JSON.stringify(k)}:${serialize(item[k])}`).join(',')}}`;
            }
            return JSON.stringify(item);
        };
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
    // Méthodes publiques — Tri
    // =========================================================================

    /**
     * Retourne une copie triée d'un tableau.
     *
     * @static
     * @method sortBy
     * @param {Array} list - Tableau à trier.
     * @param {'asc'|'desc'} [order='asc'] - Ordre de tri (`'asc'` ou `'desc'`).
     * @returns {Array} Nouveau tableau trié.
     *
     * @example <caption>Exemple 1 : Trier des nombres</caption>
     * console.log(NArray.sortBy([30, 10, 20]));         // [10, 20, 30]
     * console.log(NArray.sortBy([30, 10, 20], 'desc')); // [30, 20, 10]
     *
     * @example <caption>Exemple 2 : Trier des chaînes</caption>
     * console.log(NArray.sortBy(['Sara', 'Ali', 'Neta'], 'asc')); // ['Ali', 'Neta', 'Sara']
     */
    static sortBy(list, order = 'asc') {
        if (!Array.isArray(list)) {
            return [];
        }
        const direction = String(order).toLowerCase() === 'desc' ? -1 : 1;
        const copy = [...list];

        return copy.sort((a, b) => {
            if (a === b) return 0;
            if (a === null || a === undefined) return 1;
            if (b === null || b === undefined) return -1;

            if (typeof a === 'string' && typeof b === 'string') {
                return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }) * direction;
            }
            return (a < b ? -1 : 1) * direction;
        });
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
        return Array.from(new Set(merged));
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
        if (!this.isArray(list) || typeof callback !== 'function') {
            return;
        }
        for (let i = 0; i < list.length; i++) {
            if (callback(list[i], i, list) === false) {
                break;
            }
        }
    }
}

export default NArray;

