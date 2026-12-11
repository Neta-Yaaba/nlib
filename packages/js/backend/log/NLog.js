/**
 * @file NLog.js
 * @module @nlib/js-backend/log/NLog
 * @description Classe statique de journalisation et de capture d'erreurs pour NLib.
 */

import { NJson } from '../utils/NJson.js';
import { NDate } from '../utils/NDate.js';
import { NStr } from '../utils/NStr.js';

/**
 * @class NLog
 * @classdesc Gestionnaire statique de journalisation, de capture d'erreurs et de consultation des journaux.
 *
 * @example <caption>Exemple 1 : Journalisation avec affichage console</caption>
 * NLog.setConsoleEnabled(true);
 * NLog.info('Système prêt', { version: '1.0.0' });
 * NLog.warn('Latence réseau élevée', { pingMs: 350 });
 * NLog.error('Échec de lecture', { fichier: 'user.json' });
 *
 * @example <caption>Exemple 2 : Capture d'exception et exportation</caption>
 * try {
 *     JSON.parse('invalide');
 * } catch (err) {
 *     NLog.captureException(err, { source: 'config' });
 * }
 * const dump = NLog.export('json');
 *
 * @example <caption>Exemple 3 : Capture globale de la console et des erreurs</caption>
 * NLog.captureGlobal(true);
 * console.warn('Avertissement capturé automatiquement');
 */
export class NLog {

    // =========================================================================
    // Constantes statiques (Niveaux de sévérité)
    // =========================================================================

    /**
     * Niveaux de sévérité des logs.
     *
     * @static
     * @readonly
     * @type {{ DEBUG: number, INFO: number, WARN: number, ERROR: number, NONE: number }}
     *
     * @example <caption>Exemple 1 : Accéder aux constantes de niveau</caption>
     * console.log(NLog.LEVEL.DEBUG); // 0
     * console.log(NLog.LEVEL.ERROR); // 3
     *
     * @example <caption>Exemple 2 : Écrire un log avec un niveau explicite</caption>
     * NLog.write(NLog.LEVEL.WARN, 'Avertissement spécifique');
     */
    static LEVEL = Object.freeze({
        DEBUG: 0,
        INFO: 1,
        WARN: 2,
        ERROR: 3,
        NONE: 99
    });

    /**
     * Dictionnaire interne de normalisation des noms de niveaux vers leur code numérique.
     * @type {Record<string, number>}
     * @private
     */
    static #LEVEL_NAMES = Object.freeze({
        debug: 0,
        info: 1,
        warn: 2,
        warning: 2,
        error: 3,
        none: 99
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    /**
     * Indique si l'affichage sur la console JavaScript est actif.
     * @type {boolean}
     * @private
     */
    static #consoleEnabled = false;

    /**
     * Indique si la capture et l'affichage des traces (stack trace) sont actifs.
     * @type {boolean}
     * @private
     */
    static #traceEnabled = true;

    /**
     * Chemin optionnel vers un fichier de log unique.
     * @type {string|null}
     * @private
     */
    static #filePath = null;

    /**
     * Répertoire de stockage et de rotation automatique des fichiers de log et du journal.
     * @type {string|null}
     * @private
     */
    static #directory = null;

    /**
     * Préfixe des fichiers de log générés dans `#logDirectory`.
     * @type {string}
     * @private
     */
    static #logFilePrefix = 'nlib';

    /**
     * Préfixe des fichiers JSONL générés pour le journal dans `#logDirectory`.
     * @type {string}
     * @private
     */
    static #journalPrefix = 'nlib_journal';

    /**
     * Taille maximale en octets avant rotation d'un fichier de log ou de journal (`5 Mo` par défaut).
     * @type {number}
     * @private
     */
    static #maxFileSizeBytes = 5242880;

    /**
     * Nombre maximal de fichiers conservés lors de la rotation (`30` par défaut).
     * @type {number}
     * @private
     */
    static #maxFiles = 30;

    /**
     * Compteur séquentiel d'identifiant unique local pour chaque log.
     * @type {number}
     * @private
     */
    static #sequenceId = 0;

    /**
     * Indique si la capture globale est active.
     * @type {boolean}
     * @private
     */
    static #globalCaptureActive = false;

    /**
     * Verrou anti-réentrance lors de la capture globale.
     * @type {boolean}
     * @private
     */
    static #isCapturing = false;

    /**
     * Verrou anti-réentrance lors des opérations fichiers via `NFile` et `NDir`.
     * @type {boolean}
     * @private
     */
    static #isWritingFile = false;

    /**
     * File de promesses sérialisant les écritures et rotations sur fichiers.
     * @type {Promise<void>}
     * @private
     */
    static #writeQueue = Promise.resolve();

    /**
     * Références originales des méthodes de `console` avant interception.
     * @type {Object|null}
     * @private
     */
    static #originalConsole = null;

    /**
     * Compteur séquentiel des entrées du journal JSONL.
     * @type {number}
     * @private
     */
    static #journalSequence = 0;

    /**
     * Références des écouteurs globaux enregistrés pour désinstallation.
     * @type {Object|null}
     * @private
     */
    static #globalHandlers = null;

    // =========================================================================
    // Getters & Setters de configuration
    // =========================================================================

    /**
     * Active ou désactive l'affichage sur la console.
     *
     * @static
     * @method setConsoleEnabled
     * @param {boolean} [enabled=true] - `true` pour activer l'affichage console, `false` pour le désactiver.
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Activer la console</caption>
     * NLog.setConsoleEnabled(true);
     * NLog.info('Ce log apparaît sur la console');
     *
     * @example <caption>Exemple 2 : Désactiver la console</caption>
     * NLog.setConsoleEnabled(false);
     * NLog.warn('Ce log reste enregistré sans affichage console');
     */
    static setConsoleEnabled(enabled = true) {
        this.#consoleEnabled = Boolean(enabled);
        return this;
    }

    /**
     * Indique si l'affichage dans la console est activé.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état de la console</caption>
     * NLog.setConsoleEnabled(true);
     * console.log(NLog.isConsoleEnabled); // true
     *
     * @example <caption>Exemple 2 : Activer la console si nécessaire</caption>
     * if (!NLog.isConsoleEnabled) {
     *     NLog.setConsoleEnabled(true);
     * }
     */
    static get isConsoleEnabled() {
        return this.#consoleEnabled;
    }

    /**
     * Active ou désactive la capture des traces d'appel.
     *
     * @static
     * @method setTraceEnabled
     * @param {boolean} [enabled=true] - `true` pour capturer les traces, `false` pour les désactiver.
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Désactiver les traces</caption>
     * NLog.setTraceEnabled(false);
     * NLog.info('Log sans trace');
     *
     * @example <caption>Exemple 2 : Réactiver les traces</caption>
     * NLog.setTraceEnabled(true);
     * NLog.warn('Avertissement avec trace');
     */
    static setTraceEnabled(enabled = true) {
        this.#traceEnabled = Boolean(enabled);
        return this;
    }

    /**
     * Indique si la capture des traces d'appel est activée.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état des traces</caption>
     * console.log(NLog.isTraceEnabled); // true
     *
     * @example <caption>Exemple 2 : Conditionner un traitement selon l'état</caption>
     * if (NLog.isTraceEnabled) {
     *     console.log('Capture de trace active');
     * }
     */
    static get isTraceEnabled() {
        return this.#traceEnabled;
    }

    // =========================================================================
    // Méthodes d'écriture de logs
    // =========================================================================

