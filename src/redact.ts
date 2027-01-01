import { createHmac, randomBytes } from 'node:crypto';

/**
 * Privacy filter for everything the server sends to the chat.
 *
 * REMNAWAVE_PRIVACY:
 *   strict (default) — credentials hidden + client personal data replaced by pseudonyms. Infrastructure is
 *                      shown as is: node / host / DNS addresses, IPs and domains in configs, profiles, templates
 *                      and routing rules (an IP list of a routing rule is config, never client data).
 *                      IPs in panel error texts are still pseudonymized (an error may quote a client address);
 *   basic            — only credentials hidden;
 *   off             — raw API responses (not recommended).
 *
 * Credentials (always hidden unless "off"): Reality private keys, node SECRET_KEY, passwords,
 * API keys, VLESS Encryption server keys (inbound "decryption"), user VLESS UUID, subscription links and anything that looks like vless:// ss:// … links.
 * Also inside Xray configs (profiles, snippets, templates): the shortId of a Reality outbound, the user id of
 * VLESS/VMess outbounds (settings.id, vnext[].users[].id) and the Hysteria auth string — with these and a public
 * key anyone can connect through the cascade.
 * Proxy accounts in any config (Xray socks/http/shadowsocks/trojan/wireguard outbounds, mihomo proxies, sing-box
 * outbounds): login and password (user/pass, username/password, auth-str), proxy UUID, WireGuard private and
 * pre-shared keys, Authorization / Proxy-Authorization headers, PEM private keys (TLS certificates).
 * Configs kept as text — a JSON string, YAML of a mihomo template (also base64 encodedTemplateYaml) — are masked
 * the same way.
 * Host mappers (3.4.7+): a `set` operation can write a client credential into the generated config
 * ({ op: 'set', to: '$link.password' | 'uuid' | '…users.0.id' | '…hysteriaSettings.auth', value }) — its value is hidden.
 *
 * Personal data (strict): username, email, Telegram ID, user description, IP addresses, HWID,
 * computer names in device models (DESKTOP-…) →
 * stable pseudonyms like "user~3fa2c1", "ip~91b0d4". The same value always gets the same pseudonym
 * while the server runs, so the model can still say "these two users share an IP" without seeing it.
 * Pseudonyms can be passed back as tool arguments — the server swaps them for the real values
 * locally, so the real data never goes through the chat.
 * Subscription short UUID / URL of users are hidden in strict and basic: they give access to the config.
 */

export type PrivacyMode = 'strict' | 'basic' | 'off';

const MASK = '[hidden]';
const SECRET_KEY_RE =
    /(private[-_]?key|secret|passw(or)?d|api[-_]?key|token$|^(set-)?cookie$|^vlessUuid$|^shortId$|^short[-_]id$|^pass$|^psk$|pre[-_]?shared[-_]?key|^auth[-_]?str(ing)?$|authorization$|^decryption$)/i;
/** login of a proxy account: Xray socks/http users[].user, flat settings.user, "login" */
const LOGIN_KEYS = new Set(['user', 'login']);
/** in a proxy object (has "server" — mihomo / sing-box) or next to a password these are credentials, not the panel's user */
const ACCOUNT_LOGIN_KEYS = new Set(['user', 'username', 'login', 'uuid', 'id']);
const ACCOUNT_SECRET_KEYS = ['password', 'pass', 'passwd', 'auth-str', 'auth_str', 'psk'];
const PEM_PRIVATE_RE = /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/;
/** key names of credentials in config text */
const TEXT_SECRET_KEYS =
    '(?:obfs[-_]?)?passw(?:or)?d|pass|username|user|login|uuid|private[-_]?key|secret[-_]?key|pre[-_]?shared[-_]?key|psk|auth[-_]?str|auth|token|secret|short[-_]?id|(?:proxy-)?authorization|(?:x-)?api[-_]?key|(?:set-)?cookie|decryption';
