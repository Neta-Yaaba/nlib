import { describe, it, assert } from '../index.js';
import { NActionRequest, NObject, NRequest } from '../../index.js';

describe('NActionRequest (requests/NActionRequest.js)', () => {
    it('hérite de NObject, expose request() et execute() redéfinissables', async () => {
        const ar = NActionRequest.create({ action: 'ping' });
        assert.equal(ar instanceof NObject, true);
        assert.equal(ar.action, 'ping');
        assert.equal(ar.request(), null);
        assert.equal(ar.sqlDb(), null);
        assert.equal(await ar.execute(), null);
        ar.action = '  refresh  ';
        assert.equal(ar.action, 'refresh');
        ar.action = 42;
        assert.equal(ar.action, '');

        const sqlDb = { execute: async () => ({ rows: [] }) };
        class CustomRequest extends NRequest {
            sqlDb() {
                return sqlDb;
            }
        }
        const reqManager = CustomRequest.create();
        class CustomActionRequest extends NActionRequest {
            request() {
                return reqManager;
            }
            async execute(req = {}) {
                return { action: req.action || this.action, value: req.value ?? null };
            }
        }

        const customAr = CustomActionRequest.create({ action: 'ping' });
        assert.equal(customAr.request(), reqManager);
        assert.equal(customAr.sqlDb(), sqlDb);
        assert.deepEqual(await customAr.execute(), { action: 'ping', value: null });
        assert.deepEqual(await customAr.execute({ action: 'sum', value: 10 }), { action: 'sum', value: 10 });

        let destroyed = false;
        customAr.on('beforeDestroy', () => {
            destroyed = true;
        });
        customAr.destroy();
        assert.equal(destroyed, true);
        assert.equal(customAr.action, '');

        ar.destroy();
        reqManager.destroy();
    });
});
