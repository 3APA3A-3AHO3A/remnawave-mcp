# Several panels

One server can work with several Remnawave panels at once. The number of tools stays the same as with one panel — each tool gets a required `panel` argument limited to the names of your panels:

- the assistant picks the panel from your question ("on panel second"); if unsure, it asks or checks every panel and labels the results;
- every answer starts with a `[panel: name]` line, and the `list_panels` tool shows the connected panels, their versions and the version of this server (`mcpServer`);
- user IDs and node/host UUIDs belong to one panel — a request never goes to the wrong panel, and without `panel` it is not sent at all;
- version check, GeoCheck repeat limit and errors are per panel; one unreachable panel does not block the others;
- client pseudonyms are shared: an equal pseudonym means an equal value, even across panels (e.g. the same e-mail in both).

With one panel nothing changes: there is no `panel` argument and the settings are the same as before.

**Setup.** The first panel as usual, the others — the same variables with a number after `REMNAWAVE_`. Names are optional (default `panel1`, `panel2`, …), but clear names help the assistant:

```json
"env": {
  "REMNAWAVE_NAME": "main",
  "REMNAWAVE_BASE_URL": "https://panel.example.com",
  "REMNAWAVE_API_TOKEN": "PANEL_1_TOKEN",
  "REMNAWAVE_2_NAME": "second",
  "REMNAWAVE_2_BASE_URL": "https://panel2.example.net",
  "REMNAWAVE_2_API_TOKEN": "PANEL_2_TOKEN"
}
```

A third panel — `REMNAWAVE_3_…`, and so on, no limit. If the second panel is behind Caddy or Cloudflare Access — `REMNAWAVE_2_API_KEY`, `REMNAWAVE_2_CF_ACCESS_CLIENT_ID`, `REMNAWAVE_2_CF_ACCESS_CLIENT_SECRET`, `REMNAWAVE_2_HEADERS`.

- **Claude Desktop extension** — up to three panels: the panel 2 and panel 3 fields in the extension settings (**Settings → Extensions → Remnawave → Configure**). Empty fields — no panel.
- **Docker** — pass the second panel's variables too: `"-e", "REMNAWAVE_NAME", "-e", "REMNAWAVE_2_NAME", "-e", "REMNAWAVE_2_BASE_URL", "-e", "REMNAWAVE_2_API_TOKEN"`.
- The server is built for one contract version, so it is best to keep the panels on the same version. If one panel runs another version, the server warns about that panel. Do not change the contract version for it — the other panels would break; connect such a panel through a separate server (its own `mcpServers` block or a Docker image for its version).

The old way — a separate `mcpServers` block per panel — still works, but the assistant then gets two sets of identical tools, and some clients (Cursor and others) hit their tool count limit.