/** "key: value" / "\"key\": value" in config text (YAML, JSON, flow mappings like "{name: x, password: y}") */
const TEXT_SECRET_RE = new RegExp(
    `(^|[\\s{,])(["']?)(${TEXT_SECRET_KEYS})\\2(\\s*:\\s*)(?![{\\[\\s])("[^"\\n]*"|'[^'\\n]*'|(?:[^,}\\]\\n#]|(?<=\\S)#)+(?<=\\S))`,
    'gim',
);
/** a list of credentials: "Authorization: [a, b]", also over several lines or cut off at the end of the text */
const TEXT_SECRET_LIST_RE = new RegExp(
    `(^|[\\s{,])(["']?)(${TEXT_SECRET_KEYS})\\2(\\s*:\\s*)\\[(?!"?\\[?hidden\\])(?:[^\\[\\]"']|"[^"\\n]*"|'[^'\\n]*')+(?:\\]|(?![\\s\\S]))`,
    'gim',
);
/** a plain YAML scalar on its own line: there "," "]" and "#" (without a space before it) are part of the value */
const YAML_LINE_SECRET_RE = new RegExp(`^([ \\t]*(?:-[ \\t]+)*)(${TEXT_SECRET_KEYS})(:[ \\t]+)(?![{\\["'&*|>])(\\S(?:[^\\n]*?\\S)??)(?=[ \\t]+#|[ \\t\\r]*$)`, 'gim');
/** the line is a part of a flow mapping ("password: a, uuid: b" or "password: a}") — left to TEXT_SECRET_RE */
const FLOW_TAIL_RE = /,\s*["']?[\w-]+["']?\s*:\s|[,}\]]$/;
/** Hysteria "auth" is a credential; SOCKS inbounds use the same key for the mode name (noauth / password) */
const AUTH_MODES = new Set(['noauth', 'password']);
/** values under a credential key that only name a mode: SOCKS "auth", VLESS "decryption": "none" */
const isModeName = (key: string, value: string | number) =>
    (/^auth$/i.test(key) && AUTH_MODES.has(String(value))) || (/^decryption$/i.test(key) && value === 'none');
/** an object with one of these keys is a proxy account (outbound settings, vnext user) — its "id" is a credential */
const ACCOUNT_MARKERS = ['flow', 'encryption', 'alterId'];
/** Reality short IDs are part of the handshake auth — hide them as well */
const SECRET_LIST_KEYS = new Set(['shortIds']);
/** host mapper targets that carry a credential: link password, VLESS uuid / user id, Hysteria auth, Reality shortId */
const MAPPER_SECRET_TO_RE = /(passw(or)?d|uuid|(^|\.)id$|auth|secret|token|private_?key|psk|(^|\.)sid$|short_?id)/i;
/** IPv4 / IPv6, optionally with a CIDR mask or a port; values like "geoip:private" in Xray rules are left alone */
const IPV4 = '\\d{1,3}(?:\\.\\d{1,3}){3}';
/** IPv6, also with an embedded IPv4 (::ffff:203.0.113.5) and a zone (fe80::1%eth0) */
const IPV6 = `(?:(?:[0-9a-f]{0,4}:){2,6}${IPV4}|[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7})(?:%[\\w.-]+)?`;
const IP_RE = new RegExp(`^(?:(${IPV4})(?::(\\d{1,5}))?|\\[(${IPV6})\\]:(\\d{1,5})|(${IPV6}))(\\/\\d{1,3})?$`, 'i');
/** any IPv4 / IPv6 inside a client-address value that is not a bare address ("tcp:[2a00::1]:443", "2a00::8a:51234") */
const IP_ANY_RE = new RegExp(`(?<![0-9a-f:.])(?:(?:[0-9a-f]{0,4}:){2,6}${IPV4}|[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,}(?:%[\\w.-]+)?)|\\b${IPV4}\\b`, 'gi');
/** IPv4-mapped IPv6 is the same client as the plain IPv4 */
const MAPPED_V4_RE = new RegExp(`^::ffff:(${IPV4})$`, 'i');
/** `source` — client address in torrent-blocker reports (Xray log), often "ip:port" */
const IP_FIELDS = new Set(['ip', 'ips', 'requestIp', 'ipAddresses', 'source']);
/** credentials inside any URL, e.g. a node proxy "socks5://user:pass@host:port" */
const URL_CRED_RE = /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@:]+:[^\s/@]+@/gi;
/** IPv6 in free text: at least two colons and either "::" or a hex letter (so times like 12:30:45 stay) */
const IPV6_TEXT_RE = /(?<![\w:])[0-9a-f]{0,4}(?::[0-9a-f]{0,4}){2,7}(?:%[\w.-]+)?(?![\w:])/gi;
/** IPv6 with an embedded IPv4 in free text (::ffff:203.0.113.5) */
const IPV6_MAPPED_TEXT_RE = new RegExp(`(?<![\\w:])(?:[0-9a-f]{0,4}:){2,6}${IPV4}\\b`, 'gi');
/** long device identifiers inside user agents, e.g. Happ/4.4.1/Android/17891107313301967618 */
const UA_ID_RE = /\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b|\b[0-9a-f]{12,}\b/gi;
const LINK_ARRAYS = new Set(['links', 'ssConfLinks']);
/** a pseudonym as the strict filter writes it: user~3fa2c1, ip~91b0d4 … */
export const PSEUDONYM_RE = /\b(?:user|email|tg|ip|hwid|host|note)~[0-9a-f]{6,64}\b/g;
const isPseudonym = (s: string) => s.replace(PSEUDONYM_RE, '') === '';
/** an Xray routing rule: its "ip" / "source" lists are configuration, never client data */
const RULE_MARKERS = ['outboundTag', 'balancerTag', 'ruleTag'];
/** a connection record (torrent-blocker xrayReport) has an outboundTag too, but its "source" is a client address; a rule has none of these */
const CONNECTION_MARKERS = ['ts', 'destination', 'email', 'routeTarget', 'originalTarget'];
const LINK_RE = /\b(vless|vmess|trojan|ss|ssr|hysteria2?|hy2|tuic|wireguard|wg):\/\/\S+/gi;

