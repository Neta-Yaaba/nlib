<?php

spl_autoload_register(static function (string $class): void {
    $prefix = 'NLib\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }
    $relative = substr($class, strlen($prefix));
    $file = __DIR__ . '/../../src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});

use NLib\Language\NLang;

function assertTrue(bool $condition, string $label): void
{
    if (!$condition) {
        fwrite(STDERR, "[FAIL] {$label}\n");
        exit(1);
    }
}

function assertSameValue(mixed $expected, mixed $actual, string $label): void
{
    if ($expected !== $actual) {
        fwrite(
            STDERR,
            "[FAIL] {$label} - Expected: " . var_export($expected, true) . ' | Actual: ' . var_export($actual, true) . "\n"
        );
        exit(1);
    }
}

// 1. init(), defaults, languages, getLanguage()
NLang::destroy();
NLang::init([
    'language' => 'fr',
    'availableLanguages' => ['fr', 'en', 'es'],
    'defaults' => [
        'welcome' => 'Welcome {name}',
        'save' => 'Save',
        'nested' => ['cancel' => 'Cancel'],
    ],
    'languages' => [
        'fr' => [
            'welcome' => 'Bonjour {name}',
            'save' => 'Enregistrer',
            'auth' => ['login' => 'Connexion'],
            'messages' => [
                'zero' => 'Aucun message',
                'one' => '{count} message',
                'other' => '{count} messages',
            ],
        ],
        'en' => [
            'welcome' => 'Hello {name}',
        ],
    ],
]);

assertSameValue('fr', NLang::getLanguage(), 'getLanguage fr');
assertTrue(NLang::hasAvailableLanguages(), 'hasAvailableLanguages true');
assertSameValue(['fr', 'en', 'es'], NLang::getAvailableLanguages(), 'getAvailableLanguages');
assertTrue(NLang::isLanguageAvailable('en'), 'isLanguageAvailable en');
assertTrue(!NLang::isLanguageAvailable('de'), 'isLanguageAvailable de false');
assertSameValue('fr', NLang::resolveAvailableLanguage('fr_FR'), 'resolveAvailableLanguage fr_FR -> fr');
assertSameValue('en', NLang::resolveAvailableLanguage('en-US', ['fr' => [], 'en' => []]), 'resolveAvailableLanguage candidates');

// 2. get(), interpolation, notation pointee, chemin tableau, pluriels, repli defaults
assertSameValue('Bonjour Madi', NLang::get('welcome', ['name' => 'Madi']), 'interpolation welcome');
assertSameValue('Connexion', NLang::get('auth.login'), 'notation pointee');
assertSameValue('Connexion', NLang::get(['auth', 'login']), 'chemin tableau');
assertSameValue('Aucun message', NLang::get('messages', ['count' => 0]), 'pluriel zero');
assertSameValue('1 message', NLang::get('messages', ['count' => 1]), 'pluriel one');
assertSameValue('5 messages', NLang::get('messages', ['count' => 5]), 'pluriel other');

assertTrue(NLang::setLanguage('en'), 'setLanguage en');
assertSameValue('en', NLang::getLanguage(), 'getLanguage en');
assertSameValue('Hello Madi', NLang::get('welcome', ['name' => 'Madi']), 'get en');
assertSameValue('Save', NLang::get('save'), 'repli sur defaults');
assertSameValue('Cancel', NLang::get('nested.cancel'), 'repli nested sur defaults');
assertSameValue('Enregistrer', NLang::get('save', [], ['language' => 'fr']), 'option language explicite');

// 3. Cles manquantes et expression par defaut
assertSameValue('Salut Bob', NLang::get('missing_key', ['name' => 'Bob'], 'Salut {name}'), 'defaultExpr');
assertSameValue('unknown.key', NLang::get('unknown.key'), 'missingBehavior key');
assertSameValue('', NLang::get('unknown.key', [], ['missingBehavior' => 'empty']), 'missingBehavior empty');

// 4. addLanguage(), removeLanguage(), hasLanguage(), getLanguages(), getDefaults()
assertTrue(NLang::hasLanguage('fr') && NLang::hasLanguage('en'), 'hasLanguage');
assertSameValue(['fr', 'en'], NLang::getLanguages(), 'getLanguages');
assertTrue(array_key_exists('save', NLang::getDefaults()), 'getDefaults');

assertTrue(!NLang::removeLanguage('en'), 'removeLanguage refuse langue active');
assertTrue(NLang::addLanguage('es', ['save' => 'Guardar']), 'addLanguage es');
assertTrue(NLang::removeLanguage('es'), 'removeLanguage es');
assertTrue(!NLang::removeLanguage('de'), 'removeLanguage inexistant');

NLang::setAvailableLanguages(null);
assertTrue(!NLang::hasAvailableLanguages(), 'setAvailableLanguages(null)');

NLang::destroy();
assertSameValue([], NLang::getLanguages(), 'destroy vide les langues');
assertSameValue('fr', NLang::getLanguage(), 'destroy reinitialise fr');

echo "[OK] NLangTest\n";
