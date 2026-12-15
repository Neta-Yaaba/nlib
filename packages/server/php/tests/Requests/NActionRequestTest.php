<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Database\NDatabase;
use NLib\Requests\NActionRequest;
use NLib\Requests\NRequest;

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

// 1. Creation, getAction, setAction, request, sqlDb, execute par defaut
$ar = NActionRequest::create(['action' => '  ping  ']);
assertSameValue('ping', $ar->getAction(), 'create() et getAction() nettoye');
assertSameValue(null, $ar->execute(['value' => 1]), 'execute() retourne null par defaut');
assertSameValue(null, $ar->request(), 'request() null par defaut');
assertSameValue(null, $ar->sqlDb(), 'sqlDb() null par defaut');

$ar->setAction('  status ');
assertSameValue('status', $ar->getAction(), 'setAction() met a jour action');

// 2. Sous-classe avec request() et execute()
class PingActionRequest extends NActionRequest
{
    private ?NRequest $reqManager = null;

    public function setReqManager(?NRequest $manager): void
    {
        $this->reqManager = $manager;
    }

    public function request(): ?NRequest
    {
        return $this->reqManager;
    }

    public function execute(array $req = []): mixed
    {
        return [
            'action' => $req['action'] ?? $this->getAction(),
            'value' => $req['value'] ?? null,
        ];
    }
}

$ping = PingActionRequest::create(['action' => 'ping']);
assertTrue($ping instanceof PingActionRequest, 'create() retourne la sous-classe');
assertSameValue(['action' => 'ping', 'value' => 42], $ping->execute(['value' => 42]), 'execute() sous-classe');

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $db = new NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
    $manager = new NRequest(['db' => $db]);
    $ping->setReqManager($manager);
    assertTrue($ping->request() === $manager, 'request() sous-classe');
    assertTrue($ping->sqlDb() === $db, 'sqlDb() recupere db depuis request()');
}

// 3. destroy()
$ping->destroy();
assertSameValue('', $ping->getAction(), 'destroy() reinitialise action');

echo "[OK] NActionRequestTest\n";
