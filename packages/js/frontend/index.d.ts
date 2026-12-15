/**
 * @file index.d.ts
 * @package @nlib/js-frontend
 * @description Déclarations TypeScript publiques du package `@nlib/js-frontend`.
 */

import { NObject, NObjectOptions } from '../backend/index.js';

export type NThemeName = 'light' | 'dark' | 'auto' | 'system';
export type NStyleName =
    | 'default'
    | 'solid'
    | 'outline'
    | 'flat'
    | 'fluent'
    | 'glass'
    | 'material'
    | 'minimal'
    | 'neumorphism';

export interface NTagOptions extends NObjectOptions {
    tagName?: string;
    id?: string;
    classes?: string | string[];
    className?: string;
    attrs?: Record<string, any>;
    data?: Record<string, any>;
    style?: Record<string, string | number>;
    theme?: NThemeName | null;
    styleName?: NStyleName | string | null;
    text?: string | number;
    textId?: string | string[] | null;
    textParams?: Record<string, any> | null;
    html?: string;
    children?: Array<NTag | Node | string>;
    events?: Record<string, (ev: any) => void>;
    longClickDelay?: number;
}

/**
 * Classe de base universelle pour les balises DOM de `@nlib/js-frontend` (`dom/elements/NTag.js`).
 */
export class NTag extends NObject {
    static readonly THEMES: readonly ['light', 'dark', 'auto', 'system'];
    static readonly STYLES: readonly NStyleName[];

    constructor();

    protected init(options?: NTagOptions | string): void;

    readonly tagName: string;
    readonly element: Element | null;
    readonly el: Element | null;
    readonly parent: NTag | null;
    readonly children: NTag[];
    id: string;
    text: string;
    html: string;

    getWindow(): NWindow | null;
    fetchData(requests?: Array<{
        resultKey: string;
        params?: any;
        action?: string;
        validate?: (results: Record<string, any>) => any;
    }>): Promise<Record<string, any>>;

    setAttr(name: string, value: string | number | boolean | object | null | undefined): this;
    setAttrs(attrs?: Record<string, any>): this;
    getAttr(name: string): string | null;
    hasAttr(name: string): boolean;
    removeAttr(name: string): this;
    setProperty(name: string, value: any): this;
    getProperty(name: string): any;
    setData(key: string, value: string | number | boolean | object | null | undefined): this;
    getData(key: string): string | undefined;

    addClass(...names: string[]): this;
    removeClass(...names: string[]): this;
    toggleClass(name: string, force?: boolean): this;
    hasClass(name: string): boolean;
    setStyle(propOrObj: string | Record<string, string | number | null | undefined>, value?: string | number | null): this;
    getStyle(prop: string): string;
    removeStyle(...props: string[]): this;

    setText(text: string | number | null | undefined, destroyChildren?: boolean | { destroy?: boolean }): this;
    setTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getTextId(): string | string[] | null;
    getTextParams(): Record<string, any> | null;
    setAttrTextId(name: string, textId: string | string[] | null, params?: Record<string, any> | null): this;
    getAttrTextId(name: string): string | string[] | null;
    getAttrTextParams(name: string): Record<string, any> | null;
    setAlt(alt: string | null): this;
    getAlt(): string | null;
    setTitle(title: string | null): this;
    getTitle(): string | null;
    setPlaceholder(placeholder: string | null): this;
    getPlaceholder(): string | null;
    setAltTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getAltTextId(): string | string[] | null;
    setTitleTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getTitleTextId(): string | string[] | null;
    setPlaceholderTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getPlaceholderTextId(): string | string[] | null;
    setHtml(html: string | null | undefined, destroyChildren?: boolean | { destroy?: boolean }): this;
    applyLanguage(): this;
    setTheme(theme: NThemeName | null): this;
    getTheme(): 'light' | 'dark' | null;
    setStyleName(styleName: NStyleName | string | null): this;
    getStyleName(): string | null;
    show(display?: string): this;
    hide(): this;
    isShow(): boolean;
    isVisible(): boolean;
    isVisibleInScreen(): boolean;
    isConnected(): boolean;
    focus(): this;
    blur(): this;
    scrollIntoView(options?: boolean | ScrollIntoViewOptions): this;
    requestAnimationFrame(callback: (timestamp: number, tag: this) => void): any;

    getIndex(): number;
    setIndex(index: number): this;
    getChildCount(): number;
    getChildAt(index: number): NTag | null;
    find(selector: string): NTag | null;
    findAll(selector: string): NTag[];
    forEach(callback: (child: NTag, index: number, children: NTag[]) => boolean | void): this;
    forEachAsync(callback: (child: NTag, index: number, children: NTag[]) => Promise<boolean | void> | boolean | void): Promise<this>;
    addTag(tags: NTag | Node | string | Array<NTag | Node | string>, position?: number | NTag | Node | null): this;
    append(...nodes: Array<NTag | Node | string>): this;
    prepend(...nodes: Array<NTag | Node | string>): this;
    removeChild(child: NTag | Node): this;
    empty(destroyChildren?: boolean | { destroy?: boolean }): this;
    mount(target: NTag | Element | string): this;
    unmount(): this;

    getRect(): { x: number; y: number; width: number; height: number; top: number; right: number; bottom: number; left: number };
    getBounds(): { x: number; y: number; width: number; height: number };
    getX(): number;
    getY(): number;
    getWidth(): number;
    getHeight(): number;

    on(event: string, callback: (data: any) => any): this;
    off(event: string, callback?: (data: any) => any): this;
    clearEvents(): this;
    destroy(): void;

    static create(options?: NTagOptions | string): NTag;
}

export interface NImageOptions extends NTagOptions {
    src?: string;
    alt?: string;
    fallbackSrc?: string | null;
    loading?: 'lazy' | 'eager';
    decoding?: 'async' | 'sync' | 'auto';
    crossOrigin?: string | null;
    width?: number | string;
    height?: number | string;
}

/**
 * Composant image (`<img>`) héritant de `NTag` (`dom/elements/NImage.js`).
 */
export class NImage extends NTag {
    constructor();

    protected init(options?: NImageOptions | string): void;

    src: string;
    alt: string;
    text: string;

    setText(text: string | number | null | undefined): this;
    setTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getTextId(): string | string[] | null;
    getTextParams(): Record<string, any> | null;
    setSrc(src: string | null | undefined): this;
    setAlt(alt: string | null | undefined): this;
    setFallbackSrc(src: string | null | undefined): this;
    setLoading(mode: 'lazy' | 'eager'): this;
    setDecoding(mode: 'async' | 'sync' | 'auto'): this;
    setCrossOrigin(value: 'anonymous' | 'use-credentials' | string | null | undefined): this;
    isLoaded(): boolean;
    getNaturalSize(): { width: number; height: number };
    decode(): Promise<this>;
    destroy(): void;

    static create(options?: NImageOptions | string): NImage;
}

export interface NMediaSource {
    src: string;
    type?: string;
}

export interface NMediaOptions extends NTagOptions {
    tagName?: 'audio' | 'video';
    src?: string;
    controls?: boolean;
    autoplay?: boolean;
    loop?: boolean;
    muted?: boolean;
    preload?: 'none' | 'metadata' | 'auto';
    volume?: number;
    playbackRate?: number;
    crossOrigin?: string | null;
    sources?: Array<NMediaSource | string>;
}

/**
 * Classe de base média (`HTMLMediaElement`) héritant de `NTag` (`dom/elements/NMedia.js`).
 */
export class NMedia extends NTag {
    constructor();

    protected init(options?: NMediaOptions | string): void;

    src: string;
    currentTime: number;
    readonly duration: number;
    volume: number;
    playbackRate: number;

    setSrc(src: string | null | undefined): this;
    addSource(src: string, type?: string): this;
    setControls(enabled?: boolean): this;
    setAutoplay(enabled?: boolean): this;
    setLoop(enabled?: boolean): this;
    setMuted(enabled?: boolean): this;
    setPreload(mode: 'none' | 'metadata' | 'auto'): this;
    setCrossOrigin(value: 'anonymous' | 'use-credentials' | string | null | undefined): this;
    setVolume(value: number): this;
    setPlaybackRate(rate: number): this;
    seek(seconds: number): this;
    play(): Promise<void>;
    pause(): this;
    stop(): this;
    togglePlay(): Promise<void> | this;
    load(): this;
    isReady(minReadyState?: number): boolean;
    isPaused(): boolean;
    isEnded(): boolean;
    isMuted(): boolean;
    destroy(): void;

    static create(options?: NMediaOptions | string): NMedia;
}

export type NVideoSource = NMediaSource;

export interface NVideoOptions extends NMediaOptions {
    poster?: string;
    playsInline?: boolean;
    width?: number | string;
    height?: number | string;
}

/**
 * Composant vidéo (`<video>`) héritant de `NMedia` (`dom/elements/NVideo.js`).
 */
export class NVideo extends NMedia {
    constructor();

    protected init(options?: NVideoOptions | string): void;

    poster: string;

    setPoster(poster: string | null | undefined): this;
    setPlaysInline(enabled?: boolean): this;
    getVideoSize(): { width: number; height: number };

    static create(options?: NVideoOptions | string): NVideo;
}

export type NAudioSource = NMediaSource;
export type NAudioOptions = NMediaOptions;

/**
 * Composant audio (`<audio>`) héritant de `NMedia` (`dom/elements/NAudio.js`).
 */
export class NAudio extends NMedia {
    constructor();

    protected init(options?: NAudioOptions | string): void;

    static create(options?: NAudioOptions | string): NAudio;
}

export type NButtonType = 'button' | 'submit' | 'reset';
export type NButtonPosition = 'left' | 'right' | 'top' | 'bottom';

export type NButtonIconConfig =
    | string
    | ({ type?: 'image' | 'emoji'; value: string } & Partial<NImageOptions>)
    | NImageOptions;

export interface NButtonOptions extends NTagOptions {
    text?: string;
    icon?: NButtonIconConfig | null;
    iconPosition?: NButtonPosition;
    disabled?: boolean;
    loading?: boolean;
    type?: NButtonType;
}

