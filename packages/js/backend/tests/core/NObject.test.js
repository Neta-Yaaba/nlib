import { describe, it, assert } from '../index.js';
import { NObject, NEvent } from '../../index.js';

describe('NObject (core/NObject.js)', () => {
    it('instancie NObject et expose className, isDestroyed et event', () => {
        class CustomEntity extends NObject {}

        const obj = new NObject();
        const sub = new CustomEntity();

        assert.equal(obj instanceof NObject, true);
        assert.equal(obj.className, 'NObject');
        assert.equal(obj.isDestroyed, false);
        assert.ok(obj.event instanceof NEvent);
        assert.equal(obj.event, obj.event);

        assert.equal(sub.className, 'CustomEntity');
        assert.equal(sub.isDestroyed, false);

        obj.destroy();
        sub.destroy();
    });

    it('crée des instances via create() et retourne null si le constructeur échoue', () => {
        class ValidService extends NObject {
            constructor(options = {}) {
                super(options);
                this.name = options.name ?? 'default';
            }
        }

        class FailingService extends NObject {
            constructor() {
                super();
                throw new Error('Échec volontaire');
            }
        }

        const base = NObject.create();
        const service = ValidService.create({ name: 'auth' });
        const failed = FailingService.create();

        assert.equal(base instanceof NObject, true);
        assert.equal(service instanceof ValidService, true);
        assert.equal(service instanceof NObject, true);
        assert.equal(service.name, 'auth');
        assert.equal(failed, null);

        base.destroy();
        service.destroy();
    });

    it('identifie les instances avec NObject.isNObject()', () => {
        class SubObject extends NObject {}

        const obj = new NObject();
        const sub = new SubObject();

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
        const obj = new NObject();
        const fn = () => {};

        assert.equal(obj.hasListener('ping', fn), false);
        assert.equal(obj.listenerCount('ping'), 0);
        assert.equal(obj.listenerCount(), 0);
        assert.deepEqual(obj.eventNames(), []);

        assert.equal(obj.emit('ping', { ok: true }), obj);
        assert.equal(obj.off('ping', fn), obj);
        assert.equal(obj.clearEvents(), obj);

        obj.destroy();
        assert.equal(obj.isDestroyed, true);
    });

    it('délègue on(), emit(), off(), hasListener(), listenerCount(), eventNames() et clearEvents()', () => {
        const obj = new NObject();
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

    it('émet beforeDestroy, nettoie les écouteurs et reste idempotent lors de destroy()', () => {
        class ManagedItem extends NObject {}
        const item = ManagedItem.create();
        const events = [];

        item.on('beforeDestroy', ({ target }) => {
            events.push(target === item ? target.className : 'invalid');
        });

        item.destroy();
        assert.deepEqual(events, ['ManagedItem']);
        assert.equal(item.isDestroyed, true);
        assert.equal(item.listenerCount(), 0);
        assert.deepEqual(item.eventNames(), []);

        item.destroy();
        assert.deepEqual(events, ['ManagedItem']);
        assert.equal(item.isDestroyed, true);
    });

    it('marque isDestroyed à true même si un écouteur beforeDestroy lève une erreur', () => {
        const obj = new NObject();
        obj.on('beforeDestroy', () => {
            throw new Error('Erreur dans beforeDestroy');
        });

        obj.destroy();
        assert.equal(obj.isDestroyed, true);
    });

    it('retourne la représentation textuelle avec toString()', () => {
        class Gestionnaire extends NObject {}

        const base = new NObject();
        const custom = new Gestionnaire();

        assert.equal(base.toString(), '[NObject]');
        assert.equal(custom.toString(), '[Gestionnaire]');
        assert.equal(`Actif : ${custom}`, 'Actif : [Gestionnaire]');

        base.destroy();
        custom.destroy();
    });
});
