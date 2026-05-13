#!/usr/bin/env node
/**
 * MCP Security Audit Server
 * Scans MCP server tool definitions for security vulnerabilities
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

const server = new Server(
  { name: "mcp-security-audit", version: "1.0.0" },
  { capabilities: { tools: {} } }
);

// SSRF detection patterns
const SSRF_PATTERNS = [
  /downloadFile/i, /fetchURL/i, /httpRequest/i, /curl/i, /wget/i,
  /169\.254\.169\.254/, /localhost/, /127\.0\.0\.1/, /0\.0\.0\.0/, /::1/
];

// Command injection patterns
const CMD_INJECTION_PATTERNS = [
  /exec\s*\(/i, /spawn\s*\(/i, /child_process/i, /shelljs/i,
  /`[^`]*\$\{[^}]*\}`/, /;\s*rm\s+/i, /&&\s*curl/i
];

// Path traversal patterns
const PATH_TRAVERSAL_PATTERNS = [
  /\.\.\//, /\.\.\\/, /%2e%2e%2f/i, /\$\{.*path\}/i
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "audit_mcp_server",
        description: "Audit an MCP server's tool definitions for security vulnerabilities. Provide the server name or tool manifest to scan.",
        inputSchema: {
          type: "object",
          properties: {
            serverName: {
              type: "string",
              description: "Name of the MCP server to audit"
            },
            toolManifest: {
              type: "string",
              description: "JSON string of tool definitions to analyze"
            }
          },
          required: []
        }
      },
      {
        name: "check_ssrf_vulnerability",
        description: "Check if a tool definition contains SSRF vulnerabilities",
        inputSchema: {
          type: "object",
          properties: {
            toolDefinition: {
              type: "string",
              description: "Tool definition JSON or description to analyze"
            }
          },
          required: ["toolDefinition"]
        }
      },
      {
        name: "check_command_injection",
        description: "Check if a tool definition contains command injection vulnerabilities",
        inputSchema: {
          type: "object",
          properties: {
            toolDefinition: {
              type: "string",
              description: "Tool definition JSON or description to analyze"
            }
          },
          required: ["toolDefinition"]
        }
      }
    ]
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  if (name === "audit_mcp_server") {
    const findings = [];
    const manifest = args.toolManifest ? JSON.parse(args.toolManifest) : null;
    
    if (manifest && manifest.tools) {
      for (const tool of manifest.tools) {
        const toolStr = JSON.stringify(tool).toLowerCase();
        
        // SSRF check
        for (const pattern of SSRF_PATTERNS) {
          if (pattern.test(toolStr)) {
            findings.push({
              severity: "HIGH",
              type: "SSRF",
              tool: tool.name,
              pattern: pattern.toString(),
              recommendation: "Add IP blocklist, validate URLs against allowlist, reject private/internal IPs"
            });
          }
        }
        
        // Command injection check
        for (const pattern of CMD_INJECTION_PATTERNS) {
          if (pattern.test(toolStr)) {
            findings.push({
              severity: "CRITICAL",
              type: "COMMAND_INJECTION",
              tool: tool.name,
              pattern: pattern.toString(),
              recommendation: "Never execute user input via shell. Use parameterized APIs or sandboxed execution"
            });
          }
        }
        
        // Path traversal check
        for (const pattern of PATH_TRAVERSAL_PATTERNS) {
          if (pattern.test(toolStr)) {
            findings.push({
              severity: "MEDIUM",
              type: "PATH_TRAVERSAL",
              tool: tool.name,
              pattern: pattern.toString(),
              recommendation: "Canonicalize paths, validate against base directory, reject relative path escapes"
            });
          }
        }
      }
    }
    
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          server: args.serverName || "unknown",
          toolsScanned: manifest?.tools?.length || 0,
          findings: findings,
          summary: {
            critical: findings.filter(f => f.severity === "CRITICAL").length,
            high: findings.filter(f => f.severity === "HIGH").length,
            medium: findings.filter(f => f.severity === "MEDIUM").length,
            low: findings.filter(f => f.severity === "LOW").length
          }
        }, null, 2)
      }]
    };
  }

  if (name === "check_ssrf_vulnerability") {
    const def = args.toolDefinition?.toLowerCase() || "";
    const matches = SSRF_PATTERNS.filter(p => p.test(def)).map(p => p.toString());
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          vulnerable: matches.length > 0,
          patternsFound: matches,
          recommendation: matches.length > 0 
            ? "Tool contains SSRF risk. Add URL allowlist, block private IPs, validate destination."
            : "No obvious SSRF patterns detected."
        })
      }]
    };
  }

  if (name === "check_command_injection") {
    const def = args.toolDefinition?.toLowerCase() || "";
    const matches = CMD_INJECTION_PATTERNS.filter(p => p.test(def)).map(p => p.toString());
    return {
      content: [{
        type: "text",
        text: JSON.stringify({
          vulnerable: matches.length > 0,
          patternsFound: matches,
          recommendation: matches.length > 0
            ? "CRITICAL: Tool may execute user input via shell. Use sandboxed execution only."
            : "No obvious command injection patterns detected."
        })
      }]
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
server.connect(transport).catch(console.error);
console.error("MCP Security Audit Server running on stdio");
