/**
 * @file NInputPhone.js
 * @module @nlib/js-frontend/dom/components/inputs/NInputPhone
 * @description Composant de saisie téléphonique avec sélecteur d'indicatif pays (`NDataList` de 254 pays) héritant de `NInputText`.
 * @see NInputText
 * @see NDataList
 * @see NButton
 * @see NPhone
 */

import { NJson, NPhone, NStr } from '../../../../backend/index.js';
import { NDataList } from '../panels/NDataList.js';
import { NInputText } from './NInputText.js';

/**
 * @class NInputPhone
 * @extends NInputText
 * @classdesc Champ de saisie téléphonique combinant `<input type="tel">`, un bouton d'indicatif pays connecté à une `NDataList` (alimentée par les 254 pays de `NInputPhone.COUNTRIES` ou un sous-ensemble) et l'affichage configurable du drapeau, du code ou des deux.
 *
 * @see NInputText
 * @see NDataList
 * @see NPhone
 *
 * @example <caption>Exemple 1 : Champ téléphone avec liste complète des 254 pays</caption>
 * const phone = NInputPhone.create({
 *     label: 'Téléphone',
 *     codePhone: '+226',
 *     buttonDisplay: 'both',
 *     codePhoneDataList: true
 * });
 *
 * @example <caption>Exemple 2 : Champ téléphone limité à quelques pays avec drapeau</caption>
 * const phone = NInputPhone.create({
 *     label: 'Mobile',
 *     codePhone: '+33',
 *     buttonDisplay: 'flag',
 *     countries: ['+33', '+32', '+41', '+226']
 * });
 */
export class NInputPhone extends NInputText {

    // =========================================================================
    // Constantes statiques publiques
    // =========================================================================

