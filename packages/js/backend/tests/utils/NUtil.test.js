import { describe, it, assert } from '../index.js';
import { NUtil } from '../../index.js';

describe('NUtil (utils/NUtil.js)', () => {
    it('génère et valide des identifiants uuid et uid', () => {
        const id = NUtil.uuid();
        assert.equal(id.length, 36);
        assert.equal(NUtil.isUuid(id), true);
        assert.equal(NUtil.isUuid('not-a-uuid'), false);
        assert.equal(NUtil.isUuid(123), false);

        const uid = NUtil.uid('usr_', 6);
        assert.equal(uid.startsWith('usr_'), true);
        assert.equal(typeof NUtil.uid(), 'string');
    });

    it('inspecte les types et convertit les booléens', () => {
        assert.equal(NUtil.getType([]), 'array');
        assert.equal(NUtil.getType(null), 'null');
        assert.equal(NUtil.getType(undefined), 'undefined');
        assert.equal(NUtil.getType(new Date()), 'date');
        assert.equal(NUtil.getType({ a: 1 }), 'object');

        assert.equal(NUtil.isDefined(0), true);
        assert.equal(NUtil.isDefined(null), false);
        assert.equal(NUtil.isDefined(undefined), false);

        assert.equal(NUtil.isEmpty('   '), true);
        assert.equal(NUtil.isEmpty([]), true);
        assert.equal(NUtil.isEmpty({}), true);
        assert.equal(NUtil.isEmpty(new Map()), true);
        assert.equal(NUtil.isEmpty(new Set()), true);
        assert.equal(NUtil.isEmpty(NaN), true);
        assert.equal(NUtil.isEmpty([1]), false);
        assert.equal(NUtil.isEmpty(0), false);

        assert.equal(NUtil.isBoolean(false), true);
        assert.equal(NUtil.isBoolean('false'), false);
        assert.equal(NUtil.toBoolean('oui'), true);
        assert.equal(NUtil.toBoolean('0'), false);
        assert.equal(NUtil.toBoolean('inconnu', true), true);

        assert.equal(NUtil.isFunction(() => {}), true);
        assert.equal(NUtil.isFunction({}), false);
        assert.equal(NUtil.isPromise(Promise.resolve(1)), true);
        assert.equal(NUtil.isPromise(42), false);
    });

    it('gère setTimeout, clearTimeout, sleep, debounce et throttle', async () => {
        let executed = false;
        const timer = NUtil.setTimeout(() => { executed = true; }, 50);
        assert.equal(timer.active, true);
        assert.equal(NUtil.clearTimeout(timer), true);
        assert.equal(timer.active, false);
        await NUtil.sleep(70);
        assert.equal(executed, false);

        const invalidDateTimer = NUtil.setTimeout(() => {}, new Date('invalid'));
        assert.equal(Number.isFinite(invalidDateTimer.delay), true);
        NUtil.clearTimeout(invalidDateTimer.id);

        let debouncedCount = 0;
        const debounced = NUtil.debounce(() => { debouncedCount += 1; }, 20);
        debounced();
        debounced.cancel();
        await NUtil.sleep(30);
        assert.equal(debouncedCount, 0);

        const safeDebounce = NUtil.debounce(null, 20);
        safeDebounce();
        safeDebounce.cancel();

        let throttledCount = 0;
        const throttled = NUtil.throttle(() => { throttledCount += 1; }, 100);
        throttled();
        throttled();
        assert.equal(throttledCount, 1);

        const safeThrottle = NUtil.throttle('not-fn', 100);
        assert.equal(safeThrottle(), undefined);
    });

    it('gère retry avec options objet ou JSON et fallback', async () => {
        let attempts = 0;
        const result = await NUtil.retry(async (attempt) => {
            attempts = attempt;
            if (attempt < 2) throw new Error('Retry me');
            return 'success';
        }, { attempts: 3, delayMs: 10, exponential: false });

        assert.equal(result, 'success');
        assert.equal(attempts, 2);

        const failedFallback = await NUtil.retry(async () => {
            throw new Error('Always fails');
        }, '{"attempts":2,"delayMs":5,"fallback":"repli"}');
        assert.equal(failedFallback, 'repli');

        const invalidFn = await NUtil.retry(null, '{"fallback":"ok"}');
        assert.equal(invalidFn, 'ok');
    });
});
