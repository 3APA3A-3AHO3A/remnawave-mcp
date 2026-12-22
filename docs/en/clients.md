# Connecting a client

Every client needs the same thing: the command that starts the server and two variables — `REMNAWAVE_BASE_URL` (panel URL) and `REMNAWAVE_API_TOKEN` ([token](token.md)). Only the place to put them differs.

The examples use a server built from source in `C:\Tools\remnawave-mcp` (backslashes are doubled in JSON: `\\`). On macOS / Linux use your path, e.g. `/home/user/remnawave-mcp/dist/index.js`.

**Via Docker** — in any example replace `command` and `args`:

```json
"command": "docker",
"args": ["run", "-i", "--rm", "-e", "REMNAWAVE_BASE_URL", "-e", "REMNAWAVE_API_TOKEN", "ghcr.io/3apa3a-3aho3a/remnawave-mcp:3.4"],
```

**Several panels** — add the variables of the second panel to the same block (`REMNAWAVE_2_BASE_URL`, `REMNAWAVE_2_API_TOKEN`, …), see [Several panels](multi-panel.md).

Open your client:

## Claude Desktop

**One-click extension** (easiest, no Node.js needed — Claude Desktop ships its own):

1. Check your panel version — it is shown at the bottom of the Remnawave panel (e.g. `3.4.5`). Open the [latest release](https://github.com/3APA3A-3AHO3A/remnawave-mcp/releases/latest) and download the matching file:

| Panel | File |
|---|---|
| 3.4.x | `remnawave-3.4.mcpb` |
| 3.3.x | `remnawave-3.3.mcpb` |
| 3.2.x | `remnawave-3.2.mcpb` |
| 3.1.x | `remnawave-3.1.mcpb` |
| 3.0.x | `remnawave-3.0.mcpb` |

   Picked the wrong one? The server compares versions and tells you in the chat which file you need.
2. Double-click the file (or drag it into **Claude → Settings → Extensions**).
3. Click **Install** and fill in the **panel 1 URL** and **panel 1 API token**. Other fields can stay empty. A second and third panel go into the panel 2 and panel 3 fields (name, URL, token), see [Several panels](multi-panel.md).
4. Done — ask in the chat: "Give me a panel summary".

The token is stored in the Windows/macOS keychain, not as plain text. To update, download the new `.mcpb` and open it the same way. An extension connects **up to three** panels; for more than three, or a second/third panel behind Caddy or Cloudflare Access, set it up manually as below.

**Manually** (server [from source](install.md#option-1--from-source-nodejs) or Docker): **Claude → Settings → Developer → Edit Config**. Fully quit Claude (tray → Quit), then add this right after the first `{` in `claude_desktop_config.json`:

```json
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  },
```

Keep the trailing comma if the file has other settings. Start Claude — in **Settings → Developer** the server should be **running**. Full example: [`examples/claude_desktop_config.example.json`](https://github.com/3APA3A-3AHO3A/remnawave-mcp/blob/main/examples/claude_desktop_config.example.json).

## Claude Code

One command:

```bash
claude mcp add remnawave --scope user -e REMNAWAVE_BASE_URL=https://panel.example.com -e REMNAWAVE_API_TOKEN=YOUR_TOKEN -- node /path/to/remnawave-mcp/dist/index.js
```

Via Docker (e.g. Claude Code right on the panel server):

```bash
claude mcp add remnawave --scope user \
  -e REMNAWAVE_BASE_URL=https://panel.example.com \
  -e REMNAWAVE_API_TOKEN=YOUR_TOKEN \
  -- docker run -i --rm -e REMNAWAVE_BASE_URL -e REMNAWAVE_API_TOKEN ghcr.io/3apa3a-3aho3a/remnawave-mcp:3.4
```

- `--scope user` — available in every project.
- Several panels in one server — add `-e REMNAWAVE_NAME=main -e REMNAWAVE_2_NAME=… -e REMNAWAVE_2_BASE_URL=… -e REMNAWAVE_2_API_TOKEN=…`, see [Several panels](multi-panel.md).
- `--scope local` — only in the current project. Handy for **different panels in different projects**: run `claude mcp add` in each project with its own URL and token. The settings live in your personal Claude Code config, not in the repository.
- Avoid `--scope project`: it writes the server with its token into `.mcp.json`, which usually ends up in git.
- Check: `claude mcp list` — the server should be `✓ Connected`.

## Cursor

`~/.cursor/mcp.json` — for all projects, or `.cursor/mcp.json` in a project. The server shows up in **Settings → MCP**.

```json
{
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  }
}
```

## VS Code (GitHub Copilot)

`.vscode/mcp.json` in a project, or the **MCP: Open User Configuration** command for all projects. The key here is `servers`; VS Code asks for the token on first start and keeps it in secure storage — it never lands in the file.

```json
{
  "inputs": [
    { "type": "promptString", "id": "remnawave-token", "description": "Remnawave API token", "password": true }
  ],
  "servers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "${input:remnawave-token}"
      },
      "type": "stdio"
    }
  }
}
```

Prompt templates in Copilot chat — via “/”.

## Windsurf

**Settings → Cascade → MCP Servers → View raw config** opens `mcp_config.json`.

```json
{
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  }
}
```

## Cline

The **MCP Servers** icon in the Cline panel → **Configure** → **Configure MCP Servers** opens `cline_mcp_settings.json`.

```json
{
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  }
}
```

## Zed

The **zed: open settings file** command (or **Settings → AI → MCP Servers**). The key here is `context_servers`.

```json
{
  "context_servers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  }
}
```

## LM Studio

**Program** tab on the right → **Install → Edit mcp.json**.

```json
{
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  }
}
```

## Codex CLI

`~/.codex/config.toml` (TOML):

```toml
[mcp_servers.remnawave]
command = "node"
args = ['C:\Tools\remnawave-mcp\dist\index.js']

[mcp_servers.remnawave.env]
REMNAWAVE_BASE_URL = "https://panel.example.com"
REMNAWAVE_API_TOKEN = "YOUR_TOKEN"
```

## Gemini CLI

`~/.gemini/settings.json` — for all projects, or `.gemini/settings.json` in a project.

```json
{
  "mcpServers": {
    "remnawave": {
      "command": "node",
      "args": ["C:\\Tools\\remnawave-mcp\\dist\\index.js"],
      "env": {
        "REMNAWAVE_BASE_URL": "https://panel.example.com",
        "REMNAWAVE_API_TOKEN": "YOUR_TOKEN"
      }
    }
  }
}
```
