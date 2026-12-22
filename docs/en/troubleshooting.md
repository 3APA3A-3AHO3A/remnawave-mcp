# Troubleshooting

**First check the server without a client** — in the server folder:

```powershell
$env:REMNAWAVE_BASE_URL="https://panel.example.com"; $env:REMNAWAVE_API_TOKEN="YOUR_TOKEN"; node dist/index.js
```

A line like `remnawave-mcp 1.6.7: 91 tools, read-only, privacy strict, https://panel.example.com` (with several panels — `… 2 panels: main (https://…), second (https://…)`) means the server starts (it then waits for a client — stop it with `Ctrl+C`). An error instead — look it up in the table.

**Which version is installed.** In Claude Desktop — in the caption of the first field of the extension settings (since 1.6.6); in any client — ask the assistant: `panel_overview` returns it (`mcpServer`).

| Symptom | Fix |
|---|---|
| The client shows the server with an error / red status | Check the settings block: commas, braces, `\\` in Windows paths; the path to `dist/index.js` exists (`npm run build`) |
| `Remnawave API 401` | Token expired or deleted — create a new one |
| `Remnawave API 403` | Token lacks `read` on a section — recreate it with the right scopes |
| `fetch failed` / `ENOTFOUND` / timeout | Panel unreachable or wrong `REMNAWAVE_BASE_URL` |
| `Specify the panel` / `Unknown panel` | Several panels are connected and the assistant did not say which one — name it in your question ("on panel main") |
| `Two panels are named …` | Two panels have the same name — set different `REMNAWAVE_NAME`, `REMNAWAVE_2_NAME`, … |
| Tools don't show up | Fully restart the client (Claude Desktop — tray → Quit) |

**Server logs** are shown by the client itself — usually in its MCP settings or output panel. Claude Desktop writes them to files: Windows `%APPDATA%\Claude\logs\mcp-server-<name>.log`, macOS `~/Library/Logs/Claude/`.