    /**
     * Enregistre un message de niveau `DEBUG`.
     *
     * @static
     * @method debug
     * @param {string} message - Message de débogage.
     * @param {any} [details=null] - Données associées.
     * @param {string|Object|null} [context=null] - Contexte spécifique.
     * @returns {Object} L'entrée de log créée.
     *
     * @example <caption>Exemple 1 : Débogage d'une valeur</caption>
     * NLog.debug('Valeur reçue', { champ: 'email' });
     *
     * @example <caption>Exemple 2 : Débogage avec contexte</caption>
     * NLog.debug('Requête SQL', { sql: 'SELECT 1' }, 'SQLDriver');
     */
    static debug(message, details = null, context = null) {
        return this.write(NLog.LEVEL.DEBUG, message, details, context);
    }

    /**
     * Enregistre un message de niveau `INFO`.
     *
     * @static
     * @method info
     * @param {string} message - Message informatif.
     * @param {any} [details=null] - Données associées.
     * @param {string|Object|null} [context=null] - Contexte spécifique.
     * @returns {Object} L'entrée de log créée.
     *
     * @example <caption>Exemple 1 : Message informatif simple</caption>
     * NLog.info('Initialisation terminée');
     *
     * @example <caption>Exemple 2 : Message avec détails et contexte</caption>
     * NLog.info('Utilisateur connecté', { id: 42 }, 'Auth');
     */
    static info(message, details = null, context = null) {
        return this.write(NLog.LEVEL.INFO, message, details, context);
    }

    /**
     * Enregistre un avertissement de niveau `WARN`.
     *
     * @static
     * @method warn
     * @param {string} message - Message d'avertissement.
     * @param {any} [details=null] - Données associées.
     * @param {string|Object|null} [context=null] - Contexte spécifique.
     * @returns {Object} L'entrée de log créée.
     *
     * @example <caption>Exemple 1 : Signaler une ressource saturée</caption>
     * NLog.warn('Espace disque faible', { disponibleMo: 450 });
     *
     * @example <caption>Exemple 2 : Avertissement avec contexte</caption>
     * NLog.warn('Méthode dépréciée', { alternative: 'getData()' }, 'API');
     */
    static warn(message, details = null, context = null) {
        return this.write(NLog.LEVEL.WARN, message, details, context);
    }

    /**
     * Enregistre une erreur de niveau `ERROR`.
     *
     * @static
     * @method error
     * @param {string} message - Description de l'erreur.
     * @param {Error|any} [errorOrDetails=null] - Instance d'erreur ou données complémentaires.
     * @param {string|Object|null} [context=null] - Contexte spécifique.
     * @returns {Object} L'entrée de log créée.
     *
     * @example <caption>Exemple 1 : Erreur avec détails</caption>
     * NLog.error('Échec de validation', { champ: 'motDePasse' });
     *
     * @example <caption>Exemple 2 : Erreur avec instance Error</caption>
     * const err = new Error('Connexion interrompue');
     * NLog.error('Serveur inaccessible', err, 'Reseau');
     */
    static error(message, errorOrDetails = null, context = null) {
        return this.write(NLog.LEVEL.ERROR, message, errorOrDetails, context);
    }

    /**
     * Capture une exception et l'enregistre au niveau `ERROR`.
     *
     * @static
     * @method captureException
     * @param {Error|any} error - Exception ou valeur d'erreur interceptée.
     * @param {Object} [additionalContext={}] - Métadonnées contextuelles associées.
     * @returns {{ success: boolean, message: string, code: any, log: Object }} Rapport normalisé de l'exception.
     *
     * @example <caption>Exemple 1 : Capture dans un bloc try/catch</caption>
     * try {
     *     JSON.parse('invalide');
     * } catch (err) {
     *     const res = NLog.captureException(err, { source: 'config' });
     *     console.log(res.success); // false
     * }
     *
     * @example <caption>Exemple 2 : Capture d'une erreur avec code</caption>
     * const err = new Error('Accès interdit');
     * err.code = 403;
     * const rapport = NLog.captureException(err, { utilisateur: 'invite' });
     * console.log(rapport.code); // 403
     */
    static captureException(error, additionalContext = {}) {
        let message = 'Une erreur est survenue';
        let stack = null;
        let code = null;
        let details = null;

        if (error instanceof Error) {
            message = error.message || error.name || message;
            stack = error.stack || null;
            code = error.code ?? null;
            details = {
                name: error.name,
                cause: error.cause ?? null,
                ...additionalContext
            };
        } else if (typeof error === 'string') {
            message = error;
            details = additionalContext;
        } else if (error && typeof error === 'object') {
            message = error.message || error.msg || message;
            code = error.code ?? null;
            stack = error.stack ?? null;
            details = { ...error, ...additionalContext };
        } else {
            message = String(error ?? message);
            details = additionalContext;
        }

        const entry = this.write(NLog.LEVEL.ERROR, message, details, additionalContext, { stack, code });

        return {
            success: false,
            message,
            code,
            log: entry
        };
    }

