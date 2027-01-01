import test from 'node:test';
import assert from 'node:assert/strict';
import { Privacy } from '../dist/redact.js';

// Neutral fake credentials: every value below must disappear from the output.
const S = {
    login: 'PROXY_LOGIN_aaa',
    pass: 'PROXY_PASS_bbb',
    login2: 'PROXY_LOGIN_ccc',
    pass2: 'PROXY_PASS_ddd',
    uuid: '00000000-1111-4222-8333-444444444444',
    wgKey: 'WG_PRIVATE_eee',
    psk: 'WG_PSK_fff',
    authStr: 'HY_AUTH_ggg',
    basic: 'Basic UFJPWFlfQkFTSUM=',
    pem: '-----BEGIN PRIVATE KEY-----',
    pemBody: 'PEM_BODY_hhh',
};
const leaks = (out) => Object.values(S).filter((v) => out.includes(v));
const modes = ['strict', 'basic'];

const xrayProfile = () => ({
    uuid: 'profile-1',
    name: 'Default profile',
    config: {
        outbounds: [
            { tag: 'proxy-us', protocol: 'socks', settings: { servers: [{ address: 'proxy.example.com', port: 1080, users: [{ user: S.login, pass: S.pass }] }] } },
            { tag: 'proxy-eu', protocol: 'http', settings: { address: 'proxy.example.net', port: 3128, user: S.login2, pass: S.pass2 } },
            { tag: 'wg', protocol: 'wireguard', settings: { secretKey: S.wgKey, peers: [{ publicKey: 'PUBLIC_OK', preSharedKey: S.psk }] } },
            {
                tag: 'direct-hdr',
                protocol: 'freedom',
                streamSettings: { tcpSettings: { header: { type: 'http', request: { headers: { 'Proxy-Authorization': [S.basic], Host: ['example.com'] } } } } },
            },
        ],
        inbounds: [{ tag: 'in', streamSettings: { tlsSettings: { certificates: [{ certificate: ['-----BEGIN CERTIFICATE-----', 'CERT_OK'], key: [S.pem, S.pemBody] }] } } }],
    },
});

test('xray outbounds: socks/http login and password, WireGuard keys, auth headers and PEM keys are hidden', () => {
    for (const mode of modes) {
        const out = JSON.stringify(new Privacy(mode).apply(xrayProfile()));
        assert.deepEqual(leaks(out), [], mode);
        assert.ok(out.includes('"tag":"proxy-us"') && out.includes('proxy.example.com') && out.includes('"port":1080'));
        assert.ok(out.includes('PUBLIC_OK') && out.includes('CERT_OK') && out.includes('"Host":["example.com"]'));
        assert.ok(out.includes('"uuid":"profile-1"'), 'panel uuids stay usable');
    }
});

test('mihomo / sing-box proxies: username, password, uuid and keys are hidden, routing stays readable', () => {
    const data = {
        templateJson: {
            proxies: [
                { name: 'proxy-us', type: 'socks5', server: 'proxy.example.com', port: 1080, username: S.login, password: S.pass },
                { name: 'v', type: 'vless', server: 'node.example.com', port: 443, uuid: S.uuid, 'public-key': 'PUBLIC_OK' },
                { name: 'w', type: 'wireguard', server: 'node.example.com', 'private-key': S.wgKey, 'pre-shared-key': S.psk },
                { name: 'h', type: 'hysteria', server: 'node.example.com', 'auth-str': S.authStr },
            ],
            outbounds: [{ type: 'socks', tag: 'proxy-eu', server: 'proxy.example.net', server_port: 1080, username: S.login2, password: S.pass2 }],
            rules: ['DOMAIN-SUFFIX,example.org,proxy-us'],
        },
    };
    for (const mode of modes) {
        const out = JSON.stringify(new Privacy(mode).apply(data));
        assert.deepEqual(leaks(out), [], mode);
        assert.ok(out.includes('PUBLIC_OK') && out.includes('DOMAIN-SUFFIX,example.org,proxy-us') && out.includes('"server_port":1080'));
    }
});