/**
 * Composant bouton (`<button>`) héritant de `NTag` (`dom/elements/NButton.js`).
 */
export class NButton extends NTag {
    constructor();

    protected init(options?: NButtonOptions | string): void;

    setText(text: string | number | null | undefined): this;
    getText(): string;
    setTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getTextId(): string | string[] | null;
    getTextParams(): Record<string, any> | null;
    setAlt(alt: string | null): this;
    getAlt(): string | null;
    setAltTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getAltTextId(): string | string[] | null;
    applyLanguage(): this;
    setIcon(icon: NButtonIconConfig | null | undefined): this;
    setIconPosition(position: NButtonPosition): this;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setLoading(loading?: boolean): this;
    isLoading(): boolean;
    setType(type: NButtonType): this;
    destroy(): void;

    static create(options?: NButtonOptions | string): NButton;
}

export interface NCheckButtonOptions extends NButtonOptions {
    name?: string;
    value?: string | number;
    checked?: boolean;
    indeterminate?: boolean;
    checkboxPosition?: NButtonPosition;
    checkboxAttrs?: Record<string, any>;
}

/**
 * Bouton à case à cocher (`NCheckButton`) héritant de `NButton` (`dom/elements/NCheckButton.js`).
 */
export class NCheckButton extends NButton {
    constructor();

    protected init(options?: NCheckButtonOptions | string): void;

    readonly checkbox: NCheckBox | null;
    checkboxPosition: NButtonPosition;
    checked: boolean;
    indeterminate: boolean;
    name: string;
    value: string;

    setCheckboxPosition(position: NButtonPosition): this;
    getCheckboxPosition(): NButtonPosition;
    setChecked(checked?: boolean): this;
    isChecked(): boolean;
    toggleChecked(): this;
    setIndeterminate(indeterminate?: boolean): this;
    isIndeterminate(): boolean;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    destroy(): void;

    static create(options?: NCheckButtonOptions | string): NCheckButton;
}

export interface NRadioButtonOptions extends NButtonOptions {
    name?: string;
    value?: string | number;
    checked?: boolean;
    radioPosition?: NButtonPosition;
    radioAttrs?: Record<string, any>;
}

/**
 * Bouton radio (`NRadioButton`) héritant de `NButton` (`dom/elements/NRadioButton.js`).
 */
export class NRadioButton extends NButton {
    constructor();

    protected init(options?: NRadioButtonOptions | string): void;

    readonly radio: NRadioBox | null;
    radioPosition: NButtonPosition;
    checked: boolean;
    name: string;
    value: string;

    setRadioPosition(position: NButtonPosition): this;
    getRadioPosition(): NButtonPosition;
    setChecked(checked?: boolean): this;
    isChecked(): boolean;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    destroy(): void;

    static create(options?: NRadioButtonOptions | string): NRadioButton;
}

export interface NCheckBoxOptions extends NTagOptions {
    name?: string;
    value?: string | number;
    checked?: boolean;
    indeterminate?: boolean;
    disabled?: boolean;
    required?: boolean;
    autofocus?: boolean;
}

export class NCheckBox extends NTag {
    constructor();
    protected init(options?: NCheckBoxOptions): void;
    name: string;
    value: string;
    checked: boolean;
    indeterminate: boolean;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    setChecked(checked?: boolean): this;
    isChecked(): boolean;
    toggleChecked(): this;
    setIndeterminate(indeterminate?: boolean): this;
    isIndeterminate(): boolean;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NCheckBoxOptions): NCheckBox;
}

export interface NRadioBoxOptions extends NTagOptions {
    name?: string;
    value?: string | number;
    checked?: boolean;
    disabled?: boolean;
    required?: boolean;
    autofocus?: boolean;
}

export class NRadioBox extends NTag {
    constructor();
    protected init(options?: NRadioBoxOptions): void;
    name: string;
    value: string;
    checked: boolean;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    setChecked(checked?: boolean): this;
    isChecked(): boolean;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NRadioBoxOptions): NRadioBox;
}

export interface NTextareaOptions extends NTagOptions {
    name?: string;
    value?: string;
    placeholder?: string;
    rows?: number;
    cols?: number;
    wrap?: 'soft' | 'hard' | 'off';
    minLength?: number;
    maxLength?: number;
    autocomplete?: string;
    autofocus?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
}

export class NTextarea extends NTag {
    constructor();
    protected init(options?: NTextareaOptions): void;
    name: string;
    value: string;
    placeholder: string;
    rows: number;
    cols: number;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    setPlaceholder(placeholder: string | null | undefined): this;
    setRows(rows: number | null | undefined): this;
    setCols(cols: number | null | undefined): this;
    setWrap(wrap: 'soft' | 'hard' | 'off' | null | undefined): this;
    setMinLength(length: number | null | undefined): this;
    setMaxLength(length: number | null | undefined): this;
    setAutocomplete(value: string | null | undefined): this;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setReadOnly(readonly?: boolean): this;
    isReadOnly(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    select(): this;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NTextareaOptions): NTextarea;
}

export interface NEditTextOptions extends NTagOptions {
    type?: 'text' | 'email' | 'password' | 'search' | 'tel' | 'url';
    name?: string;
    value?: string;
    placeholder?: string;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    autocomplete?: string;
    autofocus?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
}

export class NEditText extends NTag {
    constructor();
    protected init(options?: NEditTextOptions): void;
    type: string;
    name: string;
    value: string;
    placeholder: string;
    setType(type: string): this;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    setPlaceholder(placeholder: string | null | undefined): this;
    setMinLength(length: number | null | undefined): this;
    setMaxLength(length: number | null | undefined): this;
    setPattern(pattern: string | null | undefined): this;
    setAutocomplete(value: string | null | undefined): this;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setReadOnly(readonly?: boolean): this;
    isReadOnly(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    select(): this;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NEditTextOptions): NEditText;
}

export interface NEditNumberOptions extends NTagOptions {
    type?: 'number' | 'range';
    name?: string;
    value?: number | string;
    placeholder?: string;
    min?: number | string;
    max?: number | string;
    step?: number | string;
    autocomplete?: string;
    autofocus?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    required?: boolean;
}

export class NEditNumber extends NTag {
    constructor();
    protected init(options?: NEditNumberOptions): void;
    type: string;
    name: string;
    value: string;
    placeholder: string;
    setType(type: string): this;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    getValueAsNumber(): number | null;
    setPlaceholder(placeholder: string | null | undefined): this;
    setMin(min: number | string | null | undefined): this;
    setMax(max: number | string | null | undefined): this;
    setStep(step: number | string | null | undefined): this;
    setAutocomplete(value: string | null | undefined): this;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setReadOnly(readonly?: boolean): this;
    isReadOnly(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    select(): this;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NEditNumberOptions): NEditNumber;
}

export interface NEditTagOptions extends NTagOptions {
    editable?: boolean | 'true' | 'false' | 'plaintext-only';
    disabled?: boolean;
    value?: string;
    placeholder?: string;
    spellcheck?: boolean;
    autofocus?: boolean;
}

export class NEditTag extends NTag {
    constructor();
    protected init(options?: NEditTagOptions | string): void;
    editable: string;
    disabled: boolean;
    value: string;
    placeholder: string;
    setEditable(mode?: boolean | 'true' | 'false' | 'plaintext-only'): this;
    isEditable(): boolean;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    setPlaceholder(placeholder: string | null | undefined): this;
    getPlaceholder(): string | null;
    setPlaceholderTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getPlaceholderTextId(): string | string[] | null;
    setSpellcheck(enabled?: boolean): this;
    selectAll(): this;
    clear(): this;

    static create(options?: NEditTagOptions | string): NEditTag;
}

export interface NFilePickerOptions extends NTagOptions {
    name?: string;
    accept?: string;
    multiple?: boolean;
    disabled?: boolean;
    required?: boolean;
    autofocus?: boolean;
}

export class NFilePicker extends NTag {
    constructor();
    protected init(options?: NFilePickerOptions): void;
    name: string;
    setName(name: string | null | undefined): this;
    setAccept(accept: string | null | undefined): this;
    setMultiple(multiple?: boolean): this;
    getFiles(): File[];
    setText(text: any): this;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NFilePickerOptions): NFilePicker;
}

export interface NSelectOptionItem {
    value: string;
    label?: string;
    disabled?: boolean;
    selected?: boolean;
}

export interface NSelectOptions extends NTagOptions {
    name?: string;
    options?: Array<string | NSelectOptionItem>;
    value?: string | string[];
    multiple?: boolean;
    size?: number;
    disabled?: boolean;
    required?: boolean;
    autofocus?: boolean;
}

export class NSelect extends NTag {
    constructor();
    protected init(options?: NSelectOptions): void;
    name: string;
    value: string;
    setName(name: string | null | undefined): this;
    setValue(value: any): this;
    getValue(): string;
    setText(text: any): this;
    setMultiple(multiple?: boolean): this;
    setSize(size: number | null | undefined): this;
    addOption(value: string, label?: string, opts?: { disabled?: boolean; selected?: boolean }): this;
    removeOption(value: string): this;
    clearOptions(): this;
    getSelectedOptions(): HTMLOptionElement[];
    getSelectedValues(): string[];
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setRequired(required?: boolean): this;
    isRequired(): boolean;
    isValid(): boolean;
    reportValidity(): boolean;
    setCustomValidity(message?: string): this;
    getValidationMessage(): string;
    clear(): this;

    static create(options?: NSelectOptions): NSelect;
}

export interface NItemOptions extends NTagOptions {
    itemId?: string | number | null;
    primaryKey?: string;
    loading?: boolean;
    selected?: boolean;
    disabled?: boolean;
}

