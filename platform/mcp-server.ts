/**
 * AI Project Governance Platform — MCP Server
 * 
 * Exposes all governance tools via Model Context Protocol (MCP) over stdio.
 * Compatible with: opencode, Claude Desktop, Cursor, Windsurf, VS Code + MCP extension.
 * 
 * Transport: stdio (JSON-RPC 2.0)
 * Protocol: MCP (Model Context Protocol by Anthropic)
 * 
 * Usage:
 *   node -r ts-node/register platform/mcp-server.ts
 * 
 * opencode config (.opencode/config.json):
 *   { "mcpServers": { "governance": { "command": "node", "args": ["-r", "ts-node/register", "platform/mcp-server.ts"] } } }
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import path from 'path';
import fs from 'fs';
import { prisma } from './db';
import { scanLocalDirectory } from '../modules/workspace-adoption/scanner';
import { seedStandards, seedRules } from './seed-data';
import { getRelevantRules } from '../modules/knowledge/rag-router';
import { ExternalServicesAuditor } from '../modules/governance/external-auditor';

// ─── Server Instance ──────────────────────────────────────────────────────────
const server = new McpServer({
  name: 'ai-governance-platform',
  version: '1.0.0',
});

// ─── Helper ───────────────────────────────────────────────────────────────────
async function ensureWorkspace(): Promise<string> {
  let ws = await prisma.workspace.findFirst();
  if (!ws) {
    ws = await prisma.workspace.create({ data: { name: 'Default Workspace' } });
  }
  return ws.id;
}

async function recordActivity(projectId: string | null, action: string, details: string) {
  await prisma.activityLog.create({ data: { projectId, action, details } });
}

function parseModules(modulesStr: string): { list: string[]; executiveAnalysis?: any } {
  try {
    const parsed = JSON.parse(modulesStr);
    if (Array.isArray(parsed)) return { list: parsed };
    return parsed;
  } catch {
    return { list: [] };
  }
}

// ─── TOOL 1: List all projects ────────────────────────────────────────────────
server.tool(
  'governance_list_projects',
  'Lists all software projects adopted in the governance workspace. Returns name, state, health score, and path for each project.',
  {},
  async () => {
    const projects = await prisma.project.findMany({
      include: {
        healthBaselines: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    const result = projects.map(p => ({
      id: p.id,
      name: p.name,
      path: p.path,
      state: p.state,
      overallHealth: p.healthBaselines[0]?.overallScore ?? null,
      createdAt: p.createdAt,
    }));

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  }
);

// ─── TOOL 2: Adopt / scan a project ──────────────────────────────────────────
server.tool(
  'governance_adopt_project',
  'Scans a local directory and creates or updates its Digital Twin, Health Baseline, and Governance Recommendations. This is the entry point for bringing any project under governance.',
  { path: z.string().describe('Absolute path to the project directory to scan and adopt') },
  async ({ path: projectPath }) => {
    const wsId = await ensureWorkspace();

    if (!fs.existsSync(projectPath)) {
      return {
        content: [{ type: 'text', text: `ERROR: Path does not exist: ${projectPath}` }],
        isError: true,
      };
    }

    const scan = await scanLocalDirectory(projectPath);

    // Seed standards
    const standards = [
      { code: 'DOC-0002', name: 'Documentation Standard', description: 'Requires README.md and docs/ folder', category: 'Documentation', checklist: JSON.stringify([{ id: 'has_readme', name: 'Root README.md exists' }, { id: 'has_docs_folder', name: 'Documentation directory exists' }]) },
      { code: 'TS-0001', name: 'TypeScript Configuration Standard', description: 'Requires tsconfig.json and TS files', category: 'Architecture', checklist: JSON.stringify([{ id: 'has_tsconfig', name: 'tsconfig.json exists' }]) },
      { code: 'QA-0001', name: 'Quality & Automated Testing Standard', description: 'Requires test folder and testing framework', category: 'Testing', checklist: JSON.stringify([{ id: 'has_tests_folder', name: 'Tests folder exists' }, { id: 'has_test_tool', name: 'Testing framework configured' }]) },
      { code: 'OBS-0001', name: 'Observability & Logging Standard', description: 'Requires structured logger (pino/winston)', category: 'Observability', checklist: JSON.stringify([{ id: 'has_logger', name: 'Structured logger configured' }]) },
    ];

    for (const std of standards) {
      await prisma.standard.upsert({ where: { code: std.code }, update: std, create: std });
    }

    const project = await prisma.project.upsert({
      where: { id: scan.name },
      create: { id: scan.name + '-' + Date.now().toString().slice(-4), name: scan.name, path: path.resolve(projectPath), state: 'Discovered', workspaceId: wsId },
      update: { path: path.resolve(projectPath), state: 'Profiled' },
    });

    await prisma.digitalTwin.upsert({
      where: { projectId: project.id },
      create: { projectId: project.id, purpose: scan.purpose, techStack: JSON.stringify(scan.techStack), modules: JSON.stringify({ list: scan.modules, executiveAnalysis: scan.executiveAnalysis ?? null }), fileStructure: JSON.stringify(scan.fileStructure) },
      update: { purpose: scan.purpose, techStack: JSON.stringify(scan.techStack), modules: JSON.stringify({ list: scan.modules, executiveAnalysis: scan.executiveAnalysis ?? null }), fileStructure: JSON.stringify(scan.fileStructure) },
    });

    await prisma.healthBaseline.create({
      data: {
        projectId: project.id,
        overallScore: scan.health.overallScore,
        architectureScore: scan.health.architectureScore,
        documentationScore: scan.health.documentationScore,
        testingScore: scan.health.testingScore,
        securityScore: scan.health.securityScore,
        cicdScore: scan.health.cicdScore,
        observabilityScore: scan.health.observabilityScore,
        details: JSON.stringify(scan.health.details),
      },
    });

    await prisma.project.update({ where: { id: project.id }, data: { state: 'Profiled' } });
    await recordActivity(project.id, 'PROJECT_ADOPTED', `[MCP] Project "${scan.name}" adopted from ${projectPath}. Health: ${scan.health.overallScore}%.`);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            projectId: project.id,
            name: scan.name,
            state: 'Profiled',
            techStack: scan.techStack,
            overallHealthScore: scan.health.overallScore,
            scores: {
              architecture: scan.health.architectureScore,
              documentation: scan.health.documentationScore,
              testing: scan.health.testingScore,
              security: scan.health.securityScore,
              cicd: scan.health.cicdScore,
              observability: scan.health.observabilityScore,
            },
            executiveAnalysis: scan.executiveAnalysis,
          }, null, 2),
        },
      ],
    };
  }
);

// ─── TOOL 3: Get project full profile ────────────────────────────────────────
server.tool(
  'governance_get_project',
  'Returns the complete profile of an adopted project: Digital Twin (purpose, tech stack, executive analysis), Health Baseline scores, and current governance state.',
  { projectId: z.string().describe('The project ID (use governance_list_projects to find it)') },
  async ({ projectId }) => {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        digitalTwin: true,
        healthBaselines: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    if (!project) {
      return { content: [{ type: 'text', text: `ERROR: Project not found: ${projectId}` }], isError: true };
    }

    const dt = project.digitalTwin;
    const hb = project.healthBaselines[0];
    const modulesData = dt ? parseModules(dt.modules) : { list: [] };

    const result = {
      id: project.id,
      name: project.name,
      path: project.path,
      state: project.state,
      digitalTwin: dt ? {
        purpose: dt.purpose,
        techStack: JSON.parse(dt.techStack),
        modules: modulesData.list,
        fileStructure: JSON.parse(dt.fileStructure),
        executiveAnalysis: modulesData.executiveAnalysis,
      } : null,
      healthBaseline: hb ? {
        overallScore: hb.overallScore,
        architecture: hb.architectureScore,
        documentation: hb.documentationScore,
        testing: hb.testingScore,
        security: hb.securityScore,
        cicd: hb.cicdScore,
        observability: hb.observabilityScore,
        details: JSON.parse(hb.details),
      } : null,
    };

    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
);

// ─── TOOL 4: Get health baseline ─────────────────────────────────────────────
server.tool(
  'governance_get_health',
  'Returns the Health Baseline scores for a project across 6 engineering dimensions: Architecture, Documentation, Testing, Security, CI/CD, and Observability. Includes audit findings and improvement suggestions.',
  { projectId: z.string().describe('The project ID') },
  async ({ projectId }) => {
    const baselines = await prisma.healthBaseline.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 3,
    });

    if (baselines.length === 0) {
      return { content: [{ type: 'text', text: `No health baseline found for project: ${projectId}. Run governance_adopt_project first.` }], isError: true };
    }

    const latest = baselines[0];
    const details = JSON.parse(latest.details);

    const result = {
      projectId,
      latestBaseline: {
        capturedAt: latest.createdAt,
        overallScore: latest.overallScore,
        dimensions: {
          architecture: { score: latest.architectureScore },
          documentation: { score: latest.documentationScore },
          testing: { score: latest.testingScore },
          security: { score: latest.securityScore },
          cicd: { score: latest.cicdScore },
          observability: { score: latest.observabilityScore },
        },
        findings: details.findings,
        suggestions: details.suggestions,
      },
      historyCount: baselines.length,
    };

    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
);

// ─── TOOL 5: List standards and recommendations ───────────────────────────────
server.tool(
  'governance_get_recommendations',
  'Returns the governance standards audit results for a project: which standards pass, which are pending, and what specific checks failed.',
  { projectId: z.string().describe('The project ID') },
  async ({ projectId }) => {
    const recs = await prisma.recommendation.findMany({
      where: { projectId },
      include: { standard: true },
    });

    const result = recs.map(r => ({
      id: r.id,
      status: r.status,
      standard: {
        code: r.standard.code,
        name: r.standard.name,
        description: r.standard.description,
        category: r.standard.category,
      },
      auditFindings: JSON.parse(r.auditFindings),
    }));

    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
);

// ─── TOOL 6: Approve a standard ──────────────────────────────────────────────
server.tool(
  'governance_approve_standard',
  'Approves a governance standard recommendation for a project. When all standards are approved, the project transitions from Profiled to Reviewed state.',
  {
    recommendationId: z.string().describe('The recommendation ID to approve (from governance_get_recommendations)'),
  },
  async ({ recommendationId }) => {
    const rec = await prisma.recommendation.update({
      where: { id: recommendationId },
      data: { status: 'Approved' },
      include: { project: true, standard: true },
    });

    const allRecs = await prisma.recommendation.findMany({ where: { projectId: rec.projectId } });
    const allApproved = allRecs.every(r => r.status === 'Approved' || r.status === 'Ignored');

    if (allApproved && rec.project.state === 'Profiled') {
      await prisma.project.update({ where: { id: rec.projectId }, data: { state: 'Reviewed' } });
    }

    await recordActivity(rec.projectId, 'STANDARD_APPROVED', `[MCP] Standard "${rec.standard.name}" (${rec.standard.code}) approved.`);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({
            success: true,
            standardCode: rec.standard.code,
            standardName: rec.standard.name,
            newStatus: 'Approved',
            allApproved,
            projectState: allApproved ? 'Reviewed' : rec.project.state,
          }, null, 2),
        },
      ],
    };
  }
);

// ─── TOOL 7: Activate governance mode ────────────────────────────────────────
server.tool(
  'governance_activate',
  'Transitions a project from Reviewed to Governed state, activating continuous auditing mode. Requires all recommendations to be approved first.',
  { projectId: z.string().describe('The project ID to activate governance for') },
  async ({ projectId }) => {
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return { content: [{ type: 'text', text: `ERROR: Project not found: ${projectId}` }], isError: true };
    }
    if (project.state !== 'Reviewed') {
      return { content: [{ type: 'text', text: `ERROR: Project must be in Reviewed state to activate governance. Current state: ${project.state}` }], isError: true };
    }

    await prisma.project.update({ where: { id: projectId }, data: { state: 'Governed' } });
    await recordActivity(projectId, 'GOVERNANCE_ACTIVE', '[MCP] Project transitioned to GOVERNED state. Continuous auditing active.');

    return {
      content: [{ type: 'text', text: JSON.stringify({ success: true, projectId, newState: 'Governed', message: 'Project is now under continuous governance.' }, null, 2) }],
    };
  }
);

// ─── TOOL 8: Create ADR ───────────────────────────────────────────────────────
server.tool(
  'governance_create_adr',
  'Records an Architecture Decision Record (ADR) for a project. ADRs capture important technical decisions with context, rationale, and consequences. Creating an ADR transitions a Governed project to Evolving state.',
  {
    projectId: z.string().describe('The project ID'),
    title: z.string().describe('Short, descriptive title for the decision (e.g. "Use Redis for session caching")'),
    context: z.string().describe('Background: what problem or situation prompted this decision?'),
    decision: z.string().describe('The actual decision made and its main justification'),
    consequences: z.string().optional().describe('Trade-offs, risks, or impacts of this decision'),
  },
  async ({ projectId, title, context, decision, consequences }) => {
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return { content: [{ type: 'text', text: `ERROR: Project not found: ${projectId}` }], isError: true };
    }

    const count = await prisma.decision.count({ where: { projectId } });
    const code = `ADR-${(count + 1).toString().padStart(4, '0')}`;

    const adr = await prisma.decision.create({
      data: { projectId, code, title, status: 'Accepted', context, decision, consequences: consequences || '' },
    });

    if (project.state === 'Governed') {
      await prisma.project.update({ where: { id: projectId }, data: { state: 'Evolving' } });
    }

    await recordActivity(projectId, 'ADR_CREATED', `[MCP] ADR "${code}: ${title}" created.`);

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify({ success: true, code, title, status: 'Accepted', projectStateAfter: project.state === 'Governed' ? 'Evolving' : project.state }, null, 2),
        },
      ],
    };
  }
);

// ─── TOOL 9: List ADRs ────────────────────────────────────────────────────────
server.tool(
  'governance_list_adrs',
  'Lists all Architecture Decision Records (ADRs) for a project, ordered by code. Useful for understanding the history of technical decisions.',
  { projectId: z.string().describe('The project ID') },
  async ({ projectId }) => {
    const decisions = await prisma.decision.findMany({
      where: { projectId },
      orderBy: { code: 'asc' },
    });

    return { content: [{ type: 'text', text: JSON.stringify(decisions, null, 2) }] };
  }
);

// ─── TOOL 10: Get activity log ────────────────────────────────────────────────
server.tool(
  'governance_get_activity_log',
  'Returns the governance activity audit trail. Shows every governance event: adoptions, standard approvals, ADR creations, and context package generations.',
  { limit: z.number().optional().describe('Maximum number of log entries to return (default: 20)') },
  async ({ limit }) => {
    const logs = await prisma.activityLog.findMany({
      orderBy: { timestamp: 'desc' },
      take: limit ?? 20,
    });

    return { content: [{ type: 'text', text: JSON.stringify(logs, null, 2) }] };
  }
);

// ─── TOOL 11: Generate AI context package ────────────────────────────────────
server.tool(
  'governance_generate_context',
  'Generates a complete AI context package for a development task on a governed project. The package includes: project purpose, tech stack, health scores, active governance standards, ADRs, and optionally selected file contents. Use this to give any AI agent full project context.',
  {
    projectId: z.string().describe('The project ID'),
    taskDescription: z.string().describe('Description of the development task the AI agent will work on'),
    filePaths: z.array(z.string()).optional().describe('Relative file paths within the project to include as context'),
  },
  async ({ projectId, taskDescription, filePaths }) => {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        digitalTwin: true,
        healthBaselines: { orderBy: { createdAt: 'desc' }, take: 1 },
        recommendations: { where: { status: 'Approved' }, include: { standard: true } },
        decisions: { where: { status: 'Accepted' } },
      },
    });

    if (!project) {
      return { content: [{ type: 'text', text: `ERROR: Project not found: ${projectId}` }], isError: true };
    }

    const dt = project.digitalTwin;
    const hb = project.healthBaselines[0];
    const techStack = dt ? JSON.parse(dt.techStack) : [];
    const modulesData = dt ? parseModules(dt.modules) : { list: [] };

    let fileContents = '';
    let combinedCodeContent = '';
    if (filePaths && filePaths.length > 0) {
      for (const fp of filePaths) {
        const fullPath = path.join(project.path, fp);
        if (path.resolve(fullPath).startsWith(path.resolve(project.path)) && fs.existsSync(fullPath)) {
          try {
            const content = fs.readFileSync(fullPath, 'utf8').substring(0, 8000);
            fileContents += `\n--- File: ${fp} ---\n\`\`\`\n${content}\n\`\`\`\n`;
            combinedCodeContent += '\n' + content;
          } catch { /* skip */ }
        }
      }
    }

    // Retrieve top 5 RAG rules relevant to the current file context
    const ragRules = await getRelevantRules(filePaths ?? [], combinedCodeContent);

    const execAnalysis = modulesData.executiveAnalysis;

    const prompt = `=== AI ENGINEERING CONTEXT PACKAGE ===
[IDENTITY]
Project: ${project.name}
Path: ${project.path}
Governance State: ${project.state}
Generated by: AI Project Governance Platform (MCP)

[PROJECT IDEA & SCOPE]
${execAnalysis?.projectIdea ?? dt?.purpose ?? 'No description available.'}

[ARCHITECTURAL COHERENCE]
${execAnalysis?.architecturalCoherence ?? 'Not analyzed.'}

[TECHNOLOGY STACK]
${techStack.map((t: string) => `- ${t}`).join('\n')}

[PROJECT HEALTH BASELINE]
Overall Score: ${hb?.overallScore ?? 0}%
- Architecture:   ${hb?.architectureScore ?? 0}%
- Documentation:  ${hb?.documentationScore ?? 0}%
- Testing:        ${hb?.testingScore ?? 0}%
- Security:       ${hb?.securityScore ?? 0}%
- CI/CD:          ${hb?.cicdScore ?? 0}%
- Observability:  ${hb?.observabilityScore ?? 0}%

[DOCUMENTATION STATUS]
${execAnalysis?.documentationStatus ?? 'Not analyzed.'}

[ACTIVE GOVERNANCE STANDARDS]
${project.recommendations.map(r => `* ${r.standard.code} — ${r.standard.name}: ${r.standard.description}`).join('\n') || 'No standards active.'}

[ACTIVE RAG GOVERNANCE RULES (TOP 5 — CONTEXT MATCHED)]
${ragRules.map(r => `* [${r.id}] ${r.name} (${r.priority})\n  Context: ${r.context}\n  Mitigation: ${r.mitigationTemplate}`).join('\n\n') || 'No RAG rules matched the current file context.'}

[PROCESS FLOWS]
${execAnalysis?.processFlows?.map((f: any) => `* ${f.name}: ${f.description}\n  Modules: ${f.modulesUsed.join(', ')}`).join('\n') ?? 'Not analyzed.'}

[ARCHITECTURE DECISION RECORDS]
${project.decisions.map(d => `* [${d.code}] ${d.title}\n  Decision: ${d.decision}\n  Consequences: ${d.consequences}`).join('\n\n') || 'No decisions recorded.'}

[DEVELOPMENT TASK]
${taskDescription}

Instructions: Align all code changes to the active governance standards and existing ADRs above. Do not bypass design constraints without creating a new ADR.
${fileContents ? `\n[RELEVANT FILE CONTENTS]${fileContents}` : ''}
=== END CONTEXT PACKAGE ===`;

    await recordActivity(projectId, 'CONTEXT_GENERATED', `[MCP] AI context package generated for task: "${taskDescription.substring(0, 60)}".`);

    return { content: [{ type: 'text', text: prompt }] };
  }
);

