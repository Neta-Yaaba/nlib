# Skills obligatoires NLib

- Avant toute conception, écriture, modification ou revue de code dans NLib, lire obligatoirement les instructions des trois skills suivants :
  - `.agents/skills/nlib-first/SKILL.md`
  - `.agents/skills/nlib-architecture/SKILL.md`
  - `.agents/skills/nlib-documentation/SKILL.md`

# Règles de documentation NLib

- La documentation JSDoc des classes et méthodes doit décrire uniquement ce que la classe et chaque méthode font une phrase generique (rôle) eveite les details.
- Ne pas documenter ce que la classe ou les méthodes ne font pas (ex. éviter les mentions négatives).
- Ne lève aucune exception (`throw`).
- Chaque classe doit contenir au minimum trois exemples `@example` dans sa JSDoc.
- Chaque méthode doit contenir au minimum deux exemples `@example` dans sa JSDoc.

# Règles CSS NLib

- L'arborescence des fichiers CSS dans `packages/js/frontend/styles/base/` (et dans les styles dérivés) doit respecter exactement la même structure de dossiers que `packages/js/frontend/dom/` (ex. `dom/NWindow.js` → `styles/base/NWindow.css`, `dom/components/frames/NFrame.js` → `styles/base/components/frames/NFrame.css`, `dom/components/panels/NToast.js` → `styles/base/components/panels/NToast.css`).
- Ne jamais inventer de variables CSS : utiliser uniquement les variables `--n-*` définies dans `packages/js/frontend/styles/core/variables.css`.
- Utiliser uniquement des sélecteurs simples pour les règles de base (`.n-*`) et, dans les variantes de style, cibler avec `:where([data-n-style="..."] .n-*, .n-*[data-n-style="..."])` et `:where(:hover:not(...))` / `:where(:focus)` pour les états afin de conserver une spécificité nulle `(0, 0, 0)` et des sélecteurs uniformisés.

# Règles de nommage et de contrat NLib

- Toujours utiliser des clés et type de requêtes en `camelCase` pour les objets, options, paramètres de requêtes et charges utiles JSON partagées entre JS, Node.js, PHP et les autres langages (ex. `type`, `data`, `sql`, `params`, `countSql`, `countParams`, `where`, `dataSource`, `requestKey`, `files`, `fileFields`, `asList`, `limit`, `limitChange`, `listId`).

# Règles d'utilisation des classes et méthodes NLib

- Toujours utiliser en priorité toutes les classes et méthodes de NLib (`NStr`, `NNumber`, `NArray`, `NJson`, `NDate`, `NAmount`, `NEmail`, `NPhone`, `NUrl`, `NCrypto`, `NPass`, `NUtil`, `NConfig`, `NStorage`, `NLang`, `NNetwork`, `NWorker`, `NWindow`, `NTag.getWindow()`, `NProgress`, `NToast`, etc., ainsi que leurs équivalents PHP) plutôt que de réimplémenter la logique manuellement ou d'utiliser des méthodes natives équivalentes.
- Avant chaque utilisation d'une classe, méthode, propriété ou option NLib, vérifier sa signature exacte dans les fichiers `.d.ts` (`packages/js/frontend/index.d.ts`, `packages/js/backend/index.d.ts`, etc.) ou dans le source correspondant afin de ne jamais inventer de propriétés ou méthodes inexistantes.
- Ne pas ajouter de vérifications manuelles redondantes ni de `?.` partout lorsque les classes et méthodes NLib gèrent déjà la sécurité et les valeurs par défaut (ex. utiliser `NJson.has()` / `NJson.set()` / `NJson.getString()` / `NJson.merge()`, `NStr.equals()`, `this.getWindow()` dans une `NFrame`/`NTag`, `NToast.show()`, etc.).
