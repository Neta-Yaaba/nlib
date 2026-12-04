# NLib � Universal Cross-Platform Ecosystem

**NLib** est une architecture logicielle universelle, modulaire et multi-plateforme conçue selon les normes internationales. Chaque environnement intègre nativement la **classe de base universelle**, la **base de données SQL** (`sql.js` / `SQLite`) et le **pont de communication (Bridge)**.

---

## Structure des Packages (`packages/`)

L'écosystème est organisé en **3 grands piliers** :
1. **`js/`** : La base JavaScript (`frontend/` et `backend/`).
2. **`server/`** : Les serveurs (`php/`, `node/`, `python/`).
3. **`os/`** : Les bibliothèques natives de chaque système d'exploitation, structurées selon les normes officielles de leurs IDE respectifs (Android Studio, DevEco Studio, Xcode SwiftPM, Visual Studio .NET, CMake/Meson GTK4) avec séparation `frontend/` (WebView) et `backend/` (Base, SQLite, APIs système).

```text
packages/
�S���� js/
�   �S���� frontend/                        (Interface 100 % JS : classe de base, balises DOM en JS, CSS objet, NWindow, SQL, Bridge)
�   ����� backend/                         (Logique JS sans interface : classe de base, traitements, SQL, Bridge)
�
�S���� server/
�   �S���� php/                             (Serveur PHP : classe de base, SQL PDO/SQLite, Bridge RPC)
�   ����� node/                            (Serveur Node : utilisé exactement comme PHP côté serveur, SQL, Bridge RPC)
�   �S���� python/                          (Serveur Python : classe de base, SQL SQLite, Bridge RPC)
�
����� os/
    �S���� android/                         (Module Android Library - Android Studio / Gradle)
    �   ����� src/main/
    �       �S���� assets/                  (Accueil du code js/frontend)
    �       �S���� res/                     (Ressources Android)
    �       ����� java/com/nlib/
    �           �S���� frontend/            (Classes Java WebView)
    �           ����� backend/             (Classes Java Base, SQLite, APIs Android)
    �
    �S���� harmonyos/                       (Bibliothèque Statique HAR - DevEco Studio / ArkTS)
    �   ����� src/main/
    �       �S���� resources/rawfile/       (Accueil du code js/frontend)
    �       ����� ets/
    �           �S���� frontend/            (Classes ArkTS ArkWeb)
    �           ����� backend/             (Classes ArkTS Base, SQLite, APIs OHOS)
    �
    �S���� ios/                             (Swift Package - Xcode / iOS)
    �   �S���� Sources/NLib/
    �   �   �S���� Resources/               (Accueil du code js/frontend)
    �   �   �S���� frontend/                (Classes Swift WKWebView)
    �   �   ����� backend/                 (Classes Swift Base, SQLite3, APIs iOS)
    �   ����� Tests/NLibTests/
    �
    �S���� macos/                           (Swift Package - Xcode / macOS)
    �   �S���� Sources/NLib/
    �   �   �S���� Resources/               (Accueil du code js/frontend)
    �   �   �S���� frontend/                (Classes Swift WKWebView)
    �   �   ����� backend/                 (Classes Swift Base, SQLite3, APIs macOS)
    �   ����� Tests/NLibTests/
    �
    �S���� windows/                         (Class Library .NET SDK - Visual Studio / C#)
    �   �S���� assets/                      (Accueil du code js/frontend)
    �   �S���� frontend/                    (Classes C# WebView2)
    �   ����� backend/                     (Classes C# Base, SQLite, APIs Windows)
    �
    ����� linux/                           (Bibliothèque C/C++ GTK4 - CMake / Meson)
        �S���� data/                        (Ressources GTK4 & accueil du code js/frontend)
        �S���� include/nlib/
        �   �S���� frontend/                (Headers .h publics WebKitGTK/GTK4)
        �   ����� backend/                 (Headers .h publics Base, SQLite3, Linux)
        ����� src/
            �S���� frontend/                (Sources .c/.cpp WebKitGTK/GTK4)
            ����� backend/                 (Sources .c/.cpp Base, SQLite3, Linux)
```

---

## Décision d'architecture : emplacement du CSS

Le DOM et le style de NLib vivent **dans `packages/js/frontend`** (`@nlib/js-frontend`) : `dom/` pour les balises créées en JS, `styles/` pour les feuilles CSS par couches (`@layer nlib.core, nlib.base, nlib.style`). Il n'y a **pas** de package séparé `@nlib/ui` ou `js/ui`.

