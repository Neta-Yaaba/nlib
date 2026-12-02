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
   - [`NUtil`](#61-classe-nutil-utilsnutiljs)
   - [`NCrypto`](#62-classe-ncrypto-utilsncryptojs)
   - [`NStr`](#63-classe-nstr-utilsnstrjs)
   - [`NNumber`](#64-classe-nnumber-utilsnnumberjs)
   - [`NDate`](#65-classe-ndate-utilsndatejs)
   - [`NAmount`](#66-classe-namount-utilsnamountjs)
   - [`NEmail`](#67-classe-nemail-utilsnemailjs)
   - [`NPhone`](#68-classe-nphone-utilsnphonejs)
   - [`NUrl`](#69-classe-nurl-utilsnurljs)
   - [`NJson`](#610-classe-njson-utilsnjsonjs)
   - [`NPass`](#611-classe-npass-utilsnpassjs)
   - [`NArray`](#612-classe-narray-utilsnarrayjs)
8. [Dossier `database/`](#7-dossier-database)
   - [`NDatabase`](#71-classe-ndatabase-databasendatabasejs)
   - [`NSql`](#72-classe-nsql-databasensqljs)
   - [`NIDB`](#73-classe-nidb-databasenidbjs)
   - [`NStorage`](#74-classe-nstorage-databasenstoragejs)
9. [Dossier `filesystem/`](#8-dossier-filesystem)
   - [`NFile`](#81-classe-nfile-filesystemnfilejs)
   - [`NDirectory`](#82-classe-ndirectory-filesystemndirectoryjs)
10. [Dossier `cache/`](#9-dossier-cache)
    - [`NCache`](#91-classe-ncache-cachencachejs)
11. [Dossier `requests/`](#10-dossier-requests)
    - [`NNetwork`](#101-classe-nnetwork-requestsnnetworkjs)
    - [`NTableRequest`](#102-classe-ntablerequest-requestsntablerequestjs)
    - [`NRequestManager`](#103-classe-nrequestmanager-requestsnrequestmanagerjs)
    - [`NService`](#104-classe-nservice-requestsnservicejs)
    - [`NDataSynchronizer`](#105-classe-ndatasynchronizer-requestsndatasynchronizerjs)
12. [Dossier `worker/`](#11-dossier-worker)
    - [`NWorker`](#111-classe-nworker-workernworkerjs)
    - [`NSW`](#112-classe-nsw-workernswjs)
13. [Dossier `language/`](#12-dossier-language)
    - [`NLanguage`](#121-classe-nlanguage-languagenlanguagejs)

---

## Installation et Importations

Toutes les classes peuvent être importées depuis le point d'entrée principal `@nlib/js-backend` ou depuis leur sous-dossier respectif :

```js
// Importation globale depuis l'index
import {
    NUtil,
    NObject,
    NEvent,
    NLog,
    NConfig,
    NEnv,
    NSys,
    NDatabase,
    NSql,
    NIDB,
    NStorage,
    NFile,
    NDirectory,
    NCache,
    NNetwork,
    NTableRequest,
    NRequestManager,
    NService,
    NDataSynchronizer,
    NWorker,
    NSW,
    NLanguage
} from '@nlib/js-backend';

// Importation ciblée par sous-chemin
import { NUtil } from '@nlib/js-backend/utils/NUtil.js';
import { NSW } from '@nlib/js-backend/worker/NSW.js';
```

---

## 1. Dossier `core/`

Contient le socle orienté objet et le gestionnaire d'événements utilisés par les classes à cycle de vie.

---

### 1.1. Classe `NObject` (`core/NObject.js`)

Classe de base universelle des entités et composants logiques de NLib. Assure la gestion du cycle de vie (`destroy`) et la délégation d'événements via `NEvent`.

#### Constructeur
- `new NObject(options = {})`
  - `options` (`Object`, facultatif) : Options facultatives pour les sous-classes.

#### Propriétés et Getters
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `event` | `NEvent` | Retourne l'instance `NEvent` associée à cet objet. |
| `className` | `string` | Retourne le nom de la classe de l'instance. |
| `isDestroyed` | `boolean` | Indique si l'instance a été détruite. |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `on` | `on(event, callback)` | `this` | Enregistre un écouteur pour l'événement spécifié. |
| `off` | `off(event, callback)` | `this` | Supprime un écouteur spécifique ou tous les écouteurs d'un événement. |
| `emit` | `emit(event, data = null)` | `this` | Émet un événement avec une donnée associée. |
| `hasListener` | `hasListener(event, callback)` | `boolean` | Vérifie si un écouteur est enregistré pour un événement. |
| `listenerCount` | `listenerCount(event)` | `number` | Retourne le nombre d'écouteurs enregistrés pour un événement ou au total. |
| `eventNames` | `eventNames()` | `string[]` | Retourne la liste des noms d'événements ayant au moins un écouteur. |
| `clearEvents` | `clearEvents()` | `this` | Supprime tous les écouteurs d'événements de l'instance. |
| `destroy` | `destroy()` | `void` | Détruit l'instance et supprime ses écouteurs d'événements (émet `'beforeDestroy'`). |
| `toString` | `toString()` | `string` | Retourne une représentation textuelle de l'instance (ex. `"[NObject]"`). |
| `NObject.create` | `static create(options = {})` | `NObject\|null` | Méthode de fabrique créant une instance de la classe sans `new`. |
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
    console.log(`Nettoyage de ${target.className}`);
});

service.connect('Neta');
service.destroy();
```

---

### 1.2. Classe `NEvent` (`core/NEvent.js`)

Gestionnaire d'événements synchrone permettant l'abonnement (`on`), la désinscription (`off`) et l'émission (`emit`).

#### Constructeur
- `new NEvent(target = null)`
  - `target` (`Object|null`) : Cible propriétaire associée aux événements émis.

#### Propriétés et Getters
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `isEmpty` | `boolean` | `true` si aucun écouteur n'est enregistré. |
| `target` | `Object\|null` | Cible propriétaire associée à ce gestionnaire. |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `has` | `has(event)` | `boolean` | Indique si au moins un écouteur est enregistré pour `event`. |
| `hasListener` | `hasListener(event, callback)` | `boolean` | Vérifie si une fonction `callback` précise écoute `event`. |
| `listenerCount` | `listenerCount(event)` | `number` | Retourne le nombre d'écouteurs actifs pour `event` (ou le total si omis). |
| `eventNames` | `eventNames()` | `string[]` | Retourne la liste des noms d'événements écoutés. |
| `on` | `on(event, callback)` | `this` | Enregistre un écouteur sur un événement. |
| `off` | `off(event, callback)` | `this` | Retire un écouteur précis ou tous les écouteurs d'un événement. |
| `emit` | `emit(event, data = null)` | `this` | Déclenche de manière synchrone tous les écouteurs de `event`. |
| `clear` | `clear()` | `this` | Supprime tous les écouteurs de tous les événements. |
| `NEvent.create` | `static create(target = null)` | `NEvent` | Fabrique statique retournant une nouvelle instance `NEvent`. |

#### Exemple d'utilisation
```js
import { NEvent } from '@nlib/js-backend';

const bus = new NEvent();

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
| `has` | `static has(path)` | `boolean` | Vérifie si une clé ou un chemin (`'api.timeout'` ou `['api', 'timeout']`) existe. |
| `get` | `static get(path, fallback = undefined)` | `any` | Récupère la valeur d'une clé. |
| `getString` | `static getString(path, fallback = '')` | `string` | Récupère une valeur convertie en chaîne de caractères. |
| `getNumber` | `static getNumber(path, fallback = 0)` | `number` | Récupère une valeur convertie en nombre fini. |
| `getInt` | `static getInt(path, fallback = 0)` | `number` | Récupère une valeur convertie en entier. |
| `getFloat` | `static getFloat(path, fallback = 0.0)` | `number` | Récupère une valeur convertie en nombre flottant. |
| `getBoolean` | `static getBoolean(path, fallback = false)` | `boolean` | Convertit intelligemment (`true`, `'true'`, `'1'`, `'yes'`, `'oui'`, `'on'`) en booléen. |
| `getArray` | `static getArray(path, fallback = [])` | `Array` | Récupère un tableau. |
| `getObject` | `static getObject(path, fallback = {})` | `Object` | Récupère un sous-objet. |
| `set` | `static set(path, value)` | `typeof NConfig` | Définit une valeur à une clé ou un chemin hiérarchique (si non gelé). |
| `merge` | `static merge(configObject)` | `typeof NConfig` | Fusionne profondément un objet (ou JSON) dans la configuration active. |
| `remove` | `static remove(path)` | `boolean` | Supprime une clé ou sous-section de la configuration. |
| `clear` | `static clear()` | `typeof NConfig` | Vide toutes les valeurs et déverrouille la configuration. |
| `freeze` | `static freeze()` | `typeof NConfig` | Verrouille la configuration contre toute modification ultérieure. |
| `all` | `static all(sectionPath = '')` | `Object` | Retourne une copie profonde des données (ou d'une sous-section). |
| `require` | `static require(requiredPaths = [])` | `boolean` | Vérifie la présence d'une liste de clés obligatoires (tableau ou JSON). |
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

Inspecteur statique de l'environnement d'exécution (plateforme, OS, navigateur, appareil, WebView et préférences système).

#### Propriétés et Getters statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `type` | `'browser'\|'worker'\|'node'\|'unknown'` | Type de contexte d'exécution JS. |
| `isBrowser` | `boolean` | `true` si exécuté dans un navigateur avec DOM (`window` et `document`). |
| `isNode` | `boolean` | `true` si exécuté sous Node.js. |
| `isWorker` | `boolean` | `true` si exécuté dans un Web Worker ou Service Worker. |
| `os` | `'android'\|'harmonyos'\|'ios'\|'windows'\|'macos'\|'linux'\|'unknown'` | Système d'exploitation détecté. |
| `isAndroid` | `boolean` | `true` sur Android. |
| `isHarmonyOS` | `boolean` | `true` sur HarmonyOS. |
| `isIOS` | `boolean` | `true` sur iOS / iPadOS. |
| `isWindows` | `boolean` | `true` sur Windows. |
| `isMacOS` | `boolean` | `true` sur macOS. |
| `isLinux` | `boolean` | `true` sur Linux. |
| `browser` | `'edge'\|'opera'\|'firefox'\|'chrome'\|'safari'\|'unknown'` | Navigateur détecté. |
| `isMobile` | `boolean` | `true` sur smartphone (exclut les tablettes). |
| `isTablet` | `boolean` | `true` sur tablette. |
| `isDesktop` | `boolean` | `true` sur ordinateur de bureau. |
| `isTouch` | `boolean` | `true` si l'écran supporte le tactile. |
| `isWebView` | `boolean` | `true` si exécuté dans un conteneur applicatif natif / WebView (`window.NLibNativeBridge`, `wv`, `WebView`, `ArkWeb`). |
| `isOnline` | `boolean` | `true` si l'appareil est connecté au réseau. |
| `isOffline` | `boolean` | `true` si l'appareil est hors-ligne. |
| `isSecureContext` | `boolean` | `true` si le contexte est sécurisé (HTTPS ou `localhost`). |
| `isDarkMode` | `boolean` | `true` si le thème sombre système est actif (`prefers-color-scheme: dark`). |
| `language` | `string` | Code langue courant (ex: `'fr-FR'`). |
| `timezone` | `string` | Fuseau horaire IANA (ex: `'Africa/Ouagadougou'`, `'Europe/Paris'`). |
| `userAgent` | `string` | Chaîne `User-Agent` brute. |
| `info` | `Object` | Objet récapitulatif complet de toutes les propriétés d'environnement. |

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
| `getBrowserUrl` | `getBrowserUrl()` | `string` | Retourne l'URL courante du navigateur ou `''` hors navigateur. |
| `setBrowserTitle` | `setBrowserTitle(title)` | `Promise<any>\|void` | Met à jour `document.title` (et notifie l'OS natif en WebView via `invokeNative`). |
| `setBrowserUrl` | `setBrowserUrl(url, state = null)` | `Promise<any>\|void` | Remplace l'entrée courante de `window.history` (et notifie l'OS natif en WebView). |
| `pushBrowserUrl` | `pushBrowserUrl(url, state = null)` | `Promise<any>\|void` | Empile une nouvelle entrée dans `window.history` (et notifie l'OS natif en WebView). |
| `browserBack` | `browserBack()` | `Promise<any>\|void` | Effectue un `window.history.back()` ou `invokeNative('finishApp')` en WebView. |
| `openUrl` | `openUrl(url, target = '_blank')` | `Promise<any>\|Window\|null` | Ouvre une URL dans le navigateur système (via `invokeNative` en WebView ou `window.open`). |
| `loadUrl` | `loadUrl(url)` | `Promise<any>\|void` | Charge une URL dans la vue courante (via `invokeNative` en WebView ou `location.assign`). |
| `share` | `share(data = {})` | `Promise<boolean>` | Partage des données via `invokeNative` (WebView), Web Share API ou copie de repli. |
| `watchNetwork` | `watchNetwork(enable = true, callbacks = {})` | `typeof NSys` | Active ou désactive l'écoute des événements réseau (`online`/`offline`). |
| `invokeNative` | `invokeNative(actionOrParams, payloadOrOptions = {})` | `Promise<any>` | Envoie une commande au pont natif OS (ou la relaie via `NWorker.requestMain` depuis un Web Worker). |
| `getSnapshot` | `getSnapshot()` | `Promise<Object>` | Retourne un rapport complet matériel, mémoire, écran, réseau, batterie et stockage. |
| `toJSON` | `toJSON()` | `Object` | Sérialise l'état synchrone de `NSys` en objet JSON. |

#### Exemple d'utilisation
```js
import { NSys, NUtil } from '@nlib/js-backend';

console.log('Cœurs CPU :', NSys.cpuCores);
console.log('Écran :', NSys.screen);

// Mesurer le temps d'exécution d'une fonction
const { result, durationMs } = await NSys.measure('calcul_test', async () => {
    await NUtil.sleep(50);
    return 42;
});
console.log(`Résultat: ${result} en ${durationMs} ms`);

// Vérifier le quota de stockage
const quota = await NSys.getStorageQuota();
console.log('Espace libre :', quota.formattedUsage, '/', quota.formattedQuota);
```

---

## 6. Dossier `utils/`

Regroupe le point d'accès central `NUtil` et les 11 classes utilitaires spécialisées (cryptographie, chaînes, nombres, dates, montants, e-mails, téléphones, URLs, JSON, mots de passe et tableaux).

---

### 6.1. Classe `NUtil` (`utils/NUtil.js`)

Utilitaire statique transversal regroupant les fonctions générales de NLib : identifiants uniques (`uuid`, `uid`), inspection de types, temporisation et contrôle de flux (`sleep`, `setTimeout`, `debounce`, `throttle`, `retry`).

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `uuid` | `static uuid()` | `string` | Génère un identifiant unique universel UUID v4. |
| `isUuid` | `static isUuid(value)` | `boolean` | Vérifie si une chaîne est un UUID valide (versions 1 à 5). |
| `uid` | `static uid(prefix = '', randomLength = 8)` | `string` | Génère un identifiant court horodaté et aléatoire avec préfixe optionnel. |
| `isDefined` | `static isDefined(value)` | `boolean` | Retourne `true` si la valeur n'est ni `null` ni `undefined`. |
| `isEmpty` | `static isEmpty(value)` | `boolean` | Vérifie si une valeur est vide (`null`, `undefined`, `NaN`, chaîne blanche, `[]`, `{}`, `Map`/`Set` vides). |
| `isBoolean` | `static isBoolean(value)` | `boolean` | Vérifie si `value` est un booléen. |
| `toBoolean` | `static toBoolean(value, fallback = false)` | `boolean` | Convertit une valeur (`true`, `1`, `'oui'`, `'vrai'`, etc.) en booléen. |
| `isFunction` | `static isFunction(value)` | `boolean` | Vérifie si `value` est une fonction exécutable. |
| `isPromise` | `static isPromise(value)` | `boolean` | Vérifie si `value` est une `Promise` ou un objet *thenable*. |
| `getType` | `static getType(value)` | `string` | Retourne le type normalisé en minuscules (`'null'`, `'array'`, `'date'`, `'object'`, etc.). |
| `setTimeout` | `static setTimeout(callback, delayOrTarget = 0, ...args)` | `Object` | Planifie l'exécution différée d'une fonction synchronisée sur `Date.now()` (`.cancel()`, `.clear()`). |
| `clearTimeout` | `static clearTimeout(timerOrId)` | `boolean` | Annule un timer créé avec `NUtil.setTimeout`. |
| `sleep` | `static sleep(ms = 0)` | `Promise<void>` | Pause asynchrone de `ms` millisecondes. |
| `debounce` | `static debounce(fn, waitMs = 300)` | `Function` | Retarde l'exécution de `fn` après `waitMs` ms d'inactivité (dotée de `.cancel()`). |
| `throttle` | `static throttle(fn, limitMs = 200)` | `Function` | Limite l'exécution de `fn` à au plus une fois toutes les `limitMs` ms. |
| `retry` | `static retry(fn, options = {})` | `Promise<any>` | Réessaie une fonction asynchrone (`attempts`, `delayMs`, `exponential`, `fallback`). |

#### Exemple d'utilisation
```js
import { NUtil } from '@nlib/js-backend';

const id = NUtil.uuid();
const courtId = NUtil.uid('cmd_');

console.log(NUtil.isEmpty([]));       // true
console.log(NUtil.getType(new Date())); // 'date'
console.log(NUtil.toBoolean('oui'));  // true

const res = await NUtil.retry(async () => 'ok', { attempts: 3, delayMs: 100 });
```

---

### 6.2. Classe `NCrypto` (`utils/NCrypto.js`)

Utilitaire statique d'opérations cryptographiques, de hachage et d'encodage Base64.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isWebCryptoAvailable` | `static isWebCryptoAvailable()` | `boolean` | Vérifie si l'API Web Crypto est disponible dans l'environnement courant. |
| `randomBytes` | `static randomBytes(length = 16)` | `Uint8Array` | Génère un tableau d'octets aléatoires. |
| `bytesToBase64` | `static bytesToBase64(bytes)` | `string` | Convertit un tampon binaire en chaîne Base64. |
| `base64ToBytes` | `static base64ToBytes(base64)` | `Uint8Array` | Décode une chaîne Base64 en tableau d'octets. |
| `encodeBase64` | `static encodeBase64(text)` | `string` | Encode une chaîne UTF-8 en Base64. |
| `decodeBase64` | `static decodeBase64(base64)` | `string` | Décode une chaîne Base64 en texte UTF-8. |
| `sha256` | `static async sha256(data, outputFormat = 'hex')` | `Promise<string\|Uint8Array>` | Calcule l'empreinte SHA-256 d'une donnée. |
| `generateKeyPair` | `static async generateKeyPair(options = {})` | `Promise<CryptoKeyPair\|null>` | Génère une paire de clés asymétriques RSA-OAEP. |
| `exportPublicKeyToPem` | `static async exportPublicKeyToPem(publicKey)` | `Promise<string>` | Exporte une clé publique `CryptoKey` au format PEM SPKI. |
| `importPublicKeyFromPem` | `static async importPublicKeyFromPem(pemKey)` | `Promise<CryptoKey\|null>` | Importe une clé publique RSA-OAEP depuis une chaîne PEM SPKI. |
| `encrypt` | `static async encrypt(data, publicKey = null)` | `Promise<Object>` | Chiffre une donnée à l'aide d'une clé publique RSA. |
| `decrypt` | `static async decrypt(encryptedPayload, privateKey = null)` | `Promise<string>` | Déchiffre une charge produite par `encrypt()` à l'aide d'une clé privée RSA. |
| `encryptSymmetric` | `static async encryptSymmetric(data, secretKey)` | `Promise<Object\|null>` | Chiffre une donnée en AES-256-CBC à partir d'une clé secrète. |
| `decryptSymmetric` | `static async decryptSymmetric(payload, secretKey)` | `Promise<string>` | Déchiffre une charge produite par `encryptSymmetric()`. |
| `encryptLocal` | `static async encryptLocal(data)` | `Promise<string>` | Chiffre localement une donnée en AES-256-GCM. |
| `decryptLocal` | `static async decryptLocal(encryptedData)` | `Promise<string>` | Déchiffre une donnée produite par `encryptLocal()`. |

#### Exemple d'utilisation
```js
import { NCrypto } from '@nlib/js-backend';

// 1. Chiffrement local AES-256-GCM
const jetonLocal = await NCrypto.encryptLocal({ userId: 42, role: 'admin' });
const objetRestaure = JSON.parse(await NCrypto.decryptLocal(jetonLocal));
console.log(objetRestaure); // { userId: 42, role: 'admin' }

// 2. Chiffrement asymétrique / hybride (RSA-OAEP + AES-256-CBC)
const pair = await NCrypto.generateKeyPair({ modulusLength: 2048 });
const pubPem = await NCrypto.exportPublicKeyToPem(pair.publicKey);
const pubKeyImportee = await NCrypto.importPublicKeyFromPem(pubPem);

const messageChiffre = await NCrypto.encrypt('Payload confidentiel', pubKeyImportee);
const messageDechiffre = await NCrypto.decrypt(messageChiffre, pair.privateKey);
console.log(messageDechiffre); // 'Payload confidentiel'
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
| `isEmail` | `static isEmail(text)` | `boolean` | Vérifie si une chaîne correspond à une adresse e-mail valide. |
| `isAlphanumeric` | `static isAlphanumeric(text)` | `boolean` | Vérifie si une chaîne ne contient que des caractères alphanumériques. |
| `indexOf` | `static indexOf(text, search, options = {})` | `number` | Retourne la position de la première ou dernière occurrence (`last`, `fromIndex`, `caseSensitive`, `ignoreAccents`). |
| `toUpper` | `static toUpper(text)` | `string` | Convertit en majuscules. |
| `toLower` | `static toLower(text)` | `string` | Convertit en minuscules. |
| `capitalize` | `static capitalize(text)` | `string` | Met la première lettre en majuscule et le reste en minuscules. |
| `toTitleCase` | `static toTitleCase(text)` | `string` | Met la première lettre de chaque mot en majuscule. |
| `toCamelCase` | `static toCamelCase(text)` | `string` | Convertit en `camelCase`. |
| `toPascalCase` | `static toPascalCase(text)` | `string` | Convertit en `PascalCase`. |
| `toSnakeCase` | `static toSnakeCase(text)` | `string` | Convertit en `snake_case`. |
| `toKebabCase` | `static toKebabCase(text)` | `string` | Convertit en `kebab-case`. |
| `trim` | `static trim(text, chars = null)` | `string` | Retire les espaces ou les caractères `chars` aux extrémités. |
| `cleanSpaces` | `static cleanSpaces(text)` | `string` | Remplace les espaces multiples par un seul espace et retire ceux aux extrémités. |
| `removeAccents` | `static removeAccents(text)` | `string` | Retire tous les accents, ligatures (`œ`, `æ`) et signes diacritiques. |
| `slugify` | `static slugify(text, separator = '-')` | `string` | Convertit un texte en identifiant d'URL normalisé (`slug`). |
| `escapeHtml` | `static escapeHtml(text)` | `string` | Échappe `&`, `<`, `>`, `"`, `'`. |
| `unescapeHtml` | `static unescapeHtml(text)` | `string` | Décode les entités HTML `&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`. |
| `split` | `static split(text, separator = ' ', limit)` | `string[]` | Découpe une chaîne selon un séparateur. |
| `splitAt` | `static splitAt(text, separator, index, defaultValue = null)` | `string\|any` | Découpe et retourne directement l'élément à `index` (supporte les index négatifs comme `-1`). |
| `insertEvery` | `static insertEvery(text, step = 2, separator = ' ', fromEnd = false)` | `string` | Insère `separator` tous les `step` caractères. |
| `truncate` | `static truncate(text, maxLength, suffix = '...')` | `string` | Tronque la chaîne à `maxLength` caractères avec suffixe. |
| `padStart` | `static padStart(text, length, padChar = ' ')` | `string` | Complète la chaîne à gauche. |
| `padEnd` | `static padEnd(text, length, padChar = ' ')` | `string` | Complète la chaîne à droite. |
| `repeat` | `static repeat(text, count)` | `string` | Répète la chaîne `count` fois. |
| `reverse` | `static reverse(text)` | `string` | Inverse l'ordre des caractères Unicode. |
| `replaceAll` | `static replaceAll(text, search, replacement)` | `string` | Remplace toutes les occurrences de `search`. |
| `template` | `static template(text, data = {})` | `string` | Interpole les variables `{cle}` ou `{{cle}}` depuis `data` (objet ou JSON). |
| `mask` | `static mask(text, options = {})` | `string` | Masque une chaîne (`{ visibleStart: 0, visibleEnd: 4, maskChar: '*' }`). |
| `countOccurrences` | `static countOccurrences(text, subString, options = {})` | `number` | Compte le nombre d'occurrences d'une sous-chaîne. |
| `wordCount` | `static wordCount(text)` | `number` | Compte le nombre de mots. |
| `random` | `static random(length = 16, charset)` | `string` | Génère une chaîne aléatoire. |

#### Exemple d'utilisation
```js
import { NStr } from '@nlib/js-backend';

console.log(NStr.slugify('Facture N° 2026 - Édition Spéciale')); // 'facture-n-2026-edition-speciale'
console.log(NStr.equals('Éléphant', 'elephant', { caseSensitive: false, ignoreAccents: true })); // true
console.log(NStr.splitAt('a/b/c/fichier.pdf', '/', -1)); // 'fichier.pdf'
console.log(NStr.template('Bonjour {nom}, solde : {solde}', { nom: 'Ali', solde: '5 000 FCFA' }));
```

---

### 6.4. Classe `NNumber` (`utils/NNumber.js`)

Utilitaire statique de validation, calcul et formatage des nombres.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isNumber` | `static isNumber(value)` | `boolean` | Vérifie si une valeur est un nombre fini. |
| `isNumeric` | `static isNumeric(value)` | `boolean` | Vérifie si une valeur est un nombre ou une chaîne numérique valide. |
| `isInteger` | `static isInteger(value)` | `boolean` | Vérifie si une valeur est un nombre entier. |
| `isFloat` | `static isFloat(value)` | `boolean` | Vérifie si une valeur est un nombre décimal non entier. |
| `isEven` | `static isEven(value)` | `boolean` | Vérifie si un nombre est pair. |
| `isOdd` | `static isOdd(value)` | `boolean` | Vérifie si un nombre est impair. |
| `isPositive` | `static isPositive(value, includeZero = false)` | `boolean` | Vérifie si un nombre est positif. |
| `isNegative` | `static isNegative(value, includeZero = false)` | `boolean` | Vérifie si un nombre est négatif. |
| `isBetween` | `static isBetween(value, min, max, inclusive = true)` | `boolean` | Vérifie si un nombre est compris entre `min` et `max`. |
| `equals` | `static equals(numA, numB, tolerance = 0)` | `boolean` | Compare deux nombres avec une tolérance optionnelle. |
| `toInt` | `static toInt(value, defaultValue = 0, radix = 10)` | `number` | Convertit une valeur en entier, ou retourne `defaultValue` en cas d'échec. |
| `toFloat` | `static toFloat(value, defaultValue = 0)` | `number` | Convertit une valeur en nombre décimal, ou retourne `defaultValue` en cas d'échec. |
| `clamp` | `static clamp(value, min, max)` | `number` | Contraint un nombre dans l'intervalle `[min, max]`. |
| `round` | `static round(value, decimals = 0)` | `number` | Arrondit un nombre au plus proche selon le nombre de décimales. |
| `floor` | `static floor(value, decimals = 0)` | `number` | Arrondit un nombre à l'inférieur selon le nombre de décimales. |
| `ceil` | `static ceil(value, decimals = 0)` | `number` | Arrondit un nombre au supérieur selon le nombre de décimales. |
| `percentage` | `static percentage(part, total, decimals = 2)` | `number` | Calcule le pourcentage de `part` par rapport à `total`. |
| `percentageOf` | `static percentageOf(percent, total, decimals = 2)` | `number` | Calcule la valeur correspondant à `percent` % de `total`. |
| `sum` | `static sum(numbers = [])` | `number` | Calcule la somme des nombres d'un tableau. |
| `average` | `static average(numbers = [], decimals = 2)` | `number` | Calcule la moyenne arithmétique d'un tableau de nombres. |
| `min` | `static min(numbers = [])` | `number\|null` | Retourne la plus petite valeur d'un tableau de nombres. |
| `max` | `static max(numbers = [])` | `number\|null` | Retourne la plus grande valeur d'un tableau de nombres. |
| `randomInt` | `static randomInt(min = 0, max = 100)` | `number` | Génère un entier aléatoire entre `min` et `max` inclus. |
| `randomFloat` | `static randomFloat(min = 0, max = 1, decimals = 2)` | `number` | Génère un nombre décimal aléatoire entre `min` et `max`. |
| `format` | `static format(value, options = {})` | `string` | Formate un nombre avec séparateurs de milliers et décimales. |
| `formatBytes` | `static formatBytes(bytes, decimals = 2)` | `string` | Formate une taille en octets vers une unité lisible (`o`, `Ko`, `Mo`, `Go`, `To`, `Po`). |
| `pad` | `static pad(value, length = 2)` | `string` | Complète un entier avec des zéros en tête jusqu'à la longueur spécifiée. |

#### Exemple d'utilisation
```js
import { NNumber } from '@nlib/js-backend';

console.log(NNumber.toFloat('1250,75'));               // 1250.75
console.log(NNumber.format(1250000.5, { decimals: 2 })); // '1 250 000,50'
console.log(NNumber.percentage(25, 200));              // 12.5
console.log(NNumber.formatBytes(1048576));             // '1 Mo'
```

---

### 6.5. Classe `NDate` (`utils/NDate.js`)

Utilitaire statique de manipulation, comparaison et formatage des dates et heures.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `now` | `static now(format = 'YYYY-MM-DD HH:mm:ss', utc = true)` | `string` | Retourne la date et l'heure actuelles formatées. |
| `nowDate` | `static nowDate(format = 'YYYY-MM-DD', utc = true)` | `string` | Retourne la date actuelle formatée. |
| `nowTime` | `static nowTime(format = 'HH:mm:ss', utc = true)` | `string` | Retourne l'heure actuelle formatée. |
| `timestamp` | `static timestamp(inSeconds = false)` | `number` | Retourne le timestamp actuel en millisecondes ou en secondes. |
| `create` | `static create(year, month = 1, day = 1, hours = 0, minutes = 0, seconds = 0, ms = 0)` | `Date` | Crée une instance `Date` à partir des composants numériques fournis. |
| `toDate` | `static toDate(value)` | `Date\|null` | Convertit une valeur en instance `Date` valide, ou retourne `null`. |
| `isValid` | `static isValid(value)` | `boolean` | Vérifie si une valeur correspond à une date valide. |
| `isLeapYear` | `static isLeapYear(yearOrDate)` | `boolean` | Vérifie si une année ou une date appartient à une année bissextile. |
| `isWeekend` | `static isWeekend(value)` | `boolean` | Vérifie si une date tombe un week-end. |
| `isWeekday` | `static isWeekday(value)` | `boolean` | Vérifie si une date tombe un jour ouvré (lundi à vendredi). |
| `isToday` | `static isToday(value)` | `boolean` | Vérifie si une date correspond à la date d'aujourd'hui. |
| `isPast` | `static isPast(value, reference = new Date())` | `boolean` | Vérifie si une date est antérieure à une date de référence. |
| `isFuture` | `static isFuture(value, reference = new Date())` | `boolean` | Vérifie si une date est postérieure à une date de référence. |
| `equals` | `static equals(dateA, dateB, options = {})` | `boolean` | Vérifie si deux dates sont égales. |
| `isBefore` | `static isBefore(dateA, dateB)` | `boolean` | Vérifie si `dateA` est strictement antérieure à `dateB`. |
| `isAfter` | `static isAfter(dateA, dateB)` | `boolean` | Vérifie si `dateA` est strictement postérieure à `dateB`. |
| `isBetween` | `static isBetween(value, start, end, inclusive = true)` | `boolean` | Vérifie si une date est comprise entre `start` et `end`. |
| `getYear` | `static getYear(value)` | `number\|null` | Retourne l'année d'une date, ou `null` si invalide. |
| `getMonth` | `static getMonth(value)` | `number\|null` | Retourne le numéro du mois (`1` à `12`), ou `null` si invalide. |
| `getDay` | `static getDay(value)` | `number\|null` | Retourne le jour du mois (`1` à `31`), ou `null` si invalide. |
| `getDayOfWeek` | `static getDayOfWeek(value)` | `number\|null` | Retourne le jour de la semaine (`1` = Lundi à `7` = Dimanche), ou `null` si invalide. |
| `getHours` | `static getHours(value)` | `number\|null` | Retourne les heures (`0` à `23`), ou `null` si invalide. |
| `getMinutes` | `static getMinutes(value)` | `number\|null` | Retourne les minutes (`0` à `59`), ou `null` si invalide. |
| `getSeconds` | `static getSeconds(value)` | `number\|null` | Retourne les secondes (`0` à `59`), ou `null` si invalide. |
| `daysInMonth` | `static daysInMonth(yearOrDate, month)` | `number\|null` | Retourne le nombre de jours dans le mois d'une date ou d'un couple `(year, month)`. |
| `addYears` | `static addYears(value, years)` | `Date\|null` | Ajoute ou soustrait un nombre d'années à une date. |
| `addMonths` | `static addMonths(value, months)` | `Date\|null` | Ajoute ou soustrait un nombre de mois à une date. |
| `addDays` | `static addDays(value, days)` | `Date\|null` | Ajoute ou soustrait un nombre de jours à une date. |
| `addHours` | `static addHours(value, hours)` | `Date\|null` | Ajoute ou soustrait un nombre d'heures à une date. |
| `addMinutes` | `static addMinutes(value, minutes)` | `Date\|null` | Ajoute ou soustrait un nombre de minutes à une date. |
| `addSeconds` | `static addSeconds(value, seconds)` | `Date\|null` | Ajoute ou soustrait un nombre de secondes à une date. |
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
| `getAge` | `static getAge(birthDate, referenceDate = new Date())` | `number\|null` | Calcule l'âge en années révolues à partir d'une date de naissance. |
| `format` | `static format(value, pattern = 'YYYY-MM-DD HH:mm:ss')` | `string` | Formate une date selon un modèle (`YYYY`, `YY`, `MM`, `DD`, `HH`, `mm`, `ss`, `SSS`). |
| `toSql` | `static toSql(value = new Date(), includeTime = true)` | `string` | Formate une date au format SQL (`YYYY-MM-DD HH:mm:ss` ou `YYYY-MM-DD`). |
| `toIso` | `static toIso(value = new Date())` | `string` | Formate une date au standard ISO 8601 UTC. |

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

Utilitaire statique de manipulation, calcul et formatage des montants financiers.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(value, options = {})` | `boolean` | Vérifie si une valeur est un montant valide. |
| `parse` | `static parse(value, fallback = 0)` | `number\|null` | Convertit une chaîne monétaire ou un nombre en montant numérique. |
| `equals` | `static equals(amountA, amountB, decimals = 2)` | `boolean` | Compare deux montants à la précision décimale spécifiée. |
| `toMinorUnits` | `static toMinorUnits(amount, decimals = 2)` | `number` | Convertit un montant en sous-unités entières (ex. centimes). |
| `fromMinorUnits` | `static fromMinorUnits(minorUnits, decimals = 2)` | `number` | Convertit un montant exprimé en sous-unités vers l'unité majeure. |
| `add` | `static add(amountA, amountB = 0, decimals = 2)` | `number` | Additionne deux montants ou un tableau de montants. |
| `subtract` | `static subtract(amountA, amountB, decimals = 2)` | `number` | Soustrait `amountB` de `amountA`. |
| `multiply` | `static multiply(amount, factor, decimals = 2)` | `number` | Multiplie un montant par un facteur. |
| `divide` | `static divide(amount, divisor, decimals = 2)` | `number` | Divise un montant par un diviseur non nul. |
| `allocate` | `static allocate(amount, partsOrRatios, decimals = 2)` | `number[]` | Répartit un montant en parts égales ou selon des ratios. |
| `taxAmount` | `static taxAmount(amountHT, taxRate, decimals = 2)` | `number` | Calcule le montant de la taxe sur un montant hors taxe (HT). |
| `addTax` | `static addTax(amountHT, taxRate, decimals = 2)` | `number` | Ajoute une taxe à un montant HT pour obtenir le montant TTC. |
| `extractTax` | `static extractTax(amountTTC, taxRate, decimals = 2)` | `{ ht, tax, ttc }` | Extrait le montant HT et la taxe à partir d'un montant TTC. |
| `applyDiscount` | `static applyDiscount(amount, discountPercent, decimals = 2)` | `number` | Applique un pourcentage de remise sur un montant. |
| `convert` | `static convert(amount, exchangeRate, decimals = 2)` | `number` | Convertit un montant selon un taux de change. |
| `format` | `static format(amount, currency = '', options = {})` | `string` | Formate un montant avec séparateurs et devise optionnelle. |

#### Exemple d'utilisation
```js
import { NAmount } from '@nlib/js-backend';

console.log(NAmount.add(0.1, 0.2));             // 0.3
console.log(NAmount.allocate(100, 3));          // [33.34, 33.33, 33.33]
console.log(NAmount.extractTax(118000, 18, 0)); // { ht: 100000, tax: 18000, ttc: 118000 }
console.log(NAmount.format(75000, 'XOF'));      // '75 000 FCFA'
console.log(NAmount.format(1250.5, 'EUR'));     // '1 250,50 €'
```

---

### 6.7. Classe `NEmail` (`utils/NEmail.js`)

Utilitaire statique de validation, normalisation et traitement des adresses e-mail.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(email)` | `boolean` | Vérifie si une valeur est une adresse e-mail valide. |
| `isFreeProvider` | `static isFreeProvider(email, customProviders = [])` | `boolean` | Vérifie si une adresse e-mail appartient à un fournisseur gratuit. |
| `isBusiness` | `static isBusiness(email)` | `boolean` | Vérifie si une adresse e-mail est une adresse professionnelle. |
| `isDisposable` | `static isDisposable(email, customBlacklist = [])` | `boolean` | Vérifie si une adresse e-mail provient d'un service jetable ou temporaire. |
| `hasDomain` | `static hasDomain(email, allowedDomains, allowSubdomains = false)` | `boolean` | Vérifie si une adresse e-mail appartient à un ou plusieurs domaines autorisés. |
| `normalize` | `static normalize(email, options = {})` | `string` | Normalise une adresse e-mail (`stripPlusTag`, `stripGmailDots`). |
| `equals` | `static equals(emailA, emailB, options = {})` | `boolean` | Compare deux adresses e-mail après normalisation. |
| `parse` | `static parse(email)` | `NEmailParsed\|null` | Décompose une adresse e-mail en ses différents composants. |
| `getLocalPart` | `static getLocalPart(email, stripPlusTag = false)` | `string` | Extrait la partie locale d'une adresse e-mail. |
| `getDomain` | `static getDomain(email)` | `string` | Extrait le nom de domaine d'une adresse e-mail. |
| `getTld` | `static getTld(email)` | `string` | Extrait l'extension de premier niveau (TLD) d'une adresse e-mail. |
| `mask` | `static mask(email, options = {})` | `string` | Masque partiellement une adresse e-mail pour l'affichage. |
| `formatDisplay` | `static formatDisplay(email, displayName = '')` | `string` | Formate une adresse e-mail avec un nom d'affichage optionnel. |
| `extractFromText` | `static extractFromText(text, unique = true)` | `string[]` | Extrait les adresses e-mail valides présentes dans un texte. |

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
| `clean` | `static clean(phone, keepPlus = true)` | `string` | Nettoie un numéro de téléphone en conservant uniquement les chiffres et éventuellement le signe `'+'`. |
| `isValid` | `static isValid(phone, options = {})` | `boolean` | Vérifie si une valeur est un numéro de téléphone valide. |
| `isE164` | `static isE164(phone)` | `boolean` | Vérifie si un numéro est au format international E.164 strict. |
| `toE164` | `static toE164(phone, defaultCountryCode = '', stripLeadingZero = true)` | `string` | Convertit un numéro de téléphone au format E.164. |
| `toNational` | `static toNational(phone, countryCode = '', nationalPrefix = '')` | `string` | Extrait le numéro national en retirant l'indicatif pays. |
| `equals` | `static equals(phoneA, phoneB, defaultCountryCode = '')` | `boolean` | Compare deux numéros de téléphone après normalisation. |
| `format` | `static format(phone, options = {})` | `string` | Formate un numéro de téléphone par groupes de chiffres. |
| `mask` | `static mask(phone, options = {})` | `string` | Masque partiellement un numéro de téléphone pour l'affichage. |
| `toTelUri` | `static toTelUri(phone, scheme = 'tel')` | `string` | Génère un lien URI `tel:` ou `sms:` à partir d'un numéro de téléphone. |
| `toWhatsAppUrl` | `static toWhatsAppUrl(phone, message = '')` | `string` | Génère une URL WhatsApp (`https://wa.me/...`) avec un message optionnel. |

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
| `isValid` | `static isValid(url, options = {})` | `boolean` | Vérifie la validité d'une URL (`allowedProtocols`, `allowRelative`, `requireTld`). |
| `isHttps` | `static isHttps(url)` | `boolean` | Vérifie si le protocole est `https:` ou `wss:`. |
| `isAbsolute` | `static isAbsolute(url)` | `boolean` | Vérifie si l'URL possède un schéma explicite (`https://...`). |
| `isRelative` | `static isRelative(url)` | `boolean` | Vérifie si la chaîne est un chemin relatif (`'/api/v1'`). |
| `isSameOrigin` | `static isSameOrigin(urlA, urlB)` | `boolean` | Vérifie si deux URLs partagent la même origine (`protocol + hostname + port`). |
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
| `encodeId` | `static encodeId(idOrValue, salt = 'nlib-url-key')` | `string` | Obfusque un identifiant avec somme de contrôle liée à `salt`. |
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
| `isPlainObject` | `static isPlainObject(value)` | `boolean` | Vérifie si une valeur est un objet simple (`{}`). |
| `isEmpty` | `static isEmpty(value)` | `boolean` | Vérifie si un objet, un tableau ou une chaîne JSON est vide. |
| `size` | `static size(value, path)` | `number` | Retourne le nombre de clés ou d'éléments d'une structure JSON, éventuellement à un chemin donné. |
| `count` | `static count(value, path)` | `number` | Alias de `size()` retournant le nombre de clés ou d'éléments d'une structure JSON. |
| `parse` | `static parse(value, fallback = null, reviver)` | `any` | Décode une chaîne JSON, ou retourne la valeur directement si elle est déjà un objet. |
| `stringify` | `static stringify(value, options = {})` | `string` | Sérialise une valeur JavaScript en chaîne JSON. |
| `prettify` | `static prettify(value, indent = 2)` | `string` | Formate une valeur ou chaîne JSON avec indentation. |
| `minify` | `static minify(value)` | `string` | Minifie une valeur ou chaîne JSON sur une seule ligne. |
| `clone` | `static clone(value)` | `any` | Crée une copie profonde d'une valeur JSON. |
| `equals` | `static equals(a, b)` | `boolean` | Compare deux structures ou chaînes JSON en profondeur. |
| `merge` | `static merge(...objects)` | `Object` | Fusionne profondément plusieurs objets dans un nouvel objet. |
| `get` | `static get(data, path, fallback = undefined)` | `any` | Lit une valeur dans un objet, un tableau ou une chaîne JSON par clé ou chemin. |
| `getNumber` | `static getNumber(data, path, fallback = 0)` | `number\|null` | Lit une valeur à un chemin donné et la convertit en nombre fini. |
| `getInt` | `static getInt(data, path, fallback = 0)` | `number\|null` | Lit une valeur à un chemin donné et la convertit en entier. |
| `getFloat` | `static getFloat(data, path, fallback = 0.0)` | `number\|null` | Lit une valeur à un chemin donné et la convertit en nombre décimal. |
| `getString` | `static getString(data, path, fallback = '')` | `string` | Lit une valeur à un chemin donné et la retourne sous forme de chaîne. |
| `getBoolean` | `static getBoolean(data, path, fallback = false)` | `boolean` | Lit une valeur à un chemin donné et la convertit en booléen. |
| `getFunction` | `static getFunction(data, path, fallback = null)` | `Function\|null` | Lit une valeur à un chemin donné et la retourne si c'est une fonction. |
| `getArray` | `static getArray(data, path, fallback = [])` | `Array` | Lit une valeur à un chemin donné et retourne un tableau. |
| `getObject` | `static getObject(data, path, fallback = {})` | `Object\|null` | Lit une valeur à un chemin donné et retourne un objet simple. |
| `has` | `static has(data, path)` | `boolean` | Vérifie si une clé, un index ou un chemin existe dans une structure JSON. |
| `set` | `static set(data, path, value)` | `Object\|Array` | Définit une valeur à une clé, un index ou un chemin dans un objet ou un tableau. |
| `remove` | `static remove(data, path)` | `boolean` | Supprime une propriété ou un élément à une clé, un index ou un chemin. |
| `pick` | `static pick(obj, keys = [])` | `Object` | Extrait un nouvel objet ne contenant que les clés spécifiées. |
| `omit` | `static omit(obj, keysToOmit = [])` | `Object` | Retourne une copie de l'objet sans les clés spécifiées. |
| `flatten` | `static flatten(obj, separator = '.', prefix = '')` | `Object<string, any>` | Aplatit un objet imbriqué en un objet à un seul niveau. |
| `unflatten` | `static unflatten(flatObj, separator = '.')` | `Object` | Reconstruit un objet imbriqué à partir d'un objet aplati. |
| `forEach` | `static forEach(data, callback)` | `boolean` | Parcourt les entrées d'un tableau, d'un objet ou d'une chaîne JSON. |

#### Exemple d'utilisation
```js
import { NJson } from '@nlib/js-backend';

const doc = { utilisateurs: [{ id: 1, nom: 'Alice', secret: 'xyz' }] };

console.log(NJson.getString(doc, ['utilisateurs', 0, 'nom'])); // 'Alice'
NJson.set(doc, ['utilisateurs', 0, 'actif'], true);
console.log(NJson.omit(doc.utilisateurs[0], ['secret']));      // { id: 1, nom: 'Alice', actif: true }
```

---

### 6.11. Classe `NPass` (`utils/NPass.js`)

Utilitaire statique de validation, génération et hachage de mots de passe et codes PIN.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isValid` | `static isValid(password, options = {})` | `boolean` | Vérifie si un mot de passe respecte les règles de sécurité spécifiées. |
| `evaluate` | `static evaluate(password, options = {})` | `{ score, level, entropy, isValid, missingRules }` | Évalue la robustesse d'un mot de passe et retourne son score, son niveau, son entropie et les règles manquantes. |
| `calculateEntropy` | `static calculateEntropy(password)` | `number` | Calcule l'entropie en bits d'un mot de passe. |
| `isCommon` | `static isCommon(password)` | `boolean` | Vérifie si un mot de passe fait partie des mots de passe courants connus. |
| `generate` | `static generate(length = 16, options = {})` | `string` | Génère un mot de passe aléatoire selon les options fournies. |
| `generatePin` | `static generatePin(length = 6)` | `string` | Génère un code PIN ou OTP numérique. |
| `hash` | `static async hash(password, options = {})` | `Promise<string>` | Hache un mot de passe en PBKDF2-HMAC-SHA256 avec sel. |
| `verify` | `static async verify(plainPassword, storedHash)` | `Promise<boolean>` | Vérifie si un mot de passe correspond à une empreinte générée par `hash()`. |
| `timingSafeEquals` | `static timingSafeEquals(a, b)` | `boolean` | Compare deux chaînes en temps constant. |

#### Exemple d'utilisation
```js
import { NPass } from '@nlib/js-backend';

const motDePasse = NPass.generate(16);
console.log(NPass.evaluate(motDePasse)); // { score: 100, level: 'very-strong', ... }

const empreinte = await NPass.hash(motDePasse);
const estValide = await NPass.verify(motDePasse, empreinte);
console.log(estValide); // true
```

---

### 6.12. Classe `NArray` (`utils/NArray.js`)

Utilitaire statique de gestion, transformation et filtrage de tableaux.

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `isArray` | `static isArray(value)` | `boolean` | Vérifie si une valeur est un tableau. |
| `isEmpty` | `static isEmpty(list)` | `boolean` | Vérifie si un tableau est vide ou invalide. |
| `size` | `static size(list, predicate)` | `number` | Retourne le nombre d'éléments d'un tableau, avec prédicat optionnel. |
| `count` | `static count(list, predicate)` | `number` | Alias de `size()` retournant le nombre d'éléments d'un tableau. |
| `toArray` | `static toArray(value)` | `Array` | Convertit une valeur en tableau. |
| `equals` | `static equals(listA, listB, ignoreOrder = false)` | `boolean` | Compare deux tableaux élément par élément. |
| `contains` | `static contains(list, target, key)` | `boolean` | Vérifie si un tableau contient une valeur ou un objet correspondant à une clé. |
| `get` | `static get(list, index, fallback = undefined)` | `any` | Retourne l'élément situé à l'index spécifié, ou `fallback` s'il est hors limites. |
| `first` | `static first(list, count = 1)` | `any\|Array` | Retourne le premier élément ou les `count` premiers éléments d'un tableau. |
| `last` | `static last(list, count = 1)` | `any\|Array` | Retourne le dernier élément ou les `count` derniers éléments d'un tableau. |
| `insertAt` | `static insertAt(list, index, ...items)` | `Array` | Insère un ou plusieurs éléments à l'index spécifié dans une copie du tableau. |
| `removeAt` | `static removeAt(list, index)` | `Array` | Supprime l'élément situé à l'index spécifié dans une copie du tableau. |
| `removeValue` | `static removeValue(list, valueToRemove, key)` | `Array` | Supprime toutes les occurrences d'une valeur ou d'un objet correspondant à une clé. |
| `compact` | `static compact(list, removeFalsy = false)` | `Array` | Supprime les valeurs vides d'un tableau (`null`, `undefined`, `NaN`, `''`). |
| `unique` | `static unique(list, key)` | `Array` | Élimine les doublons d'un tableau, éventuellement selon une clé ou une fonction. |
| `flatten` | `static flatten(list, depth = Infinity)` | `Array` | Aplatit un tableau imbriqué jusqu'à la profondeur spécifiée. |
| `pluck` | `static pluck(list, key)` | `Array` | Extrait les valeurs d'une propriété donnée sur chaque objet d'un tableau. |
| `groupBy` | `static groupBy(list, keyOrFn)` | `Object<string, Array>` | Regroupe les éléments d'un tableau selon une clé ou une fonction. |
| `keyBy` | `static keyBy(list, key)` | `Object<string, Object>` | Indexe un tableau d'objets dans un dictionnaire selon une clé. |
| `sortBy` | `static sortBy(list, keyOrFn = null, order = 'asc')` | `Array` | Retourne une copie triée d'un tableau selon une clé ou une fonction. |
| `chunk` | `static chunk(list, size = 2)` | `Array<Array>` | Découpe un tableau en lots de taille `size`. |
| `paginate` | `static paginate(list, page = 1, perPage = 10)` | `NPaginatedResult` | Pagine un tableau et retourne les données de la page avec les métadonnées associées. |
| `shuffle` | `static shuffle(list)` | `Array` | Retourne une copie mélangée aléatoirement d'un tableau. |
| `sample` | `static sample(list, count = 1)` | `any\|Array` | Tire aléatoirement un ou plusieurs éléments d'un tableau. |
| `intersection` | `static intersection(listA, listB)` | `Array` | Retourne les éléments communs à `listA` et `listB`. |
| `difference` | `static difference(listA, listB)` | `Array` | Retourne les éléments présents dans `listA` et absents de `listB`. |
| `union` | `static union(...lists)` | `Array` | Fusionne plusieurs tableaux en supprimant les doublons. |
| `range` | `static range(start, end, step = 1)` | `number[]` | Génère une séquence de nombres de `start` à `end` selon un pas `step`. |

#### Exemple d'utilisation
```js
import { NArray } from '@nlib/js-backend';

const produits = [
    { id: 1, cat: 'Boisson', prix: 500 },
    { id: 2, cat: 'Snack', prix: 1200 },
    { id: 3, cat: 'Boisson', prix: 800 }
];

console.log(NArray.groupBy(produits, 'cat'));
console.log(NArray.sortBy(produits, 'prix', 'desc'));
console.log(NArray.paginate(produits, 1, 2));
```


---

## 7. Dossier `database/`

Ce dossier regroupe les moteurs de persistance locaux : une façade unifiée (`NDatabase`), une base relationnelle SQLite (`NSql`), une base NoSQL orientée objets (`NIndexedDB`) et un gestionnaire clé-valeur synchrone (`NStorage`).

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

Moteur statique de base de données relationnelle SQLite fonctionnant aussi bien via le pont natif qu'en WebAssembly (`sql.js`) dans le navigateur.

#### Prérequis `sql.js` (mode WebAssembly)
Pour que `NSql` fonctionne avec `sql.js` (hors pont natif) :
1. **Exposer `initSqlJs` globalement** (`globalThis.initSqlJs`, `window.initSqlJs` ou `self.initSqlJs`) :
   - Via balise `<script src="/file/sqljs/sql-wasm.js"></script>` dans le navigateur, ou
   - Via import ES / bundler : `import initSqlJs from 'sql.js'; globalThis.initSqlJs = initSqlJs;`.
2. **Fournir le binaire `sql-wasm.wasm`** et indiquer son emplacement via `NConfig` (`sql.wasmPath`) avant d'appeler `await NSql.init()` :
   - Chemin direct vers le fichier `.wasm` (ex. `'/assets/sql-wasm.wasm'`),
   - Chemin de dossier contenant `sql-wasm.wasm` (ex. `'/assets/sqljs'`),
   - Ou fonction `locateFile(filename)` personnalisée.

#### Propriétés (Getters statiques)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `name` | `string` | Nom de la base SQLite. |
| `isInitialized` | `boolean` | Indique si le moteur SQLite est initialisé. |
| `isOpen` | `boolean` | Indique si la base est ouverte et prête à recevoir des requêtes. |
| `isNative` | `boolean` | Indique si les requêtes sont déléguées au moteur SQLite natif. |
| `rawDatabase` | `Object\|null` | Instance interne de la base `sql.js` (en mode WebAssembly). |
| `event` | `NEvent` | Bus d'événements émettant `'change'`, `'insert'`, `'update'`, `'delete'`, `'createTable'`, `'insert:<table>'`, `'<table>:change'`, etc. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `init` | `init()` | `Promise<boolean>` | Initialise SQLite depuis `NConfig` (`sql.name`, `sql.wasmPath`, `sql.dbBase64Data`, `sql.dbBaseData`, `sql.dbStructure`). |
| `close` | `close()` | `boolean` | Ferme la base de données SQLite. |
| `saveToIndexedDB` | `saveToIndexedDB()` | `Promise<{ ok: boolean, error?: string }>` | Sauvegarde l'état binaire courant de la base dans `NIDB`. |
| `loadFromIndexedDB` | `loadFromIndexedDB()` | `Promise<Uint8Array\|null>` | Charge les données binaires SQLite persistées dans `NIDB`. |
| `createTable` | `createTable(tableName, sqlCreateTable)` | `Promise<boolean>` | Exécute une instruction `CREATE TABLE IF NOT EXISTS`. |
| `createTables` | `createTables(dbStructure)` | `Promise<boolean>` | Crée plusieurs tables à partir d'un objet `{ tableName: sqlCreate }`. |
| `query` | `query(sql, params = [])` | `Promise<any>` | Exécute n'importe quelle requête SQL (`SELECT` retourne les lignes, autres retournent un booléen). |
| `execute` | `execute(sql, params = [])` | `Promise<boolean>` | Exécute une commande SQL d'écriture (`INSERT`, `UPDATE`, `DELETE`, `DDL`). |
| `select` | `select(sql, params = [])` | `Promise<Array<Object>>` | Exécute un `SELECT` et retourne un tableau d'objets `{ colonne: valeur }`. |
| `selectOne` | `selectOne(sql, params = [])` | `Promise<Object\|null>` | Retourne uniquement la première ligne du résultat ou `null`. |
| `selectAll` | `selectAll(tableName)` | `Promise<Array<Object>>` | Retourne toutes les lignes de la table spécifiée. |
| `selectAsList` | `selectAsList(sql, params = [])` | `Promise<Array<Array>>` | Exécute un `SELECT` et retourne les lignes sous forme de tableaux de valeurs. |
| `countRows` | `countRows(tableName)` | `Promise<number>` | Retourne le nombre total de lignes d'une table (`COUNT(*)`). |
| `insert` | `insert(tableName, data)` | `Promise<string\|number\|boolean\|null>` | Insère un objet ou un tableau d'objets (génère automatiquement la clé primaire si absente). |
| `update` | `update(tableName, data, condition, params = [])` | `Promise<boolean>` | Met à jour les lignes correspondant à `condition` avec les champs de `data`. |
| `delete` | `delete(tableName, condition, params = [])` | `Promise<boolean>` | Supprime les lignes correspondant à `condition`. |
| `transaction` | `transaction(callback)` | `Promise<boolean>` | Exécute `callback(this)` à l'intérieur d'une transaction atomique (`BEGIN` / `COMMIT` / `ROLLBACK`). |
| `getTableFields` | `getTableFields(tableName)` | `Promise<Array<string>>` | Retourne la liste des noms de colonnes d'une table (`PRAGMA table_info`). |
| `getPrimaryKey` | `getPrimaryKey(tableName)` | `Promise<Object\|null>` | Retourne les métadonnées de la clé primaire (`{ name, type, isAutoIncrement }`). |
| `getNextId` | `getNextId(tableName)` | `Promise<number>` | Calcule le prochain identifiant numérique (`MAX(pk) + 1`). |
| `generatePrimaryKeyValue` | `generatePrimaryKeyValue(tableName)` | `Promise<string\|number\|null>` | Génère une valeur de clé primaire adaptée au type de la colonne (entier ou chaîne). |
| `getDbStruct` | `getDbStruct()` | `Promise<Object>` | Retourne la structure complète des tables et colonnes de la base. |
| `export` | `export()` | `Uint8Array\|null` | Exporte la base SQLite en mémoire sous forme de tableau d'octets. |
| `exportBase64` | `exportBase64()` | `string` | Exporte la base SQLite sous forme de chaîne Base64. |
| `clear` | `clear()` | `Promise<boolean>` | Vide toutes les tables utilisateur de la base. |
| `deleteDb` | `deleteDb()` | `Promise<boolean>` | Supprime ou réinitialise complètement la base de données. |
| `buildSearchClause` | `buildSearchClause(queryText, fields)` | `{ where, order, params }\|null` | Construit une clause SQL `WHERE` / `ORDER BY` paramétrée pour la recherche textuelle pondérée. |
| `buildLimitClause` | `buildLimitClause(limit, offset = 0)` | `string` | Construit une clause SQL `LIMIT` / `OFFSET` pour la pagination. |

#### Exemple
```javascript
import { NUtil } from '@nlib/js-backend';

const sql = NUtil.db.sql;
await sql.init();

await sql.createTable('products', `
    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        price REAL DEFAULT 0
    )
`);

// Écouter les insertions sur la table 'products'
sql.event.on('insert:products', ({ data }) => {
    console.log('Produit inséré :', data);
});

// Insertion simple et en lot
await sql.insert('products', { title: 'Clavier mécanique', price: 89.99 });
await sql.insert('products', [
    { title: 'Souris sans fil', price: 39.50 },
    { title: 'Écran 27 pouces', price: 249.00 }
]);

// Sélection avec paramètres préparés
const chers = await sql.select('SELECT * FROM products WHERE price > ?', [50]);
const unProduit = await sql.selectOne('SELECT * FROM products WHERE id = ?', [1]);

// Mise à jour et suppression
await sql.update('products', { price: 79.99 }, 'id = ?', [1]);
await sql.delete('products', 'price < ?', [40]);
```

---

### 7.3. Classe `NIDB` (`database/NIDB.js`)

Moteur NoSQL statique asynchrone basé sur IndexedDB avec magasin unique `ntable(id, data)` et chiffrement local optionnel via `NCrypto.encryptLocal()` / `NCrypto.decryptLocal()` (AES-256-GCM).

#### Configuration
- Via `NConfig` : `NConfig.configure({ idb: { name: 'mon_app_db', version: 1 } })`

#### Propriétés (Getters statiques)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `name` | `string` | Nom résolu de la base IndexedDB (`NConfig.getString(['idb', 'name'])`). |
| `version` | `number` | Version actuelle de la base (`NConfig.getInt(['idb', 'version'], 1)`). |
| `isAvailable` | `boolean` | Indique si l'API `indexedDB` est disponible dans l'environnement. |
| `isOpen` | `boolean` | Indique si la connexion à la base IndexedDB est ouverte. |

#### Méthodes statiques
Toutes les opérations retournent un objet normalisé `{ ok, data, error, code }`.

| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `open` | `open()` | `Promise<NIDBResponse>` | Ouvre la base IndexedDB et crée le magasin `ntable(id, data)`. |
| `close` | `close()` | `NIDBResponse` | Ferme la connexion IndexedDB active. |
| `deleteDatabase` | `deleteDatabase()` | `Promise<NIDBResponse>` | Supprime complètement la base IndexedDB du navigateur. |
| `destroy` | `destroy()` | `void` | Ferme la connexion active de `NIDB`. |
| `add` | `add(id, data, options = {})` | `Promise<NIDBResponse>` | Insère un nouvel enregistrement `{ id, data }` dans `ntable` (échoue si `id` existe déjà). |
| `put` | `put(id, data, options = {})` | `Promise<NIDBResponse>` | Insère ou met à jour `{ id, data }` dans `ntable` (`{ encryptKey, encryptData }`). |
| `putMany` | `putMany(items = [], options = {})` | `Promise<NIDBResponse>` | Insère ou met à jour plusieurs entrées `{ id, data }` en une seule transaction. |
| `get` | `get(id, options = {})` | `Promise<NIDBResponse>` | Récupère et déchiffre la donnée `data` associée à `id`. |
| `getAll` | `getAll(query, count)` | `Promise<NIDBResponse>` | Récupère et déchiffre tous les enregistrements `{ id, data }` de `ntable`. |
| `getAllKeys` | `getAllKeys(query, count)` | `Promise<NIDBResponse>` | Récupère toutes les clés `id` de `ntable`. |
| `count` | `count(query)` | `Promise<NIDBResponse>` | Retourne le nombre d'enregistrements contenus dans `ntable`. |
| `delete` | `delete(id, options = {})` | `Promise<NIDBResponse>` | Supprime un enregistrement par sa clé `id`. |
| `deleteMany` | `deleteMany(keys, options = {})` | `Promise<NIDBResponse>` | Supprime plusieurs clés en une seule transaction. |
| `clear` | `clear()` | `Promise<NIDBResponse>` | Vide tous les enregistrements de `ntable`. |
| `cursor` | `cursor(callback, options = {})` | `Promise<NIDBResponse>` | Parcourt `ntable` via curseur (`callback(data, id, cursor)`). |

#### Exemple
```javascript
import { NIDB, NConfig } from '@nlib/js-backend';

NConfig.configure({
    idb: { name: 'secure_db', version: 1 }
});

await NIDB.put('sess_01', { token: 'xyz-987', role: 'admin' }, { encryptKey: true, encryptData: true });
const session = await NIDB.get('sess_01', { encryptKey: true });
console.log(session.data); // { token: 'xyz-987', role: 'admin' }
```

---

### 7.4. Classe `NStorage` (`database/NStorage.js`)

Gestionnaire statique de stockage synchrone clé-valeur (`localStorage`, `sessionStorage` ou repli mémoire `'memory'`) supportant l'expiration automatique (TTL), le préfixage des clés et l'isolation par contexte applicatif (`context`, `withContext()`).

#### Configuration
- Le préfixe et le contexte sont lus dynamiquement depuis `NConfig` (`name` → `prefix`, `context` → `context`).
- Le pilote est résolu automatiquement dans l'ordre : `localStorage`, puis `sessionStorage`, puis `memory`.
- Le TTL est défini au moment de chaque appel à `set(key, value, ttl = 0)`.

#### Propriétés (Getters statiques)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'localStorage'\|'sessionStorage'\|'memory'\|null` | Pilote de stockage actuellement actif. |
| `isAvailable` | `boolean` | Indique si le stockage est opérationnel. |
| `prefix` | `string` | Préfixe technique dérivé de `NConfig.getString('name', '')`. |
| `context` | `string` | Contexte applicatif dérivé de `NConfig.getString('context', '')`. |
| `length` | `number` | Nombre d'entrées appartenant au préfixe et au contexte actuels. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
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
| `keys` | `keys()` | `Array<string>` | Liste toutes les clés du contexte courant. |
| `clear` | `clear()` | `boolean` | Supprime uniquement les entrées du préfixe et contexte actuels. |
| `toObject` | `toObject()` | `Object<string, any>` | Exporte toutes les entrées actives du contexte sous forme d'objet. |
| `destroy` | `destroy()` | `void` | Réinitialise le pilote et le stockage mémoire. |

#### Exemple
```javascript
import { NConfig, NStorage } from '@nlib/js-backend';

NConfig.configure({ name: 'my_pos', context: 'admin' });
NStorage.set('user_theme', { mode: 'dark', contrast: 'high' }, 3600);

const theme = NStorage.getJson('user_theme', { mode: 'light' });
console.log(theme.mode); // 'dark'
console.log(NStorage.keys()); // ['user_theme']
NStorage.remove('user_theme');
```

---

## 8. Dossier `filesystem/`

Ce dossier fournit une abstraction complète du système de fichiers (`NFile` et `NDirectory`) sélectionnant automatiquement le meilleur moteur disponible :
1. `'native'` : pont natif de l'application hôte (`NUtil.sys.invokeNative`).
2. `'fs'` : Origin Private File System (OPFS via `navigator.storage.getDirectory()`).
3. `'idb'` : stockage virtuel dans `NIndexedDB`.

### 8.1. Classe `NFile` (`filesystem/NFile.js`)

Gestionnaire statique de lecture, écriture, conversion et manipulation de fichiers.

#### Propriétés statiques (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `string` | Moteur actif sélectionné (`'native'`, `'fs'` ou `'idb'`). |
| `isNativeAvailable` | `boolean` | Indique si le système de fichiers natif est disponible. |
| `isFsApiAvailable` | `boolean` | Indique si l'API OPFS du navigateur est disponible. |

#### Méthodes d'analyse de chemins et conversions
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `normalizePath` | `normalizePath(path = '')` | `string` | Normalise un chemin (slashes `/`, résolution des `.` et `..`). |
| `joinPath` | `joinPath(...segments)` | `string` | Concatène et normalise plusieurs segments de chemin. |
| `splitPath` | `splitPath(path)` | `Object` | Décompose un chemin en `{ fullPath, dir, fileName, baseName, ext, extWithDot }`. |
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
| `stat` / `info` | `stat(path, options = {})` | `Promise<Object\|null>` | Retourne les métadonnées (`{ path, name, size, mimeType, createdAt, updatedAt, driver }`). |
| `write` | `write(path, data, options = {})` | `Promise<boolean>` | Écrit des données dans un fichier (crée les dossiers parents si nécessaire). |
| `writeText` | `writeText(path, text = '', options = {})` | `Promise<boolean>` | Écrit une chaîne de caractères UTF-8 dans un fichier. |
| `writeJson` | `writeJson(path, value, options = {})` | `Promise<boolean>` | Sérialise et écrit un objet JSON dans un fichier. |
| `writeBytes` | `writeBytes(path, bytes, options = {})` | `Promise<boolean>` | Écrit des octets (`Uint8Array` / `ArrayBuffer`) dans un fichier. |
| `writeBase64` | `writeBase64(path, base64OrDataUrl, options = {})` | `Promise<boolean>` | Décode une chaîne Base64/DataURL et l'écrit dans un fichier. |
| `append` | `append(path, data, options = {})` | `Promise<boolean>` | Ajoute des données à la fin d'un fichier existant (ou le crée). |
| `read` / `readBytes` | `read(path, options = {})` | `Promise<Uint8Array\|null>` | Lit le contenu binaire brut d'un fichier. |
| `readText` | `readText(path, options = {})` | `Promise<string\|null>` | Lit le contenu d'un fichier sous forme de texte. |
| `readJson` | `readJson(path, options = {})` | `Promise<any>` | Lit et parse un fichier JSON (retourne `options.defaultValue` si invalide). |
| `readBase64` | `readBase64(path, options = {})` | `Promise<string\|null>` | Lit un fichier et retourne son contenu en Base64. |
| `readDataUrl` | `readDataUrl(path, options = {})` | `Promise<string\|null>` | Lit un fichier et retourne son contenu sous forme de Data URL. |
| `readBlob` | `readBlob(path, options = {})` | `Promise<Blob\|null>` | Lit un fichier et retourne une instance `Blob`. |
| `delete` / `remove` | `delete(path, options = {})` | `Promise<boolean>` | Supprime un fichier. |
| `copy` | `copy(sourcePath, destinationPath, options = {})` | `Promise<boolean>` | Copie un fichier vers un nouvel emplacement (`overwrite: true` par défaut). |
| `move` | `move(sourcePath, destinationPath, options = {})` | `Promise<boolean>` | Déplace un fichier vers un nouvel emplacement. |
| `rename` | `rename(path, newFileName, options = {})` | `Promise<boolean>` | Renomme un fichier dans son dossier actuel. |
| `checksum` | `checksum(path, options = {})` | `Promise<string\|null>` | Calcule l'empreinte cryptographique (`SHA-256` par défaut) du fichier. |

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
console.log(info.size, hash);
```

---

### 8.2. Classe `NDir` (`filesystem/NDir.js`)

Gestionnaire statique de l'arborescence des répertoires (création, parcours, recherche, copie, taille).

#### Propriétés statiques (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `string` | Moteur actif sélectionné (`'native'`, `'fs'` ou `'idb'`). |
| `isNativeAvailable` | `boolean` | Indique si le système de fichiers natif est disponible. |
| `isFsApiAvailable` | `boolean` | Indique si l'API OPFS du navigateur est disponible. |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `normalizePath` | `normalizePath(path = '')` | `string` | Normalise le chemin d'un dossier. |
| `joinPath` | `joinPath(...segments)` | `string` | Concatène plusieurs segments de chemin. |
| `getName` | `getName(path)` | `string` | Retourne le nom du dossier final. |
| `getParent` | `getParent(path)` | `string` | Retourne le chemin du dossier parent. |
| `exists` | `exists(path = '', options = {})` | `Promise<boolean>` | Vérifie si un dossier existe. |
| `create` / `mkdir` / `ensure` | `create(path, options = {})` | `Promise<Object>` | Crée un dossier ainsi que tous ses dossiers parents (`recursive: true`). |
| `stat` / `info` | `stat(path = '', options = {})` | `Promise<Object>` | Retourne les informations du dossier (`{ ok, data }`). |
| `list` | `list(path = '', options = {})` | `Promise<Object>` | Liste les entrées du dossier (`options.recursive = true` pour tout parcourir). |
| `listFiles` | `listFiles(path = '', options = {})` | `Promise<Array<Object>>` | Liste uniquement les fichiers contenus dans le dossier. |
| `listDirectories` | `listDirectories(path = '', options = {})` | `Promise<Array<Object>>` | Liste uniquement les sous-dossiers. |
| `tree` | `tree(path = '', options = {})` | `Promise<Object>` | Génère une structure arborescente complète avec `children`. |
| `find` | `find(path = '', criteria = {})` | `Promise<Array<Object>>` | Recherche des entrées selon `{ query, extension, type, filter }`. |
| `size` | `size(path = '', options = {})` | `Promise<number>` | Calcule la taille totale en octets de tous les fichiers du dossier. |
| `clear` | `clear(path, options = {})` | `Promise<Object>` | Vide le contenu d'un dossier sans supprimer le dossier lui-même. |
| `delete` / `rmdir` | `delete(path, options = {})` | `Promise<Object>` | Supprime un dossier (`recursive: true` par défaut). |
| `copy` | `copy(sourcePath, destinationPath, options = {})` | `Promise<Object>` | Copie récursivement un dossier et tous ses fichiers vers une destination. |
| `move` | `move(sourcePath, destinationPath, options = {})` | `Promise<Object>` | Déplace un dossier et son contenu vers une nouvelle destination. |
| `rename` | `rename(path, newDirectoryName, options = {})` | `Promise<Object>` | Renomme un dossier dans son répertoire parent. |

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

Système statique de mise en cache unifié utilisant un seul moteur actif selon la priorité suivante :
1. `'native'` : pont natif (`type: ['app', 'cache', action]`).
2. `'caches'` : API `CacheStorage` du navigateur / Service Worker (`caches.open`).
3. `'idb'` : base `NIndexedDB`.
4. `'store'` : stockage `NStorage` (`localStorage`).
5. `'memory'` : cache LRU en mémoire vive.

#### Configuration & Propriétés statiques
- `NCache.configure({ maxMemoryEntries = 500, defaultTtl = 0, defaultNamespace = 'default', cacheStorageName = 'nlib-cache-v1' })`

| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `string` | Moteur unique utilisé (`'native'`, `'caches'`, `'idb'`, `'store'` ou `'memory'`). |
| `isNativeAvailable` | `boolean` | Indique si le moteur natif est disponible. |
| `isCacheStorageAvailable` | `boolean` | Indique si l'API `CacheStorage` est disponible. |
| `isIdbAvailable` | `boolean` | Indique si `NIndexedDB` est disponible. |
| `isStoreAvailable` | `boolean` | Indique si `NStorage` est disponible. |
| `stats` | `Object` | Statistiques d'utilisation (`{ driver, hits, misses, totalRequests, hitRate }`). |

#### Méthodes statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `configure(options = {})` | `void` | Configure les paramètres globaux par défaut de `NCache`. |
| `set` | `set(key, value, options = {})` | `Promise<boolean>` | Met en cache une valeur (options : `{ ttl, namespace, tags, mimeType, driver }`). |
| `get` | `get(key, options = {})` | `Promise<any>` | Récupère une valeur en cache (retourne `options.fallback` si absente ou expirée). |
| `has` | `has(key, options = {})` | `Promise<boolean>` | Vérifie si une entrée valide existe dans le cache. |
| `remember` / `getOrSet` | `remember(key, ttlOrOptions, factoryFn)` | `Promise<any>` | Retourne la valeur en cache si elle existe, sinon exécute `factoryFn()`, met le résultat en cache et le retourne. |
| `delete` / `remove` | `delete(key, options = {})` | `Promise<boolean>` | Supprime une entrée du cache. |
| `clearByTag` | `clearByTag(tag, options = {})` | `Promise<number>` | Supprime toutes les entrées associées à un tag et retourne le nombre d'éléments supprimés. |
| `prune` | `prune(options = {})` | `Promise<number>` | Supprime toutes les entrées dont le TTL a expiré. |
| `keys` | `keys(options = {})` | `Promise<Array<string>>` | Liste toutes les clés actives d'un `namespace`. |
| `clear` | `clear(options = {})` | `Promise<boolean>` | Vide toutes les entrées d'un `namespace` (ou tout le cache si `namespace` est omis). |
| `putResponse` | `putResponse(url, responseOrData, options = {})` | `Promise<boolean>` | Met en cache une `Response` HTTP ou des données associées à une URL. |
| `matchUrl` | `matchUrl(url, options = {})` | `Promise<any>` | Recherche une réponse mise en cache pour une URL (`format: 'response'` pour obtenir une `Response`). |
| `cacheUrl` | `cacheUrl(url, options = {})` | `Promise<any>` | Récupère une URL sur le réseau (ou sert le cache si déjà présent) et l'enregistre. |
| `deleteUrl` | `deleteUrl(url, options = {})` | `Promise<boolean>` | Supprime une URL mise en cache. |
| `cacheFile` | `cacheFile(keyOrPath, data, options = {})` | `Promise<boolean>` | Met en cache un fichier binaire, texte ou `Blob` avec son type MIME. |
| `getFile` | `getFile(keyOrPath, options = {})` | `Promise<any>` | Récupère un fichier du cache au format souhaité (`format: 'bytes' \| 'text' \| 'base64' \| 'dataUrl' \| 'blob'`). |

#### Exemple
```javascript
import { NCache } from '@nlib/js-backend';

// Mise en cache avec tags et TTL de 5 minutes (300s)
await NCache.set('profil_42', { id: 42, nom: 'Jean' }, {
    ttl: 300,
    tags: ['utilisateurs', 'equipe_a']
});

// Patron remember (calcule uniquement en cas de cache miss)
const stats = await NCache.remember('dashboard_stats', 60, async () => {
    return { ventes: 128, visiteurs: 4500 };
});

// Invalidation par tag
await NCache.clearByTag('equipe_a');
```

---

## 10. Dossier `requests/`

Ce dossier gère les communications réseau HTTP/WebSocket chiffrées (`NNetwork`), la synchronisation entre tables SQLite locales et serveur distant (`NTableRequest`), ainsi que l'orchestration multi-tables (`NRequestManager`).

### 10.1. Classe `NNetwork` (`requests/NNetwork.js`)

Gestionnaire statique de requêtes HTTP (`fetch`, `XMLHttpRequest` et pont natif OS) intégrant le chiffrement client-serveur via `NCrypto` (hybride asymétrique `RSA-OAEP` + `AES-256-CBC` ou asymétrique `RSA-OAEP`) avec sauvegarde automatique des clés chiffrées localement dans `NIndexedDB`.

#### Configuration & Propriétés statiques
- `NNetwork.configure({ driver, baseUrl, timeout, headers, encrypt, authUrl, modulusLength, cryptoHash })`

| Propriété | Type | Description |
| :--- | :--- | :--- |
| `driver` | `'auto'\|'fetch'\|'xhr'\|'native'` | Moteur de transport HTTP actif. |
| `baseUrl` | `string\|null` | URL de base préfixée aux requêtes relatives. |
| `CHUNK_SIZE` | `number` | Taille standard maximale d'un chunk (1 Mo). |

#### Méthodes cryptographiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `requestAuthentication` | `requestAuthentication(url = null, options = {})` | `Promise<Object\|boolean>` | Négocie l'échange de clés publiques RSA client ↔ serveur. |
| `generateClientKeyPair` | `generateClientKeyPair(options = {})` | `Promise<CryptoKeyPair\|null>` | Génère une paire de clés RSA client (`CryptoKey`) et la persiste dans IndexedDB. |
| `setServerPublicKey` | `setServerPublicKey(publicKey)` | `Promise<boolean>` | Définit la clé publique RSA du serveur (`CryptoKey` ou PEM converti en `CryptoKey`). |
| `setClientKeyPair` | `setClientKeyPair(publicKey, privateKey)` | `Promise<boolean>` | Configure la paire de clés RSA du client (`privateKey` en `CryptoKey`). |
| `encryptPayload` | `encryptPayload(data, options = {})` | `Promise<Object>` | Chiffre une charge utile avec la clé publique serveur (`NCrypto.encrypt`). |
| `decryptPayload` | `decryptPayload(encryptedPayload, options = {})` | `Promise<string>` | Déchiffre une charge utile reçue du serveur (`NCrypto.decrypt`). |
| `hasServerPublicKey` | `hasServerPublicKey()` | `boolean` | Indique si la clé publique serveur (`CryptoKey`) est chargée. |
| `getServerPublicKey` | `getServerPublicKey()` | `CryptoKey\|null` | Retourne la clé publique serveur (`CryptoKey`). |
| `getClientKeyPair` | `getClientKeyPair()` | `Promise<CryptoKeyPair\|null>` | Retourne la paire de clés RSA du client (`CryptoKey`). |
| `clearCryptoSession` | `clearCryptoSession()` | `Promise<void>` | Efface les clés en mémoire et dans IndexedDB. |

#### Méthodes HTTP et transferts de fichiers
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `configure(options = {})` | `void` | Configure les paramètres globaux par défaut de `NNetwork`. |
| `request` | `request(url, options = {})` | `Promise<Object>` | Exécute une requête HTTP complète et retourne `{ ok, status, statusText, headers, data }`. |
| `get` | `get(url, options = {})` | `Promise<Object>` | Exécute une requête `GET`. |
| `post` | `post(url, body, options = {})` | `Promise<Object>` | Exécute une requête `POST` (chiffre automatiquement si `options.encrypt` est actif). |
| `put` | `put(url, body, options = {})` | `Promise<Object>` | Exécute une requête `PUT`. |
| `patch` | `patch(url, body, options = {})` | `Promise<Object>` | Exécute une requête `PATCH`. |
| `delete` | `delete(url, options = {})` | `Promise<Object>` | Exécute une requête `DELETE`. |
| `head` | `head(url, options = {})` | `Promise<Object>` | Exécute une requête `HEAD`. |
| `getFileInfo` / `getFilesInfo` | `getFileInfo(url, options = {})` | `Promise<Object>` | Récupère les métadonnées d'un ou plusieurs fichiers distants. |
| `downloadFile` / `downloadFiles` | `downloadFile(url, options = {})` | `Promise<Object>` | Télécharge un ou plusieurs fichiers (direct ou par tranches de 1 Mo max). |
| `uploadFile` / `uploadFiles` | `uploadFile(url, file, options = {})` | `Promise<Object>` | Téléverse un ou plusieurs fichiers (direct ou par tranches de 1 Mo max). |

#### Exemple
```javascript
import { NNetwork } from '@nlib/js-backend';

NNetwork.configure({ baseUrl: 'https://api.exemple.com', timeout: 15000 });
await NNetwork.requestAuthentication('/auth');

const res = await NNetwork.post('/orders', { item: 'Laptop', qty: 1 }, { encrypt: true });
if (res.ok) {
    console.log('Réponse déchiffrée :', res.data);
}
```

---

### 10.2. Classe `NTableRequest` (`requests/NTableRequest.js`)

Gestionnaire de requêtes de données sur une table SQLite locale (`NSql`) avec appels réseau distants (`NNetwork` / `NRequestManager`) et synchronisation bidirectionnelle optionnelle via `NDataSynchronizer` (`sync` / `enableSync`). Hérite de `NObject`.

#### Constructeur
- `new NTableRequest({ request = null, table = '', primaryKey = 'id', db = null, sync = false, synchronizer = null } = {})`

#### Propriétés (Getters / Setters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `table` | `string` | Nom de la table SQLite ciblée (lecture/écriture). |
| `primaryKey` | `string` | Nom de la colonne clé primaire (`'id'` par défaut, lecture/écriture). |
| `request` | `NRequestManager\|null` | Gestionnaire parent associé (lecture/écriture). |
| `db` | `any` | Instance de base de données utilisée (`{ sql: NSql, idb: NIDB, store: NStorage }` par défaut). |
| `syncEnabled` | `boolean` | Indique si la synchronisation via `NDataSynchronizer` est activée. |
| `synchronizer` | `NDataSynchronizer\|null` | Instance `NDataSynchronizer` associée (partagée avec `request` ou locale). |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `execute` | `execute(req = {})` | `Promise<any>` | Exécute une opération polymorphe (`'GET'`, `'GETS'`, `'INSERT'`, `'UPDATE'`, `'DELETE'`). |
| `get` / `getData` | `get(req = {})` | `Promise<Object\|null>` | Sélectionne un enregistrement local ou distant. |
| `getDataByPrimaryKey` | `getDataByPrimaryKey(value)` | `Promise<Object\|null>` | Sélectionne un enregistrement par clé primaire. |
| `gets` / `getDatas` | `gets(req = {})` | `Promise<Object>` | Sélectionne une liste d'enregistrements (`{ dataList, countAll, totalRows, updated }`). |
| `insert` / `insertData` | `insert(req = {})` | `Promise<Object\|null>` | Insère localement (`n_local = 2`), enregistre l'opération dans l'outbox si `sync` est actif, puis synchronise. |
| `update` / `updateData` | `update(req = {})` | `Promise<number>` | Met à jour localement (`n_local = 3`), suit les lignes modifiées si `sync` est actif, puis synchronise. |
| `delete` / `deleteData` | `delete(req = {})` | `Promise<number>` | Supprime localement, suit les suppressions si `sync` est actif, puis synchronise. |
| `enableSync` | `enableSync(config = {})` | `this` | Active la synchronisation `NDataSynchronizer` pour cette table et attache les écouteurs `'apply'` et `'confirmed'`. |
| `disableSync` | `disableSync()` | `this` | Désactive la synchronisation `NDataSynchronizer` et désenregistre la collection. |
| `syncDatas` | `syncDatas(options = {})` | `Promise<boolean>` | Lance la synchronisation bidirectionnelle de la table (délègue à `NDataSynchronizer` si activé). |
| `destroy` | `destroy()` | `void` | Désactive la synchronisation et libère les ressources de l'instance. |

#### Exemple
```javascript
import { NRequestManager, NTableRequest, NNetwork } from '@nlib/js-backend';

const manager = new NRequestManager({
    synchronizer: { network: NNetwork }
});

const clientsReq = new NTableRequest({
    request: manager,
    table: 'clients',
    primaryKey: 'id',
    sync: {
        endpoint: '/sync/clients',
        conflictStrategy: 'serverWins'
    }
});
manager.addTableRequest('clients', clientsReq);

await clientsReq.insert({ data: { id: 1, nom: 'Dupont', version: 0 } });
await clientsReq.syncDatas();
```

---

### 10.3. Classe `NRequestManager` (`requests/NRequestManager.js`)

Registre centralisant plusieurs instances de `NTableRequest` et portant une instance de `NDataSynchronizer` partagée pour orchestrer et synchroniser les tables d'une application. Hérite de `NObject`.

#### Constructeur
- `new NRequestManager({ tables = {}, synchronizer } = {})`

#### Propriétés (Getters)
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `tableNames` | `string[]` | Liste des noms de tables enregistrées. |
| `count` | `number` | Nombre total de tables enregistrées. |
| `synchronizer` | `NDataSynchronizer\|null` | Instance centralisée de `NDataSynchronizer`. |

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `addTableRequest` | `addTableRequest(tableName, tableRequest)` | `NTableRequest\|null` | Enregistre ou remplace une instance `NTableRequest` et lui rattache le gestionnaire. |
| `hasTableRequest` | `hasTableRequest(tableName)` | `boolean` | Vérifie si une table est enregistrée. |
| `getTableRequest` | `getTableRequest(tableName)` | `NTableRequest\|null` | Récupère l'instance `NTableRequest` d'une table ou la crée automatiquement liée au gestionnaire. |
| `removeTableRequest` | `removeTableRequest(tableName)` | `boolean` | Retire une table du gestionnaire. |
| `clear` | `clear()` | `void` | Vide le registre de toutes ses tables. |
| `execute` | `execute(req = {})` | `Promise<any>` | Route l'exécution d'une requête vers le `NTableRequest` correspondant. |
| `sync` | `sync(tableName = null, options = {})` | `Promise<Object>` | Lance la synchronisation via `synchronizer.sync(tableName, options)`. |
| `destroy` | `destroy()` | `void` | Vide le registre des `NTableRequest` et libère les ressources. |

#### Exemple
```javascript
import { NRequestManager, NTableRequest } from '@nlib/js-backend';

const manager = new NRequestManager({
    synchronizer: { autoSync: { enabled: true, onOnline: true } }
});

const usersTable = manager.getTableRequest('users');
usersTable.enableSync({ endpoint: '/sync/users' });

// Synchroniser toutes les tables actives
const report = await manager.sync();
console.log(report.ok, report.results);
```

---

### 10.4. Classe `NService` (`requests/NService.js`)

Gestionnaire statique de communication temps réel et périodique permettant de synchroniser un identifiant d'événement entier (`lastId`, `int`) entre un serveur distant et l'application cliente.
- **Sélection et exécution d'un moteur d'écoute unique** selon la chaîne de priorité : `'native'` -> `'websocket'` -> `'sse'` -> `'polling'`.
- **Synchronisation d'identifiants entiers (`int`)** : normalise la réponse serveur (entier, chaîne numérique ou structure JSON `{ id, lastId }`), met à jour `lastId` et émet les événements `'id'` et `'change'`.
- **Persistance locale IndexedDB** : enregistre et restaure l'identifiant entier `lastId` dans `NIndexedDB.instance` sous la clé dédiée au service (`__nservice_last_id__:<serviceId>`).

#### Propriétés Statiques
| Propriété | Type | Description |
| :--- | :--- | :--- |
| `event` | `NEvent` | Bus d'événements associé à `NService`. |
| `serviceId` | `string` | Identifiant logique du service utilisé pour isoler les événements natifs et l'entrée IndexedDB. |
| `url` | `string` | URL du point d'entrée serveur configurée pour ce service. |
| `lastId` | `number` | Dernier identifiant d'événement entier (`int`) reçu du serveur ou transmis par le client. |
| `isRunning` | `boolean` | Indique si le service maintient actuellement un canal d'écoute actif. |
| `activeDriver` | `string\|null` | Nom du moteur de transport en cours d'exécution (`'native'`, `'websocket'`, `'sse'`, `'polling'` ou `null` à l'arrêt). |
| `driver` | `string` | Moteur de transport actif ou moteur résolu selon l'ordre de priorité. |
| `isNativeAvailable` | `boolean` | Indique si l'environnement expose le conteneur natif (`NEnv.isWebView`). |
| `isWebSocketAvailable` | `boolean` | Indique si l'API `WebSocket` est disponible dans l'environnement global. |
| `isSseAvailable` | `boolean` | Indique si l'API `EventSource` (Server-Sent Events) est disponible. |
| `isPollingAvailable` | `boolean` | Indique si `NNetwork` est disponible pour exécuter des requêtes HTTP. |
| `pollingInterval` | `number` | Intervalle temporel en millisecondes entre deux appels HTTP du moteur `'polling'`. |

#### Méthodes Statiques
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `configure` | `static configure(options = {})` | `typeof NService` | Met à jour dynamiquement les paramètres (`id`, `url`, `driver`, `lastId`, `persistLastId`, `pollingInterval`, `reconnectDelay`). |
| `on` / `off` | `static on(eventName, callback)` | `typeof NService` | Gère les abonnements aux événements (`'id'`, `'change'`, `'connected'`, `'disconnected'`, `'error'`). |
| `loadLastId` | `static async loadLastId()` | `Promise<number>` | Lit `lastId` stocké dans `NIndexedDB.instance` pour ce service. |
| `saveLastId` | `static async saveLastId(id = NService.lastId)` | `Promise<boolean>` | Met à jour `lastId` en mémoire et l'enregistre dans `NIndexedDB.instance`. |
| `resetLastId` | `static async resetLastId(newId = 0)` | `Promise<number>` | Réinitialise `lastId` à la valeur entière spécifiée et met à jour `NIndexedDB.instance`. |
| `start` | `static async start(options = {})` | `Promise<Object>` | Charge `lastId` depuis `NIndexedDB` et démarre un unique moteur d'écoute. Retourne `{ ok, driver, lastId }`. |
| `stop` | `static async stop()` | `Promise<boolean>` | Arrête le moteur d'écoute actif, ferme la connexion ouverte et émet `'disconnected'`. |
| `send` | `static async send(id = NService.lastId)` | `Promise<boolean>` | Envoie un identifiant entier (`int`) au serveur via le moteur actif. |
| `refreshId` / `fetchId` | `static async refreshId(customUrl = '')` | `Promise<number\|null>` | Exécute une requête HTTP `GET` avec `?id=<lastId>` et met à jour `lastId`. |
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

### 10.5. Classe `NDataSynchronizer` (`requests/NDataSynchronizer.js`)

Moteur événementiel générique de synchronisation bidirectionnelle (Push / Pull) offline-first entre le client et un serveur distant via `NNetwork`. Hérite de `NObject`.

#### Constructeur
- `new NDataSynchronizer({ network = NNetwork, metaDb, metaDbName = 'nlib_sync_meta', retry, protocol, autoSync })`

#### Méthodes
| Méthode | Signature | Retour | Description |
| :--- | :--- | :--- | :--- |
| `register` | `register(collectionId, config)` | `boolean` | Enregistre et valide une collection (`endpoint`, `conflictStrategy`, `batchSize`, `pullLimit`). |
| `unregister` | `unregister(collectionId)` | `boolean` | Retire une collection du registre. |
| `configureAutoSync` | `configureAutoSync(autoSyncOptions = {})` | `this` | Met à jour la configuration du déclenchement automatique. |
| `trackChange` | `trackChange(collectionId, action, recordOrKey, options = {})` | `Promise<Object\|null>` | Enregistre une modification locale (`'create'`, `'update'`, `'delete'`) dans la file persistante. |
| `sync` / `push` / `pull` | `sync(collectionId = null, options = {})` | `Promise<Object>` | Exécute la synchronisation bidirectionnelle, Push ou Pull (sans concurrence sur une même collection). |
| `pause` / `resume` / `stop` | `pause(collectionId = null)` | `this` / `Promise<Object>` | Met en pause, reprend ou interrompt la synchronisation sans perdre les opérations en attente. |
| `getStatus` / `getCollectionStatus` | `getStatus()` | `Object` | Retourne les états et compteurs (`pendingCount`, `sentCount`, `receivedCount`, `confirmedCount`, `conflictCount`, `errorCount`). |
| `resolveConflict` | `resolveConflict(conflictId, resolution)` | `Promise<boolean>` | Résout un conflit manuel (`'serverWins'`, `'clientWins'` ou objet fusionné). |
| `on` / `off` | `on(eventName, callback)` | `this` | Écoute/détache les événements (`'start'`, `'progress'`, `'push'`, `'confirmed'`, `'pull'`, `'apply'`, `'conflict'`, `'error'`, `'complete'`, `'pause'`, `'resume'`). |
| `destroy` | `destroy()` | `void` | Arrête les synchronisations, détache les déclencheurs et libère les ressources. |

#### Exemple
```javascript
import { NDataSynchronizer } from '@nlib/js-backend';

const sync = new NDataSynchronizer({ network: myNetwork });
sync.register('clients', { endpoint: 'https://api.exemple.com/sync/clients' });

sync.on('apply', async ({ collection, action, recordId, record }) => {
    // Persister dans votre base locale (NIndexedDB, NSql, etc.)
});

await sync.trackChange('clients', 'create', { id: 'c1', nom: 'Dupont', version: 0 });
await sync.sync();
```

---

## 11. Dossier `worker/`

Ce dossier regroupe les outils de calcul parallèle et d'interception réseau/hors-ligne : Web Worker bidirectionnel (`NWorker`) et Service Worker / mode hors-ligne (`NSW`).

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

### 11.2. Classe `NSW` (`worker/NSW.js`)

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
| `configure` | `static configure(options = {})` | `typeof NSW` | Met à jour la configuration (`swUrl`, `scope`, `entryPoint`, `defaultStrategy`, `defaultTtl`, `precache`, `routes`). |
| `setEntryPoint` | `static setEntryPoint(entryPointUrl)` | `typeof NSW` | Définit le point d'entrée unique des pages (ex: `'/index.html'`) et l'ajoute à la liste de pré-cache. |
| `addRoute` | `static addRoute(route)` | `typeof NSW` | Ajoute une règle d'interception (`{ match, strategy, ttl, methods, tags }`). |
| `clearRoutes` | `static clearRoutes()` | `typeof NSW` | Supprime toutes les règles d'interception personnalisées. |
| `enable` | `static async enable(options = {})` | `Promise<Object>` | Active le Service Worker natif (ou Monkey Patching si indisponible ou `forceMonkeyPatch: true`). Retourne `{ ok, mode, precachedCount, error }`. |
| `disable` | `static async disable(options = {})` | `Promise<boolean>` | Désactive le Monkey Patching et désenregistre le Service Worker si `unregisterNative: true`. |
| `enableMonkeyPatch` | `static enableMonkeyPatch()` | `boolean` | Intercepte `globalThis.fetch` et `XMLHttpRequest`. |
| `disableMonkeyPatch` | `static disableMonkeyPatch()` | `boolean` | Restaure les implémentations natives de `fetch` et `XMLHttpRequest`. |
| `precache` | `static async precache(urls = [], options = {})` | `Promise<number>` | Télécharge et met en cache une liste d'URLs et retourne le nombre de succès. |
| `handleRequest` | `static async handleRequest(requestOrUrl, init = {})` | `Promise<Response\|Object\|null>` | Résout une requête selon les routes, `NCache`, `NFile` et `entryPoint`. |
| `resolveFileUrl` | `static async resolveFileUrl(urlOrPath, options = {})` | `Promise<string>` | Retourne une Data URL depuis `NCache` / `NFile` (ou l'URL d'origine en repli). |
| `installServiceWorkerListeners` | `static installServiceWorkerListeners()` | `boolean` | Installe les écouteurs `install`, `activate`, `fetch` et `message` dans `sw.js`. |
| `destroy` | `static destroy()` | `void` | Désactive le Monkey Patching et réinitialise l'état de `NSW`. |

#### Exemple 1 : Activation côté application avec routes et point d'entrée SPA
```javascript
import { NSW } from '@nlib/js-backend';

NSW.configure({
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

NSW.addRoute({
    match: /\.(png|jpg|jpeg|svg|webp|woff2)$/i,
    strategy: 'cache-first',
    ttl: 7 * 86400
});

const status = await NSW.enable();
console.log('Mode hors-ligne activé via :', status.mode);

const logoUrl = await NSW.resolveFileUrl('/assets/logo.png');
```

#### Exemple 2 : Utilisation à l'intérieur du fichier `sw.js`
```javascript
import { NSW } from '@nlib/js-backend';

NSW.configure({
    entryPoint: '/index.html',
    defaultStrategy: 'network-first',
    precache: ['/index.html', '/assets/app.js']
});

NSW.installServiceWorkerListeners();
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
- `NLang.get(key, params = {}, optionsOrDefault = {})` : Récupère et interpole une traduction (gère `zero` / `one` / `other` via `params.count`, avec repli sur `defaults` puis sur une expression par défaut).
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
