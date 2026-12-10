import test from 'node:test';
import assert from 'node:assert/strict';
import { render, compact, pageInfo, decodeEncoded } from '../dist/format.js';

test('compact drops nulls and duplicated rawInbound', () => {
    assert.deepEqual(compact({ a: 1, b: null, inbounds: [{ tag: 'x', rawInbound: { big: true } }] }), { a: 1, inbounds: [{ tag: 'x' }] });
});

test('compact output is much shorter than pretty JSON', () => {
    const data = { users: Array.from({ length: 50 }, (_, i) => ({ id: i, name: `u${i}`, note: null, nested: { a: 1, b: null } })) };
    const pretty = render(data, { max: 1e9, compact: false });
    const small = render(data, { max: 1e9, compact: true });
    assert.ok(small.length < pretty.length * 0.7, `${small.length} vs ${pretty.length}`);
});

test('a long answer is paged, not shortened: the pages put together give the whole text', () => {
    const data = { total: 1000, users: Array.from({ length: 1000 }, (_, i) => ({ id: i, username: `user-${i}` })) };
    const full = JSON.stringify(data);
    let offset = 0;
    let joined = '';
    for (let i = 0; i < 100; i++) {
        const text = render(data, { max: 5000, compact: true, offset });
        const page = pageInfo(text);
        assert.ok(page, 'every part of a paged answer has a header');
        assert.equal(page.total_chars, full.length);
        assert.equal(page.char_offset, offset);
        const body = text.slice(text.indexOf('\n') + 1);
        assert.ok(body.length <= 5000);
        joined += body;
        if (!page.truncated) {
            assert.equal(page.next_char_offset, null);
            break;
        }
        assert.match(page.how_to_continue, new RegExp(`char_offset=${page.next_char_offset}`));
        offset = page.next_char_offset;
    }
    assert.equal(joined, full);
});

test('a short answer has no page header; max_chars makes pages smaller but not bigger than the limit', () => {
    assert.equal(render({ a: 1 }, { max: 100, compact: true }), '{"a":1}');
    const s = 'y'.repeat(300);
    assert.equal(pageInfo(render(s, { max: 1000, compact: true, limit: 100 })).returned_chars, 100);
    assert.equal(pageInfo(render(s, { max: 50, compact: true, limit: 100 })).returned_chars, 50);
    assert.equal(pageInfo(render(s, { max: 1000, compact: true, offset: 400 })).note, 'char_offset is past the end of the response.');
});

test('field returns one value whole; a text value comes back as plain text', () => {
    const yaml = 'proxies:\n  - name: a\n' + 'rules:\n' + Array.from({ length: 50 }, (_, i) => `  - DOMAIN,d${i}.example.com,PROXY`).join('\n');
    const data = { response: { uuid: 'u1', name: 'Router', templateYaml: yaml, rules: [{ ip: ['198.51.100.0/24'] }, { domain: ['x'] }] } };
    assert.equal(render(data, { max: 60000, compact: true, field: 'response.templateYaml' }), yaml);
    assert.equal(render(data, { max: 60000, compact: true, field: 'response.rules[0].ip' }), '["198.51.100.0/24"]');
    assert.equal(render(data, { max: 60000, compact: true, field: '$.response.rules.1' }), '{"domain":["x"]}');
    assert.throws(() => render(data, { max: 60000, compact: true, field: 'response.nope' }), /no "nope" in response\. Available: uuid, name, templateYaml, rules/);
    assert.throws(() => render(data, { max: 60000, compact: true, field: 'response.rules[5]' }), /list of 2 items/);
    // a long field is paged like any answer
    const first = render(data, { max: 100, compact: true, field: 'response.templateYaml' });
    assert.equal(pageInfo(first).field, 'response.templateYaml');
    assert.equal(pageInfo(first).total_chars, yaml.length);
});

test('base64 templates are shown decoded', () => {
    const yaml = 'mixed-port: 7890\nrules:\n  - GEOIP,RU,DIRECT\n';
    const data = { response: { encodedTemplateYaml: Buffer.from(yaml).toString('base64'), templateType: 'MIHOMO' } };
    assert.deepEqual(JSON.parse(render(data, { max: 0, compact: true })), { response: { templateYaml: yaml, templateType: 'MIHOMO' } });
    // not valid base64 text — left as it is
    assert.deepEqual(decodeEncoded({ encodedThing: '%%%' }), { encodedThing: '%%%' });
});

test('max 0 means no limit', () => {
    const data = { users: Array.from({ length: 500 }, (_, i) => ({ id: i })) };
    assert.equal(render(data, { max: 0, compact: true }), JSON.stringify(data));
});
