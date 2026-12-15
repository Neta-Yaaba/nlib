<?php

namespace NLib\Requests;

use NLib\Config\NConfig;
use NLib\Database\NDatabase;
use NLib\Filesystem\NFile;
use NLib\Log\NJournal;
use NLib\Log\NLog;
use NLib\Utils\NJson;
use NLib\Utils\NStr;

/**
 * Gestionnaire de routage et d'instanciation paresseuse d'actions `NActionRequest`.
 *
 * @example
 * $manager = NRequest::create(['db' => $db]);
 * $manager->registerAction('users', NTableRequest::class, ['table' => 'users', 'primaryKey' => 'id']);
 * $res = $manager->execute(['type' => ['table' => 'users', 'type' => 'getRow'], 'id' => 1]);
 *
 * @example
 * $manager = NRequest::create(['db' => $db])
 *     ->registerAction('users', NTableRequest::class, ['table' => 'users'])
 *     ->registerAction('auth', NActionRequest::class, ['action' => 'auth']);
 *
 * @example
 * $manager = NRequest::create();
 * $manager->registerAction('logs', NActionRequest::class);
 * if ($manager->hasAction('logs')) { $manager->unregisterAction('logs'); }
 */
class NRequest
{
    /**
     * Registre paresseux des classes d'actions, de leurs options et de leur instance.
     *
     * @var array<string, array{action: string, actionClass: string, options: array<string, mixed>, instance: NActionRequest|null}>|null
     */
    private ?array $actionRegistry = null;

    /**
     * Instance `NDatabase` associée au gestionnaire.
     *
     * @var NDatabase|null
     */
    private ?NDatabase $db = null;

    /**
     * Crée une nouvelle instance de `NRequest`.
     *
     * @param array<string, mixed> $options Options (`db`).
     *
     * @example
     * $manager = new NRequest(['db' => $db]);
     *
     * @example
     * $manager = NRequest::create();
     */
    public function __construct(array $options = [])
    {
        if (isset($options['db']) && $options['db'] instanceof NDatabase) {
            $this->db = $options['db'];
        }
        $this->init($options);
    }

    /**
     * Initialise le gestionnaire de requêtes (surchargeable dans une sous-classe).
     *
     * @param array<string, mixed> $options Options de configuration.
     * @return void
     *
     * @example
     * // Surcharger init() dans une sous-classe pour enregistrer les actions par défaut.
     *
     * @example
     * // Appelé automatiquement par __construct() et create().
     */
    protected function init(array $options = []): void
    {
    }

    /**
     * Retourne la base de données associée au gestionnaire de requêtes.
     *
     * @return NDatabase|null Base de données disponible ou `null`.
     *
     * @example
     * $db = $manager->sqlDb();
     *
     * @example
     * $driver = $manager->sqlDb()?->getDriver();
     */
    public function sqlDb(): ?NDatabase
    {
        return $this->db;
    }

    /**
     * Définit l'instance `NDatabase` partagée par ce gestionnaire.
     *
     * @param NDatabase|null $db Instance `NDatabase`.
     * @return self Instance courante.
     *
     * @example
     * $manager->setDb($db);
     *
     * @example
     * $manager->setDb(null);
     */
    public function setDb(?NDatabase $db): self
    {
        $this->db = $db;
        return $this;
    }

    /**
     * Retourne la liste des noms d'actions enregistrées.
     *
     * @return array<int, string> Noms des actions.
     *
     * @example
     * $names = $manager->actionNames();
     *
     * @example
     * $total = count($manager->actionNames());
     */
    public function actionNames(): array
    {
        return $this->actionRegistry !== null ? array_keys($this->actionRegistry) : [];
    }

    /**
     * Retourne le nombre total d'actions enregistrées.
     *
     * @return int Nombre d'actions enregistrées.
     *
     * @example
     * $count = $manager->count();
     *
     * @example
     * if ($manager->count() > 0) { /* ... *\/ }
     */
    public function count(): int
    {
        return $this->actionRegistry !== null ? count($this->actionRegistry) : 0;
    }

