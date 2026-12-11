/**
 * @file index.js
 * @package @nlib/js-backend
 * @description Point d'entrée public du package `@nlib/js-backend` : ré-exporte toutes les classes
 * de la fondation logique headless de NLib (core, utils, config, system, environment, worker, requests, database).
 */

// Core
export { NObject } from './core/NObject.js';
export { NEvent } from './core/NEvent.js';

// Log & Journalisation
export { NLog } from './log/NLog.js';

// Utils
export { NStr } from './utils/NStr.js';
export { NNumber } from './utils/NNumber.js';
export { NDate } from './utils/NDate.js';
export { NAmount } from './utils/NAmount.js';
export { NEmail } from './utils/NEmail.js';
export { NPhone } from './utils/NPhone.js';
export { NCrypto } from './utils/NCrypto.js';
export { NUrl } from './utils/NUrl.js';
export { NJson } from './utils/NJson.js';
export { NPassword } from './utils/NPassword.js';
export { NArray } from './utils/NArray.js';

// Config, système & environnement
export { NConfig } from './config/NConfig.js';
export { NSys } from './system/NSys.js';
export { NEnv } from './environment/NEnv.js';

// Workers
export { NWorker } from './worker/NWorker.js';
export { NServiceWorker } from './worker/NServiceWorker.js';

// Requêtes réseau & tables
export { NNetwork } from './requests/NNetwork.js';
export { NTableRequest } from './requests/NTableRequest.js';
export { NTableSyncEngine } from './requests/NTableSyncEngine.js';
export {
    NTableOperation,
    NDataSource,
    NSyncState,
    NJournalEventType,
    NJournalStatus,
    NTableColumn,
    NTableLocalKey,
    NTableErrorCode,
    NFileLinks
} from './requests/NTableRequestShared.js';
export { NActionRequest } from './requests/NActionRequest.js';
export { NRequest } from './requests/NRequest.js';
export { NService } from './requests/NService.js';

// Stockage & bases de données
export { NIndexedDB } from './database/NIndexedDB.js';
export { NIDB } from './database/NIDB.js';
export { NSql } from './database/NSql.js';
export { NStorage } from './database/NStorage.js';
export { NCookie } from './database/NCookie.js';

// Système de fichiers
export { NFile } from './filesystem/NFile.js';
export { NDir } from './filesystem/NDir.js';

// Cache multi-niveaux
export { NCache } from './cache/NCache.js';

// Internationalisation
export { NLang } from './language/NLang.js';