test('configs kept as text: JSON string, YAML and base64 encodedTemplateYaml are masked inside', () => {
    const yaml = [
        'proxies:',
        `  - {name: proxy-us, type: socks5, server: proxy.example.com, port: 1080, username: ${S.login}, password: "${S.pass}"}`,
        '  - name: v',
        '    type: vless',
        `    uuid: ${S.uuid}`,
        '    auth: noauth',
        'rules:',
        '  - MATCH,proxy-us',
    ].join('\n');
    const data = {
        snippet: JSON.stringify([{ protocol: 'socks', settings: { servers: [{ users: [{ user: S.login2, pass: S.pass2 }] }] } }]),
        templateYaml: yaml,
        encodedTemplateYaml: Buffer.from(yaml).toString('base64'),
    };
    for (const mode of modes) {
        const res = new Privacy(mode).apply(data);
        const decoded = Buffer.from(res.encodedTemplateYaml, 'base64').toString('utf8');
        const out = JSON.stringify(res) + decoded;
        assert.deepEqual(leaks(out), [], mode);
        assert.ok(decoded.includes('server: proxy.example.com') && decoded.includes('auth: noauth') && decoded.includes('MATCH,proxy-us'));
        assert.ok(decoded.includes('password: "[hidden]"'));
        assert.ok(JSON.parse(res.snippet)[0].protocol === 'socks');
    }
});

test('panel objects are not mistaken for proxy accounts', () => {
    const p = new Privacy('basic');
    const host = { uuid: 'host-1', address: 'node.example.com', port: 443, remark: 'Node 1', inbound: { configProfileInboundUuid: 'in-1' } };
    assert.deepEqual(p.apply(host), host);
    const inbound = { uuid: 'in-1', tag: 'VLESS', type: 'vless', port: 443 };
    assert.deepEqual(p.apply(inbound), inbound);
    // error texts stay readable unless they quote a config
    assert.equal(p.text('username: must be at least 3 characters'), 'username: must be at least 3 characters');
    assert.ok(!p.text(`Bad config: {"user": "${S.login}", "pass": "${S.pass}"}`).includes(S.pass));
});

test('YAML scalars with "#" or "," inside, obfs-password and API keys are hidden to the end of the value', () => {
    const yaml = [
        'proxies:',
        '  - name: proxy-us',
        '    password: LEAK1#LEAK2',
        '    obfs-password: LEAK3',
        '    psk: LEAK4,LEAK5 # shared key',
        '    X-Api-Key: LEAK6',
        "    token: 'LEAK7#LEAK8'",
        '    port: 443',
        '  - {name: proxy-eu, password: LEAK9, port: 8443}',
        '  - auth: noauth',
        'rules:',
        '  - DOMAIN-SUFFIX,example.org,proxy-us',
    ].join('\n');
    for (const mode of modes) {
        const out = new Privacy(mode).apply({ template: yaml }).template;
        assert.ok(!/LEAK\d/.test(out), out);
        for (const kept of ['name: proxy-us', '# shared key', 'port: 443', 'name: proxy-eu', 'port: 8443}', 'auth: noauth', 'DOMAIN-SUFFIX,example.org,proxy-us'])
            assert.ok(out.includes(kept), `${kept}: ${out}`);
    }
});