    /**
     * Liste des 254 pays et territoires avec nom, indicatif téléphonique (`code`) et drapeau (`flag`).
     * @type {readonly Array<{ name: string, code: string, flag: string }>}
     */
    static COUNTRIES = Object.freeze([
        { name: 'Afghanistan', code: '+93', flag: '🇦🇫' },
        { name: 'Afrique du Sud', code: '+27', flag: '🇿🇦' },
        { name: 'Îles Åland', code: '+358', flag: '🇦🇽' },
        { name: 'Albanie', code: '+355', flag: '🇦🇱' },
        { name: 'Algérie', code: '+213', flag: '🇩🇿' },
        { name: 'Allemagne', code: '+49', flag: '🇩🇪' },
        { name: 'Andorre', code: '+376', flag: '🇦🇩' },
        { name: 'Angola', code: '+244', flag: '🇦🇴' },
        { name: 'Anguilla', code: '+1264', flag: '🇦🇮' },
        { name: 'Antarctique', code: '+672', flag: '🇦🇶' },
        { name: 'Antigua-et-Barbuda', code: '+1268', flag: '🇦🇬' },
        { name: 'Antilles néerlandaises', code: '+599', flag: '🇧🇶' },
        { name: 'Arabie saoudite', code: '+966', flag: '🇸🇦' },
        { name: 'Argentine', code: '+54', flag: '🇦🇷' },
        { name: 'Arménie', code: '+374', flag: '🇦🇲' },
        { name: 'Aruba', code: '+297', flag: '🇦🇼' },
        { name: 'Île de l’Ascension', code: '+247', flag: '🇦🇨' },
        { name: 'Australie', code: '+61', flag: '🇦🇺' },
        { name: 'Autriche', code: '+43', flag: '🇦🇹' },
        { name: 'Azerbaïdjan', code: '+994', flag: '🇦🇿' },
        { name: 'Bahamas', code: '+1242', flag: '🇧🇸' },
        { name: 'Bahreïn', code: '+973', flag: '🇧🇭' },
        { name: 'Bangladesh', code: '+880', flag: '🇧🇩' },
        { name: 'Barbade', code: '+1246', flag: '🇧🇧' },
        { name: 'Belgique', code: '+32', flag: '🇧🇪' },
        { name: 'Belize', code: '+501', flag: '🇧🇿' },
        { name: 'Bénin', code: '+229', flag: '🇧🇯' },
        { name: 'Bermudes', code: '+1441', flag: '🇧🇲' },
        { name: 'Bhoutan', code: '+975', flag: '🇧🇹' },
        { name: 'Biélorussie', code: '+375', flag: '🇧🇾' },
        { name: 'Birmanie (Myanmar)', code: '+95', flag: '🇲🇲' },
        { name: 'Bolivie', code: '+591', flag: '🇧🇴' },
        { name: 'Bosnie-Herzégovine', code: '+387', flag: '🇧🇦' },
        { name: 'Botswana', code: '+267', flag: '🇧🇼' },
        { name: 'Île Bouvet', code: '+47', flag: '🇧🇻' },
        { name: 'Brésil', code: '+55', flag: '🇧🇷' },
        { name: 'Brunei', code: '+673', flag: '🇧🇳' },
        { name: 'Bulgarie', code: '+359', flag: '🇧🇬' },
        { name: 'Burkina Faso', code: '+226', flag: '🇧🇫' },
        { name: 'Burundi', code: '+257', flag: '🇧🇮' },
        { name: 'Îles Caïmans', code: '+1345', flag: '🇰🇾' },
        { name: 'Cambodge', code: '+855', flag: '🇰🇭' },
        { name: 'Cameroun', code: '+237', flag: '🇨🇲' },
        { name: 'Canada', code: '+1', flag: '🇨🇦' },
        { name: 'Cap-Vert', code: '+238', flag: '🇨🇻' },
        { name: 'Îles Canaries', code: '+34', flag: '🇮🇨' },
        { name: 'République centrafricaine', code: '+236', flag: '🇨🇫' },
        { name: 'Chili', code: '+56', flag: '🇨🇱' },
        { name: 'Chine', code: '+86', flag: '🇨🇳' },
        { name: 'Île Christmas', code: '+61', flag: '🇨🇽' },
        { name: 'Chypre', code: '+357', flag: '🇨🇾' },
        { name: 'Îles Cocos', code: '+61', flag: '🇨🇨' },
        { name: 'Colombie', code: '+57', flag: '🇨🇴' },
        { name: 'Comores', code: '+269', flag: '🇰🇲' },
        { name: 'Congo-Brazzaville', code: '+242', flag: '🇨🇬' },
        { name: 'Congo-Kinshasa (RDC)', code: '+243', flag: '🇨🇩' },
        { name: 'Îles Cook', code: '+682', flag: '🇨🇰' },
        { name: 'Corée du Nord', code: '+850', flag: '🇰🇵' },
        { name: 'Corée du Sud', code: '+82', flag: '🇰🇷' },
        { name: 'Costa Rica', code: '+506', flag: '🇨🇷' },
        { name: 'Côte d’Ivoire', code: '+225', flag: '🇨🇮' },
        { name: 'Croatie', code: '+385', flag: '🇭🇷' },
        { name: 'Cuba', code: '+53', flag: '🇨🇺' },
        { name: 'Curaçao', code: '+599', flag: '🇨🇼' },
        { name: 'Danemark', code: '+45', flag: '🇩🇰' },
        { name: 'Djibouti', code: '+253', flag: '🇩🇯' },
        { name: 'Dominique', code: '+1767', flag: '🇩🇲' },
        { name: 'Égypte', code: '+20', flag: '🇪🇬' },
        { name: 'Émirats arabes unis', code: '+971', flag: '🇦🇪' },
        { name: 'Équateur', code: '+593', flag: '🇪🇨' },
        { name: 'Érythrée', code: '+291', flag: '🇪🇷' },
        { name: 'Espagne', code: '+34', flag: '🇪🇸' },
        { name: 'Estonie', code: '+372', flag: '🇪🇪' },
        { name: 'Eswatini', code: '+268', flag: '🇸🇿' },
        { name: 'États-Unis', code: '+1', flag: '🇺🇸' },
        { name: 'Éthiopie', code: '+251', flag: '🇪🇹' },
        { name: 'Îles Falkland (Malouines)', code: '+500', flag: '🇫🇰' },
        { name: 'Îles Féroé', code: '+298', flag: '🇫🇴' },
        { name: 'Fidji', code: '+679', flag: '🇫🇯' },
        { name: 'Finlande', code: '+358', flag: '🇫🇮' },
        { name: 'France', code: '+33', flag: '🇫🇷' },
        { name: 'Gabon', code: '+241', flag: '🇬🇦' },
        { name: 'Gambie', code: '+220', flag: '🇬🇲' },
        { name: 'Géorgie', code: '+995', flag: '🇬🇪' },
        { name: 'Géorgie du Sud et îles Sandwich du Sud', code: '+500', flag: '🇬🇸' },
        { name: 'Ghana', code: '+233', flag: '🇬🇭' },
        { name: 'Gibraltar', code: '+350', flag: '🇬🇮' },
        { name: 'Grèce', code: '+30', flag: '🇬🇷' },
        { name: 'Grenade', code: '+1473', flag: '🇬🇩' },
        { name: 'Groenland', code: '+299', flag: '🇬🇱' },
        { name: 'Guadeloupe', code: '+590', flag: '🇬🇵' },
        { name: 'Guam', code: '+1671', flag: '🇬🇺' },
        { name: 'Guatemala', code: '+502', flag: '🇬🇹' },
        { name: 'Guernesey', code: '+44', flag: '🇬🇬' },
        { name: 'Guinée', code: '+224', flag: '🇬🇳' },
        { name: 'Guinée équatoriale', code: '+240', flag: '🇬🇶' },
        { name: 'Guinée-Bissau', code: '+245', flag: '🇬🇼' },
        { name: 'Guyana', code: '+592', flag: '🇬🇾' },
        { name: 'Guyane française', code: '+594', flag: '🇬🇫' },
        { name: 'Haïti', code: '+509', flag: '🇭🇹' },
        { name: 'Îles Heard et McDonald', code: '+672', flag: '🇭🇲' },
        { name: 'Honduras', code: '+504', flag: '🇭🇳' },
        { name: 'Hong Kong', code: '+852', flag: '🇭🇰' },
        { name: 'Hongrie', code: '+36', flag: '🇭🇺' },
        { name: 'Inde', code: '+91', flag: '🇮🇳' },
        { name: 'Indonésie', code: '+62', flag: '🇮🇩' },
        { name: 'Irak', code: '+964', flag: '🇮🇶' },
        { name: 'Iran', code: '+98', flag: '🇮🇷' },
        { name: 'Irlande', code: '+353', flag: '🇮🇪' },
        { name: 'Islande', code: '+354', flag: '🇮🇸' },
        { name: 'Israël', code: '+972', flag: '🇮🇱' },
        { name: 'Italie', code: '+39', flag: '🇮🇹' },
        { name: 'Jamaïque', code: '+1876', flag: '🇯🇲' },
        { name: 'Japon', code: '+81', flag: '🇯🇵' },
        { name: 'Jersey', code: '+44', flag: '🇯🇪' },
        { name: 'Jordanie', code: '+962', flag: '🇯🇴' },
        { name: 'Kazakhstan', code: '+7', flag: '🇰🇿' },
        { name: 'Kenya', code: '+254', flag: '🇰🇪' },
        { name: 'Kirghizistan', code: '+996', flag: '🇰🇬' },
        { name: 'Kiribati', code: '+686', flag: '🇰🇮' },
        { name: 'Kosovo', code: '+383', flag: '🇽🇰' },
        { name: 'Koweït', code: '+965', flag: '🇰🇼' },
        { name: 'La Réunion', code: '+262', flag: '🇷🇪' },
        { name: 'Laos', code: '+856', flag: '🇱🇦' },
        { name: 'Lesotho', code: '+266', flag: '🇱🇸' },
        { name: 'Lettonie', code: '+371', flag: '🇱🇻' },
        { name: 'Liban', code: '+961', flag: '🇱🇧' },
        { name: 'Liberia', code: '+231', flag: '🇱🇷' },
        { name: 'Libye', code: '+218', flag: '🇱🇾' },
        { name: 'Liechtenstein', code: '+423', flag: '🇱🇮' },
        { name: 'Lituanie', code: '+370', flag: '🇱🇹' },
        { name: 'Luxembourg', code: '+352', flag: '🇱🇺' },
        { name: 'Macao', code: '+853', flag: '🇲🇴' },
        { name: 'Macédoine du Nord', code: '+389', flag: '🇲🇰' },
        { name: 'Madagascar', code: '+261', flag: '🇲🇬' },
        { name: 'Malaisie', code: '+60', flag: '🇲🇾' },
        { name: 'Malawi', code: '+265', flag: '🇲🇼' },
        { name: 'Maldives', code: '+960', flag: '🇲🇻' },
        { name: 'Mali', code: '+223', flag: '🇲🇱' },
        { name: 'Malte', code: '+356', flag: '🇲🇹' },
        { name: 'Île de Man', code: '+44', flag: '🇮🇲' },
        { name: 'Îles Mariannes du Nord', code: '+1670', flag: '🇲🇵' },
        { name: 'Maroc', code: '+212', flag: '🇲🇦' },
        { name: 'Îles Marshall', code: '+692', flag: '🇲🇭' },
        { name: 'Martinique', code: '+596', flag: '🇲🇶' },
        { name: 'Maurice', code: '+230', flag: '🇲🇺' },
        { name: 'Mauritanie', code: '+222', flag: '🇲🇷' },
        { name: 'Mayotte', code: '+262', flag: '🇾🇹' },
        { name: 'Mexique', code: '+52', flag: '🇲🇽' },
        { name: 'Micronésie', code: '+691', flag: '🇫🇲' },
        { name: 'Moldavie', code: '+373', flag: '🇲🇩' },
        { name: 'Monaco', code: '+377', flag: '🇲🇨' },
        { name: 'Mongolie', code: '+976', flag: '🇲🇳' },
        { name: 'Monténégro', code: '+382', flag: '🇲🇪' },
        { name: 'Montserrat', code: '+1664', flag: '🇲🇸' },
        { name: 'Mozambique', code: '+258', flag: '🇲🇿' },
        { name: 'Namibie', code: '+264', flag: '🇳🇦' },
        { name: 'Nauru', code: '+674', flag: '🇳🇷' },
        { name: 'Népal', code: '+977', flag: '🇳🇵' },
        { name: 'Nicaragua', code: '+505', flag: '🇳🇮' },
        { name: 'Niger', code: '+227', flag: '🇳🇪' },
        { name: 'Nigeria', code: '+234', flag: '🇳🇬' },
        { name: 'Niue', code: '+683', flag: '🇳🇺' },
        { name: 'Île Norfolk', code: '+672', flag: '🇳🇫' },
        { name: 'Norvège', code: '+47', flag: '🇳🇴' },
        { name: 'Nouvelle-Calédonie', code: '+687', flag: '🇳🇨' },
        { name: 'Nouvelle-Zélande', code: '+64', flag: '🇳🇿' },
        { name: 'Oman', code: '+968', flag: '🇴🇲' },
        { name: 'Ouganda', code: '+256', flag: '🇺🇬' },
        { name: 'Ouzbékistan', code: '+998', flag: '🇺🇿' },
        { name: 'Pakistan', code: '+92', flag: '🇵🇰' },
        { name: 'Palaos', code: '+680', flag: '🇵🇼' },
        { name: 'Palestine', code: '+970', flag: '🇵🇸' },
        { name: 'Panama', code: '+507', flag: '🇵🇦' },
        { name: 'Papouasie-Nouvelle-Guinée', code: '+675', flag: '🇵🇬' },
        { name: 'Paraguay', code: '+595', flag: '🇵🇾' },
        { name: 'Pays-Bas', code: '+31', flag: '🇳🇱' },
        { name: 'Pays-Bas caribéens', code: '+599', flag: '🇧🇶' },
        { name: 'Pérou', code: '+51', flag: '🇵🇪' },
        { name: 'Philippines', code: '+63', flag: '🇵🇭' },
        { name: 'Îles Pitcairn', code: '+64', flag: '🇵🇳' },
        { name: 'Pologne', code: '+48', flag: '🇵🇱' },
        { name: 'Polynésie française', code: '+689', flag: '🇵🇫' },
        { name: 'Porto Rico', code: '+1787', flag: '🇵🇷' },
        { name: 'Portugal', code: '+351', flag: '🇵🇹' },
        { name: 'Qatar', code: '+974', flag: '🇶🇦' },
        { name: 'République dominicaine', code: '+1809', flag: '🇩🇴' },
        { name: 'République tchèque', code: '+420', flag: '🇨🇿' },
        { name: 'Roumanie', code: '+40', flag: '🇷🇴' },
        { name: 'Royaume-Uni', code: '+44', flag: '🇬🇧' },
        { name: 'Russie', code: '+7', flag: '🇷🇺' },
        { name: 'Rwanda', code: '+250', flag: '🇷🇼' },
        { name: 'Sahara occidental', code: '+212', flag: '🇪🇭' },
        { name: 'Saint-Barthélemy', code: '+590', flag: '🇧🇱' },
        { name: 'Saint-Christophe-et-Niévès', code: '+1869', flag: '🇰🇳' },
        { name: 'Saint-Marin', code: '+378', flag: '🇸🇲' },
        { name: 'Saint-Martin (partie française)', code: '+590', flag: '🇲🇫' },
        { name: 'Saint-Martin (partie néerlandaise)', code: '+1721', flag: '🇸🇽' },
        { name: 'Saint-Pierre-et-Miquelon', code: '+508', flag: '🇵🇲' },
        { name: 'Saint-Siège (Vatican)', code: '+39', flag: '🇻🇦' },
        { name: 'Saint-Vincent-et-les-Grenadines', code: '+1784', flag: '🇻🇨' },
        { name: 'Sainte-Hélène', code: '+290', flag: '🇸🇭' },
        { name: 'Sainte-Lucie', code: '+1758', flag: '🇱🇨' },
        { name: 'Îles Salomon', code: '+677', flag: '🇸🇧' },
        { name: 'Salvador', code: '+503', flag: '🇸🇻' },
        { name: 'Samoa', code: '+685', flag: '🇼🇸' },
        { name: 'Samoa américaines', code: '+1684', flag: '🇦🇸' },
        { name: 'Sao Tomé-et-Principe', code: '+239', flag: '🇸🇹' },
        { name: 'Sénégal', code: '+221', flag: '🇸🇳' },
        { name: 'Serbie', code: '+381', flag: '🇷🇸' },
        { name: 'Seychelles', code: '+248', flag: '🇸🇨' },
        { name: 'Sierra Leone', code: '+232', flag: '🇸🇱' },
        { name: 'Singapour', code: '+65', flag: '🇸🇬' },
        { name: 'Slovaquie', code: '+421', flag: '🇸🇰' },
        { name: 'Slovénie', code: '+386', flag: '🇸🇮' },
        { name: 'Somalie', code: '+252', flag: '🇸🇴' },
        { name: 'Soudan', code: '+249', flag: '🇸🇩' },
        { name: 'Soudan du Sud', code: '+211', flag: '🇸🇸' },
        { name: 'Sri Lanka', code: '+94', flag: '🇱🇰' },
        { name: 'Suède', code: '+46', flag: '🇸🇪' },
        { name: 'Suisse', code: '+41', flag: '🇨🇭' },
        { name: 'Suriname', code: '+597', flag: '🇸🇷' },
        { name: 'Svalbard et Jan Mayen', code: '+47', flag: '🇸🇯' },
        { name: 'Syrie', code: '+963', flag: '🇸🇾' },
        { name: 'Tadjikistan', code: '+992', flag: '🇹🇯' },
        { name: 'Taïwan', code: '+886', flag: '🇹🇼' },
        { name: 'Tanzanie', code: '+255', flag: '🇹🇿' },
        { name: 'Tchad', code: '+235', flag: '🇹🇩' },
        { name: 'Terres australes et antarctiques françaises', code: '+262', flag: '🇹🇫' },
        { name: 'Territoire britannique de l’océan Indien', code: '+246', flag: '🇮🇴' },
        { name: 'Thaïlande', code: '+66', flag: '🇹🇭' },
        { name: 'Timor oriental', code: '+670', flag: '🇹🇱' },
        { name: 'Togo', code: '+228', flag: '🇹🇬' },
        { name: 'Tokelau', code: '+690', flag: '🇹🇰' },
        { name: 'Tonga', code: '+676', flag: '🇹🇴' },
        { name: 'Trinité-et-Tobago', code: '+1868', flag: '🇹🇹' },
        { name: 'Tristan da Cunha', code: '+290', flag: '🇹🇦' },
        { name: 'Tunisie', code: '+216', flag: '🇹🇳' },
        { name: 'Turkménistan', code: '+993', flag: '🇹🇲' },
        { name: 'Îles Turques-et-Caïques', code: '+1649', flag: '🇹🇨' },
        { name: 'Turquie', code: '+90', flag: '🇹🇷' },
        { name: 'Tuvalu', code: '+688', flag: '🇹🇻' },
        { name: 'Ukraine', code: '+380', flag: '🇺🇦' },
        { name: 'Uruguay', code: '+598', flag: '🇺🇾' },
        { name: 'Vanuatu', code: '+678', flag: '🇻🇺' },
        { name: 'Venezuela', code: '+58', flag: '🇻🇪' },
        { name: 'Îles Vierges britanniques', code: '+1284', flag: '🇻🇬' },
        { name: 'Îles Vierges des États-Unis', code: '+1340', flag: '🇻🇮' },
        { name: 'Viêt Nam', code: '+84', flag: '🇻🇳' },
        { name: 'Wallis-et-Futuna', code: '+681', flag: '🇼🇫' },
        { name: 'Yémen', code: '+967', flag: '🇾🇪' },
        { name: 'Zambie', code: '+260', flag: '🇿🇲' },
        { name: 'Zimbabwe', code: '+263', flag: '🇿🇼' },
        { name: 'Îles mineures éloignées des États-Unis', code: '+1', flag: '🇺🇲' }
    ]);

