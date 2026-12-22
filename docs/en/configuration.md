# Configuration

| Variable | Required | Description |
|---|---|---|
| `REMNAWAVE_BASE_URL` | yes | Panel URL: `https://panel.example.com` (no `/api`) |
| `REMNAWAVE_API_TOKEN` | yes | API token |
| `REMNAWAVE_NAME` | no | Panel name for the assistant (latin letters, digits, `-`, `_`), default `panel1`. Only matters with several panels |
| `REMNAWAVE_2_BASE_URL`, `REMNAWAVE_2_API_TOKEN`, `REMNAWAVE_2_NAME` | no | Second panel; third — `REMNAWAVE_3_…` and so on. Per number as well: `REMNAWAVE_2_API_KEY`, `REMNAWAVE_2_HEADERS`, `REMNAWAVE_2_CF_ACCESS_CLIENT_ID`, `REMNAWAVE_2_CF_ACCESS_CLIENT_SECRET`. See [Several panels](multi-panel.md) |
| `REMNAWAVE_READONLY` | no | `true` by default. `false` enables write tools (the token needs `write` too) |
| `REMNAWAVE_PRIVACY` | no | `strict` by default (secrets and client data), `basic` (secrets only) or `off` — see [Privacy](privacy.md) |
| `REMNAWAVE_PRIVACY_SALT` | no | Any long string — keeps pseudonyms stable across restarts |
| `REMNAWAVE_SHOW_SECRETS` | no | Legacy: `true` is the same as `REMNAWAVE_PRIVACY=off` (filter off, key tools exposed). Use `REMNAWAVE_PRIVACY` |
| `REMNAWAVE_API_KEY` | no | `X-Api-Key` header — panel behind Caddy with a secret path |
| `REMNAWAVE_HEADERS` | no | Extra headers for every request, JSON: `{"X-Name": "value"}` |
| `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` | no | Panel behind Cloudflare Access |
| `REMNAWAVE_TOOLS_EXCLUDE` | no | Hide tools (comma-separated) |
| `REMNAWAVE_TOOLS_INCLUDE` | no | Expose only these tools |
| `REMNAWAVE_MAX_RESPONSE_CHARS` | no | Size of one part of an answer, default 60000. A long answer is split into parts (`char_offset`), nothing is dropped. 0 — no limit |
| `REMNAWAVE_COMPACT` | no | `true` by default — compact responses without empty fields and duplicates. `false` — as returned by the panel |
| `REMNAWAVE_MAX_PAGE_SIZE` | no | Cap for list page size per request, default 200 (0 — no cap). Exception: `sharing_suspects` reads up to 1000 latest subscription requests by design (`records`) |
| `REMNAWAVE_GEOCHECK_COOLDOWN_MIN` | no | At most one GeoCheck per node every N minutes, default 30 (0 — no limit) |
| `REMNAWAVE_CONNECTIONS_COOLDOWN_MIN` | no | Same for connection lists, default 2 |
| `REMNAWAVE_TIMEOUT_MS` | no | Request timeout, default 30000 (0 — no timeout) |

URL, token, name and headers without a number (`REMNAWAVE_BASE_URL`, `REMNAWAVE_API_KEY`, `REMNAWAVE_HEADERS`, `CF_ACCESS_…`) belong to the first panel, numbered ones — to the panel with that number. All other settings (`REMNAWAVE_READONLY`, `REMNAWAVE_PRIVACY`, limits, timeout) are shared by all panels.
