# Updating

- **Claude Desktop extension** — download the new `.mcpb` from the [latest release](https://github.com/3APA3A-3AHO3A/remnawave-mcp/releases/latest) and open it.
- **Docker** — `docker pull ghcr.io/3apa3a-3aho3a/remnawave-mcp:3.4`.
- **From source:**

```powershell
cd C:\Tools\remnawave-mcp
git pull
npm ci
npm run build
```

Restart the client after updating.

Once a day GitHub Actions compares the latest **stable** Remnawave panel release with the contract version in the project and, if a new one is out, opens a Pull Request with the updated and built project and runs the regular CI checks on it. Intermediate contract builds between releases are skipped.
