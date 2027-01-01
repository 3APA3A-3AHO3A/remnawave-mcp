# Privacy

Everything the server returns ends up in the chat history, so panel responses are filtered **on your machine**, before they reach the model.

| Data | `strict` (default) | `basic` | `off` |
|---|---|---|---|
| Reality private keys & shortId(s), UUIDs and `auth` of cascade outbounds in snippets, passwords and UUIDs that host mappers write into the config, SECRET_KEY, VLESS Encryption server keys (inbound `decryption`), passwords (incl. in node proxy URLs), API keys and tokens, proxy logins and passwords (`user`/`pass` in Xray socks/http outbounds, `username`/`password` in mihomo and sing-box), proxy UUIDs, WireGuard keys, `Authorization`, `X-Api-Key` and `Cookie` headers, TLS private keys, the same inside configs kept as text (JSON strings, YAML and `encodedTemplateYaml` of subscription templates), error texts | hidden | hidden | visible |
| VLESS UUID, `vless://`, `ss://`… links, subscription shortUuid & URL | hidden | hidden | visible |
| "Connection keys" and "raw subscription" tools | unavailable | unavailable | available |
| username, email, Telegram ID (incl. those allowed to sign in to the panel), client notes and metadata | pseudonym | visible | visible |
| client IP addresses (incl. with a port and in torrent-blocker reports; IPs in routing rules of configs are always shown as is), HWID (incl. device IDs in User-Agent), client computer names (`DESKTOP-…`) | pseudonym | visible | visible |
| node and host addresses, DNS, IPs and domains in configs, profiles, templates and routing rules | visible | visible | visible |
| panel user ID, status, traffic, dates, nodes, statistics | visible | visible | visible |

**Pseudonyms.** Instead of `ivan_petrov` the model sees `user~dca596`, instead of an IP — `ip~f055f3`. Equal values get equal pseudonyms, so the model can still notice "two clients share an IP" without learning it. A pseudonym can be passed back as a tool argument — the server resolves it locally, also inside a text. An unknown pseudonym (from an earlier session) is never sent to the panel — the call fails; a write containing `[hidden]` is refused too, so a mask never replaces a real password or key.

Need the real data? Open the client in the panel by their ID.

**Limits:** whatever you type into the chat yourself (e.g. "find Telegram ID 123…") stays in the chat. Prefer panel user IDs or pseudonyms.

Also:
- With the extension the token is kept in the system keychain; with a manual install — only in your MCP client config, never in the repository.
- Every change is checked by automated tests: if anything starts letting keys or client data through, CI turns red.
- Use a dedicated read-only token so it can be revoked without touching bots or monitoring.
