# Documentation Technique — `@nlib/js-backend`

Documentation complète de l'API du paquet `@nlib/js-backend`, organisée dossier par dossier et classe par classe.

---

## Sommaire

1. [Installation et Importations](#installation-et-importations)
2. [Dossier `core/`](#1-dossier-core)
   - [`NObject`](#11-classe-nobject-corenobjectjs)
   - [`NEvent`](#12-classe-nevent-coreneventjs)
3. [Dossier `log/`](#2-dossier-log)
   - [`NLog`](#21-classe-nlog-lognlogjs)
4. [Dossier `config/`](#3-dossier-config)
   - [`NConfig`](#31-classe-nconfig-confignconfigjs)
5. [Dossier `environment/`](#4-dossier-environment)
   - [`NEnv`](#41-classe-nenv-environmentnenvjs)
6. [Dossier `system/`](#5-dossier-system)
   - [`NSys`](#51-classe-nsys-systemnsysjs)
7. [Dossier `utils/`](#6-dossier-utils)
   - [`NCrypto`](#62-classe-ncrypto-utilsncryptojs)
   - [`NStr`](#63-classe-nstr-utilsnstrjs)
   - [`NNumber`](#64-classe-nnumber-utilsnnumberjs)
   - [`NDate`](#65-classe-ndate-utilsndatejs)
   - [`NAmount`](#66-classe-namount-utilsnamountjs)
   - [`NEmail`](#67-classe-nemail-utilsnemailjs)
   - [`NPhone`](#68-classe-nphone-utilsnphonejs)
   - [`NUrl`](#69-classe-nurl-utilsnurljs)
   - [`NJson`](#610-classe-njson-utilsnjsonjs)
   - [`NPassword`](#611-classe-npassword-utilsnpasswordjs)
   - [`NArray`](#612-classe-narray-utilsnarrayjs)
8. [Dossier `database/`](#7-dossier-database)
   - [`NDatabase`](#71-classe-ndatabase-databasendatabasejs)
   - [`NSql`](#72-classe-nsql-databasensqljs)
   - [`NIndexedDB`](#73-classe-nindexeddb-databasenindexeddbjs)
   - [`NStorage`](#74-classe-nstorage-databasenstoragejs)
   - [`NCookie`](#75-classe-ncookie-databasencookiejs)
   - [`NIDB`](#76-classe-nidb-databasenidbjs)
9. [Dossier `filesystem/`](#8-dossier-filesystem)
   - [`NFile`](#81-classe-nfile-filesystemnfilejs)
   - [`NDirectory`](#82-classe-ndirectory-filesystemndirectoryjs)
10. [Dossier `cache/`](#9-dossier-cache)
    - [`NCache`](#91-classe-ncache-cachencachejs)
11. [Dossier `requests/`](#10-dossier-requests)
    - [`NNetwork`](#101-classe-nnetwork-requestsnnetworkjs)
    - [`NTableRequest`](#102-classe-ntablerequest-requestsntablerequestjs)
      - [`NActionRequest`](#classe-de-base-nactionrequest)
    - [`NRequest`](#103-classe-NRequest-requestsnrequestmanagerjs)
    - [`NService`](#104-classe-nservice-requestsnservicejs)
12. [Dossier `worker/`](#11-dossier-worker)
    - [`NWorker`](#111-classe-nworker-workernworkerjs)
    - [`NServiceWorker`](#112-classe-nserviceworker-workernserviceworkerjs)
13. [Dossier `language/`](#12-dossier-language)
    - [`NLanguage`](#121-classe-nlanguage-languagenlanguagejs)

---

## Installation et Importations

Toutes les classes peuvent être importées depuis le point d'entrée principal `@nlib/js-backend` ou depuis leur sous-dossier respectif :

```js
// Importation globale depuis l'index
import {
    NObject,
    NEvent,
    NLog,
    NConfig,
    NEnv,
    NSys,
    NDatabase,
    NSql,
    NIndexedDB,
    NIDB,
    NStorage,
    NCookie,
    NFile,
    NDirectory,
    NCache,
    NNetwork,
    NTableRequest,
    NRequest,
    NService,
    NWorker,
    NServiceWorker,
    NLanguage
} from '@nlib/js-backend';

// Importation ciblée par sous-chemin
import { NServiceWorker } from '@nlib/js-backend/worker/NServiceWorker.js';
```

---

## 1. Dossier `core/`

Contient le socle orienté objet et le gestionnaire d'événements utilisés par les classes à cycle de vie.

---

### 1.1. Classe `NObject` (`core/NObject.js`)

Classe de base des entités et composants logiques de NLib assurant la gestion des événements et du cycle de vie.

#### Instanciation
- `NObject.create(options?)`

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `init` | `protected init(options?)` | `void` | Initialise l'instance juste après sa construction via `create(options)`. |
| `on` | `on(event, callback)` | `this` | Enregistre un écouteur pour l'événement spécifié. |
| `off` | `off(event, callback)` | `this` | Supprime un écouteur spécifique ou tous les écouteurs d'un événement. |
| `emit` | `emit(event, data = null)` | `this` | Émet un événement avec une donnée associée. |
| `hasListener` | `hasListener(event, callback)` | `boolean` | Vérifie si un écouteur est enregistré pour un événement. |
| `listenerCount` | `listenerCount(event)` | `number` | Retourne le nombre d'écouteurs enregistrés pour un événement ou au total. |
| `eventNames` | `eventNames()` | `string[]` | Retourne la liste des noms d'événements ayant au moins un écouteur. |
| `clearEvents` | `clearEvents()` | `this` | Supprime tous les écouteurs d'événements de l'instance. |
| `setTimeout` | `setTimeout(callback, delay = 0, ...args)` | `Object` | Planifie l'exécution d'un callback après `delay` ms sur `Date.now()` (`.cancel()`, `.clear()`). |
| `destroy` | `destroy()` | `void` | Détruit l'instance en émettant `'beforeDestroy'` et en supprimant ses écouteurs d'événements. |
| `NObject.create` | `static create(options?)` | `NObject` | Crée et initialise une nouvelle instance de la classe courante. |
| `NObject.isNObject` | `static isNObject(value)` | `boolean` | Vérifie si une valeur est une instance de `NObject` ou d'une sous-classe. |

#### Exemple d'utilisation
```js
import { NObject } from '@nlib/js-backend';

class UserService extends NObject {
    connect(name) {
        this.emit('connected', { name });
    }
}

const service = UserService.create();
service.on('connected', ({ name }) => {
    console.log(`Bienvenue ${name}`);
});
service.on('beforeDestroy', ({ target }) => {
    console.log('Nettoyage de', target);
});

service.connect('Neta');
service.destroy();
```

---

### 1.2. Classe `NEvent` (`core/NEvent.js`)

Gestionnaire d'événements synchrone permettant l'abonnement (`on`), la désinscription (`off`) et l'émission (`emit`).

#### Instanciation
- `NEvent.create()`

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `has` | `has(event, callback)` | `boolean` | Vérifie si un événement possède au moins un écouteur, ou si `callback` y est abonné. |
| `listenerCount` | `listenerCount(event)` | `number` | Retourne le nombre d'écouteurs actifs pour `event` (ou le total si omis). |
| `eventNames` | `eventNames()` | `string[]` | Retourne la liste des noms d'événements écoutés. |
| `on` | `on(event, callback)` | `this` | Abonne une fonction de rappel à l'événement spécifié. |
| `off` | `off(event, callback)` | `this` | Retire un écouteur précis ou tous les écouteurs d'un événement. |
| `emit` | `emit(event, data = null)` | `this` | Émet un événement et exécute de façon synchrone ses écouteurs avec `data`. |
| `clear` | `clear()` | `this` | Supprime tous les écouteurs enregistrés sur l'instance. |
| `NEvent.create` | `static create()` | `NEvent` | Crée et retourne une nouvelle instance `NEvent`. |
| `NEvent.isNEvent` | `static isNEvent(value)` | `boolean` | Vérifie si une valeur est une instance de `NEvent`. |

#### Exemple d'utilisation
```js
import { NEvent } from '@nlib/js-backend';

const bus = NEvent.create();

const onInit = () => {
    console.log('Exécuté puis retiré');
    bus.off('initialisation', onInit);
};

bus.on('connexion', (user) => console.log('Connecté :', user.nom));
bus.on('initialisation', onInit);

bus.emit('initialisation');
bus.emit('connexion', { nom: 'Alice' });
```

---

## 2. Dossier `log/`

Fournit le système de journalisation centralisé avec historique circulaire en mémoire, niveaux de sévérité, capture de traces d'appels et exportation.

---

### 2.1. Classe `NLog` (`log/NLog.js`)

Gestionnaire statique de journalisation, de capture d'erreurs et de consultation des journaux.

#### Constantes Statiques
- `NLog.LEVEL` : `{ DEBUG: 0, INFO: 1, WARN: 2, ERROR: 3, NONE: 99 }`

#### Propriétés et Getters Statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `isConsoleEnabled` | `boolean` | Indique si l'affichage dans la console est activé. |
| `isTraceEnabled` | `boolean` | Indique si la capture des traces d'appel est activée. |
| `maxLogs` | `number` | Retourne la capacité maximale actuelle de conservation des logs. |
| `isGlobalCaptureEnabled` | `boolean` | Indique si la capture globale des erreurs et de la console est active. |

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `setConsoleEnabled` | `static setConsoleEnabled(enabled = true)` | `typeof NLog` | Active ou désactive l'affichage sur la console. |
| `setTraceEnabled` | `static setTraceEnabled(enabled = true)` | `typeof NLog` | Active ou désactive la capture des traces d'appel. |
| `setMaxLogs` | `static setMaxLogs(max)` | `typeof NLog` | Modifie le nombre maximal de logs conservés. |
| `debug` | `static debug(message, details = null, context = null)` | `NLogEntry` | Enregistre un message de niveau `DEBUG`. |
| `info` | `static info(message, details = null, context = null)` | `NLogEntry` | Enregistre un message de niveau `INFO`. |
| `warn` | `static warn(message, details = null, context = null)` | `NLogEntry` | Enregistre un avertissement de niveau `WARN`. |
| `error` | `static error(message, errorOrDetails = null, context = null)` | `NLogEntry` | Enregistre une erreur de niveau `ERROR`. |
| `captureException` | `static captureException(error, additionalContext = {})` | `NLogExceptionResult` | Capture une exception et l'enregistre au niveau `ERROR`. |
| `write` | `static write(level, message, details = null, context = null, extra = {})` | `NLogEntry` | Enregistre une entrée de log avec le niveau spécifié. |
| `getLogs` | `static getLogs(filter = {})` | `NLogEntry[]` | Retourne la liste des logs enregistrés, avec filtrage optionnel. |
| `clear` | `static clear()` | `typeof NLog` | Vide les logs enregistrés. |
| `export` | `static export(format = 'json')` | `string \| NLogEntry[]` | Exporte les logs enregistrés au format `'json'`, `'text'` ou `'raw'`. |
| `captureGlobal` | `static captureGlobal(enabled = true, options = {})` | `typeof NLog` | Active ou désactive la capture globale de la console et des erreurs non gérées. |
| `destroy` | `static destroy()` | `void` | Réinitialise les logs enregistrés et désactive la capture globale si active. |

#### Exemple d'utilisation
```js
import { NLog } from '@nlib/js-backend';

NLog.setConsoleEnabled(true);
NLog.captureGlobal(true);

NLog.info('Initialisation du terminal', { terminalId: 'T-01' }, 'Terminal');
NLog.warn('Latence réseau élevée', { pingMs: 850 });
NLog.error('Échec de débit', { code: 'ERR_CARD_DECLINED' });

const erreurs = NLog.getLogs({ level: 'error', limit: 10 });
const jsonLogs = NLog.export('json');
```

### 2.2. Classe `NJournal` (`log/NJournal.js`)

Journal persistant des dernières mutations par table et identifiant de ligne, stocké avec `NIDB`.

#### Entrée du journal
- `table` : nom de la table, obligatoire.
- `recordId` : identifiant de ligne facultatif (`string`, `number` ou `null`). Une valeur absente ou `null` identifie une entrée portant sur la table entière.
- Les autres propriétés de l'entrée sont conservées dans l'événement enregistré.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `buildJournal` | `static buildJournal(journal, table, recordId = null)` | `Promise<Object>` | Fusionne une nouvelle entrée avec l'entrée existante du journal pour la table et l'identifiant donnés. |
| `record` | `static record(entry)` | `Promise<NJournalEntry\|null>` | Enregistre ou remplace la dernière entrée pour la table et l'identifiant concernés. |
| `update` | `static update(entry)` | `Promise<NJournalEntry\|null>` | Met à jour une entrée existante du journal en conservant son identifiant. |
| `recordMany` | `static recordMany(entries)` | `Promise<NJournalEntry[]\|null>` | Enregistre plusieurs entrées en conservant la dernière occurrence de chaque table et identifiant. |
| `get` | `static get(table, recordId = null)` | `Promise<NJournalEntry\|null>` | Récupère l'entrée unique du journal correspondant à une table et un identifiant de ligne. |
| `getAll` | `static getAll(id = 0, table = null, recordId = null)` | `Promise<NJournalEntry[]\|null>` | Récupère les entrées dont l'identifiant est supérieur au curseur, avec filtres facultatifs. |
| `getLatestId` | `static getLatestId()` | `Promise<number\|null>` | Retourne le dernier identifiant attribué. |
| `setOnlineLastId` | `static setOnlineLastId(id: number\|null)` | `Promise<boolean>` | Enregistre le dernier identifiant reçu du journal en ligne. |
| `getOnlineLastId` | `static getOnlineLastId()` | `Promise<number\|null>` | Retourne le dernier identifiant du journal en ligne. |
| `count` | `static count(table = null)` | `Promise<number\|null>` | Compte les entrées, éventuellement limitées à une table. |
| `clear` | `static clear(table = null)` | `Promise<boolean>` | Supprime les entrées du journal, éventuellement limitées à une table. |

`record`, `update` et `recordMany` retournent `null` si l'entrée est invalide ou si le stockage est indisponible. `get`, `getAll` et `count` retournent `null` si le journal ne peut pas être lu.

#### Exemple d'utilisation
```js
import { NJournal } from '@nlib/js-backend';

const event = await NJournal.record({
    table: 'users',
    recordId: 42,
    type: 'update',
    after: { name: 'Ada' }
});

if (event) {
    const entry = await NJournal.get('users', 42);
    const changes = await NJournal.getAll(event.id, 'users');
    console.log(entry, changes);
}
```

---

## 3. Dossier `config/`

Gère la configuration applicative en mémoire avec typage fort, valeurs par défaut, chargement d'environnement (`.env` / `process.env`) et verrouillage (`freeze`).

---

### 3.1. Classe `NConfig` (`config/NConfig.js`)

Gestionnaire statique de configuration hiérarchique JSON en mémoire avec typage fort et verrouillage (`freeze`).

#### Propriétés Statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `isFrozen` | `boolean` | `true` si la configuration a été verrouillée via `freeze()`. |
| `isEmpty` | `boolean` | `true` si aucune clé de configuration n'est définie. |

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `static configure(config = {})` | `typeof NConfig` | Charge et fusionne un objet ou une chaîne JSON dans la configuration. |
| `has` | `static has(path)` | `boolean` | Vérifie si une clé littérale ou un chemin hiérarchique (`['api', 'timeout']`) existe. |
| `get` | `static get(path, fallback = undefined)` | `any` | Récupère la valeur d'une clé (les valeurs objets sont copiées; un fallback est retourné tel quel). |
| `getString` | `static getString(path, fallback = '')` | `string` | Récupère une valeur convertie en chaîne de caractères. |
| `getNumber` | `static getNumber(path, fallback = 0)` | `number` | Récupère une valeur convertie en nombre fini. |
| `getInt` | `static getInt(path, fallback = 0)` | `number` | Récupère une valeur convertie en entier. |
| `getFloat` | `static getFloat(path, fallback = 0.0)` | `number` | Récupère une valeur convertie en nombre flottant. |
| `getBoolean` | `static getBoolean(path, fallback = false)` | `boolean` | Convertit intelligemment (`true`, `'true'`, `'1'`, `'yes'`, `'oui'`, `'on'`) en booléen. |
| `getArray` | `static getArray(path, fallback = [])` | `Array` | Récupère une copie du tableau ou retourne le fallback tel quel si la valeur est absente ou n'est pas un tableau. |
| `getObject` | `static getObject(path, fallback = {})` | `Object` | Récupère une copie du sous-objet ou retourne le fallback tel quel si la valeur est absente ou n'est pas un objet. |
| `set` | `static set(path, value)` | `typeof NConfig` | Définit une valeur à une clé ou un chemin hiérarchique en copiant les valeurs objets. |
| `merge` | `static merge(configObject)` | `typeof NConfig` | Fusionne profondément un objet (ou JSON) dans la configuration active. |
| `remove` | `static remove(path)` | `boolean` | Supprime une clé ou sous-section de la configuration. |
| `clear` | `static clear()` | `typeof NConfig` | Vide toutes les valeurs et déverrouille la configuration. |
| `freeze` | `static freeze()` | `typeof NConfig` | Verrouille la configuration en lecture seule. |
| `all` | `static all(sectionPath = '')` | `Object` | Retourne une copie profonde des données ou d'une sous-section (clé texte, numérique ou chemin). |
| `require` | `static require(requiredPaths = [])` | `boolean` | Vérifie la présence des chemins obligatoires (tableau, JSON ou clé simple). |
| `toJSON` | `static toJSON()` | `{ frozen: boolean, data: Object }` | Retourne la représentation JSON `{ frozen, data }` de la configuration. |

#### Exemple d'utilisation
```js
import { NConfig } from '@nlib/js-backend';

NConfig.configure({
    APP_NAME: 'Mon Application',
    DEBUG: true,
    api: { url: 'https://api.nlib.dev', timeout: 10000 }
});

console.log(NConfig.getString('APP_NAME'));      // 'Mon Application'
console.log(NConfig.getBoolean('DEBUG'));        // true
console.log(NConfig.getInt(['api', 'timeout'])); // 10000

const valid = NConfig.require(['APP_NAME', ['api', 'url']]);
console.log(valid); // true
NConfig.freeze();
```

---

## 4. Dossier `environment/`

Détecte les caractéristiques de l'environnement d'exécution (navigateur, Web Worker, WebView native, Node.js, système d'exploitation, connectivité et préférences d'affichage).

---

### 4.1. Classe `NEnv` (`environment/NEnv.js`)

Inspecteur statique de l'environnement d'exécution JavaScript.

#### Propriétés et Getters statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `type` | `'browser'\|'worker'\|'node'\|'unknown'` | Type d'environnement d'exécution JavaScript courant. |
| `isBrowser` | `boolean` | Indique si le code s'exécute dans un navigateur. |
| `isNode` | `boolean` | Indique si le code s'exécute sous Node.js. |
| `isWorker` | `boolean` | Indique si le code s'exécute dans un Worker. |
| `os` | `'android'\|'harmonyos'\|'ios'\|'windows'\|'macos'\|'linux'\|'unknown'` | Système d'exploitation courant. |
| `isAndroid` | `boolean` | Indique si le système d'exploitation est Android. |
| `isHarmonyOS` | `boolean` | Indique si le système d'exploitation est HarmonyOS. |
| `isIOS` | `boolean` | Indique si le système d'exploitation est iOS. |
| `isWindows` | `boolean` | Indique si le système d'exploitation est Windows. |
| `isMacOS` | `boolean` | Indique si le système d'exploitation est macOS. |
| `isLinux` | `boolean` | Indique si le système d'exploitation est Linux. |
| `browser` | `'edge'\|'opera'\|'firefox'\|'chrome'\|'safari'\|'unknown'` | Navigateur courant. |
| `isMobile` | `boolean` | Indique si l'appareil courant est un mobile. |
| `isTablet` | `boolean` | Indique si l'appareil courant est une tablette. |
| `isDesktop` | `boolean` | Indique si l'appareil courant est un ordinateur de bureau. |
| `isTouch` | `boolean` | Indique si l'appareil prend en charge les interactions tactiles. |
| `isWebView` | `boolean` | Indique si l'application s'exécute dans une WebView native. |
| `isOnline` | `boolean` | Indique si l'appareil dispose d'une connexion réseau active. |
| `isOffline` | `boolean` | Indique si l'appareil est hors ligne. |
| `isSecureContext` | `boolean` | Indique si le contexte d'exécution est sécurisé. |
| `isDarkMode` | `boolean` | Indique si le système préfère le thème sombre. |
| `language` | `string` | Code de langue principal de l'environnement. |
| `timezone` | `string` | Fuseau horaire IANA du système. |
| `userAgent` | `string` | Chaîne User-Agent de l'environnement. |
| `info` | `NEnvironmentInfo` | Récapitulatif complet de l'environnement d'exécution. |

#### Exemple d'utilisation
```js
import { NEnv } from '@nlib/js-backend';

console.log(NEnv.type);       // 'browser'
console.log(NEnv.os);         // 'windows'
console.log(NEnv.isOnline);   // true
console.log(NEnv.isWebView);  // false
console.log(NEnv.timezone);   // 'UTC' ou fuseau local
console.log(NEnv.info);       // Snapshot complet de l'environnement
```

---

## 5. Dossier `system/`

Fournit les informations matérielles (CPU, RAM, écran, batterie, stockage, réseau), les mesures de performance haute précision, le presse-papiers et la passerelle de communication avec le conteneur natif (`invokeNative`).

---

### 5.1. Classe `NSys` (`system/NSys.js`)

Gestionnaire statique d'inspection des ressources matérielles, de surveillance réseau, de navigation et du pont OS natif.

#### Propriétés et Getters statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `cpuCores` | `number` | Nombre de cœurs logiques du processeur (`navigator.hardwareConcurrency` ou `1`). |
| `arch` | `string` | Architecture matérielle (`'x64'`, `'arm64'`, `'ia32'`, `'arm'`, `'unknown'`). |
| `deviceMemory` | `number\|null` | Mémoire RAM approximative de l'appareil en Go. |
| `memory` | `Object` | Détails d'utilisation mémoire du processus JS (`used`, `total`, `limit`, `usagePercent`, `formattedUsed`, `formattedTotal`). |
| `screen` | `Object` | Dimensions et densité de pixels de l'écran (`width`, `height`, `viewportWidth`, `viewportHeight`, `pixelRatio`, `colorDepth`, `orientation`). |
| `network` | `Object` | État et qualité de la connexion réseau (`online`, `effectiveType`, `downlinkMbps`, `rttMs`, `saveData`). |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `uptime` | `uptime(inSeconds = false)` | `number` | Temps écoulé en millisecondes (ou secondes) depuis le démarrage. |
| `hrtime` | `hrtime()` | `number` | Horodatage haute résolution en millisecondes (`performance.now()`). |
| `measure` | `measure(label, fn)` | `Promise<{ success, label, durationMs, result }>` | Exécute une fonction synchrone ou asynchrone et mesure sa durée d'exécution. |
| `getBattery` | `getBattery()` | `Promise<Object\|null>` | Récupère l'état de la batterie de l'appareil. |
| `getStorageQuota` | `getStorageQuota()` | `Promise<Object>` | Calcule l'espace disque utilisé et disponible pour l'origine. |
| `copyToClipboard` | `copyToClipboard(text)` | `Promise<boolean>` | Copie une chaîne de caractères dans le presse-papiers système. |
| `readFromClipboard` | `readFromClipboard()` | `Promise<string>` | Lit le texte contenu dans le presse-papiers système. |
| `getBrowserUrl` | `getBrowserUrl()` | `string` | Retourne l'URL courante du navigateur. |
| `setBrowserTitle` | `setBrowserTitle(title)` | `void` | Met à jour le titre du document courant (`document.title`). |
| `setBrowserUrl` | `setBrowserUrl(url, state = null)` | `void` | Remplace l'entrée courante de `window.history` après validation via `NUrl`. |
| `pushBrowserUrl` | `pushBrowserUrl(url, state = null)` | `void` | Empile une nouvelle entrée dans `window.history` après validation via `NUrl`. |
| `browserBack` | `browserBack()` | `void` | Effectue un retour dans l'historique navigateur (`window.history.back()`). |
| `openUrl` | `openUrl(url, target = '_blank')` | `Window\|null` | Ouvre une URL validée via `NUrl` dans le navigateur (`window.open`). |
| `loadUrl` | `loadUrl(url)` | `void` | Charge une URL validée via `NUrl` dans la vue courante (`location.assign`). |
| `share` | `share(data = {})` | `Promise<boolean>` | Partage des données via `invokeNative` en WebView ou la Web Share API. |
| `watchNetwork` | `watchNetwork(enable = true, callbacks = {})` | `typeof NSys` | Active ou désactive l'écoute des événements réseau (`online`/`offline`). |
| `invokeNative` | `invokeNative(params = {})` | `Promise<any>` | Transmet l'objet `params` au pont natif OS (ou le relaie via `NWorker.requestMain` depuis un Web Worker). |
| `getSnapshot` | `getSnapshot()` | `Promise<Object>` | Retourne un rapport complet matériel, mémoire, écran, réseau, batterie et stockage. |
| `toJSON` | `toJSON()` | `Object` | Sérialise l'état synchrone de `NSys` en objet JSON. |

#### Exemple d'utilisation
```js
import { NSys } from '@nlib/js-backend';

console.log('Cœurs CPU :', NSys.cpuCores);
console.log('Écran :', NSys.screen);

// Mesurer le temps d'exécution d'une fonction
const { result, durationMs } = await NSys.measure('calcul_test', async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
    return 42;
});
console.log(`Résultat: ${result} en ${durationMs} ms`);

// Vérifier le quota de stockage
const quota = await NSys.getStorageQuota();
console.log('Espace libre :', quota.formattedUsage, '/', quota.formattedQuota);
```

---

## 6. Dossier `utils/`

Regroupe les 11 classes utilitaires spécialisées (cryptographie, chaînes, nombres, dates, montants, e-mails, téléphones, URLs, JSON, mots de passe et tableaux).

---

### 6.2. Classe `NCrypto` (`utils/NCrypto.js`)

Utilitaire statique de hachage, d'encodage Base64 et de chiffrement de textes avec Web Crypto.
Les enveloppes NC2 utilisent ECDH P-256 avec HKDF-SHA-256, PBKDF2-HMAC-SHA-256 ou une clé
locale AES-256-GCM. Le chiffrement local crée automatiquement sa clé et la persiste avec NIDB
lorsque le stockage persistant est disponible.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isWebCryptoAvailable` | `static isWebCryptoAvailable()` | `boolean` | Indique si Web Crypto est disponible. |
| `randomBytes` | `static randomBytes(length = 16)` | `Uint8Array` | Génère un tableau d'octets aléatoires. |
| `bytesToBase64` | `static bytesToBase64(bytes)` | `string` | Encode des octets ou un `ArrayBuffer` en Base64. |
| `base64ToBytes` | `static base64ToBytes(base64)` | `Uint8Array` | Décode une chaîne Base64 en octets. |
| `encodeBase64` | `static encodeBase64(text)` | `string` | Encode un texte UTF-8 en Base64. |
| `decodeBase64` | `static decodeBase64(base64)` | `string` | Décode un texte UTF-8 depuis Base64. |
| `sha256` | `static async sha256(data, outputFormat = 'hex')` | `Promise<string\|Uint8Array>` | Calcule une empreinte SHA-256 au format hex, Base64 ou octets. |
| `generateKeyPair` | `static async generateKeyPair(options = {})` | `Promise<CryptoKeyPair\|null>` | Génère une paire ECDH P-256; `options.extractable` vaut `false` par défaut. |
| `exportPublicKeyToPem` | `static async exportPublicKeyToPem(publicKey)` | `Promise<string>` | Exporte une clé publique ECDH au format PEM SPKI. |
| `importPublicKeyFromPem` | `static async importPublicKeyFromPem(pemKey)` | `Promise<CryptoKey\|null>` | Importe une clé publique ECDH depuis un PEM SPKI. |
| `exportPrivateKeyToPem` | `static async exportPrivateKeyToPem(privateKey)` | `Promise<string>` | Exporte une clé privée ECDH exportable au format PEM PKCS#8. |
| `importPrivateKeyFromPem` | `static async importPrivateKeyFromPem(pemKey)` | `Promise<CryptoKey\|null>` | Importe une clé privée ECDH depuis un PEM PKCS#8. |
| `encrypt` | `static async encrypt(data, publicKey)` | `Promise<string\|null>` | Chiffre un texte pour une clé publique ECDH avec AES-256-GCM. |
| `decrypt` | `static async decrypt(encryptedPayload, privateKey)` | `Promise<string\|null>` | Déchiffre une enveloppe NC2 avec la clé privée ECDH correspondante. |
| `encryptWithPassword` | `static async encryptWithPassword(data, password, options = {})` | `Promise<string\|null>` | Chiffre avec PBKDF2-SHA-256 (600 000 itérations par défaut, plage 100 000–10 000 000) et AES-256-GCM. |
| `decryptWithPassword` | `static async decryptWithPassword(encryptedPayload, password)` | `Promise<string\|null>` | Déchiffre une enveloppe NC2 avec son mot de passe. |
| `getLocalKeyPersistence` | `static getLocalKeyPersistence()` | `string` | Indique le mode de conservation de la clé locale (`persistent`, `memory` ou `unknown`). |
| `encryptLocal` | `static async encryptLocal(data)` | `Promise<string\|null>` | Chiffre un texte avec une clé locale AES-256-GCM créée automatiquement. |
| `decryptLocal` | `static async decryptLocal(encryptedData)` | `Promise<string\|null>` | Déchiffre une enveloppe NC2 avec la clé locale. |

#### Exemple d'utilisation
```js
import { NCrypto } from '@nlib/js-backend';

// Chiffrement ECDH
const pair = await NCrypto.generateKeyPair();
if (pair) {
    const encrypted = await NCrypto.encrypt('Payload confidentiel', pair.publicKey);
    if (encrypted !== null) {
        console.log(await NCrypto.decrypt(encrypted, pair.privateKey));
    }
}

// Chiffrement par mot de passe (itérations acceptées : 100 000 à 10 000 000)
const passwordPayload = await NCrypto.encryptWithPassword(
    JSON.stringify({ userId: 42 }),
    'phrase de passe longue',
    { iterations: 100000 }
);
if (passwordPayload !== null) {
    console.log(await NCrypto.decryptWithPassword(passwordPayload, 'phrase de passe longue'));
}

// Chiffrement local : la clé est créée automatiquement et conservée par NIDB si disponible.
const localPayload = await NCrypto.encryptLocal(JSON.stringify({ role: 'admin' }));
if (localPayload !== null) {
    console.log(await NCrypto.decryptLocal(localPayload));
    console.log(NCrypto.getLocalKeyPersistence()); // 'persistent' ou 'memory'
}
```

---

### 6.3. Classe `NStr` (`utils/NStr.js`)

Utilitaire statique de manipulation, comparaison, transformation de casse, nettoyage et formatage de chaînes de caractères.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isString` | `static isString(value)` | `boolean` | Vérifie si `value` est une chaîne de caractères. |
| `isEmpty` | `static isEmpty(text)` | `boolean` | Vérifie si une chaîne est vide, `null`, `undefined` ou composée uniquement d'espaces. |
| `equals` | `static equals(textA, textB, options = {})` | `boolean` | Compare deux chaînes avec options (`caseSensitive`, `ignoreAccents`, `ignoreSpecialChars`, `ignoreSpaces`, `trim`). |
| `contains` | `static contains(text, search, options = {})` | `boolean` | Vérifie si `text` contient `search` selon les options de comparaison. |
| `startsWith` | `static startsWith(text, prefix, options = {})` | `boolean` | Vérifie si `text` commence par `prefix`. |
| `endsWith` | `static endsWith(text, suffix, options = {})` | `boolean` | Vérifie si `text` se termine par `suffix`. |
| `isAlphanumeric` | `static isAlphanumeric(text)` | `boolean` | Vérifie si une chaîne ne contient que des caractères alphanumériques. |
| `indexOf` | `static indexOf(text, search, options = {})` | `number` | Retourne la position (dans la chaîne originale) de la première ou dernière occurrence (`last`, `fromIndex`, `caseSensitive`, `ignoreCase`, `ignoreAccents`). Retourne `-1` si absente. |
| `toUpper` | `static toUpper(text)` | `string` | Convertit en majuscules. |
| `toLower` | `static toLower(text)` | `string` | Convertit en minuscules. |
| `capitalize` | `static capitalize(text)` | `string` | Met la première lettre en majuscule et le reste en minuscules. |
| `toTitleCase` | `static toTitleCase(text)` | `string` | Met la première lettre de chaque mot en majuscule. |
| `toCamelCase` | `static toCamelCase(text)` | `string` | Convertit en `camelCase`. |
| `toPascalCase` | `static toPascalCase(text)` | `string` | Convertit en `PascalCase`. |
| `toSnakeCase` | `static toSnakeCase(text)` | `string` | Convertit en `snake_case`. |
| `toKebabCase` | `static toKebabCase(text)` | `string` | Convertit en `kebab-case`. |
| `trim` | `static trim(text, chars = null)` | `string` | Retire les espaces ou la liste littérale de caractères `chars` aux extrémités (`'a-z'` désigne `a`, `-` et `z`). |
| `cleanSpaces` | `static cleanSpaces(text)` | `string` | Remplace les espaces multiples par un seul espace et retire ceux aux extrémités. |
| `removeAccents` | `static removeAccents(text)` | `string` | Retire les accents et signes diacritiques. Les lettres sans décomposition sont remplacées par leur équivalent usuel : `œ`→`oe`, `æ`→`ae`, `ß`→`ss`, `ø`→`o`, `ł`→`l`, `đ`→`d`, `ð`→`d`, `þ`→`th`. |
| `slugify` | `static slugify(text, separator = '-')` | `string` | Convertit un texte en slug ASCII minuscule. Tout caractère hors `a-z0-9` sépare les mots ; un texte sans lettre latine donne `''`. Un séparateur vide ou non textuel vaut `'-'`. |
| `escapeHtml` | `static escapeHtml(text)` | `string` | Échappe `&`, `<`, `>`, `"`, `'`. |
| `unescapeHtml` | `static unescapeHtml(text)` | `string` | Décode les entités HTML `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`. |
| `split` | `static split(text, separator = ' ', limit)` | `string[]` | Découpe une chaîne selon un séparateur. Une chaîne vide donne `[]`. |
| `splitAt` | `static splitAt(text, separator, index, defaultValue = null)` | `string\|any` | Retourne le segment à `index` entier (négatif depuis la fin, comme `-1`). Un index non entier ou hors limites donne `defaultValue`. |
| `insertEvery` | `static insertEvery(text, step = 2, separator = ' ', fromEnd = false)` | `string` | Insère `separator` tous les `step` caractères. |
| `truncate` | `static truncate(text, maxLength, suffix = '...')` | `string` | Tronque à `maxLength` points de code, suffixe compris (le suffixe est lui-même tronqué s'il est trop long). |
| `padStart` | `static padStart(text, length, padChar = ' ')` | `string` | Complète la chaîne à gauche. |
| `padEnd` | `static padEnd(text, length, padChar = ' ')` | `string` | Complète la chaîne à droite. |
| `repeat` | `static repeat(text, count)` | `string` | Répète la chaîne `count` fois. |
| `reverse` | `static reverse(text)` | `string` | Inverse l'ordre des graphèmes (un caractère suivi de ses accents reste groupé). Repli sur les points de code si `Intl.Segmenter` est absent. |
| `replace` | `static replace(text, search, replacement)` | `string` | Remplace la première occurrence de `search` (chaîne ou `RegExp`). Le texte de remplacement est littéral (`$&` n'est pas interprété). |
| `replaceAll` | `static replaceAll(text, search, replacement)` | `string` | Remplace toutes les occurrences de `search`. Remplacement littéral. |
| `template` | `static template(text, data = {})` | `string` | Interpole les variables `{cle}` ou `{{cle}}` depuis `data` (objet ou JSON). |
| `mask` | `static mask(text, options = {})` | `string` | Masque une chaîne et conserve sa longueur (`{ visibleStart: 0, visibleEnd: 4, maskChar: '*' }`). Si les parties visibles couvrent tout le texte, tout est masqué. |
| `countOccurrences` | `static countOccurrences(text, subString, options = {})` | `number` | Compte les occurrences non chevauchantes d'une sous-chaîne (`'aaaa'` avec `'aa'` donne `2`). |
| `wordCount` | `static wordCount(text)` | `number` | Compte le nombre de mots. |
| `random` | `static random(length = 16, charset)` | `string` | Génère une chaîne aléatoire avec `crypto.getRandomValues` si disponible (sinon `Math.random`). La longueur est bornée à 4096. |
| `uuid` | `static uuid()` | `string` | Génère un identifiant unique universel UUID v4. |
| `isUuid` | `static isUuid(value)` | `boolean` | Vérifie si une valeur est un UUID valide (versions 1 à 5). Les espaces aux extrémités sont ignorés. |
| `uid` | `static uid(prefix = '', randomLength = 8)` | `string` | Génère un identifiant court horodaté. La partie aléatoire compte entre 4 et 4096 caractères. Non garanti unique : utiliser `uuid()` pour une unicité forte. |

#### Règles générales
- Toutes les méthodes sont appelables détachées (`const f = NStr.equals`) et ne lèvent jamais d'exception. Une valeur `null`, `undefined` ou un `Symbol` est traitée comme une chaîne vide, et une option invalide prend sa valeur par défaut.
- Les longueurs et positions sont exprimées en points de code Unicode.
- Les options de comparaison acceptent un objet, une chaîne JSON ou un booléen `caseSensitive` (pour `equals`, `contains`, etc.).

#### Exemple d'utilisation
```js
import { NStr } from '@nlib/js-backend';

console.log(NStr.slugify('Facture N° 2026 - Édition Spéciale')); // 'facture-n-2026-edition-speciale'
console.log(NStr.equals('Éléphant', 'elephant', { caseSensitive: false, ignoreAccents: true })); // true
console.log(NStr.indexOf('œuf', 'uf', { ignoreAccents: true })); // 1
console.log(NStr.splitAt('a/b/c/fichier.pdf', '/', -1)); // 'fichier.pdf'
console.log(NStr.template('Bonjour {nom}, solde : {solde}', { nom: 'Ali', solde: '5 000 FCFA' })); // 'Bonjour Ali, solde : 5 000 FCFA'
console.log(NStr.mask('4532015112830366')); // '************0366'
```

---

### 6.4. Classe `NNumber` (`utils/NNumber.js`)

Utilitaire statique de validation, calcul et formatage des nombres.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isNumber` | `static isNumber(value)` | `boolean` | Vérifie si une valeur est un nombre fini. |
| `isNumeric` | `static isNumeric(value)` | `boolean` | Vérifie si une valeur est un nombre fini ou une chaîne décimale valide (mêmes formes que `toFloat`). Les écritures hexadécimales (`'0xFF'`) sont refusées. |
| `isInteger` | `static isInteger(value)` | `boolean` | Vérifie si une valeur est un nombre entier. |
| `isFloat` | `static isFloat(value)` | `boolean` | Vérifie si une valeur est un nombre décimal non entier. |
| `isEven` | `static isEven(value)` | `boolean` | Vérifie si un nombre est pair. |
| `isOdd` | `static isOdd(value)` | `boolean` | Vérifie si un nombre est impair. |
| `isPositive` | `static isPositive(value, includeZero = false)` | `boolean` | Vérifie si un nombre est positif. |
| `isNegative` | `static isNegative(value, includeZero = false)` | `boolean` | Vérifie si un nombre est négatif. |
| `isBetween` | `static isBetween(value, min, max, inclusive = true)` | `boolean` | Vérifie si un nombre est compris entre `min` et `max`. |
| `equals` | `static equals(numA, numB, tolerance = 0)` | `boolean` | Compare deux nombres avec une tolérance optionnelle. Deux infinis égaux sont égaux ; `NaN` n'est égal à rien. |
| `toInt` | `static toInt(value, defaultValue = 0, radix = 10)` | `number` | Convertit en entier de façon stricte : le texte doit être entièrement un nombre (`'42px'` donne `defaultValue`). Les décimaux sont tronqués. En base 16 ou autre, seuls les chiffres de la base sont acceptés (`'FF'`, pas `'0xFF'`). |
| `toFloat` | `static toFloat(value, defaultValue = 0)` | `number` | Convertit une chaîne décimale (`'1 250,75'`, `'1.250,5'`, `'1,250.5'`), ou retourne `defaultValue` si le texte contient autre chose (`'12abc'`, `'0xFF'`). |
| `clamp` | `static clamp(value, min, max)` | `number` | Contraint un nombre dans l'intervalle `[min, max]`. Une valeur non numérique donne `0`. |
| `round` | `static round(value, decimals = 0)` | `number` | Arrondit au plus proche, moitiés éloignées de zéro, sur la valeur décimale exacte (`8.345` à 2 décimales donne `8.35`). Une valeur non numérique donne `0`. |
| `floor` | `static floor(value, decimals = 0)` | `number` | Arrondit à l'inférieur selon le nombre de décimales, sur la valeur décimale exacte. |
| `ceil` | `static ceil(value, decimals = 0)` | `number` | Arrondit au supérieur selon le nombre de décimales, sur la valeur décimale exacte. |
| `percentage` | `static percentage(part, total, decimals = 2)` | `number` | Calcule le pourcentage de `part` par rapport à `total`. Retourne `0` si `total` est nul ou si une valeur n'est pas numérique. |
| `percentageOf` | `static percentageOf(percent, total, decimals = 2)` | `number` | Calcule la valeur correspondant à `percent` % de `total`. Retourne `0` si une valeur n'est pas numérique. |
| `sum` | `static sum(numbers = [])` | `number` | Additionne les valeurs numériques du tableau ; les autres (`null`, booléens, texte) sont ignorées. |
| `average` | `static average(numbers = [], decimals = 2)` | `number` | Moyenne des valeurs numériques du tableau (les autres sont ignorées). Retourne `0` s'il n'y en a aucune. |
| `min` | `static min(numbers = [])` | `number\|null` | Plus petite valeur numérique du tableau (les autres sont ignorées). Retourne `null` s'il n'y en a aucune. |
| `max` | `static max(numbers = [])` | `number\|null` | Plus grande valeur numérique du tableau (les autres sont ignorées). Retourne `null` s'il n'y en a aucune. |
| `randomInt` | `static randomInt(min = 0, max = 100)` | `number` | Entier aléatoire entre `min` et `max` inclus, avec `crypto.getRandomValues`. Bornes ramenées à des entiers ; renvoie `0` si aucun entier n'existe ou si une borne n'est pas finie. Étendue limitée à 2^32 valeurs. |
| `randomFloat` | `static randomFloat(min = 0, max = 1, decimals = 2)` | `number` | Décimal aléatoire entre `min` et `max` inclus, tiré à la précision `decimals` : le résultat reste toujours dans l'intervalle. Renvoie `0` si aucune valeur de cette précision n'existe. |
| `format` | `static format(value, options = {})` | `string` | Formate avec séparateurs de milliers et décimales (de 0 à 100). Pas de `-` pour une valeur arrondie à zéro. |
| `formatBytes` | `static formatBytes(bytes, decimals = 2)` | `string` | Formate une taille en octets (`o`, `Ko`, `Mo`, `Go`, `To`, `Po`) avec une virgule décimale (`'1,5 Mo'`). Une valeur négative, nulle ou non finie donne `'0 o'`. |
| `pad` | `static pad(value, length = 2)` | `string` | Complète un entier avec des zéros en tête. La partie décimale est tronquée ; la longueur est bornée entre 1 et 1000. |

#### Règles générales
- Toutes les méthodes sont appelables détachées (`const f = NNumber.format`) et ne lèvent jamais d'exception.
- Les chaînes numériques suivent les règles de `toFloat` : espace ou point pour les milliers, virgule ou point pour la décimale, texte résiduel refusé.
- Les agrégats (`sum`, `average`, `min`, `max`) ignorent les valeurs non numériques.
- Les arrondis (`round`, `floor`, `ceil`) acceptent de 0 à 100 décimales et portent sur la valeur décimale exacte.
- Le hasard (`randomInt`, `randomFloat`) utilise `crypto.getRandomValues` lorsqu'il est disponible.

#### Exemple d'utilisation
```js
import { NNumber } from '@nlib/js-backend';

console.log(NNumber.toFloat('1250,75'));               // 1250.75
console.log(NNumber.toFloat('1 250,75'));              // 1250.75
console.log(NNumber.format(1250000.5, { decimals: 2 })); // '1 250 000,50'
console.log(NNumber.round(8.345, 2));                  // 8.35
console.log(NNumber.percentage(25, 200));              // 12.5
console.log(NNumber.formatBytes(1572864));             // '1,5 Mo'
console.log(NNumber.isNumeric('0xFF'));                // false
```

---

### 6.5. Classe `NDate` (`utils/NDate.js`)

Utilitaire statique de manipulation, comparaison et formatage des dates et heures.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `now` | `static now(format = 'YYYY-MM-DD HH:mm:ss', utc = false)` | `string` | Retourne la date et l'heure actuelles formatées, en local par défaut. |
| `nowDate` | `static nowDate(format = 'YYYY-MM-DD', utc = false)` | `string` | Retourne la date actuelle formatée, en local par défaut. |
| `nowTime` | `static nowTime(format = 'HH:mm:ss', utc = false)` | `string` | Retourne l'heure actuelle formatée, en local par défaut. |
| `timestamp` | `static timestamp(inSeconds = false)` | `number` | Retourne le timestamp actuel en millisecondes ou en secondes. |
| `create` | `static create(year, month = 1, day = 1, hours = 0, minutes = 0, seconds = 0, ms = 0)` | `Date\|null` | Crée une date locale à partir de composants entiers. Retourne `null` si un composant est hors bornes ou si le jour n'existe pas (`31/02`). Les années 0 à 99 sont conservées. |
| `toDate` | `static toDate(value)` | `Date\|null` | Convertit une valeur en `Date` valide, ou `null`. Formats acceptés : `YYYY-MM-DD` (avec heure optionnelle, en local), `YYYY-MM-DDTHH:mm:ss` avec fuseau `Z` ou `±hh:mm`, `DD/MM/YYYY` (avec heure optionnelle). Un nombre est un timestamp en millisecondes. Tout autre texte donne `null`. |
| `isValid` | `static isValid(value)` | `boolean` | Vérifie si une valeur est une date valide au sens de `toDate`. |
| `isLeapYear` | `static isLeapYear(yearOrDate)` | `boolean` | Vérifie si une année ou une date appartient à une année bissextile. Un nombre est toujours lu comme une année. |
| `isWeekend` | `static isWeekend(value)` | `boolean` | Vérifie si une date tombe un week-end. |
| `isWeekday` | `static isWeekday(value)` | `boolean` | Vérifie si une date tombe un jour ouvré (lundi à vendredi). |
| `isToday` | `static isToday(value)` | `boolean` | Vérifie si une date correspond à la date d'aujourd'hui. |
| `isPast` | `static isPast(value, reference = new Date())` | `boolean` | Vérifie si une date est antérieure à une date de référence. |
| `isFuture` | `static isFuture(value, reference = new Date())` | `boolean` | Vérifie si une date est postérieure à une date de référence. |
| `equals` | `static equals(dateA, dateB, options = {})` | `boolean` | Vérifie si deux dates sont égales. |
| `isBefore` | `static isBefore(dateA, dateB)` | `boolean` | Vérifie si `dateA` est strictement antérieure à `dateB`. |
| `isAfter` | `static isAfter(dateA, dateB)` | `boolean` | Vérifie si `dateA` est strictement postérieure à `dateB`. |
| `isBetween` | `static isBetween(value, start, end, inclusive = true)` | `boolean` | Vérifie si une date est comprise entre `start` et `end`. |
| `getYear` | `static getYear(value)` | `number\|null` | Retourne l'année d'une date, ou `null` si invalide. Un nombre est lu comme un timestamp (`getYear(2026)` ne donne pas `2026`). |
| `getMonth` | `static getMonth(value)` | `number\|null` | Retourne le numéro du mois (`1` à `12`), ou `null` si invalide. |
| `getDay` | `static getDay(value)` | `number\|null` | Retourne le jour du mois (`1` à `31`), ou `null` si invalide. |
| `getDayOfWeek` | `static getDayOfWeek(value)` | `number\|null` | Retourne le jour de la semaine (`1` = Lundi à `7` = Dimanche), ou `null` si invalide. |
| `getHours` | `static getHours(value)` | `number\|null` | Retourne les heures (`0` à `23`), ou `null` si invalide. |
| `getMinutes` | `static getMinutes(value)` | `number\|null` | Retourne les minutes (`0` à `59`), ou `null` si invalide. |
| `getSeconds` | `static getSeconds(value)` | `number\|null` | Retourne les secondes (`0` à `59`), ou `null` si invalide. |
| `daysInMonth` | `static daysInMonth(yearOrDate, month)` | `number\|null` | Nombre de jours du mois d'une date, ou d'un couple `(année, mois)`. Un nombre seul, sans mois, donne `null`. |
| `addYears` | `static addYears(value, years)` | `Date\|null` | Ajoute ou soustrait un nombre d'années (`years` doit être un nombre). Retourne `null` si le résultat est hors plage. |
| `addMonths` | `static addMonths(value, months)` | `Date\|null` | Ajoute ou soustrait un nombre de mois. Si le jour n'existe pas dans le mois obtenu, il est ramené au dernier jour du mois. Retourne `null` si hors plage. |
| `addDays` | `static addDays(value, days)` | `Date\|null` | Ajoute ou soustrait un nombre de jours, en calendrier local. Retourne `null` si hors plage. |
| `addHours` | `static addHours(value, hours)` | `Date\|null` | Ajoute ou soustrait un nombre d'heures. Retourne `null` si hors plage. |
| `addMinutes` | `static addMinutes(value, minutes)` | `Date\|null` | Ajoute ou soustrait un nombre de minutes. Retourne `null` si hors plage. |
| `addSeconds` | `static addSeconds(value, seconds)` | `Date\|null` | Ajoute ou soustrait un nombre de secondes. Retourne `null` si hors plage. |
| `startOfDay` | `static startOfDay(value)` | `Date\|null` | Retourne une date positionnée au début de la journée (`00:00:00.000`). |
| `endOfDay` | `static endOfDay(value)` | `Date\|null` | Retourne une date positionnée à la fin de la journée (`23:59:59.999`). |
| `startOfMonth` | `static startOfMonth(value)` | `Date\|null` | Retourne une date positionnée au premier jour du mois (`00:00:00.000`). |
| `endOfMonth` | `static endOfMonth(value)` | `Date\|null` | Retourne une date positionnée au dernier jour du mois (`23:59:59.999`). |
| `startOfYear` | `static startOfYear(value)` | `Date\|null` | Retourne une date positionnée au 1er janvier de l'année (`00:00:00.000`). |
| `endOfYear` | `static endOfYear(value)` | `Date\|null` | Retourne une date positionnée au 31 décembre de l'année (`23:59:59.999`). |
| `diffInSeconds` | `static diffInSeconds(dateA, dateB, absolute = true)` | `number\|null` | Calcule la différence en secondes entre deux dates. |
| `diffInMinutes` | `static diffInMinutes(dateA, dateB, absolute = true)` | `number\|null` | Calcule la différence en minutes entre deux dates. |
| `diffInHours` | `static diffInHours(dateA, dateB, absolute = true)` | `number\|null` | Calcule la différence en heures entre deux dates. |
| `diffInDays` | `static diffInDays(dateA, dateB, absolute = true)` | `number\|null` | Calcule la différence en jours calendaires entre deux dates. |
| `getAge` | `static getAge(birthDate, referenceDate = new Date())` | `number\|null` | Calcule l'âge en années révolues. Retourne `null` si la date de référence est antérieure à la naissance. |
| `format` | `static format(value, pattern = 'YYYY-MM-DD HH:mm:ss')` | `string` | Formate une date en local selon un modèle (`YYYY`, `YY`, `MM`, `DD`, `HH`, `mm`, `ss`, `SSS`). Le modèle est lu de gauche à droite : `MMM` donne `MM` suivi de `M`. |
| `toSql` | `static toSql(value = new Date(), includeTime = true)` | `string` | Formate une date au format SQL (`YYYY-MM-DD HH:mm:ss` ou `YYYY-MM-DD`). |
| `toIso` | `static toIso(value = new Date())` | `string` | Formate une date au standard ISO 8601 UTC. |

#### Règles générales
- Toutes les méthodes sont appelables détachées (`const f = NDate.format`) et ne lèvent jamais d'exception.
- Les chaînes doivent suivre un format explicite (voir `toDate`) : `'12'`, `'abc 2'` ou `'2026/11/10'` donnent `null`.
- Un nombre est un timestamp en millisecondes, sauf pour `isLeapYear` et `daysInMonth(année, mois)` où il est une année.
- Les calculs et formats sont en local, sauf `toIso` (UTC) et `now`/`nowDate`/`nowTime` avec `utc = true`.
- Les opérations `add*` et `create` renvoient `null` plutôt qu'une date invalide.

#### Exemple d'utilisation
```js
import { NDate } from '@nlib/js-backend';

const echeance = NDate.addDays('25/11/2026', 15);
console.log(NDate.format(echeance, 'DD/MM/YYYY'));            // '10/12/2026'
console.log(NDate.diffInDays('2026-11-01', '2026-11-25'));    // 24
console.log(NDate.toSql(NDate.endOfMonth('2026-02-10')));     // '2026-02-28 23:59:59'
```

---

### 6.6. Classe `NAmount` (`utils/NAmount.js`)

Utilitaire statique de validation, d'analyse et de formatage des montants financiers.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(value, options = {})` | `boolean` | Vérifie si une chaîne monétaire est un montant valide. |
| `parse` | `static parse(value, fallback = 0)` | `number\|null` | Convertit une chaîne monétaire en montant numérique (`fallback` si la chaîne est invalide). |
| `format` | `static format(amount, currency = '', options = {})` | `string` | Formate un montant avec séparateurs et devise optionnelle (`''` si le montant est invalide). |

#### Options de `isValid`
| Option | Type | Défaut | Description |
| :--- | :--- | :--- | :--- |
| `allowNegative` | `boolean` | `false` | Accepte les montants négatifs. |
| `allowZero` | `boolean` | `true` | Accepte le montant `0`. |

#### Options de `format`
| Option | Type | Défaut | Description |
| :--- | :--- | :--- | :--- |
| `decimals` | `number` | `2` | Nombre de décimales (entier de `0` à `15`). |
| `thousandsSeparator` | `string` | `' '` | Séparateur des milliers. |
| `decimalSeparator` | `string` | `','` | Séparateur décimal. |
| `symbolPosition` | `'after'\|'before'` | `'after'` | Position de la devise : `'1 250,50 €'` (après, avec espace) ou `'$1,250.50'` (avant, sans espace). |
| `showPlusSign` | `boolean` | `false` | Affiche `+` devant les montants positifs. |

#### Règles d'analyse (`parse` et `isValid`)
- Seules les chaînes sont analysées : tout autre type renvoie `fallback` (`false` pour `isValid`).
- Une **devise** est un symbole monétaire (`€`, `$`, `£`…) ou un code de 1 à 4 lettres (`FCFA`, `EUR`), en début ou en fin de chaîne, une seule fois.
- Les espaces (dont l'espace insécable) servent uniquement de séparateur de milliers par groupes de 3 chiffres : `'1 250 000'` est valide, `'1 25'` ne l'est pas.
- Avec deux séparateurs différents, le dernier est le séparateur décimal : `'1.250,50'` et `'1,250.50'` valent `1250.5`.
- Un séparateur répété sert de séparateur de milliers : `'1.250.000'` et `'1,250,000'` valent `1250000`.
- Un séparateur **unique** est toujours décimal : `'1,250'` et `'1.250'` valent `1.25`. Pour un montant de mille deux cent cinquante, écrire `'1250'` ou `'1 250'`.
- Un montant est négatif avec un `-` (avant, après la devise ou en fin de chaîne) ou entre parenthèses comptables : `'-50'`, `'1 500 €-'` et `'(1 500 €)'` valent `-50` et `-1500`. Un seul signe est accepté.
- Toute autre forme (`'12/05/2024'`, `'+33 6 12 34 56 78'`, `'1e3'`, `'12.5.3'`, `'5,'`) est invalide.

#### Règles de formatage (`format`)
- Les demis sont arrondis en s'éloignant de zéro, de façon symétrique : `10.555` donne `'10,56'` et `-10.555` donne `'-10,56'`.
- `amount` accepte un nombre ou une chaîne monétaire ; un montant invalide, non fini ou dont la valeur dépasse la plage de précision exacte (`|montant| × 10^decimals > 2^53 − 1`) donne `''`.
- Un `decimals` invalide (`NaN`, `null`, texte) revient à `2`, et une valeur hors de `0`–`15` est ramenée à cette plage. Aucune exception n'est levée.
- Les séparateurs personnalisés sont insérés tels quels.

#### Exemple d'utilisation
```js
import { NAmount } from '@nlib/js-backend';

console.log(NAmount.isValid('1 250,00 €'));                  // true
console.log(NAmount.isValid('12/05/2024'));                  // false
console.log(NAmount.parse('12 500,75 €'));                   // 12500.75
console.log(NAmount.parse('(1 500,00 €)'));                  // -1500
console.log(NAmount.parse('aucun', null));                   // null
console.log(NAmount.format(75000, 'FCFA', { decimals: 0 })); // '75 000 FCFA'
console.log(NAmount.format(1250.5, '€'));                    // '1 250,50 €'
console.log(NAmount.format(-10.555, '€'));                   // '-10,56 €'
console.log(NAmount.format(1250.5, '$', {
    thousandsSeparator: ',',
    decimalSeparator: '.',
    symbolPosition: 'before'
}));                                                         // '$1,250.50'
```

---

### 6.7. Classe `NEmail` (`utils/NEmail.js`)

Utilitaire statique de validation, normalisation et traitement des adresses e-mail.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(email)` | `boolean` | Vérifie si une valeur est une adresse e-mail valide. Les espaces en bordure sont refusés. |
| `isFreeProvider` | `static isFreeProvider(email, customProviders = [])` | `boolean` | Vérifie si le domaine est un fournisseur gratuit (correspondance exacte). `customProviders` accepte une chaîne ou un tableau. |
| `isBusiness` | `static isBusiness(email)` | `boolean` | Adresse valide, ni gratuite, ni jetable. Les espaces en bordure donnent `false`. |
| `isDisposable` | `static isDisposable(email, customBlacklist = [])` | `boolean` | Vérifie si le domaine est jetable, sous-domaines inclus. `customBlacklist` accepte une chaîne ou un tableau. |
| `hasDomain` | `static hasDomain(email, allowedDomains, allowSubdomains = false)` | `boolean` | Vérifie si une adresse e-mail appartient à un ou plusieurs domaines autorisés. |
| `normalize` | `static normalize(email, options = {})` | `string` | Normalise une adresse e-mail : espaces retirés, minuscules, options `stripPlusTag` et `stripGmailDots`. Retourne `''` si invalide. |
| `equals` | `static equals(emailA, emailB, options = {})` | `boolean` | Compare deux adresses e-mail après normalisation. Retourne `false` si l'une est invalide. |
| `parse` | `static parse(email)` | `NEmailParsed\|null` | Décompose une adresse e-mail (espaces en bordure ignorés). Retourne `null` si invalide. |
| `getLocalPart` | `static getLocalPart(email, stripPlusTag = false)` | `string` | Extrait la partie locale d'une adresse e-mail. |
| `getDomain` | `static getDomain(email)` | `string` | Extrait le nom de domaine d'une adresse e-mail. |
| `getTld` | `static getTld(email)` | `string` | Extrait l'extension de premier niveau (TLD) d'une adresse e-mail. |
| `mask` | `static mask(email, options = {})` | `string` | Masque la partie locale (au moins un caractère visible au début). Avec `maskDomain`, chaque label garde son premier caractère et le TLD reste visible (`n***.dev`). Un `maskChar` multi-octets est utilisé entièrement. |
| `formatDisplay` | `static formatDisplay(email, displayName = '')` | `string` | Formate `Nom <email>`. Retourne `''` si l'adresse est invalide. Les caractères de contrôle du nom (retours à la ligne) sont remplacés par des espaces. |
| `extractFromText` | `static extractFromText(text, unique = true)` | `string[]` | Extrait les adresses valides d'un texte, normalisées. Une adresse contenant des caractères non ASCII (`éric@x.com`) est ignorée entièrement, jamais tronquée. |

#### Règles générales
- Toutes les méthodes sont appelables détachées (`const f = NEmail.normalize`) et ne lèvent jamais d'exception.
- `isValid` et `isBusiness` refusent les espaces en bordure. Les autres méthodes (`normalize`, `parse`, `getDomain`, `formatDisplay`, `equals`) les ignorent.
- Les adresses internationalisées doivent être en punycode (`xn--…`) ; les adresses avec caractères accentués sont refusées.
- Les guillemets dans la partie locale et les domaines littéraux (`[127.0.0.1]`) sont refusés.
- Les domaines gratuits sont comparés exactement ; les domaines jetables incluent leurs sous-domaines.

#### Exemple d'utilisation
```js
import { NEmail } from '@nlib/js-backend';

console.log(NEmail.isValid('contact@nlib.dev'));     // true
console.log(NEmail.isBusiness('contact@nlib.dev'));  // true
console.log(NEmail.parse('client+vip@boutique.fr')); // { email: 'client+vip@boutique.fr', local: 'client+vip', baseLocal: 'client', tag: 'vip', domain: 'boutique.fr', tld: 'fr' }
console.log(NEmail.mask('contact@nlib.dev'));        // 'co****t@nlib.dev'
```

---

### 6.8. Classe `NPhone` (`utils/NPhone.js`)

Utilitaire statique de validation, normalisation et formatage des numéros de téléphone.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `clean` | `static clean(phone, keepPlus = true)` | `string` | Nettoie une entrée en conservant les chiffres et éventuellement le signe `'+'`; les nombres doivent être des entiers sûrs positifs ou nuls. |
| `isValid` | `static isValid(phone, options = {})` | `boolean` | Vérifie la syntaxe et la plage de longueur configurée, sans valider l'attribution réelle du numéro. |
| `isE164` | `static isE164(phone)` | `boolean` | Vérifie la syntaxe `+` suivie de 2 à 15 chiffres, sans valider l'attribution du numéro. |
| `toE164` | `static toE164(phone, defaultCountryCode = '', stripLeadingZero = true)` | `string` | Convertit un numéro préfixé internationalement ou associé à un indicatif explicite vers E.164. |
| `toNational` | `static toNational(phone, countryCode = '', nationalPrefix = '')` | `string` | Extrait le numéro national en retirant l'indicatif pays. |
| `getCountryCode` | `static getCountryCode(phone)` | `string` | Extrait un indicatif pays répertorié d'un numéro international (`+` ou `00`). |
| `equals` | `static equals(phoneA, phoneB, defaultCountryCode = '')` | `boolean` | Compare deux numéros de téléphone après normalisation. |
| `format` | `static format(phone, options = {})` | `string` | Formate un numéro de téléphone par groupes de chiffres. |
| `mask` | `static mask(phone, options = {})` | `string` | Masque partiellement un numéro de téléphone pour l'affichage. |
| `toTelUri` | `static toTelUri(phone, scheme = 'tel')` | `string` | Génère un lien URI `tel:` ou `sms:` à partir d'un numéro de téléphone. |
| `toWhatsAppUrl` | `static toWhatsAppUrl(phone, message = '')` | `string` | Génère une URL WhatsApp pour un numéro international E.164, avec un message optionnel. |

#### Règles des numéros

Les méthodes de validation et de conversion acceptent les chiffres ASCII et les séparateurs usuels (`espaces`, parenthèses, points, tirets et barres obliques). Elles refusent les lettres, les signes `+` répétés ou mal placés, et les nombres JavaScript qui ne sont pas des entiers sûrs positifs ou nuls. Utiliser une chaîne permet de conserver les zéros initiaux.

`isValid` applique une vérification de syntaxe et de longueur (7 à 15 chiffres par défaut). `requireCountryCode` exige un préfixe international et un indicatif présent dans la liste de la classe. Cela ne vérifie pas qu'un numéro d'abonné est attribué ou joignable. `isE164` est un contrôle syntaxique de `+` suivi de 2 à 15 chiffres ; il ne valide pas à lui seul l'indicatif.

`toE164` ne devine pas l'indicatif : l'entrée doit commencer par `+` ou `00`, ou un `defaultCountryCode` connu doit être fourni. `toWhatsAppUrl` exige une entrée internationale préfixée, un indicatif répertorié et au moins 7 chiffres. `toNational` retire l'indicatif fourni si celui-ci correspond ; il n'applique pas les règles nationales propres à chaque pays.

`getCountryCode` s'appuie sur une liste intégrée d'indicatifs pays et de services internationaux, qui doit être tenue à jour.

#### Exemple d'utilisation
```js
import { NPhone } from '@nlib/js-backend';

console.log(NPhone.toE164('70 12 34 56', '226'));                            // '+22670123456'
console.log(NPhone.format('+22670123456', { countryCode: '226' }));          // '+226 70 12 34 56'
console.log(NPhone.mask('+22670123456'));                                    // '+226******56'
console.log(NPhone.toWhatsAppUrl('+226 70 12 34 56', 'Bonjour'));            // 'https://wa.me/22670123456?text=Bonjour'
```

---

### 6.9. Classe `NUrl` (`utils/NUrl.js`)

Utilitaire statique de validation, analyse, manipulation de paramètres de requête (`Query String`), construction d'URLs et obfuscation d'identifiants pour les routes.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(url, options = {})` | `boolean` | Vérifie la validité d'une URL (`allowedProtocols`, `allowRelative`, `requireTld`, IPv4/IPv6). |
| `isHttps` | `static isHttps(url)` | `boolean` | Vérifie si le protocole est `https:` ou `wss:`. |
| `isAbsolute` | `static isAbsolute(url)` | `boolean` | Vérifie si l'URL possède un schéma explicite (`https://...`, `mailto:...`). |
| `isRelative` | `static isRelative(url)` | `boolean` | Vérifie si la chaîne est une URL relative reconnue (`'/api/v1'`, `'users/42'`). |
| `isSameOrigin` | `static isSameOrigin(urlA, urlB)` | `boolean` | Vérifie si deux URLs partagent la même origine non opaque. |
| `equals` | `static equals(urlA, urlB, options = {})` | `boolean` | Compare deux URLs après normalisation. |
| `parse` | `static parse(url)` | `Object\|null` | Décompose une URL en `{ href, protocol, origin, host, hostname, port, pathname, search, query, hash, username, password, isRelative }`. |
| `getProtocol` | `static getProtocol(url)` | `string` | Extrait le protocole sans les deux-points (`'https'`). |
| `getDomain` | `static getDomain(url, stripWww = false)` | `string` | Extrait le nom de domaine (`hostname`). |
| `getPath` | `static getPath(url)` | `string` | Extrait le chemin (`pathname`). |
| `getPathSegments` | `static getPathSegments(url)` | `string[]` | Découpe le chemin en tableau de segments décodés. |
| `getHash` | `static getHash(url)` | `string` | Extrait l'ancre sans `#`. |
| `parseQueryString` | `static parseQueryString(queryOrUrl)` | `Object` | Convertit une Query String en objet clé-valeur. |
| `stringifyQueryParams` | `static stringifyQueryParams(params, prefixQuestionMark = false)` | `string` | Sérialise un objet de paramètres (ou JSON) en Query String. |
| `getQueryParam` | `static getQueryParam(url, paramName, fallback = null)` | `any` | Lit la valeur d'un paramètre dans une URL. |
| `setQueryParams` | `static setQueryParams(url, params)` | `string` | Ajoute, modifie ou supprime (`null`/`undefined`) des paramètres dans une URL. |
| `removeQueryParams` | `static removeQueryParams(url, paramNames)` | `string` | Supprime un ou plusieurs paramètres d'une URL. |
| `join` | `static join(...segments)` | `string` | Joint proprement une base et des segments de chemin sans doubles slashs. |
| `build` | `static build(parts = {})` | `string` | Construit une URL complète depuis `{ base, protocol, hostname, port, path, query, hash }`. |
| `normalize` | `static normalize(url, options = {})` | `string` | Normalise une URL (`stripTrailingSlash`, `stripHash`, `stripQuery`, `sortQuery`). |
| `encode` | `static encode(value)` | `string` | Encode un composant d'URL au standard RFC 3986. |
| `decode` | `static decode(encodedValue)` | `string` | Décode un composant d'URL. |
| `encodeBase64Url` | `static encodeBase64Url(text)` | `string` | Encode une chaîne en Base64URL (sans `+`, `/` ni `=`). |
| `decodeBase64Url` | `static decodeBase64Url(base64Url)` | `string` | Décode une chaîne Base64URL. |
| `encodeId` | `static encodeId(idOrValue, salt = 'nlib-url-key')` | `string` | Masque de façon réversible un identifiant de route destiné à des valeurs non sensibles. |
| `decodeId` | `static decodeId(token, salt = 'nlib-url-key', asNumber = false)` | `string\|number\|null` | Vérifie l'intégrité et décode un identifiant obfusqué avec `encodeId`. |

#### Exemple d'utilisation
```js
import { NUrl } from '@nlib/js-backend';

const url = NUrl.build({
    base: 'https://api.nlib.dev',
    path: ['v1', 'commandes'],
    query: { page: 2, statut: 'valide' }
});
console.log(url); // 'https://api.nlib.dev/v1/commandes?page=2&statut=valide'

const jeton = NUrl.encodeId(42, 'secret-route');
const idRestaure = NUrl.decodeId(jeton, 'secret-route', true);
console.log(idRestaure); // 42
```

---

### 6.10. Classe `NJson` (`utils/NJson.js`)

Utilitaire statique de validation, sérialisation et manipulation de structures JSON.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(str, options = {})` | `boolean` | Vérifie si une chaîne de caractères est un JSON valide. |
| `isNJson` | `static isNJson(value)` | `boolean` | Vérifie si une valeur est une structure JSON valide (`{}` ou `[]`). |
| `isPlainObject` | `static isPlainObject(value)` | `boolean` | Vérifie si une valeur est un objet simple, hors tableaux. |
| `isEmpty` | `static isEmpty(value)` | `boolean` | Vérifie si un objet ou un tableau JSON est vide. |
| `size` | `static size(value, path)` | `number` | Retourne le nombre de clés ou d'éléments d'une structure JSON, éventuellement à un chemin donné. |
| `count` | `static count(value, path)` | `number` | Alias de `size()` retournant le nombre de clés ou d'éléments d'une structure JSON. |
| `parse` | `static parse(value, fallback = null, reviver)` | `unknown` (ou fallback) | Décode une chaîne JSON, ou retourne la valeur directement si elle est déjà un objet. |
| `stringify` | `static stringify(value, options = {})` | `string` | Sérialise une valeur JavaScript en chaîne JSON. |
| `prettify` | `static prettify(value, indent = 2)` | `string` | Formate un objet ou tableau JSON avec indentation. |
| `minify` | `static minify(value)` | `string` | Minifie un objet ou tableau JSON sur une seule ligne. |
| `clone` | `static clone(value)` | `any` | Crée une copie profonde d'une valeur JSON. |
| `equals` | `static equals(a, b)` | `boolean` | Compare deux structures JSON (`{}` ou `[]`) en profondeur. |
| `merge` | `static merge(...objects)` | `Object` | Fusionne profondément plusieurs objets dans un nouvel objet. |
| `get` | `static get(data, path, fallback = undefined)` | `any` | Lit une valeur dans un objet ou un tableau JSON par clé ou chemin. |
| `getNumber` | `static getNumber(data, path, fallback = 0)` | `number\|null` | Lit une valeur à un chemin donné et la convertit en nombre fini. |
| `getInt` | `static getInt(data, path, fallback = 0)` | `number\|null` | Lit une valeur à un chemin donné et la convertit en entier. |
| `getFloat` | `static getFloat(data, path, fallback = 0.0)` | `number\|null` | Convertit une chaîne décimale complète avec séparateurs français ou anglais, ou retourne `fallback`. |
| `getString` | `static getString(data, path, fallback = '')` | `string` | Lit une valeur à un chemin donné et la retourne sous forme de chaîne. |
| `getBoolean` | `static getBoolean(data, path, fallback = false)` | `boolean` | Lit une valeur à un chemin donné et la convertit en booléen. |
| `getFunction` | `static getFunction(data, path, fallback = null)` | `Function\|null` | Lit une valeur à un chemin donné et la retourne si c'est une fonction. |
| `getArray` | `static getArray(data, path, fallback = [])` | `Array` | Lit une valeur à un chemin donné et retourne un tableau. |
| `getObject` | `static getObject(data, path, fallback = {})` | `Object\|null` | Lit une valeur à un chemin donné et retourne un objet simple. |
| `has` | `static has(data, path)` | `boolean` | Vérifie si une propriété propre ou un index existe, même si sa valeur est `undefined`. |
| `set` | `static set(data, path, value)` | `Object\|Array` | Définit une valeur à une clé, un index ou un chemin dans un objet ou un tableau. |
| `remove` | `static remove(data, path)` | `boolean` | Supprime une propriété ou un élément à une clé, un index ou un chemin. |
| `pick` | `static pick(obj, keys = [])` | `Object` | Extrait un nouvel objet ne contenant que les clés spécifiées. |
| `omit` | `static omit(obj, keysToOmit = [])` | `Object` | Retourne une copie de l'objet sans les clés spécifiées. |
| `flatten` | `static flatten(obj, separator = '.', prefix = '')` | `Object<string, any>` | Aplatit un objet imbriqué en un objet à un seul niveau. |
| `unflatten` | `static unflatten(flatObj, separator = '.')` | `Object` | Reconstruit un objet imbriqué à partir d'un objet aplati. |
| `forEach` | `static forEach(data, callback)` | `boolean` | Parcourt les entrées d'un tableau ou d'un objet JSON. |

#### Contrat des chemins et des transformations

Une chaîne passée comme `path` désigne une clé littérale, même si elle contient des points. Un tableau de segments désigne un chemin imbriqué. Les indices négatifs adressent les éléments depuis la fin d'un tableau ; un indice négatif hors limites ne modifie pas le tableau.

Les clés `__proto__`, `constructor` et `prototype` sont traitées comme des propriétés propres de données. Les accès par chemin ne consultent pas les propriétés héritées.

`flatten` et `unflatten` utilisent le séparateur comme délimiteur de chemin et ne définissent pas de mécanisme d'échappement. Un aller-retour fidèle nécessite donc des clés sans séparateur et sans collisions entre un chemin et une clé littérale, par exemple `a` et `a.b`.

#### Sérialisation

`stringify` convertit les `BigInt` en chaînes, les `Set` en tableaux, les `Map` en objets et les références circulaires en chaîne `"[Circular]"`. Ces conversions sont des conventions NLib et ne représentent pas une sérialisation JSON réversible pour tous les types JavaScript. `clone` est destiné aux données JSON ; les types JavaScript non JSON peuvent dépendre de la disponibilité de `structuredClone`.

#### Exemple d'utilisation
```js
import { NJson } from '@nlib/js-backend';

const doc = { utilisateurs: [{ id: 1, nom: 'Alice', secret: 'xyz' }] };

console.log(NJson.getString(doc, ['utilisateurs', 0, 'nom'])); // 'Alice'
NJson.set(doc, ['utilisateurs', 0, 'actif'], true);
console.log(NJson.omit(doc.utilisateurs[0], ['secret']));      // { id: 1, nom: 'Alice', actif: true }
```

---

### 6.11. Classe `NPassword` (`utils/NPassword.js`)

Utilitaire statique de validation, génération et hachage de mots de passe et codes PIN.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(password, options = {})` | `boolean` | Vérifie si un mot de passe respecte les règles de sécurité spécifiées. |
| `evaluate` | `static evaluate(password, options = {})` | `{ score, level, entropy, isValid, missingRules }` | Évalue la robustesse d'un mot de passe et retourne son score, son niveau, son entropie et les règles manquantes. |
| `calculateEntropy` | `static calculateEntropy(password)` | `number` | Estime l'entropie en bits à partir des caractères distincts utilisés. |
| `isCommon` | `static isCommon(password)` | `boolean` | Vérifie si un mot de passe fait partie des mots de passe courants connus. |
| `generate` | `static generate(length = 16, options = {})` | `string\|null` | Génère un mot de passe avec une source cryptographique sûre, ou retourne `null` si elle est indisponible. |
| `generatePin` | `static generatePin(length = 6)` | `string\|null` | Génère un code PIN ou OTP numérique, ou retourne `null` si une source cryptographique sûre est indisponible. |
| `hash` | `static async hash(password)` | `Promise<string\|null>` | Hache un mot de passe en PBKDF2-HMAC-SHA256, ou retourne `null` si le mot de passe est invalide ou si le hachage échoue. |
| `verify` | `static async verify(plainPassword, storedHash)` | `Promise<boolean>` | Vérifie si un mot de passe correspond à une empreinte générée par `hash()`. |
| `timingSafeEquals` | `static timingSafeEquals(a, b)` | `boolean` | Compare deux chaînes sans s'arrêter à leur première différence. |

#### Exemple d'utilisation
```js
import { NPassword } from '@nlib/js-backend';

const motDePasse = NPassword.generate(16);
if (motDePasse !== null) {
    console.log(NPassword.evaluate(motDePasse));

    const empreinte = await NPassword.hash(motDePasse);
    const estValide = empreinte !== null
        ? await NPassword.verify(motDePasse, empreinte)
        : false;
    console.log(estValide);
}
```

---

### 6.12. Classe `NArray` (`utils/NArray.js`)

Utilitaire statique de validation, de consultation, de transformation et de tri de tableaux. Les méthodes renvoient de nouveaux tableaux et ne modifient jamais leur entrée. Une entrée invalide (`null`, `undefined`, valeur non tableau) ne lève aucune exception et donne une valeur neutre.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isArray` | `static isArray(value)` | `boolean` | Vérifie si une valeur est un tableau. |
| `isEmpty` | `static isEmpty(list)` | `boolean` | Vérifie si un tableau est vide ou invalide. |
| `size` | `static size(list, predicate)` | `number` | Nombre d'éléments, avec prédicat optionnel `(item, index) => boolean` (`0` si entrée invalide). |
| `count` | `static count(list, predicate)` | `number` | Alias de `size()`. |
| `equals` | `static equals(listA, listB, ignoreOrder = false)` | `boolean` | Comparaison structurelle (voir ci-dessous). |
| `contains` | `static contains(list, target, key)` | `boolean` | Vérifie la présence d'une valeur, ou d'un objet dont la clé `key` vaut `target`. |
| `get` | `static get(list, index, fallback)` | `any` | Élément à l'index entier `index` (négatif depuis la fin), ou `fallback`. |
| `first` | `static first(list, count)` | `any\|Array` | Sans `count` : premier élément. Avec `count` : toujours un tableau des premiers éléments. |
| `last` | `static last(list, count)` | `any\|Array` | Sans `count` : dernier élément. Avec `count` : toujours un tableau des derniers éléments. |
| `insertAt` | `static insertAt(list, index, ...items)` | `Array` | Insère des éléments à l'index entier `index` (négatif comme `splice`). |
| `removeAt` | `static removeAt(list, index)` | `Array` | Supprime l'élément à l'index entier `index` (négatif depuis la fin). |
| `removeValue` | `static removeValue(list, valueToRemove, key)` | `Array` | Supprime les occurrences d'une valeur, ou les objets dont la clé `key` vaut cette valeur. |
| `sortBy` | `static sortBy(list, order = 'asc', key)` | `Array` | Copie triée, avec tri optionnel sur la clé `key` d'objets. |
| `shuffle` | `static shuffle(list)` | `Array` | Copie mélangée aléatoirement. |
| `union` | `static union(...lists)` | `Array` | Fusion sans doublons ; les arguments non tableaux sont ignorés. |
| `forEach` | `static forEach(list, callback)` | `void` | Parcours `(item, index, list)`, interrompu si le callback renvoie `false`. |

#### Égalité et doublons
- `NaN` est égal à `NaN` dans `equals`, `contains`, `removeValue` et `union`. `0` et `-0` sont égaux.
- `equals` compare structurellement : les dates par leur instant, les `Set` et `Map` par leur contenu, les objets par leurs propriétés énumérables, les tableaux élément par élément. Les fonctions, symboles et objets sans structure commune sont comparés par identité. Les cycles sont gérés.
- Dans un `Set` contenant des objets, un membre est retrouvé par comparaison structurelle, sans appariement exclusif : deux membres structurellement identiques ne sont pas distingués.

#### Index
- `get`, `insertAt` et `removeAt` acceptent uniquement un entier (`typeof number` et `Number.isInteger`). Une chaîne (`'1'`), `null`, `true` ou un décimal est refusé : `get` renvoie `fallback`, `removeAt` et `insertAt` renvoient une copie sans modification.
- Un index négatif se compte depuis la fin ; pour `insertAt`, l'index est borné à `[0, longueur]`.

#### Tri (`sortBy`)
- Les valeurs sont rangées par rang de type, dans l'ordre croissant : nombres et dates, puis chaînes, puis booléens, puis autres valeurs (laissées dans leur ordre d'origine).
- Les valeurs absentes, `null`, `undefined` et `NaN` restent **toujours en fin**, quel que soit l'ordre demandé.
- `'desc'` inverse l'ordre des valeurs comparables, sans déplacer les valeurs absentes.
- Les chaînes utilisent `localeCompare` avec `numeric: true` et `sensitivity: 'base'` dans la langue de l'environnement d'exécution : `'é'` et `'e'` sont équivalents et gardent leur ordre d'origine.

#### Exemple d'utilisation
```js
import { NArray } from '@nlib/js-backend';

console.log(NArray.sortBy([30, 10, 20], 'desc'));          // [30, 20, 10]
console.log(NArray.union([1, 2], [2, 3]));                 // [1, 2, 3]
console.log(NArray.get(['a', 'b', 'c'], -1));              // 'c'
console.log(NArray.get(['a', 'b'], '1', 'aucun'));         // 'aucun'
console.log(NArray.first([10, 20, 30]));                   // 10
console.log(NArray.first([10, 20, 30], 1));                // [10]
console.log(NArray.insertAt(['a', 'b', 'c'], -1, 'x'));    // ['a', 'b', 'x', 'c']
console.log(NArray.equals([new Date(1)], [new Date(2)]));  // false
console.log(NArray.sortBy([{ n: 'Sara' }, { n: 'Ali' }], 'asc', 'n')); // [{ n: 'Ali' }, { n: 'Sara' }]
NArray.forEach(['a', 'b'], (item, index) => console.log(index, item));
```


---

## 7. Dossier `database/`

Ce dossier regroupe les moteurs de persistance locaux : une façade unifiée (`NDatabase`), une base relationnelle SQLite (`NSql`), une base NoSQL orientée objets (`NIndexedDB`), un gestionnaire clé-valeur synchrone (`NStorage`) et un gestionnaire de cookies HTTP (`NCookie`).

### 7.1. Classe `NDatabase` (`database/NDatabase.js`)

Façade unifiant l'accès à `NSql`, `NIndexedDB` et `NStorage`, avec sauvegarde automatique de la base SQLite en mémoire vers IndexedDB dans le navigateur. Accessible via `NUtil.db` (ou `NUtil.database`) ou en instanciant `new NDatabase(options)`. Hérite de `NObject`.

#### Constructeur
- `new NDatabase({ name = 'NLibDB', version = 1, stores = {}, dbStructure = null, wasmPath = null, storagePrefix = 'nlib_', autoSave = true, autoSaveDelay = 300, state })`

#### Propriétés (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `context` | `string` | Contexte d'exécution détecté (`'native'`, `'worker'`, `'browser'`, `'node'`). |
| `name` | `string` | Nom de la base de données. |
| `version` | `number` | Version du schéma IndexedDB. |
| `isInitialized` | `boolean` | Indique si `init()` a été exécuté. |
| `autoSave` | `boolean` | Indique si la sauvegarde automatique du snapshot SQLite vers IndexedDB est active. |
| `autoSaveDelay` | `number` | Délai de debounce (en ms) avant chaque sauvegarde automatique. |
| `sql` | `NSql` | Instance du moteur relationnel SQLite. |
| `idb` / `indexed` | `NIndexedDB` | Instance du moteur IndexedDB. |
| `store` / `storage` | `NStorage` | Instance du moteur `localStorage` / `sessionStorage`. |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `init` | `init(options = {})` | `Promise<boolean>` | Initialise les moteurs (`idb`, `sql`, `store`), restaure le snapshot SQLite s'il existe et crée les tables initiales. |
| `saveSql` | `saveSql(snapshotKey = '__nsql_snapshot__')` | `Promise<boolean>` | Exporte la base SQLite en binaire et l'enregistre dans IndexedDB. |
| `loadSql` | `loadSql(snapshotKey = '__nsql_snapshot__')` | `Promise<Uint8Array\|null>` | Charge le snapshot binaire SQLite depuis IndexedDB. |
| `flushAutoSave` | `flushAutoSave()` | `Promise<boolean>` | Force l'exécution immédiate d'une sauvegarde automatique en attente. |
| `cancelAutoSave` | `cancelAutoSave()` | `this` | Annule le timer de sauvegarde automatique en cours. |
| `clearAll` | `clearAll()` | `Promise<boolean>` | Vide simultanément `NSql`, `NIndexedDB` et `NStorage`. |
| `close` | `close()` | `Promise<boolean>` | Sauvegarde les données en attente et ferme les connexions SQLite et IndexedDB. |

#### Exemple
```javascript
import { NUtil } from '@nlib/js-backend';

await NUtil.db.init({
    name: 'MonAppDB',
    version: 1,
    dbStructure: {
        users: 'CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, email TEXT)'
    }
});

// Insertion SQL (déclenche automatiquement l'autoSave vers IndexedDB)
await NUtil.db.sql.insert('users', { name: 'Alice', email: 'alice@exemple.com' });

// Forcer la sauvegarde immédiate et fermer
await NUtil.db.flushAutoSave();
```

---

### 7.2. Classe `NSql` (`database/NSql.js`)

Gestionnaire de base de données relationnelle SQLite héritant de `NObject`, fonctionnant via le pont natif ou en WebAssembly (`sql.js`) avec sauvegarde automatique événementielle (`save`).

#### Prérequis `sql.js` (mode WebAssembly)
Pour que `NSql` fonctionne avec `sql.js` (hors pont natif) :
1. **Exposer `initSqlJs` globalement** (`globalThis.initSqlJs`, `window.initSqlJs` ou `self.initSqlJs`) :
   - Via balise `<script src="/file/sqljs/sql-wasm.js"></script>` dans le navigateur, ou
   - Via import ES / bundler : `import initSqlJs from 'sql.js'; globalThis.initSqlJs = initSqlJs;`.
2. **Fournir le binaire `sql-wasm.wasm`** et indiquer son emplacement via `NSql.create({ wasmPath })` :
   - Chemin direct vers le fichier `.wasm` (ex. `'/assets/sql-wasm.wasm'`),
   - Chemin de dossier contenant `sql-wasm.wasm` (ex. `'/assets/sqljs'`),
   - Ou fonction `locateFile(filename)` personnalisée.

#### Instanciation
- `NSql.create(options = {})`

#### Propriétés (Getters d'instance)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `name` | `string` | Nom logique de la base SQLite. |
| `isInitialized` | `boolean` | Indique si le moteur SQLite est initialisé. |
| `isOpen` | `boolean` | Indique si la base est ouverte et prête à recevoir des requêtes. |
| `isNative` | `boolean` | Indique si les requêtes sont déléguées au moteur SQLite natif. |
| `rawDatabase` | `Object\|null` | Instance interne de la base `sql.js` (en mode WebAssembly). |

#### Événement (`NObject`)
- `'save'` (`{ name, data, auto }`) : émis lors de la sauvegarde automatique (`scheduleAutoSave()` / `flushAutoSave()`) avec l'export binaire `Uint8Array`.

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `NSql.create` | `static create(options = {})` | `NSql` | Crée et initialise SQLite à partir de `options` (`name`, `wasmPath`, `dbBinaryData`, `dbBase64Data`, `dbBaseData`, `dbBaseDataUrl`, `dbStructure`, `dbStructureUrl`, `persist`, `ignorePersisted`). |
| `init` | `protected init(options = {})` | `void` | Initialise la configuration et prépare l'ouverture asynchrone de la base. |
| `open` | `open()` | `Promise<boolean>` | Finalise l'ouverture asynchrone de la base SQLite et retourne son statut. En mode WebAssembly, la base est automatiquement persistée localement et rechargée à la réouverture (`persist: false` pour désactiver). |
| `close` | `close()` | `boolean` | Ferme la base de données SQLite et annule la sauvegarde automatique en attente. |
| `scheduleAutoSave` | `scheduleAutoSave(delayMs = 500)` | `void` | Planifie une sauvegarde automatique différée émettant `'save'`. |
| `cancelAutoSave` | `cancelAutoSave()` | `boolean` | Annule la sauvegarde automatique planifiée. |
| `flushAutoSave` | `flushAutoSave()` | `Promise<Uint8Array\|null>` | Exécute immédiatement une sauvegarde automatique en attente et retourne le binaire `Uint8Array`. |
| `createTable` | `createTable(tableName, sqlCreateTable)` | `Promise<boolean>` | Exécute une instruction `CREATE TABLE`. |
| `createTables` | `createTables(dbStructure)` | `Promise<boolean>` | Crée plusieurs tables à partir d'un objet `{ tableName: sqlCreate }`. |
| `query` | `query(sql, params = [])` | `Promise<boolean>` | Exécute une requête SQL d'action (`INSERT`, `UPDATE`, `DELETE`, `DDL`). |
| `execute` | `execute(sql, params = [])` | `Promise<NSqlExecuteResult\|null>` | Exécute une requête SQL et retourne `{ rows, rowsModified, lastInsertRowId }` ou `null`. |
| `select` | `select(sql, params = [])` | `Promise<Array<Object>>` | Exécute un `SELECT` et retourne un tableau d'objets `{ colonne: valeur }`. |
| `selectOne` | `selectOne(sql, params = [])` | `Promise<Object\|null>` | Retourne uniquement la première ligne du résultat ou `null`. |
| `selectAll` | `selectAll(tableName)` | `Promise<Array<Object>>` | Retourne toutes les lignes de la table spécifiée. |
| `selectAsList` | `selectAsList(sql, params = [])` | `Promise<Array\|Object\|null>` | Retourne un tableau de valeurs (1 colonne) ou un objet de vecteurs par colonne. |
| `countRows` | `countRows(tableName)` | `Promise<number>` | Retourne le nombre total de lignes d'une table (`COUNT(*)`). |
| `insert` | `insert(tableName, data)` | `Promise<string\|number\|boolean>` | Insère un enregistrement et retourne l'ID inséré (`last_insert_rowid`), `true` ou `false`. |
| `update` | `update(tableName, data, condition, params = [])` | `Promise<number>` | Met à jour les lignes correspondant à `condition` et retourne le nombre de lignes modifiées. |
| `delete` | `delete(tableName, condition, params = [])` | `Promise<number>` | Supprime les lignes correspondant à `condition` et retourne le nombre de lignes supprimées. |
| `getTableFields` | `getTableFields(tableName)` | `Promise<Array<string>>` | Retourne la liste des noms de colonnes d'une table (`PRAGMA table_info`). |
| `getPrimaryKey` | `getPrimaryKey(tableName)` | `Promise<string\|string[]\|null>` | Retourne le nom de la clé primaire (ou un tableau ordonné si composite). |
| `getNextId` | `getNextId(tableName)` | `Promise<number>` | Calcule le prochain identifiant numérique (`sqlite_sequence` ou `MAX(pk) + 1`). |
| `generatePrimaryKeyValue` | `generatePrimaryKeyValue(tableName)` | `Promise<number>` | Génère une valeur de clé primaire (`MAX(pk) + 1`). |
| `getDbStruct` | `getDbStruct()` | `Promise<Array<NSqlTableStruct>>` | Retourne la structure complète des tables et colonnes de la base. |
| `export` | `export()` | `Promise<Uint8Array\|null>` | Exporte la base SQLite sous forme de tableau d'octets. |
| `exportBase64` | `exportBase64()` | `Promise<string>` | Exporte la base SQLite sous forme de chaîne Base64. |
| `clear` | `clear()` | `Promise<boolean>` | Supprime les données de toutes les tables utilisateur et réinitialise `sqlite_sequence`. |
| `deleteDb` | `deleteDb()` | `Promise<boolean>` | Supprime toutes les tables utilisateur de la base. |
| `buildSearchClause` | `buildSearchClause(queryText, fields)` | `{ where, order, params }\|null` | Construit une clause SQL `WHERE` / `ORDER BY` pondérée avec échappement `LIKE`. |
| `buildLimitClause` | `buildLimitClause(limit, offset = 0)` | `string` | Construit une clause SQL `LIMIT` / `OFFSET`. |
| `destroy` | `destroy()` | `void` | Ferme la base, réinitialise l'état et nettoie les écouteurs `NObject`. |

#### Exemple
```javascript
import { NSql } from '@nlib/js-backend';

const db = new NSql();

await db.init({
    name: 'shop_db',
    wasmPath: '/assets/sql-wasm.wasm'
});
await db.createTable('products', `
    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        price REAL DEFAULT 0
    )
`);

await db.insert('products', { title: 'Clavier mécanique', price: 89.99 });
const chers = await db.select('SELECT * FROM products WHERE price > ?', [50]);
const res = await db.execute('UPDATE products SET price = ? WHERE id = ?', [79.99, 1]);
console.log('Modifiées :', res?.rowsModified);
await db.delete('products', 'price < ?', [40]);
```

---

### 7.3. Classe `NIndexedDB` (`database/NIndexedDB.js`)

Moteur NoSQL asynchrone multi-stores et multi-instances héritant de `NObject`, basé sur IndexedDB avec migrations d'index et chiffrement local optionnel via `NCrypto.encryptLocal()` / `NCrypto.decryptLocal()` (AES-256-GCM).

#### Instanciation
- `NIndexedDB.create(options = {})` : options `name` (`'nlib_db'`), `version` (`1`), `stores`, `encryptKey` (`false`), `encryptData` (`false`).

#### Propriétés (Getters statiques et d'instance)
| Propriété | Portée | Type | Description |
| :--- | :--- | :--- | :--- |
| `isAvailable` | Statique / Instance | `boolean` | Indique si l'API `indexedDB` est disponible dans l'environnement. |
| `name` | Instance | `string` | Nom logique de la base IndexedDB. |
| `version` | Instance | `number` | Version du schéma IndexedDB (`>= 1`). |
| `isOpen` | Instance | `boolean` | Indique si une connexion native `IDBDatabase` est ouverte. |
| `storeNames` | Instance | `string[]` | Liste des noms des Object Stores disponibles dans la base ouverte. |
| `isKeyEncrypted` | Instance | `boolean` | Indique si le chiffrement des clés est activé par défaut. |
| `isDataEncrypted` | Instance | `boolean` | Indique si le chiffrement des données est activé par défaut. |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `NIndexedDB.create` | `static create(options = {})` | `NIndexedDB` | Crée et initialise une nouvelle instance `NIndexedDB`. |
| `init` | `protected init(options = {})` | `void` | Initialise la configuration de la base après construction. |
| `close` | `close()` | `boolean` | Ferme la connexion IndexedDB active et vide le cache interne. |
| `deleteDatabase` | `deleteDatabase()` | `Promise<boolean>` | Ferme la connexion et supprime la base IndexedDB. |
| `destroy` | `destroy()` | `void` | Ferme la connexion et nettoie les écouteurs `NObject`. |
| `add` | `add(storeName, value, keyOrOptions?, options = {})` | `Promise<IDBValidKey\|null>` | Insère un nouvel élément dans `storeName` et retourne sa clé. |
| `put` | `put(storeName, value, keyOrOptions?, options = {})` | `Promise<IDBValidKey\|null>` | Insère ou met à jour un élément dans `storeName` et retourne sa clé. |
| `get` | `get(storeName, key)` | `Promise<any\|null>` | Récupère et déchiffre l'élément associé à `key`. |
| `getAll` | `getAll(storeName, query?, count?)` | `Promise<Array<any>>` | Récupère et déchiffre tous les éléments de `storeName`. |
| `getAllKeys` | `getAllKeys(storeName, query?, count?)` | `Promise<Array<IDBValidKey>>` | Récupère toutes les clés primaires de `storeName` en clair. |
| `delete` | `delete(storeName, key)` | `Promise<boolean>` | Supprime un élément par sa clé primaire. |
| `clear` | `clear(storeName)` | `Promise<boolean>` | Vide tous les enregistrements de `storeName`. |
| `count` | `count(storeName, query?)` | `Promise<number>` | Compte les enregistrements présents dans `storeName`. |
| `getByIndex` | `getByIndex(storeName, indexName, key)` | `Promise<any\|null>` | Récupère le premier élément correspondant sur un index secondaire. |
| `getAllByIndex` | `getAllByIndex(storeName, indexName, query?, count?)` | `Promise<Array<any>>` | Récupère tous les éléments correspondant sur un index secondaire. |
| `getAllKeysByIndex` | `getAllKeysByIndex(storeName, indexName, query?, count?)` | `Promise<Array<IDBValidKey>>` | Récupère les clés primaires correspondant sur un index secondaire. |
| `countByIndex` | `countByIndex(storeName, indexName, query?)` | `Promise<number>` | Compte les éléments correspondant sur un index secondaire. |
| `putMany` | `putMany(storeName, items, options = {})` | `Promise<number>` | Insère ou met à jour plusieurs éléments en une seule transaction. |
| `deleteMany` | `deleteMany(storeName, keys)` | `Promise<number>` | Supprime plusieurs clés en une seule transaction et retourne le nombre de requêtes de suppression réussies. |
| `cursor` | `cursor(storeName, callback, direction = 'next', query?)` | `Promise<number>` | Parcourt `storeName` dans la direction et selon le filtre indiqués, et retourne le nombre d'éléments visités. |

Le callback de `cursor` reçoit la valeur et la clé déchiffrées; il peut être asynchrone et retourner `false` pour arrêter le parcours. Les options de chiffrement sont prises en charge par `add`, `put` et `putMany`; les méthodes de lecture rétablissent automatiquement les valeurs et clés chiffrées.

#### Exemple
```javascript
import { NIndexedDB } from '@nlib/js-backend';

const db = new NIndexedDB({
    name: 'secure_db',
    version: 1,
    stores: [
        { name: 'sessions', keyPath: 'id', indexes: [{ name: 'by_role', keyPath: 'role' }] }
    ]
});

await db.put('sessions', { id: 'sess_01', token: 'xyz-987', role: 'admin' }, { encryptKey: true, encryptData: true });
const session = await db.get('sessions', 'sess_01');
console.log(session); // { id: 'sess_01', token: 'xyz-987', role: 'admin' }
```

---

### 7.4. Classe `NStorage` (`database/NStorage.js`)

Gestionnaire statique de stockage synchrone clé-valeur (`localStorage`, `sessionStorage` ou repli mémoire `'memory'`) supportant l'expiration automatique (TTL), le préfixage des clés et l'isolation par contexte applicatif (`context`, `withContext()`).

#### Configuration
- Au premier accès, le contexte est dérivé de `NConfig.name` et normalisé en slug; `NStorage.setContext(context)` le remplace. Une chaîne vide désactive le contexte jusqu'à `destroy()` ou une nouvelle configuration explicite.
- `NStorage.withContext(context)` crée une façade ponctuellement isolée sans modifier le contexte global.
- Le pilote est résolu automatiquement dans l'ordre : `localStorage`, puis `sessionStorage`, puis `memory`.
- Le TTL est défini au moment de chaque appel à `set(key, value, ttl = 0)`.

#### Propriétés (Getters statiques)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'localStorage'\|'sessionStorage'\|'memory'\|null` | Pilote de stockage actuellement actif. |
| `isAvailable` | `boolean` | Indique si le stockage est opérationnel. |
| `context` | `string` | Contexte applicatif actif (préfixe de clé). |
| `length` | `number` | Nombre d'entrées actives appartenant au contexte actuel. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `setContext` | `setContext(context = '')` | `typeof NStorage` | Définit le contexte applicatif actif utilisé comme préfixe des clés. |
| `withContext` | `withContext(context)` | `Object` | Retourne une façade isolée dans le contexte spécifié. |
| `set` | `set(key, value, ttl = 0)` | `boolean` | Enregistre une valeur avec TTL optionnel en secondes (`0` = sans expiration). |
| `get` | `get(key, defaultValue = null)` | `any` | Récupère une valeur (retourne `defaultValue` si absente ou expirée). |
| `getString` | `getString(key, defaultValue = '')` | `string` | Récupère une valeur convertie en chaîne de caractères. |
| `getNumber` | `getNumber(key, defaultValue = 0)` | `number` | Récupère une valeur convertie en nombre. |
| `getBoolean` | `getBoolean(key, defaultValue = false)` | `boolean` | Récupère une valeur convertie en booléen. |
| `getJson` | `getJson(key, defaultValue = {})` | `Object` | Récupère une valeur sous forme d'objet JSON. |
| `getArray` | `getArray(key, defaultValue = [])` | `Array` | Récupère une valeur sous forme de tableau. |
| `has` | `has(key)` | `boolean` | Vérifie si une clé existe et n'est pas expirée. |
| `remove` | `remove(key)` | `boolean` | Supprime une clé du stockage. |
| `keys` | `keys()` | `Array<string>` | Liste toutes les clés actives du contexte courant. |
| `clear` | `clear()` | `boolean` | Supprime uniquement les entrées du contexte actuel. |
| `toObject` | `toObject()` | `Object<string, any>` | Exporte toutes les entrées actives du contexte sous forme d'objet. |
| `destroy` | `destroy()` | `void` | Réinitialise le pilote, le contexte et le stockage mémoire. |

#### Exemple
```javascript
import { NStorage } from '@nlib/js-backend';

NStorage.setContext('admin');
NStorage.set('user_theme', { mode: 'dark', contrast: 'high' }, 3600);

const theme = NStorage.getJson('user_theme', { mode: 'light' });
console.log(theme.mode); // 'dark'
console.log(NStorage.keys()); // ['user_theme']
NStorage.remove('user_theme');
```

---

### 7.5. Classe `NCookie` (`database/NCookie.js`)

Gestionnaire statique de cookies HTTP côté client (`document.cookie`) avec repli mémoire (`'memory'`) hors navigateur prenant en charge l'expiration (`maxAge`, `days`, `expires`).

#### Propriétés (Getters statiques)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `isAvailable` | `boolean` | Indique si l'API `document.cookie` est disponible. |
| `driver` | `'cookie'\|'memory'` | Moteur de stockage actif. |
| `length` | `number` | Nombre de cookies accessibles. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `set` | `set(name, value, options = {})` | `boolean` | Enregistre un cookie avec sa valeur et ses attributs (`maxAge`, `days`, `expires`, `path`, `domain`, `secure`, `sameSite`). |
| `get` | `get(name, defaultValue = null)` | `any` | Lit et décode la valeur d'un cookie. |
| `getString` | `getString(name, defaultValue = '')` | `string` | Lit un cookie sous forme de chaîne de caractères. |
| `getNumber` | `getNumber(name, defaultValue = 0)` | `number` | Lit un cookie sous forme de nombre. |
| `getBoolean` | `getBoolean(name, defaultValue = false)` | `boolean` | Lit un cookie sous forme de booléen. |
| `getJson` | `getJson(name, defaultValue = {})` | `Object` | Lit un cookie sous forme d'objet JSON. |
| `getArray` | `getArray(name, defaultValue = [])` | `Array` | Lit un cookie sous forme de tableau JSON. |
| `has` | `has(name)` | `boolean` | Vérifie si un cookie existe. |
| `remove` | `remove(name, options = {})` | `boolean` | Supprime un cookie par son nom (`path`, `domain`). |
| `clear` | `clear(options = {})` | `boolean` | Supprime tous les cookies accessibles. |
| `keys` | `keys()` | `Array<string>` | Retourne la liste des noms de cookies accessibles. |
| `toObject` | `toObject()` | `Object<string, any>` | Exporte tous les cookies décodés sous forme de dictionnaire. |
| `destroy` | `destroy()` | `void` | Réinitialise le stockage mémoire interne. |

#### Exemple
```javascript
import { NCookie } from '@nlib/js-backend';

NCookie.set('prefs', { lang: 'fr', dark: true }, { days: 30, sameSite: 'Lax' });
console.log(NCookie.getJson('prefs').lang); // 'fr'
NCookie.remove('prefs');
```

---

### 7.6. Classe `NIDB` (`database/NIDB.js`)

Façade statique d'accès au magasin IndexedDB global par défaut (`ntable`), s'appuyant sur une instance partagée de `NIndexedDB`. Le nom de base configuré dans `NConfig` sous `name` est normalisé en slug et prend priorité sur `NIDB.dbName`, utilisé comme valeur de repli.

#### Propriétés statiques
| Propriété | Accès | Type | Description |
| :--- | :--- | :--- | :--- |
| `isAvailable` | Lecture seule | `boolean` | Indique si l'API `indexedDB` est disponible dans l'environnement. |
| `instance` | Lecture seule | `NIndexedDB` | Instance globale partagée de `NIndexedDB`. |
| `dbName` | Lecture / Écriture | `string` | Nom de repli de la base IndexedDB globale (défaut `'nlib_db'`), utilisé si `NConfig.name` n'est pas configuré. |
| `version` | Lecture / Écriture | `number` | Version du schéma IndexedDB globale (défaut `1`). |
| `storeName` | Lecture seule | `string` | Nom du magasin global par défaut (`'ntable'`). |
| `isOpen` | Lecture seule | `boolean` | Indique si la connexion IndexedDB globale est ouverte. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `open` | `static async open()` | `Promise<boolean>` | Ouvre la connexion à la base IndexedDB globale. |
| `close` | `static close()` | `void` | Ferme la connexion à la base IndexedDB globale. |
| `deleteDatabase` | `static async deleteDatabase()` | `Promise<boolean>` | Supprime intégralement la base IndexedDB globale. |
| `add` | `static async add(key, data, options = {})` | `Promise<IDBValidKey\|null>` | Ajoute un nouvel enregistrement dans le magasin global. |
| `put` | `static async put(key, data, options = {})` | `Promise<IDBValidKey\|null>` | Insère ou met à jour un enregistrement dans le magasin global. |
| `get` | `static async get(key)` | `Promise<any\|null>` | Récupère la donnée associée à une clé dans le magasin global. |
| `has` | `static async has(key)` | `Promise<boolean>` | Vérifie la présence d'une clé dans le magasin global. |
| `getAll` | `static async getAll()` | `Promise<Array<any>>` | Récupère toutes les données stockées dans le magasin global. |
| `getAllKeys` | `static async getAllKeys()` | `Promise<Array<IDBValidKey>>` | Récupère toutes les clés stockées dans le magasin global. |
| `delete` | `static async delete(key)` | `Promise<boolean>` | Supprime un enregistrement par sa clé dans le magasin global. |
| `clear` | `static async clear()` | `Promise<boolean>` | Vide intégralement le magasin global. |
| `count` | `static async count()` | `Promise<number>` | Compte le nombre d'enregistrements dans le magasin global. |
| `putMany` | `static async putMany(items)` | `Promise<number>` | Enregistre plusieurs entrées en lot au format `{ key, data }` ou `{ ntable_KEY, ntable_DATA }`. |
| `deleteMany` | `static async deleteMany(keys)` | `Promise<number>` | Supprime plusieurs clés en lot et retourne le nombre de requêtes de suppression réussies. |
| `cursor` | `static async cursor(callback)` | `Promise<number>` | Parcourt les enregistrements du magasin global via un curseur `(data, key)` et retourne le nombre d'éléments visités. |

Le callback de `cursor` peut être asynchrone. Retourner `false` interrompt le parcours après l'élément courant.

#### Exemple
```javascript
import { NIDB } from '@nlib/js-backend';

NIDB.dbName = 'mon_app_db';
NIDB.version = 2;

await NIDB.put('user_1', { name: 'Alice' });
const user = await NIDB.get('user_1');
console.log(user?.name); // 'Alice'
```

---

## 8. Dossier `filesystem/`

Ce dossier fournit une abstraction complète du système de fichiers (`NFile` et `NDirectory`) sélectionnant automatiquement le meilleur moteur disponible :
1. `'native'` : pont natif de l'application hôte (`NUtil.sys.invokeNative`).
2. `'fs'` : Origin Private File System (OPFS via `navigator.storage.getDirectory()`).
3. `'idb'` : stockage virtuel dans `NIndexedDB`.

### 8.1. Classe `NFile` (`filesystem/NFile.js`)

Gestionnaire statique de lecture, écriture, conversion et manipulation de fichiers multiplateforme.

#### Propriétés statiques (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'native'\|'fs'\|'idb'` | Moteur actif sélectionné. |
| `isNativeAvailable` | `boolean` | Indique si le système de fichiers natif est disponible. |
| `isFsApiAvailable` | `boolean` | Indique si l'API OPFS du navigateur est disponible. |

#### Méthodes d'analyse de chemins et conversions
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `normalizePath` | `normalizePath(path = '')` | `string` | Normalise un chemin (slashes `/`, résolution des `.` et `..`). |
| `joinPath` | `joinPath(...segments)` | `string` | Concatène et normalise plusieurs segments de chemin. |
| `splitPath` | `splitPath(path)` | `NFilePathParts` | Décompose un chemin en `{ path, directory, name, baseName, extension }`. |
| `getDirName` | `getDirName(path)` | `string` | Retourne le dossier parent du chemin. |
| `getFileName` | `getFileName(path)` | `string` | Retourne le nom du fichier avec son extension. |
| `getBaseName` | `getBaseName(path)` | `string` | Retourne le nom du fichier sans son extension. |
| `getExtension` | `getExtension(path, includeDot = false)` | `string` | Retourne l'extension en minuscules (avec ou sans le point). |
| `getMimeType` | `getMimeType(pathOrExt, fallback)` | `string` | Déduit le type MIME à partir d'un chemin ou d'une extension. |
| `toUint8Array` | `toUint8Array(data)` | `Promise<Uint8Array>` | Convertit `string`, `ArrayBuffer`, `Blob`, ou `Array` en `Uint8Array`. |
| `toText` | `toText(data, encoding = 'utf-8')` | `Promise<string>` | Convertit des données binaires ou `Blob` en texte. |
| `toBase64` | `toBase64(data)` | `Promise<string>` | Encode des données en chaîne Base64. |
| `fromBase64` | `fromBase64(base64OrDataUrl)` | `Uint8Array` | Décode une chaîne Base64 ou Data URL en `Uint8Array`. |
| `toDataUrl` | `toDataUrl(data, mimeType)` | `Promise<string>` | Convertit des données en Data URL (`data:<mime>;base64,...`). |
| `toBlob` | `toBlob(data, mimeType)` | `Promise<Blob\|null>` | Convertit des données en instance `Blob`. |

#### Méthodes d'opérations sur les fichiers
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `exists` | `exists(path, options = {})` | `Promise<boolean>` | Vérifie si le fichier existe. |
| `stat` / `info` | `stat(path, options = {})` | `Promise<NFileInfo\|null>` | Retourne les métadonnées normalisées du fichier. |
| `write` | `write(path, data, options = {})` | `Promise<NFileInfo\|null>` | Écrit ou remplace un fichier et retourne ses métadonnées. |
| `writeText` | `writeText(path, text, options = {})` | `Promise<NFileInfo\|null>` | Écrit une chaîne UTF-8 et retourne les métadonnées du fichier. |
| `writeJson` | `writeJson(path, value, options = {})` | `Promise<NFileInfo\|null>` | Sérialise et écrit une valeur JSON; `space` règle l'indentation. |
| `writeBytes` | `writeBytes(path, bytes, options = {})` | `Promise<NFileInfo\|null>` | Écrit des octets (`Uint8Array`, `ArrayBuffer` ou tableau d'octets). |
| `writeBase64` | `writeBase64(path, base64OrDataUrl, options = {})` | `Promise<NFileInfo\|null>` | Décode une chaîne Base64 ou Data URL et écrit les octets. |
| `append` | `append(path, data, options = {})` | `Promise<NFileInfo\|null>` | Ajoute des données, avec séparateur optionnel, ou crée le fichier. |
| `read` | `read(path, options = {})` | `Promise<any\|null>` | Lit le fichier au format demandé (`bytes`, `text`, `json`, `base64`, `dataUrl`, `blob`, `arrayBuffer`). |
| `readBytes` | `readBytes(path, options = {})` | `Promise<Uint8Array\|null>` | Lit le contenu sous forme de `Uint8Array`. |
| `readText` | `readText<TFallback = null>(path, options = {})` | `Promise<string\|TFallback>` | Lit le contenu texte ou retourne `fallback` (par défaut `null`). |
| `readJson` | `readJson<T = any>(path, options = {})` | `Promise<T\|null>` | Parse le JSON ou retourne `fallback` (par défaut `null`). |
| `readBase64` | `readBase64(path, options = {})` | `Promise<string\|null>` | Lit un fichier et retourne son contenu en Base64. |
| `readDataUrl` | `readDataUrl(path, options = {})` | `Promise<string\|null>` | Lit un fichier et retourne son contenu sous forme de Data URL. |
| `readBlob` | `readBlob(path, options = {})` | `Promise<Blob\|null>` | Lit un fichier et retourne une instance `Blob`. |
| `delete` / `remove` | `delete(path, options = {})` | `Promise<boolean>` | Supprime un fichier. |
| `copy` | `copy(sourcePath, destinationPath, options = {})` | `Promise<NFileInfo\|null>` | Copie un fichier et retourne les métadonnées de la copie. |
| `move` | `move(sourcePath, destinationPath, options = {})` | `Promise<NFileInfo\|null>` | Déplace un fichier et retourne ses métadonnées. |
| `rename` | `rename(path, newFileName, options = {})` | `Promise<NFileInfo\|null>` | Renomme un fichier et retourne ses métadonnées. |
| `checksum` | `checksum(path, options = {})` | `Promise<string\|null>` | Calcule l'empreinte cryptographique (`SHA-256` par défaut) du fichier. |

#### Options d'opération
| Option | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'auto'\|'native'\|'fs'\|'idb'` | Choisit le moteur de stockage; `'auto'` utilise la sélection automatique. |
| `overwrite` | `boolean` | Autorise l'écrasement du fichier cible (par défaut `true`). |
| `format` | `'bytes'\|'text'\|'json'\|'base64'\|'dataUrl'\|'blob'\|'arrayBuffer'` | Format de sortie de `read` (par défaut `'bytes'`). |
| `encoding` | `string` | Encodage utilisé pour la lecture texte (par défaut `'utf-8'`). |
| `fallback` | `any` | Valeur retournée par `readText` ou `readJson` lorsque le contenu n'est pas disponible ou valide. |
| `encrypt` / `decrypt` | `boolean` | Active le chiffrement à l'écriture ou le déchiffrement à la lecture. |
| `secretKey` | `string` | Clé optionnelle pour le chiffrement/déchiffrement symétrique. |
| `mimeType` | `string` | Force le type MIME au lieu de le déduire du chemin. |
| `space` | `number` | Indentation JSON de `writeJson` (par défaut `2`). |
| `separator` | `string` | Séparateur ajouté entre l'ancien contenu et les nouvelles données par `append`. |

`NFileInfo` contient le chemin, le nom, l'extension, le répertoire, la taille et sa forme lisible, le type MIME, les horodatages et le moteur utilisé.

#### Exemple
```javascript
import { NFile } from '@nlib/js-backend';

// Écriture et lecture JSON
await NFile.writeJson('config/settings.json', { version: 2, offline: true });
const settings = await NFile.readJson('config/settings.json');

// Ajout de texte et calcul de checksum
await NFile.writeText('logs/app.log', 'Démarrage\n');
await NFile.append('logs/app.log', 'Connexion établie\n');

const info = await NFile.stat('logs/app.log');
const hash = await NFile.checksum('logs/app.log');
console.log(info?.size, hash);
```

---

### 8.2. Classe `NDir` (`filesystem/NDir.js`)

Gestionnaire statique de l'arborescence des répertoires (création, parcours, recherche, copie, taille).

#### Propriétés statiques (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'native'\|'fs'\|'idb'` | Moteur actif sélectionné automatiquement. |
| `isNativeAvailable` | `boolean` | Indique si le système de fichiers natif est disponible. |
| `isFsApiAvailable` | `boolean` | Indique si l'API OPFS du navigateur est disponible. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `normalizePath` | `normalizePath(path = '')` | `string` | Normalise le chemin d'un dossier. |
| `joinPath` | `joinPath(...segments)` | `string` | Concatène plusieurs segments de chemin. |
| `getName` | `getName(path)` | `string` | Retourne le nom du dossier final. |
| `getParent` | `getParent(path)` | `string` | Retourne le chemin du dossier parent. |
| `exists` | `exists(path = '')` | `Promise<boolean>` | Vérifie si un dossier existe; le chemin vide désigne la racine. |
| `create` / `mkdir` | `create(path, recursive = true)` | `Promise<NDirectoryEntry\|null>` | Crée un dossier; `recursive` contrôle la création de ses parents. |
| `ensure` | `ensure(path)` | `Promise<NDirectoryEntry\|null>` | Crée le dossier et ses parents s'ils sont absents. |
| `stat` / `info` | `stat(path = '', computeSize = false)` | `Promise<NDirectoryEntry\|null>` | Retourne les métadonnées et les comptes; ils portent sur le contenu direct par défaut et récursif lorsque `computeSize` vaut `true`. |
| `list` | `list(path = '', options = {})` | `Promise<NDirectoryEntry[]>` | Liste les entrées, avec options de parcours récursif et de filtrage. |
| `listFiles` | `listFiles(path = '', options = {})` | `Promise<NDirectoryEntry[]>` | Liste les fichiers, avec filtres et récursivité facultatifs. |
| `listDirectories` | `listDirectories(path = '', options = {})` | `Promise<NDirectoryEntry[]>` | Liste les sous-dossiers, avec récursivité facultative. |
| `tree` | `tree(path = '', maxDepth = Infinity)` | `Promise<NDirectoryTreeItem\|null>` | Génère un arbre de répertoires dont les nœuds exposent `children`. |
| `find` | `find(path = '', criteria = {})` | `Promise<NDirectoryEntry[]>` | Recherche récursivement selon `{ query, extension, type, filter }`. |
| `size` | `size(path = '')` | `Promise<number>` | Calcule la taille totale des fichiers du dossier et de ses descendants. |
| `clear` | `clear(path = '')` | `Promise<boolean>` | Vide le contenu d'un dossier sans le supprimer; le chemin vide cible la racine. |
| `delete` / `rmdir` | `delete(path, recursive = true)` | `Promise<boolean>` | Supprime un dossier; refuse le chemin racine et un dossier non vide si `recursive` vaut `false`. |
| `copy` | `copy(sourcePath, destinationPath, overwrite = true)` | `Promise<NDirectoryEntry\|null>` | Copie récursivement un dossier et retourne ses métadonnées; retourne `null` si `overwrite` vaut `false` et que la destination existe. |
| `move` | `move(sourcePath, destinationPath, overwrite = true)` | `Promise<NDirectoryEntry\|null>` | Déplace un dossier et retourne ses métadonnées; retourne `null` si `overwrite` vaut `false` et que la destination existe. |
| `rename` | `rename(path, newDirectoryName, overwrite = true)` | `Promise<NDirectoryEntry\|null>` | Renomme un dossier dans son répertoire parent; retourne `null` si `overwrite` vaut `false` et que la destination existe. |

#### Entrées et options
- `NDirectoryEntry` expose notamment `path`, `name`, `parent`, `isFile`, `isDirectory`, `size`, `formattedSize`, `mimeType`, `createdAt`, `updatedAt` et `driver`. `stat` ajoute `filesCount`, `directoriesCount` et `entriesCount`.
- `NDirectoryTreeItem` expose `children`, un tableau de nœuds et d'entrées.
- `NDirectoryListOptions` accepte `recursive`, `type` (`'all'`, `'files'` ou `'directories'`), `extension` (une extension ou un tableau) et un prédicat `filter`.
- `NDirectoryFindCriteria` accepte `query` (texte ou `RegExp`), `extension`, `type` et `filter`.

#### Exemple
```javascript
import { NDir, NFile } from '@nlib/js-backend';

// Créer une arborescence et y ajouter des fichiers
await NDir.ensure('projets/2026/rapports');
await NFile.writeText('projets/2026/rapports/bilan.txt', 'Contenu du bilan');

// Rechercher tous les fichiers .txt récursivement
const fichiersTxt = await NDir.find('projets', { extension: 'txt' });
console.log(fichiersTxt);

// Obtenir l'arborescence complète et la taille
const arborescence = await NDir.tree('projets');
const tailleTotale = await NDir.size('projets');
```

---

## 9. Dossier `cache/`

### 9.1. Classe `NCache` (`cache/NCache.js`)

Gestionnaire statique de cache pour les réponses réseau basé sur l'API `CacheStorage`.

#### Configuration
- `NCache.configure({ cacheName = 'nlib-cache-v1', hostDir = '' })`

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `configure(options = {})` | `void` | Configure `cacheName` et `hostDir`. |
| `hasCacheApi` | `hasCacheApi()` | `boolean` | Indique si l'API `CacheStorage` est disponible. |
| `getCacheName` | `getCacheName()` | `string` | Retourne le nom du cache configuré. |
| `getHostDir` | `getHostDir()` | `string` | Retourne le répertoire hôte configuré. |
| `openCache` | `openCache()` | `Promise<Cache\|null>` | Ouvre le coffre `CacheStorage` actif. |
| `put` | `put(url, response)` | `Promise<boolean>` | Enregistre une `Response` associée à une URL dans le cache. |
| `match` | `match(url, options = {})` | `Promise<Response\|null>` | Récupère une réponse mise en cache. |
| `has` | `has(url)` | `Promise<boolean>` | Vérifie la présence d'une ressource dans le cache. |
| `delete` | `delete(url)` | `Promise<boolean>` | Supprime une ressource du cache. |
| `keys` | `keys()` | `Promise<Array<string>>` | Liste les URLs stockées dans le cache actif. |
| `deleteOldCaches` | `deleteOldCaches()` | `Promise<number>` | Supprime les anciens caches différents du cache courant. |
| `deleteCache` | `deleteCache()` | `Promise<boolean>` | Supprime le cache `CacheStorage` courant. |

#### Exemple
```javascript
import { NCache } from '@nlib/js-backend';

NCache.configure({ cacheName: 'mon-app-v2', hostDir: '/mon-app' });

// Enregistrer une réponse réseau dans CacheStorage
const response = new Response(JSON.stringify({ ok: true }), {
    headers: { 'content-type': 'application/json' }
});
await NCache.put('/mon-app/api/status.json', response);

// Lire la réponse depuis le cache
const cached = await NCache.match('/mon-app/api/status.json');
if (cached) {
    console.log(await cached.json());
}

// Nettoyer une entrée ou les anciennes versions du cache
await NCache.delete('/mon-app/api/status.json');
await NCache.deleteOldCaches();
```

---

## 10. Dossier `requests/`

Ce dossier gère les communications réseau HTTP/WebSocket chiffrées (`NNetwork`), la synchronisation entre tables SQLite locales et serveur distant (`NTableRequest`), ainsi que l'orchestration multi-tables (`NRequest`).

### 10.1. Classe `NNetwork` (`requests/NNetwork.js`)

Gestionnaire statique de requêtes HTTP (`fetch`, `XMLHttpRequest` et pont natif OS) intégrant le chiffrement hybride interne (`NCrypto`) avec persistance locale de la paire de clés client via `NIDB` et négociation de la clé publique serveur par session.

#### Configuration & Propriétés statiques
- `NNetwork.configure({ driver, baseUrl, timeout, headers })`

| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'auto'\|'fetch'\|'xhr'\|'native'` | Moteur de transport HTTP actif. |
| `baseUrl` | `string\|null` | URL de base préfixée aux requêtes relatives. |
| `CHUNK_SIZE` | `number` | Taille standard maximale d'un chunk (1 Mo). |

#### Méthodes cryptographiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `requestAuthentication` | `requestAuthentication(params = {})` | `Promise<Object\|boolean>` | Envoie un `POST` sur `baseUrl` (`type: 'NNETWORK_AUTHENTIFICATION'`) avec la clé publique client et mémorise la clé publique serveur. |
| `clearCryptoSession` | `clearCryptoSession()` | `Promise<void>` | Efface la clé serveur en mémoire et supprime la paire de clés client dans `NIDB`. |

#### Méthodes HTTP et transferts de fichiers
Toutes les méthodes reçoivent un unique objet `params` (incluant `url`, `body`, `urls`, `file`, `files`, etc.) et retournent une réponse normalisée `{ status, httpStatus, statusText, headers, data, code, error }`.

| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `configure(params = {})` | `void` | Configure les paramètres globaux par défaut de `NNetwork`. |
| `request` | `request(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête HTTP complète (chiffrement/déchiffrement automatiques si `params.encrypt` est actif). |
| `get` | `get(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête `GET`. |
| `post` | `post(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête `POST`. |
| `put` | `put(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête `PUT`. |
| `patch` | `patch(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête `PATCH`. |
| `delete` | `delete(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête `DELETE`. |
| `head` | `head(params = {})` | `Promise<NNetworkResponse>` | Exécute une requête `HEAD`. |
| `getFileInfo` / `getFilesInfo` | `getFileInfo(params = {})` | `Promise<Object\|Array>` | Récupère les métadonnées d'un ou plusieurs fichiers distants. |
| `downloadFile` / `downloadFiles` | `downloadFile(params = {})` | `Promise<Object\|Array>` | Télécharge un ou plusieurs fichiers (direct ou par tranches). |
| `uploadFile` / `uploadFiles` | `uploadFile(params = {})` | `Promise<Object\|Array>` | Téléverse un ou plusieurs fichiers (direct ou par tranches). |

#### Exemple
```javascript
import { NNetwork } from '@nlib/js-backend';

NNetwork.configure({ baseUrl: 'https://api.exemple.com', timeout: 15000 });

const res = await NNetwork.post({
    url: '/orders',
    body: { item: 'Laptop', qty: 1 },
    encrypt: true
});
if (res.status) {
    console.log('Réponse déchiffrée :', res.data);
}
```

---

### 10.2. Classe `NTableRequest` (`requests/NTableRequest.js`)

Gestionnaire des opérations de lecture, écriture, gestion de fichiers et synchronisation d'une table SQL (`NSql`) avec le serveur distant (`NNetwork`) et le journal (`NJournal`). Hérite de `NActionRequest`.

#### Instanciation
- `NTableRequest.create({ table = null, primaryKey = null, isSync = false, action = table } = {})`

#### Propriétés (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `table` | `string\|null` | Nom de la table SQL ciblée (lecture seule). |
| `primaryKey` | `string\|null` | Nom de la colonne clé primaire (lecture seule). |
| `isSync` | `boolean` | Indique si la synchronisation automatique est activée (lecture seule). |
| `action` | `string` | Nom de l'action associée (hérité de `NActionRequest`). |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `NTableRequest.create` | `static create(options = {})` | `NTableRequest` | Crée et initialise une nouvelle instance `NTableRequest`. |
| `init` | `protected init(options = {})` | `void` | Initialise `table`, `primaryKey`, `isSync` et `action` après construction. |
| `execute` | `execute(req = {})` | `Promise<any>` | Exécute l'opération CRUD correspondant à `req.type` (`'getRow'`, `'getRows'`, `'insertRow'`, `'updateRow'`, `'deleteRow'`). |
| `get` / `getRow` | `get(req)` | `Promise<Object\|null>` | Récupère un enregistrement unique depuis la base locale ou le serveur. |
| `getRowByPrimaryKey` | `getRowByPrimaryKey(primaryKeyValue)` | `Promise<Object\|null>` | Récupère une ligne à partir de la valeur de sa clé primaire. |
| `gets` / `getRows` | `gets(req)` | `Promise<NTableListResult\|null>` | Récupère une liste d'enregistrements (`{ dataList, isUpdated, count, countTotalRows }`). |
| `insert` / `insertRow` | `insert(req)` | `Promise<Object\|null>` | Insère un enregistrement et ses fichiers associés en local (`isLocal: true`) ou sur le serveur. |
| `update` / `updateRow` | `update(req)` | `Promise<Object\|null>` | Met à jour un enregistrement et ses fichiers associés en local (`isLocal: true`) ou sur le serveur. |
| `delete` / `deleteRow` | `delete(req)` | `Promise<Object\|null>` | Supprime des enregistrements et leurs fichiers associés en local (`isLocal: true`) ou sur le serveur. |
| `sync` | `sync(req)` | `Promise<boolean>` | Synchronise les mutations locales (`NJournal`) vers le serveur et récupère les mises à jour distantes (`syncDatas`). |
| `downloadRowFiles` | `downloadRowFiles(row, fileFields)` | `Promise<void>` | Télécharge localement les fichiers manquants référencés par une ligne. |
| `destroy` | `destroy()` | `void` | Libère les ressources et réinitialise les propriétés de l'instance. |

#### Exemple
```javascript
import { NRequest, NTableRequest } from '@nlib/js-backend';

const manager = new NRequest();
manager.registerAction('clients', NTableRequest, {
    table: 'clients',
    primaryKey: 'id',
    isSync: true
});

const clientsReq = manager.getAction('clients');

await clientsReq.insertRow({ data: { id: 1, nom: 'Dupont' }, isLocal: true });
const client = await clientsReq.getRowByPrimaryKey(1);
await clientsReq.sync({ fileFields: ['avatar'] });
```

#### Classe de base NActionRequest

Classe de base de `NTableRequest` pour représenter une action et définir son exécution ou ses accès au gestionnaire et à la base SQL associée.

##### Instanciation et propriété
- `NActionRequest.create({ action = '' } = {})`
- `action: string` : nom de l'action, normalisé en supprimant les espaces périphériques.

##### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `NActionRequest.create` | `static create(options = {})` | `NActionRequest` | Crée et initialise une nouvelle instance `NActionRequest`. |
| `init` | `protected init(options = {})` | `void` | Initialise l'action par défaut après construction. |
| `request` | `request()` | `NRequest\|null` | Retourne le gestionnaire de requêtes associé; l'implémentation de base retourne `null`. |
| `sqlDb` | `sqlDb()` | `NSql\|null` | Retourne la base SQL exposée par le gestionnaire associé. |
| `execute` | `execute(req = {})` | `Promise<any\|null>` | Point d'extension pour exécuter une action. |
| `destroy` | `destroy()` | `void` | Réinitialise l'action et libère les ressources héritées de `NObject`. |

`request()`, `sqlDb()` et `execute()` sont des points d'extension destinés aux classes dérivées; leurs implémentations de base retournent `null`.

#### Exemple
```javascript
import { NActionRequest, NRequest } from '@nlib/js-backend';

class UserAction extends NActionRequest {
    init(options = {}) {
        super.init(options);
        this.manager = options.manager;
    }

    request() {
        return this.manager;
    }

    async execute(req = {}) {
        return { action: this.action, userId: req.userId ?? null };
    }
}

const manager = NRequest.create();
const action = UserAction.create({ action: 'users', manager });
const result = await action.execute({ userId: 7 });
action.destroy();
manager.destroy();
```



---

### 10.3. Classe `NRequest` (`requests/NRequest.js`)

Registre de routage et d'instanciation paresseuse de classes `NActionRequest` associant noms d'actions, classes et options de construction. Hérite de `NObject`.

#### Instanciation
- `NRequest.create(options = {})` (appelle automatiquement `init(options)`)

#### Propriétés (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `actionNames` | `string[]` | Liste des noms d'actions enregistrées. |
| `count` | `number` | Nombre total d'actions enregistrées. |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `NRequest.create` | `static create(options = {})` | `NRequest` | Crée et initialise une nouvelle instance `NRequest`. |
| `init` | `protected init(options = {})` | `void` | Méthode redéfinissable appelée automatiquement après le constructeur via `create()`. |
| `sqlDb` | `sqlDb()` | `NSql\|null` | Retourne la base SQL associée, ou `null`. |
| `registerAction` | `registerAction(action, ActionClass, options = {})` | `this` | Enregistre une classe `NActionRequest` et ses options pour un nom d'action. |
| `unregisterAction` | `unregisterAction(action)` | `boolean` | Retire une action enregistrée du registre et détruit son instance éventuelle. |
| `hasAction` | `hasAction(action)` | `boolean` | Vérifie si une action est enregistrée. |
| `getAction` | `getAction(action)` | `NActionRequest\|null` | Retourne l'instance associée en l'instanciant au premier appel et en liant `request()`. |
| `getActionRegistry` | `getActionRegistry(action)` | `Object\|null\|undefined` | Retourne l'entrée complète du registre pour une action donnée. |
| `execute` | `execute(req = {})` | `Promise<any\|null>` | Route la requête vers l'action cible (`type.action` ou `type.table`), `getJournal` ou `sync`. |
| `getJournal` | `getJournal(req = {})` | `Promise<NRequestJournalResult>` | Récupère les entrées du journal depuis le serveur (`{ type: 'getJournal', id: onlineLatestId }`) et les enregistre dans `NJournal`. |
| `sync` | `sync(action = null)` | `Promise<{ status: boolean }>` | Synchronise une action ou toutes les actions enregistrées ayant `isSync: true`. |
| `destroy` | `destroy()` | `void` | Détruit les instances créées, vide le registre et libère les ressources. |

`getAction()` instancie paresseusement `ActionClass.create(options)` au premier appel et redéfinit `instance.request = () => this`. `getJournal()` attend une réponse serveur `{ status: true, data: [...] }`; son résultat expose `status`, `latestId` et `onlineLatestId`, et ajoute `data` et `count` lorsqu'au moins une entrée est enregistrée.

#### Exemple
```javascript
import { NRequest, NTableRequest } from '@nlib/js-backend';

class AppRequest extends NRequest {
    init() {
        this.registerAction('users', NTableRequest, { table: 'users', primaryKey: 'id', isSync: true });
    }
}

const manager = AppRequest.create();
const user = await manager.execute({
    type: { table: 'users', type: 'getRow' },
    sql: 'SELECT * FROM users WHERE id = :id',
    params: { id: 1 }
});
```

---

### 10.4. Classe `NService` (`requests/NService.js`)

Gestionnaire statique de communication temps réel et périodique qui synchronise un identifiant d'événement entier (`lastId`) entre un serveur distant et l'application cliente.
- **Transport** : sélectionne un unique moteur disponible selon la priorité `'websocket'` → `'sse'` → `'polling'` en mode `'auto'`; un moteur explicitement configuré est essayé seul au démarrage.
- **Identifiants** : accepte un nombre ou une chaîne numérique non négative, normalise la réponse serveur (entier, chaîne numérique ou objet `{ id, lastId }`) et émet `'id'` à réception puis `'change'` si la valeur a changé.
- **Persistance locale** : charge et enregistre `lastId` dans `NIDB` sous la clé `__nservice_last_id__:<serviceId>` lorsque `persistLastId` est activé et IndexedDB est disponible.

#### Propriétés Statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `event` | `NEvent` | Bus d'événements associé à `NService`. |
| `serviceId` | `string` | Identifiant logique du service utilisé pour isoler l'entrée `NIDB`. |
| `url` | `string` | URL du point d'entrée serveur configurée pour ce service. |
| `lastId` | `number` | Dernier identifiant d'événement entier (`int`) reçu du serveur ou transmis par le client. |
| `isRunning` | `boolean` | Indique si le service maintient actuellement un canal d'écoute actif. |
| `activeDriver` | `NServiceDriver\|null` | Nom du moteur de transport en cours d'exécution (`'websocket'`, `'sse'`, `'polling'` ou `null` à l'arrêt). |
| `driver` | `NServiceDriver` | Moteur actif; à l'arrêt, préférence configurée ou premier moteur disponible en mode `'auto'`. |
| `isWebSocketAvailable` | `boolean` | Indique si l'API `WebSocket` est disponible dans l'environnement global. |
| `isSseAvailable` | `boolean` | Indique si l'API `EventSource` (Server-Sent Events) est disponible. |
| `isPollingAvailable` | `boolean` | Indique si `NNetwork` est disponible pour exécuter des requêtes HTTP. |
| `pollingInterval` | `number` | Intervalle temporel en millisecondes entre deux appels HTTP du moteur `'polling'`. |

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `static configure(options = {})` | `typeof NService` | Met à jour `id` (ou `serviceId`), `url`, `driver`, `lastId`, `persistLastId`, `pollingInterval` et `reconnectDelay`; accepte aussi un objet JSON sérialisé. |
| `on` | `static on(eventName, callback)` | `typeof NService` | Abonne un écouteur; `id` et `change` transmettent un nombre, les autres événements un objet `{ driver, lastId }`. |
| `off` | `static off(eventName?, callback?)` | `typeof NService` | Retire l'écouteur indiqué ou les écouteurs de l'événement. |
| `loadLastId` | `static async loadLastId()` | `Promise<number>` | Charge la valeur persistée si la persistance est active et disponible; retourne sinon la valeur en mémoire. |
| `saveLastId` | `static async saveLastId(id = NService.lastId)` | `Promise<boolean>` | Normalise l'identifiant en mémoire et indique si son enregistrement dans `NIDB` a réussi. |
| `resetLastId` | `static async resetLastId(newId = 0)` | `Promise<number>` | Réinitialise `lastId`, tente de le persister et retourne sa valeur normalisée. |
| `start` | `static async start(options = {})` | `Promise<NServiceStartResult>` | Configure le service, charge `lastId` et démarre le transport retenu; retourne `{ ok, driver, lastId }`. |
| `stop` | `static async stop()` | `Promise<boolean>` | Arrête le transport actif et émet `disconnected` s'il était connecté. |
| `send` | `static async send(id = NService.lastId)` | `Promise<boolean>` | Normalise et transmet un identifiant via le transport actif ou HTTP. |
| `refreshId` / `fetchId` | `static async refreshId(customUrl = '')` | `Promise<number\|null>` | Interroge l'URL configurée ou personnalisée avec `?id=<lastId>` et retourne l'identifiant reçu. |
| `destroy` | `static destroy()` | `void` | Arrête le moteur actif, annule les minuteurs, réinitialise l'état et libère les écouteurs. |

#### Exemples d'utilisation
```javascript
import { NService } from '@nlib/js-backend';

NService.on('change', (newId) => {
    console.log('Nouvel identifiant événement serveur :', newId);
});

const state = await NService.start({
    id: 'sync_global',
    url: 'https://api.exemple.com/events',
    pollingInterval: 5000
});
console.log('Connecté via :', state.driver, 'depuis lastId =', state.lastId);

await NService.send(42);
const refreshedId = await NService.refreshId();
console.log('Identifiant actualisé en HTTP :', refreshedId);
await NService.resetLastId(0);
```

---

## 11. Dossier `worker/`

Ce dossier regroupe les outils de calcul parallèle et d'interception réseau/hors-ligne : Web Worker bidirectionnel (`NWorker`) et Service Worker / mode hors-ligne (`NServiceWorker`).

### 11.1. Classe `NWorker` (`worker/NWorker.js`)

Gestionnaire statique d'un Web Worker unique avec protocole de requêtes/réponses par promesses, suivi de progression (`onUpdate`), gestion de timeout, requêtes inverses vers `document.body._nwindow.requestMain` et exécution de repli sur le thread principal lorsque l'API `Worker` n'est pas supportée.

#### Propriétés (Getters statiques)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `isWorkerContext` | `boolean` | Indique si le code s'exécute actuellement dans un Web Worker. |
| `isSupported` | `boolean` | Indique si l'API `Worker` est disponible. |
| `isRunning` | `boolean` | Indique si le Web Worker sous-jacent est actif. |
| `pendingCount` | `number` | Nombre de requêtes actuellement en attente de réponse. |

#### Méthodes statiques (Thread principal & Worker)
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `init` | `init(options = {})` | `Promise<boolean>` | Initialise le Worker depuis `NConfig` (`worker`) et/ou `options` (`{ url, type }`), puis résout après le `ping`. |
| `request` | `request(action, params = {}, onUpdate = null, timeout = null)` | `Promise<any>` | Envoie une action au Worker et attend son résultat (`onUpdate` reçoit les notifications intermédiaires). |
| `terminate` | `terminate()` | `typeof NWorker` | Arrête immédiatement le Web Worker et résout les requêtes en attente avec `WORKER_TERMINATED`. |
| `destroy` | `destroy()` | `void` | Termine le worker et réinitialise les ressources. |
| `register` | `register(action, handler)` | `typeof NWorker` | Enregistre un handler d'action (fonction, objet `{ request }`, classe ou `{ factory }`). |
| `unregister` | `unregister(action)` | `typeof NWorker` | Supprime un handler d'action enregistré. |
| `has` | `has(action)` | `boolean` | Vérifie si une action est enregistrée. |
| `getHandler` | `getHandler(action)` | `Function\|Object\|null` | Récupère (et instancie paresseusement si nécessaire) le handler d'une action. |
| `requestMain` | `requestMain(action, params = {}, onUpdate = null, timeout = null)` | `Promise<any>` | Envoie une requête depuis le Web Worker vers `document.body._nwindow.requestMain` sur le thread principal. |

#### Exemple
```javascript
import { NWorker } from '@nlib/js-backend';

await NWorker.init({ url: '/workers/calc.js' });

const resultat = await NWorker.request(
    'calculLourd',
    { items: [10, 20, 30, 40] },
    (update) => console.log('Progression :', update.result)
);
console.log('Total :', resultat.result);
```

---

### 11.2. Classe `NServiceWorker` (`worker/NServiceWorker.js`)

Utilitaire statique de gestion du mode hors-ligne (Offline), d'interception des requêtes HTTP, de mise en cache (`NCache` / `NFile`), de point d'entrée unique (`entryPoint`) et de repli par **Monkey Patching** (`globalThis.fetch` et `XMLHttpRequest`).

#### Stratégies de cache supportées
- `'cache-first'` : Sert immédiatement depuis `NCache` (ou `NFile`), sinon interroge le réseau et met en cache.
- `'network-first'` : Interroge le réseau en priorité, met à jour le cache, et bascule sur le cache en cas d'échec ou de mode hors-ligne.
- `'stale-while-revalidate'` : Sert immédiatement la version en cache tout en mettant à jour le cache en arrière-plan depuis le réseau.
- `'cache-only'` : Lit exclusivement depuis le cache ou les fichiers locaux (`NFile`).
- `'network-only'` : Passe toujours par le réseau sans utiliser le cache.

#### Propriétés Statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `event` | `NEvent` | Bus d'événements émettant `'enabled'`, `'disabled'`, `'precache'`, `'intercept'` et `'offlineFallback'`. |
| `isNativeSupported` | `boolean` | Indique si `navigator.serviceWorker` est supporté par l'environnement. |
| `isServiceWorkerScope` | `boolean` | Indique si le script tourne à l'intérieur d'un `ServiceWorkerGlobalScope`. |
| `isEnabled` | `boolean` | Indique si le système est activé. |
| `isMonkeyPatched` | `boolean` | Indique si l'interception par Monkey Patching (`fetch` / `XHR`) est active. |
| `mode` | `string` | Mode de fonctionnement actuel (`'native-sw'`, `'worker-scope'`, `'monkey-patch'` ou `'inactive'`). |
| `entryPoint` | `string\|null` | URL ou chemin du point d'entrée HTML servi pour les navigations de pages hors-ligne. |

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `static configure(options = {})` | `typeof NServiceWorker` | Met à jour la configuration (`swUrl`, `scope`, `entryPoint`, `defaultStrategy`, `defaultTtl`, `precache`, `routes`). |
| `setEntryPoint` | `static setEntryPoint(entryPointUrl)` | `typeof NServiceWorker` | Définit le point d'entrée unique des pages (ex: `'/index.html'`) et l'ajoute à la liste de pré-cache. |
| `addRoute` | `static addRoute(route)` | `typeof NServiceWorker` | Ajoute une règle d'interception (`{ match, strategy, ttl, methods, tags }`). |
| `clearRoutes` | `static clearRoutes()` | `typeof NServiceWorker` | Supprime toutes les règles d'interception personnalisées. |
| `enable` | `static async enable(options = {})` | `Promise<Object>` | Active le Service Worker natif (ou le Monkey Patching sauf si `monkeyPatch: false`). Retourne `{ ok, mode, precachedCount, error }`. |
| `disable` | `static async disable(options = {})` | `Promise<boolean>` | Désactive le Monkey Patching et désenregistre le Service Worker si `unregisterNative: true`. |
| `enableMonkeyPatch` | `static enableMonkeyPatch()` | `boolean` | Intercepte `globalThis.fetch` et `XMLHttpRequest`. |
| `disableMonkeyPatch` | `static disableMonkeyPatch()` | `boolean` | Restaure les implémentations natives de `fetch` et `XMLHttpRequest`. |
| `precache` | `static async precache(urls = [], options = {})` | `Promise<number>` | Télécharge et met en cache une liste d'URLs (avec support `ttl` et `forceRefresh`) et retourne le nombre de succès. |
| `handleRequest` | `static async handleRequest(requestOrUrl, init = {})` | `Promise<Response\|Object\|null>` | Résout une requête selon les routes, `NCache`, `NFile` et `entryPoint`. |
| `resolveFileUrl` | `static async resolveFileUrl(urlOrPath, options = {})` | `Promise<string>` | Retourne une Data URL depuis `NCache` / `NFile` (ou l'URL d'origine en repli). |
| `installServiceWorkerListeners` | `static installServiceWorkerListeners()` | `boolean` | Installe les écouteurs `install`, `activate`, `fetch` et `message` dans `sw.js`. |
| `destroy` | `static destroy()` | `void` | Désactive le Monkey Patching et réinitialise l'état de `NServiceWorker`. |

#### Exemple 1 : Activation côté application avec routes et point d'entrée SPA
```javascript
import { NServiceWorker } from '@nlib/js-backend';

NServiceWorker.configure({
    swUrl: '/sw.js',
    entryPoint: '/index.html',
    defaultStrategy: 'network-first',
    precache: [
        '/index.html',
        '/assets/app.js',
        '/assets/styles.css',
        '/assets/logo.png'
    ]
});

NServiceWorker.addRoute({
    match: /\.(png|jpg|jpeg|svg|webp|woff2)$/i,
    strategy: 'cache-first',
    ttl: 7 * 86400
});

const status = await NServiceWorker.enable();
console.log('Mode hors-ligne activé via :', status.mode);

const logoUrl = await NServiceWorker.resolveFileUrl('/assets/logo.png');
```

#### Exemple 2 : Utilisation à l'intérieur du fichier `sw.js`
```javascript
import { NServiceWorker } from '@nlib/js-backend';

NServiceWorker.configure({
    entryPoint: '/index.html',
    defaultStrategy: 'network-first',
    precache: ['/index.html', '/assets/app.js']
});

NServiceWorker.installServiceWorkerListeners();
```

---

## 12. Dossier `language/`

### 12.1. Classe `NLang` (`language/NLang.js`)

Moteur statique d'internationalisation (i18n) basé sur des dictionnaires par langue (`'fr'`, `'en'`, etc.) avec dictionnaire de secours par défaut (`defaults`), interpolation de paramètres et gestion du pluriel (`zero`, `one`, `other`) intégrée dans `get()`.

#### Méthodes statiques principales
- `NLang.init(options = {})` : Initialise la langue active, le dictionnaire par défaut (`defaults`) et les dictionnaires fournis (`languages`).
- `NLang.setDefaults(dictionary)` / `NLang.getDefaults()` : Gère le dictionnaire d'expressions par défaut utilisé en secours.
- `NLang.addLanguage(code, dictionary)` / `NLang.removeLanguage(code)` / `NLang.hasLanguage(code)` / `NLang.getLanguages()`
- `NLang.setLanguage(code)` / `NLang.getLanguage()`
- `NLang.setAvailableLanguages(codes)` / `NLang.getAvailableLanguages()` / `NLang.isLanguageAvailable(code)` / `NLang.resolveAvailableLanguage(code, candidates)` : Gère les langues disponibles; si la langue active est exclue, elle passe à la première langue permise, ou à `fr` si la liste est vide.
- `NLang.get(key, params = {}, optionsOrDefault = {})` : Récupère et interpole une traduction (gère `zero` / `one` / `other` via `params.count`, avec repli sur `defaults` puis sur une expression par défaut; pour `count: 0`, utilise `zero` si présent, sinon `one`).
- `NLang.destroy()` : Libère les dictionnaires en mémoire.

#### Exemple
```javascript
import { NLang } from '@nlib/js-backend';

await NLang.init({
    language: 'fr',
    defaults: {
        welcome: 'Welcome {name}',
        messages: { one: '{count} message', other: '{count} messages' }
    },
    languages: {
        fr: {
            welcome: 'Bonjour {name}',
            messages: { zero: 'Aucun message', one: '{count} message', other: '{count} messages' }
        }
    }
});

console.log(NLang.get('welcome', { name: 'Madi' })); // 'Bonjour Madi'
console.log(NLang.get('messages', { count: 4 })); // '4 messages'
```
