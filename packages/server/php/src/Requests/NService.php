<?php

namespace NLib\Requests;

use NLib\Utils\NJson;
use NLib\Utils\NNumber;
use NLib\Utils\NStr;

/**
 * Point d'entrée serveur statique PHP compatible avec `NService.js` pour le polling HTTP et les flux `SSE`.
 *
 * @example
 * NService::configure(['id' => 42]);
 * $res = NService::handle(['method' => 'GET', 'returnOnly' => true]); // ['status' => 200, ...]
 *
 * @example
 * NService::configure(['serviceId' => 'orders', 'idProvider' => static fn (int $cid): int => 10]);
 * $id = NService::resolveId(5); // 10
 *
 * @example
 * NService::configure(['onSend' => static fn (int $id): int => $id + 1]);
 * $res = NService::handle(['method' => 'POST', 'body' => '4', 'returnOnly' => true]); // ['status' => 200, 'body' => '{"lastId":5}', ...]
 */
class NService
{
    private const DEFAULT_CORS = [
        'origin' => '*',
        'methods' => 'GET, POST, OPTIONS',
        'headers' => 'Content-Type, Cache-Control, Pragma, Authorization',
    ];

    private static string $serviceId = 'default';
    private static int $currentId = 0;

    /**
     * Callback fournisseur d'identifiant (`fn(int $clientId): int`).
     *
     * @var callable|null
     */
    private static $idProvider = null;

    /**
     * Callback exécuté lors d'une requête `POST` (`fn(int $receivedId): ?int`).
     *
     * @var callable|null
     */
    private static $onSend = null;

    /**
     * Configuration CORS (`false` pour désactiver, ou tableau d'options).
     *
     * @var array<string, string>|false
     */
    private static array|false $cors = self::DEFAULT_CORS;

    private static int $ssePollIntervalMs = 1000;
    private static int $sseMaxDurationSec = 25;
    private static ?int $sseMaxIterations = null;

    /**
     * Configure les paramètres statiques de `NService`.
     *
     * @param array<string, mixed> $options Options (`serviceId`, `id`, `idProvider`, `onSend`, `cors`, `ssePollIntervalMs`, `sseMaxDurationSec`, `sseMaxIterations`).
     * @return void
     *
     * @example
     * NService::configure(['id' => 10]); // void
     *
     * @example
     * NService::configure([
     *     'serviceId' => 'orders',
     *     'idProvider' => static fn (int $clientId): int => time(),
     * ]); // void
     */
    public static function configure(array $options = []): void
    {
        if (isset($options['serviceId']) && NStr::isString($options['serviceId'])) {
            $trimmedServiceId = NStr::trim($options['serviceId']);
            if (!NStr::isEmpty($trimmedServiceId)) {
                self::$serviceId = $trimmedServiceId;
            }
        }
        if (isset($options['id']) && NNumber::isNumeric($options['id'])) {
            self::$currentId = max(0, (int) $options['id']);
        }
        if (array_key_exists('idProvider', $options) && ($options['idProvider'] === null || is_callable($options['idProvider']))) {
            self::$idProvider = $options['idProvider'];
        }
        if (array_key_exists('onSend', $options) && ($options['onSend'] === null || is_callable($options['onSend']))) {
            self::$onSend = $options['onSend'];
        }
        if (array_key_exists('cors', $options)) {
            if ($options['cors'] === false) {
                self::$cors = false;
            } elseif (is_array($options['cors'])) {
                $base = is_array(self::$cors) ? self::$cors : self::DEFAULT_CORS;
                self::$cors = array_merge($base, $options['cors']);
            }
        }
        if (isset($options['ssePollIntervalMs']) && NNumber::isNumeric($options['ssePollIntervalMs'])) {
            self::$ssePollIntervalMs = max(50, (int) $options['ssePollIntervalMs']);
        }
        if (isset($options['sseMaxDurationSec']) && NNumber::isNumeric($options['sseMaxDurationSec'])) {
            self::$sseMaxDurationSec = max(1, (int) $options['sseMaxDurationSec']);
        }
        if (array_key_exists('sseMaxIterations', $options)) {
            if ($options['sseMaxIterations'] === null) {
                self::$sseMaxIterations = null;
            } elseif (NNumber::isNumeric($options['sseMaxIterations'])) {
                self::$sseMaxIterations = max(1, (int) $options['sseMaxIterations']);
            }
        }
    }

    /**
     * Réinitialise la configuration statique de `NService` aux valeurs par défaut.
     *
     * @return void
     *
     * @example
     * NService::reset(); // void
     *
     * @example
     * NService::setId(20);
     * NService::reset();
     * $id = NService::getId(); // 0
     */
    public static function reset(): void
    {
        self::$serviceId = 'default';
        self::$currentId = 0;
        self::$idProvider = null;
        self::$onSend = null;
        self::$cors = self::DEFAULT_CORS;
        self::$ssePollIntervalMs = 1000;
        self::$sseMaxDurationSec = 25;
        self::$sseMaxIterations = null;
    }

