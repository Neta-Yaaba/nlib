<?php

namespace NLib\Requests;

use NLib\Database\NDatabase;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire d'exécution de requêtes par action.
 *
 * @example
 * $actionReq = NActionRequest::create(['action' => 'ping']);
 * $res = $actionReq->execute();
 *
 * @example
 * $authReq = NActionRequest::create();
 * $res = $authReq->execute(['action' => 'logout']);
 *
 * @example
 * $req = NActionRequest::create(['action' => 'sync']);
 * $name = $req->getAction(); // 'sync'
 */
class NActionRequest
{
    /**
     * Nom d'action par défaut.
     *
     * @var string
     */
    private string $action = '';

    /**
     * Gestionnaire `NRequest` parent associé.
     *
     * @var NRequest|null
     */
    private ?NRequest $request = null;

    /**
     * Crée une nouvelle instance de `NActionRequest`.
     *
     * @param array<string, mixed> $options Options de configuration du gestionnaire.
     *
     * @example
     * $ar = NActionRequest::create(['action' => 'status']);
     *
     * @example
     * $ar = NActionRequest::create();
     */
    public function __construct(array $options = [])
    {
        $this->init($options);
    }

    /**
     * Initialise la configuration de l'action.
     *
     * @param array<string, mixed> $options Options (`action`).
     * @return void
     *
     * @example
     * // Surchargeable dans une sous-classe pour initialiser des dépendances.
     *
     * @example
     * $ar = NActionRequest::create(['action' => 'sync']);
     */
    protected function init(array $options = []): void
    {
        $this->action = NStr::trim(NJson::getString($options, 'action', ''));
        if (isset($options['request']) && $options['request'] instanceof NRequest) {
            $this->request = $options['request'];
        }
    }

    /**
     * Retourne le nom d'action par défaut.
     *
     * @return string Nom de l'action.
     *
     * @example
     * $action = $ar->getAction();
     *
     * @example
     * $ar = NActionRequest::create(['action' => 'sync']);
     * $action = $ar->getAction(); // 'sync'
     */
    public function getAction(): string
    {
        return $this->action;
    }

    /**
     * Définit le nom d'action par défaut.
     *
     * @param string $value Nom de l'action.
     * @return self Instance courante.
     *
     * @example
     * $ar->setAction('refresh');
     *
     * @example
     * $ar->setAction('status');
     */
    public function setAction(string $value): self
    {
        $this->action = NStr::trim($value);
        return $this;
    }

    /**
     * Retourne l'instance `NRequest` associée.
     *
     * @return NRequest|null Instance `NRequest` ou `null`.
     *
     * @example
     * $req = $ar->request(); // null
     *
     * @example
     * // Redéfinir dans une sous-classe pour retourner le gestionnaire parent.
     */
    public function request(): ?NRequest
    {
        return $this->request;
    }

    /**
     * Retourne la base de données du gestionnaire de requêtes associé.
     *
     * @return NDatabase|null Base de données associée ou `null`.
     *
     * @example
     * $manager = NActionRequest::create();
     * $db = $manager->sqlDb(); // null
     *
     * @example
     * $db = $customActionReq->sqlDb();
     */
    public function sqlDb(): ?NDatabase
    {
        $req = $this->request();
        if ($req !== null) {
            return $req->sqlDb();
        }
        return null;
    }

    /**
     * Fournit le point d'extension d'exécution d'une action.
     *
     * @param array<string, mixed> $req Paramètres de la requête d'action (`type`, `action`, ...).
     * @return mixed Résultat retourné par la requête ou `null`.
     *
     * @example
     * $res = NActionRequest::create(['action' => 'ping'])->execute(); // null
     *
     * @example
     * // Surcharger execute() dans une sous-classe pour traiter l'action.
     */
    public function execute(array $req = []): mixed
    {
        return null;
    }

    /**
     * Libère les ressources de l'instance.
     *
     * @return void
     *
     * @example
     * $ar->destroy();
     *
     * @example
     * $ar->destroy();
     * $action = $ar->getAction(); // ''
     */
    public function destroy(): void
    {
        $this->action = '';
        $this->request = null;
    }

    /**
     * Crée et initialise une nouvelle instance de `NActionRequest`.
     *
     * @param array<string, mixed> $options Options de configuration du gestionnaire.
     * @return static Nouvelle instance créée et initialisée.
     *
     * @example
     * $ar = NActionRequest::create(['action' => 'ping']);
     *
     * @example
     * $ar = NActionRequest::create();
     */
    public static function create(array $options = []): static
    {
        return new static($options);
    }
}