Raisons :
- Le frontend est déjà défini comme « interface 100 % JS : balises DOM en JS, NWindow » : le style est indissociable des composants DOM.
- Le package `js/backend` reste strictement headless (aucun DOM, aucun style).

Si le volume du CSS grandit (thèmes, design tokens partagés), il pourra être extrait plus tard en `packages/js/ui` : le `pnpm-workspace.yaml` (`packages/js/*`) le prendra en compte automatiquement.

---

## Ce que fait NLib (`@nlib/js-backend`)

`@nlib/js-backend` fournit une couche logique JavaScript pure (sans dépendance DOM ni npm) dont toutes les classes héritent de `NObject` (cycle de vie, état observable avec événements, sérialisation JSON, clonage et destruction) :

- **Noyau et événements (`core/`)** : `NObject` (socle commun avec `util` et `event` intégrés) et `NEvent` (bus d'événements synchrone avec `on`, `off`, `emit`).
- **Journalisation, configuration et diagnostic (`log/`, `config/`, `environment/`, `system/`)** : `NLog` (journaux multi-niveaux, contexte, filtres, export/import), `NConfig` (accès typé par chemins hiérarchiques, parsing `.env`, validation `require` et verrouillage `freeze`), `NEnvironment` (détection du runtime Navigateur/Node/Worker/ServiceWorker, OS et capacités) et `NSystem` (métriques CPU/mémoire/réseau/batterie, chronométrage et snapshots).
- **Utilitaires (`utils/`)** : `NUtil` (façade singleton paresseuse) donnant accès à `NCryptography` (SHA-256, Base64, AES-GCM local déterministe, chiffrement asymétrique/hybride RSA-OAEP + AES-CBC, symétrique AES-CBC), `NString`, `NNumber`, `NDateTime`, `NAmount`, `NEmail`, `NPhoneNumber`, `NUrl`, `NJson`, `NPassword` et `NArray`.
- **Persistance locale et fichiers (`database/`, `filesystem/`, `cache/`)** : `NDatabase` unifiant `NStorage` (`localStorage`/`sessionStorage` avec contextes et TTL), `NIndexedDB` (chiffrable via `NCryptography.encryptLocal`/`decryptLocal`) et `NSql` (SQLite WebAssembly persisté en IndexedDB) ; `NFile` et `NDirectory` (abstraction fichiers/répertoires) ; `NCache` (cache mémoire/persistant avec TTL).
- **Réseau, services et synchronisation (`requests/`, `worker/`)** : `NNetwork` (HTTP `fetch`/`xhr`/`native` et chiffrement RSA-OAEP + AES avec `CryptoKey`), `NTableRequest`, `NRequestManager`, `NService` (temps réel/polling via `NNetwork`), `NDataSynchronizer` (synchronisation bidirectionnelle événementielle offline-first), `NWorker` / `NWorkerManager` et `NServiceWorker`.

## Ce que fait NLib PHP (`packages/server/php`)

`packages/server/php` (`namespace NLib\*`, PHP >= 8.1) fournit le socle serveur complet pour sites web, APIs et scripts CLI, utilisable via Composer ou directement via `packages/server/php/bootstrap.php` :

- **Point d'entrée extensible (`Core/`)** : `NServer` (équivalent serveur de `NWindow`, avec cycle de vie `init`/`onInit`/`onReady`/`onRequest`/`onDestroy`, routeur HTTP `get`/`post`/`put`/`delete`/`any`/`dispatch` et exécution unifiée `run()` Web + CLI).
- **Utilitaires (`Utils/`)** : `NAmount`, `NArray`, `NCrypto`, `NDate`, `NEmail`, `NJson`, `NNumber`, `NPass`, `NPhone`, `NStr`, `NUrl`, `NUtil`.
- **Configuration, environnement, logs, langue & système** : `NConfig` (JSON & `.ini`), `NEnv` (`.env`, accesseurs typés & détection runtime), `NLog` (tampon, fichier, interception centralisée des erreurs/exceptions/fatals PHP), `NLang` (i18n JSON, pluriels & interpolation), `NSys` (CPU, mémoire, disque, extensions, chronométrage).
- **Données, cache & fichiers** : `NDatabase` (PDO MySQL/SQLite, CRUD, export/import SQL, génération NSql/SQLite), `NCache` (`memory`, `file`, `apcu` avec TTL et tags), `NFile` et `NDir`.
- **Requêtes, temps réel & arrière-plan** : `NRequestManager`, `NTableRequest`, `NSyncJournal` (journal externe SQLite/JSONL sans modifier la BDD métier), `NService` (Polling HTTP & SSE compatible `NService.js`) et `NWorker` (moteur unique automatique `process` / `fpm` / `shutdown` avec file SQLite/JSONL).

## Démarrage rapide

Prérequis : Node.js >= 18 et pnpm >= 9.

```bash
pnpm install     # installe le workspace
pnpm test        # lance les tests
```

Workspace pnpm (`pnpm-workspace.yaml`) :

| Package | Chemin | Rôle |
|---|---|---|
| `@nlib/js-backend` | `packages/js/backend` | Fondation logique headless ([README](./packages/js/backend/README.md)) |
| `@nlib/js-frontend` | `packages/js/frontend` | DOM et style en JS ([README](./packages/js/frontend/README.md)) |
| `@nlib/server-node` | `packages/server/node` | Serveur Node |

```js
import { NUtil } from '@nlib/js-backend';

NUtil.db.store.set('theme', 'dark');          // Stockage clé-valeur avec contextes applicatifs et cryptage
await NUtil.db.init();                        // Initialisation SQLite et persistance WebAssembly dans IndexedDB
await NUtil.db.saveSql();                     // Sauvegarde binaire de la base SQL dans ntable
const res = await NUtil.db.idb.getAll('ntable'); // IndexedDB : { ok, data, error, code }
```

## Avancement

- **Fait (`packages/js/backend`)** : 12 modules complets (`core`, `log`, `config`, `environment`, `system`, `utils`, `database`, `filesystem`, `cache`, `requests` dont `NService`, `worker` dont `NServiceWorker`, `language` avec `NLang`), héritage universel `NObject`, typings TypeScript (`index.d.ts`) et suite de 30 fichiers de tests unitaires (`tests.html` / `tests/index.js`).
- **Fait (`packages/js/frontend`)** :
  - `NWindow` et 16 éléments `dom/elements/` (`NTag`, `NImage`, `NMedia`, `NVideo`, `NAudio`, `NButton`, `NCheckButton`, `NRadioButton`, `NCheckBox`, `NRadioBox`, `NTextarea`, `NEditText`, `NEditNumber`, `NEditTag`, `NFilePicker`, `NSelect`).
  - Frames `dom/components/frames/` : `NFrame`, `NDialog`, `NAlert`, `NSignatureDialog`, `NDateTimePicker`, `NImageEditorDialog`, `NExplorerFrame`, `NExplorerItemFrame`.
  - Inputs `dom/components/inputs/` : `NInput`, `NInputText`, `NInputNumber`, `NInputSelect`, `NInputUnit`, `NInputSearch`, `NInputPassword`, `NInputChecks`, `NInputFiles`, `NInputAmount`, `NInputDateTime`, `NInputRadio`, `NInputSelectDateTime`, `NInputImage`, `NInputTextArea`, `NInputVideo`, `NInputSignature`, `NInputPhone`, `NInputTextFormatted`, `NInputColor`.
  - Items & Panels `dom/components/items/` et `panels/` : `NItem`, `NOption`, `NCheckOption`, `NRadioOption`, `NFileOption`, `NExplorerItem`, `NExplorerItemDetail` (`NExplorerItemDetail`), `NToast`, `NPopup`, `NPanel`, `NDetail`, `NProgress`, `NColorPanel`, `NSignaturePad`, `NDateTimePanel`, `NImageEditor`, `NDataList`.
  - Styles CSS par couches (`core/`, `base/`, `default/`, `glass/`, `solid/`, etc.), typings TypeScript (`index.d.ts`) et suite de tests unitaires (`tests.html` / `tests/index.js`).
- **Fait (`packages/server/php`)** :
  - Autoloader PSR-4 autonome ([bootstrap.php](./packages/server/php/bootstrap.php)) et [composer.json](./packages/server/php/composer.json).
  - Point d'entrée `Core/NServer`, 12 classes `Utils/` (`NAmount`, `NArray`, `NCrypto`, `NDate`, `NEmail`, `NJson`, `NNumber`, `NPass`, `NPhone`, `NStr`, `NUrl`, `NUtil`), `Config/NConfig`, `Environment/NEnv`, `System/NSys`, `Log/NLog`, `Language/NLang`, `Database/NDatabase`, `Cache/NCache`, `Filesystem/NFile`, `Filesystem/NDir`, `Requests/` (`NRequestManager`, `NTableRequest`, `NSyncJournal`, `NService`), `Worker/NWorker`, et suite de tests unitaires dans `packages/server/php/tests/`.
- **À venir** : serveurs Node et Python, conteneurs natifs (`android/`, `harmonyos/`, `ios/`, `macos/`, `windows/`, `linux/`).

## Licence

MIT