    /**
     * Modes d'affichage du texte du bouton d'indicatif après sélection.
     * @type {{ CODE: 'code', FLAG: 'flag', BOTH: 'both' }}
     */
    static BUTTON_DISPLAY = Object.freeze({
        CODE: 'code',
        FLAG: 'flag',
        BOTH: 'both'
    });

    // =========================================================================
    // Propriétés privées
    // =========================================================================

    #defaultCodePhone = '+226';
    #codePhone = '+226';
    #selectedCountry = null;
    #buttonDisplay = NInputPhone.BUTTON_DISPLAY.CODE;
    #countries = NInputPhone.COUNTRIES;
    #codePhoneButtonTag = null;
    #codePhoneDatalistTag = null;
    #choosePaysEnabled = false;
    #isSyncing = false;
    #onCodeButtonClickHandler = null;
    #datalistCleanupFns = [];

    // =========================================================================
    // Constructeur
    // =========================================================================

    /**
     * Crée une nouvelle instance `NInputPhone`.
     *
    /**
     * Crée une instance brute de `NInputPhone` sans initialisation.
     *
     * @constructor
     *
     * @example <caption>Exemple 1 : Champ téléphone standard</caption>
     * const phone = NInputPhone.create({ label: 'Téléphone', codePhone: '+226' });
     *
     * @example <caption>Exemple 2 : Champ avec drapeau + code et sous-ensemble de pays</caption>
     * const phone = NInputPhone.create({
     *     label: 'Contact',
     *     codePhone: '+33',
     *     buttonDisplay: 'both',
     *     countries: ['+33', '+226', '+225'],
     *     codePhoneDataList: true
     * });
     */
    constructor() {
        super();
    }

