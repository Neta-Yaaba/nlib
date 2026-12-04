<?php

namespace NLib\Requests;

use NLib\Utils\NJson;
use NLib\Utils\NNumber;
use NLib\Utils\NStr;

/**
 * Point d'entrée serveur PHP compatible avec `NService.js` (Polling HTTP `GET`/`POST` et `SSE`).
 *
 * Permet de fournir librement l'identifiant entier à renvoyer au client (valeur fixe via `setId()`
 * ou calcul dynamique via un callback `idProvider`) ainsi que de traiter les identifiants reçus
 * lors d'un `POST` (`onSend`), sans dépendance à un stockage imposé.
 *
 * @example
 * $service = new NService([
 *     'idProvider' => static fn (int $clientId): int => (int) $db->countRows('orders'),
 *     'onSend' => static fn (int $receivedId): int => $receivedId,
 * ]);
 * $service->handle();
 *
 * @example
 * $service = new NService(['id' => 42]);
 * $service->handle();
 */
class NService
{
    private int $currentId = 0;

    /**
     * Callback fournisseur d'identifiant (`fn(int $clientId): int`).
     *
     * @var callable|null
     */
    private $idProvider = null;

    /**
     * Callback exécuté lors d'une requête `POST` (`fn(int $receivedId): ?int`).
     *
     * @var callable|null
     */
    private $onSend = null;

    /**
     * Configuration CORS (`false` pour désactiver, ou tableau d'options).
     *
     * @var array<string, string>|false
     */
    private array|false $cors = [
        'origin' => '*',
        'methods' => 'GET, POST, OPTIONS',
        'headers' => 'Content-Type, Cache-Control, Pragma, Authorization',
    ];

    private int $ssePollIntervalMs = 1000;
    private int $sseMaxDurationSec = 25;
    private ?int $sseMaxIterations = null;

    /**
     * Initialise une instance de `NService`.
     *
     * @param array<string, mixed> $options Options (`id`, `idProvider`, `onSend`, `cors`, `ssePollIntervalMs`, `sseMaxDurationSec`, `sseMaxIterations`).
     *
     * @example
     * $service = new NService(['id' => 10]);
     *
     * @example
     * $service = new NService([
     *     'idProvider' => static fn (int $clientId): int => time(),
     *     'cors' => ['origin' => 'https://app.exemple.com'],
     * ]);
     */
    public function __construct(array $options = [])
    {
        if (isset($options['id']) && is_numeric($options['id'])) {
            $this->currentId = max(0, (int) $options['id']);
        }
        if (isset($options['idProvider']) && is_callable($options['idProvider'])) {
            $this->idProvider = $options['idProvider'];
        }
        if (isset($options['onSend']) && is_callable($options['onSend'])) {
            $this->onSend = $options['onSend'];
        }
        if (array_key_exists('cors', $options)) {
            if ($options['cors'] === false) {
                $this->cors = false;
            } elseif (is_array($options['cors'])) {
                $this->cors = array_merge($this->cors, $options['cors']);
            }
        }
        if (isset($options['ssePollIntervalMs']) && is_numeric($options['ssePollIntervalMs'])) {
            $this->ssePollIntervalMs = max(50, (int) $options['ssePollIntervalMs']);
        }
        if (isset($options['sseMaxDurationSec']) && is_numeric($options['sseMaxDurationSec'])) {
            $this->sseMaxDurationSec = max(1, (int) $options['sseMaxDurationSec']);
        }
        if (isset($options['sseMaxIterations']) && is_numeric($options['sseMaxIterations'])) {
            $this->sseMaxIterations = max(1, (int) $options['sseMaxIterations']);
        }
    }

    /**
     * Définit l'identifiant entier courant à renvoyer par défaut.
     *
     * @param int $id Identifiant entier positif ou nul.
     * @return self Instance courante.
     *
     * @example
     * $service->setId(42);
     *
     * @example
     * $service->setId(100)->handle();
     */
    public function setId(int $id): self
    {
        $this->currentId = max(0, $id);
        return $this;
    }

    /**
     * Retourne l'identifiant entier courant configuré.
     *
     * @return int Identifiant courant.
     *
     * @example
     * $id = $service->getId();
     *
     * @example
     * $service->setId(12);
     * $id = $service->getId(); // 12
     */
    public function getId(): int
    {
        return $this->currentId;
    }

    /**
     * Définit le callback chargé de calculer dynamiquement l'identifiant à renvoyer.
     *
     * @param callable|null $provider Fonction `fn(int $clientId): int`.
     * @return self Instance courante.
     *
     * @example
     * $service->setIdProvider(static fn (int $clientId): int => 99);
     *
     * @example
     * $service->setIdProvider(static fn (int $clientId): int => $clientId + 1);
     */
    public function setIdProvider(?callable $provider): self
    {
        $this->idProvider = $provider;
        return $this;
    }

    /**
     * Définit le callback appelé lors de la réception d'un identifiant en `POST`.
     *
     * @param callable|null $callback Fonction `fn(int $receivedId): ?int`.
     * @return self Instance courante.
     *
     * @example
     * $service->setOnSend(static function (int $id): int { return $id; });
     *
     * @example
     * $service->setOnSend(null);
     */
    public function setOnSend(?callable $callback): self
    {
        $this->onSend = $callback;
        return $this;
    }