/** personal-data field → pseudonym prefix */
const PII_FIELDS: Record<string, string> = {
    username: 'user',
    email: 'email',
    allowedEmails: 'email',
    telegramId: 'tg',
    allowedIds: 'tg', // Telegram IDs allowed to sign in to the panel
    ip: 'ip',
    ips: 'ip',
    requestIp: 'ip',
    ipAddresses: 'ip',
    hwid: 'hwid',
};
/** subscription short UUID / URL give access to the client's config → hidden wherever they appear
 *  (user objects, subscription responses `{ user: {...}, subscriptionUrl }`, anything else) */
const SUBSCRIPTION_KEYS = new Set(['shortUuid', 'subscriptionUrl']);
const USER_ONLY_PSEUDO: Record<string, string> = { description: 'note' };

/** Mask "key: value" credentials in config text (YAML / JSON / flow mappings). */
export function maskConfigText(text: string): string {
    const lines = text.replace(YAML_LINE_SECRET_RE, (m, pre: string, key: string, sep: string, val: string) =>
        val === MASK || FLOW_TAIL_RE.test(val) || isModeName(key, val) ? m : `${pre}${key}${sep}${MASK}`,
    );
    return lines.replace(TEXT_SECRET_LIST_RE, `$1$2$3$2$4["${MASK}"]`).replace(TEXT_SECRET_RE, (m, pre: string, q: string, key: string, sep: string, val: string) => {
        const bare = val.replace(/^["']|["']$/g, '');
        if (bare === '' || bare === MASK || isModeName(key, bare)) return m;
        const quote = val.startsWith('"') ? '"' : val.startsWith("'") ? "'" : '';
        return `${pre}${q}${key}${q}${sep}${quote}${MASK}${quote}`;
    });
}

/** A base64 field of a config (`encodedTemplateYaml`): its text when the value is real base64 of UTF-8 text, else null. */
export function decodeBase64Field(key: string, value: string): string | null {
    if (!/^encoded/i.test(key) || value.length <= 8 || !/^[A-Za-z0-9+/=\s]+$/.test(value)) return null;
    const decoded = Buffer.from(value, 'base64').toString('utf8');
    // only text that round-trips is a real base64 config; anything else is left to the plain string rules
    return !decoded.includes('\uFFFD') && Buffer.from(decoded, 'utf8').toString('base64').replace(/=+$/, '') === value.replace(/\s|=+$/g, '')
        ? decoded
        : null;
}

/** Visit every string of tool arguments, base64 config fields decoded (a masked value or a pseudonym can hide there). */
function eachText(value: unknown, fn: (s: string) => void, key = ''): void {
    if (typeof value === 'string') {
        fn(value);
        const decoded = decodeBase64Field(key, value);
        if (decoded !== null) fn(decoded);
    } else if (Array.isArray(value)) for (const v of value) eachText(v, fn);
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) eachText(v, fn, k);
}

/** Tool arguments hold "[hidden]" — a masked value from an earlier answer (also inside a base64 config field). */
export function containsMasked(value: unknown): boolean {
    let found = false;
    eachText(value, (s) => {
        if (s.includes(MASK)) found = true;
    });
    return found;
}

const looksLikeConfigText = (s: string) => s.length > 8 && (s.includes('\n') || /^\s*[[{]/.test(s) || /\{[^}]*:/.test(s));

/** Failed part of a combined report: its text follows the rules for error messages (a config may have its own "error" key). */
export class PartError {
    constructor(readonly error: string) {}
}

export class Privacy {
    private salt: Buffer;
    private reverse = new Map<string, unknown>();
    private forward = new Map<string, string>();

    constructor(
        public mode: PrivacyMode,
        salt?: string,
    ) {
        this.salt = salt ? Buffer.from(salt) : randomBytes(32);
    }

    private pseudo(prefix: string, value: unknown): unknown {
        if (value === null || value === undefined || value === '') return value;
        if (Array.isArray(value)) return value.map((v) => this.pseudo(prefix, v));
        if (typeof value === 'object') return this.apply(value); // e.g. ips: [{ ip, lastSeen }]
        const key = `${prefix}\u0000${String(value)}`;
        const known = this.forward.get(key);
        if (known) return known;
        const hash = createHmac('sha256', this.salt).update(String(value)).digest('hex');
        // 6 hex chars are enough to read; on a rare collision with another value the new one gets a longer token,
        // so equal pseudonyms always mean equal values and a pseudonym is always restored to the right value
        let token = `${prefix}~${hash.slice(0, 6)}`;
        for (let len = 10; this.reverse.has(token) && String(this.reverse.get(token)) !== String(value) && len <= 64; len += 4)
            token = `${prefix}~${hash.slice(0, len)}`;
        this.reverse.set(token, value);
        this.forward.set(key, token);
        return token;
    }

    /** Replace a computer name in a device model with a pseudonym, keep the architecture suffix. */
    private pcName(model: string, platform: unknown): string {
        const looksLikeHost = /^(DESKTOP|LAPTOP|WIN|PC)-[A-Z0-9]+/i.test(model) || /windows|linux/i.test(String(platform ?? ''));
        if (!looksLikeHost) return model;
        const m = model.match(/^(.*?)(_(x86_64|amd64|arm64|aarch64|x86|i[3-6]86))?$/i);
        const host = m?.[1] ?? model;
        return `${this.pseudo('host', host)}${m?.[2] ?? ''}`;
    }

    /** Pseudonym of one client address; ::ffff:1.2.3.4 gets the pseudonym of 1.2.3.4. */
    private ipToken(addr: string): string {
        const v4 = addr.match(MAPPED_V4_RE)?.[1];
        return String(this.pseudo('ip', v4 ?? addr.toLowerCase()));
    }

    /** Pseudonymize only real IP addresses (Xray rules use the same "ip" key for geoip:… lists). */
    private pseudoIp(value: unknown): unknown {
        if (typeof value === 'string') {
            const m = value.match(IP_RE);
            if (m) {
                // keep the port / mask visible, pseudonymize only the address — so "1.2.3.4:5555" and "1.2.3.4" match
                const host = m[1] ?? m[3] ?? m[5];
                const port = m[2] ?? m[4];
                return `${this.ipToken(host)}${port ? `:${port}` : ''}${m[6] ?? ''}`;
            }
            // not a bare address: every IPv4 / IPv6 inside is replaced (a client IP must never pass through)
            return value.replace(IP_ANY_RE, (a) => (a.includes('.') || (a.match(/:/g) ?? []).length >= 2 ? this.ipToken(a) : a));
        }
        if (Array.isArray(value)) return value.map((v) => this.pseudoIp(v));
        if (value && typeof value === 'object') return this.apply(value);
        return value;
    }

    /** Filter an API response before it goes to the chat. */
    apply(value: unknown, key = '', inUser = false): unknown {
        if (this.mode === 'off' || value === null || value === undefined) return value;
        const strict = this.mode === 'strict';

        if (key && SECRET_KEY_RE.test(key) && (typeof value === 'string' || typeof value === 'number')) {
            return value === '' || isModeName(key, value) ? value : MASK;
        }
        if (key === 'auth' && typeof value === 'string' && value !== '' && !AUTH_MODES.has(value)) return MASK;
        if (key && SECRET_LIST_KEYS.has(key) && Array.isArray(value)) {
            return value.map((v) => (v === '' ? v : MASK));
        }
        if (key && LINK_ARRAYS.has(key) && typeof value === 'object') {
            return Array.isArray(value) ? `${MASK} (${value.length} links)` : MASK;
        }
        if (key && SUBSCRIPTION_KEYS.has(key) && typeof value === 'string') return value === '' ? value : MASK;
        // test_srr_matcher echoes the headers of our own request to the panel (reverse-proxy keys, cookies): names only
        if (key === 'inputHeaders' && value && typeof value === 'object' && !Array.isArray(value))
            return Object.fromEntries(Object.keys(value).map((k) => [k, MASK]));
        if (value instanceof PartError) return { error: this.text(value.error) };
        if (strict && key) {
            if (IP_FIELDS.has(key)) return this.pseudoIp(value);
            if (key in PII_FIELDS) return this.pseudo(PII_FIELDS[key], value);
            if (key === 'userAgent' && typeof value === 'string')
                return value.replace(UA_ID_RE, (m) => String(this.pseudo('hwid', m)));
            if (inUser && key in USER_ONLY_PSEUDO && typeof value === 'string')
                return this.pseudo(USER_ONLY_PSEUDO[key], value);
        }
        if (key && SECRET_KEY_RE.test(key) && Array.isArray(value) && value.length && value.every((v) => typeof v === 'string' || typeof v === 'number'))
            return value.map((v) => (v === '' ? v : MASK)); // e.g. headers: { Authorization: ['Basic …'] }
        if (key && LOGIN_KEYS.has(key) && typeof value === 'string') return value === '' ? value : MASK;
        if (typeof value === 'string') return this.applyText(value, key, inUser);
        if (Array.isArray(value)) {
            // a PEM private key split into lines (Xray tlsSettings.certificates[].key)
            if (value.some((v) => typeof v === 'string' && PEM_PRIVATE_RE.test(v))) return MASK;
            return value.map((v) => this.apply(v, '', inUser));
        }
        if (typeof value === 'object') {
            const obj = value as Record<string, unknown>;
            // user object: has a subscription short UUID or traffic/expiry fields of a user
            const isUser = inUser || ('shortUuid' in obj && ['expireAt', 'expiresAt', 'status', 'userStatus'].some((k) => k in obj));
            const isAccount = typeof obj.id === 'string' && ACCOUNT_MARKERS.some((m) => m in obj);
            // proxy account: a mihomo / sing-box proxy (has "server") or any object holding a password next to a login —
            // its login, UUID and id are credentials too (not the panel user, which is pseudonymized instead)
            const isProxy =
                (typeof obj.server === 'string' && ('type' in obj || 'protocol' in obj)) ||
                ACCOUNT_SECRET_KEYS.some((k) => typeof obj[k] === 'string' && obj[k] !== '');
            // host mapper operation that writes a credential, e.g. { op: 'set', to: '$link.password', value: '<uuid>' }
            const isSecretSet = typeof obj.op === 'string' && typeof obj.to === 'string' && 'value' in obj && MAPPER_SECRET_TO_RE.test(obj.to);
            const isRule = RULE_MARKERS.some((m) => typeof obj[m] === 'string') && !CONNECTION_MARKERS.some((m) => m in obj);
            const out: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(obj))
                out[k] =
                    isRule && IP_FIELDS.has(k) && (typeof v === 'string' || (Array.isArray(v) && v.every((x) => typeof x === 'string')))
                        ? v
                        : (isAccount && k === 'id') ||
                    (isProxy && ACCOUNT_LOGIN_KEYS.has(k) && typeof v === 'string' && v !== '') ||
                    (isSecretSet && k === 'value' && v !== '' && v !== null)
                        ? MASK
                        : this.apply(v, k, isUser);
            // HWID device of a computer: deviceModel carries the computer name, e.g. "DESKTOP-QQNA3B4_x86_64"
            if (strict && typeof obj.deviceModel === 'string' && 'hwid' in obj) out.deviceModel = this.pcName(obj.deviceModel, obj.platform);
            return out;
        }
        return value;
    }

    /** User metadata is free-form (names, contacts, notes): in strict every text and number in it becomes a pseudonym. */
    applyUserMetadata(value: unknown): unknown {
        const filtered = this.apply(value);
        if (this.mode !== 'strict') return filtered;
        // `raw` keeps the original next to the filtered value, so a pseudonym always stands for the original
        const hide = (v: unknown, raw: unknown): unknown => {
            if (typeof v === 'number' || (typeof v === 'string' && v !== '' && v !== MASK && !isPseudonym(v)))
                return this.pseudo('note', raw !== null && typeof raw === 'object' ? v : raw);
            const at = (k: string | number) => (raw as Record<string | number, unknown> | null | undefined)?.[k];
            if (Array.isArray(v)) return v.map((x, i) => hide(x, at(i)));
            if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, hide(x, at(k))]));
            return v;
        };
        return hide(filtered, value);
    }

    /**
     * An answer may echo the arguments in fields that are normally shown as is (a rule condition, a free-form text).
     * A value equal to what restore() put into this call is shown the way it was sent. Only whole values are compared:
     * replacing inside a text would distort addresses and names that merely contain the same characters.
     */
    hideRestored(value: unknown, args: unknown): unknown {
        if (this.mode !== 'strict') return value;
        const sent = new Map<string, string>();
        eachText(args, (s) => {
            const restored = this.restoreText(s);
            if (restored === s) return;
            for (const t of s.match(PSEUDONYM_RE) ?? []) if (this.reverse.has(t)) sent.set(String(this.reverse.get(t)), t);
            sent.set(restored, s);
        });
        if (!sent.size) return value;
        const hide = (v: unknown): unknown => {
            if (typeof v === 'string') return sent.get(v) ?? v;
            if (Array.isArray(v)) return v.map(hide);
            if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, hide(x)]));
            return v;
        };
        return hide(value);
    }

    /** A string value: connection links and URL credentials; a config kept as text (JSON, YAML, base64 YAML) is masked inside. */
    private applyText(value: string, key: string, inUser: boolean): string {
        if (PEM_PRIVATE_RE.test(value)) return MASK;
        const decoded = decodeBase64Field(key, value);
        if (decoded !== null) return Buffer.from(this.applyText(decoded, '', inUser), 'utf8').toString('base64');
        if (/^\s*[[{]/.test(value)) {
            try {
                const parsed: unknown = JSON.parse(value);
                if (parsed && typeof parsed === 'object') return JSON.stringify(this.apply(parsed, '', inUser));
            } catch {
                /* not JSON — fall through to the text rules */
            }
        }
        let out = value.replace(LINK_RE, (_m, p: string) => `${p}://${MASK}`).replace(URL_CRED_RE, `$1${MASK}@`);
        if (looksLikeConfigText(out)) out = maskConfigText(out);
        return out;
    }

    /**
     * Filter free text (error messages from the panel): connection links are masked, and in strict mode
     * IP addresses, e-mails and any value already known under a pseudonym are replaced as well.
     */
    text(value: string): string {
        if (this.mode === 'off') return value;
        let out = value.replace(LINK_RE, (_m, p: string) => `${p}://${MASK}`).replace(URL_CRED_RE, `$1${MASK}@`);
        // an error may quote a config the panel rejected
        if (looksLikeConfigText(out)) out = maskConfigText(out);
        if (this.mode !== 'strict') return out;
        out = out.replace(IPV6_MAPPED_TEXT_RE, (m) => this.ipToken(m));
        out = out.replace(/\b\d{1,3}(\.\d{1,3}){3}\b/g, (m) => this.ipToken(m));
        out = out.replace(IPV6_TEXT_RE, (m) => (m.includes('::') || /[a-f]/i.test(m) ? this.ipToken(m) : m));
        out = out.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, (m) => String(this.pseudo('email', m)));
        for (const [token, real] of this.reverse) {
            const r = String(real);
            if (r.length >= 4 && out.includes(r)) out = out.split(r).join(token);
        }
        return out;
    }

    /**
     * Swap pseudonyms in tool arguments back to real values (locally, never through the chat).
     * A whole-string pseudonym gets the original value (also a number), one inside a longer text
     * (a config sent as JSON / YAML) is replaced in place.
     */
    restore(value: unknown, key = ''): unknown {
        if (this.mode !== 'strict') return value;
        if (typeof value === 'string') {
            if (this.reverse.has(value)) return this.reverse.get(value);
            // a config sent as base64 (encodedTemplateYaml): restore inside the decoded text, encode back
            const decoded = decodeBase64Field(key, value);
            if (decoded !== null) {
                const restored = this.restoreText(decoded);
                return restored === decoded ? value : Buffer.from(restored, 'utf8').toString('base64');
            }
            return this.restoreText(value);
        }
        if (Array.isArray(value)) return value.map((v) => this.restore(v));
        if (value && typeof value === 'object') {
            const out: Record<string, unknown> = {};
            for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = this.restore(v, k);
            return out;
        }
        return value;
    }

    private restoreText(value: string): string {
        return value.replace(PSEUDONYM_RE, (t) => (this.reverse.has(t) ? String(this.reverse.get(t)) : t));
    }
}

/**
 * Pseudonyms left in tool arguments after restore(): unknown to this server (another session, a restart without
 * REMNAWAVE_PRIVACY_SALT, basic mode). Sent to the panel they would end up in a config as is
 * (e.g. an Xray rule "ip": ["ip~b2b804"] breaks every client), so the call is refused instead.
 */
export function unknownPseudonyms(value: unknown): string[] {
    const found = new Set<string>();
    eachText(value, (s) => {
        for (const m of s.match(PSEUDONYM_RE) ?? []) found.add(m);
    });
    return [...found];
}