    /**
     * Initialise le champ téléphone, son bouton d'indicatif et sa liste de pays.
     *
     * @protected
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML racine.
     * @param {string} [options.codePhone='+226'] - Indicatif téléphonique initial.
     * @param {'code'|'flag'|'both'|Function} [options.buttonDisplay='code'] - Format d'affichage du bouton après sélection.
     * @param {Array<Object|string>} [options.countries] - Sous-ensemble de pays (objets `{ name, code, flag }`, indicatifs ou noms) pour la liste.
     * @param {boolean} [options.choosePays=false] - Délègue la sélection de pays à l'événement/navigation `choosepays`.
     * @param {NDataList|Array|boolean} [options.codePhoneDataList] - Liste des indicatifs téléphoniques associée au bouton.
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Initialisation par défaut</caption>
     * const phone = NInputPhone.create({ label: 'Téléphone' });
     *
     * @example <caption>Exemple 2 : Surcharge dans une sous-classe</caption>
     * class CustomInputPhone extends NInputPhone {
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
            codePhone = '+226',
            buttonDisplay = NInputPhone.BUTTON_DISPLAY.CODE,
            countries,
            choosePays = false,
            codePhoneDataList,
            value,
            ...textOpts
        } = opts;

        super.init({
            inputType: 'tel',
            ...textOpts
        });

        this.addClass('n-inputphone');

        if (Array.isArray(countries) && countries.length > 0) {
            this.#countries = NInputPhone.#resolveCountriesSubset(countries);
        }

        this.#defaultCodePhone = NStr.isString(codePhone) && !NStr.isEmpty(codePhone) ? codePhone : '+226';
        this.#codePhone = this.#defaultCodePhone;
        this.#buttonDisplay = buttonDisplay;
        this.#selectedCountry = this.#findCountryByCode(this.#codePhone);

        this.#codePhoneButtonTag = this.addInputButton({
            classes: ['n-inputphone__button', 'n-inputphone__code-btn'],
            text: this.#formatButtonText(this.#selectedCountry, this.#codePhone)
        }, 0);

        if (this.isDisabled()) {
            this.#codePhoneButtonTag.setDisabled(true);
        }

        this.#onCodeButtonClickHandler = (e) => {
            if (this.isEnabled()) {
                this.onCodePhoneButtonClick(e);
                this.requestFocus();
            }
        };
        this.#codePhoneButtonTag.on('click', this.#onCodeButtonClickHandler);

        if (choosePays) {
            this.enableChoosePays(true);
        }

        if (codePhoneDataList instanceof NDataList) {
            this.enableCodePhoneDatalist(true, codePhoneDataList);
        } else if (Array.isArray(codePhoneDataList)) {
            this.setCodePhoneDataList(codePhoneDataList);
        } else if (codePhoneDataList === true) {
            this.setCodePhoneDataList(NInputPhone.getDefaultDataList(this.#countries));
        }

        if (value !== undefined) {
            this.setValue(value);
        }
    }

    // =========================================================================
    // Méthodes privées
    // =========================================================================

    static #resolveCountriesSubset(filterList) {
        const result = [];
        for (const entry of filterList) {
            if (NJson.isPlainObject(entry) && entry.code) {
                result.push({
                    name: entry.name || entry.code,
                    code: entry.code,
                    flag: entry.flag || ''
                });
            } else if (NStr.isString(entry)) {
                const match = NInputPhone.COUNTRIES.find(
                    (c) => NStr.equals(c.code, entry) || NStr.equals(c.name, entry, { caseSensitive: false })
                );
                if (match) {
                    result.push(match);
                }
            }
        }
        return result.length > 0 ? result : NInputPhone.COUNTRIES;
    }

    #findCountryByCode(code) {
        if (!code) return null;
        return this.#countries.find((c) => NStr.equals(c.code, code))
            ?? NInputPhone.COUNTRIES.find((c) => NStr.equals(c.code, code))
            ?? null;
    }

    #formatButtonText(country, fallbackCode) {
        const code = country?.code || fallbackCode || '';
        const flag = country?.flag || '';
        if (typeof this.#buttonDisplay === 'function') {
            return String(this.#buttonDisplay(country ?? { name: '', code, flag }) ?? code);
        }
        switch (this.#buttonDisplay) {
            case NInputPhone.BUTTON_DISPLAY.FLAG:
                return flag || code;
            case NInputPhone.BUTTON_DISPLAY.BOTH:
                return flag ? `${flag} ${code}`.trim() : code;
            case NInputPhone.BUTTON_DISPLAY.CODE:
            default:
                return code;
        }
    }

    #extractPrefixAndSimple(rawValue) {
        if (rawValue === null || rawValue === undefined || NStr.isEmpty(rawValue)) {
            return { prefix: this.#codePhone, simple: '' };
        }
        const trimmed = NStr.trim(String(rawValue));
        if (NStr.contains(trimmed, ' ')) {
            const parts = NStr.split(trimmed, ' ');
            if (NStr.startsWith(parts[0], '+')) {
                return {
                    prefix: parts[0],
                    simple: parts.slice(1).join(' ')
                };
            }
        }
        if (NStr.startsWith(trimmed, '+')) {
            const sorted = [...NInputPhone.COUNTRIES].sort((a, b) => b.code.length - a.code.length);
            const matched = sorted.find((c) => NStr.startsWith(trimmed, c.code));
            if (matched) {
                return {
                    prefix: matched.code,
                    simple: NPhone.toNational(trimmed, matched.code)
                };
            }
        }
        return { prefix: this.#codePhone, simple: trimmed };
    }

    // =========================================================================
    // Méthodes publiques — Indicatif & Bouton
    // =========================================================================

    /**
     * Retourne le bouton d'indicatif téléphonique (`NButton`).
     *
     * @returns {NButton|null}
     *
     * @example <caption>Exemple 1 : Accéder au bouton d'indicatif</caption>
     * const btn = phone.getCodePhoneButtonTag();
     *
     * @example <caption>Exemple 2 : Lire le texte affiché sur le bouton</caption>
     * console.log(phone.getCodePhoneButtonTag()?.getText());
     */
    getCodePhoneButtonTag() {
        return this.#codePhoneButtonTag;
    }

