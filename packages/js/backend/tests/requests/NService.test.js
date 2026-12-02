import { describe, it, assert } from '../index.js';
import { NService } from '../../index.js';

describe('NService (requests/NService.js)', () => {
    it('configure lastId (int), persiste dans IndexedDB sans chiffrement et sélectionne un seul driver', async () => {
        NService.destroy();
        NService.configure({
            id: 'sync_events',
            url: 'https://api.nlib.dev/events',
            lastId: 10,
            persistLastId: true,
            pollingInterval: 2000
        });

        assert.equal(NService.serviceId, 'sync_events');
        assert.equal(NService.url, 'https://api.nlib.dev/events');
        assert.equal(NService.lastId, 10);
        assert.equal(NService.isRunning, false);
        assert.equal(NService.activeDriver, null);
        assert.equal(['native', 'websocket', 'sse', 'polling'].includes(NService.driver), true);

        await NService.saveLastId(25);
        assert.equal(NService.lastId, 25);

        const loaded = await NService.loadLastId();
        assert.equal(loaded, 25);

        await NService.resetLastId(0);
        assert.equal(NService.lastId, 0);

        assert.equal(typeof NService.refreshId, 'function');
        assert.equal(typeof NService.fetchId, 'function');
        assert.equal(NService.pollingInterval, 2000);
        assert.equal(typeof NService.isNativeAvailable, 'boolean');
        assert.equal(typeof NService.isWebSocketAvailable, 'boolean');
        assert.equal(typeof NService.isSseAvailable, 'boolean');
        assert.equal(typeof NService.isPollingAvailable, 'boolean');

        NService.configure('{"pollingInterval":3000}');
        assert.equal(NService.pollingInterval, 3000);

        const fn = () => {};
        NService.on('id', fn).off('id', fn);

        NService.destroy();
        assert.equal(NService.isRunning, false);
        assert.equal(NService.serviceId, 'default');
    });
});