export class NItem extends NTag {
    constructor();
    protected init(options?: NItemOptions | string): void;
    itemId: string | number | null;
    primaryKey: string;
    setItemId(id: string | number | null): this;
    getItemId(): string | number | null;
    setPrimaryKey(key: string): this;
    getPrimaryKey(): string;
    setAutoUpdate(autoUpdate?: boolean): this;
    isAutoUpdate(): boolean;
    setData(dataOrKey: Record<string, any> | null): this;
    setData(dataOrKey: string, value: any): this;
    getData(): Record<string, any> | null;
    getData(key: string): string | null | undefined;
    updateData(partial: Record<string, any>): this;
    fetchData?(params?: Record<string, any> | any[] | null): Promise<Record<string, any> | null> | Record<string, any> | null;
    requestData(params?: Record<string, any> | any[] | null): Promise<Record<string, any> | null>;
    matchesData(data: Record<string, any>): boolean;
    displayData(data?: Record<string, any> | null): this;
    onSyncCheck?(eventId: string | number, payload?: any): void;
    applyLanguage(): this;
    setLoading(loading?: boolean): this;
    isLoading(): boolean;
    setSelected(selected?: boolean): this;
    isSelected(): boolean;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    setJournalFilters(filters: Array<{ table: string; id?: string | number }> | null): this;
    getJournalFilters(): Array<{ table: string; id?: string | number }>;
    getJournalId(): string | number | null;
    onNewJournal(data: Record<string, any>): this;
    destroy(): void;

    static create(options?: NItemOptions | string): NItem;
}

export interface NOptionOptions extends NItemOptions { }

export declare class NOption extends NItem {
    constructor();

    protected init(options?: NOptionOptions | string): void;

    getImageTag(): NImage | null;
    getContentTag(): NTag | null;
    getTitleTag(): NTag | null;
    getTextTag(): NTag | null;
    displayData(data?: Record<string, any> | null): this;
    getItemValue(): string;
    getItemTitle(): string;
    getItemText(): string;
    destroy(): void;

    static create(options?: NOptionOptions | string): NOption;
}

export interface NCheckOptionOptions extends NOptionOptions { }

export declare class NCheckOption extends NOption {
    constructor();

    protected init(options?: NCheckOptionOptions | string): void;

    getControlTag(): NTag | null;
    getCheckTag(): NCheckBox | null;
    setChecked(isChecked?: boolean): this;
    isChecked(): boolean;
    toggleChecked(): this;
    clickItemHandler(event: Event): void;
    onItemCheck(isChecked: boolean): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;

    static create(options?: NCheckOptionOptions | string): NCheckOption;
}

export interface NRadioOptionOptions extends NOptionOptions { }

export declare class NRadioOption extends NOption {
    constructor();

    protected init(options?: NRadioOptionOptions | string): void;

    getControlTag(): NTag | null;
    getRadioTag(): NRadioBox | null;
    setChecked(isChecked?: boolean): this;
    isChecked(): boolean;
    clickItemHandler(event: Event): void;
    onItemRadio(isChecked: boolean): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;

    static create(options?: NRadioOptionOptions | string): NRadioOption;
}

export interface NFileOptionIcons {
    menu?: string | { type?: 'image' | 'emoji'; value: string; alt?: string; attrs?: Record<string, any> };
    moveTop?: string | { type?: 'image' | 'emoji'; value: string; alt?: string; attrs?: Record<string, any> };
    moveBottom?: string | { type?: 'image' | 'emoji'; value: string; alt?: string; attrs?: Record<string, any> };
    delete?: string | { type?: 'image' | 'emoji'; value: string; alt?: string; attrs?: Record<string, any> };
}

export interface NFileOptionOptions extends NOptionOptions { }

export declare class NFileOption extends NOption {
    constructor();

    protected init(options?: NFileOptionOptions | string): void;

    getActionsTag(): NTag | null;
    getOptionButtonTag(): NButton | null;
    getPopupTag(): NPopup | null;
    getMoveToTopButtonTag(): NButton | null;
    getMoveToBottomButtonTag(): NButton | null;
    getDeleteButtonTag(): NButton | null;
    moveToTop(): this;
    moveToBottom(): this;
    deleteItem(): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;

    static create(options?: NFileOptionOptions | string): NFileOption;
}

export interface NFrameOptions extends NTagOptions {
    title?: string;
    titleTextId?: string | string[] | null;
    titleTextParams?: Record<string, any> | null;
    url?: string;
    backUrl?: string;
    overlay?: boolean;
    pullToRefresh?: boolean;
}

export interface NFrameGuardResult {
    status: 'allow' | 'deny' | 'redirect';
    url?: string;
    params?: Record<string, any>;
    reason?: string;
}

export interface NFrameScrollParams {
    isBack?: boolean;
    isNew?: boolean;
    scrollTo?: { x?: number; y?: number };
    scrollToTag?: NTag;
}

/**
 * Classe de base des vues et pages applicatives (`dom/components/frames/NFrame.js`).
 */
export class NFrame extends NTag {
    static overlay: boolean;

    constructor();

    protected init(options?: NFrameOptions | string): void;
    setTitle(title: string): this;
    getTitle(): string;
    setTitleTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getTitleTextId(): string | string[] | null;
    getTitleTextParams(): Record<string, any> | null;
    applyLanguage(): this;
    setUrl(url: string): this;
    getUrl(): string;
    matchesUrl(url: string): boolean;
    setBackUrl(url: string): this;
    getBackUrl(): string;
    canGoBack(): boolean;
    setOverlay(overlay?: boolean): this;
    isOverlay(): boolean;
    setPullToRefresh(enabled?: boolean): this;
    isPullToRefresh(): boolean;
    onPullToRefresh(): this;
    initAlert(parentTag?: NTag): this;
    showAlert(message: string, icon?: string | null): this;
    hideAlert(): this;
    verifyAlert(data: any, emptyMessage?: string): boolean;
    saveScrollPosition(scrollX?: number, scrollY?: number): this;
    restoreScrollPosition(params?: NFrameScrollParams): this;
    scrollTo(scrollX?: number, scrollY?: number): this;
    onActivate(params?: Record<string, any>): this;
    onDeactivate(params?: Record<string, any>): this;
    onResume(): this;
    onPause(): this;
    onFocus(): this;
    onBlur(): this;
    onRequest(action: string, params?: Record<string, any>, onUpdate?: ((data: any) => void) | null): Promise<any>;
    destroy(): void;

    static canActivate(params?: Record<string, any>): NFrameGuardResult | boolean;
    static create<T extends NFrame = NFrame>(params?: NFrameOptions | string): T | null;
}

export interface NDialogOptions extends NFrameOptions { }

export declare class NDialog extends NFrame {
    static overlay: boolean;

    constructor();

    protected init(options?: NDialogOptions | string): void;
    static create<T extends NDialog = NDialog>(options?: NDialogOptions | string): T | null;

    getPanelTag(): NTag | null;
    getBodyTag(): NTag | null;
    setSizeMaxMode(enabled?: boolean): this;
    isSizeMaxMode(): boolean;
    setModal(isModal?: boolean): this;
    isModal(): boolean;
    enableHeader(enabled?: boolean): this;
    getHeaderTag(): NTag | null;
    enableHeaderBackButton(enabled?: boolean): this;
    getHeaderBackButtonTag(): NButton | null;
    onHeaderBackButton(event?: Event): this;
    enableHeaderTitle(enabled?: boolean): this;
    getHeaderTitleTag(): NTag | null;
    setHeaderTitle(text: string): this;
    enableFooter(enabled?: boolean): this;
    getFooterTag(): NTag | null;
    enableFooterBackButton(enabled?: boolean): this;
    getFooterBackButtonTag(): NButton | null;
    onFooterBackButton(event?: Event): this;
    enableFooterTitle(enabled?: boolean): this;
    getFooterTitleTag(): NTag | null;
    setFooterTitle(text: string): this;
    destroy(): void;
}

export type NAlertType = 'info' | 'warning' | 'error' | 'success';

export interface NAlertOptions extends NDialogOptions { }

export interface NAlertConfigureOptions extends NDialogOptions {
    alertType?: NAlertType;
    message?: string;
    yes?: string;
    yesHandler?: (event?: Event) => void;
    no?: string;
    noHandler?: (event?: Event) => void;
    isBack?: boolean;
    backHandler?: (event?: Event) => void;
    isModal?: boolean;
    alertOptions?: NAlertConfigureOptions;
}

export declare class NAlert extends NDialog {
    static overlay: boolean;
    static readonly TYPES: {
        readonly INFO: 'info';
        readonly WARNING: 'warning';
        readonly ERROR: 'error';
        readonly SUCCESS: 'success';
    };
    static readonly DEFAULT_ROUTE: string;

    constructor();

    protected init(options?: NAlertOptions | string): void;

    getMessageTag(): NTag | null;
    getYesButtonTag(): NButton | null;
    getNoButtonTag(): NButton | null;
    setAlertType(type?: NAlertType): this;
    getAlertType(): NAlertType;
    configureAlert(alertOptions?: NAlertOptions): this;
    onActivate(params?: Record<string, any>): this;
    destroy(): void;

    static canActivate(params?: Record<string, any>): { status: 'allow' };
    static create<T extends NAlert = NAlert>(params?: NAlertOptions | string): T | null;
    static alert(ctx: any, options?: NAlertOptions): any;
    static info(ctx: any, options?: NAlertOptions): any;
    static warning(ctx: any, options?: NAlertOptions): any;
    static error(ctx: any, options?: NAlertOptions): any;
    static success(ctx: any, options?: NAlertOptions): any;
    static hide(ctx: any): void;
}

export interface NSignatureDialogOptions extends NDialogOptions { }

export declare class NSignatureDialog extends NDialog {
    static overlay: boolean;
    static readonly DEFAULT_ROUTE: string;

    constructor();

    protected init(options?: NSignatureDialogOptions | string): void;

    getSignaturePadTag(): NSignaturePad | null;
    setResponseFunction(fn: ((signatureData: string | null) => void) | null): this;
    getResponseFunction(): ((signatureData: string | null) => void) | null;
    onActivate(params?: Record<string, any>): this;
    applyLanguage(): this;
    destroy(): void;

    static canActivate(params?: Record<string, any>): { status: 'allow' };
    static create<T extends NSignatureDialog = NSignatureDialog>(params?: NSignatureDialogOptions | string): T | null;
}

export type NDateTimePickerType = NDateTimePanelType | 'datetime-local';

export interface NDateTimePickerOptions extends NDialogOptions { }

