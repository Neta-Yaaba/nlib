import { describe, it, assert } from '../index.js';
import { NDir, NFile } from '../../index.js';

describe('NDir (filesystem/NDir.js)', () => {
    it('normalise et décompose les chemins de répertoires', () => {
        assert.equal(NDir.normalizePath('/a/b/c/'), 'a/b/c');
        assert.equal(NDir.joinPath('projets', '2026', 'rapports'), 'projets/2026/rapports');
        assert.equal(NDir.getName('projets/2026/rapports'), 'rapports');
        assert.equal(NDir.getParent('projets/2026/rapports'), 'projets/2026');
        assert.equal(['native', 'fs', 'idb'].includes(NDir.driver), true);
        assert.equal(typeof NDir.isNativeAvailable, 'boolean');
        assert.equal(typeof NDir.isFsApiAvailable, 'boolean');
    });

    it('gère les opérations CRUD et refuse la suppression de la racine', async () => {
        assert.equal(await NDir.exists(''), true);
        const rootDel = await NDir.delete('');
        assert.equal(rootDel.ok, false);
        assert.equal(rootDel.code, 'ERR_DIR_ROOT_DELETE');

        if (NDir.driver === 'fs') {
            await NDir.create('test_ndir/sub');
            await NFile.writeText('test_ndir/sub/a.txt', '12345');
            assert.equal(await NDir.exists('test_ndir/sub'), true);

            const found = await NDir.find('test_ndir', { query: 'a', extension: 'txt' });
            assert.equal(found.length, 1);
            assert.equal(await NDir.size('test_ndir'), 5);

            const copyRes = await NDir.copy('test_ndir', 'test_ndir_copy');
            assert.equal(copyRes.ok, true);
            await NDir.rename('test_ndir_copy', 'test_ndir_ren');
            assert.equal(await NDir.exists('test_ndir_ren/sub'), true);
            assert.equal(await NFile.exists('test_ndir_ren/sub/a.txt'), true);

            await NDir.delete('test_ndir');
            await NDir.delete('test_ndir_ren');
        }
    });
});
