<?php

require_once __DIR__ . '/../../server/php/bootstrap.php';

spl_autoload_register(static function (string $class): void {
    $prefix = 'NLib\\Admin\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relative = substr($class, strlen($prefix));
    $file = __DIR__ . '/src/' . str_replace('\\', '/', $relative) . '.php';
    if (is_file($file)) {
        require_once $file;
    }
});
