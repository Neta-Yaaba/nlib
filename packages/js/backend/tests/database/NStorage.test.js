import { describe, it, assert } from '../index.js';
import { NStorage, NConfig } from '../../index.js';

describe('NStorage (database/NStorage.js)', () => {
    it('dérive son contexte de NConfig.name et le respecte lors du vidage', () => {
        const hadConfiguredName = NConfig.has('name');
        const previousConfiguredName = NConfig.get('name');

        try {
            NStorage.destroy();
            NConfig.set('name', 'Storage Config Test');
            const isolatedStorage = NStorage.withContext('storage_config_test_other');
            isolatedStorage.clear();

            assert.equal(NStorage.context, 'storage_config_test');
            assert.equal(NStorage.set('entry', 'scoped'), true);
            assert.equal(isolatedStorage.set('entry', 'isolated'), true);

            assert.equal(NStorage.clear(), true);
            assert.equal(NStorage.has('entry'), false);
            assert.equal(isolatedStorage.getString('entry'), 'isolated');

            NStorage.setContext('');
            assert.equal(NStorage.context, '');
            isolatedStorage.clear();
        } finally {
            if (hadConfiguredName) {
                NConfig.set('name', previousConfiguredName);
            } else {
                NConfig.remove('name');
            }
            NStorage.destroy();
        }
    });

    it('stocke, lit, gère les contextes et manipule les clés via setContext', () => {
        NStorage.setContext('teststore_app');

        assert.equal(typeof NStorage.isAvailable, 'boolean');
        assert.equal(NStorage.context, 'teststore_app');

        if (!NStorage.isAvailable) {
            NStorage.destroy();
            return;
        }

        NStorage.clear();
        NStorage.set('profile', { name: 'Alice', level: 3 });
        NStorage.set('counter', 42, 60);

        assert.equal(NStorage.has('profile'), true);
        assert.deepEqual(NStorage.getJson('profile'), { name: 'Alice', level: 3 });
        assert.equal(NStorage.getNumber('counter'), 42);

        const keys = NStorage.keys();
        assert.equal(keys.includes('profile'), true);
        assert.equal(keys.includes('counter'), true);

        const adminStore = NStorage.withContext('admin');
        adminStore.set('theme', 'dark');
        assert.equal(adminStore.getString('theme'), 'dark');
        assert.equal(adminStore.length, 1);
        assert.deepEqual(adminStore.toObject(), { theme: 'dark' });
        assert.equal(NStorage.has('theme'), false);
        adminStore.clear();

        NStorage.remove('counter');
        assert.equal(NStorage.has('counter'), false);
        assert.equal(NStorage.getBoolean('missing_bool', true), true);
        assert.deepEqual(NStorage.getArray('missing_arr', [1, 2]), [1, 2]);
        assert.deepEqual(NStorage.toObject(), { profile: { name: 'Alice', level: 3 } });
        NStorage.clear();
        assert.equal(NStorage.length, 0);

        NStorage.destroy();
        assert.equal(NStorage.context, '');
    });

    it('sélectionne automatiquement un pilote disponible', () => {
        NStorage.setContext('memstore_ctx');
        assert.equal(['localStorage', 'sessionStorage', 'memory'].includes(NStorage.driver), true);
        assert.equal(NStorage.isAvailable, true);

        NStorage.set('token', 'abc123');
        NStorage.set('flag', 'oui');
        NStorage.set('emptyStr', '');
        assert.equal(NStorage.getString('token'), 'abc123');
        assert.equal(NStorage.getBoolean('flag'), true);
        assert.equal(NStorage.getNumber('emptyStr', 7), 7);
        assert.deepEqual(NStorage.toObject(), { token: 'abc123', flag: 'oui', emptyStr: '' });

        NStorage.clear();
        NStorage.destroy();
    });
});