// ─── TOOL 12: Run external services audit ────────────────────────────────────
server.tool(
  'governance_run_audit',
  'Runs a comprehensive external services security audit on the project directory. Checks: SQLite exposure in git, Redis requirepass, Docker privileged mode, and database atomic write compliance. Returns structured findings with severity levels and mitigation templates.',
  { projectId: z.string().describe('The project ID to audit') },
  async ({ projectId }) => {
    const project = await prisma.project.findUnique({ where: { id: projectId } });
    if (!project) {
      return { content: [{ type: 'text', text: `ERROR: Project not found: ${projectId}` }], isError: true };
    }

    const auditor = new ExternalServicesAuditor(project.path);
    const findings = await auditor.runAudit();
    const passedCount = findings.filter(f => f.passed).length;

    await recordActivity(
      projectId,
      'PROJECT_AUDITED',
      `[MCP] External audit completed. ${passedCount}/${findings.length} checks passed.`
    );

    const summary = `=== EXTERNAL SERVICES AUDIT REPORT ===\nProject: ${project.name}\nChecks: ${passedCount}/${findings.length} passed\n\n${findings.map(f =>
      `[${f.passed ? '✓' : '✗'}] ${f.ruleId} (${f.severity})\n  ${f.message}${f.details ? '\n  Detail: ' + f.details : ''}${f.mitigationCode ? '\n  Mitigation:\n' + f.mitigationCode.split('\n').map(l => '    ' + l).join('\n') : ''}`
    ).join('\n\n')}`;

    return { content: [{ type: 'text', text: summary }] };
  }
);

