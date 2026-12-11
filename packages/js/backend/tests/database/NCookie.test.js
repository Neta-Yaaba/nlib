import { describe, it, assert } from '../index.js';
import { NCookie } from '../../index.js';

describe('NCookie (database/NCookie.js)', () => {
    it('gère les cookies en mode repli mémoire hors navigateur', () => {
        NCookie.destroy();

        assert.equal(NCookie.driver, 'memory');
        assert.equal(NCookie.isAvailable, false);

        assert.equal(NCookie.set('locale', 'fr'), true);
        assert.equal(NCookie.set('count', 42), true);
        assert.equal(NCookie.set('dark', true), true);
        assert.equal(NCookie.set('flag', 'oui'), true);
        assert.equal(NCookie.set('prefs', { theme: 'dark', compact: false }), true);
        assert.equal(NCookie.set('ids', [1, 2, 3]), true);
        assert.equal(NCookie.set('   ', 'invalid'), false);
        assert.equal(NCookie.set('__proto__', 'ignored'), true);

        assert.equal(NCookie.has('locale'), true);
        assert.equal(NCookie.has('absent'), false);
        assert.equal(NCookie.getString('locale'), 'fr');
        assert.equal(NCookie.getNumber('count'), 42);
        assert.equal(NCookie.getBoolean('dark'), true);
        assert.equal(NCookie.getBoolean('flag'), true);
        assert.deepEqual(NCookie.getJson('prefs'), { theme: 'dark', compact: false });
        assert.deepEqual(NCookie.getArray('ids'), [1, 2, 3]);
        assert.equal(NCookie.get('absent', 'fallback'), 'fallback');

        assert.equal(NCookie.length, 7);
        assert.deepEqual(NCookie.toObject(), {
            locale: 'fr',
            count: 42,
            dark: true,
            flag: 'oui',
            prefs: { theme: 'dark', compact: false },
            ids: [1, 2, 3]
        });

        assert.equal(NCookie.remove('locale'), true);
        assert.equal(NCookie.has('locale'), false);

        // Expiration en mode mémoire (maxAge <= 0, expires passée) et préservation des grands entiers
        assert.equal(NCookie.set('expired_zero', 'v', { maxAge: 0 }), true);
        assert.equal(NCookie.has('expired_zero'), false);
        assert.equal(NCookie.set('expired_past', 'v', { expires: new Date(Date.now() - 1000) }), true);
        assert.equal(NCookie.has('expired_past'), false);
        assert.equal(NCookie.set('valid_ttl', 'ok', { maxAge: 60 }), true);
        assert.equal(NCookie.getString('valid_ttl'), 'ok');
        assert.equal(NCookie.set('big_id', '12345678901234567890'), true);
        assert.equal(NCookie.get('big_id'), '12345678901234567890');

        assert.equal(NCookie.clear(), true);
        assert.equal(NCookie.length, 0);

        NCookie.destroy();
    });

    it('gère document.cookie et les attributs (Max-Age, Path, Domain, SameSite, Secure)', () => {
        const hadDocument = Object.prototype.hasOwnProperty.call(globalThis, 'document');
        const prevDocument = globalThis.document;
        const jar = new Map();
        const writes = [];

        globalThis.document = {
            get cookie() {
                return Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
            },
            set cookie(str) {
                writes.push(str);
                const segments = String(str).split(';').map((s) => s.trim());
                const [pair, ...attrs] = segments;
                const eq = pair.indexOf('=');
                if (eq === -1) return;
                const k = pair.slice(0, eq);
                const v = pair.slice(eq + 1);
                const isExpired = attrs.some((a) => a.toLowerCase() === 'max-age=0');
                if (isExpired) {
                    jar.delete(k);
                } else {
                    jar.set(k, v);
                }
            }
        };

        try {
            assert.equal(NCookie.isAvailable, true);
            assert.equal(NCookie.driver, 'cookie');

            assert.equal(NCookie.set('token', 'abc 123', { days: 2, path: '/app', sameSite: 'None' }), true);
            const lastWrite = writes.at(-1);
            assert.ok(lastWrite.includes('Max-Age=172800'));
            assert.ok(lastWrite.includes('Path=/app'));
            assert.ok(lastWrite.includes('SameSite=None'));
            assert.ok(lastWrite.includes('Secure'));

            assert.equal(NCookie.set('invalidExp', 'x', { expires: new Date('invalid') }), true);
            assert.equal(writes.at(-1).includes('Invalid Date'), false);

            assert.equal(NCookie.set('validExp', 'y', { expires: new Date(Date.now() + 60000) }), true);
            assert.ok(writes.at(-1).includes('Expires='));

            assert.equal(NCookie.getString('token'), 'abc 123');
            assert.equal(NCookie.has('token'), true);

            NCookie.set('meta', { ok: true }, { maxAge: 60 });
            assert.deepEqual(NCookie.getJson('meta'), { ok: true });
            assert.equal(NCookie.length, 4);

            assert.equal(NCookie.remove('token', { path: '/app' }), true);
            assert.equal(NCookie.has('token'), false);

            // Nettoyage des séparateurs dans Path/Domain
            assert.equal(NCookie.set('safe', '1', { path: '/app; Secure', domain: 'example.com\r\n;evil' }), true);
            assert.ok(writes.at(-1).includes('Path=/app Secure'));
            assert.ok(writes.at(-1).includes('Domain=example.comevil'));

            NCookie.clear();
            assert.equal(NCookie.length, 0);

            // Priorité RFC 6265 (première occurrence conservée en cas de doublon)
            globalThis.document = {
                get cookie() {
                    return 'dup=specific; dup=general';
                },
                set cookie(_v) {}
            };
            assert.equal(NCookie.getString('dup'), 'specific');
        } finally {
            if (hadDocument) {
                globalThis.document = prevDocument;
            } else {
                delete globalThis.document;
            }
            NCookie.destroy();
        }
    });
});
