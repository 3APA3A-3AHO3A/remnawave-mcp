# Installation

Install the server once on the computer (or server) where your AI client runs, then point the client to it — see [Connecting a client](clients.md).

> Using **Claude Desktop**? You can skip this — it has a one-click extension, see “Claude Desktop” in [Connecting a client](clients.md).

## Option 1 — from source (Node.js)

Requires [Node.js](https://nodejs.org) 22+ and Git. Windows:

```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```

Restart PowerShell, then build the server:

```powershell
cd C:\Tools
git clone https://github.com/3APA3A-3AHO3A/remnawave-mcp.git
cd remnawave-mcp
npm ci
npm run build
npm run list-tools
```

The last line should look like `84 API tools + 7 extra (contract 3.4.11)`. The server is the file `C:\Tools\remnawave-mcp\dist\index.js` — you will need its path in the client settings.

macOS / Linux: same commands, any path (e.g. `~/remnawave-mcp`).

Panel is not 3.4.x? Install the contract for your version and rebuild:

```powershell
npm i @remnawave/backend-contract@<panel_version> --save-exact
npm run build
```

## Option 2 — Docker

No Node.js needed — just Docker. Most convenient on the panel server: Docker is already there (Remnawave itself runs in Docker).

```bash
docker pull ghcr.io/3apa3a-3aho3a/remnawave-mcp:3.4
```

- `:3.4` — image for panel 3.4.x; there are also `:3.3`, `:3.2`, `:3.1`, `:3.0` and `:latest` (current stable). amd64 and arm64, runs as non-root.
- In the client settings use `docker run` instead of `node` and a file path — ready blocks are in [Connecting a client](clients.md).
- `-e REMNAWAVE_API_TOKEN` without a value passes the token from the environment, so it doesn't show up in the process list (`ps`).

**Straight to the panel container**, bypassing nginx / Cloudflare and the internet — attach the MCP container to the panel's Docker network:

```bash
docker network ls                      # the default install uses remnawave-network
docker ps --format '{{.Names}}'        # the panel container is usually remnawave
```

and use the URL `http://remnawave:3000` and `docker run -i --rm --network remnawave-network …` in the client settings. With an `http://…` URL the server adds the headers a reverse proxy normally sets (`X-Forwarded-Proto`, `X-Forwarded-For`). If the panel still returns an error, use the external `https://` URL.

> ⚠ **Security on a server.** The MCP gives the AI convenient tools and hides secrets, but it does **not** sandbox console agents (Claude Code, Codex, Gemini CLI, etc.): with shell access to the server an agent can run any command. Run such agents on a production server **as non-root**, don't enable “allow everything”, and give the panel token `read` scopes only.
