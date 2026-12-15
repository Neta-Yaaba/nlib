/**
 * @file NInputFiles.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputFiles
 * @description Composant de sélection et de gestion de fichiers multiples héritant de `NInput`, basé sur `NFilePicker` et `NFileOption`.
 * @see NInput
 * @see NFilePicker
 * @see NFileOption
 */

import { NJson, NStr, NWorker } from '../../../../backend/index.js';
import { NTag } from '../../elements/NTag.js';
import { NFilePicker } from '../../elements/NFilePicker.js';
import { NFileOption } from '../items/NFileOption.js';
import { NInput } from './NInput.js';

/**
 * @class NInputFiles
 * @extends NInput
 * @classdesc Champ de sélection de fichiers prenant en charge le choix multiple, la capture caméra, l'aperçu via `NFileOption` (réordonnancement et suppression) et la validation du nombre de fichiers.
 *
 * @see NInput
 * @see NFilePicker
 * @see NFileOption
 *
 * @example <caption>Exemple 1 : Sélecteur d'images multiples</caption>
 * const docs = NInputFiles.create({
 *     label: 'Pièces jointes',
 *     typeFiles: 'image/*',
 *     minFile: 1,
 *     maxFile: 5
 * });
 *
 * @example <caption>Exemple 2 : Chargement programmatique de fichiers</caption>
 * const filesInput = NInputFiles.create({ label: 'Documents' });
 * filesInput.setValue(['/uploads/a.pdf', '/uploads/b.png']);
 */
export class NInputFiles extends NInput {

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #typeFiles = '*';
    #minFile = 1;
    #maxFile = -1;
    #captureMode = false;

    #filesContainer = null;
    #chooserButtonTag = null;
    #filePickerTag = null;