export declare class NDateTimePicker extends NDialog {
    static overlay: boolean;
    static readonly DEFAULT_ROUTE: string;

    constructor();

    protected init(options?: NDateTimePickerOptions | string): void;

    getPanelTag(): NDateTimePanel | null;
    getDefineButtonTag(): NButton | null;
    getCancelButtonTag(): NButton | null;
    setPickerType(type?: NDateTimePickerType): this;
    setResponseFunction(fn: ((value: string | null) => void) | null): this;
    parseAndSetValue(value?: Date | string | null): this;
    getValue(): string | null;
    onDefineClick(event?: Event): this;
    onCancelClick(event?: Event): this;
    onActivate(params?: Record<string, any>): this;
    destroy(): void;

    static canActivate(params?: Record<string, any>): { status: 'allow' };
    static create<T extends NDateTimePicker = NDateTimePicker>(params?: NDateTimePickerOptions | string): T | null;
    static chooser(ctx: any, params?: Record<string, any>): any;
    static hide(ctx: any): void;
}

export interface NImageEditorDialogOptions extends NDialogOptions { }

export declare class NImageEditorDialog extends NDialog {
    static overlay: boolean;
    static readonly DEFAULT_ROUTE: string;

    constructor();

    protected init(options?: NImageEditorDialogOptions | string): void;

    getImageEditorTag(): NImageEditor | null;
    setResponseFunction(fn: ((result: NImageEditorConfirmData) => void) | null): this;
    getResponseFunction(): ((result: NImageEditorConfirmData) => void) | null;
    onActivate(params?: Record<string, any>): this;
    applyLanguage(): this;
    destroy(): void;

    static canActivate(params?: Record<string, any>): { status: 'allow' };
    static create<T extends NImageEditorDialog = NImageEditorDialog>(params?: NImageEditorDialogOptions | string): T | null;
}

export type NInputState = 'normal' | 'focus' | 'error' | 'ok';

export interface NInputOptions extends NTagOptions {
    label?: string;
    textDisplay?: string;
    required?: boolean | string;
    infos?: string;
    icon?: string;
    input?: boolean;
    inputTagName?: 'input' | 'textarea' | 'div' | 'span';
    inputType?: string;
    placeholder?: string;
    hint?: string;
    value?: any;
    disabled?: boolean;
    readonly?: boolean;
    clearable?: boolean;
    deleteButton?: boolean;
    example?: string;
    error?: string;
    validationRegex?: RegExp | null;
    autoValidate?: boolean;
    datalist?: NDataList | any[] | boolean;
}

export interface NInputValidationResult {
    isValid: boolean;
    code: string;
    message: string;
}

export declare class NInput extends NTag {
    static readonly STATE: {
        readonly NORMAL: 'normal';
        readonly FOCUS: 'focus';
        readonly ERROR: 'error';
        readonly OK: 'ok';
    };

    constructor();

    protected init(options?: NInputOptions | string): void;

    setState(state: NInputState): this;
    getState(): NInputState;
    getContainerTag(): NTag | null;
    enableStyleContainer(enabled?: boolean): this;
    getStyleContainerTag(): NTag | null;
    enableHeader(enabled?: boolean): this;
    getHeaderTag(): NTag | null;
    enableFooterContent(enabled?: boolean): this;
    getFooterContentTag(): NTag | null;
    enableTextDisplay(enabled?: boolean): this;
    getTextDisplayTag(): NTag | null;
    setTextDisplay(text: string): this;
    getTextDisplay(): string | null;
    enableRequired(enabled?: boolean): this;
    getRequiredTag(): NTag | null;
    setRequired(text: string): this;
    getRequired(): string | null;
    isRequired(): boolean;
    enableInfos(enabled?: boolean): this;
    getInfosTag(): NButton | null;
    setInfos(text: string): this;
    getInfos(): string | null;
    enableIcon(enabled?: boolean): this;
    onIconClick(): this;
    getIconTag(): NImage | null;
    setIcon(src: string): this;
    getIcon(): string | null;
    enableInput(enabled?: boolean, tagName?: 'input' | 'textarea' | 'div' | 'span'): this;
    getInputTag(): NEditText | NTextarea | NEditTag | null;
    setInputValue(value: any): this;
    getInputValue(): string;
    setInputType(type: string): this;
    getInputType(): string;
    setPlaceholder(placeholder: string): this;
    getPlaceholder(): string;
    setHint(text: string): this;
    getHint(): string;
    setTextDisplayAndHint(text: string): this;
    setEditable(isEditable?: boolean): this;
    isEditable(): boolean;
    setEnabled(isEnabled?: boolean): this;
    isEnabled(): boolean;
    setDisabled(disabled?: boolean): this;
    isDisabled(): boolean;
    requestFocus(): this;
    addInputButton(options?: NButtonOptions | string, index?: number): NButton;
    setValue(value: any): this;
    getValue(): any;
    getStringValue(): string;
    getTextValue(): string;
    getNumberValue(): number;
    onInputValueChange(value: any): this;
    onValueChange(value: any): this;
    setValidationRegex(regex: RegExp | null): this;
    getValidationRegex(): RegExp | null;
    enableAutoValidate(enabled?: boolean): this;
    isAutoValidate(): boolean;
    validate(): NInputValidationResult;
    isValid(): boolean;
    onValidate(result: NInputValidationResult): this;
    onReturn(event?: Event): this;
    onFocus(event?: Event): this;
    onBlur(event?: Event): this;
    enableDeleteButton(enabled?: boolean): this;
    getDeleteButtonTag(): NButton | null;
    onDeleteButtonClick(event?: Event): this;
    enableExample(enabled?: boolean): this;
    getExampleTag(): NTag | null;
    setExample(text: string): this;
    getExample(): string | null;
    enableError(enabled?: boolean): this;
    getErrorTag(): NTag | null;
    setError(text: string): this;
    getError(): string | null;
    enableInputDatalist(enabled?: boolean, datalist?: NDataList | null): this;
    getInputDataListTag(): NDataList | null;
    setInputDataList(datalist: any[]): this;
    requestInputDataList(params?: Record<string, any> | null): Promise<any[]>;
    addInputDataListItem(value: string, title?: string, image?: string, text?: string): this;
    getInputDataList(): any[] | null;
    onItemSelect(item: NItem): this;
    onInputAutoSearchResult(items: any[]): this;
    reset(): this;
    destroy(): void;

    static create(options?: NInputOptions | string): NInput;
}

export interface NInputTextOptions extends NInputOptions {
    minLength?: number | null;
    maxLength?: number | null;
    minValue?: number | null;
    maxValue?: number | null;
}

export declare class NInputText extends NInput {
    constructor();

    protected init(options?: NInputTextOptions | string): void;
    static create(options?: NInputTextOptions | string): NInputText;

    onInputValueChange(value: any): this;
    onValueChange(value: any): this;
    onItemSelect(item: NItem): this;
    setMaxLength(max: number | null): this;
    getMaxLength(): number | null;
    setMinLength(min: number | null): this;
    getMinLength(): number | null;
    setMaxValue(max: number | null): this;
    getMaxValue(): number | null;
    setMinValue(min: number | null): this;
    getMinValue(): number | null;
    validate(): NInputValidationResult;
}

export interface NInputNumberOptions extends NInputTextOptions {
    step?: number;
    min?: number | null;
    max?: number | null;
    moreButton?: boolean;
    lessButton?: boolean;
}

export declare class NInputNumber extends NInputText {
    constructor();

    protected init(options?: NInputNumberOptions | string): void;
    static create(options?: NInputNumberOptions | string): NInputNumber;

    enableMoreButton(enabled?: boolean, index?: number): this;
    getMoreButtonTag(): NButton | null;
    onMoreButtonClick(event?: Event): this;
    enableLessButton(enabled?: boolean, index?: number): this;
    getLessButtonTag(): NButton | null;
    onLessButtonClick(event?: Event): this;
    setStep(step?: number): this;
    getStep(): number;
    setMax(max: number | null): this;
    getMax(): number | null;
    setMin(min: number | null): this;
    getMin(): number | null;
    destroy(): void;
}

export interface NInputSelectOptionItem {
    value: string;
    title?: string;
    image?: string;
    text?: string;
}

export interface NInputSelectOptions extends NInputOptions {
    editable?: boolean;
    options?: Array<string | NInputSelectOptionItem>;
}

export declare class NInputSelect extends NInput {
    constructor();

    protected init(options?: NInputSelectOptions | string): void;
    static create(options?: NInputSelectOptions | string): NInputSelect;

    getArrowButtonTag(): NButton | null;
    onArrowButtonClick(event?: Event): this;
    onIconClick(): this;
    addOption(value: string, title?: string, image?: string, text?: string): this;
    setValue(value: any): this;
    validate(): NInputValidationResult;
    onInputAutoSearchResult(items: any[]): this;
    onItemSelect(item: NItem): this;
    onDeleteButtonClick(event?: Event): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputUnitOptions extends NInputTextOptions {
    unit?: string;
    unitDataList?: NDataList | any[] | boolean;
}

export declare class NInputUnit extends NInputText {
    constructor();

    protected init(options?: NInputUnitOptions | string): void;
    static create(options?: NInputUnitOptions | string): NInputUnit;

    getUnitButtonTag(): NButton | null;
    getUnit(): string;
    setUnit(unit?: string): this;
    onUnitButtonClick(event?: Event): this;
    enableUnitDatalist(enabled?: boolean, datalist?: NDataList | null): this;
    getUnitDataListTag(): NDataList | null;
    setUnitDataList(datalist: any[]): this;
    requestUnitDataList(params?: Record<string, any> | null): Promise<any[]>;
    getUnitDataList(): any[] | null;
    onUnitItemSelect(item: NItem): this;
    onItemSelect(item: NItem): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputSearchOptions extends NInputTextOptions {
    searchIcon?: string;
}

export declare class NInputSearch extends NInputText {
    constructor();

    protected init(options?: NInputSearchOptions | string): void;
    static create(options?: NInputSearchOptions | string): NInputSearch;

