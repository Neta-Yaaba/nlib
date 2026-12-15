/**
 * @file index.d.ts
 * @package @nlib/js-backend
 * @description Déclarations TypeScript complètes du paquet `@nlib/js-backend`,
 * organisées dossier par dossier et classe par classe.
 */

/* ========================================================================== *
 * 1. DOSSIER core/ (NObject, NEvent)                                         *
 * ========================================================================== */

export type NEventCallback = (...args: any[]) => any;

/**
 * Gestionnaire d'événements synchrone (`core/NEvent.js`).
 */
export class NEvent {
    constructor();

    has(event: string, callback?: NEventCallback): boolean;
    listenerCount(event?: string): number;
    eventNames(): string[];
    on(event: string, callback: NEventCallback): this;
    off(event: string, callback?: NEventCallback): this;
    emit(event: string, data?: any): this;
    clear(): this;

    static create(): NEvent;
    static isNEvent(value: any): value is NEvent;
}

/**
 * Classe de base des entités et composants logiques de NLib (`core/NObject.js`).
 */
export interface NUtilTimerHandle {
    id: number;
    targetTime: number;
    delay: number;
    readonly active: boolean;
    cancel(): void;
    clear(): void;
}

export class NObject {
    constructor();

    on(event: string, callback: NEventCallback): this;
    off(event?: string, callback?: NEventCallback): this;
    emit(event: string, data?: any): this;
    hasListener(event: string, callback: NEventCallback): boolean;
    listenerCount(event?: string): number;
    eventNames(): string[];
    clearEvents(): this;

    setTimeout(callback: (...args: any[]) => void, delay?: number, ...args: any[]): NUtilTimerHandle;

    protected init(options?: Record<string, any>): void;
    destroy(): void;

    static create<T extends NObject = NObject>(options?: Record<string, any>): T;
    static isNObject(value: any): value is NObject;
}

/* ========================================================================== *
 * 2. DOSSIER log/ (NLog)                                                     *
 * ========================================================================== */

export type NLogLevel = 'debug' | 'info' | 'warn' | 'warning' | 'error' | 'none';
export type NLogLevelLabel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'NONE';
export type NLogContext = string | Record<string, any> | null;

export interface NLogEntry {
    id: number;
    timestamp: string;
    level: NLogLevelLabel;
    levelNum: number;
    message: string;
    context: NLogContext;
    caller: string | null;
    details: any;
    code: any;
    stack: string | null;
}

export interface NLogFilter {
    level?: NLogLevel | number;
    context?: string;
    search?: string;
    limit?: number;
}

export interface NLogExceptionResult {
    success: boolean;
    message: string;
    code: any;
    log: NLogEntry;
}

export interface NLogGlobalCaptureOptions {
    console?: boolean;
    errors?: boolean;
    rejections?: boolean;
    reporting?: boolean;
    passthrough?: boolean;
}

/** Décrit une mutation à ajouter au journal. */
export interface NJournalEntryInput {
    /** Nom de la table concernée. */
    table: string;
    /** Identifiant de ligne; une valeur absente ou `null` représente une entrée de table entière. */
    recordId?: string | number | null;
    [key: string]: any;
}

/** Représente une mutation enregistrée dans le journal. */
export interface NJournalEntry {
    id: number;
    timestamp: string;
    table: string;
    recordId: string | null;
    [key: string]: any;
}

/**
 * Stocke et consulte les dernières mutations de chaque table et ligne (`log/NJournal.js`).
 *
 * @example
 * const event = await NJournal.record({ table: 'users', recordId: 1, type: 'insert' });
 *
 * @example
 * const events = await NJournal.getAll(0, 'users');
 *
 * @example
 * const count = await NJournal.count('users');
 */
export class NJournal {
    static buildJournal(journal: NJournalEntryInput, table: string, recordId?: string | number | null): Promise<NJournalEntryInput | NJournalEntry>;
    static record(entry: NJournalEntryInput): Promise<NJournalEntry | null>;
    static update(entry: NJournalEntryInput): Promise<NJournalEntry | null>;
    static recordMany(entries: NJournalEntryInput[]): Promise<NJournalEntry[] | null>;
    static get(table: string, recordId?: string | number | null): Promise<NJournalEntry | null>;
    static getAll(id?: number, table?: string | null, recordId?: string | number | null): Promise<NJournalEntry[] | null>;
    static getLatestId(): Promise<number | null>;
    static setOnlineLastId(id: number | null): Promise<boolean>;
    static getOnlineLastId(): Promise<number | null>;
    static count(table?: string | null): Promise<number | null>;
    static clear(table?: string | null): Promise<boolean>;
}

/**
 * Gestionnaire statique de journalisation, de capture d'erreurs et de consultation des logs (`log/NLog.js`).
 */
export class NLog {
    static readonly LEVEL: Readonly<{
        DEBUG: 0;
        INFO: 1;
        WARN: 2;
        ERROR: 3;
        NONE: 99;
    }>;

    static readonly isConsoleEnabled: boolean;
    static readonly isTraceEnabled: boolean;
    static readonly isGlobalCaptureEnabled: boolean;

    static setConsoleEnabled(enabled?: boolean): typeof NLog;
    static setTraceEnabled(enabled?: boolean): typeof NLog;
    static setDirectory(
        directory: string | null,
        options?: {
            prefix?: string;
            maxFileSize?: number;
            maxFiles?: number;
        }
    ): typeof NLog;
    static getDirectory(): string | null;
    static getLogPath(date?: string | null): string | null;
    static flush(): Promise<void>;
    static debug(message: string, details?: any, context?: NLogContext): NLogEntry;
    static info(message: string, details?: any, context?: NLogContext): NLogEntry;
    static warn(message: string, details?: any, context?: NLogContext): NLogEntry;
    static error(message: string, errorOrDetails?: Error | any, context?: NLogContext): NLogEntry;
    static write(
        level: NLogLevel | number,
        message: string,
        details?: any,
        context?: NLogContext,
        extra?: { stack?: string | null; code?: any; caller?: string | null; skipConsole?: boolean }
    ): NLogEntry;
    static captureException(error: unknown, additionalContext?: Record<string, any>): NLogExceptionResult;
    static getLogs(filter?: NLogFilter | string | null): Promise<NLogEntry[]>;
    static export(format?: 'json' | 'text' | 'raw'): Promise<string | NLogEntry[]>;
    static clear(): Promise<typeof NLog>;
    static captureGlobal(enabled?: boolean, options?: NLogGlobalCaptureOptions | string): typeof NLog;
    static destroy(): void;
}

/* ========================================================================== *
 * 3. DOSSIER config/ (NConfig)                                               *
 * ========================================================================== */

export type NConfigPath = string | number | Array<string | number>;

/**
 * Gestionnaire statique de configuration applicative JSON en mémoire (`config/NConfig.js`).
 */
export class NConfig {
    static readonly isFrozen: boolean;
    static readonly isEmpty: boolean;

    static configure(config?: Record<string, any> | string): typeof NConfig;
    static has(path: NConfigPath): boolean;
    static get<T = any>(path: NConfigPath, fallback?: T): T;
    static getString(path: NConfigPath, fallback?: string): string;
    static getNumber(path: NConfigPath, fallback?: number): number;
    static getInt(path: NConfigPath, fallback?: number): number;
    static getFloat(path: NConfigPath, fallback?: number): number;
    static getBoolean(path: NConfigPath, fallback?: boolean): boolean;
    static getArray<T = any>(path: NConfigPath, fallback?: T[]): T[];
    static getObject<T extends Record<string, any> = Record<string, any>>(path: NConfigPath, fallback?: T): T;
    static set(path: NConfigPath, value: any): typeof NConfig;
    static merge(configObject: Record<string, any> | string): typeof NConfig;
    static remove(path: NConfigPath): boolean;
    static clear(): typeof NConfig;
    static freeze(): typeof NConfig;
    static require(requiredPaths?: NConfigPath[] | string): boolean;
    static all(sectionPath?: NConfigPath): Record<string, any>;
    static toJSON(): { frozen: boolean; data: Record<string, any> };
}

/* ========================================================================== *
 * 4. DOSSIER environment/ (NEnv)                                             *
 * ========================================================================== */

export type NEnvironmentType = 'browser' | 'worker' | 'node' | 'unknown';
export type NEnvironmentOS = 'android' | 'harmonyos' | 'ios' | 'windows' | 'macos' | 'linux' | 'unknown';
export type NEnvironmentBrowser = 'edge' | 'opera' | 'firefox' | 'chrome' | 'safari' | 'unknown';

export interface NEnvironmentInfo {
    type: NEnvironmentType;
    os: NEnvironmentOS;
    browser: NEnvironmentBrowser;
    isMobile: boolean;
    isTablet: boolean;
    isDesktop: boolean;
    isTouch: boolean;
    isOnline: boolean;
    isWebView: boolean;
    isSecureContext: boolean;
    isDarkMode: boolean;
    language: string;
    timezone: string;
}

/**
 * Inspecteur statique de l'environnement d'exécution (`environment/NEnv.js`).
 */
export class NEnv {
    static readonly type: NEnvironmentType;
    static readonly isBrowser: boolean;
    static readonly isNode: boolean;
    static readonly isWorker: boolean;
    static readonly os: NEnvironmentOS;
    static readonly isAndroid: boolean;
    static readonly isHarmonyOS: boolean;
    static readonly isIOS: boolean;
    static readonly isWindows: boolean;
    static readonly isMacOS: boolean;
    static readonly isLinux: boolean;
    static readonly browser: NEnvironmentBrowser;
    static readonly isMobile: boolean;
    static readonly isTablet: boolean;
    static readonly isDesktop: boolean;
    static readonly isTouch: boolean;
    static readonly isWebView: boolean;
    static readonly isOnline: boolean;
    static readonly isOffline: boolean;
    static readonly isSecureContext: boolean;
    static readonly isDarkMode: boolean;
    static readonly language: string;
    static readonly timezone: string;
    static readonly userAgent: string;
    static readonly info: NEnvironmentInfo;
    static isLocalServer(target?: string): boolean;
}

