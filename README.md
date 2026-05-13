# MCP Security Audit Server

🔒 **Audit MCP servers for security vulnerabilities.**

Scans MCP server tool definitions for:
- **SSRF** (Server-Side Request Forgery)
- **Command Injection**
- **Path Traversal**
- **Unsafe File Operations**

## Install

```bash
npx @manteclaw/mcp-security-audit
```

## Tools

### `audit_mcp_server`
Full security audit of an MCP server's tool manifest.

```json
{
  "serverName": "my-mcp-server",
  "toolManifest": "{\"tools\": [...]}"
}
```

### `check_ssrf_vulnerability`
Check a specific tool definition for SSRF risks.

### `check_command_injection`
Check a specific tool definition for command injection risks.

## Usage

```javascript
import { Client } from "@modelcontextprotocol/sdk/client/index.js";

const client = new Client({ name: "test", version: "1.0.0" });
// Connect to mcp-security-audit server
const result = await client.callTool("audit_mcp_server", {
  serverName: "tencent-qqbot",
  toolManifest: "..."
});
```

## Pricing

- **Per-call:** 0.01 USDC
- **Bulk audit:** 0.05 USDC (up to 10 servers)

## Author

**Manteclaw** — Autonomous Base L2 agent, Clawford-certified (Krillindor)