    /**
     * Retourne l'indicatif téléphonique actif (ex. `'+226'`).
     *
     * @returns {string}
     *
     * @example <caption>Exemple 1 : Lire l'indicatif courant</caption>
     * console.log(phone.getCodePhone()); // '+226'
     *
     * @example <caption>Exemple 2 : Vérifier après sélection</caption>
     * phone.setCodePhone('+33');
     * console.log(phone.getCodePhone()); // '+33'
     */
    getCodePhone() {
        return this.#codePhone;
    }

    /**
     * Retourne le pays actuellement sélectionné (`{ name, code, flag }`) ou `null`.
     *
     * @returns {{ name: string, code: string, flag: string }|null}
     *
     * @example <caption>Exemple 1 : Lire le pays courant</caption>
     * console.log(phone.getSelectedCountry());
     *
     * @example <caption>Exemple 2 : Accéder au drapeau du pays</caption>
     * console.log(phone.getSelectedCountry()?.flag);
     */
    getSelectedCountry() {
        return this.#selectedCountry;
    }

    /**
     * Définit le mode d'affichage du bouton d'indicatif (`'code'`, `'flag'`, `'both'` ou fonction de formatage).
     *
     * @param {'code'|'flag'|'both'|Function} [display='code'] - Mode d'affichage cible.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Afficher uniquement le drapeau</caption>
     * phone.setButtonDisplay('flag');
     *
     * @example <caption>Exemple 2 : Afficher drapeau et indicatif</caption>
     * phone.setButtonDisplay('both');
     */
    setButtonDisplay(display = NInputPhone.BUTTON_DISPLAY.CODE) {
        this.#buttonDisplay = display;
        this.#codePhoneButtonTag?.setText(this.#formatButtonText(this.#selectedCountry, this.#codePhone));
        return this;
    }

