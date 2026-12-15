import { describe, it, assert } from '../index.js';
import { NLang } from '../../index.js';

describe('NLang (language/NLang.js)', () => {
    it('gère les dictionnaires et le repli transparent sur defaults', async () => {
        NLang.destroy();
        await NLang.init({
            language: 'fr-FR',
            defaults: {
                save: 'Save',
                only_default: 'Default Value',
                empty_val: 'Fallback'
            },
            languages: {
                'fr-FR': {
                    save: 'Enregistrer',
                    empty_val: '',
                    user: { create: 'Créer un utilisateur' }
                }
            }
        });

        assert.equal(NLang.getLanguage(), 'fr-FR');
        assert.deepEqual(NLang.getLanguages(), ['fr-FR']);
        assert.equal(NLang.hasLanguage('fr-FR'), true);
        assert.equal(NLang.hasLanguage('0'), false);
        assert.equal(NLang.get('save'), 'Enregistrer');
        assert.equal(NLang.get('user.create'), 'user.create');
        assert.equal(NLang.get(['user', 'create']), 'Créer un utilisateur');
        // Une chaîne vide existante ne déclenche pas le repli
        assert.equal(NLang.get('empty_val'), '');
        // Clé absente de fr-FR -> repli sur defaults
        assert.equal(NLang.get('only_default'), 'Default Value');
        // Clé inconnue partout -> retourne la clé
        assert.equal(NLang.get('inconnue.cle'), 'inconnue.cle');
        // Expression par défaut ponctuelle
        assert.equal(NLang.get('inconnue', { name: 'Ali' }, 'Salut {name}'), 'Salut Ali');
    });

    it('interpole les paramètres dynamiques sans récursion ni évaluation', async () => {
        NLang.destroy();
        await NLang.init({
            language: 'fr',
            languages: {
                fr: {
                    welcome: 'Bonjour {name}',
                    info: '{name} possède {count} messages (actif: {active})'
                }
            }
        });

        assert.equal(NLang.get('welcome', { name: '{count}', count: 9 }), 'Bonjour {count}');
        assert.equal(NLang.get('info', { name: 'Madi', count: 5, active: true }), 'Madi possède 5 messages (actif: true)');
        assert.equal(NLang.get('welcome', {}), 'Bonjour {name}');
    });

    it('gère la pluralisation directement dans get() et le repli sur defaults', async () => {
        NLang.destroy();
        await NLang.init({
            language: 'fr',
            defaults: {
                alerts: {
                    one: '{count} alert',
                    other: '{count} alerts'
                }
            },
            languages: {
                fr: {
                    messages: {
                        zero: 'Aucun message',
                        one: '{count} message',
                        other: '{count} messages'
                    }
                }
            }
        });

        assert.equal(NLang.get('messages', { count: 0 }), 'Aucun message');
        assert.equal(NLang.get('messages', { count: 1 }), '1 message');
        assert.equal(NLang.get('messages', { count: 5 }), '5 messages');
        assert.equal(NLang.get('alerts', { count: 0 }), '0 alert');
        assert.equal(NLang.get('alerts', { count: 2 }), '2 alerts');
    });

    it('ignore les tableaux lorsque des objets de configuration sont attendus', async () => {
        NLang.destroy();
        await NLang.init([]);
        NLang.setDefaults([]);
        NLang.addLanguage('fr', []);

        assert.deepEqual(NLang.getDefaults(), {});
        assert.equal(NLang.hasLanguage('fr'), false);
        NLang.destroy();
    });

    it('gère setDefaults, getDefaults, addLanguage, setLanguage et removeLanguage', async () => {
        NLang.destroy();
        NLang.setDefaults({ app: { title: 'MonApp' } });
        assert.deepEqual(NLang.getDefaults(), { app: { title: 'MonApp' } });

        NLang.addLanguage('fr', { app: { title: 'MonApp FR' } });
        NLang.addLanguage('en', { app: { title: 'MyApp' } });
        NLang.setLanguage('en');
        assert.equal(NLang.get(['app', 'title']), 'MyApp');

        // La langue active 'en' et le code interne '0' ne peuvent pas être utilisés/supprimés comme langue utilisateur
        NLang.setLanguage('0');
        assert.equal(NLang.getLanguage(), 'en');
        assert.equal(NLang.removeLanguage('0'), false);
        assert.equal(NLang.removeLanguage('en'), false);

        NLang.setLanguage('fr');
        assert.equal(NLang.removeLanguage('en'), true);
        assert.equal(NLang.hasLanguage('en'), false);

        NLang.destroy();
        assert.deepEqual(NLang.getLanguages(), []);
    });

    it('gère availableLanguages, isLanguageAvailable et resolveAvailableLanguage', async () => {
        NLang.destroy();
        await NLang.init({
            language: 'fr',
            availableLanguages: ['fr', 'en'],
            languages: {
                fr: { save: 'Enregistrer' },
                en: { save: 'Save' },
                de: { save: 'Speichern' }
            }
        });

        assert.equal(NLang.hasAvailableLanguages(), true);
        assert.deepEqual(NLang.getAvailableLanguages(), ['fr', 'en']);
        assert.equal(NLang.isLanguageAvailable('fr'), true);
        assert.equal(NLang.isLanguageAvailable('de'), false);
        assert.equal(NLang.hasLanguage('de'), false);
        assert.equal(NLang.resolveAvailableLanguage('fr-FR'), 'fr');
        assert.equal(NLang.resolveAvailableLanguage('en_US'), 'en');
        assert.equal(NLang.resolveAvailableLanguage('de-DE'), null);

        NLang.setLanguage('de');
        assert.equal(NLang.getLanguage(), 'fr');

        NLang.setLanguage('en');
        NLang.setAvailableLanguages(['fr']);
        assert.equal(NLang.getLanguage(), 'fr');
        assert.equal(NLang.get('save'), 'Enregistrer');

        NLang.setLanguage('en');
        assert.equal(NLang.getLanguage(), 'fr');
        NLang.setAvailableLanguages(null);
        NLang.setLanguage('en');
        NLang.setAvailableLanguages([]);
        assert.equal(NLang.getLanguage(), 'fr');

        NLang.setAvailableLanguages(null);
        assert.equal(NLang.hasAvailableLanguages(), false);
        assert.deepEqual(NLang.getAvailableLanguages(), ['fr', 'en']);
        assert.equal(NLang.resolveAvailableLanguage('en-GB', { fr: {}, en: {} }), 'en');

        NLang.destroy();
    });

    it('accepte les tags BCP 47 avec sous-tags de langue longs et extensions', () => {
        NLang.destroy();
        NLang.addLanguage('abcde', { label: 'Long language tag' });
        NLang.addLanguage('en-u-ca-gregory', { label: 'Unicode extension' });

        NLang.setLanguage('abcde');
        assert.equal(NLang.getLanguage(), 'abcde');
        assert.equal(NLang.get('label'), 'Long language tag');

        NLang.setLanguage('en-u-ca-gregory');
        assert.equal(NLang.getLanguage(), 'en-u-ca-gregory');
        assert.equal(NLang.get('label'), 'Unicode extension');
        NLang.destroy();
    });
});