    /**
     * Enregistre une entrée de log avec le niveau spécifié.
     *
     * @static
     * @method write
     * @param {number|string} level - Niveau de sévérité (ex. `NLog.LEVEL.INFO` ou `'info'`).
     * @param {string} message - Message du log.
     * @param {any} [details=null] - Données associées.
     * @param {string|Object|null} [context=null] - Contexte spécifique.
     * @param {Object} [extra={}] - Métadonnées facultatives.
     * @returns {Object} L'entrée de log créée.
     *
     * @example <caption>Exemple 1 : Écriture avec niveau numérique</caption>
     * const entree = NLog.write(NLog.LEVEL.INFO, 'Sauvegarde achevée', { dureeMs: 120 });
     * console.log(entree.level); // 'INFO'
     *
     * @example <caption>Exemple 2 : Écriture avec niveau textuel</caption>
     * const avertissement = NLog.write('warn', 'Fichier temporaire non purgé');
     * console.log(avertissement.level); // 'WARN'
     */
    static write(level, message, details = null, context = null, extra = {}) {
        try {
            const levelNum = typeof level === 'number'
                ? level
                : (NLog.#LEVEL_NAMES[String(level).toLowerCase()] ?? NLog.LEVEL.INFO);
            const levelLabel = this.#getLevelLabel(levelNum);

            const meta = NJson.isPlainObject(extra) ? extra : {};
            let stack = NJson.get(meta, 'stack', null);
            let code = NJson.get(meta, 'code', null);
            let caller = NJson.get(meta, 'caller', null);
            const skipConsole = Boolean(NJson.get(meta, 'skipConsole', false));
            let payloadDetails = details;

            if (details instanceof Error) {
                stack = stack || details.stack || null;
                code = code || details.code || null;
                payloadDetails = {
                    name: details.name,
                    message: details.message,
                    cause: details.cause ?? null
                };
            }

            // Capture systématique de la trace et de l'appelant pour tous les logs
            if (this.#traceEnabled) {
                const traceInfo = this.#captureTrace(stack);
                if (!stack) {
                    stack = traceInfo.stack;
                }
                if (!caller) {
                    caller = traceInfo.caller;
                }
            }

            const resolvedContext = (context !== null && context !== undefined)
                ? context
                : null;

            this.#sequenceId += 1;

            const entry = {
                id: this.#sequenceId,
                timestamp: NDate.now(),
                level: levelLabel,
                levelNum,
                message: String(message ?? ''),
                context: resolvedContext,
                caller: caller || null,
                details: payloadDetails,
                code: code !== undefined ? code : null,
                stack: stack || null
            };

            // Affichage immédiat sur la console si activé
            if (this.#consoleEnabled && !skipConsole) {
                this.#printToConsole(entry);
            }

            if (!this.#isWritingFile && (this.#directory !== null || this.#filePath !== null)) {
                this.#enqueueWrite(() => this.#appendLogToFile(entry));
            }

            return entry;
        } catch {
            return {
                id: 0,
                timestamp: NDate.now(),
                level: 'ERROR',
                levelNum: NLog.LEVEL.ERROR,
                message: String(message ?? ''),
                context: null,
                caller: null,
                details: null,
                code: null,
                stack: null
            };
        }
    }

    // =========================================================================
    // Consultation, Export & Cycle de vie
    // =========================================================================

    /**
     * Définit le chemin d'un fichier unique de logs.
     *
     * @static
     * @method setFilePath
     * @param {string|null} path - Chemin du fichier ou `null` pour désactiver.
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Définir un fichier de log</caption>
     * NLog.setFilePath('logs/app.log');
     *
     * @example <caption>Exemple 2 : Désactiver le fichier unique</caption>
     * NLog.setFilePath(null);
     */
    static setFilePath(path) {
        if (path === null || path === undefined) {
            this.#filePath = null;
            return this;
        }
        const trimmed = String(path).trim();
        this.#filePath = trimmed !== '' ? trimmed : null;
        return this;
    }

    /**
     * Retourne le chemin du fichier de log unique configuré, ou `null`.
     *
     * @static
     * @method getFilePath
     * @returns {string|null} Chemin du fichier ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le chemin configuré</caption>
     * const path = NLog.getFilePath();
     *
     * @example <caption>Exemple 2 : Vérifier après configuration</caption>
     * NLog.setFilePath('logs/app.log');
     * console.log(NLog.getFilePath()); // 'logs/app.log'
     */
    static getFilePath() {
        return this.#filePath;
    }

    /**
     * Définit le répertoire de stockage automatique des fichiers de logs et du journal JSONL, avec rotation.
     *
     * @static
     * @method setDirectory
     * @param {string|null} directory - Chemin du répertoire ou `null` pour désactiver.
     * @param {Object} [options={}] - Options de rotation et de nommage.
     * @param {string} [options.prefix='nlib'] - Préfixe des fichiers de log.
     * @param {string} [options.journalPrefix='nlib_journal'] - Préfixe des fichiers JSONL du journal.
     * @param {number} [options.maxFileSize=5242880] - Taille maximale en octets avant rotation.
     * @param {number} [options.maxFiles=30] - Nombre maximal de fichiers conservés par type.
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Définir le répertoire des logs et du journal</caption>
     * NLog.setDirectory('logs');
     *
     * @example <caption>Exemple 2 : Configurer la rotation des logs et du journal</caption>
     * NLog.setDirectory('logs', { prefix: 'app', journalPrefix: 'app_journal', maxFileSize: 1048576, maxFiles: 10 });
     */
    static setDirectory(directory, options = {}) {
        if (directory === null || directory === undefined) {
            this.#directory = null;
            return this;
        }
        const trimmed = String(directory).trim().replace(/[\\/]+$/, '');
        this.#directory = trimmed !== '' ? trimmed : null;

        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const prefix = NJson.getString(opts, 'prefix', '').trim();
        if (prefix !== '') {
            this.#logFilePrefix = prefix;
        }
        const journalPrefix = NJson.getString(opts, 'journalPrefix', '').trim();
        if (journalPrefix !== '') {
            this.#journalPrefix = journalPrefix;
        }
        const maxFileSize = NJson.getNumber(opts, 'maxFileSize', 0);
        if (maxFileSize > 0) {
            this.#maxFileSizeBytes = Math.max(1, Math.floor(maxFileSize));
        }
        const maxFiles = NJson.getNumber(opts, 'maxFiles', 0);
        if (maxFiles > 0) {
            this.#maxFiles = Math.max(1, Math.floor(maxFiles));
        }
        return this;
    }

    /**
     * Retourne le répertoire configuré pour les logs et le journal, ou `null`.
     *
     * @static
     * @method getDirectory
     * @returns {string|null} Chemin du répertoire ou `null`.
     *
     * @example <caption>Exemple 1 : Lire le répertoire configuré</caption>
     * const dir = NLog.getDirectory();
     *
     * @example <caption>Exemple 2 : Vérifier après configuration</caption>
     * NLog.setDirectory('logs');
     * console.log(NLog.getDirectory()); // 'logs'
     */
    static getDirectory() {
        return this.#directory;
    }

    /**
     * Retourne le chemin du fichier de log actif pour une date donnée (ou `filePath`).
     *
     * @static
     * @method getLogPath
     * @param {string|null} [date=null] - Date au format `YYYY-MM-DD` (aujourd'hui par défaut).
     * @returns {string|null} Chemin du fichier de log ou `null`.
     *
     * @example <caption>Exemple 1 : Chemin du fichier de log du jour</caption>
     * NLog.setDirectory('logs');
     * const path = NLog.getLogPath();
     *
     * @example <caption>Exemple 2 : Chemin pour une date précise</caption>
     * const path = NLog.getLogPath('2026-12-06');
     */
    static getLogPath(date = null) {
        if (this.#directory !== null) {
            const d = typeof date === 'string' && NStr.trim(date) !== ''
                ? NStr.trim(date)
                : NDate.nowDate();
            return `${this.#directory}/${this.#logFilePrefix}-${d}.log`;
        }
        return this.#filePath;
    }

    /**
     * Retourne le chemin complet du fichier JSONL actif du journal dans le répertoire configuré.
     *
     * @static
     * @method getJournalPath
     * @returns {string} Chemin du fichier `.jsonl`.
     *
     * @example <caption>Exemple 1 : Obtenir le chemin du journal</caption>
     * NLog.setDirectory('logs');
     * console.log(NLog.getJournalPath()); // 'logs/nlib_journal.jsonl'
     *
     * @example <caption>Exemple 2 : Sans répertoire explicite</caption>
     * NLog.setDirectory(null);
     * console.log(NLog.getJournalPath()); // 'nlib_journal.jsonl'
     */
    static getJournalPath() {
        if (this.#directory !== null) {
            return `${this.#directory}/${this.#journalPrefix}.jsonl`;
        }
        return `${this.#journalPrefix}.jsonl`;
    }

    /**
     * Attend la fin de toutes les écritures et rotations de fichiers en attente.
     *
     * @static
     * @async
     * @method flush
     * @returns {Promise<void>}
     *
     * @example <caption>Exemple 1 : Synchroniser les écritures en attente</caption>
     * NLog.info('Opération terminée');
     * await NLog.flush();
     *
     * @example <caption>Exemple 2 : Attendre avant export</caption>
     * NLog.warn('Alerte');
     * await NLog.flush();
     * const logs = await NLog.getLogs();
     */
    static async flush() {
        await this.#writeQueue;
    }

    /**
     * Retourne la liste des logs enregistrés dans les fichiers, avec filtrage optionnel.
     *
     * @static
     * @async
     * @method getLogs
     * @param {Object} [filter={}] - Critères de filtrage.
     * @param {string|number} [filter.level] - Niveau à filtrer (`'error'`, `NLog.LEVEL.WARN`, etc.).
     * @param {string} [filter.context] - Sous-chaîne recherchée dans le contexte.
     * @param {string} [filter.search] - Recherche insensible à la casse dans le message.
     * @param {number} [filter.limit] - Nombre maximal d'entrées retournées.
     * @returns {Promise<Array<Object>>} Liste des entrées correspondantes.
     *
     * @example <caption>Exemple 1 : Obtenir tous les logs enregistrés</caption>
     * NLog.info('Message 1');
     * NLog.warn('Message 2');
     * console.log((await NLog.getLogs()).length);
     *
     * @example <caption>Exemple 2 : Filtrer les erreurs avec une limite</caption>
     * NLog.error('Erreur SQL');
     * const erreurs = await NLog.getLogs({ level: 'error', limit: 1 });
     * console.log(erreurs.length);
     */
    static async getLogs(filter = {}) {
        try {
            const f = NJson.isPlainObject(filter) ? filter : NJson.parse(filter, {});
            let result = await this.#readLogs();

            const levelFilter = NJson.get(f, 'level');
            if (levelFilter !== undefined) {
                const targetLevel = typeof levelFilter === 'number'
                    ? levelFilter
                    : (NLog.#LEVEL_NAMES[String(levelFilter).toLowerCase()] ?? null);
                if (targetLevel !== null) {
                    result = result.filter(item => item.levelNum === targetLevel);
                }
            }

            const contextFilter = NJson.getString(f, 'context', '').trim();
            if (contextFilter !== '') {
                const needle = contextFilter.toLowerCase();
                result = result.filter(item => {
                    if (typeof item.context === 'string') {
                        return item.context.toLowerCase().includes(needle);
                    }
                    if (item.context && typeof item.context === 'object') {
                        return NJson.stringify(item.context, { fallback: '' }).toLowerCase().includes(needle);
                    }
                    return false;
                });
            }

            const searchFilter = NJson.getString(f, 'search', '').trim();
            if (searchFilter !== '') {
                const needle = searchFilter.toLowerCase();
                result = result.filter(item => String(item.message ?? '').toLowerCase().includes(needle));
            }

            const limitFilter = NJson.getNumber(f, 'limit', 0);
            if (limitFilter > 0) {
                result = result.slice(-limitFilter);
            }

            return result;
        } catch {
            return [];
        }
    }

    /**
     * Supprime les fichiers de logs enregistrés.
     *
     * @static
     * @async
     * @method clear
     * @returns {Promise<typeof NLog>} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Vider les logs</caption>
     * NLog.info('Donnée temporaire');
     * await NLog.clear();
     * console.log((await NLog.getLogs()).length); // 0
     *
     * @example <caption>Exemple 2 : Écrire après vidage</caption>
     * await NLog.clear();
     * NLog.info('Nouveau log');
     */
    static async clear() {
        await this.#writeQueue;
        const { NFile, NDir } = await this.#getFs();
        this.#isWritingFile = true;
        try {
            if (this.#directory !== null) {
                const listRes = await NDir.listFiles(this.#directory);
                if (listRes?.ok && Array.isArray(listRes.data)) {
                    const prefix = `${this.#logFilePrefix}-`;
                    for (const file of listRes.data) {
                        if (String(file.name ?? '').startsWith(prefix) && String(file.name ?? '').endsWith('.log')) {
                            await NFile.delete(file.path);
                        }
                    }
                }
            }
            if (this.#filePath !== null) {
                await NFile.delete(this.#filePath);
            }
        } finally {
            this.#isWritingFile = false;
        }
        return this;
    }

    /**
     * Exporte les logs lus depuis les fichiers au format `'json'`, `'text'` ou `'raw'`.
     *
     * @static
     * @async
     * @method export
     * @param {'json'|'text'|'raw'} [format='json'] - Format de sortie souhaité.
     * @returns {Promise<string|Array<Object>>} Données exportées selon le format choisi.
     *
     * @example <caption>Exemple 1 : Exportation au format JSON</caption>
     * NLog.info('Connexion réussie', { id: 10 });
     * const jsonTexte = await NLog.export('json');
     * console.log(typeof jsonTexte); // 'string'
     *
     * @example <caption>Exemple 2 : Exportation en texte ou tableau</caption>
     * NLog.warn('Disque presque saturé');
     * const texteRapport = await NLog.export('text');
     * const copieTableau = await NLog.export('raw');
     */
    static async export(format = 'json') {
        try {
            const logs = await this.#readLogs();
            if (format === 'raw') {
                return NJson.clone(logs);
            }
            if (format === 'text') {
                return logs.map(e => {
                    const ctx = e.context ? ` [${typeof e.context === 'object' ? NJson.stringify(e.context) : e.context}]` : '';
                    const caller = e.caller ? ` [${e.caller}]` : '';
                    const det = e.details ? ` | ${NJson.stringify(e.details)}` : '';
                    const stack = e.stack ? `\n  Trace:\n  ${e.stack.replace(/\n/g, '\n  ')}` : '';
                    return `[${e.timestamp}] [${e.level}]${ctx}${caller} ${e.message}${det}${stack}`;
                }).join('\n');
            }
            return NJson.stringify(logs, { pretty: true, indent: 2, fallback: '[]' });
        } catch {
            return format === 'text' ? '' : (format === 'raw' ? [] : '[]');
        }
    }

    /**
     * Indique si la capture globale des erreurs et de la console est active.
     *
     * @static
     * @readonly
     * @type {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état de la capture globale</caption>
     * console.log(NLog.isGlobalCaptureEnabled); // false
     *
     * @example <caption>Exemple 2 : Activer puis vérifier</caption>
     * NLog.captureGlobal(true);
     * console.log(NLog.isGlobalCaptureEnabled); // true
     */
    static get isGlobalCaptureEnabled() {
        return this.#globalCaptureActive;
    }

    /**
     * Active ou désactive la capture globale de la console et des erreurs non gérées.
     *
     * @static
     * @method captureGlobal
     * @param {boolean} [enabled=true] - `true` pour activer la capture, `false` pour restaurer l'état d'origine.
     * @param {Object} [options={}] - Options de capture.
     * @param {boolean} [options.console=true] - Intercepte `console.debug`, `console.log`, `console.info`, `console.warn` et `console.error`.
     * @param {boolean} [options.errors=true] - Intercepte les erreurs globales non capturées.
     * @param {boolean} [options.rejections=true] - Intercepte les promesses rejetées non gérées.
     * @param {boolean} [options.reporting=true] - Intercepte les rapports navigateur (`ReportingObserver`).
     * @param {boolean} [options.passthrough=true] - Transmet aussi les appels `console.*` aux méthodes d'origine.
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Activer toute la capture globale</caption>
     * NLog.captureGlobal(true);
     * console.warn('Alerte capturée');
     *
     * @example <caption>Exemple 2 : Désactiver la capture globale</caption>
     * NLog.captureGlobal(false);
     */
    static captureGlobal(enabled = true, options = {}) {
        if (!enabled) {
            if (this.#originalConsole && typeof console !== 'undefined') {
                for (const [method, fn] of Object.entries(this.#originalConsole)) {
                    if (typeof fn === 'function') {
                        console[method] = fn;
                    }
                }
            }
            this.#originalConsole = null;

            if (this.#globalHandlers) {
                const {
                    onError,
                    onRejection,
                    reportingObserver,
                    nodeError,
                    nodeRejection,
                    nodeWarning
                } = this.#globalHandlers;

                if (typeof globalThis.removeEventListener === 'function') {
                    if (onError) globalThis.removeEventListener('error', onError, true);
                    if (onRejection) globalThis.removeEventListener('unhandledrejection', onRejection);
                }
                if (reportingObserver && typeof reportingObserver.disconnect === 'function') {
                    reportingObserver.disconnect();
                }
                if (typeof process !== 'undefined' && typeof process.off === 'function') {
                    if (nodeError) process.off('uncaughtException', nodeError);
                    if (nodeRejection) process.off('unhandledRejection', nodeRejection);
                    if (nodeWarning) process.off('warning', nodeWarning);
                }
            }
            this.#globalHandlers = null;
            this.#globalCaptureActive = false;
            return this;
        }

        if (this.#globalCaptureActive) {
            this.captureGlobal(false);
        }

        const opts = NJson.isPlainObject(options) ? options : NJson.parse(options, {});
        const captureConsole = NJson.get(opts, 'console', true) !== false;
        const captureErrors = NJson.get(opts, 'errors', true) !== false;
        const captureRejections = NJson.get(opts, 'rejections', true) !== false;
        const captureReporting = NJson.get(opts, 'reporting', true) !== false;
        const passthrough = NJson.get(opts, 'passthrough', true) !== false;

        if (captureConsole && typeof console !== 'undefined') {
            const methodMap = {
                debug: NLog.LEVEL.DEBUG,
                log: NLog.LEVEL.INFO,
                info: NLog.LEVEL.INFO,
                warn: NLog.LEVEL.WARN,
                error: NLog.LEVEL.ERROR
            };

            const originals = {};
            for (const [method, level] of Object.entries(methodMap)) {
                const orig = typeof console[method] === 'function' ? console[method].bind(console) : null;
                originals[method] = console[method];

                console[method] = (...args) => {
                    if (!this.#isCapturing) {
                        this.#isCapturing = true;
                        try {
                            let msg = '';
                            let details = null;
                            let stack = null;
                            let code = null;

                            if (args.length > 0) {
                                const first = args[0];
                                if (first instanceof Error) {
                                    msg = first.message || first.name;
                                    stack = first.stack || null;
                                    code = first.code ?? null;
                                    details = args.length > 1 ? args.slice(1) : first;
                                } else if (typeof first === 'string') {
                                    msg = first;
                                    details = args.length > 1 ? (args.length === 2 ? args[1] : args.slice(1)) : null;
                                } else {
                                    msg = NJson.stringify(first) || String(first);
                                    details = args.length > 1 ? args.slice(1) : first;
                                }
                            }

                            this.write(level, msg, details, `console.${method}`, {
                                stack,
                                code,
                                skipConsole: passthrough
                            });
                        } finally {
                            this.#isCapturing = false;
                        }
                    }

                    if (passthrough && orig) {
                        orig(...args);
                    }
                };
            }
            this.#originalConsole = originals;
        }

        const handlers = {};

        if (typeof globalThis.addEventListener === 'function') {
            if (captureErrors) {
                handlers.onError = (event) => {
                    if (this.#isCapturing) return;
                    this.#isCapturing = true;
                    try {
                        if (event?.error) {
                            this.captureException(event.error, {
                                source: 'globalError',
                                filename: event.filename ?? null,
                                lineno: event.lineno ?? null,
                                colno: event.colno ?? null
                            });
                        } else if (event?.message) {
                            this.write(
                                NLog.LEVEL.ERROR,
                                event.message,
                                {
                                    filename: event.filename ?? null,
                                    lineno: event.lineno ?? null,
                                    colno: event.colno ?? null
                                },
                                'globalError'
                            );
                        } else if (event?.target && event.target !== globalThis) {
                            const el = event.target;
                            this.write(
                                NLog.LEVEL.ERROR,
                                `Échec de chargement de ressource (${el.tagName || 'ELEMENT'})`,
                                {
                                    src: el.src || el.href || null
                                },
                                'resourceError'
                            );
                        }
                    } finally {
                        this.#isCapturing = false;
                    }
                };
                globalThis.addEventListener('error', handlers.onError, true);
            }

            if (captureRejections) {
                handlers.onRejection = (event) => {
                    if (this.#isCapturing) return;
                    this.#isCapturing = true;
                    try {
                        this.captureException(event?.reason ?? 'Promesse rejetée sans raison', {
                            source: 'unhandledRejection'
                        });
                    } finally {
                        this.#isCapturing = false;
                    }
                };
                globalThis.addEventListener('unhandledrejection', handlers.onRejection);
            }
        }

        if (captureReporting && typeof ReportingObserver === 'function') {
            try {
                handlers.reportingObserver = new ReportingObserver((reports) => {
                    if (this.#isCapturing) return;
                    this.#isCapturing = true;
                    try {
                        for (const report of reports) {
                            this.write(
                                NLog.LEVEL.WARN,
                                report?.body?.message || report?.type || 'Rapport navigateur',
                                report?.body || null,
                                `reporting:${report?.type || 'unknown'}`
                            );
                        }
                    } finally {
                        this.#isCapturing = false;
                    }
                }, { types: ['deprecation', 'intervention'], buffered: true });
                handlers.reportingObserver.observe();
            } catch {
                // ReportingObserver non disponible dans ce contexte
            }
        }

        if (typeof process !== 'undefined' && typeof process.on === 'function') {
            if (captureErrors) {
                handlers.nodeError = (err) => {
                    if (this.#isCapturing) return;
                    this.#isCapturing = true;
                    try {
                        this.captureException(err, { source: 'uncaughtException' });
                    } finally {
                        this.#isCapturing = false;
                    }
                };
                process.on('uncaughtException', handlers.nodeError);

                handlers.nodeWarning = (warning) => {
                    if (this.#isCapturing) return;
                    this.#isCapturing = true;
                    try {
                        this.write(NLog.LEVEL.WARN, warning?.message || String(warning), warning, 'nodeWarning');
                    } finally {
                        this.#isCapturing = false;
                    }
                };
                process.on('warning', handlers.nodeWarning);
            }

            if (captureRejections) {
                handlers.nodeRejection = (reason) => {
                    if (this.#isCapturing) return;
                    this.#isCapturing = true;
                    try {
                        this.captureException(reason, { source: 'unhandledRejection' });
                    } finally {
                        this.#isCapturing = false;
                    }
                };
                process.on('unhandledRejection', handlers.nodeRejection);
            }
        }

        this.#globalHandlers = handlers;
        this.#globalCaptureActive = true;
        return this;
    }

    /**
     * Réinitialise les compteurs internes et désactive la capture globale si active.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialisation simple</caption>
     * NLog.destroy();
     *
     * @example <caption>Exemple 2 : Exportation avant réinitialisation</caption>
     * const dump = await NLog.export('json');
     * NLog.destroy();
     */
    static destroy() {
        if (this.#globalCaptureActive) {
            this.captureGlobal(false);
        }
        this.#sequenceId = 0;
        this.#filePath = null;
        this.#directory = null;
        this.#logFilePrefix = 'nlib';
        this.#journalPrefix = 'nlib_journal';
        this.#maxFileSizeBytes = 5242880;
        this.#maxFiles = 30;
        this.#journalSequence = 0;
    }

    // =========================================================================
    // Journal de mutations JSONL (fichiers via NFile & NDir avec rotation)
    // =========================================================================

    /**
     * Enregistre une entrée de mutation (`create`, `update`, `delete`) dans le fichier JSONL du journal avec rotation automatique.
     *
     * @static
     * @async
     * @method recordJournal
     * @param {string} table - Nom de la table concernée.
     * @param {string|number} recordId - Identifiant de l'enregistrement.
     * @param {string} action - Action effectuée (`'create'`, `'update'`, `'delete'`).
     * @param {Object|null} [data=null] - Données actuelles.
     * @param {Object|null} [oldData=null] - Données précédentes éventuelles.
     * @returns {Promise<Object>} Entrée enregistrée.
     *
     * @example <caption>Exemple 1 : Enregistrer une création</caption>
     * const ev = await NLog.recordJournal('users', '1', 'create', { id: 1, name: 'Alice' });
     *
     * @example <caption>Exemple 2 : Enregistrer une suppression</caption>
     * const ev = await NLog.recordJournal('users', '1', 'delete', null, { id: 1, name: 'Alice' });
     */
    static async recordJournal(table, recordId, action, data = null, oldData = null) {
        return await this.#enqueueWrite(async () => {
            if (this.#journalSequence === 0) {
                this.#journalSequence = await this.#readLatestJournalIdUnsafe();
            }
            this.#journalSequence += 1;

            const entry = {
                id: this.#journalSequence,
                table: NStr.trim(String(table ?? '')),
                recordId: String(recordId ?? ''),
                action: NStr.toLower(NStr.trim(String(action ?? ''))),
                data: data ?? null,
                oldData: oldData ?? null,
                createdAt: NDate.now()
            };

            const { NFile, NDir } = await this.#getFs();
            this.#isWritingFile = true;
            try {
                const journalPath = this.getJournalPath();
                const dir = NFile.getDirName(journalPath);
                if (dir !== '') {
                    await NDir.ensure(dir);
                }
                await this.#rotateIfNeeded(
                    journalPath,
                    dir,
                    this.#journalPrefix,
                    '.jsonl',
                    `${this.#journalPrefix}.`,
                    '.jsonl'
                );
                await NFile.append(journalPath, `${NJson.stringify(entry)}\n`);
            } finally {
                this.#isWritingFile = false;
            }
            return entry;
        });
    }

    /**
     * Retourne les entrées du journal JSONL enregistrées après `afterId`.
     *
     * @static
     * @async
     * @method getJournalAfter
     * @param {number} [afterId=0] - Dernier identifiant déjà traité.
     * @param {string|null} [table=null] - Filtre optionnel sur la table.
     * @param {number} [limit=100] - Nombre maximal d'entrées retournées.
     * @returns {Promise<Array<Object>>} Liste ordonnée des entrées.
     *
     * @example <caption>Exemple 1 : Récupérer les entrées d'une table</caption>
     * const list = await NLog.getJournalAfter(0, 'users', 50);
     *
     * @example <caption>Exemple 2 : Reprendre après un curseur</caption>
     * const next = await NLog.getJournalAfter(lastId);
     */
    static async getJournalAfter(afterId = 0, table = null, limit = 100) {
        const cleanTable = typeof table === 'string' && table.trim() ? table.trim() : null;
        const max = limit > 0 ? limit : 100;
        const events = await this.#readJournal();
        return events
            .filter((ev) => (Number(ev.id) || 0) > afterId && (cleanTable === null || ev.table === cleanTable))
            .slice(0, max);
    }

    /**
     * Retourne le dernier identifiant enregistré dans les fichiers du journal.
     *
     * @static
     * @async
     * @method getLatestJournalId
     * @returns {Promise<number>} Dernier identifiant (`0` si vide).
     *
     * @example <caption>Exemple 1 : Lire le dernier ID</caption>
     * const lastId = await NLog.getLatestJournalId();
     *
     * @example <caption>Exemple 2 : Vérifier s'il y a de nouvelles entrées</caption>
     * if (await NLog.getLatestJournalId() > cursor) { console.log(await NLog.getJournalAfter(cursor)); }
     */
    static async getLatestJournalId() {
        await this.#writeQueue;
        return await this.#readLatestJournalIdUnsafe();
    }

    /**
     * Compte le nombre d'entrées dans les fichiers du journal (globalement ou par table).
     *
     * @static
     * @async
     * @method countJournal
     * @param {string|null} [table=null] - Filtre optionnel sur la table.
     * @returns {Promise<number>} Nombre d'entrées.
     *
     * @example <caption>Exemple 1 : Compter toutes les entrées</caption>
     * console.log(await NLog.countJournal());
     *
     * @example <caption>Exemple 2 : Compter pour une table</caption>
     * console.log(await NLog.countJournal('users'));
     */
    static async countJournal(table = null) {
        const cleanTable = typeof table === 'string' && table.trim() ? table.trim() : null;
        const events = await this.#readJournal();
        if (cleanTable === null) {
            return events.length;
        }
        return events.filter((ev) => ev.table === cleanTable).length;
    }

    /**
     * Exporte les fichiers du journal au format JSONL (une ligne JSON par entrée).
     *
     * @static
     * @async
     * @method exportJournal
     * @returns {Promise<string>} Contenu JSONL.
     *
     * @example <caption>Exemple 1 : Exporter en JSONL</caption>
     * const jsonl = await NLog.exportJournal();
     *
     * @example <caption>Exemple 2 : Vérifier un journal vide</caption>
     * await NLog.clearJournal();
     * console.log(await NLog.exportJournal()); // ''
     */
    static async exportJournal() {
        const events = await this.#readJournal();
        if (events.length === 0) {
            return '';
        }
        return events.map((ev) => NJson.stringify(ev)).join('\n');
    }

    /**
     * Vide les fichiers du journal (globalement ou pour une table).
     *
     * @static
     * @async
     * @method clearJournal
     * @param {string|null} [table=null] - Table ciblée ou `null` pour tout vider.
     * @returns {Promise<typeof NLog>} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Vider une table du journal</caption>
     * await NLog.clearJournal('users');
     *
     * @example <caption>Exemple 2 : Vider tout le journal</caption>
     * await NLog.clearJournal();
     */
    static async clearJournal(table = null) {
        await this.#writeQueue;
        const cleanTable = typeof table === 'string' && table.trim() ? table.trim() : null;
        const { NFile, NDir } = await this.#getFs();
        const journalPath = this.getJournalPath();
        const dir = NFile.getDirName(journalPath);

        if (cleanTable === null) {
            this.#isWritingFile = true;
            try {
                const listRes = await NDir.listFiles(dir);
                if (listRes?.ok && Array.isArray(listRes.data)) {
                    const prefix = `${this.#journalPrefix}.`;
                    for (const file of listRes.data) {
                        if (String(file.name ?? '').startsWith(prefix) && String(file.name ?? '').endsWith('.jsonl')) {
                            await NFile.delete(file.path);
                        }
                    }
                }
                await NFile.delete(journalPath);
                this.#journalSequence = 0;
            } finally {
                this.#isWritingFile = false;
            }
            return this;
        }

        const remaining = (await this.#readJournalUnsafe()).filter((ev) => ev.table !== cleanTable);
        this.#isWritingFile = true;
        try {
            const listRes = await NDir.listFiles(dir);
            if (listRes?.ok && Array.isArray(listRes.data)) {
                const prefix = `${this.#journalPrefix}.`;
                for (const file of listRes.data) {
                    const name = String(file.name ?? '');
                    if (name.startsWith(prefix) && name.endsWith('.jsonl') && file.path !== journalPath) {
                        await NFile.delete(file.path);
                    }
                }
            }
            if (remaining.length === 0) {
                await NFile.delete(journalPath);
            } else {
                const content = `${remaining.map((ev) => NJson.stringify(ev)).join('\n')}\n`;
                await NFile.writeText(journalPath, content);
            }
        } finally {
            this.#isWritingFile = false;
        }
        return this;
    }

    // =========================================================================
    // Méthodes privées d'assistance (fichiers & rotation via NFile / NDir)
    // =========================================================================

    /**
     * Charge dynamiquement `NFile` et `NDir`.
     *
     * @static
     * @async
     * @private
     * @returns {Promise<{ NFile: any, NDir: any }>}
     */
    static async #getFs() {
        const [{ NFile }, { NDir }] = await Promise.all([
            import('../filesystem/NFile.js'),
            import('../filesystem/NDir.js')
        ]);
        return { NFile, NDir };
    }

    /**
     * Sérialise une opération fichier sur `#writeQueue`.
     *
     * @static
     * @private
     * @param {Function} task - Fonction asynchrone à exécuter.
     * @returns {Promise<any>}
     */
    static #enqueueWrite(task) {
        const run = this.#writeQueue.then(task, task);
        this.#writeQueue = run.then(() => undefined, () => undefined);
        return run;
    }

    /**
     * Ajoute une entrée de log dans le fichier configuré avec rotation automatique.
     *
     * @static
     * @async
     * @private
     * @param {Object} entry - Entrée de log.
     * @returns {Promise<void>}
     */
    static async #appendLogToFile(entry) {
        const { NFile, NDir } = await this.#getFs();
        this.#isWritingFile = true;
        try {
            if (this.#directory !== null) {
                await NDir.ensure(this.#directory);
                const date = NDate.nowDate();
                const baseName = `${this.#logFilePrefix}-${date}`;
                const targetPath = NFile.joinPath(this.#directory, `${baseName}.log`);
                await this.#rotateIfNeeded(
                    targetPath,
                    this.#directory,
                    baseName,
                    '.log',
                    `${this.#logFilePrefix}-`,
                    '.log'
                );
                await NFile.append(targetPath, `${NJson.stringify(entry)}\n`);
                return;
            }
            if (this.#filePath !== null) {
                const dir = NFile.getDirName(this.#filePath);
                if (dir !== '') {
                    await NDir.ensure(dir);
                }
                await NFile.append(this.#filePath, `${NJson.stringify(entry)}\n`);
            }
        } finally {
            this.#isWritingFile = false;
        }
    }

    /**
     * Effectue la rotation d'un fichier si sa taille atteint `#maxFileSizeBytes` et purge les anciens fichiers.
     *
     * @static
     * @async
     * @private
     * @param {string} targetPath - Chemin du fichier actif.
     * @param {string} directory - Répertoire contenant les fichiers.
     * @param {string} baseName - Nom de base avant l'index de rotation.
     * @param {string} extension - Extension du fichier (avec point).
     * @param {string} prunePrefix - Préfixe commun des fichiers à purger.
     * @param {string} pruneExtension - Extension des fichiers à purger.
     * @returns {Promise<void>}
     */
    static async #rotateIfNeeded(targetPath, directory, baseName, extension, prunePrefix, pruneExtension) {
        const { NFile } = await this.#getFs();
        const statRes = await NFile.stat(targetPath);
        if (statRes?.ok && statRes.data && Number(statRes.data.size) >= this.#maxFileSizeBytes) {
            let index = 1;
            let rotatedPath = NFile.joinPath(directory, `${baseName}.${index}${extension}`);
            while (await NFile.exists(rotatedPath)) {
                index += 1;
                rotatedPath = NFile.joinPath(directory, `${baseName}.${index}${extension}`);
            }
            await NFile.move(targetPath, rotatedPath);
        }
        await this.#pruneRotatedFiles(directory, prunePrefix, pruneExtension, this.#maxFiles, NFile.getFileName(targetPath));
    }

    /**
     * Supprime les fichiers les plus anciens lorsque le nombre total dépasse `maxFiles`.
     *
     * @static
     * @async
     * @private
     * @param {string} directory - Répertoire cible.
     * @param {string} prefix - Préfixe des fichiers.
     * @param {string} extension - Extension des fichiers.
     * @param {number} maxFiles - Nombre maximal de fichiers à conserver.
     * @param {string} [activeFileName=''] - Nom du fichier actif à préserver.
     * @returns {Promise<void>}
     */
    static async #pruneRotatedFiles(directory, prefix, extension, maxFiles, activeFileName = '') {
        const { NFile, NDir } = await this.#getFs();
        const listRes = await NDir.listFiles(directory);
        if (!listRes?.ok || !Array.isArray(listRes.data)) {
            return;
        }
        const matching = listRes.data.filter((file) => {
            const name = String(file.name ?? '');
            return name.startsWith(prefix) && name.endsWith(extension);
        });
        if (matching.length <= maxFiles) {
            return;
        }
        const deletable = matching.filter((file) => String(file.name ?? '') !== activeFileName);
        deletable.sort((a, b) => {
            const diff = Number(a.updatedAt ?? 0) - Number(b.updatedAt ?? 0);
            return diff !== 0 ? diff : String(a.name ?? '').localeCompare(String(b.name ?? ''));
        });
        const excess = Math.min(deletable.length, matching.length - maxFiles);
        for (let i = 0; i < excess; i++) {
            await NFile.delete(deletable[i].path);
        }
    }

    /**
     * Lit les entrées de logs depuis les fichiers configurés.
     *
     * @static
     * @async
     * @private
     * @returns {Promise<Array<Object>>}
     */
    static async #readLogs() {
        await this.#writeQueue;
        const { NFile, NDir } = await this.#getFs();
        let entries = [];
        if (this.#directory !== null) {
            entries = await this.#readJsonlFiles(NFile, NDir, this.#directory, `${this.#logFilePrefix}-`, '.log');
        } else if (this.#filePath !== null) {
            entries = await this.#readSingleJsonlFile(NFile, this.#filePath);
        }
        entries.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
        return entries;
    }

    /**
     * Lit toutes les entrées du journal depuis les fichiers JSONL.
     *
     * @static
     * @async
     * @private
     * @returns {Promise<Array<Object>>}
     */
    static async #readJournal() {
        await this.#writeQueue;
        return await this.#readJournalUnsafe();
    }

    /**
     * Lit toutes les entrées du journal sans attendre `#writeQueue`.
     *
     * @static
     * @async
     * @private
     * @returns {Promise<Array<Object>>}
     */
    static async #readJournalUnsafe() {
        const { NFile, NDir } = await this.#getFs();
        const journalPath = this.getJournalPath();
        const dir = NFile.getDirName(journalPath);
        const events = await this.#readJsonlFiles(NFile, NDir, dir, `${this.#journalPrefix}.`, '.jsonl');
        events.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
        return events;
    }

    /**
     * Retourne le dernier identifiant lu depuis les fichiers du journal sans attendre `#writeQueue`.
     *
     * @static
     * @async
     * @private
     * @returns {Promise<number>}
     */
    static async #readLatestJournalIdUnsafe() {
        const events = await this.#readJournalUnsafe();
        if (events.length === 0) {
            return this.#journalSequence;
        }
        return Number(events[events.length - 1].id) || this.#journalSequence;
    }

    /**
     * Lit et parse les lignes JSONL de tous les fichiers correspondants dans un répertoire.
     *
     * @static
     * @async
     * @private
     * @param {any} NFile - Classe `NFile`.
     * @param {any} NDir - Classe `NDir`.
     * @param {string} directory - Répertoire cible.
     * @param {string} prefix - Préfixe de fichier.
     * @param {string} extension - Extension de fichier.
     * @returns {Promise<Array<Object>>}
     */
    static async #readJsonlFiles(NFile, NDir, directory, prefix, extension) {
        const listRes = await NDir.listFiles(directory);
        if (!listRes?.ok || !Array.isArray(listRes.data)) {
            return [];
        }
        const files = listRes.data
            .filter((file) => {
                const name = String(file.name ?? '');
                return name.startsWith(prefix) && name.endsWith(extension);
            })
            .sort((a, b) => {
                const diff = Number(a.updatedAt ?? 0) - Number(b.updatedAt ?? 0);
                return diff !== 0 ? diff : String(a.name ?? '').localeCompare(String(b.name ?? ''));
            });

        const entries = [];
        for (const file of files) {
            const parsed = await this.#readSingleJsonlFile(NFile, file.path);
            entries.push(...parsed);
        }
        return entries;
    }

    /**
     * Lit et parse les lignes JSONL d'un fichier unique.
     *
     * @static
     * @async
     * @private
     * @param {any} NFile - Classe `NFile`.
     * @param {string} path - Chemin du fichier.
     * @returns {Promise<Array<Object>>}
     */
    static async #readSingleJsonlFile(NFile, path) {
        if (!(await NFile.exists(path))) {
            return [];
        }
        const text = await NFile.readText(path);
        if (typeof text !== 'string' || text.trim() === '') {
            return [];
        }
        const entries = [];
        for (const line of text.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (!trimmed) {
                continue;
            }
            const parsed = NJson.parse(trimmed, null);
            if (parsed && typeof parsed === 'object') {
                entries.push(parsed);
            }
        }
        return entries;
    }

    // =========================================================================
    // Méthodes privées d'assistance
    // =========================================================================

    /**
     * Affiche une entrée de façon formatée sur la console JavaScript selon sa sévérité.
     *
     * @param {Object} entry - L'objet représentant le log à afficher.
     * @private
     */
    static #printToConsole(entry) {
        try {
            const prefix = `[${entry.timestamp}] [${entry.level}]`;
            const ctx = entry.context ? `[${typeof entry.context === 'object' ? NJson.stringify(entry.context) : entry.context}]` : '';
            const callerTag = entry.caller ? `[${entry.caller}]` : '';
            const banner = `${prefix}${ctx}${callerTag ? ' ' + callerTag : ''} ${entry.message}`;

            const args = [banner];
            if (entry.details !== null && entry.details !== undefined) {
                args.push(entry.details);
            }
            if (entry.stack && this.#traceEnabled) {
                args.push(`\nTrace:\n${entry.stack}`);
            }

            const targetConsole = this.#originalConsole || console;

            switch (entry.levelNum) {
                case NLog.LEVEL.DEBUG:
                    if (typeof targetConsole.debug === 'function') {
                        targetConsole.debug(...args);
                    } else {
                        targetConsole.log(...args);
                    }
                    break;
                case NLog.LEVEL.INFO:
                    if (typeof targetConsole.info === 'function') {
                        targetConsole.info(...args);
                    } else {
                        targetConsole.log(...args);
                    }
                    break;
                case NLog.LEVEL.WARN:
                    if (typeof targetConsole.warn === 'function') {
                        targetConsole.warn(...args);
                    } else {
                        targetConsole.log(...args);
                    }
                    break;
                case NLog.LEVEL.ERROR:
                    if (typeof targetConsole.error === 'function') {
                        targetConsole.error(...args);
                    } else {
                        targetConsole.log(...args);
                    }
                    break;
                default:
                    targetConsole.log(...args);
                    break;
            }
        } catch {
            // Silencieux si la console n'est pas accessible
        }
    }

