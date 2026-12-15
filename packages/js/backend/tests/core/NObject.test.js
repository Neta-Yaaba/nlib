import { describe, it, assert } from '../index.js';
import { NObject } from '../../index.js';

describe('NObject (core/NObject.js)', () => {
    it('instancie NObject et supporte l\'héritage et create()', () => {
        class CustomEntity extends NObject {}

        const obj = NObject.create();
        const sub = CustomEntity.create();
        const base = NObject.create();

        assert.equal(obj instanceof NObject, true);
        assert.equal(base instanceof NObject, true);
        assert.equal(sub instanceof CustomEntity, true);
        assert.equal(sub instanceof NObject, true);

        obj.destroy();
        base.destroy();
        sub.destroy();
    });

    it('passe options à init() via create(options) et neutralise un second appel à init()', () => {
        const calls = [];
        class ConfigurableEntity extends NObject {
            init(options) {
                super.init(options);
                calls.push(options);
            }
        }

        const entity = ConfigurableEntity.create({ mode: 'strict' });
        entity.init({ mode: 'ignored' });

        assert.deepEqual(calls, [{ mode: 'strict' }]);
        entity.destroy();
    });

    it('identifie les instances avec NObject.isNObject()', () => {
        class SubObject extends NObject {}

        const obj = NObject.create();
        const sub = SubObject.create();

        assert.equal(NObject.isNObject(obj), true);
        assert.equal(NObject.isNObject(sub), true);
        assert.equal(NObject.isNObject({}), false);
        assert.equal(NObject.isNObject(null), false);
        assert.equal(NObject.isNObject(undefined), false);
        assert.equal(NObject.isNObject(42), false);
        assert.equal(NObject.isNObject('NObject'), false);

        obj.destroy();
        sub.destroy();
    });

    it('retourne des valeurs par défaut sûres avant toute initialisation d\'événement', () => {
        const obj = NObject.create();
        const fn = () => {};

        assert.equal(obj.hasListener('ping', fn), false);
        assert.equal(obj.listenerCount('ping'), 0);
        assert.equal(obj.listenerCount(), 0);
        assert.deepEqual(obj.eventNames(), []);

        assert.equal(obj.emit('ping', { ok: true }), obj);
        assert.equal(obj.off('ping', fn), obj);
        assert.equal(obj.clearEvents(), obj);

        obj.destroy();
        assert.equal(obj.listenerCount(), 0);
    });

    it('délègue on(), emit(), off(), hasListener(), listenerCount(), eventNames() et clearEvents()', () => {
        const obj = NObject.create();
        const receivedA = [];
        const receivedB = [];
        const onPingA = (data) => receivedA.push(data);
        const onPingB = (data) => receivedB.push(data);
        const onDone = () => {};

        assert.equal(obj.on('ping', onPingA), obj);
        obj.on('ping', onPingB).on('done', onDone);

        assert.equal(obj.hasListener('ping', onPingA), true);
        assert.equal(obj.hasListener('ping', onPingB), true);
        assert.equal(obj.listenerCount('ping'), 2);
        assert.equal(obj.listenerCount('done'), 1);
        assert.equal(obj.listenerCount(), 3);
        assert.deepEqual(obj.eventNames(), ['ping', 'done']);

        assert.equal(obj.emit('ping', 1).emit('ping'), obj);
        assert.deepEqual(receivedA, [1, null]);
        assert.deepEqual(receivedB, [1, null]);

        assert.equal(obj.off('ping', onPingA), obj);
        assert.equal(obj.hasListener('ping', onPingA), false);
        assert.equal(obj.hasListener('ping', onPingB), true);
        assert.equal(obj.listenerCount('ping'), 1);

        obj.off('ping');
        assert.equal(obj.listenerCount('ping'), 0);
        assert.deepEqual(obj.eventNames(), ['done']);

        assert.equal(obj.clearEvents(), obj);
        assert.equal(obj.listenerCount(), 0);
        assert.deepEqual(obj.eventNames(), []);

        obj.destroy();
    });

    it('émet beforeDestroy et nettoie les écouteurs lors de destroy()', () => {
        class ManagedItem extends NObject {}
        const item = ManagedItem.create();
        const events = [];

        item.on('beforeDestroy', ({ target }) => {
            events.push(target === item);
        });

        item.destroy();
        assert.deepEqual(events, [true]);
        assert.equal(item.listenerCount(), 0);
        assert.deepEqual(item.eventNames(), []);

        item.destroy();
        assert.deepEqual(events, [true]);
    });

    it('gère setTimeout() avec annulation via cancel() et clear()', async () => {
        const obj = NObject.create();
        let executed = false;

        const timer = obj.setTimeout(() => { executed = true; }, 50);
        assert.equal(timer.active, true);
        timer.cancel();
        assert.equal(timer.active, false);

        const invalidDelayTimer = obj.setTimeout(() => {}, -10);
        assert.equal(invalidDelayTimer.delay, 0);
        invalidDelayTimer.clear();
        assert.equal(invalidDelayTimer.active, false);

        await new Promise((resolve) => setTimeout(resolve, 70));
        assert.equal(executed, false);
        obj.destroy();
    });
});
