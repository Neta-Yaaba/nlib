import { describe, it, assert } from '../index.js';
import { NSys } from '../../index.js';

describe('NSys (system/NSys.js)', () => {
    it('expose les métriques matérielles, mesure la durée et génère un snapshot', async () => {
        assert.ok(NSys.cpuCores >= 1);
        assert.equal(typeof NSys.arch, 'string');
        assert.ok(NSys.uptime() >= 0);
        assert.ok(NSys.hrtime() >= 0);
        assert.ok(NSys.screen && typeof NSys.screen.width === 'number');
        assert.ok(NSys.network && typeof NSys.network.online === 'boolean');

        const measured = await NSys.measure('double', async () => 21 * 2);
        assert.equal(measured.success, true);
        assert.equal(measured.result, 42);
        assert.equal(measured.label, 'double');
        assert.ok(measured.durationMs >= 0);

        const battery = await NSys.getBattery();
        if (battery !== null) {
            assert.equal(typeof battery.level, 'number');
            assert.equal(Number.isFinite(battery.chargingTime), true);
            assert.equal(Number.isFinite(battery.dischargingTime), true);
        }

        const quota = await NSys.getStorageQuota();
        assert.equal(typeof quota.usage, 'number');
        assert.equal(typeof quota.quota, 'number');

        const snapshot = await NSys.getSnapshot();
        assert.ok(snapshot && typeof snapshot === 'object');
        assert.equal(snapshot.cpuCores, NSys.cpuCores);
    });

    it('gère les cas d erreur de measure, presse-papiers, navigation, invokeNative et toJSON', async () => {
        assert.ok(NSys.uptime(true) >= 0);
        assert.equal(typeof NSys.memory.formattedUsed, 'string');
        assert.equal(NSys.deviceMemory === null || typeof NSys.deviceMemory === 'number', true);

        const failed = await NSys.measure('failTask', () => { throw new Error('Erreur test'); });
        assert.equal(failed.success, false);
        assert.equal(failed.code, 'ERR_MEASURE_EXECUTION');

        const invalidMeasure = await NSys.measure('invalidFn', null);
        assert.equal(invalidMeasure.success, false);
        assert.equal(invalidMeasure.code, 'ERR_MEASURE_EXECUTION');
        assert.equal(invalidMeasure.durationMs, 0);

        assert.equal(await NSys.copyToClipboard(''), false);
        assert.equal(await NSys.copyToClipboard(123), false);
        assert.equal(typeof await NSys.readFromClipboard(), 'string');

        assert.equal(NSys.openUrl('javascript:alert(1)'), null);
        assert.equal(NSys.openUrl(''), null);
        assert.equal(NSys.openUrl(null), null);
        NSys.setBrowserUrl('javascript:void(0)');
        NSys.pushBrowserUrl('');
        NSys.loadUrl(null);
        NSys.browserBack();

        const invalidNative = await NSys.invokeNative('');
        assert.equal(invalidNative.status, false);
        assert.equal(invalidNative.code, 'INVALID_PARAMS');
        assert.equal(invalidNative.data, null);
        assert.equal(typeof invalidNative.error, 'string');
        assert.equal(invalidNative.requestId, null);
        assert.equal(invalidNative.meta, null);

        const arrayNative = await NSys.invokeNative(['invalid']);
        assert.equal(arrayNative.status, false);
        assert.equal(arrayNative.code, 'INVALID_PARAMS');

        const noAppNative = await NSys.invokeNative({ type: ['app', 'ping'] });
        assert.equal(noAppNative.status, false);
        assert.equal(noAppNative.code, 'NO_APP');
        assert.equal(noAppNative.data, null);
        assert.equal(typeof noAppNative.error, 'string');
        assert.equal(noAppNative.requestId, null);
        assert.equal(noAppNative.meta, null);

        const json = NSys.toJSON();
        assert.equal(json.cpuCores, NSys.cpuCores);

        assert.equal(NSys.watchNetwork(true, null), NSys);
        assert.equal(NSys.watchNetwork(false), NSys);

        assert.equal(typeof NSys.getBrowserUrl(), 'string');
        const prevTitle = typeof document !== 'undefined' ? document.title : '';
        NSys.setBrowserTitle('NLib Test Title');
        if (typeof document !== 'undefined') {
            assert.equal(document.title, 'NLib Test Title');
            NSys.setBrowserTitle(0);
            assert.equal(document.title, '0');
            NSys.setBrowserTitle(prevTitle);
        }
        assert.equal(await NSys.share(null), false);
        assert.equal(typeof await NSys.share({}), 'boolean');
    });
});
