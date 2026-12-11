<?php

namespace NLib\Admin\Core;

use NLib\Config\NConfig;
use NLib\Core\NServer;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Point d'entrée serveur NAdmin étendant `NServer` pour construire et servir la page HTML NAdmin.
 *
 * @example
 * class MonAdmin extends NAdminServer {}
 * $admin = new MonAdmin(['config' => ['title' => 'Mon Admin']]);
 * $admin->run();
 *
 * @example
 * class CustomAdmin extends NAdminServer {
 *     protected function getAdminPageOptions(): array {
 *         return array_merge(parent::getAdminPageOptions(), ['title' => 'Backoffice']);
 *     }
 * }
 */
class NAdminServer extends NServer
{
    /**
     * Sert la page HTML NAdmin sur toute requête entrante.
     *
     * @param array<string, mixed> $request Requête entrante.
     * @return array<string, mixed>|null Réponse HTML NAdmin.
     *
     * @example
     * // Appelée automatiquement par NServer::dispatch().
     *
     * @example
     * // Surcharger dans une sous-classe pour traiter des requêtes avant le rendu de la page.
     */
    protected function onRequest(array $request): ?array
    {
        return $this->renderAdminPage();
    }

    /**
     * Retourne les options transmises à `NServer::page()` pour construire la page NAdmin.
     *
     * @return array<string, mixed> Options de la page HTML.
     *
     * @example
     * $opts = $this->getAdminPageOptions();
     *
     * @example
     * // Surcharger dans une sous-classe pour ajouter des styles ou scripts personnalisés.
     */
    protected function getAdminPageOptions(): array
    {
        $title = NStr::trim(NConfig::getString('title', 'NAdmin'));
        $jsEntry = NStr::trim(NConfig::getString('jsEntry', '/packages/nadmin/js/index.js'));
        $windowOptions = NConfig::getArray('window', []);
        $inlineScript = NConfig::getString('inlineScript', '');

        if (NStr::trim($inlineScript) === '') {
            $inlineScript = 'import { NAdminWindow } from ' . NJson::stringify($jsEntry !== '' ? $jsEntry : '/packages/nadmin/js/index.js') . ";\n"
                . 'new NAdminWindow(' . NJson::stringify($windowOptions) . ');';
        }

        return [
            'title' => $title !== '' ? $title : 'NAdmin',
            'lang' => NConfig::getString('lang', 'fr'),
            'styles' => NConfig::getArray('styles', []),
            'scripts' => NConfig::getArray('scripts', []),
            'body' => NConfig::getString('body', ''),
            'bodyClass' => NConfig::getString('bodyClass', 'nadmin-app'),
            'inlineScript' => $inlineScript,
            'inlineScriptType' => 'module',
        ];
    }

    /**
     * Construit la réponse HTTP HTML de la page NAdmin via `NServer::page()`.
     *
     * @param array<string, mixed> $overrides Surcharges ponctuelles des options de page.
     * @return array{status: int, headers: array<string, string>, body: string} Réponse HTTP HTML.
     *
     * @example
     * return $admin->renderAdminPage(['title' => 'Connexion Admin']);
     *
     * @example
     * $res = $admin->renderAdminPage();
     */
    public function renderAdminPage(array $overrides = []): array
    {
        $options = array_merge($this->getAdminPageOptions(), $overrides);
        return $this->page($options);
    }
}
