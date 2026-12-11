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

    destroy(): void;

    static create<T extends NObject = NObject>(): T;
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

/**
 * Gestionnaire statique de journalisation, de capture d'erreurs et de consultation des journaux (`log/NLog.js`).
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
    static setFilePath(path: string | null): typeof NLog;
    static getFilePath(): string | null;
    static setDirectory(
        directory: string | null,
        options?: {
            prefix?: string;
            journalPrefix?: string;
            maxFileSize?: number;
            maxFiles?: number;
        }
    ): typeof NLog;
    static getDirectory(): string | null;
    static getLogPath(date?: string | null): string | null;
    static getJournalPath(): string;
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
    static recordJournal(
        table: string,
        recordId: string | number,
        action: string,
        data?: Record<string, any> | null,
        oldData?: Record<string, any> | null
    ): Promise<Record<string, any>>;
    static getJournalAfter(afterId?: number, table?: string | null, limit?: number): Promise<Record<string, any>[]>;
    static getLatestJournalId(): Promise<number>;
    static countJournal(table?: string | null): Promise<number>;
    static exportJournal(): Promise<string>;
    static clearJournal(table?: string | null): Promise<typeof NLog>;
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

    static sha256(data: string | Uint8Array | any, outputFormat?: 'hex' | 'base64' | 'bytes'): Promise<string | Uint8Array>;

    static generateKeyPair(): Promise<CryptoKeyPair | null>;
    static exportPublicKeyToPem(publicKey: CryptoKey): Promise<string>;
    static importPublicKeyFromPem(pemKey: string): Promise<CryptoKey | null>;

    static encrypt(data: string, publicKey: CryptoKey): Promise<string>;
    static decrypt(encryptedPayload: string, privateKey: CryptoKey): Promise<string>;

    static generateLocalKey(): Promise<CryptoKey | null>;
    static setLocalKey(key: CryptoKey | null): boolean;
    static encryptLocal(data: string): Promise<string>;
    static decryptLocal(encryptedData: string): Promise<string>;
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
    static equals(textA: string, textB: string, options?: NStringCompareOptions | string | boolean): boolean;
    static contains(text: string, search: string, options?: NStringCompareOptions | string | boolean): boolean;
    static indexOf(text: string, search: string, options?: NStringIndexOfOptions | string): number;
    static startsWith(text: string, prefix: string, options?: NStringCompareOptions | string | boolean): boolean;
    static endsWith(text: string, suffix: string, options?: NStringCompareOptions | string | boolean): boolean;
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
    static split(text: string, separator?: string | RegExp, limit?: number): string[];
    static splitAt<T = string | null>(text: string, separator: string | RegExp, index: number, defaultValue?: T): string | T;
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
    static countOccurrences(text: string, subString: string, options?: NStringCompareOptions | string | boolean): number;
    static wordCount(text: string): number;
    static random(length?: number, charset?: string): string;
    static uuid(): string;
    static isUuid(value: any): boolean;
    static uid(prefix?: string, randomLength?: number): string;
}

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
    static formatBytes(bytes: number, decimals?: number): string;
    static pad(value: number | string, length?: number): string;
}

export type NDateInput = Date | string | number;

/**
 * Utilitaire statique de manipulation, comparaison et formatage des dates et heures (`utils/NDate.js`).
 */
export class NDate {
    static now(format?: string, utc?: boolean): string;
    static nowDate(format?: string, utc?: boolean): string;
    static nowTime(format?: string, utc?: boolean): string;
    static timestamp(inSeconds?: boolean): number;
    static create(year: number, month?: number, day?: number, hours?: number, minutes?: number, seconds?: number, ms?: number): Date;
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
    allowNegative?: boolean;
    allowZero?: boolean;
}

export interface NAmountFormatOptions {
    decimals?: number;
    thousandsSeparator?: string;
    decimalSeparator?: string;
    symbolPosition?: 'after' | 'before';
    showPlusSign?: boolean;
}

/**
 * Utilitaire statique de validation, analyse et formatage des montants financiers (`utils/NAmount.js`).
 */
export class NAmount {
    static isValid(value: string, options?: NAmountValidOptions): boolean;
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
    static isValid(email: any): boolean;
    static isFreeProvider(email: string, customProviders?: string[]): boolean;
    static isDisposable(email: string, customBlacklist?: string[]): boolean;
    static isBusiness(email: string): boolean;
    static hasDomain(email: string, allowedDomains: string | string[], allowSubdomains?: boolean): boolean;
    static normalize(email: string, options?: NEmailNormalizeOptions | string): string;
    static equals(emailA: string, emailB: string, options?: NEmailNormalizeOptions | string): boolean;
    static parse(email: string): NEmailParsed | null;
    static getLocalPart(email: string, stripPlusTag?: boolean): string;
    static getDomain(email: string): string;
    static getTld(email: string): string;
    static mask(email: string, options?: NEmailMaskOptions | string): string;
    static formatDisplay(email: string, displayName?: string): string;
    static extractFromText(text: string, unique?: boolean): string[];
}

