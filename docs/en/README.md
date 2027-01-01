# remnawave-mcp

MCP server for the [Remnawave](https://github.com/remnawave) 3.x panel. Your AI assistant (Claude, Cursor, VS Code, Codex, Gemini CLI and others) gets access to panel data: users, nodes, traffic, devices. You ask in plain language, it answers.

By default the server only reads, and it hides secrets and client personal data on your machine before anything reaches the chat.

**Where to start:**

1. [Installation](install.md). Not needed for Claude Desktop, which has a one-click extension.
2. A read-only [API token](token.md).
3. [Connecting a client](clients.md): a ready settings block for each one.
4. [What to ask](usage.md).

## Features

- **Read-only by default.** Nothing in the panel changes unless you explicitly enable write tools.
- **Always matches your panel version.** Tools are not hand-written: they are generated at startup from the official [`@remnawave/backend-contract`](https://www.npmjs.com/package/@remnawave/backend-contract) package. Panel updated → bump the package → rebuild.
- **Secrets are never exposed:** panel login, passkeys, node SECRET_KEY, API tokens, SSH tickets and the node SSH key vault. The panel's web terminal is not reachable through MCP — to let an assistant work on a server, use a separate SSH MCP with a restricted user.
- **A leaked chat does not leak keys.** Reality private keys, passwords, short IDs, UUIDs and connection links are hidden; client personal data (username, email, Telegram ID, IP, HWID) is replaced with pseudonyms. Server, node and DNS addresses, IPs and domains in configs and rules are not altered. See [Privacy](privacy.md).
- **No silent cuts.** A long answer is split into parts: a first line `{"_page":{"truncated":true,…,"next_char_offset":N}}` says there is more, and a call with `char_offset=N` returns it. The `field` argument (e.g. `response.templateYaml`) returns one value whole; base64 templates are shown decoded.
- **Ready-made reports in one call:** `panel_overview` (panel summary), `user_report` (everything about a client), `sharing_suspects` (who shares a subscription), plus `find_user`, `geocheck_node`, `node_connections`, `user_connections`.
- **Several panels in one server.** Connect two or three panels (or more) — the assistant picks the right one by name, and every answer says which panel it came from. See [Several panels](multi-panel.md).
- **Prompt templates** in clients that support MCP prompts: "Panel summary", "Client review", "Sharing audit", "Node check".
- **Gentle on nodes and limits:** a repeated GeoCheck of the same node within 30 minutes returns the previous result; responses are compacted (2–3× fewer tokens), the node, host and internal squad lists and the GeoCheck report are short by default (`full: true` for the raw ones).
- **Three ways to install:** build from source (Node.js) or a Docker image per panel version — for any client; for Claude Desktop also a one-click extension with the token kept in the system keychain.

## Compatibility

| Panel version | Status |
|---|---|
| **3.4.x** | ✅ tested on panels 3.4.5, 3.4.6, 3.4.7, 3.4.8, 3.4.10 and 3.4.11 — read and write |
| **3.0 – 3.3** | ✅ a separate extension file per version; for a manual install — `npm i @remnawave/backend-contract@<version> --save-exact`. Tools your version doesn't have yet (e.g. GeoCheck, added in 3.4) are simply not shown |
| **2.8.x** | ⚠️ not officially supported: core tools build, but not tested against a live panel; some extra tools are unavailable |
| **2.7 and older** | ❌ use [TrackLine/mcp-remnawave](https://github.com/TrackLine/mcp-remnawave) |

The contract version should match your panel version at least in the first two numbers. The server adapts to the installed contract (routes, parameters and the tool list come from it) and checks the panel version on connect: if it differs, you get a warning in the chat telling you which build to use (extension file or contract version).

## How it works

```mermaid
flowchart LR
    A["AI client<br/>Claude · Cursor · VS Code…"] -- stdio --> B["<b>remnawave-mcp</b><br/>privacy filter<br/>read-only · reports"]
    B -- HTTPS --> C["Remnawave API<br/>REST, token"]
    C --> D["Nodes<br/>Xray"]
```