    /**
     * Calcule l'identifiant entier à renvoyer pour un identifiant client donné.
     *
     * @param int $clientId Identifiant envoyé par le client (`?id=<int>`).
     * @return int Identifiant résolu (positif ou nul).
     *
     * @example
     * $nextId = $service->resolveId(10);
     *
     * @example
     * $service->setIdProvider(static fn (int $cid): int => max($cid, 50));
     * $nextId = $service->resolveId(10); // 50
     */
    public function resolveId(int $clientId = 0): int
    {
        if ($this->idProvider !== null) {
            $val = ($this->idProvider)($clientId);
            return is_numeric($val) ? max(0, (int) $val) : $this->currentId;
        }
        return $this->currentId;
    }

    /**
     * Indique si la requête entrante demande un flux Server-Sent Events (`SSE`).
     *
     * @param array<string, mixed>|null $server Tableau serveur (`$_SERVER` par défaut).
     * @param array<string, mixed>|null $query Paramètres GET (`$_GET` par défaut).
     * @return bool `true` si mode SSE, sinon `false`.
     *
     * @example
     * $isSse = $service->isSseRequest();
     *
     * @example
     * $isSse = $service->isSseRequest(['HTTP_ACCEPT' => 'text/event-stream'], []); // true
     */
    public function isSseRequest(?array $server = null, ?array $query = null): bool
    {
        $srv = $server ?? $_SERVER;
        $qry = $query ?? $_GET;
        $accept = NStr::toLower((string) ($srv['HTTP_ACCEPT'] ?? ''));
        if (str_contains($accept, 'text/event-stream')) {
            return true;
        }
        $streamFlag = NStr::toLower((string) ($qry['stream'] ?? ''));
        return $streamFlag === '1' || $streamFlag === 'true' || $streamFlag === 'sse';
    }

    /**
     * Extrait l'identifiant entier transmis par `NService.js` (`?id=...` ou corps `POST`).
     *
     * @param array<string, mixed>|null $query Paramètres GET (`$_GET` par défaut).
     * @param string|null $rawBody Corps brut de la requête (`php://input` si omis).
     * @return int Identifiant extrait (`0` par défaut).
     *
     * @example
     * $id = $service->extractClientId(['id' => '25'], ''); // 25
     *
     * @example
     * $id = $service->extractClientId([], '{"lastId":42}'); // 42
     */
    public function extractClientId(?array $query = null, ?string $rawBody = null): int
    {
        $qry = $query ?? $_GET;
        $body = $rawBody ?? (@file_get_contents('php://input') ?: '');

        $trimmedBody = NStr::trim($body);
        if ($trimmedBody !== '') {
            if (ctype_digit($trimmedBody)) {
                return (int) $trimmedBody;
            }
            if (str_starts_with($trimmedBody, '{')) {
                $parsed = NJson::parse($trimmedBody, null);
                if (is_array($parsed)) {
                    $candidate = $parsed['id'] ?? $parsed['lastId'] ?? $parsed['data'] ?? null;
                    if (is_numeric($candidate)) {
                        return max(0, (int) $candidate);
                    }
                }
            }
        }

        if (isset($qry['id']) && NNumber::isNumeric($qry['id'])) {
            return max(0, (int) $qry['id']);
        }

        return 0;
    }

    /**
     * Formate la réponse JSON attendue par `NService.js` (`{"lastId": <int>}`).
     *
     * @param int $id Identifiant à encoder.
     * @return string Chaîne JSON.
     *
     * @example
     * $json = $service->formatJsonResponse(42); // '{"lastId":42}'
     *
     * @example
     * $json = $service->formatJsonResponse(0); // '{"lastId":0}'
     */
    public function formatJsonResponse(int $id): string
    {
        return NJson::stringify(['lastId' => max(0, $id)], ['fallback' => '{"lastId":0}']);
    }

    /**
     * Formate une trame SSE compatible avec `EventSource` dans `NService.js`.
     *
     * @param int $id Identifiant à émettre.
     * @return string Trame SSE (`id: <id>\ndata: <id>\n\n`).
     *
     * @example
     * $frame = $service->formatSseFrame(42);
     *
     * @example
     * echo $service->formatSseFrame(100);
     */
    public function formatSseFrame(int $id): string
    {
        $safeId = max(0, $id);
        return "id: {$safeId}\ndata: {$safeId}\n\n";
    }

    /**
     * Retourne les en-têtes CORS configurés sous forme `[nom => valeur]`.
     *
     * @return array<string, string> En-têtes CORS.
     *
     * @example
     * $headers = $service->buildCorsHeaders();
     *
     * @example
     * $origin = $service->buildCorsHeaders()['Access-Control-Allow-Origin'] ?? '';
     */
    public function buildCorsHeaders(): array
    {
        if ($this->cors === false) {
            return [];
        }
        return [
            'Access-Control-Allow-Origin' => $this->cors['origin'] ?? '*',
            'Access-Control-Allow-Methods' => $this->cors['methods'] ?? 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers' => $this->cors['headers'] ?? 'Content-Type, Cache-Control, Pragma, Authorization',
        ];
    }

