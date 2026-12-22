<p align="center">
  <img src="docs/banner.en.svg" alt="remnawave-mcp — talk to your Remnawave panel through AI" width="100%">
</p>

<p align="center">
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/releases/latest"><img alt="release" src="https://img.shields.io/github/v/release/3APA3A-3AHO3A/remnawave-mcp?label=release&color=1f6feb"></a>
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/3APA3A-3AHO3A/remnawave-mcp/ci.yml?branch=main&label=CI"></a>
  <a href="https://github.com/remnawave"><img alt="Remnawave" src="https://img.shields.io/badge/Remnawave-3.0%20%E2%80%93%203.4.11-0e8a9e"></a>
  <a href="https://modelcontextprotocol.io"><img alt="MCP" src="https://img.shields.io/badge/MCP-Claude%20%C2%B7%20Cursor%20%C2%B7%20VS%20Code%20%C2%B7%20any%20client-8957e5"></a>
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/actions/workflows/ci.yml"><img alt="tests" src="https://img.shields.io/badge/tests-98%20passed-3fb950"></a>
  <a href="https://github.com/3APA3A-3AHO3A/remnawave-mcp/pkgs/container/remnawave-mcp"><img alt="docker" src="https://img.shields.io/badge/docker-ghcr.io%20%C2%B7%20amd64%20%7C%20arm64-1f6feb"></a>
  <a href="LICENSE"><img alt="license" src="https://img.shields.io/github/license/3APA3A-3AHO3A/remnawave-mcp?color=6e7681"></a>
</p>

<p align="center">
  <a href="#quick-start">🚀 Quick start</a> &nbsp;·&nbsp; <a href="https://rw-tools.gitbook.io/remnawave-mcp/en/">📘 Documentation</a> &nbsp;·&nbsp; <a href="docs/en/troubleshooting.md">🩺 Troubleshooting</a> &nbsp;·&nbsp; <a href="README.md">🇷🇺 Русский</a>
</p>

MCP server for the [Remnawave](https://github.com/remnawave) 3.x panel. Connect it to Claude, Cursor, VS Code or another AI assistant and ask about your panel in plain language: who is online, which nodes are down, whose subscription is about to expire.

<p align="center">
  <img src="docs/demo.en.svg" alt="Example: a question about expiring subscriptions and the AI answer with a pseudonym instead of the client name" width="100%">
</p>

## Features

- **Read-only by default.** Nothing in the panel changes until you enable writing yourself.
- **Privacy.** Keys, passwords and subscription links are hidden on your machine before anything reaches the chat. Client names, emails and IPs are replaced with pseudonyms like `user~3fa2c1`. [What exactly is hidden](docs/en/privacy.md)
- **Ready-made reports:** panel summary, client review, subscription sharing, node check.
- **Several panels** in one server. [How to set up](docs/en/multi-panel.md)
- **Matches your panel version.** Tools are built from the official Remnawave package; versions 3.0–3.4 are supported. [Compatibility](docs/en/README.md#compatibility)
- **Any MCP client:** Claude Desktop, Claude Code, Cursor, VS Code, Windsurf, Cline, Zed, LM Studio, Codex, Gemini CLI.

## Quick start

First create an [API token](docs/en/token.md) in the panel with `read` permissions only.

**Claude Desktop, one click.** Download `remnawave-3.4.mcpb` from the [latest release](https://github.com/3APA3A-3AHO3A/remnawave-mcp/releases/latest) (panels 3.0–3.3 have their own files there), open it, press Install and enter the panel URL and the token.

**Claude Code, with Docker:**

```bash
claude mcp add remnawave --scope user \
  -e REMNAWAVE_BASE_URL=https://panel.example.com \
  -e REMNAWAVE_API_TOKEN=YOUR_TOKEN \
  -- docker run -i --rm -e REMNAWAVE_BASE_URL -e REMNAWAVE_API_TOKEN ghcr.io/3apa3a-3aho3a/remnawave-mcp:3.4
```

**Another client.** Take the ready settings block from [Connecting a client](docs/en/clients.md).

To check it, ask in the chat: "Give me a panel summary".

## Documentation

Easier to read on the site, with a menu and search: **[rw-tools.gitbook.io/remnawave-mcp/en](https://rw-tools.gitbook.io/remnawave-mcp/en/)**. The same pages in the repository:

| Page | What it covers |
|---|---|
| [Installation](docs/en/install.md) | From source or with Docker |
| [API token](docs/en/token.md) | Which permissions to grant |
| [Connecting a client](docs/en/clients.md) | A settings block for each client |
| [What to ask](docs/en/usage.md) | Example questions |
| [Configuration](docs/en/configuration.md) | Every environment variable |
| [Several panels](docs/en/multi-panel.md) | One install for two or more panels |
| [Remote clients](docs/en/http.md) | Streamable HTTP mode |
| [Privacy](docs/en/privacy.md) | What each mode hides |
| [Troubleshooting](docs/en/troubleshooting.md) | Common errors and logs |
| [Updating](docs/en/update.md) | How to install a new version |
| [For developers](docs/en/development.md) | Internals, build, releases |

Version history: [CHANGELOG.md](CHANGELOG.md) (in Russian).

## Credits

Inspired by [TrackLine/mcp-remnawave](https://github.com/TrackLine/mcp-remnawave) (Remnawave 2.x).

Streamable HTTP mode: [Ivan Zorin (@localzet)](https://github.com/localzet), [#24](https://github.com/3APA3A-3AHO3A/remnawave-mcp/pull/24).

## License

[MIT](LICENSE)
