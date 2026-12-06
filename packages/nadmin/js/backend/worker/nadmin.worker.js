import { NWorker } from '@nlib/js-backend';
import { NAdminRequestManager } from '../requests/NAdminRequestManager.js';

/**
 * Point d'entrée Web Worker dédié à NAdmin.
 * Enregistre la classe `NAdminRequestManager` sur `'request'` (initialisation paresseuse dès le premier appel).
 */
NWorker.register('request', NAdminRequestManager);
