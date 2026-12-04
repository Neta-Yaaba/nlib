<?php

/**
 * Autoloader PSR-4 autonome pour le namespace `NLib\`.
 *
 * Permet d'utiliser toutes les classes de `packages/server/php/src/` sans Composer.
 */
spl_autoload_register(static function (string $class): void {
    $prefix = 'NLib\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relative = substr($class, strlen($prefix));
    $file = __DIR__ . '/src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});
