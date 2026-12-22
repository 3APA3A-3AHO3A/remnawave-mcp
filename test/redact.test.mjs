import test from 'node:test';
import assert from 'node:assert/strict';
import { PartError, Privacy } from '../dist/redact.js';
import { SECRETS, PII, user, configProfile, snippets, template, history, assertNoLeak } from './helpers.mjs';

const all = (o) => Object.values(o);

test('strict: no secrets and no personal data in a user object', () => {
    const out = JSON.stringify(new Privacy('strict').apply({ users: [user()] }));
    assertNoLeak(assert, out, [...all(SECRETS), PII.username, PII.email, PII.telegramId, PII.description]);
    assert.match(out, /user~[0-9a-f]{6}/);
    assert.match(out, /"id":5/);
    assert.match(out, /"tag":"VIP"/);
});

test('strict: config profiles hide keys, shortIds and passwords but keep geoip rules and public key', () => {
    const out = JSON.stringify(new Privacy('strict').apply(configProfile()));
    assertNoLeak(assert, out, [SECRETS.privateKey, SECRETS.shortId, SECRETS.realityPassword, SECRETS.salamander]);
    assert.ok(out.includes('geoip:private') && out.includes('geoip:telegram'));
    assert.ok(out.includes('PUBLIC_OK'));
    assert.ok(out.includes('"shortIds":["","[hidden]"]'));
});

test('snippets: cascade UUIDs, shortId and Hysteria auth are hidden, routing stays readable', () => {
    for (const mode of ['strict', 'basic']) {
        const out = JSON.stringify(new Privacy(mode).apply(snippets()));
        assertNoLeak(assert, out, [SECRETS.cascadeUuid, SECRETS.extUuid, SECRETS.shortId, SECRETS.hysteriaAuth, SECRETS.realityPassword]);
        assert.ok(out.includes('"tag":"outbound-ru-1"') && out.includes('"flow":"xtls-rprx-vision"'));
        assert.ok(out.includes('"selector":["outbound-ru"]') && out.includes('PUBLIC_OK'));
    }
});

test('templates: SOCKS auth mode is not treated as a secret', () => {
    const out = JSON.stringify(new Privacy('strict').apply(template()));
    assert.ok(out.includes('"auth":"noauth"'));
});

test('strict: IPs and device IDs in user agents become pseudonyms, equal values → equal pseudonyms', () => {
    const p = new Privacy('strict');
    const out = p.apply(history());
    const s = JSON.stringify(out);
    assertNoLeak(assert, s, [PII.ip, PII.uaDevice, '198.51.100.2']);
    assert.match(out.records[0].userAgent, /^Happ\/4\.4\.1\/Android\/hwid~[0-9a-f]{6}$/);
    assert.equal(p.apply({ ip: PII.ip }).ip, out.records[0].requestIp);
});

test('strict: pseudonyms passed back are restored locally', () => {
    const p = new Privacy('strict');
    const token = p.apply(user()).username;
    assert.deepEqual(p.restore({ username: token, n: 1, list: [token] }), { username: PII.username, n: 1, list: [PII.username] });
});

test('basic: secrets hidden, personal data visible', () => {
    const out = JSON.stringify(new Privacy('basic').apply(user()));
    assertNoLeak(assert, out, [SECRETS.vlessUuid, SECRETS.trojan, SECRETS.ss, SECRETS.shortUuid, SECRETS.subUrl]);
    assert.ok(out.includes(PII.username) && out.includes(PII.email));
});

test('off: raw data', () => {
    const out = JSON.stringify(new Privacy('off').apply(user()));
    assert.ok(out.includes(SECRETS.vlessUuid) && out.includes(PII.username));
});

test('connection links and node secret keys are hidden anywhere', () => {
    const out = JSON.stringify(
        new Privacy('basic').apply({ links: [SECRETS.link], ssConfLinks: { a: 'ss://x' }, note: `use ${SECRETS.link} now`, secretKey: SECRETS.secretKey }),
    );
    assertNoLeak(assert, out, [SECRETS.vlessUuid, SECRETS.secretKey, 'ss://x']);
});

test('error texts: links, IPs, e-mails and known values are scrubbed', () => {
    const p = new Privacy('strict');
    p.apply(user()); // makes the username known
    const msg = p.text(`User ${PII.username} (${PII.email}) from ${PII.ip} failed: ${SECRETS.link}`);
    assertNoLeak(assert, msg, [PII.username, PII.email, PII.ip, SECRETS.vlessUuid]);
});