/* ========================================================================== *
 * 5. DOSSIER system/ (NSys)                                                    *
 * ========================================================================== */

export interface NSystemOptions extends NObjectOptions {
    watchNetwork?: boolean;
    onOnline?: (networkInfo: NSystemNetworkInfo) => void;
    onOffline?: (networkInfo: NSystemNetworkInfo) => void;
}

export interface NSystemMemoryInfo {
    used: number;
    total: number;
    limit: number;
    usagePercent: number;
    formattedUsed: string;
    formattedTotal: string;
}

export interface NSystemScreenInfo {
    width: number;
    height: number;
    viewportWidth: number;
    viewportHeight: number;
    pixelRatio: number;
    colorDepth: number;
    orientation: 'landscape' | 'portrait';
}

export interface NSystemNetworkInfo {
    online: boolean;
    effectiveType: string;
    downlinkMbps: number | null;
    rttMs: number | null;
    saveData: boolean;
}

export interface NSystemBatteryInfo {
    level: number;
    charging: boolean;
    chargingTime: number;
    dischargingTime: number;
}

export interface NSystemStorageQuota {
    usage: number;
    quota: number;
    usagePercent: number;
    formattedUsage: string;
    formattedQuota: string;
}

export interface NSystemMeasureResult<T = any> {
    success: boolean;
    label: string;
    durationMs: number;
    result: T | null;
    code?: string;
    error?: string;
}

export interface NNativeResponse<T = any> {
    status: boolean;
    code: string;
    data: T | null;
    error: string | null;
    requestId: string | null;
    meta: Record<string, any> | null;
}

/**
 * Informations matérielles, mesures de performance, presse-papiers et passerelle native (`system/NSys.js`).
 */
export class NSys {
    static readonly cpuCores: number;
    static readonly arch: string;
    static readonly deviceMemory: number | null;
    static readonly memory: NSystemMemoryInfo;
    static readonly screen: NSystemScreenInfo;
    static readonly network: NSystemNetworkInfo;

    static uptime(inSeconds?: boolean): number;
    static hrtime(): number;
    static measure<T = any>(label: string, fn: () => T | Promise<T>): Promise<NSystemMeasureResult<T>>;
    static getBattery(): Promise<NSystemBatteryInfo | null>;
    static getStorageQuota(): Promise<NSystemStorageQuota>;
    static copyToClipboard(text: string): Promise<boolean>;
    static readFromClipboard(): Promise<string>;
    static getBrowserUrl(): string;
    static setBrowserTitle(title: string): void;
    static setBrowserUrl(url: string, state?: any): void;
    static pushBrowserUrl(url: string, state?: any): void;
    static browserBack(): void;
    static openUrl(url: string, target?: string): Window | null;
    static loadUrl(url: string): void;
    static share(data?: { title?: string; text?: string; url?: string }): Promise<boolean>;
    static watchNetwork(
        enable?: boolean,
        callbacks?: {
            onOnline?: (networkInfo: NSystemNetworkInfo) => void;
            onOffline?: (networkInfo: NSystemNetworkInfo) => void;
        }
    ): typeof NSys;
    static invokeNative<T = any>(params?: Record<string, any>): Promise<NNativeResponse<T>>;
    static getSnapshot(): Promise<Record<string, any>>;
    static toJSON(): Record<string, any>;
}

/* ========================================================================== *
 * 6. DOSSIER utils/ (11 classes utilitaires)                                 *
 * ========================================================================== */

/**
 * Utilitaire statique d'opérations cryptographiques, de hachage et d'encodage Base64 (`utils/NCrypto.js`).
 */
export class NCrypto {
    static isWebCryptoAvailable(): boolean;
    static randomBytes(length?: number): Uint8Array;
    static bytesToBase64(bytes: Uint8Array | ArrayBuffer): string;
    static base64ToBytes(base64: string): Uint8Array;
    static encodeBase64(text: string): string;
    static decodeBase64(base64: string): string;

    static sha256(
        data: string | Uint8Array | ArrayBuffer,
        outputFormat?: 'hex' | 'base64' | 'bytes'
    ): Promise<string | Uint8Array>;

    static generateKeyPair(options?: { extractable?: boolean }): Promise<CryptoKeyPair | null>;
    static exportPublicKeyToPem(publicKey: CryptoKey): Promise<string>;
    static importPublicKeyFromPem(pemKey: string): Promise<CryptoKey | null>;
    static exportPrivateKeyToPem(privateKey: CryptoKey): Promise<string>;
    static importPrivateKeyFromPem(pemKey: string): Promise<CryptoKey | null>;

    static encrypt(data: string, publicKey: CryptoKey): Promise<string | null>;
    static decrypt(encryptedPayload: string, privateKey: CryptoKey): Promise<string | null>;

    static encryptWithPassword(
        data: string,
        password: string,
        options?: { iterations?: number }
    ): Promise<string | null>;
    static decryptWithPassword(encryptedPayload: string, password: string): Promise<string | null>;

    static getLocalKeyPersistence(): 'persistent' | 'memory' | 'unknown';
    static encryptLocal(data: string): Promise<string | null>;
    static decryptLocal(encryptedData: string): Promise<string | null>;
}

export interface NStringCompareOptions {
    caseSensitive?: boolean;
    ignoreCase?: boolean;
    ignoreAccents?: boolean;
    ignoreSpecialChars?: boolean;
    ignoreSpaces?: boolean;
    trim?: boolean;
}

export interface NStringIndexOfOptions {
    caseSensitive?: boolean;
    ignoreCase?: boolean;
    ignoreAccents?: boolean;
    fromIndex?: number;
    last?: boolean;
}

export interface NStringMaskOptions {
    visibleStart?: number;
    visibleEnd?: number;
    maskChar?: string;
}

/**
 * Manipulation, comparaison, transformation de casse et formatage de chaînes (`utils/NStr.js`).
 */
export class NStr {
    static isString(value: any): value is string;
    static isEmpty(text: any): boolean;
    static isAlphanumeric(text: string): boolean;
    static equals(textA: string | null | undefined, textB: string | null | undefined, options?: NStringCompareOptions | string | boolean): boolean;
    static contains(text: string | null | undefined, search: string | null | undefined, options?: NStringCompareOptions | string | boolean): boolean;
    static indexOf(text: string | null | undefined, search: string | null | undefined, options?: NStringIndexOfOptions | string): number;
    static startsWith(text: string | null | undefined, prefix: string | null | undefined, options?: NStringCompareOptions | string | boolean): boolean;
    static endsWith(text: string | null | undefined, suffix: string | null | undefined, options?: NStringCompareOptions | string | boolean): boolean;
    static toUpper(text: string): string;
    static toLower(text: string): string;
    static capitalize(text: string): string;
    static toTitleCase(text: string): string;
    static toCamelCase(text: string): string;
    static toPascalCase(text: string): string;
    static toSnakeCase(text: string): string;
    static toKebabCase(text: string): string;
    static trim(text: string, chars?: string | null): string;
    static cleanSpaces(text: string): string;
    static removeAccents(text: string): string;
    static slugify(text: string, separator?: string): string;
    static escapeHtml(text: string): string;
    static unescapeHtml(text: string): string;
    static split(text: string | null | undefined, separator?: string | RegExp, limit?: number): string[];
    static splitAt<T = string | null>(text: string | null | undefined, separator: string | RegExp, index: number, defaultValue?: T): string | T;
    static insertEvery(text: string | number, step?: number, separator?: string, fromEnd?: boolean): string;
    static truncate(text: string, maxLength: number, suffix?: string): string;
    static padStart(text: string | number, length: number, padChar?: string): string;
    static padEnd(text: string | number, length: number, padChar?: string): string;
    static repeat(text: string, count: number): string;
    static reverse(text: string): string;
    static replace(
        text: string,
        search: string | RegExp,
        replacement: string | ((substring: string, ...args: any[]) => string)
    ): string;
    static replaceAll(text: string, search: string, replacement: string): string;
    static template(text: string, data?: Record<string, any> | string): string;
    static mask(text: string | number, options?: NStringMaskOptions | string): string;
    static countOccurrences(text: string | null | undefined, subString: string | null | undefined, options?: NStringCompareOptions | string | boolean): number;
    static wordCount(text: string): number;
    static random(length?: number, charset?: string): string;
    static uuid(): string;
    static isUuid(value: any): boolean;
    static uid(prefix?: string, randomLength?: number): string;
}

/**
 * Options de `NNumber.format` : nombre de décimales (0 à 100) et séparateurs littéraux.
 */
export interface NNumberFormatOptions {
    decimals?: number;
    thousandsSeparator?: string;
    decimalSeparator?: string;
}

/**
 * Utilitaire statique de validation, calcul et formatage des nombres (`utils/NNumber.js`).
 */