    #onChooserClickHandler = null;
    #onFilePickerChangeHandler = null;
    #itemCleanupFns = [];
    #loadToken = 0;

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une instance brute de `NInputFiles` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Instanciation pour un seul fichier PDF</caption>
     * const pdfField = NInputFiles.create({
     *     label: 'Contrat PDF',
     *     typeFiles: 'application/pdf',
     *     maxFile: 1
     * });
     *
     * @example <caption>Exemple 2 : Instanciation avec capture photo</caption>
     * const photoField = NInputFiles.create({
     *     label: 'Photo',
     *     typeFiles: 'image/*',
     *     captureMode: 'environment'
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ de fichiers, son sélecteur et son conteneur.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {string} [options.typeFiles='*'] - Types MIME ou extensions acceptées (`accept`).
     * @param {number} [options.minFile=1] - Nombre minimal de fichiers requis.
     * @param {number} [options.maxFile=-1] - Nombre maximal de fichiers autorisés (`-1` pour illimité).
     * @param {boolean|string} [options.captureMode=false] - Active l'attribut `capture` sur le sélecteur.
     * @param {boolean} [options.filesContainer=true] - Affiche la liste des fichiers sélectionnés.
     * @param {boolean} [options.chooserButton=true] - Affiche le bouton d'ouverture du sélecteur.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const docs = NInputFiles.create({ label: 'Documents' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputFiles extends NInputFiles {
     *     init(options = {}) {
     *         super.init(options);
     *     }
     * }
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { tagName: options }
            : (options && typeof options === 'object' ? options : {});

        const {
            typeFiles = '*',
            minFile = 1,
            maxFile = -1,
            captureMode = false,
            filesContainer = true,
            chooserButton = true,
            value,
            ...inputOpts
        } = opts;

        super.init({
            input: true,
            inputTagName: 'input',
            inputType: 'text',
            readonly: true,
            ...inputOpts
        });

        this.addClass('n-inputfiles');
        this.setTypeFiles(typeFiles);
        this.setMinFile(minFile);
        this.setMaxFile(maxFile);
        this.setCaptureMode(captureMode);

        if (filesContainer) {
            this.enableFilesContainer(true);
        }
        if (chooserButton) {
            this.enableChooserButton(true);
        }
        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    /**
     * S'assure que le sélecteur `NFilePicker` caché est créé et attaché.
     * @returns {NFilePicker}
     * @private
     */
    #ensureFilePicker() {
        if (!this.#filePickerTag) {
            this.#filePickerTag = NFilePicker.create({
                classes: ['n-inputfiles__picker']
            });
            this.#filePickerTag.hide();
            this.#onFilePickerChangeHandler = (e) => {
                const files = e?.target?.files;
                if (files) {
                    this.loadFiles(Array.from(files));
                }
            };
            this.#filePickerTag.on('change', this.#onFilePickerChangeHandler);
            this.append(this.#filePickerTag);
        }
        return this.#filePickerTag;
    }

    /**
     * Synchronise le champ texte avec la liste des URLs courantes.
     * @private
     */
    #syncInputUrls() {
        const urls = this.getListUrl().join(',');
        this.setInputValue(urls);
    }

    // =========================================================================
    // Méthodes publiques — Conteneur & Éléments fichiers
    // =========================================================================

    /**
     * Active ou supprime le conteneur des fichiers sélectionnés (`div.n-inputfiles__files`).
     *
     * @param {boolean} [enabled=true] - `true` pour créer le conteneur.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le conteneur</caption>
     * filesField.enableFilesContainer(true);
     *
     * @example <caption>Exemple 2 : Supprimer le conteneur</caption>
     * filesField.enableFilesContainer(false);
     */
    enableFilesContainer(enabled = true) {
        if (enabled) {
            if (!this.#filesContainer) {
                this.#filesContainer = NTag.create({
                    tagName: 'div',
                    classes: ['n-inputfiles__files']
                });
                this.#filesContainer.hide();
                const containerEl = this.getContainerTag()?.element;
                const footerEl = this.getFooterContentTag()?.element;
                if (containerEl && footerEl) {
                    containerEl.insertBefore(this.#filesContainer.element, footerEl);
                } else {
                    this.getContainerTag()?.append(this.#filesContainer);
                }
            }
        } else if (this.#filesContainer) {
            for (const fn of this.#itemCleanupFns) {
                fn();
            }
            this.#itemCleanupFns = [];
            this.#filesContainer.destroy();
            this.#filesContainer = null;
        }
        return this;
    }

    /**
     * Retourne le conteneur des fichiers sélectionnés (`div.n-inputfiles__files`).
     *
     * @returns {NTag|null}
     *
     * @example <caption>Exemple 1 : Accéder au conteneur</caption>
     * const container = filesField.getFilesContainerTag();
     *
     * @example <caption>Exemple 2 : Vérifier sa visibilité</caption>
     * console.log(filesField.getFilesContainerTag()?.isShow());
     */
    getFilesContainerTag() {
        return this.#filesContainer;
    }

    /**
     * Ajoute une ligne `NFileOption` dans le conteneur des fichiers avec gestion du réordonnancement et de la suppression.
     *
     * @param {{ file?: any, url?: string, name?: string, size?: number, mimeType?: string }} file - Métadonnées du fichier.
     * @returns {NFileOption|null}
     *
     * @example <caption>Exemple 1 : Ajouter un fichier image</caption>
     * filesField.addItemFile({ name: 'photo.png', url: '/img/photo.png', size: 2048, mimeType: 'image/png' });
     *
     * @example <caption>Exemple 2 : Ajouter un document PDF</caption>
     * filesField.addItemFile({ name: 'doc.pdf', url: '/files/doc.pdf', size: 10240, mimeType: 'application/pdf' });
     */
    addItemFile(file) {
        if (!this.#filesContainer || !file) return null;

        const item = NFileOption.create().setData({
            ITEM_TITLE: file.name || file.url || 'Fichier',
            ITEM_VALUE: file.url || '',
            ITEM_TEXT: `${file.mimeType || 'application/octet-stream'} - ${this.formatFileSize(file.size || 0)}`,
            ITEM_IMAGE: NStr.startsWith(String(file.mimeType || ''), 'image/') ? (file.url || '') : ''
        });
        item.setAutoUpdate(false);

        const onMove = (ev) => {
            const values = Array.isArray(this.getValue()) ? [...this.getValue()] : [];
            const index = values.indexOf(file);
            if (index < 0) return;

            const direction = ev?.detail?.direction ?? ev?.direction;
            const targetIndex = direction === 'up' ? index - 1 : index + 1;
            if (targetIndex < 0 || targetIndex >= values.length) return;

            values.splice(index, 1);
            values.splice(targetIndex, 0, file);
            super.setValue(values);
            this.#syncInputUrls();
        };

        const onDelete = () => {
            const values = Array.isArray(this.getValue()) ? [...this.getValue()] : [];
            const index = values.indexOf(file);
            if (index >= 0) {
                values.splice(index, 1);
            }
            const next = values.length > 0 ? values : null;
            super.setValue(next);
            this.#syncInputUrls();
            if (!next) {
                this.#filesContainer?.hide();
            }
        };

        item.on('move', onMove);
        item.on('delete', onDelete);
        this.#itemCleanupFns.push(
            () => item.off('move', onMove),
            () => item.off('delete', onDelete)
        );

        this.#filesContainer.append(item);
        return item;
    }

    // =========================================================================
    // Méthodes publiques — Paramètres & Sélecteur
    // =========================================================================

    /**
     * Définit le nombre maximal de fichiers autorisés (`-1` pour illimité).
     *
     * @param {number} maxFile - Maximum de fichiers.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Limiter à 3 fichiers</caption>
     * filesField.setMaxFile(3);
     *
     * @example <caption>Exemple 2 : Autoriser un nombre illimité</caption>
     * filesField.setMaxFile(-1);
     */
    setMaxFile(maxFile) {
        const numeric = Number(maxFile);
        this.#maxFile = Number.isFinite(numeric) ? numeric : -1;
        return this;
    }

    /**
     * Retourne le nombre maximal de fichiers configuré.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire maxFile</caption>
     * console.log(filesField.getMaxFile());
     *
     * @example <caption>Exemple 2 : Vérifier après setMaxFile</caption>
     * filesField.setMaxFile(2);
     * console.log(filesField.getMaxFile()); // 2
     */
    getMaxFile() {
        return this.#maxFile;
    }

    /**
     * Définit le nombre minimal de fichiers requis.
     *
     * @param {number} minFile - Minimum de fichiers.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Exiger au moins 2 fichiers</caption>
     * filesField.setMinFile(2);
     *
     * @example <caption>Exemple 2 : Autoriser 0 fichier</caption>
     * filesField.setMinFile(0);
     */
    setMinFile(minFile) {
        const numeric = Number(minFile);
        this.#minFile = Number.isFinite(numeric) ? numeric : 1;
        return this;
    }

    /**
     * Retourne le nombre minimal de fichiers configuré.
     *
     * @returns {number}
     *
     * @example <caption>Exemple 1 : Lire minFile</caption>
     * console.log(filesField.getMinFile());
     *
     * @example <caption>Exemple 2 : Vérifier après setMinFile</caption>
     * filesField.setMinFile(2);
     * console.log(filesField.getMinFile()); // 2
     */
    getMinFile() {
        return this.#minFile;
    }

    /**
     * Définit les types MIME ou extensions acceptées (`accept`).
     *
     * @param {string} [typeFiles='*'] - Filtre des types de fichiers.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Accepter uniquement les images</caption>
     * filesField.setTypeFiles('image/*');
     *
     * @example <caption>Exemple 2 : Accepter les PDF</caption>
     * filesField.setTypeFiles('.pdf,application/pdf');
     */
    setTypeFiles(typeFiles = '*') {
        this.#typeFiles = NStr.isString(typeFiles) && !NStr.isEmpty(NStr.trim(typeFiles))
            ? NStr.trim(typeFiles)
            : '*';
        return this;
    }

    /**
     * Retourne le filtre des types de fichiers acceptés.
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire typeFiles</caption>
     * console.log(filesField.getTypeFiles());
     *
     * @example <caption>Exemple 2 : Vérifier après setTypeFiles</caption>
     * filesField.setTypeFiles('image/png');
     * console.log(filesField.getTypeFiles()); // 'image/png'
     */
    getTypeFiles() {
        return this.#typeFiles;
    }

    /**
     * Active ou désactive le mode capture (`camera` / `environment` / `user` / `boolean`).
     *
     * @param {boolean|string} [captureMode=false] - Mode de capture.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la caméra arrière</caption>
     * filesField.setCaptureMode('environment');
     *
     * @example <caption>Exemple 2 : Désactiver la capture</caption>
     * filesField.setCaptureMode(false);
     */
    setCaptureMode(captureMode = false) {
        this.#captureMode = captureMode;
        return this;
    }

    /**
     * Retourne le mode de capture configuré.
     *
     * @returns {boolean|string}
     *
     * @example <caption>Exemple 1 : Lire captureMode</caption>
     * console.log(filesField.getCaptureMode());
     *
     * @example <caption>Exemple 2 : Vérifier après setCaptureMode</caption>
     * filesField.setCaptureMode(true);
     * console.log(filesField.getCaptureMode()); // true
     */
    getCaptureMode() {
        return this.#captureMode;
    }

    /**
     * Active ou supprime le bouton d'ouverture du sélecteur de fichiers.
     *
     * @param {boolean} [enabled=true] - `true` pour créer le bouton.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer le bouton de choix</caption>
     * filesField.enableChooserButton(true);
     *
     * @example <caption>Exemple 2 : Masquer le bouton de choix</caption>
     * filesField.enableChooserButton(false);
     */
    enableChooserButton(enabled = true) {
        if (enabled) {
            if (!this.#chooserButtonTag) {
                const btn = this.addInputButton({
                    classes: ['n-inputfiles__chooser'],
                    text: '📁',
                    attrs: { 'aria-label': 'Choisir des fichiers' }
                });
                if (this.isDisabled()) {
                    btn.setDisabled(true);
                }
                this.#onChooserClickHandler = (e) => {
                    if (this.isEnabled()) {
                        this.onChooserButtonClick(e);
                    }
                };
                btn.on('click', this.#onChooserClickHandler);
                this.#chooserButtonTag = btn;
            }
        } else if (this.#chooserButtonTag) {
            if (this.#onChooserClickHandler) {
                this.#chooserButtonTag.off('click', this.#onChooserClickHandler);
                this.#onChooserClickHandler = null;
            }
            this.#chooserButtonTag.destroy();
            this.#chooserButtonTag = null;
        }
        return this;
    }

    /**
     * Retourne le bouton d'ouverture du sélecteur de fichiers (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton</caption>
     * const btn = filesField.getChooserButtonTag();
     *
     * @example <caption>Exemple 2 : Personnaliser le libellé</caption>
     * filesField.getChooserButtonTag()?.setText('Parcourir');
     */
    getChooserButtonTag() {
        return this.#chooserButtonTag;
    }

    /**
     * Ouvre le sélecteur de fichiers au clic sur le bouton dédié.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher l'ouverture</caption>
     * filesField.onChooserButtonClick();
     *
     * @example <caption>Exemple 2 : Simuler un clic</caption>
     * filesField.onChooserButtonClick(new MouseEvent('click'));
     */
    onChooserButtonClick(event) {
        return this.showChooser();
    }

    /**
     * Ouvre le sélecteur en mode capture ou galerie selon `captureMode` et `typeFiles`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir le sélecteur</caption>
     * filesField.showChooser();
     *
     * @example <caption>Exemple 2 : Ouvrir en mode capture</caption>
     * filesField.setCaptureMode(true).showChooser();
     */
    showChooser() {
        if (this.#captureMode && NStr.contains(this.#typeFiles, 'image/')) {
            return this.toCapture();
        }
        return this.toChooserFiles();
    }

    /**
     * Ouvre l'input fichier avec l'attribut `capture`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Lancer la capture</caption>
     * filesField.toCapture();
     *
     * @example <caption>Exemple 2 : Capture caméra frontale</caption>
     * filesField.setCaptureMode('user').toCapture();
     */
    toCapture() {
        const picker = this.#ensureFilePicker();
        picker.setAttr('capture', NStr.isString(this.#captureMode) ? this.#captureMode : 'environment');
        picker.setAccept(this.#typeFiles);
        picker.setMultiple(this.#maxFile !== 1);
        picker.element?.click?.();
        return this;
    }

    /**
     * Ouvre l'input fichier standard sans attribut `capture`.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Parcourir les fichiers</caption>
     * filesField.toChooserFiles();
     *
     * @example <caption>Exemple 2 : Sélection unique</caption>
     * filesField.setMaxFile(1).toChooserFiles();
     */
    toChooserFiles() {
        const picker = this.#ensureFilePicker();
        picker.removeAttr('capture');
        picker.setAccept(this.#typeFiles);
        picker.setMultiple(this.#maxFile !== 1);
        picker.element?.click?.();
        return this;
    }

    // =========================================================================
    // Méthodes publiques — Chargement, Accès & Validation
    // =========================================================================

    /**
     * Charge une liste de fichiers (`File`, `Blob`, URLs ou objets descriptifs) et met à jour l'affichage.
     *
     * @param {Array} files - Liste des fichiers à charger.
     * @param {number} [index=0] - Index courant lors du parcours.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger des URLs</caption>
     * filesField.loadFiles(['/uploads/doc1.pdf', '/uploads/doc2.pdf']);
     *
     * @example <caption>Exemple 2 : Charger des objets décrits</caption>
     * filesField.loadFiles([{ file: null, url: '/img/a.png', name: 'a.png', size: 1024, mimeType: 'image/png' }]);
     */
    loadFiles(files, index = 0, loadToken = null) {
        const list = Array.isArray(files) ? files : [];

        if (index === 0) {
            this.#loadToken += 1;
            loadToken = this.#loadToken;
            super.setValue(null);
            if (this.#filesContainer) {
                for (const fn of this.#itemCleanupFns) {
                    fn();
                }
                this.#itemCleanupFns = [];
                this.#filesContainer.empty(true);
                this.#filesContainer.hide();
            }
        } else if (loadToken === null) {
            loadToken = this.#loadToken;
        }

        if (loadToken !== this.#loadToken) {
            return this;
        }

        const currentValues = Array.isArray(this.getValue()) ? this.getValue() : [];
        if (index < list.length && (this.#maxFile < 0 || currentValues.length < this.#maxFile)) {
            const entry = list[index];
            if (!entry) {
                return this.loadFiles(list, index + 1, loadToken);
            }

            if (typeof File !== 'undefined' && (entry instanceof File || (typeof Blob !== 'undefined' && entry instanceof Blob))) {
                const url = typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
                    ? URL.createObjectURL(entry)
                    : '';
                const data = {
                    file: entry,
                    url,
                    name: entry.name || 'file',
                    size: entry.size || 0,
                    mimeType: entry.type || ''
                };
                if (this.onResponseLoadFile(data)) {
                    return this.loadFiles(list, index + 1, loadToken);
                }
                return this;
            }

            if (NStr.isString(entry) && !NStr.isEmpty(NStr.trim(entry))) {
                const cleanUrl = NStr.trim(entry);
                NWorker.requestWorker('headFile', { url: cleanUrl }).then((res) => {
                    if (loadToken !== this.#loadToken) {
                        return;
                    }
                    if (res && res.ok) {
                        const headers = res.headers || {};
                        const disposition = headers['content-disposition'] || '';
                        const match = disposition.match(/filename\*?=(?:UTF-8''|")?([^";\n]+)"?/i);
                        const fileName = (match && match[1] ? decodeURIComponent(match[1].trim()) : '')
                            || cleanUrl.split('?')[0].split('/').pop()
                            || cleanUrl;
                        const contentLength = headers['content-length'] ? parseInt(headers['content-length'], 10) : 0;
                        const data = {
                            file: cleanUrl,
                            url: cleanUrl,
                            name: fileName,
                            size: Number.isFinite(contentLength) && contentLength > 0 ? contentLength : 0,
                            mimeType: headers['content-type'] || ''
                        };
                        if (this.onResponseLoadFile(data)) {
                            this.loadFiles(list, index + 1, loadToken);
                        }
                    } else if (this.onErrorLoadFile({ file: cleanUrl, res })) {
                        this.loadFiles(list, index + 1, loadToken);
                    }
                }).catch(() => {
                    if (loadToken !== this.#loadToken) {
                        return;
                    }
                    if (this.onErrorLoadFile({ file: cleanUrl })) {
                        this.loadFiles(list, index + 1, loadToken);
                    }
                });
                return this;
            }

            if (NJson.isPlainObject(entry) && (entry.file !== undefined || entry.url)) {
                const data = {
                    file: entry.file ?? null,
                    url: entry.url || '',
                    name: entry.name || (entry.url ? String(entry.url).split('/').pop() : 'file'),
                    size: entry.size || 0,
                    mimeType: entry.mimeType || ''
                };
                if (this.onResponseLoadFile(data)) {
                    return this.loadFiles(list, index + 1, loadToken);
                }
                return this;
            }

            return this.loadFiles(list, index + 1, loadToken);
        }

        const loaded = this.getValue();
        if (Array.isArray(loaded) && loaded.length > 0) {
            for (const f of loaded) {
                this.addItemFile(f);
            }
            this.#syncInputUrls();
            this.#filesContainer?.show();
            this.onValueChange(loaded);
        } else {
            this.setInputValue('');
        }
        return this;
    }

    /**
     * Retourne la liste des URLs des fichiers sélectionnés.
     *
     * @returns {string[]}
     *
     * @example <caption>Exemple 1 : Lire les URLs</caption>
     * console.log(filesField.getListUrl());
     *
     * @example <caption>Exemple 2 : Après chargement</caption>
     * filesField.setValue(['/a.png', '/b.png']);
     * console.log(filesField.getListUrl()); // ['/a.png', '/b.png']
     */
    getListUrl() {
        const val = this.getValue();
        if (!Array.isArray(val)) return [];
        return val.map((file) => file?.url || '');
    }

    /**
     * Retourne les métadonnées du fichier situé à `index`, ou `null`.
     *
     * @param {number} [index=0] - Position dans la liste.
     * @returns {Object|null}
     *
     * @example <caption>Exemple 1 : Lire le premier fichier</caption>
     * const first = filesField.getFile(0);
     *
     * @example <caption>Exemple 2 : Index hors limites</caption>
     * console.log(filesField.getFile(99)); // null
     */
    getFile(index = 0) {
        const val = this.getValue();
        if (!Array.isArray(val) || index < 0 || index >= val.length) {
            return null;
        }
        return val[index];
    }

    /**
     * Enregistre un fichier chargé dans la valeur interne du composant.
     *
     * @param {Object} data - Métadonnées du fichier.
     * @returns {boolean} `true` si l'ajout est accepté.
     *
     * @example <caption>Exemple 1 : Ajouter manuellement un fichier</caption>
     * filesField.onResponseLoadFile({ url: '/a.pdf', name: 'a.pdf', size: 512, mimeType: 'application/pdf' });
     *
     * @example <caption>Exemple 2 : Vérifier le compteur</caption>
     * console.log(filesField.getListUrl().length);
     */
    onResponseLoadFile(data) {
        const current = Array.isArray(this.getValue()) ? [...this.getValue()] : [];
        current.push(data);
        super.setValue(current);
        return true;
    }

    /**
     * Hook appelé lorsqu'un fichier n'a pas pu être chargé.
     *
     * @param {Object} data - Contexte d'erreur.
     * @returns {boolean} `true` pour poursuivre le chargement des fichiers suivants.
     *
     * @example <caption>Exemple 1 : Appel direct</caption>
     * filesField.onErrorLoadFile({ file: '/missing.png' });
     *
     * @example <caption>Exemple 2 : Écouter une surcharge</caption>
     * filesField.onErrorLoadFile = (err) => { console.warn(err); return true; };
     */
    onErrorLoadFile(data) {
        this.emit('fileerror', { input: this, data });
        return true;
    }

    /**
     * Définit les fichiers du champ depuis un tableau, une chaîne d'URLs séparées par virgules ou `null`.
     *
     * @param {Array|string|null} value - Liste de fichiers ou URLs.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir depuis une chaîne CSV</caption>
     * filesField.setValue('/a.png,/b.png');
     *
     * @example <caption>Exemple 2 : Vider la sélection</caption>
     * filesField.setValue(null);
     */
    setValue(value) {
        if (Array.isArray(value)) {
            return this.loadFiles(value);
        }
        if (NStr.isString(value) && !NStr.isEmpty(NStr.trim(value))) {
            return this.loadFiles(NStr.split(value, ','));
        }
        super.setValue(null);
        if (this.#filesContainer) {
            for (const fn of this.#itemCleanupFns) {
                fn();
            }
            this.#itemCleanupFns = [];
            this.#filesContainer.empty(true);
            this.#filesContainer.hide();
        }
        this.setInputValue('');
        return this;
    }

    /**
     * Valide la sélection selon `required`, `minFile` et `maxFile`.
     *
     * @returns {{ isValid: boolean, code: string, message: string }}
     *
     * @example <caption>Exemple 1 : Valider un champ obligatoire vide</caption>
     * filesField.enableRequired(true);
     * console.log(filesField.validate().code); // 'required'
     *
     * @example <caption>Exemple 2 : Valider le dépassement de maxFile</caption>
     * filesField.setMaxFile(2).setValue(['/a.png', '/b.png', '/c.png']);
     * console.log(filesField.validate().isValid);
     */
    validate() {
        const val = this.getValue();
        const count = Array.isArray(val) ? val.length : 0;

        if (this.isRequired() && count === 0) {
            return {
                isValid: false,
                code: 'required',
                message: 'Ce champ est obligatoire'
            };
        }

        if (count > 0) {
            if (this.#maxFile > 0 && count > this.#maxFile) {
                return {
                    isValid: false,
                    code: 'maxfile',
                    message: `Le nombre de fichiers dépasse ${this.#maxFile}`
                };
            }
            if (this.#minFile > 0 && count < this.#minFile) {
                return {
                    isValid: false,
                    code: 'minfile',
                    message: `Le nombre de fichiers est inférieur à ${this.#minFile}`
                };
            }
        }

        return { isValid: true, code: '', message: '' };
    }

    /**
     * Formate une taille en octets en chaîne lisible (`o`, `Ko`, `Mo`, `Go`).
     *
     * @param {number} bytes - Taille en octets.
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Taille en kilo-octets</caption>
     * console.log(filesField.formatFileSize(2048)); // '2.0 Ko'
     *
     * @example <caption>Exemple 2 : Taille nulle</caption>
     * console.log(filesField.formatFileSize(0)); // '0 o'
     */
    formatFileSize(bytes) {
        const size = Number(bytes);
        if (!Number.isFinite(size) || size <= 0) return '0 o';
        const units = ['o', 'Ko', 'Mo', 'Go'];
        const idx = Math.min(units.length - 1, Math.floor(Math.log(size) / Math.log(1024)));
        if (idx === 0) return `${Math.round(size)} o`;
        return `${(size / (1024 ** idx)).toFixed(1)} ${units[idx]}`;
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton de sélection de fichiers.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * filesField.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * filesField.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#chooserButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie les écouteurs internes et références puis détruit le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ</caption>
     * filesField.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * filesField.destroy();
     */
    destroy() {
        for (const fn of this.#itemCleanupFns) {
            fn();
        }
        this.#itemCleanupFns = [];

        if (this.#chooserButtonTag && this.#onChooserClickHandler) {
            this.#chooserButtonTag.off('click', this.#onChooserClickHandler);
        }
        if (this.#filePickerTag && this.#onFilePickerChangeHandler) {
            this.#filePickerTag.off('change', this.#onFilePickerChangeHandler);
        }
        this.#onChooserClickHandler = null;
        this.#onFilePickerChangeHandler = null;
        this.#chooserButtonTag = null;
        this.#filePickerTag = null;
        this.#filesContainer = null;

        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputFiles`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputFiles} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const files = NInputFiles.create({ label: 'Documents' });
     *
     * @example <caption>Exemple 2 : Création avec filtre MIME</caption>
     * const pdf = NInputFiles.create({ typeFiles: 'application/pdf', maxFile: 1 });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputFiles;
