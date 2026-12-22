# For developers

## How it works

In `@remnawave/backend-contract` every API endpoint is described as a "command": URL, method, zod schemas and a read/write mark. At startup the server walks through all commands and turns each into an MCP tool, validating arguments with the same schemas the panel uses. That is why the code barely depends on the Remnawave version.

```
src/
  index.ts     — entry point: settings, tool selection, start
  server.ts    — MCP server: tool list, argument checks, calls, prompts
  registry.ts  — tools generated from the contract, block lists
  extras.ts    — reports and convenience tools (panel_overview, user_report, …)
  validate.ts  — argument checks and safe values in request paths
  views.ts     — compact views of responses (get_nodes, …)
  hints.ts     — warnings for write tools
  prompts.ts   — prompt templates (MCP prompts)
  redact.ts    — privacy filter: secrets and pseudonyms
  format.ts    — compact output and shortening of long lists
  limits.ts    — GeoCheck repeat limits and list size cap
  version.ts   — panel version vs. build version check
  client.ts    — HTTP requests to the panel
  http.ts      — Streamable HTTP mode for remote clients
  config.ts    — environment variables, list of panels
```

## Build, tests and releases

## How it works

```bash
npm test                    # 95 tests: privacy (nothing leaks), reports, limits, tool list, several panels
npm run pack:mcpb           # extension for the current version → build/remnawave-3.4.mcpb
npm run pack:mcpb -- --all  # for every 3.x version → build/remnawave-3.0.mcpb … remnawave-3.4.mcpb
```

- **CI** on every push: build, tests, `npm audit`, extension build (downloadable from Actions → run → Artifacts).
- **Release:** bump the version in `package.json`, add a `CHANGELOG.md` section, merge into `main`. GitHub runs the tests, creates the `vX.Y.Z` tag and a release with the CHANGELOG text, attaches `.mcpb` files for every 3.x version and publishes the Docker images. Manual releases still work: **Releases → Draft a new release** or `git push` of a tag.
- **Before a release** update the static badges at the top of both READMEs (supported Remnawave versions, number of tests) and, if the wording changes, the banner and the chat example in `docs/` (plain SVG, the text is edited like any file).
- **New panel version:** a daily workflow checks the latest stable Remnawave release and opens a PR with the updated contract.