    getSearchButtonTag(): NButton | null;
    onSearchButtonClick(event?: Event): this;
    onSearch(value: string): this;
    onDeleteButtonClick(event?: Event): this;
    onReturn(event?: Event): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputPasswordOptions extends NInputTextOptions {
    securityIndicator?: boolean;
    strengthDelay?: number;
}

export declare class NInputPassword extends NInputText {
    constructor();

    protected init(options?: NInputPasswordOptions | string): void;
    static create(options?: NInputPasswordOptions | string): NInputPassword;

    getEyeButtonTag(): NButton | null;
    onEyeButtonClick(event?: Event): this;
    enableSecurityIndicator(enabled?: boolean): this;
    updateSecurityIndicator(immediate?: boolean): this;
    calculatePasswordStrength(): number;
    onValueChange(value: any): this;
    reset(): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputChecksOptions extends NInputOptions {
    dataList?: any[];
    checkAll?: boolean;
    maxHeight?: number | null;
    minLength?: number | null;
    maxLength?: number | null;
}

export declare class NInputChecks extends NInput {
    constructor();

    protected init(options?: NInputChecksOptions | string): void;
    static create(options?: NInputChecksOptions | string): NInputChecks;

    getChecksContainerTag(): NTag | null;
    setScrollContainer(maxHeight?: number | null): this;
    getCheckDataListTag(): NPanel | null;
    setChecksDataList(data: any[]): this;
    enableCheckAllButton(enabled?: boolean): this;
    getCheckAllButtonTag(): NCheckButton | null;
    onCheckAll(isChecked: boolean): this;
    updateValue(): this;
    onItemCheck(itemAction?: NCheckOption | null): this;
    toCheckWithData(data: string | any[] | null): this;
    setValue(value: any[] | string | Record<string, any> | null): this;
    onInputValueChange(value: string): this;
    setMaxLength(max: number | null): this;
    getMaxLength(): number | null;
    setMinLength(min: number | null): this;
    getMinLength(): number | null;
    validate(): NInputValidationResult;
    destroy(): void;
}

export interface NInputFileData {
    file?: File | Blob | string | null;
    url?: string;
    name?: string;
    size?: number;
    mimeType?: string;
}

export interface NInputFilesOptions extends NInputOptions {
    typeFiles?: string;
    minFile?: number;
    maxFile?: number;
    captureMode?: boolean | string;
    filesContainer?: boolean;
    chooserButton?: boolean;
}

export declare class NInputFiles extends NInput {
    constructor();

    protected init(options?: NInputFilesOptions | string): void;
    static create(options?: NInputFilesOptions | string): NInputFiles;

    enableFilesContainer(enabled?: boolean): this;
    getFilesContainerTag(): NTag | null;
    addItemFile(file: NInputFileData): NFileOption | null;
    setMaxFile(maxFile: number): this;
    getMaxFile(): number;
    setMinFile(minFile: number): this;
    getMinFile(): number;
    setTypeFiles(typeFiles?: string): this;
    getTypeFiles(): string;
    setCaptureMode(captureMode?: boolean | string): this;
    getCaptureMode(): boolean | string;
    enableChooserButton(enabled?: boolean): this;
    getChooserButtonTag(): NButton | null;
    onChooserButtonClick(event?: Event): this;
    showChooser(): this;
    toCapture(): this;
    toChooserFiles(): this;
    loadFiles(files: any[], index?: number): this;
    getListUrl(): string[];
    getFile(index?: number): NInputFileData | null;
    onResponseLoadFile(data: NInputFileData): boolean;
    onErrorLoadFile(data: any): boolean;
    setValue(value: any[] | string | null): this;
    validate(): NInputValidationResult;
    formatFileSize(bytes: number): string;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputAmountFormatOptions {
    decimalPlaces?: number;
    thousandSeparator?: string;
    decimalSeparator?: string;
    allowNegative?: boolean;
    maxValue?: number | null;
    minValue?: number | null;
    prefix?: string;
    suffix?: string;
}

export interface NInputAmountOptions extends NInputUnitOptions {
    decimalPlaces?: number;
    thousandSeparator?: string;
    decimalSeparator?: string;
    allowNegative?: boolean;
    prefix?: string;
    suffix?: string;
}

export declare class NInputAmount extends NInputUnit {
    constructor();

    protected init(options?: NInputAmountOptions | string): void;
    static create(options?: NInputAmountOptions | string): NInputAmount;

    setInputValue(value: any): this;
    getValue(): any;
    formatMoneyInput(input: HTMLInputElement, options?: NInputAmountFormatOptions): this;
    destroy(): void;
}

export interface NInputDateTimeOptions extends NInputTextOptions {
    inputType?: 'datetime-local' | 'date' | 'time' | string;
    calendarIcon?: string;
}

export declare class NInputDateTime extends NInputText {
    constructor();

    protected init(options?: NInputDateTimeOptions | string): void;
    static create(options?: NInputDateTimeOptions | string): NInputDateTime;

    setInputType(type?: 'datetime-local' | 'date' | 'time' | string): this;
    getCalendarButtonTag(): NButton | null;
    onCalendarButtonClick(event?: Event): NDateTimePicker | any;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputRadioOptions {
    tagName?: string;
    label?: string;
    name?: string;
    value?: string | number | null;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    scrollContainer?: NTag | HTMLElement | null;
    radios?: Array<{ id?: string | number; value?: string | number; label?: string; text?: string; checked?: boolean; selected?: boolean; disabled?: boolean }>;
    [key: string]: any;
}

export declare class NInputRadio extends NInput {
    constructor();

