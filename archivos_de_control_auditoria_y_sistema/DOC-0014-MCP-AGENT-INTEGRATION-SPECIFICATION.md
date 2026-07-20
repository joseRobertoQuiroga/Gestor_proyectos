# DOC-0014 — MCP Agent Integration Specification
# AI Project Governance Platform

## Metadata
- **Document ID:** DOC-0014
- **Title:** MCP Agent Integration Specification
- **Version:** 1.0.0
- **Status:** Approved
- **Phase:** Sprint 08 — Agent Integration
- **Owner:** Product Architecture
- **Last Updated:** 2026-07-13

---

## 1. Purpose

Define the standard protocol, architecture, and integration contracts for connecting external AI agents to the AI Project Governance Platform using the **Model Context Protocol (MCP)**.

This document ensures that any AI agent—regardless of provider—can interact with the governance platform's capabilities in a standardized, auditable, and provider-independent manner.

---

## 2. Protocol Selection: MCP (Model Context Protocol)

### 2.1 Why MCP

MCP (by Anthropic) is the industry-standard protocol for exposing structured tool capabilities to AI agents. It operates over **JSON-RPC 2.0** and supports two transports:

| Transport | Use Case | Latency |
|---|---|---|
| **stdio** | Local agents (opencode, Claude Desktop, Cursor, Windsurf) | ~0ms overhead |
| **HTTP+SSE** | Remote agents, LangChain, API-based integrations | Network-dependent |

### 2.2 Agent Compatibility Matrix

| Agent / Platform | Protocol | Config Method | Status |
|---|---|---|---|
| **opencode (SST)** | MCP stdio | `.opencode/config.json` | ✅ Implemented |
| **Claude Desktop** | MCP stdio | `claude_desktop_config.json` | ✅ Config provided |
| **Cursor** | MCP stdio | `.cursor/mcp.json` | ✅ Compatible |
| **Windsurf** | MCP stdio | `~/.windsurf/mcp.json` | ✅ Compatible |
| **VS Code + MCP ext** | MCP stdio | `.vscode/mcp.json` | ✅ Compatible |
| **LangChain (Python)** | HTTP+SSE | `MCPToolkit` adapter | 🔄 Phase 9 |
| **OpenAI Assistants** | HTTP wrapper | Thin adapter | 🔄 Phase 9 |
| **Ollama / LM Studio** | MCP stdio | Config file | ✅ Compatible |

---

## 3. MCP Server Architecture

### 3.1 File Location
```
platform/mcp-server.ts
```

### 3.2 Transport
- **Primary:** stdio (JSON-RPC 2.0 over stdin/stdout)
- **Server does NOT use console.log** — all diagnostics go to `stderr` to avoid corrupting the JSON-RPC stream

### 3.3 Integration with Domain
The MCP server is a **thin inbound adapter** — it does not contain business logic. It calls:
- `modules/workspace-adoption/scanner.ts` → project scanning
- `platform/db.ts` (Prisma) → all persistence operations

This respects the Hexagonal Architecture principle: MCP is just another transport, identical in responsibility to the REST layer.

---

## 4. Tool Surface (MCP Tools)

### 4.1 Read Tools (observe-only)

| Tool Name | Description | Key Output |
|---|---|---|
| `governance_list_projects` | List all adopted projects | id, name, state, health score |
| `governance_get_project` | Full project profile | Digital Twin + ExecutiveAnalysis + Health |
| `governance_get_health` | Health Baseline per dimension | 6 scores + findings + suggestions |
| `governance_get_recommendations` | Standards audit results | Per-standard pass/fail findings |
| `governance_list_adrs` | Architecture Decision Records | Full ADR list with context |
| `governance_get_activity_log` | Governance audit trail | Timestamped event log |

### 4.2 Write Tools (require human intent)

| Tool Name | Description | State Transition |
|---|---|---|
| `governance_adopt_project` | Scan directory → create Digital Twin | → Profiled |
| `governance_approve_standard` | Approve a governance standard | → Reviewed (when all approved) |
| `governance_activate` | Activate continuous governance | → Governed |
| `governance_create_adr` | Record architecture decision | → Evolving |
| `governance_generate_context` | Build AI context package | No state change |