test('strict: computer names in HWID device models become pseudonyms, phones stay as is', () => {
    const p = new Privacy('strict');
    const out = p.apply({ devices: [
        { hwid: 'h1', platform: 'Windows', deviceModel: 'DESKTOP-QQNA3B4_x86_64' },
        { hwid: 'h2', platform: 'iOS', deviceModel: 'iPhone 15 Pro Max' },
        { hwid: 'h3', platform: 'Linux', deviceModel: 'ivan-thinkpad' },
    ] });
    const s = JSON.stringify(out);
    assertNoLeak(assert, s, ['QQNA3B4', 'ivan-thinkpad']);
    assert.match(out.devices[0].deviceModel, /^host~[0-9a-f]{6}_x86_64$/);
    assert.equal(out.devices[1].deviceModel, 'iPhone 15 Pro Max');
    assert.equal(new Privacy('basic').apply({ hwid: 'h', platform: 'Windows', deviceModel: 'DESKTOP-X' }).deviceModel, 'DESKTOP-X');
});

test('subscription responses: shortUuid and subscription URL are hidden outside user objects too', () => {
    for (const mode of ['strict', 'basic']) {
        const out = JSON.stringify(new Privacy(mode).apply({
            isFound: true,
            user: { shortUuid: SECRETS.shortUuid, username: PII.username, expiresAt: '2026-10-01', userStatus: 'ACTIVE' },
            links: [SECRETS.link],
            subscriptionUrl: SECRETS.subUrl,
        }));
        assertNoLeak(assert, out, [SECRETS.shortUuid, SECRETS.subUrl, SECRETS.vlessUuid]);
        if (mode === 'strict') assertNoLeak(assert, out, [PII.username]);
    }
});

test('credentials inside URLs (node proxyUrl) are hidden, host stays readable', () => {
    const out = new Privacy('basic').apply({ proxyUrl: 'socks5://admin:S3cretPass@10.0.0.5:1080' });
    assert.equal(out.proxyUrl, 'socks5://[hidden]@10.0.0.5:1080');
    assert.ok(!new Privacy('strict').text('proxy socks5://admin:S3cretPass@host failed').includes('S3cretPass'));
});

test('IP with a port (torrent report source) gets the same pseudonym as the bare IP', () => {
    const p = new Privacy('strict');
    const out = p.apply({ report: { xrayReport: { email: '5', network: 'tcp', source: `${PII.ip}:5555`, destination: 'tcp:tracker.example.com:80', inboundTag: 'VLESS', outboundTag: 'TORRENT', ts: 1 }, actionReport: { ip: PII.ip } } });
    assert.equal(out.report.xrayReport.source, `${out.report.actionReport.ip}:5555`);
    assert.ok(!JSON.stringify(out).includes(PII.ip));
    assert.equal(p.apply({ source: 'xray' }).source, 'xray');
});

test('IPv6 in error texts is scrubbed, times are not', () => {
    const t = new Privacy('strict').text('client 2001:db8::7 failed at 12:30:45');
    assert.ok(!t.includes('2001:db8::7'));
    assert.ok(t.includes('12:30:45'));
});

test('any *Token key is a secret, counters like "tokens" are not', () => {
    const out = new Privacy('basic').apply({ config: { botToken: 'BOT_SECRET_1', apiToken: 'API_SECRET_2', tokens: 3 } });
    assertNoLeak(assert, JSON.stringify(out), ['BOT_SECRET_1', 'API_SECRET_2']);
    assert.equal(out.config.tokens, 3);
});

test('pseudonym collision: two values never share a pseudonym and each is restored correctly', async () => {
    const { createHmac } = await import('node:crypto');
    const salt = 'collision-test';
    const seen = new Map();
    let pair;
    for (let i = 0; !pair && i < 200000; i++) {
        const v = `user${i}`;
        const h = createHmac('sha256', Buffer.from(salt)).update(v).digest('hex').slice(0, 6);
        if (seen.has(h)) pair = [seen.get(h), v];
        else seen.set(h, v);
    }
    assert.ok(pair, 'no collision found');
    const p = new Privacy('strict', salt);
    const a = p.apply({ username: pair[0] }).username;
    const b = p.apply({ username: pair[1] }).username;
    assert.notEqual(a, b);
    assert.equal(p.apply({ username: pair[0] }).username, a);
    assert.equal(p.restore(a), pair[0]);
    assert.equal(p.restore(b), pair[1]);
});