    protected init(options?: string | NInputRadioOptions): void;
    static create(options?: string | NInputRadioOptions): NInputRadio;
    setScrollContainer(container?: NTag | HTMLElement | null): this;
    getRadiosContainerTag(): NTag | null;
    getRadioDataListTag(): NPanel | null;
    setRadiosDataList(items?: Array<any>): this;
    onItemRadio(itemData?: any): NRadioOption;
    setValue(value: any): this;
    destroy(): void;
}

export interface NInputSelectDateTimeLabels {
    year?: string;
    month?: string;
    day?: string;
    hour?: string;
    minute?: string;
    second?: string;
    months?: string[];
}

export interface NInputSelectDateTimeOptions {
    tagName?: string;
    label?: string;
    name?: string;
    inputType?: 'datetime' | 'datetime-local' | 'date' | 'time' | string;
    minYear?: number;
    maxYear?: number;
    labels?: NInputSelectDateTimeLabels;
    value?: string | null;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputSelectDateTime extends NInput {
    static readonly DEFAULT_LABELS: NInputSelectDateTimeLabels;
    constructor();

    protected init(options?: string | NInputSelectDateTimeOptions): void;
    static create(options?: string | NInputSelectDateTimeOptions): NInputSelectDateTime;
    setInputType(type?: 'datetime' | 'datetime-local' | 'date' | 'time' | string): this;
    getInputType(): string;
    setLabels(labels?: NInputSelectDateTimeLabels): this;
    getInputSelectYearTag(): NInputSelect | null;
    getInputSelectMonthTag(): NInputSelect | null;
    getInputSelectDayTag(): NInputSelect | null;
    getInputSelectHourTag(): NInputSelect | null;
    getInputSelectMinuteTag(): NInputSelect | null;
    getInputSelectSecondTag(): NInputSelect | null;
    buildValue(): string | null;
    applyValue(value: string | null): this;
    setValue(value: string | null): this;
    reset(): this;
    setDisabled(disabled?: boolean): this;
    requestFocus(): this;
    destroy(): void;
}

export interface NInputImageOptions {
    tagName?: string;
    label?: string;
    name?: string;
    imageHint?: boolean | string;
    optionButton?: boolean;
    popupOptions?: boolean;
    typeFiles?: string;
    maxFile?: number;
    value?: Array<any> | string | null;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputImage extends NInputFiles {
    constructor();

    protected init(options?: string | NInputImageOptions): void;
    static create(options?: string | NInputImageOptions): NInputImage;
    getImageTag(): NImage | null;
    getImageContainerTag(): NTag | null;
    onResponseLoadFile(data: any): boolean;
    enableImageHint(enabled?: boolean): this;
    getImageHintTag(): NTag | null;
    setImageHint(hint: string): this;
    getImageHint(): string;
    onImageHintClick(event?: Event): this;
    enableOptionButton(enabled?: boolean): this;
    getOptionButtonTag(): NButton | null;
    onOptionButtonClick(event?: Event): this;
    enablePopupOptions(enabled?: boolean): this;
    getPopupOptionsTag(): NPopup | null;
    getPopupOptionsChooseButtonTag(): NButton | null;
    getPopupOptionsModifyButtonTag(): NButton | null;
    getPopupOptionsDeleteButtonTag(): NButton | null;
    onChooseButtonClick(event?: Event): this;
    onModifyButtonClick(event?: Event): NImageEditorDialog | any;
    onDeleteButtonClick(event?: Event): this;
    setValue(value: Array<any> | string | null): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputTextAreaOptions {
    tagName?: string;
    label?: string;
    name?: string;
    rows?: number;
    cols?: number;
    wrap?: 'soft' | 'hard' | 'off';
    minLength?: number;
    maxLength?: number;
    value?: string | null;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputTextArea extends NInput {
    constructor();

    protected init(options?: string | NInputTextAreaOptions): void;
    static create(options?: string | NInputTextAreaOptions): NInputTextArea;
    onInputValueChange(value: any): this;
    onValueChange(value: any): this;
}

export interface NInputVideoOptions {
    tagName?: string;
    label?: string;
    name?: string;
    videoHint?: boolean | string;
    optionButton?: boolean;
    popupOptions?: boolean;
    controls?: boolean;
    typeFiles?: string;
    maxFile?: number;
    value?: Array<any> | string | null;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputVideo extends NInputFiles {
    constructor();

    protected init(options?: string | NInputVideoOptions): void;
    static create(options?: string | NInputVideoOptions): NInputVideo;
    getVideoTag(): NVideo | null;
    getVideoContainerTag(): NTag | null;
    onResponseLoadFile(data: any): boolean;
    enableVideoHint(enabled?: boolean): this;
    getVideoHintTag(): NTag | null;
    setVideoHint(hint: string): this;
    getVideoHint(): string;
    onVideoHintClick(event?: Event): this;
    enableOptionButton(enabled?: boolean): this;
    getOptionButtonTag(): NButton | null;
    onOptionButtonClick(event?: Event): this;
    enablePopupOptions(enabled?: boolean): this;
    getPopupOptionsTag(): NPopup | null;
    getPopupOptionsModifyButtonTag(): NButton | null;
    getPopupOptionsDeleteButtonTag(): NButton | null;
    onModifyButtonClick(event?: Event): this;
    onDeleteButtonClick(event?: Event): this;
    setValue(value: Array<any> | string | null): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputSignatureOptions extends NInputImageOptions { }

export declare class NInputSignature extends NInputImage {
    constructor();

    protected init(options?: string | NInputSignatureOptions): void;
    static create(options?: string | NInputSignatureOptions): NInputSignature;
    enablePopupOptions(enabled?: boolean): this;
    onModifyButtonClick(event?: Event): NSignatureDialog | any;
    showChooser(): NSignatureDialog | any;
    setCaptureMode(captureMode?: boolean | string): this;
}

export interface NInputPhoneCountry {
    name: string;
    code: string;
    flag: string;
}

export interface NInputPhoneOptions {
    tagName?: string;
    label?: string;
    name?: string;
    codePhone?: string;
    buttonDisplay?: 'code' | 'flag' | 'both' | ((country: NInputPhoneCountry) => string);
    countries?: Array<NInputPhoneCountry | string>;
    choosePays?: boolean;
    codePhoneDataList?: NDataList | Array<any> | boolean;
    value?: string | null;
    placeholder?: string;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputPhone extends NInputText {
    static readonly COUNTRIES: readonly NInputPhoneCountry[];
    static readonly BUTTON_DISPLAY: {
        readonly CODE: 'code';
        readonly FLAG: 'flag';
        readonly BOTH: 'both';
    };
    static getDefaultDataList(countries?: Array<NInputPhoneCountry | string>): Array<{
        ID: number;
        ITEM_VALUE: string;
        ITEM_TITLE: string;
        ITEM_TEXT: string;
        COUNTRY: NInputPhoneCountry;
    }>;
    constructor();

    protected init(options?: string | NInputPhoneOptions): void;
    static create(options?: string | NInputPhoneOptions): NInputPhone;
    getCodePhoneButtonTag(): NButton | null;
    getCodePhone(): string;
    getSelectedCountry(): NInputPhoneCountry | null;
    setButtonDisplay(display?: 'code' | 'flag' | 'both' | ((country: NInputPhoneCountry) => string)): this;
    getButtonDisplay(): 'code' | 'flag' | 'both' | ((country: NInputPhoneCountry) => string);
    setCodePhone(codePhone: string): this;
    onCodePhoneButtonClick(event?: Event): this;
    enableChoosePays(enabled?: boolean): this;
    isChoosePaysEnabled(): boolean;
    onChoosePays(data?: any): this;
    enableCodePhoneDatalist(enabled?: boolean, datalist?: NDataList | null): this;
    onCodePhoneItemSelect(item: any): this;
    getCodePhoneDataListTag(): NDataList | null;
    setCodePhoneDataList(datalist: Array<any>): this;
    requestCodePhoneDataList(params: Record<string, any>): Promise<any>;
    getCodePhoneDataList(): Array<any> | null;
    onInputValueChange(value: any): this;
    onValueChange(value: any): this;
    onItemSelect(item: any): this;
    setValue(value: string | null): this;
    reset(): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputTextFormattedOptions {
    tagName?: string;
    label?: string;
    name?: string;
    placeholder?: string;
    value?: string | null;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputTextFormatted extends NInput {
    constructor();

    protected init(options?: string | NInputTextFormattedOptions): void;
    static create(options?: string | NInputTextFormattedOptions): NInputTextFormatted;
    onInputValueChange(value?: any): this;
    onValueChange(value: any): this;
    getTextValue(): string;
    setPlaceholder(hint: string): this;
    createToolButton(text: string, title: string, onClick?: (event: Event) => void): NButton;
    createSeparator(): NTag;
    execFormat(command: string, value?: string | null): this;
    updateToolbarState(): this;
    setButtonActive(btnTag: NButton | null, active: boolean): this;
    getToolbarButtons(): NButton[];
    promptLink(): NDialog | null;
    toggleAlignPopup(): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NInputColorOptions {
    tagName?: string;
    label?: string;
    name?: string;
    colorPanelOptions?: Record<string, any>;
    popupOptions?: Record<string, any>;
    placeholder?: string;
    value?: string | null;
    required?: boolean;
    disabled?: boolean;
    readonly?: boolean;
    [key: string]: any;
}

export declare class NInputColor extends NInputText {
    constructor();

    protected init(options?: string | NInputColorOptions): void;
    static create(options?: string | NInputColorOptions): NInputColor;
    getSwatchButtonTag(): NButton | null;
    getColorPopupTag(): NPopup | null;
    getColorPanelTag(): NColorPanel | null;
    showColorPopup(): this;
    hideColorPopup(): this;
    toggleColorPopup(): this;
    onInputValueChange(value: any): this;
    onValueChange(value: any): this;
    setValue(value: string | null): this;
    reset(): this;
    setDisabled(disabled?: boolean): this;
    destroy(): void;
}

export interface NExplorerItemDetailOptions extends NItemOptions { }

export declare class NExplorerItemDetail extends NItem {
    static readonly FIELD_TYPES: {
        readonly TEXT: 'text';
        readonly TEXTAREA: 'textarea';
        readonly LINK: 'link';
        readonly LINKS: 'links';
        readonly IMAGE: 'image';
        readonly IMAGES: 'images';
        readonly VIDEO: 'video';
        readonly CUSTOM: 'custom';
    };
    constructor();
    protected init(options?: string | NExplorerItemDetailOptions): void;
    getTitleTag(): NTag | null;
    getSectionsContainerTag(): NTag | null;
    setData(data: Record<string, any> | null): this;
    addSection(title?: string): { container: NTag; titleTag: NTag; bodyTag: NTag };
    clearSections(): this;
    addLine(label: string, valueTag?: NTag | null, section?: any): any;
    addLineText(label: string, value: any, section?: any): NDetail;
    addLineTextArea(label: string, value: any, section?: any): NDetail;
    addLineLink(label: string, text: string, href: string, section?: any): any;
    addLineLinks(label: string, links?: Array<any>, section?: any): any;
    addLineImage(label: string, src: string, alt?: string, section?: any): any;
    addLineImages(label: string, images?: Array<any>, section?: any): any;
    addLineVideo(label: string, src: string, section?: any): any;
    displayData(data: Record<string, any> | null): this;
    destroy(): void;

    static create(options?: string | NExplorerItemDetailOptions): NExplorerItemDetail;
}

export interface NExplorerItemOptions extends NItemOptions { }

export declare class NExplorerItem extends NItem {
    constructor();
    protected init(options?: string | NExplorerItemOptions): void;
    getCheckTag(): NCheckBox | null;
    getImageTag(): NImage | null;
    getContentTag(): NTag | null;
    getTitleTag(): NTag | null;
    getSummaryTag(): NTag | null;
    getIdTag(): NTag | null;
    setRenderer(renderer?: ((data: any, item: NExplorerItem) => void) | null): this;
    setChecked(checked?: boolean): this;
    isChecked(): boolean;
    setCheckable(checkable?: boolean): this;
    isCheckable(): boolean;
    setSelected(selected?: boolean): this;
    displayData(data?: Record<string, any> | null): this;
    destroy(): void;

    static create(options?: string | NExplorerItemOptions): NExplorerItem;
}

export interface NExplorerFrameOptions extends NFrameOptions { }

export declare class NExplorerFrame extends NFrame {
    static readonly VIEW_MODES: {
        readonly LIST: 'list';
        readonly DETAILS: 'details';
        readonly ICONS: 'icons';
        readonly GRID: 'grid';
    };
    static readonly SELECTION_MODES: {
        readonly NONE: 'none';
        readonly SINGLE: 'single';
        readonly MULTIPLE: 'multiple';
    };
    constructor();
    protected init(options?: string | NExplorerFrameOptions): void;
    static create<T extends NExplorerFrame = NExplorerFrame>(options?: string | NExplorerFrameOptions): T | null;
    getPanel(): NPanel | null;
    setPanel(panel: NPanel): this;
    setItemClass(itemClass: typeof NItem): this;
    setViewMode(mode?: 'list' | 'details' | 'icons' | 'grid'): this;
    getViewMode(): 'list' | 'details' | 'icons' | 'grid';
    setTitle(title: string): this;
    updateCounter(): this;
    setItemsData(items?: Array<Record<string, any>>): this;
    getItemsData(): Array<Record<string, any>>;
    requestDataList(params?: Record<string, any>): Promise<any>;
    refreshView(): this;
    navigateToDataset(dataset?: { title?: string; items?: Array<Record<string, any>>; params?: any }): this;
    canGoBackDataset(): boolean;
    goBackDataset(): boolean;
    search(query?: string): this;
    setSort(field?: string | null, direction?: 'asc' | 'desc'): this;
    getSort(): { field: string | null; direction: 'asc' | 'desc' };
    enableSortMenu(sortOptions?: Array<{ label: string; field: string; direction?: 'asc' | 'desc' }>): this;
    setFilters(filters?: Record<string, any> | ((row: any) => boolean) | null): this;
    enableFilterMenu(filterOptions?: Array<{ label: string; filters: Record<string, any> | ((row: any) => boolean) | null }>): this;
    setSelectionMode(mode?: 'none' | 'single' | 'multiple'): this;
    getSelectionMode(): 'none' | 'single' | 'multiple';
    selectItem(itemOrId: NItem | string | number, selected?: boolean): this;
    toggleItemSelection(itemOrId: NItem | string | number): this;
    getSelectedIds(): Array<string | number>;
    getSelectedItems(): NItem[];
    selectAll(): this;
    clearSelection(): this;
    destroy(): void;
}

export interface NExplorerItemFrameOptions extends NFrameOptions { }

export declare class NExplorerItemFrame extends NFrame {
    constructor();
    protected init(options?: string | NExplorerItemFrameOptions): void;
    static create<T extends NExplorerItemFrame = NExplorerItemFrame>(options?: string | NExplorerItemFrameOptions): T | null;
    getItem(): NExplorerItemDetail | null;
    getDetailPanel(): NExplorerItemDetail | null;
    setItem(itemData: Record<string, any> | NItem | null): this;
    setItems(items?: Array<Record<string, any>>, index?: number): this;
    setTitle(title: string): this;
    hasPrevious(): boolean;
    hasNext(): boolean;
    previousItem(): boolean;
    nextItem(): boolean;
    onActivate(params?: Record<string, any>): this;
    close(): this;
    destroy(): void;
}

export interface NToastOptions extends NTagOptions {
    type?: 'info' | 'success' | 'warning' | 'error';
    duration?: number;
    position?: 'bottom' | 'top';
}

export declare class NToast extends NTag {
    constructor();

    protected init(options?: NTagOptions): void;

    static create(options?: NTagOptions): NToast;
    static show(message: string, options?: NToastOptions): NToast;
    static hide(): void;

    showMessage(message: string, options?: NToastOptions): this;
    hideMessage(): this;
    destroy(): void;
}

export interface NPopupOptions extends NTagOptions {
    indexedTag?: NTag | null;
    actionTag?: NTag | null;
    floatPositionX?: string | number;
    floatPositionY?: string | number;
    floatWidth?: number | string;
    floatHeight?: number | string;
    scrollDirection?: 'vertical' | 'horizontal' | 'both';
    autoMount?: boolean;
}

export declare class NPopup extends NTag {
    constructor();

    protected init(options?: NPopupOptions | string): void;

    show(): this;
    hide(): this;
    getIndexedTag(): NTag | null;
    setIndexedTag(tag: NTag | null): this;
    getActionTag(): NTag | null;
    setActionTag(tag: NTag | null): this;
    setFloatPosition(x: string | number, y: string | number): this;
    getFloatPosition(): { x: string | number | null; y: string | number | null };
    setFloatPositionX(x: string | number): this;
    setFloatPositionY(y: string | number): this;
    getFloatPositionX(): string | number | null;
    getFloatPositionY(): string | number | null;
    setFloatSize(width: number | string, height: number | string): this;
    getFloatSize(): { width: number | string | null; height: number | string | null };
    setFloatWidth(width: number | string): this;
    setFloatHeight(height: number | string): this;
    getFloatWidth(): number | string | null;
    getFloatHeight(): number | string | null;
    setFloatMargin(startX?: number, startY?: number, endX?: number, endY?: number): this;
    getFloatMargin(): { startX: number; startY: number; endX: number; endY: number };
    setScrollDirection(direction?: 'vertical' | 'horizontal' | 'both'): this;
    applyFloatPosition(): this;
    destroy(): void;

    static create(options?: NPopupOptions | string): NPopup;
}

export interface NPanelOptions extends NTagOptions {
    limit?: number;
    primaryKey?: string;
    defaultRequestParams?: Record<string, any> | null;
    itemClass?: typeof NItem;
}

export declare class NPanel extends NTag {
    constructor();

    protected init(options?: NPanelOptions | string): void;

    getContainerItem(): NTag;
    getLimit(): number;
    setLimit(limit: number): this;
    isLoading(): boolean;
    setLoading(loading?: boolean): this;
    getTextSearch(): string;
    setTextSearch(textSearch: string | null): this;
    isFirstUpdate(): boolean;
    setFirstUpdate(firstUpdate: boolean): this;
    isUpdated(): boolean;
    setUpdated(updated: boolean): this;
    setAutoUpdate(autoUpdate?: boolean): this;
    isAutoUpdate(): boolean;
    setCountAll(countAll: number): this;
    getCountAll(): number;
    getPrimaryKey(): string;
    setPrimaryKey(primaryKey: string): this;
    setDefaultRequestParams(params: Record<string, any> | null): this;
    getDefaultRequestParams(): Record<string, any>;
    generateRequestParams(params?: Record<string, any> | null): Record<string, any>;
    setDefaultItemClass(itemClass: typeof NItem): this;
    getDefaultItemClass(): typeof NItem;
    requestDataList(params?: Record<string, any> | null): Promise<Record<string, any> | null>;
    setDataList(dataList: any[]): this;
    addDataList(dataList: any[]): this;
    addDataListRequest(dataList: any[]): this;
    getDataList(): Array<Record<string, any>>;
    restorePanel(): this;
    resetPanel(): this;
    search(textSearch?: string, isLocal?: boolean | null, dataKeys?: string[] | null, onlineDataKeys?: string[] | null): Promise<NItem[]>;
    verifyPendingSearch(): Promise<boolean>;
    showItems(): NItem[];
    hideItems(): this;
    addItem(data: Record<string, any>, index?: number | null): NItem;
    updateItem(item: NItem, data: Record<string, any>, index?: number | null): this;
    protected createItem(data: Record<string, any>): NItem;
    getItemAt(index: number): NTag | null;
    getItemById(id: string | number): NItem | null;
    getItemByData(data: Record<string, any>): NItem | null;
    forEachItem(fn: (item: NItem) => boolean | void): this;
    getItemIndex(item: NTag): number;
    getItemCount(): number;
    removeItemAt(index: number): this;
    removeItemById(id: string | number): this;
    removeAllItems(): this;
    applyLanguage(): this;
    getJournalId(): number | string | null;
    getJournalFilters(): Array<{ table: string; id?: string | number }>;
    setJournalFilters(filters: Array<{ table: string; id?: string | number }> | null): this;
    onNewJournal(data: Record<string, any>): this;
    isScrollMore(x: number | null, y: number | null, scrollTag: NTag): boolean;
    onScrollMore(x: number | null, y: number | null, scrollTag: NTag): this;
    enableScrollMore(targetTag: NTag | NWindow, type?: 0 | 1 | 2): this;
    destroy(): void;

    static create(options?: NPanelOptions | string): NPanel;
}

export type NDetailType = 'line' | 'line-double' | 'line-equal';

export interface NDetailOptions extends NTagOptions {
    type?: NDetailType | 1 | 2 | 3;
    autoChangeToLineDouble?: boolean;
    title?: string;
    titleTextId?: string | string[] | null;
    titleTextParams?: Record<string, any> | null;
    value?: string;
    valueTextId?: string | string[] | null;
    valueTextParams?: Record<string, any> | null;
}

export declare class NDetail extends NTag {
    static readonly TYPES: {
        readonly LINE: 'line';
        readonly LINE_DOUBLE: 'line-double';
        readonly LINE_EQUAL: 'line-equal';
    };

    constructor();

    protected init(options?: NDetailOptions | string): void;

    setType(type: NDetailType | 1 | 2 | 3, autoChangeToLineDouble?: boolean): this;
    getType(): NDetailType;
    isAutoChangeToLineDouble(): boolean;
    getTitleTag(): NTag | null;
    getValueTag(): NTag | null;
    setTitle(title: string | number | null): this;
    getTitle(): string;
    setTitleTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getTitleTextId(): string | string[] | null;
    setValue(value: string | number | null): this;
    getValue(): string;
    setValueTextId(textId: string | string[] | null, params?: Record<string, any> | null): this;
    getValueTextId(): string | string[] | null;
    applyLanguage(): this;
    destroy(): void;

    static create(options?: NDetailOptions | string): NDetail;
}

export interface NProgressOptions extends NTagOptions {
    fixed?: boolean;
}

export declare class NProgress extends NTag {
    constructor();

    protected init(options?: NProgressOptions): void;

    static create(options?: NProgressOptions): NProgress;
    static show(message?: string, value?: number | null, options?: NProgressOptions): NProgress;
    static set(value: number | null, message?: string): void;
    static hide(): void;

    getTextTag(): NTag | null;
    getBarTag(): NTag | null;
    showProgress(message?: string, value?: number | null): this;
    setProgress(value: number | null, message?: string): this;
    hideProgress(): this;
    destroy(): void;
}

export interface NColorPanelPreset {
    r: number;
    g: number;
    b: number;
    hex?: string;
    testid?: string;
}

export interface NColorPanelOptions extends NTagOptions {
    value?: string;
    presets?: Array<string | NColorPanelPreset>;
}

export declare class NColorPanel extends NTag {
    constructor();

    protected init(options?: NColorPanelOptions | string): void;

    getPresetButtonTags(): NButton[];
    getSatValAreaTag(): NTag | null;
    getHueSliderTag(): NTag | null;
    getColorPreviewTag(): NTag | null;
    getHexInputTag(): NEditText | null;
    onSatValMove(evt: PointerEvent | MouseEvent | { clientX: number; clientY: number }): this;
    onHueMove(evt: PointerEvent | MouseEvent | { clientY: number }): this;
    updateColorFromHsv(): this;
    selectPreset(r: number, g: number, b: number): this;
    setValue(val: string, toChange?: boolean): this;
    getValue(): string;
    onValueChange(value: string): this;
    hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number };
    rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number };
    rgbToHex(r: number, g: number, b: number): string;
    hexToRgb(hex: string): { r: number; g: number; b: number } | null;
    getContrastColor(r: number, g: number, b: number): '#000000' | '#ffffff';
    destroy(): void;

    static create(options?: NColorPanelOptions | string): NColorPanel;
}

export type NSignaturePadMode = 'draw' | 'type' | 'upload';

export interface NSignaturePadColor {
    id?: string;
    label: string;
    color: string;
}

export interface NSignaturePadFont {
    id?: string;
    label: string;
    font: string;
}

export interface NSignaturePadOptions extends NTagOptions {
    mode?: NSignaturePadMode;
    color?: string;
    font?: string;
    colors?: NSignaturePadColor[];
    fonts?: NSignaturePadFont[];
    value?: string | null;
    labels?: Record<string, string>;
}

export declare class NSignaturePad extends NTag {
    static readonly MODES: { readonly DRAW: 'draw'; readonly TYPE: 'type'; readonly UPLOAD: 'upload' };
    static readonly COLORS: ReadonlyArray<NSignaturePadColor>;
    static readonly FONTS: ReadonlyArray<NSignaturePadFont>;

    constructor();

    protected init(options?: NSignaturePadOptions | string): void;

    setMode(mode: NSignaturePadMode): this;
    getMode(): NSignaturePadMode;
    toggleFontDropdown(open?: boolean): this;
    setColor(color: string): this;
    getColor(): string;
    updateColorPaletteUI(): this;
    setFont(font: string): this;
    getFont(): string;
    updateCanvasResolution(): this;
    renderCanvas(): this;
    handleFile(file: File): this;
    clearCanvas(): this;
    clearUpload(): this;
    reset(): this;
    hasContent(): boolean;
    updateValidationState(): this;
    getSignatureDataUrl(): string | null;
    getTrimmedCanvasDataUrl(canvas: HTMLCanvasElement | null): string | null;
    renderTextToDataUrl(text: string, font: string, color: string): string | null;
    getValue(): string | null;
    setValue(value: string | null): this;
    onConfirm(signatureData: string): this;
    onClose(): this;
    destroy(): void;

    static create(options?: NSignaturePadOptions | string): NSignaturePad;
}

export type NDateTimePanelType = 'date' | 'time' | 'datetime';
export type NDateTimePanelDateMode = 'day' | 'month' | 'year';
export type NDateTimePanelTimeMode = 'hour' | 'minute' | 'second';

export interface NDateTimePanelOptions extends NTagOptions {
    type?: NDateTimePanelType;
    value?: Date | string | null;
}

export declare class NDateTimePanel extends NTag {
    static readonly TYPES: { readonly DATE: 'date'; readonly TIME: 'time'; readonly DATETIME: 'datetime' };
    static readonly DATE_MODES: { readonly DAY: 'day'; readonly MONTH: 'month'; readonly YEAR: 'year' };
    static readonly TIME_MODES: { readonly HOUR: 'hour'; readonly MINUTE: 'minute'; readonly SECOND: 'second' };

    constructor();

    protected init(options?: NDateTimePanelOptions | string): void;

    setType(type: NDateTimePanelType): this;
    getType(): NDateTimePanelType;
    getDateSectionTag(): NTag | null;
    getTimeSectionTag(): NTag | null;
    onPrevClick(): this;
    onNextClick(): this;
    onDateDisplayClick(): this;
    onDayClick(day: number): this;
    onMonthClick(month: number): this;
    onYearClick(year: number): this;
    updateDateDisplay(): this;
    onLabelClick(mode: NDateTimePanelTimeMode): this;
    onHourClick(hour: number): this;
    onMinuteClick(minute: number, keepMode?: boolean): this;
    onSecondClick(second: number, keepMode?: boolean): this;
    updateTimeDisplay(): this;
    updateDisplay(): this;
    formatDate(date: Date | string | number): string;
    formatTime(date: Date | string | number): string;
    setValue(value: Date | string | null): this;
    getDateValue(): string | null;
    getTimeValue(): string | null;
    getValue(): string | null;
    destroy(): void;

    static create(options?: NDateTimePanelOptions | string): NDateTimePanel;
}

export interface NImageEditorOptions extends NTagOptions {
    src?: string | null;
    minZoom?: number;
    maxZoom?: number;
    quality?: number;
    mimeType?: string;
    imageWidth?: number;
    imageHeight?: number;
    labels?: Record<string, string>;
}

export interface NImageEditorConfirmData {
    base64: string | null;
    file?: File | null;
}

export declare class NImageEditor extends NTag {
    constructor();

    protected init(options?: NImageEditorOptions | string): void;

    chooseImage(): this;
    getFilePickerTag(): NFilePicker | null;
    setImageSrc(src: string | null): this;
    getImageSrc(): string | null;
    updateCanvasSize(): this;
    resetTransform(): this;
    rotate(deltaDeg?: number): this;
    getRotation(): number;
    setZoom(zoom: number): this;
    getZoom(): number;
    render(): this;
    setMimeType(mimeType?: string): this;
    getMimeType(): string;
    setImageWidth(width: number): this;
    getImageWidth(): number;
    setImageHeight(height: number): this;
    getImageHeight(): number;
    setQuality(quality?: number): this;
    getQuality(): number;
    getCroppedDataUrl(mimeType?: string, quality?: number): string | null;
    onConfirm(data: NImageEditorConfirmData | string | null): this;
    open(src?: string | null): this;
    destroy(): void;

    static create(options?: NImageEditorOptions | string): NImageEditor;
}

export interface NDataListOptions extends NPopupOptions {
    itemClass?: new (...args: any[]) => NItem;
    defaultRequestParams?: Record<string, any> | null;
    syncParams?: Record<string, any> | string | null;
    dataList?: Array<any>;
}

export declare class NDataList extends NPopup {
    constructor();

    protected init(options?: NDataListOptions | string): void;

    getPanelTag(): NPanel | null;
    show(withSearch?: boolean): this;
    setDataList(dataList: Array<any>): this;
    getDataList(): Array<any>;
    setDefaultRequestParams(params: Record<string, any> | null): this;
    getDefaultRequestParams(): Record<string, any>;
    setDefaultItemClass(itemClass: new (...args: any[]) => NItem): this;
    getDefaultItemClass(): (new (...args: any[]) => NItem) | null;
    requestDataList(params?: Record<string, any> | null): Promise<Array<any>>;
    search(value?: string, isLocal?: boolean | null, dataKeys?: string[] | null, onlineDataKeys?: string[] | null): Promise<Array<any>>;
    addItem(data: Record<string, any> | NItem): NItem | null;
    getItemAt(index: number): NItem | null;
    removeItem(item: NItem | Record<string, any> | number | string): this;
    clearItems(): this;
    getItemCount(): number;
    onItemSelect(item: NItem): this;
    setPrimaryKey(primaryKey: string): this;
    getPrimaryKey(): string;
    setJournalFilters(filters: Array<{ table: string; id?: string | number }> | null): this;
    getJournalFilters(): Array<{ table: string; id?: string | number }>;
    destroy(): void;

    static create(options?: NDataListOptions | string): NDataList;
}

export interface NWindowRegisterOptions {
    overlay?: boolean;
    includes?: boolean;
}

export type NWindowRoutePattern = string;
export type NWindowRoutes = NWindowRoutePattern | Array<NWindowRoutePattern>;
export type NWindowFrameEntry =
    | [NWindowRoutes, typeof NFrame, (boolean | NWindowRegisterOptions)?]
    | { routes?: NWindowRoutes; route?: NWindowRoutes; url?: NWindowRoutes; FrameClass?: typeof NFrame; frame?: typeof NFrame; overlay?: boolean; includes?: boolean };

export interface NWindowOptions extends NObjectOptions {
    theme?: NThemeName | string;
    styleName?: NStyleName | string;
    config?: Record<string, any>;
    serviceWorker?: Record<string, any>;
    worker?: Record<string, any>;
    language?: Record<string, any>;
    service?: Record<string, any>;
}

export interface NWindowNavigateParams extends Record<string, any> {
    link?: string;
    path?: string;
    query?: Record<string, string>;
    frameClass?: typeof NFrame;
    forceNew?: boolean;
    isBack?: boolean;
    target?: string;
}

export declare class NWindow extends NObject {
    constructor();

    static instance(): NWindow | null;
    static create(options?: NWindowOptions): NWindow;

    readonly container: NTag | null;
    readonly element: HTMLElement | null;
    readonly journalId: number;
    ready(): Promise<void>;
    protected init(options?: NWindowOptions): void;

    getBaseUrl(): string;
    getFrames(): NFrame[];
    forEach(callback: (frame: NFrame, index: number, frames: NFrame[]) => boolean | void): this;
    forEachAsync(callback: (frame: NFrame, index: number, frames: NFrame[]) => Promise<boolean | void> | boolean | void): Promise<this>;
    fetchData(requests?: Array<{
        resultKey: string;
        params?: any;
        action?: string;
        validate?: (results: Record<string, any>) => any;
    }>): Promise<Record<string, any>>;
    getCurrentFrame(): NFrame | null;
    setInitialUrl(url: string): this;
    getInitialUrl(): string;
    openInitialLink(defaultLink?: string | null): NFrame | null;
    getHomeUrl(): string | null;
    getWelcomeUrl(): string | null;
    getFrame(link: string): NFrame | null;

    registerFrame(routes: NWindowRoutes, FrameClass: typeof NFrame, options?: boolean | NWindowRegisterOptions): this;
    unregisterFrame(frameClassOrRoute: typeof NFrame | NWindowRoutePattern): boolean;
    getFrameClasses(): Array<typeof NFrame>;
    resolveFrame(urlOrParams: string | Record<string, any>): { FrameClass: typeof NFrame; params: Record<string, any>; overlay: boolean } | null;

    linkToParams(linkOrParams: string | Record<string, any>): Record<string, any>;
    navigate(linkOrParams: string | NWindowNavigateParams): NFrame | null;
    bringToFront(frame: NFrame, params?: NWindowNavigateParams): this;
    back(defaultLink?: string | null): boolean;
    removeFrame(frame: NFrame, destroyFrame?: boolean): boolean;
    getHistory(): string[];
    clearHistory(): this;
    scrollTo(scrollX?: number | ScrollToOptions, scrollY?: number): this;

    onResume(): this;
    onPause(): this;
    onFocus(): this;
    onBlur(): this;
    applyLanguage(): this;
    setLanguage(lang: string, url?: string | null): Promise<boolean>;
    onRequest(action: string, params?: Record<string, any>, onUpdate?: ((data: any) => void) | null): Promise<any>;

    on(event: string, callback: (data: any) => any): this;
    off(event?: string, callback?: (data: any) => any): this;
    destroy(): void;

    static setGlobalTheme(theme: NThemeName | null): typeof NWindow;
    static getGlobalTheme(): 'light' | 'dark' | null;
    static setGlobalStyle(styleName: NStyleName | string | null): typeof NWindow;
    static getGlobalStyle(): string | null;
}