/**
 * Utilitaire statique de validation, normalisation et formatage des numéros de téléphone (`utils/NPhone.js`).
 */
export class NPhone {
    static clean(phone: string | number, keepPlus?: boolean): string;
    static isValid(
        phone: any,
        options?: { countryCode?: string | number; minLength?: number; maxLength?: number; requireCountryCode?: boolean } | string
    ): boolean;
    static isE164(phone: any): boolean;
    static equals(phoneA: string | number, phoneB: string | number, defaultCountryCode?: string | number): boolean;
    static toE164(phone: string | number, defaultCountryCode?: string | number, stripLeadingZero?: boolean): string;
    static toNational(phone: string | number, countryCode?: string | number, nationalPrefix?: string): string;
    static getCountryCode(phone: string | number): string;
    static format(
        phone: string | number,
        options?: { groupSize?: number; separator?: string; countryCode?: string | number } | string
    ): string;
    static mask(
        phone: string | number,
        options?: { maskChar?: string; visibleStart?: number; visibleEnd?: number } | string
    ): string;
    static toTelUri(phone: string | number, scheme?: 'tel' | 'sms'): string;
    static toWhatsAppUrl(phone: string | number, message?: string): string;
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
 * Manipulation d'URLs, Query Strings et obfuscation signée d'identifiants (`utils/NUrl.js`).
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

/**
 * Utilitaire statique de validation, sérialisation et manipulation de structures JSON (`utils/NJson.js`).
 */
export class NJson {
    static isValid(str: any, options?: { requireObjectOrArray?: boolean }): boolean;
    static isNJson(value: any): value is NJsonValue;
    static isEmpty(value: NJsonValue | null | undefined): boolean;
    static size(value: NJsonValue, path?: NJsonPath): number;
    static count(value: NJsonValue, path?: NJsonPath): number;
    static parse<T = any>(value: any, fallback?: T, reviver?: (key: string, value: any) => any): T;
    static stringify(
        value: any,
        options?: { pretty?: boolean; indent?: number; sortKeys?: boolean; fallback?: string }
    ): string;
    static prettify(value: NJsonValue, indent?: number): string;
    static minify(value: NJsonValue): string;
    static clone<T = any>(value: T): T;
    static equals(a: NJsonValue, b: NJsonValue): boolean;
    static merge<T extends Record<string, any> = Record<string, any>>(...objects: Record<string, any>[]): T;
    static get<T = any>(data: NJsonValue, path: NJsonPath, fallback?: T): T;
    static getNumber(data: NJsonValue, path: NJsonPath, fallback?: number | null): number | null;
    static getInt(data: NJsonValue, path: NJsonPath, fallback?: number | null): number | null;
    static getFloat(data: NJsonValue, path: NJsonPath, fallback?: number | null): number | null;
    static getString(data: NJsonValue, path: NJsonPath, fallback?: string): string;
    static getBoolean(data: NJsonValue, path: NJsonPath, fallback?: boolean): boolean;
    static getFunction<T extends (...args: any[]) => any = (...args: any[]) => any>(data: NJsonValue, path: NJsonPath, fallback?: T | null): T | null;
    static getArray<T = any>(data: NJsonValue, path: NJsonPath, fallback?: T[]): T[];
    static getObject<T extends Record<string, any> = Record<string, any>>(data: NJsonValue, path: NJsonPath, fallback?: T | null): T | null;
    static has(data: NJsonValue, path: NJsonPath): boolean;
    static set<T = any>(data: T, path: NJsonPath, value: any): T;
    static remove(data: NJsonValue, path: NJsonPath): boolean;
    static pick<T extends Record<string, any>, K extends keyof T>(obj: T, keys?: K[]): Pick<T, K>;
    static omit<T extends Record<string, any>, K extends keyof T>(obj: T, keysToOmit?: K[]): Omit<T, K>;
    static flatten(obj: Record<string, any>, separator?: string, prefix?: string): Record<string, any>;
    static unflatten(flatObj: Record<string, any>, separator?: string): Record<string, any>;
    static forEach(
        data: NJsonValue,
        callback: (value: any, keyOrIndex: string | number, source: any) => boolean | void
    ): boolean;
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
    ): string;
    static generatePin(length?: number): string;
    static hash(password: string): Promise<string | null>;
    static verify(plainPassword: string, storedHash: string): Promise<boolean>;
    static timingSafeEquals(a: string, b: string): boolean;
}

