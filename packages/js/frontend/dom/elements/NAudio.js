/**
 * @file NAudio.js
 * @module @nlib/js-frontend/dom/elements/NAudio
 * @description Composant audio de NLib héritant de `NMedia`.
 * @see NMedia
 */

import { NMedia } from './NMedia.js';

/**
 * @class NAudio
 * @extends NMedia
 * @classdesc Représente un élément `<audio>` manipulable de manière fluide.
 *
 * @see NMedia
 *
 * @example <caption>Exemple 1 : Lecteur audio avec contrôles</caption>
 * const player = NAudio.create({
 *     src: '/audio/podcast.mp3',
 *     controls: true,
 *     preload: 'metadata'
 * }).mount('#player');
 *
 * @example <caption>Exemple 2 : Effet sonore en boucle</caption>
 * const ambiance = NAudio.create({
 *     src: '/audio/rain.ogg',
 *     loop: true,
 *     volume: 0.35
 * });
 */
export class NAudio extends NMedia {

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NAudio`.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Par chaîne URL</caption>
     * const audio = NAudio.create('/sounds/click.mp3').setVolume(0.8);
     *
     * @example <caption>Exemple 2 : Multi-sources</caption>
     * const audio = NAudio.create({
     *     controls: true,
     *     sources: [
     *         { src: '/track.ogg', type: 'audio/ogg' },
     *         { src: '/track.mp3', type: 'audio/mpeg' }
     *     ]
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise la balise `<audio>` et applique les options de configuration.
     *
     * @method init
     * @protected
     * @param {Object|string} [options={}] - Options de configuration (`NMedia`) ou URL `src`.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Surcharge dans une sous-classe</caption>
     * class CustomAudio extends NAudio {
     *     init(options = {}) {
     *         super.init(options);
     *         this.addClass('custom-audio');
     *     }
     * }
     *
     * @example <caption>Exemple 2 : Création via create()</caption>
     * const audio = NAudio.create('/sounds/click.mp3');
     */
    init(options = {}) {
        const opts = typeof options === 'string'
            ? { src: options }
            : (options && typeof options === 'object' ? options : {});

        super.init({ ...opts, tagName: 'audio' });
        this.addClass('n-audio');
    }

    /**
     * Crée et initialise une nouvelle instance de `NAudio`.
     *
     * @static
     * @method create
     * @param {Object|string} [options={}] - Options de configuration (`NMedia`) ou URL `src`.
     * @returns {NAudio} Nouvelle instance créée et initialisée.
     *
     * @example <caption>Exemple 1 : Création par URL</caption>
     * const audio = NAudio.create('/sounds/click.mp3');
     *
     * @example <caption>Exemple 2 : Création avec options</caption>
     * const audio = NAudio.create({ src: '/audio/rain.ogg', loop: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NAudio;