    /**
     * Traite une requête HTTP entrante (`OPTIONS`, `POST`, `GET` Polling ou `SSE`).
     *
     * @param array<string, mixed> $context Contexte optionnel (`method`, `server`, `query`, `body`, `returnOnly`).
     * @return array<string, mixed>|null En mode `returnOnly`, retourne `['status', 'headers', 'body']`.
     *
     * @example
     * $service->handle();
     *
     * @example
     * $res = $service->handle(['method' => 'GET', 'query' => ['id' => '5'], 'returnOnly' => true]);
     */
    public function handle(array $context = []): ?array
    {
        $server = is_array($context['server'] ?? null) ? $context['server'] : $_SERVER;
        $query = is_array($context['query'] ?? null) ? $context['query'] : $_GET;
        $rawBody = is_string($context['body'] ?? null) ? $context['body'] : null;
        $returnOnly = ($context['returnOnly'] ?? false) === true;
        $method = strtoupper((string) ($context['method'] ?? ($server['REQUEST_METHOD'] ?? 'GET')));

        $headers = array_merge($this->buildCorsHeaders(), [
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
            'Pragma' => 'no-cache',
        ]);

        if ($method === 'OPTIONS') {
            if ($returnOnly) {
                return ['status' => 204, 'headers' => $headers, 'body' => ''];
            }
            $this->emitHeaders(204, $headers);
            return null;
        }

        $clientId = $this->extractClientId($query, $rawBody);

        if ($method === 'POST') {
            $resolved = $this->resolveId($clientId);
            if ($this->onSend !== null) {
                $callbackResult = ($this->onSend)($clientId);
                if (is_numeric($callbackResult)) {
                    $resolved = max(0, (int) $callbackResult);
                }
            } else {
                $resolved = max($resolved, $clientId);
            }

            $headers['Content-Type'] = 'application/json; charset=UTF-8';
            $body = $this->formatJsonResponse($resolved);

            if ($returnOnly) {
                return ['status' => 200, 'headers' => $headers, 'body' => $body];
            }
            $this->emitHeaders(200, $headers);
            echo $body;
            return null;
        }

        if ($this->isSseRequest($server, $query)) {
            $headers['Content-Type'] = 'text/event-stream; charset=UTF-8';
            $headers['X-Accel-Buffering'] = 'no';

            if ($returnOnly) {
                $latest = $this->resolveId($clientId);
                $body = $latest > $clientId ? $this->formatSseFrame($latest) : ": keep-alive\n\n";
                return ['status' => 200, 'headers' => $headers, 'body' => $body];
            }

            $this->emitHeaders(200, $headers);
            $this->streamSse($clientId);
            return null;
        }

        $headers['Content-Type'] = 'application/json; charset=UTF-8';
        $latest = $this->resolveId($clientId);
        $body = $this->formatJsonResponse($latest);

        if ($returnOnly) {
            return ['status' => 200, 'headers' => $headers, 'body' => $body];
        }
        $this->emitHeaders(200, $headers);
        echo $body;
        return null;
    }

    /**
     * Envoie le code de statut HTTP et les en-têtes si aucun contenu n'a encore été émis.
     *
     * @param int $status Code HTTP.
     * @param array<string, string> $headers En-têtes à émettre.
     * @return void
     *
     * @example
     * // Émet HTTP 200 et les en-têtes Content-Type / CORS.
     *
     * @example
     * // Émet HTTP 204 pour les requêtes preflight OPTIONS.
     */
    private function emitHeaders(int $status, array $headers): void
    {
        if (headers_sent()) {
            return;
        }
        http_response_code($status);
        foreach ($headers as $name => $value) {
            header("{$name}: {$value}");
        }
    }

    /**
     * Diffuse les mises à jour d'identifiant au format SSE tant que la connexion est ouverte.
     *
     * @param int $clientId Dernier identifiant connu du client.
     * @return void
     *
     * @example
     * // Envoie une trame SSE dès que resolveId() dépasse $clientId.
     *
     * @example
     * // S'arrête proprement après sseMaxDurationSec secondes ou déconnexion client.
     */
    private function streamSse(int $clientId): void
    {
        while (ob_get_level() > 0) {
            @ob_end_flush();
        }

        $lastSent = $clientId;
        $startedAt = time();
        $iteration = 0;

        while (!connection_aborted()) {
            $iteration += 1;
            $latest = $this->resolveId($lastSent);
            if ($latest > $lastSent) {
                echo $this->formatSseFrame($latest);
                $lastSent = $latest;
            } else {
                echo ": keep-alive\n\n";
            }

            @flush();

            if ($this->sseMaxIterations !== null && $iteration >= $this->sseMaxIterations) {
                break;
            }
            if ((time() - $startedAt) >= $this->sseMaxDurationSec) {
                break;
            }

            usleep($this->ssePollIntervalMs * 1000);
        }
    }
}