### 4.3 Atomic Process Guarantees
Write tools that modify project state follow an atomic pattern:
1. Validate pre-conditions (project must exist, state must be correct)
2. Execute DB write
3. Record ActivityLog entry
4. Return result with new state

If the DB write fails, no ActivityLog is written. If the state transition fails, the DB row is not updated. No partial states are possible.

---

## 5. Configuration

### 5.1 opencode (Project-level)
File: `.opencode/config.json`
```json
{
  "mcpServers": {
    "governance": {
      "command": "node",
      "args": ["-r", "ts-node/register", "platform/mcp-server.ts"],
      "env": {
        "NODE_ENV": "production",
        "DATABASE_URL": "file:./prisma/dev.db"
      }
    }
  }
}
```

### 5.2 Claude Desktop (Global)
File: `%APPDATA%\Claude\claude_desktop_config.json`
```json
{
  "mcpServers": {
    "governance": {
      "command": "node",
      "args": ["-r", "ts-node/register", "C:/proyectos/Gestor_proyectos/platform/mcp-server.ts"],
      "env": {
        "DATABASE_URL": "file:./prisma/dev.db"
      }
    }
  }
}
```

### 5.3 Cursor / Windsurf
File: `.cursor/mcp.json` or `~/.windsurf/mcp.json`
```json
{
  "mcpServers": {
    "governance": {
      "command": "node",
      "args": ["-r", "ts-node/register", "platform/mcp-server.ts"]
    }
  }
}
```

---

## 6. Agent Workflow Example (opencode)

```
# opencode session with governance context
> What is the current health of the Gestor_proyectos project?

→ Agent calls: governance_list_projects()
→ Agent calls: governance_get_health(projectId: "Gestor_proyectos-XXXX")
→ Returns: architecture 95%, documentation 100%, testing 0%, observability 100%
→ Agent: "The project has strong architecture and documentation but ZERO testing coverage..."

> Adopt the project at C:\mis_proyectos\mi_api and tell me what you find

→ Agent calls: governance_adopt_project(path: "C:\\mis_proyectos\\mi_api")
→ Returns: Digital Twin + scores + executiveAnalysis
→ Agent: "Found a Node.js REST API with 60% overall health. Missing: tests, CI/CD pipeline..."

> Record the decision to use JWT for authentication

→ Agent calls: governance_create_adr(
    projectId: "...",
    title: "Use JWT for stateless authentication",
    context: "Need authentication without server-side session storage",
    decision: "Use JWT tokens with RS256 algorithm and 15-minute expiry",
    consequences: "Tokens cannot be revoked before expiry without a blacklist"
  )
→ Returns: ADR-0001 created, project state → Evolving
```

---

## 7. Security Considerations

| Concern | Mitigation |
|---|---|
| Path traversal in `adopt_project` | `path.resolve()` + existence check before scan |
| File content injection in `generate_context` | `startsWith(project.path)` sandbox check on all file reads |
| Unauthorized state transitions | Pre-condition checks: state must be correct before transition |
| Audit completeness | Every write tool writes an ActivityLog entry before returning |
| MCP server crashes | `process.stderr` for all errors; main() wrapped in try/catch with exit(1) |

---

## 8. npm Scripts

```bash
# Start REST server (web UI + API)
npm start

# Start MCP server (stdio, for agent integration)
npm run mcp

# Both can run simultaneously (different processes)
```

---

## 9. Future Evolution

| Enhancement | Phase | Notes |
|---|---|---|
| HTTP+SSE transport for remote agents | Phase 9 | Same tools, different transport |
| LangChain MCPToolkit adapter | Phase 9 | Python wrapper |
| Tool-level rate limiting | Phase 9 | Prevent runaway agent adoption loops |
| Read-only mode flag | Phase 9 | Agents with observe-only access |
| Webhook notifications for state changes | Phase 10 | Push-based agent triggers |

---

## 10. References
- MCP Specification: https://modelcontextprotocol.io/docs
- opencode Documentation: https://opencode.ai
- Platform REST API: `platform/server.ts`
- MCP Server Implementation: `platform/mcp-server.ts`
- opencode Config: `.opencode/config.json`