export class NNumber {
    static isNumber(value: any): value is number;
    static isNumeric(value: any): boolean;
    static isInteger(value: any): boolean;
    static isFloat(value: any): boolean;
    static isPositive(value: any, includeZero?: boolean): boolean;
    static isNegative(value: any, includeZero?: boolean): boolean;
    static isEven(value: any): boolean;
    static isOdd(value: any): boolean;
    static isBetween(value: any, min: number, max: number, inclusive?: boolean): boolean;
    static equals(numA: any, numB: any, tolerance?: number): boolean;
    static toInt(value: any, defaultValue?: number, radix?: number): number;
    static toFloat(value: any, defaultValue?: number): number;
    static round(value: any, decimals?: number): number;
    static floor(value: any, decimals?: number): number;
    static ceil(value: any, decimals?: number): number;
    static clamp(value: any, min: number, max: number): number;
    static percentage(part: any, total: any, decimals?: number): number;
    static percentageOf(percent: any, total: any, decimals?: number): number;
    static sum(numbers?: any[]): number;
    static average(numbers?: any[], decimals?: number): number;
    static min(numbers?: any[]): number | null;
    static max(numbers?: any[]): number | null;
    static randomInt(min?: number, max?: number): number;
    static randomFloat(min?: number, max?: number, decimals?: number): number;
    static format(value: any, options?: NNumberFormatOptions | string): string;
    static formatBytes(bytes: number | string, decimals?: number): string;
    static pad(value: number | string, length?: number): string;
}

export type NDateInput = Date | string | number | null | undefined;

/**
 * Utilitaire statique de manipulation, comparaison et formatage des dates et heures (`utils/NDate.js`).
 */
export class NDate {
    static now(format?: string, utc?: boolean): string;
    static nowDate(format?: string, utc?: boolean): string;
    static nowTime(format?: string, utc?: boolean): string;
    static timestamp(inSeconds?: boolean): number;
    static create(year: number, month?: number, day?: number, hours?: number, minutes?: number, seconds?: number, ms?: number): Date | null;
    static toDate(value: NDateInput): Date | null;
    static isValid(value: any): boolean;
    static isLeapYear(yearOrDate: number | NDateInput): boolean;
    static isToday(value: NDateInput): boolean;
    static isPast(value: NDateInput, reference?: NDateInput): boolean;
    static isFuture(value: NDateInput, reference?: NDateInput): boolean;
    static isWeekend(value: NDateInput): boolean;
    static isWeekday(value: NDateInput): boolean;
    static equals(dateA: NDateInput, dateB: NDateInput, options?: { ignoreTime?: boolean } | string): boolean;
    static isBefore(dateA: NDateInput, dateB: NDateInput): boolean;
    static isAfter(dateA: NDateInput, dateB: NDateInput): boolean;
    static isBetween(value: NDateInput, start: NDateInput, end: NDateInput, inclusive?: boolean): boolean;
    static getYear(value: NDateInput): number | null;
    static getMonth(value: NDateInput): number | null;
    static getDay(value: NDateInput): number | null;
    static getDayOfWeek(value: NDateInput): number | null;
    static getHours(value: NDateInput): number | null;
    static getMinutes(value: NDateInput): number | null;
    static getSeconds(value: NDateInput): number | null;
    static daysInMonth(yearOrDate: number | NDateInput, month?: number): number | null;
    static addYears(value: NDateInput, years: number): Date | null;
    static addMonths(value: NDateInput, months: number): Date | null;
    static addDays(value: NDateInput, days: number): Date | null;
    static addHours(value: NDateInput, hours: number): Date | null;
    static addMinutes(value: NDateInput, minutes: number): Date | null;
    static addSeconds(value: NDateInput, seconds: number): Date | null;
    static startOfDay(value: NDateInput): Date | null;
    static endOfDay(value: NDateInput): Date | null;
    static startOfMonth(value: NDateInput): Date | null;
    static endOfMonth(value: NDateInput): Date | null;
    static startOfYear(value: NDateInput): Date | null;
    static endOfYear(value: NDateInput): Date | null;
    static diffInSeconds(dateA: NDateInput, dateB: NDateInput, absolute?: boolean): number | null;
    static diffInMinutes(dateA: NDateInput, dateB: NDateInput, absolute?: boolean): number | null;
    static diffInHours(dateA: NDateInput, dateB: NDateInput, absolute?: boolean): number | null;
    static diffInDays(dateA: NDateInput, dateB: NDateInput, absolute?: boolean): number | null;
    static getAge(birthDate: NDateInput, referenceDate?: NDateInput): number | null;
    static format(value: NDateInput, pattern?: string): string;
    static toSql(value?: NDateInput, includeTime?: boolean): string;
    static toIso(value?: NDateInput): string;
}

export interface NAmountValidOptions {
    /** Autorise les montants négatifs (`false` par défaut). */
    allowNegative?: boolean;
    /** Autorise le montant `0` (`true` par défaut). */
    allowZero?: boolean;
}

export interface NAmountFormatOptions {
    /** Nombre de décimales, entier de `0` à `15` (`2` par défaut). */
    decimals?: number;
    /** Séparateur des milliers (`' '` par défaut). */
    thousandsSeparator?: string;
    /** Séparateur décimal (`','` par défaut). */
    decimalSeparator?: string;
    /** Position du symbole de devise (`'after'` par défaut). */
    symbolPosition?: 'after' | 'before';
    /** Affiche `+` devant les montants positifs (`false` par défaut). */
    showPlusSign?: boolean;
}

/**
 * Utilitaire statique de validation, d'analyse et de formatage des montants financiers (`utils/NAmount.js`).
 *
 * @example
 * NAmount.isValid('1 250,00 €'); // true
 *
 * @example
 * NAmount.parse('(1 500,00 €)'); // -1500
 *
 * @example
 * NAmount.format(75000, 'FCFA', { decimals: 0 }); // '75 000 FCFA'
 */
export class NAmount {
    static isValid(value: string, options?: NAmountValidOptions): boolean;
    static parse(value: string, fallback?: number): number;
    static parse(value: string, fallback: null): number | null;
    static parse(value: string, fallback?: number | null): number | null;
    static format(amount: number | string, currency?: string, options?: NAmountFormatOptions): string;
}

export interface NEmailParsed {
    email: string;
    local: string;
    baseLocal: string;
    tag: string | null;
    domain: string;
    tld: string;
}

export interface NEmailNormalizeOptions {
    stripPlusTag?: boolean;
    stripGmailDots?: boolean;
}

export interface NEmailMaskOptions {
    maskChar?: string;
    visibleStart?: number;
    visibleEnd?: number;
    maskDomain?: boolean;
}

/**
 * Utilitaire statique de validation, normalisation et traitement des adresses e-mail (`utils/NEmail.js`).
 */
export class NEmail {
    static isValid(email: unknown): boolean;
    static isFreeProvider(email: string | null | undefined, customProviders?: string | string[]): boolean;
    static isDisposable(email: string | null | undefined, customBlacklist?: string | string[]): boolean;
    static isBusiness(email: string | null | undefined): boolean;
    static hasDomain(email: string | null | undefined, allowedDomains: string | string[], allowSubdomains?: boolean): boolean;
    static normalize(email: string | null | undefined, options?: NEmailNormalizeOptions | string): string;
    static equals(emailA: string | null | undefined, emailB: string | null | undefined, options?: NEmailNormalizeOptions | string): boolean;
    static parse(email: string | null | undefined): NEmailParsed | null;
    static getLocalPart(email: string | null | undefined, stripPlusTag?: boolean): string;
    static getDomain(email: string | null | undefined): string;
    static getTld(email: string | null | undefined): string;
    static mask(email: string | null | undefined, options?: NEmailMaskOptions | string): string;
    static formatDisplay(email: string | null | undefined, displayName?: string): string;
    static extractFromText(text: string | null | undefined, unique?: boolean): string[];
}

export type NPhoneInput = string | number | null | undefined;

/**
 * Utilitaire statique de validation, normalisation et formatage des numéros de téléphone (`utils/NPhone.js`).
 */
export class NPhone {
    static clean(phone: NPhoneInput, keepPlus?: boolean): string;
    static isValid(
        phone: unknown,
        options?: { countryCode?: string | number; minLength?: number; maxLength?: number; requireCountryCode?: boolean } | string
    ): boolean;
    static isE164(phone: unknown): boolean;
    static equals(phoneA: NPhoneInput, phoneB: NPhoneInput, defaultCountryCode?: string | number): boolean;
    static toE164(phone: NPhoneInput, defaultCountryCode?: string | number, stripLeadingZero?: boolean): string;
    static toNational(phone: NPhoneInput, countryCode?: string | number, nationalPrefix?: string): string;
    static getCountryCode(phone: NPhoneInput): string;
    static format(
        phone: NPhoneInput,
        options?: { groupSize?: number; separator?: string; countryCode?: string | number } | string
    ): string;
    static mask(
        phone: NPhoneInput,
        options?: { maskChar?: string; visibleStart?: number; visibleEnd?: number } | string
    ): string;
    static toTelUri(phone: NPhoneInput, scheme?: 'tel' | 'sms'): string;
    static toWhatsAppUrl(phone: NPhoneInput, message?: string): string;
}

export interface NUrlParsed {
    href: string;
    protocol: string;
    origin: string;
    host: string;
    hostname: string;
    port: string;
    pathname: string;
    search: string;
    query: Record<string, string | string[]>;
    hash: string;
    username: string;
    password: string;
    isRelative: boolean;
}

export interface NUrlValidOptions {
    allowedProtocols?: string[];
    allowRelative?: boolean;
    requireTld?: boolean;
}

export interface NUrlNormalizeOptions {
    stripTrailingSlash?: boolean;
    stripHash?: boolean;
    stripQuery?: boolean;
    sortQuery?: boolean;
}

export interface NUrlBuildParts {
    base?: string;
    protocol?: string;
    hostname?: string;
    port?: string | number;
    path?: string | string[];
    query?: Record<string, any> | string;
    hash?: string;
}