// ─── TOOL 13: List RAG governance rules ──────────────────────────────────────
server.tool(
  'governance_list_rules',
  'Lists all RAG governance rules stored in the knowledge base. These rules are automatically matched and injected into AI context packages based on file metadata and code content.',
  {
    subdomain: z.string().optional().describe('Filter by subdomain (e.g. Security, Performance, Architecture)'),
    priority: z.string().optional().describe('Filter by priority: Indispensable or Casual'),
  },
  async ({ subdomain, priority }) => {
    const where: any = {};
    if (subdomain) where.subdomain = subdomain;
    if (priority) where.priority = priority;

    const rules = await prisma.governanceRule.findMany({
      where,
      orderBy: { id: 'asc' },
    });

    const summary = `=== RAG GOVERNANCE RULES REGISTRY ===\nTotal: ${rules.length} rules\n\n` +
      rules.map(r => `[${r.id}] ${r.name}\n  Subdomain: ${r.subdomain} | Priority: ${r.priority}\n  Languages: ${r.targetLanguage} | Components: ${r.targetComponent}\n  Context: ${r.context}`).join('\n\n');

    return { content: [{ type: 'text', text: summary }] };
  }
);

// ─── Start MCP Server ─────────────────────────────────────────────────────────
async function main() {
  // Seed database with standards and RAG rules on startup
  try {
    await seedStandards();
    await seedRules();
    process.stderr.write('[MCP] Database seeded with standards and RAG rules\n');
  } catch (err: any) {
    process.stderr.write(`[MCP] Seed warning: ${err.message}\n`);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  // MCP server communicates via stdio — no console.log allowed (breaks JSON-RPC)
  // Use stderr for internal diagnostics only
  process.stderr.write('[MCP] AI Governance Platform MCP Server started (13 tools)\n');
}

main().catch(err => {
  process.stderr.write(`[MCP] Fatal error: ${err.message}\n`);
  process.exit(1);
});