test('masked config text stays valid: exact output', () => {
    const cases = [
        ['a: 1\npassword: secret\nb: 2', 'a: 1\npassword: [hidden]\nb: 2'],
        ['a: 1\n- uuid: secret # note', 'a: 1\n- uuid: [hidden] # note'],
        ['a: 1\npassword: abc,def:ghi', 'a: 1\npassword: [hidden]'],
        ['- {name: x, password: ab#cd, port: 1}', '- {name: x, password: [hidden], port: 1}'],
        ['- {name: x,\n   password: ab#cd, uuid: z}', '- {name: x,\n   password: [hidden], uuid: [hidden]}'],
        ['h: {Cookie: a=b;c#d, Host: h}', 'h: {Cookie: [hidden], Host: h}'],
        ['a: 1\nX-Api-Key: [K1, K2]\nset-cookie: K3', 'a: 1\nX-Api-Key: ["[hidden]"]\nset-cookie: [hidden]'],
        ['a: 1\nprivate-key: [X]\nuuid: ["X", Y]\npsk: [X', 'a: 1\nprivate-key: ["[hidden]"]\nuuid: ["[hidden]"]\npsk: ["[hidden]"]'],
        ['a: 1\npassword: [\n  X,\n  Y\n]\nb: [1, 2]', 'a: 1\npassword: ["[hidden]"]\nb: [1, 2]'],
        ['a: 1\nAuthorization: ["Basic A", "b]c"]\nb: 2', 'a: 1\nAuthorization: ["[hidden]"]\nb: 2'],
    ];
    for (const [text, expected] of cases) {
        const p = new Privacy('basic');
        assert.equal(p.apply({ t: text }).t, expected);
        assert.equal(p.apply({ t: expected }).t, expected, 'masking twice changes nothing');
    }
});

test('masking long config text takes linear time', () => {
    for (const text of ['a: 1\npassword:' + ' '.repeat(200000), 'a: 1\n' + 'password: '.repeat(30000), '{a: 1, password: ' + 'x# '.repeat(60000),
        'a: 1\n' + 'password: [a '.repeat(20000), 'a: 1\n' + 'password: ["a '.repeat(20000), 'a: 1\n' + "password: ['a, ".repeat(20001), 'a: 1\npassword: [' + '"a" '.repeat(60000) + '[']) {
        const t = Date.now();
        new Privacy('basic').apply({ t: text });
        assert.ok(Date.now() - t < 1000, `${text.slice(0, 20)}: ${Date.now() - t} ms`);
    }
});

// VLESS Encryption: the inbound "decryption" string holds the server's private keys; "none" only says it is off.
const DECRYPTION = 'mlkem768x25519plus.native.600s.SERVER_PRIVATE_iii';
const inbound = (decryption) => ({ tag: 'vless-in', protocol: 'vless', settings: { clients: [], decryption } });

test('VLESS inbound decryption is hidden in objects and config text, "none" stays readable', () => {
    for (const mode of modes) {
        const p = new Privacy(mode);
        const yaml = (v) => `listeners:\n  - name: in\n    decryption: ${v}\n`;
        const cases = (v) => ({
            object: { config: { inbounds: [inbound(v)] } },
            jsonText: { content: JSON.stringify({ inbounds: [inbound(v)] }, null, 2) },
            yaml: { templateYaml: yaml(v) },
            base64: { encodedTemplateYaml: Buffer.from(yaml(v)).toString('base64') },
            flow: { content: `listeners:\n  - {name: in, decryption: "${v}", port: 443}` },
        });
        const shown = (data) => {
            const out = p.apply(data);
            return out.encodedTemplateYaml ? Buffer.from(out.encodedTemplateYaml, 'base64').toString('utf8') : JSON.stringify(out);
        };

        for (const [name, data] of Object.entries(cases(DECRYPTION))) {
            const out = shown(data);
            assert.ok(!out.includes('SERVER_PRIVATE_iii') && out.includes('[hidden]'), `${mode} ${name}`);
        }
        for (const [name, data] of Object.entries(cases('none'))) {
            const out = shown(data);
            assert.ok(out.includes('none') && !out.includes('[hidden]'), `${mode} ${name}`);
        }
        assert.ok(!p.text(`bad config: {"decryption": "${DECRYPTION}"}`).includes('SERVER_PRIVATE_iii'), `${mode} error text`);
    }
});