/**
 * Manipulation d'URLs, Query Strings et obfuscation réversible d'identifiants (`utils/NUrl.js`).
 */
export class NUrl {
    static isValid(url: any, options?: NUrlValidOptions | string): boolean;
    static isAbsolute(url: string): boolean;
    static isRelative(url: string): boolean;
    static isHttps(url: string): boolean;
    static isSameOrigin(urlA: string, urlB: string): boolean;
    static equals(urlA: string, urlB: string, options?: NUrlNormalizeOptions | string): boolean;
    static parse(url: string): NUrlParsed | null;
    static getProtocol(url: string): string;
    static getDomain(url: string, stripWww?: boolean): string;
    static getPath(url: string): string;
    static getPathSegments(url: string): string[];
    static getHash(url: string): string;
    static parseQueryString(queryOrUrl: string): Record<string, string | string[]>;
    static stringifyQueryParams(params: Record<string, any> | string, prefixQuestionMark?: boolean): string;
    static getQueryParam<T = any>(url: string, paramName: string, fallback?: T): string | string[] | T;
    static setQueryParams(url: string, params: Record<string, any> | string): string;
    static removeQueryParams(url: string, paramNames: string | string[]): string;
    static join(...segments: string[]): string;
    static build(parts?: NUrlBuildParts | string): string;
    static normalize(url: string, options?: NUrlNormalizeOptions | string): string;
    static encode(value: string | number): string;
    static decode(encodedValue: string): string;
    static encodeBase64Url(text: string | number): string;
    static decodeBase64Url(base64Url: string): string;
    static encodeId(idOrValue: string | number, salt?: string): string;
    static decodeId(token: string, salt?: string, asNumber?: boolean): string | number | null;
}

export type NJsonPath = string | number | Array<string | number>;
export type NJsonValue = Record<string, any> | any[];
export type NJsonInput = NJsonValue | null | undefined;

/**
 * Utilitaire statique de validation, sérialisation et manipulation de structures JSON (`utils/NJson.js`).
 */
export class NJson {
    static isValid(str: any, options?: { requireObjectOrArray?: boolean }): boolean;
    static isNJson(value: any): value is NJsonValue;
    static isPlainObject(value: unknown): value is Record<string, any>;
    static isEmpty(value: NJsonInput): boolean;
    static size(value: NJsonInput, path?: NJsonPath): number;
    static count(value: NJsonInput, path?: NJsonPath): number;
    static parse(value: any, fallback?: null, reviver?: (key: string, value: any) => any): unknown | null;
    static parse<T>(value: any, fallback: T, reviver?: (key: string, value: any) => any): unknown | T;
    static stringify(
        value: any,
        options?: { pretty?: boolean; indent?: number; sortKeys?: boolean; fallback?: string }
    ): string;
    static prettify(value: NJsonValue, indent?: number): string;
    static minify(value: NJsonValue): string;
    static clone<T = any>(value: T): T;
    static equals(a: NJsonInput, b: NJsonInput): boolean;
    static merge<T extends Record<string, any> = Record<string, any>>(...objects: Record<string, any>[]): T;
    static get<T = any>(data: NJsonInput, path: NJsonPath, fallback?: T): T;
    static getNumber(data: NJsonInput, path: NJsonPath, fallback?: number | null): number | null;
    static getInt(data: NJsonInput, path: NJsonPath, fallback?: number | null): number | null;
    static getFloat(data: NJsonInput, path: NJsonPath, fallback?: number | null): number | null;
    static getString(data: NJsonInput, path: NJsonPath, fallback?: string): string;
    static getBoolean(data: NJsonInput, path: NJsonPath, fallback?: boolean): boolean;
    static getFunction<T extends (...args: any[]) => any = (...args: any[]) => any>(data: NJsonInput, path: NJsonPath, fallback?: T | null): T | null;
    static getArray<T = any>(data: NJsonInput, path: NJsonPath, fallback?: T[]): T[];
    static getObject<T extends Record<string, any> = Record<string, any>>(data: NJsonInput, path: NJsonPath, fallback?: T | null): T | null;
    static has(data: NJsonInput, path: NJsonPath): boolean;
    static set<T = any>(data: T, path: NJsonPath, value: any): T;
    static remove(data: NJsonInput, path: NJsonPath): boolean;
    static pick<T extends Record<string, any>, K extends keyof T>(obj: T, keys?: K[]): Pick<T, K>;
    static omit<T extends Record<string, any>, K extends keyof T>(obj: T, keysToOmit?: K[]): Omit<T, K>;
    static flatten(obj: Record<string, any>, separator?: string, prefix?: string): Record<string, any>;
    static unflatten(flatObj: Record<string, any>, separator?: string): Record<string, any>;
    static forEach(
        data: NJsonInput,
        callback: (value: any, keyOrIndex: string | number, source: any) => boolean | void
    ): boolean;
    static forEachAsync(
        data: NJsonInput,
        callback: (value: any, keyOrIndex: string | number, source: any) => Promise<boolean | void> | boolean | void
    ): Promise<boolean>;
}

export interface NPasswordRules {
    minLength?: number;
    maxLength?: number;
    requireUppercase?: boolean;
    requireLowercase?: boolean;
    requireNumber?: boolean;
    requireSpecial?: boolean;
    disallowSpaces?: boolean;
}

export interface NPasswordStrengthResult {
    score: number;
    level: 'very-weak' | 'weak' | 'medium' | 'strong' | 'very-strong';
    entropy: number;
    isValid: boolean;
    missingRules: string[];
}

/**
 * Utilitaire statique de validation, génération et hachage de mots de passe et codes PIN (`utils/NPassword.js`).
 */
export class NPassword {
    static isValid(password: any, options?: NPasswordRules | string): boolean;
    static evaluate(password: string, options?: NPasswordRules | string): NPasswordStrengthResult;
    static calculateEntropy(password: string): number;
    static isCommon(password: string): boolean;
    static generate(
        length?: number,
        options?: {
            uppercase?: boolean;
            lowercase?: boolean;
            numbers?: boolean;
            symbols?: boolean;
            excludeSimilar?: boolean;
        } | string
    ): string | null;
    static generatePin(length?: number): string | null;
    static hash(password: string): Promise<string | null>;
    static verify(plainPassword: string, storedHash: string): Promise<boolean>;
    static timingSafeEquals(a: string, b: string): boolean;
}

/**
 * Utilitaire statique de validation, de consultation, de transformation et de tri de tableaux (`utils/NArray.js`).
 * Les méthodes renvoient de nouveaux tableaux et ne modifient jamais leur entrée.
 *
 * @example
 * NArray.sortBy([30, 10, 20], 'desc'); // [30, 20, 10]
 *
 * @example
 * NArray.union([1, 2], [2, 3]); // [1, 2, 3]
 *
 * @example
 * NArray.first([10, 20, 30], 2); // [10, 20]
 */
export class NArray {
    static isArray(value: unknown): value is unknown[];
    static isEmpty(list: unknown): boolean;
    static size<T = unknown>(list: readonly T[] | null | undefined, predicate?: (item: T, index: number) => boolean): number;
    static count<T = unknown>(list: readonly T[] | null | undefined, predicate?: (item: T, index: number) => boolean): number;
    static equals(listA: readonly unknown[] | null | undefined, listB: readonly unknown[] | null | undefined, ignoreOrder?: boolean): boolean;
    static contains<T = unknown>(list: readonly T[] | null | undefined, target: unknown, key?: string): boolean;
    static get<T>(list: readonly T[] | null | undefined, index: number): T | undefined;
    static get<T, F>(list: readonly T[] | null | undefined, index: number, fallback: F): T | F;
    static first<T>(list: readonly T[] | null | undefined): T | undefined;
    static first<T>(list: readonly T[] | null | undefined, count: number): T[];
    static last<T>(list: readonly T[] | null | undefined): T | undefined;
    static last<T>(list: readonly T[] | null | undefined, count: number): T[];
    static insertAt<T>(list: readonly T[] | null | undefined, index: number, ...items: T[]): T[];
    static removeAt<T>(list: readonly T[] | null | undefined, index: number): T[];
    static removeValue<T>(list: readonly T[] | null | undefined, valueToRemove: unknown, key?: string): T[];
    static sortBy<T>(list: readonly T[] | null | undefined, order?: 'asc' | 'desc', key?: string): T[];
    static shuffle<T>(list: readonly T[] | null | undefined): T[];
    static union<T>(...lists: ReadonlyArray<readonly T[] | null | undefined>): T[];
    static forEach<T>(list: readonly T[] | null | undefined, callback: (item: T, index: number, list: readonly T[]) => boolean | void): void;
    static forEachAsync<T>(list: readonly T[] | null | undefined, callback: (item: T, index: number, list: readonly T[]) => Promise<boolean | void> | boolean | void): Promise<void>;
}


/* ========================================================================== *
 * 7. DOSSIER database/ (NSql, NIndexedDB, NStorage, NCookie)                 *
 * ========================================================================== */

export interface NSqlPrimaryKeyInfo {
    name: string;
    type: string;
    isAutoIncrement: boolean;
}

export interface NSqlExecuteResult<T = Record<string, any>> {
    rows: T[];
    rowsModified: number;
    lastInsertRowId: number | string | null;
}

export interface NSqlTableColumn {
    name: string;
    type: string;
    notnull: boolean;
    default: any;
    pk: number;
}

export interface NSqlTableStruct {
    name: string;
    columns: NSqlTableColumn[];
}

