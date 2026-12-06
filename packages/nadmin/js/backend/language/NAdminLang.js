/**
 * Dictionnaire de traduction par défaut de NAdmin (utilisé sous `config.language.defaults` dans `NWindow`).
 *
 * @type {Object}
 *
 * @example
 * import { NAdminLang } from '@nlib/nadmin';
 * console.log(NAdminLang['login.submit']);
 *
 * @example
 * new NAdminWindow({
 *     config: { language: { defaults: { ...NAdminLang, 'login.heading': 'Backoffice' } } }
 * });
 */
export const NAdminLang = {
    'common.back': 'Retour',
    'common.refresh': 'Actualiser',
    'common.save': 'Enregistrer',
    'common.delete': 'Supprimer',
    'common.error': 'Erreur',

    'welcome.window_title': 'NAdmin — Bienvenue',
    'welcome.heading': 'Bienvenue dans NAdmin',
    'welcome.subtitle': "Interface d'administration de votre plateforme.",
    'welcome.continue': 'Continuer',

    'login.window_title': 'NAdmin — Connexion',
    'login.heading': 'NAdmin',
    'login.username_label': 'Utilisateur',
    'login.username_placeholder': 'admin',
    'login.password_label': 'Mot de passe',
    'login.submit': 'Se connecter',
    'login.progress': 'Connexion en cours...',
    'login.credentials_ok': "Identifiants validés, saisissez le code d'accès",
    'login.success': 'Connexion réussie',
    'login.invalid_credentials': 'Identifiants invalides',

    'access_code.window_title': "NAdmin — Code d'accès",
    'access_code.heading': "Code d'accès",
    'access_code.description': "Veuillez saisir votre code d'accès pour accéder à la plateforme.",
    'access_code.label': "Code d'accès",
    'access_code.submit': 'Valider',
    'access_code.progress': "Vérification du code d'accès...",
    'access_code.success': 'Accès autorisé',
    'access_code.invalid': "Code d'accès invalide",

    'dashboard.window_title': 'NAdmin — Tables',
    'dashboard.heading': 'Tables de la base de données',
    'dashboard.logout': 'Déconnexion',
    'dashboard.status': 'Pilote: {driver} | Base: {name} | PHP {phpVersion}',
    'dashboard.table_subtitle': '{name} • {rowCount} ligne(s) • {columnCount} colonne(s)',
    'dashboard.load_error': 'Impossible de charger les tables',

    'table.window_title': 'NAdmin — Table',
    'table.window_title_named': 'NAdmin — {table}',
    'table.search_placeholder': 'Rechercher...',
    'table.filter': 'Filtrer',
    'table.new': 'Nouveau',
    'table.load_error': 'Erreur de chargement',
    'table.edit_title': 'Modifier #{pk}',
    'table.create_title': 'Nouvel enregistrement ({table})',
    'table.deleted': 'Supprimé',
    'table.saved': 'Enregistré'
};

export default NAdminLang;