    /**
     * Capture la pile d'exécution actuelle ou analyse une pile existante
     * pour en extraire la trace propre et l'emplacement exact de l'appelant.
     *
     * @param {string} [existingStack=null] - Pile d'exécution brute préexistante (ex: issue d'une Error).
     * @returns {{ stack: string|null, caller: string|null }} Objet contenant la trace propre et l'appelant.
     * @private
     */
    static #captureTrace(existingStack = null) {
        try {
            const rawStack = existingStack || (new Error().stack);
            if (!rawStack || typeof rawStack !== 'string') {
                return { stack: null, caller: null };
            }

            const lines = rawStack.split('\n');
            const filteredLines = [];
            let caller = null;

            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed || trimmed === 'Error' || trimmed.startsWith('Error:')) {
                    continue;
                }
                // Si c'est une pile capturée à la volée par NLog, on filtre les méthodes internes de NLog
                if (!existingStack) {
                    if (
                        trimmed.includes('NLog.js') ||
                        trimmed.includes('#captureTrace') ||
                        trimmed.includes('at write ') ||
                        trimmed.includes('.write (') ||
                        trimmed.includes('at debug ') ||
                        trimmed.includes('at info ') ||
                        trimmed.includes('at warn ') ||
                        trimmed.includes('at error ') ||
                        trimmed.includes('at captureException ') ||
                        trimmed.includes('.debug (') ||
                        trimmed.includes('.info (') ||
                        trimmed.includes('.warn (') ||
                        trimmed.includes('.error (') ||
                        trimmed.includes('.captureException (')
                    ) {
                        continue;
                    }
                }

