/**
 * Turns API data into text for the chat:
 * - compact JSON (no indentation), null fields dropped, known duplicates dropped
 *   (config profiles repeat every inbound as `rawInbound`);
 * - base64 config fields (`encodedTemplateYaml`) are shown decoded (`templateYaml`), so the text can be read as is;
 * - `field` picks one value of the response (e.g. `response.templateYaml` or `response.rules[3]`) — a string is
 *   returned as plain text, not as a JSON string;
 * - nothing is dropped silently: a response longer than the limit is split into pages of characters. A partial
 *   answer starts with one JSON line `{"_page":{"truncated":true,…,"next_char_offset":N}}`; the next call with
 *   `char_offset: N` returns the next part.
 */

const DUPLICATE_KEYS = new Set(['rawInbound']);

export function compact(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(compact);
    if (value && typeof value === 'object') {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
            if (v === null || v === undefined || DUPLICATE_KEYS.has(k)) continue;
            out[k] = compact(v);
        }
        return out;
    }
    return value;
}

/** base64 text that round-trips as UTF-8, else null */
export function decodeBase64Text(value: string): string | null {
    if (value.length < 4 || !/^[A-Za-z0-9+/=\s]+$/.test(value)) return null;
    const decoded = Buffer.from(value, 'base64').toString('utf8');
    if (decoded.includes('�')) return null;
    if (Buffer.from(decoded, 'utf8').toString('base64').replace(/=+$/, '') !== value.replace(/\s|=+$/g, '')) return null;
    return decoded;
}

/** `encodedTemplateYaml: "<base64>"` → `templateYaml: "<yaml>"` (only when the base64 is valid text and the new key is free). */
export function decodeEncoded(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(decodeEncoded);
    if (value && typeof value === 'object') {
        const obj = value as Record<string, unknown>;
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(obj)) {
            const m = k.match(/^encoded([A-Z]\w*)$/);
            if (m && typeof v === 'string') {
                const name = m[1][0].toLowerCase() + m[1].slice(1);
                const text = name in obj ? null : decodeBase64Text(v);
                if (text !== null) {
                    out[name] = text;
                    continue;
                }
            }
            out[k] = decodeEncoded(v);
        }
        return out;
    }
    return value;
}

/** "response.rules[3].ip" / "response.rules.3.ip" / "$.response" → segments */
function parseField(field: string): string[] {
    const segs: string[] = [];
    for (const part of field.replace(/^\$\.?/, '').split('.')) {
        if (part === '') continue;
        const m = part.match(/^([^[\]]*)((?:\[\d+\])*)$/);
        if (!m) throw new Error(`Invalid field "${field}": use dots and [n], e.g. response.rules[3].outboundTag`);
        if (m[1] !== '') segs.push(m[1]);
        for (const idx of m[2].matchAll(/\[(\d+)\]/g)) segs.push(idx[1]);
    }
    return segs;
}

/** Value at a dotted path; a readable error lists what is there instead. */
export function selectField(data: unknown, field: string): unknown {
    let cur = data;
    const done: string[] = [];
    for (const s of parseField(field)) {
        const here = done.length ? done.join('.') : '(top level)';
        if (Array.isArray(cur)) {
            if (!/^\d+$/.test(s) || Number(s) >= cur.length)
                throw new Error(`Field "${field}": ${here} is a list of ${cur.length} items, "${s}" is not an index in it`);
            cur = cur[Number(s)];
        } else if (cur && typeof cur === 'object') {
            if (!(s in (cur as object))) {
                const keys = Object.keys(cur as object);
                throw new Error(`Field "${field}": no "${s}" in ${here}. Available: ${keys.slice(0, 50).join(', ')}${keys.length > 50 ? ', …' : ''}`);
            }
            cur = (cur as Record<string, unknown>)[s];
        } else throw new Error(`Field "${field}": ${here} is a ${cur === null ? 'null' : typeof cur}, it has no "${s}"`);
        done.push(s);
    }
    return cur;
}

export interface RenderOpts {
    /** page size in characters (0 = no limit) */
    max: number;
    compact: boolean;
    /** return only this value of the response */
    field?: string;
    /** start of the page, in characters of the full text */
    offset?: number;
    /** smaller page size for this call (never above `max`) */
    limit?: number;
}

export function render(data: unknown, opts: RenderOpts): string {
    let d = decodeEncoded(opts.compact ? compact(data) : data);
    if (opts.field) d = selectField(d, opts.field);
    const text = typeof d === 'string' ? d : (JSON.stringify(d, null, opts.compact ? 0 : 1) ?? 'null');

    const caps = [opts.max, opts.limit ?? 0].filter((n) => n > 0);
    const size = caps.length ? Math.min(...caps) : Infinity;
    const offset = Math.max(0, Math.floor(opts.offset ?? 0));
    if (offset === 0 && text.length <= size) return text;

    let end = Math.min(text.length, offset + size);
    // do not split a UTF-16 surrogate pair (emoji in names)
    if (end < text.length && end > offset + 1 && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
    const truncated = end < text.length;
    const page = {
        truncated,
        ...(opts.field ? { field: opts.field } : {}),
        char_offset: offset,
        returned_chars: Math.max(0, end - offset),
        total_chars: text.length,
        next_char_offset: truncated ? end : null,
        ...(truncated
            ? { how_to_continue: `Call the same tool with the same arguments and char_offset=${end}. Or pick one value with "field".` }
            : offset >= text.length
              ? { note: 'char_offset is past the end of the response.' }
              : { note: 'Last part of the response.' }),
    };
    return `${JSON.stringify({ _page: page })}\n${text.slice(offset, end)}`;
}

/** Parse the page header of a rendered answer (tests, clients). */
export function pageInfo(text: string): Record<string, unknown> | null {
    if (!text.startsWith('{"_page":')) return null;
    try {
        return JSON.parse(text.slice(0, text.indexOf('\n')))._page;
    } catch {
        return null;
    }
}