test('host mappers: credentials written by "set" are hidden, other operations stay readable', () => {
    const cred = '8b07c180-0000-4000-8000-000000000001';
    const host = {
        remark: 'LTE 3',
        mapper: {
            base64: [{ op: 'set', to: '$link.password', value: cred }, { op: 'set', to: 'fp', value: 'chrome' }],
            mihomo: [{ op: 'set', to: 'uuid', value: cred }, { op: 'set', to: 'password', value: cred }],
            xrayJson: [
                { op: 'set', to: 'settings.vnext.0.users.0.id', value: cred },
                { op: 'set', to: 'streamSettings.hysteriaSettings.auth', value: cred },
                { op: 'set', to: 'streamSettings.tlsSettings.enableSessionResumption', value: true },
                { op: 'copy', from: 'streamSettings.realitySettings.serverNames.0', to: 'sni' },
                { op: 'unset', to: 'mux' },
            ],
            singbox: [{ op: 'set', to: 'tls.reality.short_id', value: cred }],
        },
    };
    for (const mode of ['strict', 'basic']) {
        const out = JSON.stringify(new Privacy(mode).apply([host]));
        assertNoLeak(assert, out, [cred]);
        assert.equal((out.match(/\[hidden\]/g) || []).length, 6, out);
        assert.ok(out.includes('"value":"chrome"') && out.includes('"value":true'));
        assert.ok(out.includes('"from":"streamSettings.realitySettings.serverNames.0"') && out.includes('"to":"mux"'));
    }
    assert.ok(JSON.stringify(new Privacy('off').apply(host)).includes(cred), 'privacy off shows the raw value');
});

test('strict: client IPv6 in every form is pseudonymized, the same client keeps one pseudonym', () => {
    const p = new Privacy('strict');
    const forms = {
        plain: '2a02:6b8:c00:1::abcd',
        upper: '2A02:6B8:C00:1::ABCD',
        bracketPort: '[2a02:6b8:c00:1::abcd]:51234',
        full: '2001:0db8:0000:0000:0000:ff00:0042:8329',
        noLetters: '2001:0:0:0:0:0:0:1',
        zone: 'fe80::1%eth0',
        cidr: '2a02:6b8::/32',
        mapped: '::ffff:203.0.113.5',
        withProto: 'tcp:[2a02:6b8:c00:1::abcd]:443',
        unbracketedPort: '2a00:1450:4010:c05::8a:51234',
    };
    for (const [name, ip] of Object.entries(forms)) {
        for (const key of ['ip', 'requestIp', 'source']) {
            const out = JSON.stringify(p.apply({ [key]: ip }));
            assert.match(out, /ip~[0-9a-f]{6}/, `${name} in ${key}: ${out}`);
            for (const part of ['2a02', '6b8', 'abcd', '0db8', 'ff00', '8329', 'fe80', 'eth0', '203.0.113', '1450', 'c05'])
                if (ip.toLowerCase().includes(part)) assert.ok(!out.toLowerCase().includes(part), `${name} in ${key} leaked ${part}: ${out}`);
        }
    }
    const token = (v) => JSON.parse(JSON.stringify(p.apply({ ip: v }))).ip;
    assert.equal(token(forms.plain), token(forms.upper));
    assert.equal(token(forms.bracketPort), `${token(forms.plain)}:51234`);
    assert.equal(token(forms.mapped), token('203.0.113.5'));
    // lists of client IPs (connections), objects with ip + lastSeen
    const conn = JSON.stringify(p.apply({ users: [{ userId: 1, ips: [{ ip: forms.plain, lastSeen: '2026-12-10T10:00:00Z' }, { ip: forms.mapped }] }] }));
    assert.ok(!conn.includes('2a02') && !conn.includes('203.0.113'), conn);
    // config values that are not addresses stay
    assert.equal(token('geoip:private'), 'geoip:private');
    assert.equal(token('ext:geoip.dat:ru'), 'ext:geoip.dat:ru');
});

test('strict: IPv6 in config rules and node addresses stays real; basic leaves client IPv6 as is', () => {
    const p = new Privacy('strict');
    const cfg = { routing: { rules: [{ ip: ['2001:db8::/32', '::ffff:198.51.100.1'], outboundTag: 'DIRECT' }] }, node: { address: '2001:db8::10' } };
    assert.deepEqual(p.apply(cfg), cfg);
    assert.equal(new Privacy('basic').apply({ ip: '2a02:6b8::1' }).ip, '2a02:6b8::1');
});

test('strict: IPv6 (also IPv4-mapped and with a zone) in error texts is scrubbed, times are not', () => {
    const t = new Privacy('strict').text('client ::ffff:203.0.113.5 and fe80::1%eth0 failed at 12:30:45');
    assert.ok(!t.includes('203.0.113') && !t.includes('fe80') && !t.includes('eth0'), t);
    assert.ok(t.includes('12:30:45'));
});