/**
 * Utilitaire statique de gestion, transformation et filtrage de tableaux (`utils/NArray.js`).
 */
export class NArray {
    static isArray(value: any): value is any[];
    static isEmpty(list: any): boolean;
    static size<T = any>(list: T[], predicate?: (item: T, index: number) => boolean): number;
    static count<T = any>(list: T[], predicate?: (item: T, index: number) => boolean): number;
    static equals(listA: any[], listB: any[], ignoreOrder?: boolean): boolean;
    static contains<T = any>(list: T[], target: any, key?: string): boolean;
    static get<T = any>(list: T[], index: number, fallback?: any): T | any;
    static first<T = any>(list: T[], count?: number): T | T[] | undefined;
    static last<T = any>(list: T[], count?: number): T | T[] | undefined;
    static insertAt<T = any>(list: T[], index: number, ...items: T[]): T[];
    static removeAt<T = any>(list: T[], index: number): T[];
    static removeValue<T = any>(list: T[], valueToRemove: any, key?: string): T[];
    static sortBy<T = any>(list: T[], order?: 'asc' | 'desc'): T[];
    static shuffle<T = any>(list: T[]): T[];
    static union<T = any>(...lists: T[][]): T[];
    static forEach<T = any>(list: T[], callback: (item: T, index: number, list: T[]) => boolean | void): void;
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

    init(options?: NSqlOptions): Promise<boolean>;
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
    encryptKey?: boolean;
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

    constructor(options?: NIndexedDBConfig);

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
    get<T = any>(storeName: string, key: IDBValidKey, options?: NIndexedDBOptions): Promise<T | null>;
    getAll<T = any>(
        storeName: string,
        query?: IDBKeyRange | IDBValidKey | NIndexedDBOptions,
        count?: number | NIndexedDBOptions,
        options?: NIndexedDBOptions
    ): Promise<T[]>;
    getAllKeys(
        storeName: string,
        query?: IDBKeyRange | IDBValidKey | NIndexedDBOptions,
        count?: number | NIndexedDBOptions,
        options?: NIndexedDBOptions
    ): Promise<IDBValidKey[]>;
    delete(storeName: string, key: IDBValidKey | IDBKeyRange, options?: NIndexedDBOptions): Promise<boolean>;
    clear(storeName: string): Promise<boolean>;
    count(storeName: string, query?: IDBKeyRange | IDBValidKey | NIndexedDBOptions, options?: NIndexedDBOptions): Promise<number>;

    getByIndex<T = any>(storeName: string, indexName: string, key: any, options?: NIndexedDBOptions): Promise<T | null>;
    getAllByIndex<T = any>(
        storeName: string,
        indexName: string,
        query?: any,
        count?: number | NIndexedDBOptions,
        options?: NIndexedDBOptions
    ): Promise<T[]>;
    getAllKeysByIndex(
        storeName: string,
        indexName: string,
        query?: any,
        count?: number | NIndexedDBOptions,
        options?: NIndexedDBOptions
    ): Promise<IDBValidKey[]>;
    countByIndex(storeName: string, indexName: string, query?: any): Promise<number>;

    putMany(storeName: string, items: any[], options?: NIndexedDBOptions): Promise<number>;
    deleteMany(storeName: string, keys: IDBValidKey[], options?: NIndexedDBOptions): Promise<number>;
    cursor<T = any>(
        storeName: string,
        callback: (value: T, key: IDBValidKey) => boolean | Promise<boolean | void> | void,
        options?: { query?: IDBKeyRange | IDBValidKey; direction?: IDBCursorDirection; mode?: 'readonly' | 'readwrite' }
    ): Promise<number>;
}