                filteredLines.push(line);

                if (!caller) {
                    // Format V8 (Node, Chrome, Edge) : "at Function (file:line:col)" ou "at file:line:col"
                    const v8Match = trimmed.match(/at\s+(?:([^\s(]+)\s+\()?(?:.*[\\/])?([^\\/\s)]+:\d+(?::\d+)?)\)?/);
                    if (v8Match) {
                        caller = v8Match[1] ? `${v8Match[1]} (${v8Match[2]})` : v8Match[2];
                    } else {
                        // Format Firefox / Safari : "function@file:line:col"
                        const ffMatch = trimmed.match(/^([^@]*)@(?:.*[\\/])?([^\\/:]+:\d+(?::\d+)?)$/);
                        if (ffMatch) {
                            caller = ffMatch[1] ? `${ffMatch[1]} (${ffMatch[2]})` : ffMatch[2];
                        } else {
                            caller = trimmed.replace(/^at\s+/, '');
                        }
                    }
                }
            }

            const cleanStack = filteredLines.length > 0 ? filteredLines.join('\n') : rawStack;
            return {
                stack: cleanStack,
                caller: caller || null
            };
        } catch {
            return { stack: null, caller: null };
        }
    }

    /**
     * Convertit un code de sévérité numérique en chaîne descriptive normalisée.
     *
     * @param {number} num - Code numérique du niveau.
     * @returns {string} Nom du niveau en majuscules (ex: `'INFO'`, `'ERROR'`).
     * @private
     */
    static #getLevelLabel(num) {
        switch (num) {
            case NLog.LEVEL.DEBUG: return 'DEBUG';
            case NLog.LEVEL.INFO: return 'INFO';
            case NLog.LEVEL.WARN: return 'WARN';
            case NLog.LEVEL.ERROR: return 'ERROR';
            case NLog.LEVEL.NONE: return 'NONE';
            default: return 'INFO';
        }
    }
}

export default NLog;