export interface NSqlOptions {
    name?: string;
    wasmPath?: string | ((filename: string) => string);
    dbBinaryData?: Uint8Array;
    dbBase64Data?: string;
    dbBaseData?: string;
    dbBaseDataUrl?: string;
    dbStructure?: Record<string, string>;
    dbStructureUrl?: string;
    persist?: boolean;
    ignorePersisted?: boolean;
}

/**
 * Gestionnaire de base de données relationnelle SQLite natif / WebAssembly (`database/NSql.js`).
 */
export class NSql extends NObject {
    readonly name: string;
    readonly isInitialized: boolean;
    readonly isOpen: boolean;
    readonly isNative: boolean;
    readonly rawDatabase: any | null;

    constructor();

    protected init(options?: NSqlOptions): void;
    open(): Promise<boolean>;
    static create(options?: NSqlOptions): NSql;
    close(): boolean;
    scheduleAutoSave(delayMs?: number): void;
    cancelAutoSave(): boolean;
    flushAutoSave(): Promise<Uint8Array | null>;
    createTable(tableName: string, sqlCreateTable: string): Promise<boolean>;
    createTables(dbStructure: Record<string, string>): Promise<boolean>;
    query(sql: string, params?: any[] | Record<string, any>): Promise<boolean>;
    execute<T = Record<string, any>>(
        sql: string,
        params?: any[] | Record<string, any>
    ): Promise<NSqlExecuteResult<T> | null>;
    select<T = Record<string, any>>(sql: string, params?: any[] | Record<string, any>): Promise<T[]>;
    selectOne<T = Record<string, any>>(sql: string, params?: any[] | Record<string, any>): Promise<T | null>;
    selectAll<T = Record<string, any>>(tableName: string): Promise<T[]>;
    selectAsList(sql: string, params?: any[] | Record<string, any>): Promise<any[] | Record<string, any[]> | null>;
    countRows(tableName: string): Promise<number>;
    insert(tableName: string, data: Record<string, any>): Promise<string | number | boolean>;
    update(tableName: string, data: Record<string, any>, condition: string, params?: any[] | Record<string, any>): Promise<number>;
    delete(tableName: string, condition: string, params?: any[] | Record<string, any>): Promise<number>;
    getTableFields(tableName: string): Promise<string[]>;
    getPrimaryKey(tableName: string): Promise<string | string[] | null>;
    getNextId(tableName: string): Promise<number>;
    generatePrimaryKeyValue(tableName: string): Promise<number>;
    getDbStruct(): Promise<NSqlTableStruct[]>;
    export(): Promise<Uint8Array | null>;
    exportBase64(): Promise<string>;
    clear(): Promise<boolean>;
    deleteDb(): Promise<boolean>;
    buildSearchClause(queryText: string, fields: string[]): { where: string; order: string; params: Record<string, string> } | null;
    buildLimitClause(limit: number, offset?: number): string;
    destroy(): void;
}

export interface NIndexedDBOptions {
    /** Chiffre les clés primaires pour cette opération ou cette instance. */
    encryptKey?: boolean;
    /** Chiffre les données enregistrées pour cette opération ou cette instance. */
    encryptData?: boolean;
}

export interface NIndexedDBIndexConfig {
    name: string;
    keyPath: string | string[];
    unique?: boolean;
    multiEntry?: boolean;
}

export interface NIndexedDBStoreConfig {
    name: string;
    keyPath?: string | string[] | null;
    autoIncrement?: boolean;
    indexes?: NIndexedDBIndexConfig[];
}

export interface NIndexedDBConfig extends NIndexedDBOptions {
    name?: string;
    version?: number;
    stores?: NIndexedDBStoreConfig[];
}

/**
 * Gestionnaire asynchrone IndexedDB multi-stores et multi-instances (`database/NIndexedDB.js`).
 *
 * @example
 * const db = new NIndexedDB({ name: 'app_db' });
 * await db.open();
 *
 * @example
 * await db.put('ntable', { id: 1, value: 'local' });
 * const value = await db.get('ntable', 1);
 *
 * @example
 * await db.cursor('ntable', (value, key) => console.log(key, value), 'prev');
 */
export class NIndexedDB extends NObject {
    static readonly isAvailable: boolean;

    readonly isAvailable: boolean;
    readonly name: string;
    readonly version: number;
    readonly isOpen: boolean;
    readonly storeNames: string[];
    readonly isKeyEncrypted: boolean;
    readonly isDataEncrypted: boolean;

    constructor();

    protected init(options?: NIndexedDBConfig): void;
    static create(options?: NIndexedDBConfig): NIndexedDB;

    open(): Promise<boolean>;
    close(): boolean;
    deleteDatabase(): Promise<boolean>;
    destroy(): void;

    add(
        storeName: string,
        value: any,
        keyOrOptions?: IDBValidKey | NIndexedDBOptions,
        options?: NIndexedDBOptions
    ): Promise<IDBValidKey | null>;
    put(
        storeName: string,
        value: any,
        keyOrOptions?: IDBValidKey | NIndexedDBOptions,
        options?: NIndexedDBOptions
    ): Promise<IDBValidKey | null>;
    get<T = any>(storeName: string, key: IDBValidKey): Promise<T | null>;
    getAll<T = any>(
        storeName: string,
        query?: IDBKeyRange | IDBValidKey,
        count?: number
    ): Promise<T[]>;
    getAllKeys(
        storeName: string,
        query?: IDBKeyRange | IDBValidKey,
        count?: number
    ): Promise<IDBValidKey[]>;
    delete(storeName: string, key: IDBValidKey | IDBKeyRange): Promise<boolean>;
    clear(storeName: string): Promise<boolean>;
    count(storeName: string, query?: IDBKeyRange | IDBValidKey): Promise<number>;

    getByIndex<T = any>(storeName: string, indexName: string, key: any): Promise<T | null>;
    getAllByIndex<T = any>(
        storeName: string,
        indexName: string,
        query?: any,
        count?: number
    ): Promise<T[]>;
    getAllKeysByIndex(
        storeName: string,
        indexName: string,
        query?: any,
        count?: number
    ): Promise<IDBValidKey[]>;
    countByIndex(storeName: string, indexName: string, query?: any): Promise<number>;

    putMany(storeName: string, items: any[], options?: NIndexedDBOptions): Promise<number>;
    deleteMany(storeName: string, keys: IDBValidKey[]): Promise<number>;
    cursor<T = any>(
        storeName: string,
        callback: (value: T, key: IDBValidKey) => boolean | Promise<boolean | void> | void,
        direction?: IDBCursorDirection,
        query?: IDBKeyRange | IDBValidKey
    ): Promise<number>;
}

/**
 * Façade statique d'accès au magasin IndexedDB global par défaut (`database/NIDB.js`).
 *
 * @example
 * await NIDB.put('user_1', { name: 'Alice' });
 * const user = await NIDB.get('user_1');
 *
 * @example
 * const items = await NIDB.getAll();
 * const keys = await NIDB.getAllKeys();
 *
 * @example
 * await NIDB.cursor((data, key) => console.log(key, data));
 */
export class NIDB {
    static readonly isAvailable: boolean;
    static readonly instance: NIndexedDB;
    static dbName: string;
    static version: number;
    static readonly storeName: string;
    static readonly isOpen: boolean;

    static open(): Promise<boolean>;
    static close(): void;
    static deleteDatabase(): Promise<boolean>;

    static add(key: IDBValidKey, data: any, options?: NIndexedDBOptions): Promise<IDBValidKey | null>;
    static put(key: IDBValidKey, data: any, options?: NIndexedDBOptions): Promise<IDBValidKey | null>;
    static get<T = any>(key: IDBValidKey): Promise<T | null>;
    static has(key: IDBValidKey): Promise<boolean>;
    static getAll<T = any>(): Promise<T[]>;
    static getAllKeys(): Promise<IDBValidKey[]>;
    static delete(key: IDBValidKey): Promise<boolean>;
    static clear(): Promise<boolean>;
    static count(): Promise<number>;
    static putMany(items: Array<
        | { key: IDBValidKey; data?: any }
        | { ntable_KEY: IDBValidKey; ntable_DATA?: any }
    >): Promise<number>;
    static deleteMany(keys: IDBValidKey[]): Promise<number>;
    static cursor<T = any>(
        callback: (data: T, key: IDBValidKey) => boolean | Promise<boolean | void> | void
    ): Promise<number>;
}

/**
 * Gestionnaire de stockage synchrone clé-valeur avec contextes et TTL (`database/NStorage.js`).
 */
export interface NStorageContext {
    readonly context: string;
    readonly length: number;
    set(key: string, value: any, ttl?: number): boolean;
    get<T = any>(key: string, defaultValue?: T): T;
    getString(key: string, defaultValue?: string): string;
    getNumber(key: string, defaultValue?: number): number;
    getBoolean(key: string, defaultValue?: boolean): boolean;
    getJson<T = Record<string, any>>(key: string, defaultValue?: T): T;
    getArray<T = any>(key: string, defaultValue?: T[]): T[];
    has(key: string): boolean;
    remove(key: string): boolean;
    clear(): boolean;
    keys(): string[];
    toObject(): Record<string, any>;
}

/**
 * Gestionnaire statique de stockage synchrone clé-valeur avec contextes et TTL (`database/NStorage.js`).
 *
 * @example
 * NStorage.set('theme', 'dark');
 * const theme = NStorage.getString('theme');
 *
 * @example
 * const adminStorage = NStorage.withContext('admin');
 * adminStorage.set('token', 'secret');
 *
 * @example
 * NStorage.setContext('app');
 * NStorage.set('session', { id: 1 }, 3600);
 */
