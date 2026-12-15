import { describe, it, assert } from '../index.js';
import { NUrl } from '../../index.js';

describe('NUrl (utils/NUrl.js)', () => {
    it('valide les URLs avec options objet ou JSON et vérifie les protocoles', () => {
        assert.equal(NUrl.isValid('https://api.nlib.dev/v1/items?page=2'), true);
        assert.equal(NUrl.isValid('/api/users'), false);
        assert.equal(NUrl.isValid('/api/users', { allowRelative: true }), true);
        assert.equal(NUrl.isValid('ws://localhost:8080', '{"allowedProtocols":[null,"","ws"]}'), true);
        assert.equal(NUrl.isValid('http://intranet', { requireTld: false }), true);
        assert.equal(NUrl.isValid('http://intranet', { requireTld: true }), false);
        assert.equal(NUrl.isValid('http://[2001:db8::1]'), true);
        assert.equal(NUrl.isValid('https://nlib.dev', { allowedProtocols: [] }), false);
        assert.equal(NUrl.isValid('users/42', { allowRelative: true }), true);
        assert.equal(NUrl.isValid('users', { allowRelative: true }), true);
        assert.equal(NUrl.isValid('//nlib.dev/users', { allowRelative: true }), false);

        assert.equal(NUrl.isHttps('https://nlib.dev'), true);
        assert.equal(NUrl.isHttps('wss://nlib.dev'), true);
        assert.equal(NUrl.isHttps('http://nlib.dev'), false);
        assert.equal(NUrl.isAbsolute('https://nlib.dev/a'), true);
        assert.equal(NUrl.isAbsolute('mailto:user@example.com'), true);
        assert.equal(NUrl.isRelative('/api/users'), true);
        assert.equal(NUrl.isRelative('users'), true);
        assert.equal(NUrl.isRelative('mailto:user@example.com'), false);
        assert.equal(NUrl.isSameOrigin('https://nlib.dev/a', 'https://nlib.dev/b'), true);
        assert.equal(NUrl.isSameOrigin('data:text/plain,a', 'data:text/plain,b'), false);
    });

    it('analyse les URLs et gère les paramètres de requête', () => {
        const parsed = NUrl.parse('https://api.nlib.dev:8443/v1/users?role=admin#top');
        assert.equal(parsed.protocol, 'https');
        assert.equal(parsed.hostname, 'api.nlib.dev');
        assert.equal(parsed.port, '8443');
        assert.equal(parsed.hash, 'top');
        assert.deepEqual(parsed.query, { role: 'admin' });

        assert.equal(NUrl.getProtocol('https://nlib.dev'), 'https');
        assert.equal(NUrl.getDomain('https://www.nlib.dev/docs', true), 'nlib.dev');
        assert.equal(NUrl.getPath('https://nlib.dev/v1/users?id=10'), '/v1/users');
        assert.deepEqual(NUrl.getPathSegments('https://nlib.dev/v1/%E0%A4%A/items/'), ['v1', '%E0%A4%A', 'items']);
        assert.equal(NUrl.getHash('https://nlib.dev/#top'), 'top');

        assert.deepEqual(NUrl.parseQueryString('?tag=js&tag=php'), { tag: ['js', 'php'] });
        assert.deepEqual(NUrl.parseQueryString('?__proto__=polluted&constructor=x&ok=1'), { ok: '1' });
        assert.deepEqual(NUrl.parseQueryString('users/42'), {});
        assert.equal(NUrl.parse('users/42')?.pathname, '/users/42');
        assert.equal(NUrl.stringifyQueryParams('{"a":1,"b":"ok"}', true), '?a=1&b=ok');
        assert.equal(NUrl.getQueryParam('https://nlib.dev/items?id=42', 'id'), '42');
        assert.equal(NUrl.setQueryParams('https://nlib.dev?a=1', '{"b":2}'), 'https://nlib.dev/?a=1&b=2');
        assert.equal(NUrl.removeQueryParams('https://nlib.dev/v1?page=2&active=true', 'active'), 'https://nlib.dev/v1?page=2');
    });

    it('construit, joint et normalise les URLs', () => {
        const built = NUrl.build({
            base: 'https://api.nlib.dev',
            path: ['v1', 'items'],
            query: { page: 2, active: true },
            hash: 'top'
        });
        assert.equal(built, 'https://api.nlib.dev/v1/items?page=2&active=true#top');
        assert.equal(NUrl.build('{"protocol":"http","hostname":"localhost","port":8080,"path":"/health"}'), 'http://localhost:8080/health');
        assert.equal(NUrl.build({ hostname: 'nlib.dev', protocol: 42 }), '');

        assert.equal(NUrl.join('https://nlib.dev/', '/v1/', '/items'), 'https://nlib.dev/v1/items');
        assert.equal(NUrl.join('file:///C:/dir/', '/sub'), 'file:///C:/dir/sub');
        assert.equal(NUrl.build({ base: 'https://nlib.dev', hash: '#' }), 'https://nlib.dev');
        assert.equal(NUrl.normalize('https://nlib.dev/page/?b=2&a=1#top', '{"stripQuery":true,"stripHash":true}'), 'https://nlib.dev/page');
        assert.equal(NUrl.equals('https://nlib.dev/a?b=2&a=1', 'https://nlib.dev/a/?a=1&b=2', { sortQuery: true, stripTrailingSlash: true }), true);
    });

    it('encode, décode (RFC 3986, Base64URL) et obfusque les identifiants', () => {
        assert.equal(NUrl.encode("l'été (2026)"), 'l%27%C3%A9t%C3%A9%20%282026%29');
        assert.equal(NUrl.encode('\uD800'), '');
        assert.equal(NUrl.decode('Bonjour+le+monde'), 'Bonjour le monde');

        const b64u = NUrl.encodeBase64Url('NLib+Test/1');
        assert.equal(NUrl.decodeBase64Url(b64u), 'NLib+Test/1');
        assert.equal(NUrl.decodeBase64Url('***invalide***'), '');

        const token = NUrl.encodeId(12345, 'mon-sel');
        assert.equal(typeof token, 'string');
        assert.equal(NUrl.decodeId(token, 'mon-sel', true), 12345);
        assert.equal(NUrl.decodeId(token, 'mauvais-sel', true), null);
        assert.equal(NUrl.decodeId(NUrl.encodeId('   ', 'mon-sel'), 'mon-sel', true), null);
    });
});