    /**
     * Définit l'identifiant logique du service.
     *
     * @param string $serviceId Identifiant du service.
     * @return void
     *
     * @example
     * NService::setServiceId('orders'); // void
     *
     * @example
     * NService::setServiceId('billing');
     * $id = NService::getServiceId(); // 'billing'
     */
    public static function setServiceId(string $serviceId): void
    {
        $trimmed = NStr::trim($serviceId);
        if (!NStr::isEmpty($trimmed)) {
            self::$serviceId = $trimmed;
        }
    }

    /**
     * Retourne l'identifiant logique du service configuré.
     *
     * @return string Identifiant du service.
     *
     * @example
     * $name = NService::getServiceId(); // 'default'
     *
     * @example
     * NService::configure(['serviceId' => 'orders']);
     * $name = NService::getServiceId(); // 'orders'
     */
    public static function getServiceId(): string
    {
        return self::$serviceId;
    }

    /**
     * Extrait l'identifiant du service depuis la requête ou retourne celui configuré.
     *
     * @param array<string, mixed>|null $query Paramètres GET.
     * @param array<string, mixed>|null $server Paramètres serveur.
     * @return string Identifiant de service résolu.
     *
     * @example
     * $sid = NService::extractServiceId(['serviceId' => 'orders']); // 'orders'
     *
     * @example
     * $sid = NService::extractServiceId([], ['HTTP_X_SERVICE_ID' => 'chat']); // 'chat'
     */
    public static function extractServiceId(?array $query = null, ?array $server = null): string
    {
        $qry = $query ?? NNetwork::query();
        $srv = $server ?? NNetwork::server();
        $candidate = $qry['serviceId'] ?? ($srv['HTTP_X_SERVICE_ID'] ?? null);
        if (NStr::isString($candidate)) {
            $trimmed = NStr::trim($candidate);
            if (!NStr::isEmpty($trimmed)) {
                return $trimmed;
            }
        }
        return self::$serviceId;
    }

    /**
     * Définit l'identifiant entier courant à renvoyer par défaut.
     *
     * @param int $id Identifiant entier positif ou nul.
     * @return void
     *
     * @example
     * NService::setId(42); // void
     *
     * @example
     * NService::setId(100);
     * $id = NService::getId(); // 100
     */
    public static function setId(int $id): void
    {
        self::$currentId = max(0, $id);
    }

    /**
     * Retourne l'identifiant entier courant configuré.
     *
     * @return int Identifiant courant.
     *
     * @example
     * $id = NService::getId(); // 0
     *
     * @example
     * NService::setId(12);
     * $id = NService::getId(); // 12
     */
    public static function getId(): int
    {
        return self::$currentId;
    }

    /**
     * Définit le callback chargé de calculer dynamiquement l'identifiant à renvoyer.
     *
     * @param callable|null $provider Fonction `fn(int $clientId): int`.
     * @return void
     *
     * @example
     * NService::setIdProvider(static fn (int $clientId): int => 99); // void
     *
     * @example
     * NService::setIdProvider(static fn (int $clientId): int => $clientId + 1);
     * $next = NService::resolveId(5); // 6
     */
    public static function setIdProvider(?callable $provider): void
    {
        self::$idProvider = $provider;
    }

    /**
     * Définit le callback appelé lors de la réception d'un identifiant en `POST`.
     *
     * @param callable|null $callback Fonction `fn(int $receivedId): ?int`.
     * @return void
     *
     * @example
     * NService::setOnSend(static fn (int $id): int => $id); // void
     *
     * @example
     * NService::setOnSend(null); // void
     */
    public static function setOnSend(?callable $callback): void
    {
        self::$onSend = $callback;
    }

    /**
     * Calcule l'identifiant entier à renvoyer pour un identifiant client donné.
     *
     * @param int $clientId Identifiant envoyé par le client (`?id=<int>`).
     * @return int Identifiant résolu (positif ou nul).
     *
     * @example
     * $nextId = NService::resolveId(10); // 0
     *
     * @example
     * NService::setIdProvider(static fn (int $cid): int => max($cid, 50));
     * $nextId = NService::resolveId(10); // 50
     */
    public static function resolveId(int $clientId = 0): int
    {
        if (self::$idProvider !== null) {
            $val = (self::$idProvider)($clientId);
            return NNumber::isNumeric($val) ? max(0, (int) $val) : self::$currentId;
        }
        return self::$currentId;
    }