export class NStorage {
    static readonly driver: 'localStorage' | 'sessionStorage' | 'memory' | null;
    static readonly isAvailable: boolean;
    static readonly context: string;
    static readonly length: number;

    static setContext(context?: string): typeof NStorage;
    static withContext(context: string): NStorageContext;
    static set(key: string, value: any, ttl?: number): boolean;
    static get<T = any>(key: string, defaultValue?: T): T;
    static getString(key: string, defaultValue?: string): string;
    static getNumber(key: string, defaultValue?: number): number;
    static getBoolean(key: string, defaultValue?: boolean): boolean;
    static getJson<T = Record<string, any>>(key: string, defaultValue?: T): T;
    static getArray<T = any>(key: string, defaultValue?: T[]): T[];
    static has(key: string): boolean;
    static remove(key: string): boolean;
    static clear(): boolean;
    static keys(): string[];
    static toObject(): Record<string, any>;
    static destroy(): void;
}

export interface NCookieOptions {
    maxAge?: number;
    days?: number;
    expires?: Date | string | number;
    path?: string;
    domain?: string;
    secure?: boolean;
    sameSite?: 'Strict' | 'Lax' | 'None';
}

/**
 * Gestionnaire statique de cookies HTTP côté client (`database/NCookie.js`).
 */
export class NCookie {
    static readonly isAvailable: boolean;
    static readonly driver: 'cookie' | 'memory';
    static readonly length: number;

    static set(name: string, value: any, options?: NCookieOptions | string | number): boolean;
    static get<T = any>(name: string, defaultValue?: T): T;
    static getString(name: string, defaultValue?: string): string;
    static getNumber(name: string, defaultValue?: number): number;
    static getBoolean(name: string, defaultValue?: boolean): boolean;
    static getJson<T = Record<string, any>>(name: string, defaultValue?: T): T;
    static getArray<T = any>(name: string, defaultValue?: T[]): T[];
    static has(name: string): boolean;
    static remove(name: string, options?: Pick<NCookieOptions, 'path' | 'domain'> | string): boolean;
    static clear(options?: Pick<NCookieOptions, 'path' | 'domain'> | string): boolean;
    static keys(): string[];
    static toObject(): Record<string, any>;
    static destroy(): void;
}

/* ========================================================================== *
 * 8. DOSSIER filesystem/ (NFile, NDir)                                       *
 * ========================================================================== */

export type NFileSystemDriver = 'native' | 'fs' | 'idb';

export interface NFilePathParts {
    path: string;
    directory: string;
    name: string;
    baseName: string;
    extension: string;
}

export interface NFileInfo {
    path: string;
    name: string;
    baseName: string;
    extension: string;
    directory: string;
    size: number;
    formattedSize: string;
    mimeType: string;
    createdAt: number;
    updatedAt: number;
    isFile: boolean;
    isDirectory: boolean;
    driver: NFileSystemDriver;
}

export type NFileStat = NFileInfo;

export interface NFileOperationOptions {
    driver?: 'auto' | NFileSystemDriver;
    encoding?: string;
    mimeType?: string;
    overwrite?: boolean;
    autoRename?: boolean;
    encrypt?: boolean;
    decrypt?: boolean;
    secretKey?: string;
    space?: number;
    separator?: string;
    format?: 'bytes' | 'text' | 'json' | 'base64' | 'dataUrl' | 'blob' | 'arrayBuffer';
    fallback?: any;
}

/**
 * Gestionnaire de fichiers multiplateforme (`filesystem/NFile.js`).
 *
 * @example
 * await NFile.writeText('notes/readme.txt', 'NLib');
 * const text = await NFile.readText('notes/readme.txt');
 *
 * @example
 * const info = await NFile.stat('notes/readme.txt');
 * console.log(info?.formattedSize);
 *
 * @example
 * const bytes = await NFile.read('notes/readme.txt', { format: 'arrayBuffer' });
 * console.log(bytes instanceof ArrayBuffer);
 */
export class NFile {
    static readonly driver: NFileSystemDriver;
    static readonly isNativeAvailable: boolean;
    static readonly isFsApiAvailable: boolean;

    static normalizePath(path?: string): string;
    static joinPath(...segments: string[]): string;
    static splitPath(path: string): NFilePathParts;
    static getDirName(path: string): string;
    static getFileName(path: string): string;
    static getBaseName(path: string): string;
    static getExtension(path: string, includeDot?: boolean): string;
    static getMimeType(pathOrExt: string, fallback?: string): string;

    static toUint8Array(data: any): Promise<Uint8Array>;
    static toText(data: any, encoding?: string): Promise<string>;
    static toBase64(data: any): Promise<string>;
    static fromBase64(base64OrDataUrl: string): Uint8Array;
    static toDataUrl(data: any, mimeType?: string): Promise<string>;
    static toUrl(file: Blob | File): string | null;
    static toBlob(data: any, mimeType?: string): Promise<Blob | null>;