/**
 * Façade statique d'accès au magasin IndexedDB global par défaut (`database/NIDB.js`).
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
    static putMany(items: Array<{ key: IDBValidKey; data: any } | Record<string, any>>): Promise<number>;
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
    static readText(path: string, options?: NFileOperationOptions): Promise<string | null>;
    static readJson<T = any>(path: string, options?: NFileOperationOptions): Promise<T | null>;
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
    children?: NDirectoryTreeItem[];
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
    static uploadFile(params?: NNetworkRequestOptions & { file?: any; chunkMode?: 'formData' | 'binary'; fieldName?: string; fileName?: string; chunkSize?: number; forceChunks?: boolean; uploadId?: string; extraData?: Record<string, any> }): Promise<any>;
    static uploadFiles(params?: NNetworkRequestOptions & { files?: any[]; concurrency?: number; onFileProgress?: Function; onTotalProgress?: Function }): Promise<any[]>;
}

export declare const NTableOperation: Readonly<{
    FIND_ONE: 'GET';
    FIND_MANY: 'GETS';
    INSERT: 'INSERT';
    UPDATE: 'UPDATE';
    DELETE: 'DELETE';
    SYNC_INSERT: 'SYNC_INSERT';
    SYNC_UPDATE: 'SYNC_UPDATE';
    SYNC_DELETE: 'SYNC_DELETE';
    SYNC_PULL: 'SYNCDATAS';
}>;

export declare const NDataSource: Readonly<{
    AUTO: 'auto';
    LOCAL: 'local';
    REMOTE: 'remote';
}>;

export declare const NSyncState: Readonly<{
    SYNCED: 1;
    PENDING_INSERT: 2;
    PENDING_UPDATE: 3;
}>;

export declare const NJournalEventType: Readonly<{
    CHECKPOINT: 0;
    INSERT: 1;
    UPDATE: 2;
    DELETE: 3;
}>;

export declare const NJournalStatus: Readonly<{
    PENDING: 0;
    IN_PROGRESS: 1;
    DONE: 2;
    DELETED: 3;
}>;

export declare const NTableColumn: Readonly<{
    SYNC_STATE: 'n_local';
    JOURNAL_ID: 'nevent_id';
}>;

export declare const NTableLocalKey: Readonly<{
    SQL: 'sql';
    PARAMS: 'params';
    COUNT_SQL: 'countSql';
    COUNT_PARAMS: 'countParams';
    WHERE: 'where';
    DATA_SOURCE: 'dataSource';
    REQUEST_KEY: 'requestKey';
    FILES: 'files';
}>;

export declare const NTableErrorCode: Readonly<{
    UNKNOWN_OPERATION: 'UNKNOWN_OPERATION_TYPE';
    INVALID_DATA: 'INVALID_DATA';
    INVALID_UPDATE_REQUEST: 'INVALID_UPDATE_REQUEST';
    INVALID_DELETE_REQUEST: 'INVALID_DELETE_REQUEST';
    REMOTE_REQUEST_FAILED: 'REMOTE_REQUEST_FAILED';
    BACKGROUND_SYNC_FAILED: 'BACKGROUND_SYNC_FAILED';
    SYNC_FAILED: 'SYNC_FAILED';
    FILE_PREFETCH_FAILED: 'FILE_PREFETCH_FAILED';
}>;

export declare const NFileLinks: Readonly<{
    split(value: string | string[] | null | undefined): string[];
    join(links: string[]): string;
}>;

export interface NTableListResult<T = Record<string, any>> {
    items: T[];
    total: number;
    tableTotal: number;
    isUpToDate: boolean;
    origin: string;
}

export interface NTableDeleteResult<T = Record<string, any>> {
    data: T[];
    [primaryKeyName: string]: any;
}

export interface NTableSyncOptions {
    fileFields?: string[];
    batchSize?: number;
    throttleMs?: number;
    prefetchDelayMs?: number;
}

export interface NTableSyncEngineOptions extends NObjectOptions {
    context?: Record<string, any>;
    batchSize?: number;
    throttleMs?: number;
    prefetchDelayMs?: number;
}

/**
 * Moteur de synchronisation d'une table (`requests/NTableSyncEngine.js`).
 */
export class NTableSyncEngine extends NObject {
    constructor(options?: NTableSyncEngineOptions);
    readonly isRunning: boolean;
    run(request?: Record<string, any>): Promise<boolean>;
    dispose(): void;
    destroy(): void;
}

export interface NTableRequestOptions extends NActionRequestOptions {
    table?: string;
    primaryKey?: string;
    dependencies?: {
        sql?: NSql | Record<string, any>;
        journal?: Record<string, any>;
        syncStore?: Record<string, any>;
        fileStore?: Record<string, any>;
        remote?: Record<string, any>;
    };
    sync?: NTableSyncOptions;
    trackSyncState?: boolean;
}

export interface NTableRequestQuery {
    type?: string | string[];
    dataSource?: 'auto' | 'local' | 'remote';
    sql?: string;
    params?: any[] | Record<string, any>;
    countSql?: string;
    countParams?: any[] | Record<string, any>;
    data?: Record<string, any>;
    where?: string;
    asList?: boolean;
    fileFields?: string[];
    files?: Array<{ name?: string; url: string; file: any }>;
    requestKey?: string;
    limit?: number;
    limitChange?: number;
    listId?: Array<string | number>;
    [key: string]: any;
}