test('connection records with an outboundTag: client address is a pseudonym, real routing rules keep their IPs', () => {
    const p = new Privacy('strict');
    for (const source of [`tcp:${PII.ip}:5555`, '[2001:db8::7]:5555', PII.ip]) {
        const out = JSON.stringify(p.apply({ xrayReport: { source, destination: 'tcp:tracker.example.com:80', outboundTag: 'TORRENT', ts: 1 } }));
        assert.ok(!out.includes(PII.ip) && !out.includes('2001:db8::7'), out);
        assert.ok(out.includes('tracker.example.com') && out.includes('TORRENT'));
    }
    const rule = { type: 'field', inboundTag: ['VLESS'], source: ['198.51.100.0/24'], ip: ['203.0.113.0/24'], network: 'tcp', outboundTag: 'DIRECT' };
    assert.deepEqual(p.apply(rule), rule);
});

test('request headers echoed by the panel, API keys and cookies are hidden', () => {
    for (const mode of ['strict', 'basic']) {
        const out = new Privacy(mode).apply({
            inputHeaders: { 'x-api-key': 'KEY_1', cookie: 'proxy=KEY_2', 'x-custom': 'KEY_3' },
            outputHeaders: { 'X-Api-Key': 'KEY_4', cookie: 'KEY_5', 'profile-title': 'Title' },
        });
        assert.ok(!/KEY_\d/.test(JSON.stringify(out)), JSON.stringify(out));
        assert.deepEqual(Object.keys(out.inputHeaders), ['x-api-key', 'cookie', 'x-custom']);
        assert.equal(out.outputHeaders['profile-title'], 'Title');
    }
});

test('strict: user metadata is pseudonymized as a whole and restored locally', () => {
    const p = new Privacy('strict');
    const data = { metadata: { phone: '+79990001122', city: 'Town', crmId: 123456, vip: true, none: null, password: 'SECRET_1', contacts: [{ email: PII.email }] } };
    const out = p.applyUserMetadata(data);
    const s = JSON.stringify(out);
    assertNoLeak(assert, s, ['79990001122', 'Town', '123456', 'SECRET_1', PII.email]);
    assert.equal(out.metadata.vip, true);
    assert.equal(out.metadata.none, null);
    assert.equal(out.metadata.password, '[hidden]');
    assert.match(out.metadata.contacts[0].email, /^email~/);
    assert.equal(p.restore(out.metadata.phone), '+79990001122');
    assert.equal(p.restore(out.metadata.crmId), 123456);
    const basic = new Privacy('basic').applyUserMetadata(data);
    assert.equal(basic.metadata.phone, '+79990001122');
    assert.equal(basic.metadata.password, '[hidden]');
});

test('error texts inside a combined report are scrubbed like a failed call', () => {
    const out = new Privacy('strict').apply({ devices: new PartError(`no access for ${PII.ip} (${PII.email})`) });
    assertNoLeak(assert, JSON.stringify(out), [PII.ip, PII.email]);
    assert.match(out.devices.error, /^no access for ip~/);
    // an Xray config has its own "error" key: a path, not an error text
    const p = new Privacy('strict');
    p.apply({ username: 'xray' });
    assert.equal(p.apply({ log: { error: '/var/log/xray/error.log' } }).log.error, '/var/log/xray/error.log');
});

test('Telegram IDs allowed to sign in and UUID device ids in user agents become pseudonyms', () => {
    const p = new Privacy('strict');
    const out = p.apply({ telegram: { allowedIds: ['987654321'] }, userAgent: 'App/1.0/01234567-89ab-4cde-8f01-23456789abcd' });
    assert.match(out.telegram.allowedIds[0], /^tg~/);
    assert.match(out.userAgent, /^App\/1\.0\/hwid~[0-9a-f]{6}$/);
});

test('values restored from pseudonyms are hidden in the echo only as a whole', () => {
    const p = new Privacy('strict');
    const ip = p.apply({ ip: '10.0.0.1' }).ip;
    const user = p.apply({ username: 'test' }).username;
    const args = { rule: { source: [ip] }, note: `for ${user}` };
    const echo = { source: ['10.0.0.1', '210.0.0.1', '10.0.0.15'], tag: 'latest-tests', note: 'for test', name: 'test' };
    assert.deepEqual(p.hideRestored(echo, args), { ...echo, source: [ip, '210.0.0.1', '10.0.0.15'], note: `for ${user}`, name: user });
});
