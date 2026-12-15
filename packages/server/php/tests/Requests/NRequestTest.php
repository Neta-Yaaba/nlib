<?php

require_once __DIR__ . '/../../bootstrap.php';

use NLib\Config\NConfig;
use NLib\Database\NDatabase;
use NLib\Filesystem\NDir;
use NLib\Filesystem\NFile;
use NLib\Log\NJournal;
use NLib\Requests\NActionRequest;
use NLib\Requests\NRequest;
use NLib\Requests\NTableRequest;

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

if (in_array('sqlite', PDO::getAvailableDrivers(), true)) {
    $syncDir = __DIR__ . DIRECTORY_SEPARATOR . 'tmp_nlog_sync_' . uniqid('', true);
    NJournal::setDirectory($syncDir);
    NJournal::clear();

    $db = new NDatabase(null, null, null, null, ['dsn' => 'sqlite::memory:']);
    $db->query('CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, role TEXT DEFAULT "user")');

    $manager = NRequest::create(['db' => $db]);
    $manager->registerAction('users', NTableRequest::class, [
        'table' => 'users',
        'primaryKey' => 'id',
        'isSync' => true,
    ]);
    $manager->registerAction('ping', NActionRequest::class, ['action' => 'ping']);

    assertSameValue(2, $manager->count(), 'count() 2 actions');
    assertTrue($manager->hasAction('users') && $manager->hasAction('ping'), 'hasAction()');
    assertSameValue(['users', 'ping'], $manager->actionNames(), 'actionNames()');
    assertSameValue(null, $manager->getActionRegistry('users')['instance'] ?? null, 'instanciation paresseuse avant getAction');

    $ins1 = $manager->execute([
        'type' => ['table' => 'users', 'type' => 'insertRow'],
        'data' => ['name' => 'Alice', 'role' => 'admin'],
    ]);
    assertTrue(is_array($ins1) && (int) ($ins1['id'] ?? 0) === 1, 'execute insertRow ok');
    assertTrue($manager->getAction('users') instanceof NTableRequest, 'getAction() instancie paresseusement');
    assertSameValue(1, NJournal::count('users'), 'NJournal JSONL enregistre create');

    $user1 = $manager->execute(['type' => ['action' => 'users', 'type' => 'getRow'], 'id' => 1]);
    assertSameValue('Alice', $user1['name'] ?? null, 'execute getRow par action');

    $journal = $manager->execute(['type' => 'getJournal', 'table' => 'users', 'id' => 0, 'limit' => 50]);
    assertTrue(is_array($journal) && count($journal) === 1, 'execute getJournal ok');
    assertSameValue('create', $journal[0]['action'] ?? null, 'execute getJournal action create');

    assertSameValue(null, $manager->execute(['type' => 'UNKNOWN']), 'execute inconnu retourne null');

    // Flux upload 3 etapes (NNetwork.postWithFiles)
    $uploadDir = __DIR__ . DIRECTORY_SEPARATOR . 'tmp_nreq_uploads_' . uniqid('', true);
    NConfig::set('uploadDir', $uploadDir);
    $valRes = $manager->execute(['isValidation' => true, 'filesMeta' => [['name' => 'doc.txt']]]);
    assertTrue(is_array($valRes) && $valRes['status'] === true && !empty($valRes['data']['uploadToken']), 'execute etape 1 isValidation');

    $tmpSrc = __DIR__ . DIRECTORY_SEPARATOR . 'tmp_src_' . uniqid('', true) . '.txt';
    file_put_contents($tmpSrc, 'HELLO');
    $_FILES['file'] = ['name' => 'doc.txt', 'tmp_name' => $tmpSrc, 'size' => 5, 'error' => UPLOAD_ERR_OK];
    $upRes = $manager->execute(['uploadToken' => $valRes['data']['uploadToken']]);
    unset($_FILES['file']);
    @unlink($tmpSrc);
    // En test CLI is_uploaded_file() est false donc receiveUpload() retourne null, on simule le fichier tmp cree
    assertSameValue(null, $upRes, 'receiveUpload() refuse tmp_name non HTTP en CLI');
    NFile::write($uploadDir . '/.tmp/doc_tmp.txt', 'HELLO');
    $insFile = $manager->execute([
        'type' => ['table' => 'users', 'type' => 'insertRow'],
        'data' => ['name' => 'Bob', 'role' => 'blob://doc'],
        'fileFields' => ['role'],
        'files' => ['blob://doc' => 'doc_tmp.txt'],
    ]);
    assertTrue(is_array($insFile) && ($insFile['role'] ?? null) === 'doc_tmp.txt', 'etape 3 deplace fichier tmp et sauvegarde');
    assertTrue(NFile::exists($uploadDir . '/doc_tmp.txt') && !NFile::exists($uploadDir . '/.tmp/doc_tmp.txt'), 'fichier deplace de .tmp vers uploadDir');
    NDir::delete($uploadDir);
    NConfig::remove('uploadDir');

    assertTrue($manager->unregisterAction('ping'), 'unregisterAction()');
    assertSameValue(1, $manager->count(), 'count() apres unregisterAction');

    $manager->destroy();
    assertSameValue(0, $manager->count(), 'destroy libere actions');
    assertSameValue(null, $manager->sqlDb(), 'destroy libere db');

    @unlink(NJournal::getPath());
    NJournal::destroy();
    @rmdir($syncDir);
}

echo "[OK] NRequestTest\n";
