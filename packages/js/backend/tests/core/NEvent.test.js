import { describe, it, assert } from '../index.js';
import { NEvent } from '../../index.js';

describe('NEvent (core/NEvent.js)', () => {
    it('enregistre, compte et déclenche des écouteurs avec on / emit / off', () => {
        const bus = NEvent.create();
        assert.equal(bus.listenerCount(), 0);

        const received = [];
        const handler = (val) => received.push(val);

        bus.on('ping', handler);
        assert.equal(bus.has('ping'), true);
        assert.equal(bus.has('ping', handler), true);
        assert.equal(bus.listenerCount('ping'), 1);
        assert.deepEqual(bus.eventNames(), ['ping']);

        bus.emit('ping', 42);
        bus.emit('ping', 99);
        assert.deepEqual(received, [42, 99]);

        bus.off('ping', handler);
        assert.equal(bus.has('ping'), false);
        assert.equal(bus.listenerCount(), 0);
    });

    it('supporte clear()', () => {
        const bus = NEvent.create();
        bus.on('tmp', () => {});
        assert.equal(bus.listenerCount(), 1);
        bus.clear();
        assert.equal(bus.listenerCount(), 0);
    });

    it('gère NEvent.create(), NEvent.isNEvent(), listenerCount() global, eventNames() et has(event, cb)', () => {
        const bus = NEvent.create();
        assert.equal(NEvent.isNEvent(bus), true);
        assert.equal(NEvent.isNEvent({}), false);
        assert.equal(NEvent.isNEvent(null), false);

        const fnA = () => {};
        const fnB = () => {};

        bus.on('login', fnA).on('logout', fnB);
        assert.equal(bus.listenerCount(), 2);
        assert.equal(bus.has('login', fnA), true);
        assert.equal(bus.has('login', fnB), false);
        assert.deepEqual(bus.eventNames(), ['login', 'logout']);

        bus.off('login');
        assert.equal(bus.has('login'), false);
        assert.equal(bus.listenerCount(), 1);
    });

    it('isole les erreurs des écouteurs et ignore les arguments invalides', () => {
        const bus = NEvent.create();
        let secondCalled = false;

        bus.on('', () => {});
        bus.on('valid', null);
        assert.equal(bus.listenerCount(), 0);

        bus.on('boom', () => { throw new Error('échec écouteur'); });
        bus.on('boom', () => { secondCalled = true; });
        bus.emit('boom');
        assert.equal(secondCalled, true);
    });
});