/**
 * Dépôt d'une table assurant les opérations locales, réseau et la synchronisation (`requests/NTableRequest.js`).
 */
export class NTableRequest extends NActionRequest {
    constructor(options?: NTableRequestOptions);

    table: string;
    primaryKey: string;
    readonly sql: NSql | null;
    readonly isSyncing: boolean;

    execute<T = any>(req?: NTableRequestQuery): Promise<T>;
    findOne<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    findByPrimaryKey<T = Record<string, any>>(primaryKeyValue: string | number, options?: NTableRequestQuery): Promise<T | null>;
    findMany<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableListResult<T>>;
    insert<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    update<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    delete<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableDeleteResult<T> | null>;
    sync(req?: Record<string, any>): Promise<boolean>;
    notifyChange(record: Record<string, any>): void;
    destroy(): void;

    get<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    getData<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    getDataByPrimaryKey<T = Record<string, any>>(primaryKeyValue: any): Promise<T | null>;
    gets<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableListResult<T>>;
    getDatas<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableListResult<T>>;
    insertData<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    updateData<T = Record<string, any>>(req?: NTableRequestQuery): Promise<T | null>;
    deleteData<T = Record<string, any>>(req?: NTableRequestQuery): Promise<NTableDeleteResult<T> | null>;
    syncDatas(req?: Record<string, any>): Promise<boolean>;
    toNewEvent(record: Record<string, any>): void;
}

export interface NActionRequestOptions extends NObjectOptions {
    action?: string;
}

/**
 * Gestionnaire d'exécution de requêtes orientées actions (`requests/NActionRequest.js`).
 */
export class NActionRequest extends NObject {
    constructor(options?: NActionRequestOptions);

    action: string;

    request(): NRequest | null;
    execute<T = any>(req?: Record<string, any>): Promise<T | null>;
    destroy(): void;
}

export interface NRequestOptions extends NObjectOptions {}

/**
 * Registre centralisant plusieurs instances de `NActionRequest` (`requests/NRequest.js`).
 */
export class NRequest extends NObject {
    constructor(options?: NRequestOptions);

    init(): void | Promise<void>;

    readonly actionNames: string[];
    readonly count: number;

    registerAction<T extends NActionRequest = NActionRequest>(
        actions: string | string[],
        ActionClass: new (options?: any) => T,
        options?: Record<string, any>
    ): this;
    unregisterAction(actionOrClass: string | (new (options?: any) => NActionRequest)): boolean;
    hasAction(actionName: string): boolean;
    getAction<T extends NActionRequest = NActionRequest>(actionName: string): T | null;
    getActionClasses(): Array<new (options?: any) => NActionRequest>;
    clear(): void;
    execute<T = any>(req?: Record<string, any>): Promise<T | null>;
    getJournal(req?: {
        type?: string;
        table?: string | null;
        afterId?: number;
        limit?: number;
    }): Promise<{ ok: boolean; events: Record<string, any>[]; latestId: number; count: number; error?: string }>;
    sync(actionName?: string | null, options?: Record<string, any>): Promise<{ ok: boolean; results: Record<string, boolean> }>;
    destroy(): void;
}

export type NServiceDriver = 'websocket' | 'sse' | 'polling';

export interface NServiceOptions {
    id?: string;
    serviceId?: string;
    url?: string;
    driver?: 'auto' | NServiceDriver;
    lastId?: number;
    persistLastId?: boolean;
    pollingInterval?: number;
    reconnectDelay?: number;
}

export interface NServiceStartResult {
    ok: boolean;
    driver: NServiceDriver | null;
    lastId: number;
}

/**
 * Gestionnaire statique de synchronisation d'identifiants d'événements (`requests/NService.js`).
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
    static on(eventName: 'id' | 'change' | 'connected' | 'disconnected' | 'error' | string, callback: (payload: any) => void): typeof NService;
    static off(eventName?: string, callback?: (payload: any) => void): typeof NService;

    static loadLastId(): Promise<number>;
    static saveLastId(id?: number): Promise<boolean>;
    static resetLastId(newId?: number): Promise<number>;

    static start(options?: NServiceOptions | string): Promise<NServiceStartResult>;
    static stop(): Promise<boolean>;
    static send(id?: number): Promise<boolean>;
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
    static request<T = unknown>(action: string, params?: any, onUpdate?: NWorkerUpdateCallback | null, timeout?: number | null): Promise<NWorkerResponse<T>>;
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
    static init(options?: NLangOptions): Promise<typeof NLang>;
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