    static exists(path: string, options?: NFileOperationOptions): Promise<boolean>;
    static stat(path: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static info(path: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;

    static write(path: string, data: any, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static writeText(path: string, text?: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static writeJson(path: string, value: any, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static writeBytes(path: string, bytes: Uint8Array | ArrayBuffer | number[], options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static writeBase64(path: string, base64OrDataUrl: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static append(path: string, data: any, options?: NFileOperationOptions): Promise<NFileInfo | null>;

    static read(path: string, options?: NFileOperationOptions): Promise<any | null>;
    static readBytes(path: string, options?: NFileOperationOptions): Promise<Uint8Array | null>;
    static readText<TFallback = null>(
        path: string,
        options?: NFileOperationOptions & { fallback?: TFallback }
    ): Promise<string | TFallback>;
    static readJson<T = any>(
        path: string,
        options?: NFileOperationOptions & { fallback?: T }
    ): Promise<T | null>;
    static readBase64(path: string, options?: NFileOperationOptions): Promise<string | null>;
    static readDataUrl(path: string, options?: NFileOperationOptions): Promise<string | null>;
    static readBlob(path: string, options?: NFileOperationOptions): Promise<Blob | null>;

    static delete(path: string, options?: NFileOperationOptions): Promise<boolean>;
    static remove(path: string, options?: NFileOperationOptions): Promise<boolean>;
    static copy(sourcePath: string, destinationPath: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static move(sourcePath: string, destinationPath: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static rename(path: string, newFileName: string, options?: NFileOperationOptions): Promise<NFileInfo | null>;
    static checksum(path: string, options?: NFileOperationOptions): Promise<string | null>;
}

export interface NDirectoryEntry {
    path: string;
    name: string;
    baseName: string;
    extension: string;
    parent: string;
    directory: string;
    size: number;
    formattedSize: string;
    mimeType: string;
    createdAt: number;
    updatedAt: number;
    isFile: boolean;
    isDirectory: boolean;
    driver: NFileSystemDriver;
    filesCount?: number;
    directoriesCount?: number;
    entriesCount?: number;
}

export interface NDirectoryTreeItem extends NDirectoryEntry {
    children: Array<NDirectoryTreeItem | NDirectoryEntry>;
}

export interface NDirectoryListOptions {
    recursive?: boolean;
    type?: 'all' | 'files' | 'directories';
    extension?: string | string[];
    filter?: (entry: NDirectoryEntry) => boolean;
}

export interface NDirectoryFindCriteria {
    query?: string | RegExp;
    extension?: string | string[];
    type?: 'all' | 'files' | 'directories';
    filter?: (entry: NDirectoryEntry) => boolean;
}

/**
 * Gestionnaire de répertoires multiplateforme (`filesystem/NDir.js`).
 *
 * @example
 * await NDir.ensure('documents/archives');
 * const entries = await NDir.list('documents');
 *
 * @example
 * const tree = await NDir.tree('documents', 2);
 * console.log(tree?.children.length);
 *
 * @example
 * const matches = await NDir.find('documents', { extension: 'pdf' });
 * const totalBytes = await NDir.size('documents');
 */
export class NDir {
    static readonly driver: NFileSystemDriver;
    static readonly isNativeAvailable: boolean;
    static readonly isFsApiAvailable: boolean;

    static normalizePath(path?: string): string;
    static joinPath(...segments: string[]): string;
    static getName(path: string): string;
    static getParent(path: string): string;

    static exists(path?: string): Promise<boolean>;
    static create(path: string, recursive?: boolean): Promise<NDirectoryEntry | null>;
    static mkdir(path: string, recursive?: boolean): Promise<NDirectoryEntry | null>;
    static ensure(path: string): Promise<NDirectoryEntry | null>;

    static stat(path?: string, computeSize?: boolean): Promise<NDirectoryEntry | null>;
    static info(path?: string, computeSize?: boolean): Promise<NDirectoryEntry | null>;

    static list(path?: string, options?: NDirectoryListOptions): Promise<NDirectoryEntry[]>;
    static listFiles(path?: string, options?: NDirectoryListOptions): Promise<NDirectoryEntry[]>;
    static listDirectories(path?: string, options?: NDirectoryListOptions): Promise<NDirectoryEntry[]>;
    static tree(path?: string, maxDepth?: number): Promise<NDirectoryTreeItem | null>;
    static find(path?: string, criteria?: NDirectoryFindCriteria): Promise<NDirectoryEntry[]>;
    static size(path?: string): Promise<number>;

    static clear(path?: string): Promise<boolean>;
    static delete(path: string, recursive?: boolean): Promise<boolean>;
    static rmdir(path: string, recursive?: boolean): Promise<boolean>;
    static copy(sourcePath: string, destinationPath: string, overwrite?: boolean): Promise<NDirectoryEntry | null>;
    static move(sourcePath: string, destinationPath: string, overwrite?: boolean): Promise<NDirectoryEntry | null>;
    static rename(path: string, newDirectoryName: string, overwrite?: boolean): Promise<NDirectoryEntry | null>;
}

/* ========================================================================== *
 * 9. DOSSIER cache/ (NCache)                                                 *
 * ========================================================================== */

export interface NCacheConfigOptions {
    cacheName?: string;
    hostDir?: string;
}

/**
 * Gestionnaire de cache (`cache/NCache.js`).
 */
export class NCache {
    static configure(options?: NCacheConfigOptions): void;
    static hasCacheApi(): boolean;
    static getCacheName(): string;
    static getHostDir(): string;

    static openCache(): Promise<Cache | null>;
    static put(url: string | Request, response: Response): Promise<boolean>;
    static match(url: string | Request, options?: CacheQueryOptions): Promise<Response | null>;
    static has(url: string | Request): Promise<boolean>;
    static delete(url: string | Request): Promise<boolean>;
    static keys(): Promise<string[]>;
    static deleteOldCaches(): Promise<number>;
    static deleteCache(): Promise<boolean>;
}

/* ========================================================================== *
 * 10. DOSSIER requests/ (NNetwork, NTableRequest, NRequest)              *
 * ========================================================================== */

export interface NNetworkOptions {
    driver?: 'auto' | 'fetch' | 'xhr' | 'native';
    baseUrl?: string | null;
    defaultTimeout?: number;
    timeout?: number;
    defaultHeaders?: Record<string, string> | null;
    headers?: Record<string, string> | null;
}

export interface NNetworkRequestOptions {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS' | string;
    url?: string;
    headers?: Record<string, string>;
    params?: Record<string, any>;
    query?: Record<string, any>;
    body?: any;
    timeout?: number;
    responseType?: 'json' | 'text' | 'blob' | 'arrayBuffer' | 'raw';
    encrypt?: boolean;
    encrypted?: boolean;
    driver?: 'auto' | 'fetch' | 'xhr' | 'native';
    serverPublicKey?: CryptoKey | string;
    onProgress?: (progress: { loaded: number; total: number; percent: number }) => void;
    onUploadProgress?: (progress: { loaded: number; total: number; percent: number }) => void;
    onDownloadProgress?: (progress: { loaded: number; total: number; percent: number }) => void;
    signal?: AbortSignal;
}

export interface NNetworkResponse<T = any> {
    status: boolean;
    httpStatus: number;
    statusText: string;
    headers: Record<string, string>;
    data: T | null;
    code: string;
    error: string | null;
}

/**
 * Client réseau HTTP/HTTPS avec chiffrement asymétrique et hybride RSA-OAEP + AES (`requests/NNetwork.js`).
 */
export class NNetwork {
    static readonly DEFAULT_CHUNK_SIZE: number;
    static readonly CHUNK_SIZE: number;

    static driver: 'auto' | 'fetch' | 'xhr' | 'native';
    static baseUrl: string | null;

    static configure(params?: NNetworkOptions): void;

    static request<T = any>(params?: NNetworkRequestOptions): Promise<NNetworkResponse<T>>;
    static get<T = any>(params?: NNetworkRequestOptions): Promise<NNetworkResponse<T>>;
    static post<T = any>(params?: NNetworkRequestOptions): Promise<NNetworkResponse<T>>;
    static put<T = any>(params?: NNetworkRequestOptions): Promise<NNetworkResponse<T>>;
    static patch<T = any>(params?: NNetworkRequestOptions): Promise<NNetworkResponse<T>>;
    static delete<T = any>(params?: NNetworkRequestOptions): Promise<NNetworkResponse<T>>;
    static head(params?: NNetworkRequestOptions): Promise<NNetworkResponse<any>>;

    static requestAuthentication(params?: { force?: boolean }): Promise<any>;
    static clearCryptoSession(): Promise<void>;

    static getFileInfo(params?: NNetworkRequestOptions): Promise<{
        status: boolean;
        httpStatus: number;
        url: string;
        name: string;
        size: number;
        type: string;
        acceptsRanges: boolean;
        lastModified: string | null;
        etag: string | null;
        headers: Record<string, string>;
        code: string;
        error: string | null;
    }>;
    static getFilesInfo(params?: NNetworkRequestOptions & { urls?: string[]; concurrency?: number }): Promise<any[]>;
    static downloadFile(params?: NNetworkRequestOptions & { chunkSize?: number; forceChunks?: boolean }): Promise<any>;
    static downloadFiles(params?: NNetworkRequestOptions & { urls?: string[]; concurrency?: number; onFileProgress?: Function; onTotalProgress?: Function }): Promise<any[]>;
    static uploadFile(params?: NNetworkRequestOptions & { file?: Blob | File | { url?: string; file: Blob | File; name?: string }; chunkMode?: 'formData' | 'binary'; fieldName?: string; fileName?: string; fileUrl?: string; chunkSize?: number; forceChunks?: boolean; uploadId?: string; extraData?: Record<string, any> }): Promise<any>;
    static uploadFiles(params?: NNetworkRequestOptions & { files?: Array<Blob | File | { url?: string; file: Blob | File; name?: string }>; concurrency?: number; onFileProgress?: Function; onTotalProgress?: Function }): Promise<any[]>;
    static postWithFiles(params?: NNetworkRequestOptions & {
        uploadUrl?: string;
        files?: Array<Blob | File | { url?: string; file: Blob | File; name?: string }> | Blob | File | { url?: string; file: Blob | File; name?: string };
        extraData?: Record<string, any>;
        filesMetaKey?: string;
        includeFilesMeta?: boolean;
        buildUploadData?: (dataResponse: NNetworkResponse<any>) => Record<string, any>;
        concurrency?: number;
        chunkSize?: number;
        forceChunks?: boolean;
        chunkMode?: 'formData' | 'binary';
        fieldName?: string;
        onFileProgress?: Function;
        onTotalProgress?: Function;
    }): Promise<{
        status: boolean;
        step: 'data' | 'upload' | 'complete';
        dataResponse: NNetworkResponse<any>;
        uploadResults: any[];
        error: string | null;
    }>;
}

export interface NTableListResult<T = Record<string, any>> {
    dataList: T[];
    isUpdated?: boolean;
    count?: number;
    countTotalRows?: number;
}

export interface NTableDeleteResult<T = Record<string, any>> {
    data: T[];
    [primaryKeyName: string]: any;
}

export interface NTableRequestOptions extends NActionRequestOptions {
    table?: string | null;
    primaryKey?: string | null;
    isSync?: boolean;
}

export interface NTableRequestQuery {
    type?: string | { table?: string; type?: string };
    isLocal?: boolean;
    sql?: string;
    params?: any[] | Record<string, any> | null;
    sqlCount?: string;
    paramsCount?: any[] | Record<string, any> | null;
    data?: Record<string, any> | Array<string | number>;
    where?: string;
    asList?: boolean;
    fileFields?: string[];
    files?: Array<{ name?: string; url: string; file: any }>;
    requestCode?: string;
    [key: string]: any;
}

/**
 * Gestionnaire des opérations de lecture, écriture et synchronisation d'une table (`requests/NTableRequest.js`).
 */
export class NTableRequest extends NActionRequest {
    constructor();

    readonly table: string | null;
    readonly primaryKey: string | null;
    readonly isSync: boolean;

    protected init(options?: NTableRequestOptions): void;
    execute<T = any>(req?: NTableRequestQuery): Promise<T>;
    get<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    getRow<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    getRowByPrimaryKey<T = Record<string, any>>(primaryKeyValue: string | number): Promise<T | null>;
    gets<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableListResult<T> | null>;
    getRows<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableListResult<T> | null>;
    insert<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    insertRow<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    update<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    updateRow<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    delete<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableDeleteResult<T> | Record<string, any> | null>;
    deleteRow<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableDeleteResult<T> | Record<string, any> | null>;
    sync(req?: { fileFields?: string[] | null }): Promise<boolean>;
    downloadRowFiles(row: Record<string, any>, fileFields: string[]): Promise<void>;
    destroy(): void;

    static create(options?: NTableRequestOptions): NTableRequest;
}

export interface NActionRequestOptions extends NObjectOptions {
    action?: string;
}

/**
 * Gestionnaire d'exécution de requêtes orientées actions (`requests/NActionRequest.js`).
 *
 * @example
 * const actionRequest = new NActionRequest({ action: 'users' });
 *
 * @example
 * actionRequest.action = 'accounts';
 *
 * @example
 * const result = await actionRequest.execute({ id: 1 });
 */
export class NActionRequest extends NObject {
    constructor();

    action: string;

    protected init(options?: NActionRequestOptions): void;
    request(): NRequest | null;
    sqlDb(): NSql | null;
    execute<T = any>(req?: Record<string, any>): Promise<T | null>;
    destroy(): void;

    static create(options?: NActionRequestOptions): NActionRequest;
}

export interface NRequestOptions extends NObjectOptions { }

export interface NRequestJournalResult {
    status: boolean;
    latestId: number | null;
    onlineLatestId: number | null;
    data?: NJournalEntry[];
    count?: number;
}

/**
 * Registre centralisant plusieurs instances de `NActionRequest` (`requests/NRequest.js`).
 *
 * @example
 * const manager = new NRequest();
 * manager.registerAction('users', NTableRequest, { table: 'users' });
 *
 * @example
 * const action = manager.getAction('users');
 * const result = action ? await action.execute({ id: 1 }) : null;
 *
 * @example
 * const journal = await manager.getJournal({ type: 'getJournal' });
 * manager.destroy();
 */
export class NRequest extends NObject {
    constructor();

    protected init(options?: NRequestOptions): void;
    sqlDb(): NSql | null;

    readonly actionNames: string[];
    readonly count: number;

    registerAction<T extends NActionRequest = NActionRequest>(
        action: string,
        ActionClass: new (options?: any) => T,
        options?: Record<string, any>
    ): this;
    unregisterAction(action: string): boolean;
    hasAction(action: string): boolean;
    getAction<T extends NActionRequest = NActionRequest>(action: string): T | null;
    getActionRegistry(action: string): {
        action: string;
        ActionClass: new (options?: any) => NActionRequest;
        options: Record<string, any>;
        instance: NActionRequest | null;
    } | null | undefined;
    execute<T = any>(req?: Record<string, any>): Promise<T | NRequestJournalResult | null>;
    getJournal(req?: Record<string, any>): Promise<NRequestJournalResult>;
    sync(action?: string | null): Promise<{ status: boolean }>;
    destroy(): void;

    static create(options?: NRequestOptions): NRequest;
}

export type NServiceDriver = 'websocket' | 'sse' | 'polling';

export interface NServiceOptions {
    id?: string;
    serviceId?: string;
    url?: string;
    driver?: 'auto' | NServiceDriver;
    lastId?: number | string;
    persistLastId?: boolean;
    pollingInterval?: number;
    reconnectDelay?: number;
}

export interface NServiceStartResult {
    ok: boolean;
    driver: NServiceDriver | null;
    lastId: number;
}

export interface NServiceEventInfo {
    driver: NServiceDriver;
    lastId: number;
}

/**
 * Gestionnaire statique de synchronisation d'identifiants d'événements (`requests/NService.js`).
 *
 * @example
 * NService.configure({ id: 'orders', url: 'https://api.example.com/events' });
 * NService.on('change', (id) => console.log(id));
 *
 * @example
 * const result = await NService.start({ driver: 'polling' });
 * console.log(result.ok, result.driver);
 *
 * @example
 * await NService.send('42');
 * await NService.stop();
 */
export class NService {
    static readonly event: NEvent;
    static readonly serviceId: string;
    static readonly url: string;
    static readonly lastId: number;
    static readonly isRunning: boolean;
    static readonly activeDriver: NServiceDriver | null;
    static readonly driver: NServiceDriver;
    static readonly isWebSocketAvailable: boolean;
    static readonly isSseAvailable: boolean;
    static readonly isPollingAvailable: boolean;
    static readonly pollingInterval: number;

    static configure(options?: NServiceOptions | string): typeof NService;
    static on(eventName: 'id' | 'change', callback: (id: number) => void): typeof NService;
    static on(eventName: 'connected' | 'disconnected' | 'error', callback: (payload: NServiceEventInfo) => void): typeof NService;
    static on(eventName: string, callback: (payload: any) => void): typeof NService;
    static off(eventName?: string, callback?: (payload: any) => void): typeof NService;

    static loadLastId(): Promise<number>;
    static saveLastId(id?: number | string): Promise<boolean>;
    static resetLastId(newId?: number | string): Promise<number>;

    static start(options?: NServiceOptions | string): Promise<NServiceStartResult>;
    static stop(): Promise<boolean>;
    static send(id?: number | string): Promise<boolean>;
    static refreshId(customUrl?: string): Promise<number | null>;
    static fetchId(customUrl?: string): Promise<number | null>;
    static destroy(): void;
}

/* ========================================================================== *
 * 11. DOSSIER worker/ (NWorker, NServiceWorker)                                         *
 * ========================================================================== */

export interface NWorkerOptions {
    url?: string | URL | null;
    type?: 'classic' | 'module';
}

export interface NWorkerResponse<T = unknown> {
    success: boolean;
    id?: string;
    action: string;
    params?: unknown;
    result?: T;
    error?: string | null;
    code?: string;
}

export type NWorkerUpdateCallback = (updateData: any) => void;
export type NWorkerActionHandler = (params: any, onUpdate?: NWorkerUpdateCallback) => Promise<any> | any;

export type NWorkerHandlerInput =
    | NWorkerActionHandler
    | { request: NWorkerActionHandler }
    | { factory: () => { request: NWorkerActionHandler } }
    | (new () => { request: NWorkerActionHandler });

/**
 * Gestionnaire statique d'un Web Worker bidirectionnel avec suivi de progression (`worker/NWorker.js`).
 */
export class NWorker {
    static readonly isWorkerContext: boolean;
    static readonly isSupported: boolean;
    static readonly isRunning: boolean;
    static readonly pendingCount: number;

    static init(options?: NWorkerOptions): Promise<boolean>;
    static requestWorker<T = unknown>(action: string, params?: any, onUpdate?: NWorkerUpdateCallback | null, timeout?: number | null): Promise<NWorkerResponse<T>>;
    static terminate(): typeof NWorker;
    static destroy(): void;

    static register(action: string, handler: NWorkerHandlerInput): typeof NWorker;
    static unregister(action: string): typeof NWorker;
    static has(action: string): boolean;
    static getHandler(action: string): NWorkerActionHandler | { request: NWorkerActionHandler } | null;
    static requestMain<T = unknown>(action: string, params?: any, onUpdate?: NWorkerUpdateCallback | null, timeout?: number | null): Promise<NWorkerResponse<T>>;
}

export type NServiceWorkerStrategy =
    | 'cache-first'
    | 'network-first'
    | 'stale-while-revalidate'
    | 'cache-only'
    | 'network-only';

export type NServiceWorkerMode = 'native-sw' | 'worker-scope' | 'monkey-patch' | 'inactive';

export interface NServiceWorkerRoute {
    match: string | RegExp | ((url: string, request: { url: string; method: string; headers?: Record<string, string> }) => boolean);
    strategy?: NServiceWorkerStrategy;
    ttl?: number;
    methods?: string[];
    tags?: string[];
}

export interface NServiceWorkerOptions {
    swUrl?: string;
    scope?: string;
    entryPoint?: string | null;
    defaultStrategy?: NServiceWorkerStrategy;
    defaultTtl?: number;
    interceptAllGet?: boolean;
    precache?: string[];
    routes?: NServiceWorkerRoute[];
    shouldIntercept?: (url: string, request: Record<string, any>) => boolean;
}

export interface NServiceWorkerEnableResult {
    ok: boolean;
    mode: NServiceWorkerMode;
    precachedCount: number;
    error: string | null;
}

/**
 * Gestionnaire statique de Service Worker et de mode hors-ligne (`worker/NServiceWorker.js`).
 */
export class NServiceWorker {
    static readonly event: NEvent;
    static readonly isNativeSupported: boolean;
    static readonly isServiceWorkerScope: boolean;
    static readonly isEnabled: boolean;
    static readonly isMonkeyPatched: boolean;
    static readonly mode: NServiceWorkerMode;
    static readonly entryPoint: string | null;

    static configure(options?: NServiceWorkerOptions | string): typeof NServiceWorker;
    static setEntryPoint(entryPointUrl: string | null): typeof NServiceWorker;
    static addRoute(route: NServiceWorkerRoute | string): typeof NServiceWorker;
    static clearRoutes(): typeof NServiceWorker;

    static enable(options?: (NServiceWorkerOptions & { forceMonkeyPatch?: boolean; autoPrecache?: boolean; monkeyPatch?: boolean }) | string): Promise<NServiceWorkerEnableResult>;
    static disable(options?: { unregisterNative?: boolean; unregister?: boolean } | string): Promise<boolean>;
    static enableMonkeyPatch(): boolean;
    static disableMonkeyPatch(): boolean;

    static precache(urls?: string[], options?: { ttl?: number; forceRefresh?: boolean } | string): Promise<number>;
    static handleRequest(requestOrUrl: Request | string, init?: (RequestInit & { strategy?: NServiceWorkerStrategy; ttl?: number }) | string): Promise<Response | Record<string, any> | null>;
    static resolveFileUrl(urlOrPath: string, options?: { ttl?: number; forceRefresh?: boolean } | string): Promise<string>;
    static installServiceWorkerListeners(): boolean;
    static destroy(): void;
}

/* ========================================================================== *
 * 12. DOSSIER language/ (NLang)                                              *
 * ========================================================================== */

export interface NLangOptions {
    language?: string;
    availableLanguages?: string[] | Set<string> | null;
    availables?: string[] | Set<string> | null;
    defaults?: Record<string, any>;
    languages?: Record<string, Record<string, any>>;
}

/**
 * Moteur statique d'internationalisation (i18n) (`language/NLang.js`).
 */
export class NLang {
    static init(options?: NLangOptions): typeof NLang;
    static setDefaults(dictionary?: Record<string, any>): typeof NLang;
    static getDefaults(): Record<string, any>;

    static getLanguage(): string;
    static setLanguage(code: string): typeof NLang;
    static setAvailableLanguages(codes: string[] | Set<string> | null): typeof NLang;
    static getAvailableLanguages(): string[];
    static hasAvailableLanguages(): boolean;
    static isLanguageAvailable(code: string): boolean;
    static resolveAvailableLanguage(code: string, candidates?: Record<string, any> | null): string | null;
    static getLanguages(): string[];
    static hasLanguage(code: string): boolean;
    static addLanguage(code: string, dictionary?: Record<string, any>): typeof NLang;
    static removeLanguage(code: string): boolean;

    static get(
        key: string | string[],
        params?: Record<string, any>,
        optionsOrDefault?: string | { default?: string; countParam?: string; language?: string; fallback?: boolean; missingBehavior?: 'key' | 'empty' }
    ): string;

    static destroy(): void;
}