    /**
     * Enregistre une classe d'action et ses options pour un nom d'action.
     *
     * @param string $action Nom de l'action associée.
     * @param string $actionClass Nom complet de la classe héritant de `NActionRequest`.
     * @param array<string, mixed> $options Options transmises lors du premier appel.
     * @return self Instance courante pour chaînage.
     *
     * @example
     * $manager->registerAction('clients', NTableRequest::class, ['table' => 'clients', 'primaryKey' => 'id']);
     *
     * @example
     * $manager->registerAction('users', NTableRequest::class, ['table' => 'users'])
     *         ->registerAction('auth', NActionRequest::class, ['action' => 'auth']);
     */
    public function registerAction(string $action, string $actionClass, array $options = []): self
    {
        $cleanAction = NStr::trim($action);
        if ($cleanAction === '') {
            return $this;
        }
        if ($this->actionRegistry === null) {
            $this->actionRegistry = [];
        }
        $this->actionRegistry[$cleanAction] = [
            'action' => $cleanAction,
            'actionClass' => $actionClass,
            'options' => $options,
            'instance' => null,
        ];
        return $this;
    }

    /**
     * Retire une action enregistrée du registre.
     *
     * @param string $action Nom de l'action à retirer.
     * @return bool `true` si l'opération a été effectuée.
     *
     * @example
     * $manager->unregisterAction('temp_logs');
     *
     * @example
     * $removed = $manager->unregisterAction('legacy_users');
     */
    public function unregisterAction(string $action): bool
    {
        if ($this->actionRegistry === null || !array_key_exists($action, $this->actionRegistry)) {
            return false;
        }
        $entry = $this->actionRegistry[$action];
        if ($entry['instance'] !== null) {
            $entry['instance']->destroy();
        }
        unset($this->actionRegistry[$action]);
        return true;
    }

    /**
     * Vérifie si une action est enregistrée.
     *
     * @param string $action Nom de l'action.
     * @return bool `true` si l'action est enregistrée.
     *
     * @example
     * if ($manager->hasAction('users')) { /* ... *\/ }
     *
     * @example
     * if (!$manager->hasAction('settings')) { $manager->registerAction('settings', NActionRequest::class); }
     */
    public function hasAction(string $action): bool
    {
        return $this->actionRegistry !== null && array_key_exists($action, $this->actionRegistry);
    }

    /**
     * Récupère l'instance associée à une action en l'instanciant paresseusement au premier appel.
     *
     * @param string $action Nom de l'action.
     * @return NActionRequest|null Instance de `NActionRequest` ou `null`.
     *
     * @example
     * $ar = $manager->getAction('products');
     *
     * @example
     * $ar = $manager->getAction('users');
     * $res = $ar ? $ar->execute(['type' => 'getRow', 'id' => 1]) : null;
     */
    public function getAction(string $action): ?NActionRequest
    {
        if ($this->actionRegistry === null || !isset($this->actionRegistry[$action])) {
            return null;
        }
        $entry = &$this->actionRegistry[$action];
        if ($entry['instance'] === null) {
            $class = $entry['actionClass'];
            $opts = $entry['options'];
            $opts['request'] = $this;
            if (!isset($opts['action'])) {
                $opts['action'] = $action;
            }
            $instance = method_exists($class, 'create')
                ? $class::create($opts)
                : new $class($opts);
            $entry['instance'] = $instance instanceof NActionRequest ? $instance : null;
        }
        return $entry['instance'];
    }

    /**
     * Retourne l'entrée complète du registre pour une action donnée.
     *
     * @param string $action Nom de l'action.
     * @return array{action: string, actionClass: string, options: array<string, mixed>, instance: NActionRequest|null}|null Entrée du registre ou `null`.
     *
     * @example
     * $entry = $manager->getActionRegistry('users');
     *
     * @example
     * $opts = $manager->getActionRegistry('products')['options'] ?? [];
     */
    public function getActionRegistry(string $action): ?array
    {
        if ($this->actionRegistry === null || !isset($this->actionRegistry[$action])) {
            return null;
        }
        return $this->actionRegistry[$action];
    }