    /**
     * Indique si la requête entrante demande un flux Server-Sent Events (`SSE`).
     *
     * @param array<string, mixed>|null $server Tableau serveur (`NNetwork::server()` par défaut).
     * @param array<string, mixed>|null $query Paramètres GET (`NNetwork::query()` par défaut).
     * @return bool `true` si mode SSE, sinon `false`.
     *
     * @example
     * $isSse = NService::isSseRequest(); // false
     *
     * @example
     * $isSse = NService::isSseRequest(['HTTP_ACCEPT' => 'text/event-stream'], []); // true
     */
    public static function isSseRequest(?array $server = null, ?array $query = null): bool
    {
        $srv = $server ?? NNetwork::server();
        $qry = $query ?? NNetwork::query();
        $accept = NStr::toLower((string) ($srv['HTTP_ACCEPT'] ?? ($server === null ? NNetwork::header('Accept') : '')));
        if (NStr::contains($accept, 'text/event-stream')) {
            return true;
        }
        $streamFlag = NStr::toLower((string) ($qry['stream'] ?? ''));
        return $streamFlag === '1' || $streamFlag === 'true' || $streamFlag === 'sse';
    }

    /**
     * Extrait l'identifiant entier transmis par `NService.js` (`?id=...`, corps `POST` ou `Last-Event-ID`).
     *
     * @param array<string, mixed>|null $query Paramètres GET (`NNetwork::query()` par défaut).
     * @param string|null $rawBody Corps brut de la requête (`NNetwork::rawBody()` si omis).
     * @param array<string, mixed>|null $server Paramètres serveur (`NNetwork::server()` par défaut).
     * @return int Identifiant extrait (`0` par défaut).
     *
     * @example
     * $id = NService::extractClientId(['id' => '25'], ''); // 25
     *
     * @example
     * $id = NService::extractClientId([], '{"lastId":42}'); // 42
     */
    public static function extractClientId(?array $query = null, ?string $rawBody = null, ?array $server = null): int
    {
        $qry = $query ?? NNetwork::query();
        $body = $rawBody ?? NNetwork::rawBody();
        $srv = $server ?? NNetwork::server();

        $trimmedBody = NStr::trim($body);
        if (!NStr::isEmpty($trimmedBody)) {
            if (NNumber::isNumeric($trimmedBody)) {
                return max(0, (int) $trimmedBody);
            }
            if (NStr::startsWith($trimmedBody, '{')) {
                $parsed = NJson::parse($trimmedBody, null);
                if (is_array($parsed)) {
                    $candidate = $parsed['id'] ?? $parsed['lastId'] ?? $parsed['data'] ?? null;
                    if (NNumber::isNumeric($candidate)) {
                        return max(0, (int) $candidate);
                    }
                }
            }
        }

        if (isset($qry['id']) && NNumber::isNumeric($qry['id'])) {
            return max(0, (int) $qry['id']);
        }

        if (isset($qry['lastId']) && NNumber::isNumeric($qry['lastId'])) {
            return max(0, (int) $qry['lastId']);
        }

        $lastEventId = $srv['HTTP_LAST_EVENT_ID'] ?? ($server === null ? NNetwork::header('Last-Event-ID') : '');
        if (NNumber::isNumeric($lastEventId)) {
            return max(0, (int) $lastEventId);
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
     * $json = NService::formatJsonResponse(42); // '{"lastId":42}'
     *
     * @example
     * $json = NService::formatJsonResponse(0); // '{"lastId":0}'
     */
    public static function formatJsonResponse(int $id): string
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
     * $frame = NService::formatSseFrame(42); // "id: 42\ndata: 42\n\n"
     *
     * @example
     * $frame = NService::formatSseFrame(100); // "id: 100\ndata: 100\n\n"
     */
    public static function formatSseFrame(int $id): string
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
     * $headers = NService::buildCorsHeaders(); // ['Access-Control-Allow-Origin' => '*', ...]
     *
     * @example
     * $origin = NService::buildCorsHeaders()['Access-Control-Allow-Origin'] ?? ''; // '*'
     */
    public static function buildCorsHeaders(): array
    {
        if (self::$cors === false) {
            return [];
        }
        return [
            'Access-Control-Allow-Origin' => self::$cors['origin'] ?? '*',
            'Access-Control-Allow-Methods' => self::$cors['methods'] ?? 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers' => self::$cors['headers'] ?? 'Content-Type, Cache-Control, Pragma, Authorization',
        ];
    }

    /**
     * Traite une requête HTTP entrante (`OPTIONS`, `POST`, `GET` Polling ou `SSE`).
     *
     * @param array<string, mixed> $context Contexte optionnel (`method`, `server`, `query`, `body`, `returnOnly`).
     * @return array<string, mixed>|null En mode `returnOnly`, retourne `['status', 'headers', 'body']`.
     *
     * @example
     * NService::handle(); // null
     *
     * @example
     * $res = NService::handle(['method' => 'GET', 'query' => ['id' => '5'], 'returnOnly' => true]); // ['status' => 200, ...]
     */
    public static function handle(array $context = []): ?array
    {
        $server = is_array($context['server'] ?? null) ? $context['server'] : NNetwork::server();
        $query = is_array($context['query'] ?? null) ? $context['query'] : NNetwork::query();
        $rawBody = is_string($context['body'] ?? null) ? $context['body'] : null;
        $returnOnly = ($context['returnOnly'] ?? false) === true;
        $method = NStr::toUpper((string) ($context['method'] ?? ($server['REQUEST_METHOD'] ?? NNetwork::method())));

        $headers = array_merge(self::buildCorsHeaders(), [
            'Cache-Control' => 'no-store, no-cache, must-revalidate',
            'Pragma' => 'no-cache',
        ]);

        if ($method === 'OPTIONS') {
            if ($returnOnly) {
                return ['status' => 204, 'headers' => $headers, 'body' => ''];
            }
            self::emitHeaders(204, $headers);
            return null;
        }

        $clientId = self::extractClientId($query, $rawBody, $server);

        if ($method === 'POST') {
            $resolved = self::resolveId($clientId);
            if (self::$onSend !== null) {
                $callbackResult = (self::$onSend)($clientId);
                if (NNumber::isNumeric($callbackResult)) {
                    $resolved = max(0, (int) $callbackResult);
                    self::$currentId = $resolved;
                }
            } else {
                $resolved = max($resolved, $clientId);
                self::$currentId = max(self::$currentId, $resolved);
            }

            $headers['Content-Type'] = 'application/json; charset=UTF-8';
            $body = self::formatJsonResponse($resolved);

            if ($returnOnly) {
                return ['status' => 200, 'headers' => $headers, 'body' => $body];
            }
            self::emitHeaders(200, $headers);
            echo $body;
            return null;
        }

        if (self::isSseRequest($server, $query)) {
            $headers['Content-Type'] = 'text/event-stream; charset=UTF-8';
            $headers['X-Accel-Buffering'] = 'no';

            if ($returnOnly) {
                $latest = self::resolveId($clientId);
                $body = $latest > $clientId ? self::formatSseFrame($latest) : ": keep-alive\n\n";
                return ['status' => 200, 'headers' => $headers, 'body' => $body];
            }

            self::emitHeaders(200, $headers);
            self::streamSse($clientId);
            return null;
        }

        $headers['Content-Type'] = 'application/json; charset=UTF-8';
        $latest = self::resolveId($clientId);
        $body = self::formatJsonResponse($latest);

        if ($returnOnly) {
            return ['status' => 200, 'headers' => $headers, 'body' => $body];
        }
        self::emitHeaders(200, $headers);
        echo $body;
        return null;
    }

    /**
     * Envoie le code de statut HTTP et les en-têtes associés.
     *
     * @param int $status Code HTTP.
     * @param array<string, string> $headers En-têtes à émettre.
     * @return void
     *
     * @example
     * // Émet HTTP 200 et les en-têtes Content-Type / CORS -> void
     *
     * @example
     * // Émet HTTP 204 pour les requêtes preflight OPTIONS -> void
     */
    private static function emitHeaders(int $status, array $headers): void
    {
        if (headers_sent()) {
            return;
        }
        NNetwork::status($status);
        NNetwork::setHeaders($headers);
    }

    /**
     * Diffuse les mises à jour d'identifiant au format SSE tant que la connexion est ouverte.
     *
     * @param int $clientId Dernier identifiant connu du client.
     * @return void
     *
     * @example
     * // Envoie une trame SSE dès que resolveId() dépasse $clientId -> void
     *
     * @example
     * // Termine la boucle après sseMaxDurationSec secondes -> void
     */
    private static function streamSse(int $clientId): void
    {
        while (ob_get_level() > 0) {
            @ob_end_flush();
        }

        $lastSent = $clientId;
        $startedAt = time();
        $iteration = 0;

        while (!connection_aborted()) {
            $iteration += 1;
            $latest = self::resolveId($lastSent);
            if ($latest > $lastSent) {
                echo self::formatSseFrame($latest);
                $lastSent = $latest;
            } else {
                echo ": keep-alive\n\n";
            }

            @flush();

            if (self::$sseMaxIterations !== null && $iteration >= self::$sseMaxIterations) {
                break;
            }
            if ((time() - $startedAt) >= self::$sseMaxDurationSec) {
                break;
            }

            usleep(self::$ssePollIntervalMs * 1000);
        }
    }
}