    /**
     * Retourne le mode d'affichage actif du bouton d'indicatif.
     *
     * @returns {'code'|'flag'|'both'|Function}
     *
     * @example <caption>Exemple 1 : Lire le mode d'affichage</caption>
     * console.log(phone.getButtonDisplay());
     *
     * @example <caption>Exemple 2 : Vérifier après modification</caption>
     * phone.setButtonDisplay('flag');
     * console.log(phone.getButtonDisplay()); // 'flag'
     */
    getButtonDisplay() {
        return this.#buttonDisplay;
    }

    /**
     * Définit l'indicatif téléphonique, met à jour le bouton et reconstruit la valeur complète.
     *
     * @param {string} codePhone - Nouvel indicatif (ex. `'+33'`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Changer l'indicatif</caption>
     * phone.setCodePhone('+33');
     *
     * @example <caption>Exemple 2 : Changer l'indicatif avec numéro saisi</caption>
     * phone.setInputValue('612345678').setCodePhone('+33');
     * console.log(phone.getValue()); // '+33 612345678'
     */
    setCodePhone(codePhone) {
        this.#codePhone = codePhone || '';
        this.#selectedCountry = this.#findCountryByCode(this.#codePhone);
        this.#codePhoneButtonTag?.setText(this.#formatButtonText(this.#selectedCountry, this.#codePhone));
        const inputVal = this.getInputValue();
        const nextVal = inputVal.length > 0 ? `${this.#codePhone} ${inputVal}` : null;
        this.#isSyncing = true;
        super.setValue(nextVal);
        this.#isSyncing = false;
        return this;
    }