    /**
     * Exécute une requête en la routant vers l'action appropriée ou `getJournal()`.
     *
     * @param array<string, mixed> $req Paramètres de la requête.
     * @return mixed Résultat de l'exécution ou `null`.
     *
     * @example
     * $res = $manager->execute(['type' => ['action' => 'products', 'type' => 'getRow'], 'id' => 1]);
     *
     * @example
     * $journal = $manager->execute(['type' => 'getJournal', 'afterId' => 0]);
     */
    public function execute(array $req = []): mixed
    {
        $type = NJson::get($req, 'type', null);
        $table = NJson::getString($type, 'table', '');
        $action = NJson::getString($type, 'action', $table);
        if (NJson::isPlainObject($type)) {
            $type = NJson::getString($type, 'type', '');
        }

        if ($action !== '') {
            $actionRequest = $this->getAction($action);
            if ($actionRequest === null) {
                NLog::warn('NRequest::execute : action introuvable.', ['action' => $action]);
                return null;
            }
            return $actionRequest->execute($req);
        }

        if (NStr::equals($type, 'getJournal')) {
            return $this->getJournal($req);
        }

        if (NNetwork::file('file') !== null || NNetwork::has('HTTP_X_UPLOAD_ID', 'server')) {
            $uploadDir = NConfig::getString('uploadDir', '');
            $tmpDir = NConfig::getString('uploadTmpDir', '');
            if ($tmpDir === '') {
                $tmpDir = $uploadDir !== ''
                    ? NFile::joinPath($uploadDir, '.tmp')
                    : NFile::joinPath(sys_get_temp_dir(), 'nlib_uploads');
            }
            $uploadRes = NFile::receiveUpload($tmpDir, ['uniqueName' => true]);
            if (is_array($uploadRes) && isset($uploadRes['name'])) {
                $uploadRes['tmpName'] = $uploadRes['name'];
            }
            return $uploadRes;
        }

        NLog::warn('NRequest::execute : type de requête non reconnu.', ['type' => $type]);
        return null;
    }

    /**
     * Récupère les entrées du journal de synchronisation depuis `NLog`.
     *
     * @param array<string, mixed> $req Paramètres (`id`, `afterId`, `table`, `limit`).
     * @return array<int, array<string, mixed>> Liste des entrées du journal.
     *
     * @example
     * $entries = $manager->getJournal(['id' => 0, 'limit' => 20]);
     *
     * @example
     * $entries = $manager->execute(['type' => 'getJournal', 'table' => 'users']);
     */
    public function getJournal(array $req = []): array
    {
        $afterId = NJson::getInt($req, 'afterId', NJson::getInt($req, 'id', 0) ?? 0) ?? 0;
        $limit = NJson::getInt($req, 'limit', 20) ?? 20;
        $table = NStr::trim(NJson::getString($req, 'table', ''));
        return NJournal::getAfter($afterId, $table !== '' ? $table : null, $limit);
    }

    /**
     * Libère les ressources du gestionnaire de requêtes.
     *
     * @return void
     *
     * @example
     * $manager->destroy();
     *
     * @example
     * $manager->destroy();
     * $count = $manager->count(); // 0
     */
    public function destroy(): void
    {
        if ($this->actionRegistry !== null) {
            foreach ($this->actionRegistry as &$entry) {
                if ($entry['instance'] !== null) {
                    $entry['instance']->destroy();
                    $entry['instance'] = null;
                }
            }
            unset($entry);
            $this->actionRegistry = null;
        }
        $this->db = null;
    }

    /**
     * Crée et initialise une nouvelle instance de `NRequest`.
     *
     * @param array<string, mixed> $options Options de configuration du gestionnaire.
     * @return static Nouvelle instance créée et initialisée.
     *
     * @example
     * $manager = NRequest::create();
     *
     * @example
     * $manager = NRequest::create(['db' => $db]);
     */
    public static function create(array $options = []): static
    {
        return new static($options);
    }
}
