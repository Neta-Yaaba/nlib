import { describe, it, assert } from '../index.js';
import { NActionRequest, NObject, NRequest } from '../../index.js';

describe('NActionRequest (requests/NActionRequest.js)', () => {
    it('hérite de NObject, expose request() et execute() redéfinissables', async () => {
        const ar = new NActionRequest({ action: 'ping' });
        assert.equal(ar instanceof NObject, true);
        assert.equal(ar.action, 'ping');
        assert.equal(ar.request(), null);
        assert.equal(await ar.execute(), null);

        const reqManager = new NRequest();
        class CustomActionRequest extends NActionRequest {
            request() {
                return reqManager;
            }
            async execute(req = {}) {
                return { action: req.action || this.action, value: req.value ?? null };
            }
        }

        const customAr = new CustomActionRequest({ action: 'ping' });
        assert.equal(customAr.request(), reqManager);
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
