import { describe, it, assert } from '../index.js';
import { NSW } from '../../index.js';

describe('NSW (worker/NSW.js)', () => {
    it('configure entryPoint, routes et active le mode Monkey Patch hors-ligne', async () => {
        NSW.destroy();
        NSW.configure({
            entryPoint: '/index.html',
            defaultStrategy: 'network-first'
        });

        assert.equal(NSW.entryPoint, '/index.html');
        assert.equal(NSW.mode, 'inactive');

        NSW.addRoute({
            match: '/api/mock-hello',
            strategy: 'cache-only'
        });

        const status = await NSW.enable({ forceMonkeyPatch: true, autoPrecache: false });
        assert.equal(status.ok, true);
        assert.equal(NSW.isMonkeyPatched, true);
        assert.equal(NSW.mode, 'monkey-patch');

        const response = await NSW.handleRequest('/api/mock-hello');
        assert.ok(response instanceof Response);

        await NSW.disable();
        assert.equal(NSW.isMonkeyPatched, false);
        assert.equal(NSW.isEnabled, false);
        assert.equal(typeof NSW.isNativeSupported, 'boolean');
        assert.equal(typeof NSW.isServiceWorkerScope, 'boolean');

        NSW.configure('{"defaultStrategy":"cache-first"}').clearRoutes();
        NSW.destroy();
        assert.equal(NSW.isEnabled, false);
        assert.equal(NSW.entryPoint, null);
    });
});
