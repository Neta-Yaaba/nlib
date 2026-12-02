/**
 * @file NLog.js
 * @module @nlib/js-backend/log/NLog
 * @description Classe statique de journalisation et de capture d'erreurs pour NLib.
 */

import { NJson } from '../utils/NJson.js';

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
     * Nombre maximum d'entrées conservées dans le tampon mémoire.
     * @type {number}
     * @private
     */
    static #maxLogs = 1000;

    /**
     * Tampon circulaire contenant toutes les entrées enregistrées.
     * @type {Array<Object>}
     * @private
     */
    static #buffer = [];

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
     * Références originales des méthodes de `console` avant interception.
     * @type {Object|null}
     * @private
     */
    static #originalConsole = null;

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

    /**
     * Modifie le nombre maximal de logs conservés.
     *
     * @static
     * @method setMaxLogs
     * @param {number} max - Nouvelle capacité maximale supérieure à zéro.
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Augmenter la capacité</caption>
     * NLog.setMaxLogs(5000);
     * console.log(NLog.maxLogs); // 5000
     *
     * @example <caption>Exemple 2 : Réduire la capacité</caption>
     * NLog.setMaxLogs(20);
     * console.log(NLog.maxLogs); // 20
     */
    static setMaxLogs(max) {
        if (typeof max === 'number' && max > 0) {
            this.#maxLogs = Math.floor(max);
            if (this.#buffer.length > this.#maxLogs) {
                this.#buffer.splice(0, this.#buffer.length - this.#maxLogs);
            }
        }
        return this;
    }

    /**
     * Retourne la capacité maximale actuelle de conservation des logs.
     *
     * @static
     * @readonly
     * @type {number}
     *
     * @example <caption>Exemple 1 : Consulter la limite par défaut</caption>
     * console.log(NLog.maxLogs); // 1000
     *
     * @example <caption>Exemple 2 : Consulter une limite personnalisée</caption>
     * NLog.setMaxLogs(250);
     * console.log(NLog.maxLogs); // 250
     */
    static get maxLogs() {
        return this.#maxLogs;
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
                timestamp: new Date().toISOString(),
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

            // Enregistrement systématique de tous les logs dans le tampon mémoire
            this.#buffer.push(entry);

            if (this.#buffer.length > this.#maxLogs) {
                this.#buffer.splice(0, this.#buffer.length - this.#maxLogs);
            }

            return entry;
        } catch {
            return {
                id: 0,
                timestamp: new Date().toISOString(),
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
     * Retourne la liste des logs enregistrés, avec filtrage optionnel.
     *
     * @static
     * @method getLogs
     * @param {Object} [filter={}] - Critères de filtrage.
     * @param {string|number} [filter.level] - Niveau à filtrer (`'error'`, `NLog.LEVEL.WARN`, etc.).
     * @param {string} [filter.context] - Sous-chaîne recherchée dans le contexte.
     * @param {string} [filter.search] - Recherche insensible à la casse dans le message.
     * @param {number} [filter.limit] - Nombre maximal d'entrées retournées.
     * @returns {Array<Object>} Liste des entrées correspondantes.
     *
     * @example <caption>Exemple 1 : Obtenir tous les logs enregistrés</caption>
     * NLog.info('Message 1');
     * NLog.warn('Message 2');
     * console.log(NLog.getLogs().length); // 2
     *
     * @example <caption>Exemple 2 : Filtrer les erreurs avec une limite</caption>
     * NLog.info('Info 1');
     * NLog.error('Erreur SQL');
     * NLog.error('Erreur Fichier');
     * const erreurs = NLog.getLogs({ level: 'error', limit: 1 });
     * console.log(erreurs.length); // 1
     */
    static getLogs(filter = {}) {
        try {
            const f = NJson.isPlainObject(filter) ? filter : NJson.parse(filter, {});
            let result = [...this.#buffer];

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
                result = result.filter(item => item.message.toLowerCase().includes(needle));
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
     * Vide les logs enregistrés.
     *
     * @static
     * @method clear
     * @returns {typeof NLog} La classe `NLog`.
     *
     * @example <caption>Exemple 1 : Vider les logs</caption>
     * NLog.info('Donnée temporaire');
     * NLog.clear();
     * console.log(NLog.getLogs().length); // 0
     *
     * @example <caption>Exemple 2 : Chaîner après vidage</caption>
     * NLog.info('Ancien log');
     * NLog.clear().info('Nouveau log');
     */
    static clear() {
        this.#buffer = [];
        return this;
    }

    /**
     * Exporte les logs enregistrés au format `'json'`, `'text'` ou `'raw'`.
     *
     * @static
     * @method export
     * @param {'json'|'text'|'raw'} [format='json'] - Format de sortie souhaité.
     * @returns {string|Array<Object>} Données exportées selon le format choisi.
     *
     * @example <caption>Exemple 1 : Exportation au format JSON</caption>
     * NLog.info('Connexion réussie', { id: 10 });
     * const jsonTexte = NLog.export('json');
     * console.log(typeof jsonTexte); // 'string'
     *
     * @example <caption>Exemple 2 : Exportation en texte ou tableau</caption>
     * NLog.warn('Disque presque saturé');
     * const texteRapport = NLog.export('text');
     * const copieTableau = NLog.export('raw');
     */
    static export(format = 'json') {
        try {
            if (format === 'raw') {
                return NJson.clone(this.#buffer);
            }
            if (format === 'text') {
                return this.#buffer.map(e => {
                    const ctx = e.context ? ` [${typeof e.context === 'object' ? NJson.stringify(e.context) : e.context}]` : '';
                    const caller = e.caller ? ` [${e.caller}]` : '';
                    const det = e.details ? ` | ${NJson.stringify(e.details)}` : '';
                    const stack = e.stack ? `\n  Trace:\n  ${e.stack.replace(/\n/g, '\n  ')}` : '';
                    return `[${e.timestamp}] [${e.level}]${ctx}${caller} ${e.message}${det}${stack}`;
                }).join('\n');
            }
            return NJson.stringify(this.#buffer, { pretty: true, indent: 2, fallback: '[]' });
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
     * Réinitialise les logs enregistrés et désactive la capture globale si active.
     *
     * @static
     * @method destroy
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Réinitialisation simple</caption>
     * NLog.info('Données à supprimer');
     * NLog.destroy();
     * console.log(NLog.getLogs().length); // 0
     *
     * @example <caption>Exemple 2 : Exportation avant réinitialisation</caption>
     * const dump = NLog.export('json');
     * NLog.destroy();
     */
    static destroy() {
        if (this.#globalCaptureActive) {
            this.captureGlobal(false);
        }
        this.#buffer = [];
        this.#sequenceId = 0;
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
