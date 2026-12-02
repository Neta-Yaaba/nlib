import { describe, it, assert } from '../index.js';
import { NIDB, NConfig } from '../../index.js';

describe('NIDB (database/NIDB.js)', () => {
    it('lit idb={name, version} depuis NConfig et gère les opérations sur ntable(id, data)', async () => {
        NConfig.clear().configure({
            idb: { name: 'TestNIDB', version: 1 }
        });

        assert.equal(NIDB.name, 'TestNIDB');
        assert.equal(NIDB.version, 1);

        if (NIDB.isAvailable) {
            await NIDB.clear();
            const put1 = await NIDB.put('k1', { secret: 'val123' }, { encryptData: true, encryptKey: true });
            assert.equal(put1.ok, true);
            assert.equal(put1.data, 'k1');

            await NIDB.put('k1', { secret: 'val456' }, { encryptData: true, encryptKey: true });
            const restored = await NIDB.get('k1', { encryptKey: true });
            assert.equal(restored.ok, true);
            assert.deepEqual(restored.data, { secret: 'val456' });

            const allKeys = await NIDB.getAllKeys();
            const userKeys = allKeys.data.filter((k) => k !== 'n_local_key');
            assert.equal(userKeys.length, 1);
            assert.equal(userKeys[0], 'k1');

            const delRes = await NIDB.delete('k1', { encryptKey: true });
            assert.equal(delRes.ok, true);

            const afterDel = await NIDB.get('k1', { encryptKey: true });
            assert.equal(afterDel.data, null);

            if (typeof globalThis.crypto?.subtle?.generateKey === 'function') {
                const ck = await globalThis.crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
                const putKey = await NIDB.put('ck1', { key: ck });
                assert.equal(putKey.ok, true);
            }

            const clr = await NIDB.clear();
            assert.equal(clr.ok, true);
            NIDB.destroy();
        } else {
            const val = await NIDB.get('k1');
            assert.equal(val.ok, false);
            NIDB.destroy();
        }
        NConfig.clear();
    });
});