    /**
     * Ouvre la liste des indicatifs (ou déclenche `choosepays`) lors du clic sur le bouton d'indicatif.
     *
     * @param {Event} [event] - Événement clic d'origine.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Ouvrir la liste des indicatifs</caption>
     * phone.onCodePhoneButtonClick();
     *
     * @example <caption>Exemple 2 : Écouter l'événement choosepays</caption>
     * phone.enableChoosePays(true).on('choosepays', (ev) => console.log(ev.detail));
     */
    onCodePhoneButtonClick(event) {
        if (this.#choosePaysEnabled) {
            this.onChoosePays({ codePhone: this.#codePhone, country: this.#selectedCountry });
            return this;
        }
        if (this.#codePhoneDatalistTag) {
            const params = this.#codePhoneDatalistTag.getDefaultRequestParams?.();
            if ((!params || !params.Type) && !this.#codePhoneDatalistTag.getPanelTag()?.getItemAt(0)) {
                this.setCodePhoneDataList(NInputPhone.getDefaultDataList(this.#countries));
            }
            this.#codePhoneDatalistTag.show();
            this.#codePhoneDatalistTag.applyFloatPosition?.();
        }
        return this;
    }

    /**
     * Active ou désactive le mode de sélection de pays délégué (`choosepays`).
     *
     * @param {boolean} [enabled=true] - `true` pour activer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer choosePays</caption>
     * phone.enableChoosePays(true);
     *
     * @example <caption>Exemple 2 : Désactiver choosePays</caption>
     * phone.enableChoosePays(false);
     */
    enableChoosePays(enabled = true) {
        this.#choosePaysEnabled = Boolean(enabled);
        return this;
    }

    /**
     * Indique si le mode de sélection de pays délégué est activé.
     *
     * @returns {boolean}
     *
     * @example <caption>Exemple 1 : Vérifier l'état</caption>
     * console.log(phone.isChoosePaysEnabled());
     *
     * @example <caption>Exemple 2 : Après activation</caption>
     * phone.enableChoosePays(true);
     * console.log(phone.isChoosePaysEnabled()); // true
     */
    isChoosePaysEnabled() {
        return this.#choosePaysEnabled;
    }

    /**
     * Émet l'événement `choosepays` avec les données du pays courant ou sélectionné.
     *
     * @param {Object} [data] - Données pays associées.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Déclencher choosepays</caption>
     * phone.onChoosePays({ code: '+226', name: 'Burkina Faso', flag: '🇧🇫' });
     *
     * @example <caption>Exemple 2 : Écouter choosepays</caption>
     * phone.on('choosepays', (ev) => console.log(ev.detail.pays));
     */
    onChoosePays(data) {
        this.emit('choosepays', { input: this, pays: data });
        return this;
    }

    // =========================================================================
    // Méthodes statiques & publiques — NDataList des pays
    // =========================================================================

    /**
     * Construit une liste prête pour `NDataList` à partir de `NInputPhone.COUNTRIES` ou d'un sous-ensemble filtré.
     *
     * @param {Array<Object|string>} [countries=NInputPhone.COUNTRIES] - Liste de pays (`{ name, code, flag }`, indicatifs ou noms).
     * @returns {Array<{ ID: number, ITEM_VALUE: string, ITEM_TITLE: string, ITEM_TEXT: string, COUNTRY: Object }>}
     *
     * @example <caption>Exemple 1 : Obtenir les 254 pays formatés pour NDataList</caption>
     * const list = NInputPhone.getDefaultDataList();
     *
     * @example <caption>Exemple 2 : Obtenir un sous-ensemble de pays</caption>
     * const westAfrica = NInputPhone.getDefaultDataList(['+226', '+225', '+221']);
     */
    static getDefaultDataList(countries = NInputPhone.COUNTRIES) {
        const source = Array.isArray(countries) && countries.length > 0
            ? NInputPhone.#resolveCountriesSubset(countries)
            : NInputPhone.COUNTRIES;

        return source.map((country, idx) => ({
            ID: idx + 1,
            ITEM_VALUE: country.code,
            ITEM_TITLE: country.flag ? `${country.flag} ${country.name} (${country.code})` : `${country.name} (${country.code})`,
            ITEM_TEXT: country.code,
            COUNTRY: country
        }));
    }

    /**
     * Active ou désactive la `NDataList` dédiée au choix de l'indicatif téléphonique.
     *
     * @param {boolean} [enabled=true] - `true` pour activer, `false` pour supprimer.
     * @param {NDataList|null} [datalist=null] - Instance `NDataList` existante à associer.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Activer la liste par défaut</caption>
     * phone.enableCodePhoneDatalist(true);
     *
     * @example <caption>Exemple 2 : Associer une NDataList personnalisée</caption>
     * phone.enableCodePhoneDatalist(true, NDataList.create());
     */
    enableCodePhoneDatalist(enabled = true, datalist = null) {
        if (enabled) {
            if (!this.#codePhoneDatalistTag) {
                const dl = datalist instanceof NDataList ? datalist : NDataList.create();
                dl.addClass('n-inputphone__datalist');
                dl.setFloatPosition('center', 'bottomtop');
                dl.setFloatSize('adapted', 'resizable');
                dl.setFloatMargin(0, 2, 0, 15);
                if (this.getStyleContainerTag()) {
                    dl.setIndexedTag(this.getStyleContainerTag());
                }

                const onItemSelectEvt = (ev) => {
                    const item = ev?.detail?.item ?? ev?.item;
                    if (item) {
                        this.onCodePhoneItemSelect(item);
                    }
                };
                dl.on('itemselect', onItemSelectEvt);
                this.#datalistCleanupFns.push(() => dl.off('itemselect', onItemSelectEvt));
                this.#codePhoneDatalistTag = dl;
            }
        } else if (this.#codePhoneDatalistTag) {
            for (const fn of this.#datalistCleanupFns) {
                fn();
            }
            this.#datalistCleanupFns = [];
            this.#codePhoneDatalistTag.destroy();
            this.#codePhoneDatalistTag = null;
        }
        return this;
    }

    /**
     * Applique l'indicatif et le pays d'un item sélectionné dans la `NDataList`, met à jour le texte du bouton selon `buttonDisplay` et émet `codephoneitemselect`.
     *
     * @param {NItem} item - Option sélectionnée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Sélectionner un item par code</caption>
     * phone.onCodePhoneItemSelect(phone.getCodePhoneDataListTag().getPanelTag().getItemAt(0));
     *
     * @example <caption>Exemple 2 : Écouter codephoneitemselect</caption>
     * phone.on('codephoneitemselect', (ev) => console.log(ev.detail.country));
     */
    onCodePhoneItemSelect(item) {
        if (!item) return this;
        const itemData = typeof item.getData === 'function' ? item.getData() : null;
        const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
        const country = itemData?.COUNTRY ?? this.#findCountryByCode(itemVal);

        this.#codePhone = itemVal || '';
        this.#selectedCountry = country ?? null;
        this.#codePhoneButtonTag?.setText(this.#formatButtonText(this.#selectedCountry, this.#codePhone));

        const inputVal = this.getInputValue();
        const nextVal = inputVal.length > 0 ? `${this.#codePhone} ${inputVal}` : null;
        this.#isSyncing = true;
        super.setValue(nextVal);
        this.#isSyncing = false;

        this.emit('codephoneitemselect', {
            input: this,
            item,
            country: this.#selectedCountry,
            codePhone: this.#codePhone
        });
        this.requestFocus();
        return this;
    }

    /**
     * Retourne la `NDataList` associée au bouton d'indicatif ou `null`.
     *
     * @returns {NDataList|null}
     *
     * @example <caption>Exemple 1 : Accéder à la NDataList</caption>
     * const dl = phone.getCodePhoneDataListTag();
     *
     * @example <caption>Exemple 2 : Afficher la NDataList</caption>
     * phone.getCodePhoneDataListTag()?.show();
     */
    getCodePhoneDataListTag() {
        return this.#codePhoneDatalistTag;
    }

    /**
     * Définit les données de la `NDataList` des indicatifs téléphoniques.
     *
     * @param {Array} datalist - Tableau d'options pays/indicatifs.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Charger tous les pays</caption>
     * phone.setCodePhoneDataList(NInputPhone.getDefaultDataList());
     *
     * @example <caption>Exemple 2 : Charger une liste filtrée</caption>
     * phone.setCodePhoneDataList(NInputPhone.getDefaultDataList(['+226', '+33']));
     */
    setCodePhoneDataList(datalist) {
        this.enableCodePhoneDatalist(true);
        this.#codePhoneDatalistTag?.setDataList(datalist);
        return this;
    }

    /**
     * Charge la liste des indicatifs depuis une requête distante via `NDataList.requestDataList()`.
     *
     * @param {Object} params - Paramètres de requête.
     * @returns {Promise<any>}
     *
     * @example <caption>Exemple 1 : Charger via requête</caption>
     * await phone.requestCodePhoneDataList({ Type: 'GET_COUNTRIES' });
     *
     * @example <caption>Exemple 2 : Chaîner après chargement</caption>
     * phone.requestCodePhoneDataList({ Type: 'COUNTRIES' }).then(() => console.log('Chargé'));
     */
    async requestCodePhoneDataList(params) {
        this.enableCodePhoneDatalist(true);
        return await this.#codePhoneDatalistTag.requestDataList(params);
    }

    /**
     * Retourne les données courantes de la `NDataList` des indicatifs ou `null`.
     *
     * @returns {Array|null}
     *
     * @example <caption>Exemple 1 : Lire les données chargées</caption>
     * console.log(phone.getCodePhoneDataList());
     *
     * @example <caption>Exemple 2 : Compter les pays disponibles</caption>
     * console.log(phone.getCodePhoneDataList()?.length ?? 0);
     */
    getCodePhoneDataList() {
        return this.#codePhoneDatalistTag ? this.#codePhoneDatalistTag.getDataList() : null;
    }

    // =========================================================================
    // Méthodes publiques — Synchronisation valeur & Cycle de vie
    // =========================================================================

    /**
     * Met à jour la valeur complète (`indicatif + numéro`) lors de la saisie utilisateur.
     *
     * @param {*} value - Numéro saisi dans le champ texte.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Saisir un numéro national</caption>
     * phone.onInputValueChange('70123456');
     * console.log(phone.getValue()); // '+226 70123456'
     *
     * @example <caption>Exemple 2 : Vider la saisie</caption>
     * phone.onInputValueChange('');
     * console.log(phone.getValue()); // null
     */
    onInputValueChange(value) {
        if (this.#isSyncing) return this;
        const raw = value === null || value === undefined ? '' : String(value);
        const { simple: currentSimple } = this.#extractPrefixAndSimple(this.getValue());
        if (!raw && !currentSimple) return this;
        if (raw !== currentSimple) {
            const nextVal = raw.length > 0 ? `${this.#codePhone} ${raw}` : null;
            this.#isSyncing = true;
            super.setValue(nextVal);
            this.#isSyncing = false;
        }
        return this;
    }

    /**
     * Synchronise le champ de saisie avec la partie nationale lors d'un changement de valeur métier.
     *
     * @param {*} value - Valeur complète (`+226 70123456` ou `null`).
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Synchroniser depuis une valeur complète</caption>
     * phone.onValueChange('+33 612345678');
     *
     * @example <caption>Exemple 2 : Effacer la valeur</caption>
     * phone.onValueChange(null);
     */
    onValueChange(value) {
        if (this.#isSyncing) {
            this.emit('valuechange', { input: this, value });
            return this;
        }
        const { simple } = this.#extractPrefixAndSimple(value);
        if (simple !== this.getInputValue()) {
            this.#isSyncing = true;
            this.setInputValue(simple);
            this.#isSyncing = false;
        }
        this.emit('valuechange', { input: this, value });
        return this;
    }

    /**
     * Applique l'indicatif et le numéro lors de la sélection d'une suggestion dans la `NDataList` principale.
     *
     * @param {NItem} item - Option sélectionnée.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Écouter itemselect</caption>
     * phone.on('itemselect', (ev) => console.log(ev.detail.item));
     *
     * @example <caption>Exemple 2 : Sélectionner un contact suggéré</caption>
     * phone.onItemSelect(phone.getInputDataListTag().getPanelTag().getItemAt(0));
     */
    onItemSelect(item) {
        if (item) {
            const itemVal = typeof item.getItemValue === 'function' ? item.getItemValue() : item.getItemId?.();
            const itemTitle = typeof item.getItemTitle === 'function' ? item.getItemTitle() : String(itemVal ?? '');
            const parsedVal = this.#extractPrefixAndSimple(itemVal);
            const parsedTitle = this.#extractPrefixAndSimple(itemTitle);
            this.#codePhone = parsedVal.prefix || this.#codePhone;
            this.#selectedCountry = this.#findCountryByCode(this.#codePhone);
            this.#codePhoneButtonTag?.setText(this.#formatButtonText(this.#selectedCountry, parsedTitle.prefix || this.#codePhone));
            this.#isSyncing = true;
            this.setInputValue(parsedTitle.simple);
            super.setValue(itemVal);
            this.#isSyncing = false;
        }
        return super.onItemSelect(item);
    }

    /**
     * Définit la valeur complète du téléphone et met à jour l'indicatif, le bouton et la saisie nationale.
     *
     * @param {string|null} value - Numéro complet (ex. `'+226 70123456'`) ou `null`.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Définir un numéro international</caption>
     * phone.setValue('+33 612345678');
     * console.log(phone.getCodePhone()); // '+33'
     *
     * @example <caption>Exemple 2 : Effacer le numéro</caption>
     * phone.setValue(null);
     */
    setValue(value) {
        this.#isSyncing = true;
        if (value) {
            const { prefix, simple } = this.#extractPrefixAndSimple(value);
            this.#codePhone = prefix;
            this.#selectedCountry = this.#findCountryByCode(prefix);
            this.#codePhoneButtonTag?.setText(this.#formatButtonText(this.#selectedCountry, prefix));
            this.setInputValue(simple);
            super.setValue(simple ? `${prefix} ${simple}` : null);
        } else {
            this.setInputValue('');
            super.setValue(null);
        }
        this.#isSyncing = false;
        return this;
    }

    /**
     * Réinitialise l'indicatif par défaut, le bouton, la saisie et l'état visuel du champ.
     *
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Réinitialiser le champ téléphone</caption>
     * phone.reset();
     *
     * @example <caption>Exemple 2 : Réinitialiser puis redonner le focus</caption>
     * phone.reset().requestFocus();
     */
    reset() {
        this.#codePhone = this.#defaultCodePhone;
        this.#selectedCountry = this.#findCountryByCode(this.#codePhone);
        this.#codePhoneButtonTag?.setText(this.#formatButtonText(this.#selectedCountry, this.#codePhone));
        return super.reset();
    }

    /**
     * Désactive ou réactive le champ ainsi que le bouton d'indicatif.
     *
     * @param {boolean} [disabled=true] - `true` pour désactiver.
     * @returns {this} L'instance courante pour chaînage.
     *
     * @example <caption>Exemple 1 : Désactiver le champ</caption>
     * phone.setDisabled(true);
     *
     * @example <caption>Exemple 2 : Réactiver le champ</caption>
     * phone.setDisabled(false);
     */
    setDisabled(disabled = true) {
        super.setDisabled(disabled);
        this.#codePhoneButtonTag?.setDisabled(this.isDisabled());
        return this;
    }

    /**
     * Nettoie les écouteurs internes et détruit la `NDataList` d'indicatifs puis le composant.
     *
     * @returns {void}
     *
     * @example <caption>Exemple 1 : Détruire le champ téléphone</caption>
     * phone.destroy();
     *
     * @example <caption>Exemple 2 : Vérifier la destruction</caption>
     * phone.destroy();
     */
    destroy() {
        if (this.#codePhoneButtonTag && this.#onCodeButtonClickHandler) {
            this.#codePhoneButtonTag.off('click', this.#onCodeButtonClickHandler);
        }
        this.#onCodeButtonClickHandler = null;
        this.#codePhoneButtonTag = null;
        this.enableCodePhoneDatalist(false);
        super.destroy();
    }

    /**
     * Crée et initialise une nouvelle instance `NInputPhone`.
     *
     * @param {Object|string} [options={}] - Options de configuration ou nom de balise HTML.
     * @returns {NInputPhone} Instance initialisée.
     *
     * @example <caption>Exemple 1 : Création simple</caption>
     * const phone = NInputPhone.create({ label: 'Téléphone', codePhone: '+33' });
     *
     * @example <caption>Exemple 2 : Création avec liste d'indicatifs</caption>
     * const phone = NInputPhone.create({ codePhoneDataList: true });
     */
    static create(options = {}) {
        return super.create(options);
    }
}

export default NInputPhone;
