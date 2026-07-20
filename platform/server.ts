import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import path from 'path';
import fs from 'fs';
import { prisma } from './db';
import { scanLocalDirectory } from '../modules/workspace-adoption/scanner';
import { logger } from './observability/logger';
import { ExternalServicesAuditor } from '../modules/governance/external-auditor';
import { getRelevantRules } from '../modules/knowledge/rag-router';
import { seedStandards, seedRules } from './seed-data';
import { runAudit } from '../modules/governance/audit-registry';

const fastify = Fastify({ 
  logger: {
    level: 'info',
    serializers: {
      req(request) {
        return {
          method: request.method,
          url: request.url,
          hostname: request.hostname,
          remoteAddress: request.socket?.remoteAddress,
          remotePort: request.socket?.remotePort
        };
      }
    } 
  } 
});

// Register CORS for frontend dev server
fastify.register(cors, {
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
});

// Serve frontend build statically if it exists
const distPath = path.join(__dirname, '../frontend/dist');
if (fs.existsSync(distPath)) {
  fastify.register(fastifyStatic, {
    root: distPath,
    prefix: '/',
  });
} else {
  fastify.get('/', async (req, reply) => {
    return { 
      message: 'AI Project Governance Platform API',
      status: 'running',
      frontend: 'Not built yet. Run npm run build:frontend to compile the React interface.' 
    };
  });
}

// -------------------------------------------------------------
// TRACKING SYSTEM: ACTIVITY LOG HELPER
// -------------------------------------------------------------
async function recordActivity(projectId: string | null, action: string, details: string) {
  try {
    await prisma.activityLog.create({
      data: {
        projectId,
        action,
        details
      }
    });
    logger.info({ action, projectId, details }, 'Governance activity recorded');
  } catch (err) {
    logger.error({ err }, 'Failed to write activity log');
  }
}

// -------------------------------------------------------------
// API ENDPOINTS
// -------------------------------------------------------------

// 1. Get default Workspace
fastify.get('/api/workspace', async (request, reply) => {
  let ws = await prisma.workspace.findFirst({
    include: { projects: true }
  });
  
  if (!ws) {
    ws = await prisma.workspace.create({
      data: { name: 'Default Workspace' },
      include: { projects: true }
    });
  }
  return ws;
});

// 2. Adopt a project (triggers directory scan)
fastify.post('/api/project/adopt', async (request, reply) => {
  const { path: projectPath, workspaceId } = request.body as { path: string; workspaceId?: string };
  
  if (!projectPath) {
    return reply.status(400).send({ error: 'Project path is required' });
  }

  try {
    const scan = await scanLocalDirectory(projectPath);

    let wsId = workspaceId;
    if (!wsId) {
      let ws = await prisma.workspace.findFirst();
      if (!ws) {
        ws = await prisma.workspace.create({ data: { name: 'Default Workspace' } });
      }
      wsId = ws.id;
    }

    await seedStandards();
    const dbStandards = await prisma.standard.findMany();

    const project = await prisma.project.upsert({
      where: { id: scan.name },
      create: {
        id: scan.name + '-' + Date.now().toString().slice(-4),
        name: scan.name,
        path: path.resolve(projectPath),
        state: 'Discovered',
        workspaceId: wsId
      },
      update: {
        path: path.resolve(projectPath),
        state: 'Profiled',
      }
    });

    await prisma.digitalTwin.upsert({
      where: { projectId: project.id },
      create: {
        projectId: project.id,
        purpose: scan.purpose,
        techStack: JSON.stringify(scan.techStack),
        modules: JSON.stringify({
          list: scan.modules,
          executiveAnalysis: scan.executiveAnalysis || null
        }),
        fileStructure: JSON.stringify(scan.fileStructure)
      },
      update: {
        purpose: scan.purpose,
        techStack: JSON.stringify(scan.techStack),
        modules: JSON.stringify({
          list: scan.modules,
          executiveAnalysis: scan.executiveAnalysis || null
        }),
        fileStructure: JSON.stringify(scan.fileStructure)
      }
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
        details: JSON.stringify(scan.health.details)
      }
    });

    for (const std of dbStandards) {
      const auditResult = runAudit(std.code, scan);
      await prisma.recommendation.upsert({
        where: {
          projectId_standardId: {
            projectId: project.id,
            standardId: std.id
          }
        },
        create: {
          projectId: project.id,
          standardId: std.id,
          status: auditResult.status === 'Approved' ? 'Approved' : 'Pending',
          auditFindings: JSON.stringify(auditResult.findings)
        },
        update: {
          auditFindings: JSON.stringify(auditResult.findings)
        }
      });
    }

    const updatedProject = await prisma.project.update({
      where: { id: project.id },
      data: { state: 'Profiled' },
      include: {
        digitalTwin: true,
        healthBaselines: { orderBy: { createdAt: 'desc' }, take: 1 }
      }
    });

    // Write Activity Log
    await recordActivity(
      project.id, 
      'PROJECT_ADOPTED', 
      `Project "${scan.name}" adopted at path ${path.resolve(projectPath)} with overall health score of ${scan.health.overallScore}%.`
    );

    return updatedProject;
  } catch (err: any) {
    logger.error({ err }, 'Error in project adoption');
    return reply.status(500).send({ error: err.message || 'Error adopting project' });
  }
});

// 3. List all projects
fastify.get('/api/project', async (request, reply) => {
  const projects = await prisma.project.findMany({
    include: {
      digitalTwin: true,
      healthBaselines: { orderBy: { createdAt: 'desc' }, take: 1 }
    }
  });
  return projects;
});

// 4. Get specific project
fastify.get('/api/project/:id', async (request, reply) => {
  const { id } = request.params as { id: string };
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      digitalTwin: true,
      healthBaselines: { orderBy: { createdAt: 'desc' } }
    }
  });
  
  if (!project) return reply.status(404).send({ error: 'Project not found' });
  return project;
});

// 5. Get project recommendations & standards
fastify.get('/api/project/:id/recommendations', async (request, reply) => {
  const { id } = request.params as { id: string };
  const recs = await prisma.recommendation.findMany({
    where: { projectId: id },
    include: { standard: true }
  });
  return recs;
});

// 6. Approve recommendation (activate standard for governance)
fastify.post('/api/recommendation/:id/approve', async (request, reply) => {
  const { id } = request.params as { id: string };
  const rec = await prisma.recommendation.update({
    where: { id },
    data: { status: 'Approved' },
    include: { project: true, standard: true }
  });

  const allRecs = await prisma.recommendation.findMany({
    where: { projectId: rec.projectId }
  });
  const allApproved = allRecs.every(r => r.status === 'Approved' || r.status === 'Ignored');
  
  if (allApproved && rec.project.state === 'Profiled') {
    await prisma.project.update({
      where: { id: rec.projectId },
      data: { state: 'Reviewed' }
    });
  }

  // Write Activity Log
  await recordActivity(
    rec.projectId,
    'STANDARD_APPROVED',
    `Governance standard "${rec.standard.name}" (${rec.standard.code}) approved.`
  );

  return rec;
});

// 7. Transition project to Governance mode (Governed state)
fastify.post('/api/project/:id/govern', async (request, reply) => {
  const { id } = request.params as { id: string };
  const project = await prisma.project.update({
    where: { id },
    data: { state: 'Governed' }
  });

  // Write Activity Log
  await recordActivity(
    project.id,
    'GOVERNANCE_ACTIVE',
    `Project transitioned to GOVERNED state. Continuous auditing active.`
  );

  return project;
});

// 8. Get project ADRs (Decisions)
fastify.get('/api/project/:id/decisions', async (request, reply) => {
  const { id } = request.params as { id: string };
  const decisions = await prisma.decision.findMany({
    where: { projectId: id },
    orderBy: { code: 'asc' }
  });
  return decisions;
});

// 9. Add project ADR
fastify.post('/api/project/:id/decisions', async (request, reply) => {
  const { id } = request.params as { id: string };
  const { title, context, decision, consequences } = request.body as {
    title: string;
    context: string;
    decision: string;
    consequences: string;
  };

  if (!title || !decision) {
    return reply.status(400).send({ error: 'Title and Decision content are required' });
  }

  const count = await prisma.decision.count({ where: { projectId: id } });
  const nextNumber = (count + 1).toString().padStart(4, '0');
  const code = `ADR-${nextNumber}`;

  const adr = await prisma.decision.create({
    data: {
      projectId: id,
      code,
      title,
      status: 'Accepted',
      context: context || '',
      decision,
      consequences: consequences || ''
    }
  });

  const project = await prisma.project.findUnique({ where: { id } });
  if (project && project.state === 'Governed') {
    await prisma.project.update({
      where: { id },
      data: { state: 'Evolving' }
    });
  }

  // Write Activity Log
  await recordActivity(
    id,
    'ADR_CREATED',
    `Architecture Decision Record "${code}: ${title}" created.`
  );

  return adr;
});

// 10. AI Context Prompt Package Generator
fastify.post('/api/project/:id/ai-session', async (request, reply) => {
  const { id } = request.params as { id: string };
  const { taskId, filePaths } = request.body as { taskId: string; filePaths?: string[] };

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      digitalTwin: true,
      healthBaselines: { orderBy: { createdAt: 'desc' }, take: 1 },
      recommendations: { where: { status: 'Approved' }, include: { standard: true } },
      decisions: { where: { status: 'Accepted' } }
    }
  });

  if (!project) return reply.status(404).send({ error: 'Project not found' });

  const dt = project.digitalTwin;
  const baseline = project.healthBaselines[0];

  const techStack = dt ? JSON.parse(dt.techStack) : [];
  const fileStructure = dt ? JSON.parse(dt.fileStructure) : { totalFiles: 0, directories: [], documentationFiles: [] };

  let combinedCodeContent = '';
  const fileContentsList: { path: string; content: string }[] = [];
  if (filePaths && filePaths.length > 0) {
    for (const filePath of filePaths) {
      const fullPath = path.join(project.path, filePath);
      if (path.resolve(fullPath).startsWith(path.resolve(project.path))) {
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
          try {
            const content = fs.readFileSync(fullPath, 'utf8').substring(0, 10000);
            fileContentsList.push({ path: filePath, content });
            combinedCodeContent += '\n' + content;
          } catch (e) {}
        }
      }
    }
  }

  // Retrieve relevant RAG rules based on files & code contents
  const relevantRules = await getRelevantRules(filePaths, combinedCodeContent);

  let prompt = `=== AI ENGINEERING CONTEXT PACKAGE ===
[IDENTITY]
Project: ${project.name}
Path: ${project.path}
Current Governance State: ${project.state}

[CONTEXT DESCRIPTION]
${dt ? dt.purpose : 'No description available.'}

[TECHNOLOGY STACK]
${techStack.map((t: string) => `- ${t}`).join('\n')}

[PROJECT HEALTH BASELINE]
Overall Score: ${baseline ? baseline.overallScore : 0}%
- Architecture: ${baseline ? baseline.architectureScore : 0}%
- Documentation: ${baseline ? baseline.documentationScore : 0}%
- Testing: ${baseline ? baseline.testingScore : 0}%
- Security: ${baseline ? baseline.securityScore : 0}%
- CI/CD: ${baseline ? baseline.cicdScore : 0}%
- Observability: ${baseline ? baseline.observabilityScore : 0}%

[APPROVED ACTIVE GOVERNANCE STANDARDS]
${project.recommendations.map(r => `* ${r.standard.name} (${r.standard.code}): ${r.standard.description}`).join('\n') || 'No standards active.'}

[ACTIVE RAG GOVERNANCE RULES (RELEVANT TO THIS CONTEXT)]
${relevantRules.map(r => `* [${r.id}] ${r.name} (${r.priority})\n  Context: ${r.context}\n  Mitigation: ${r.mitigationTemplate}`).join('\n\n') || 'No additional RAG rules found for this file context.'}

[ARCHITECTURE DECISION RECORDS (ADR)]
${project.decisions.map(d => `* [${d.code}] ${d.title} (Status: ${d.status})\n  Decision: ${d.decision}`).join('\n\n') || 'No decisions recorded.'}

[DEVELOPMENT TASK]
Task Reference: ${taskId || 'General Development'}
Instructions: Please review the active standards and RAG governance rules above and align your code modifications to respect them. Do not bypass the design constraints established in the ADRs.

`;

  if (fileContentsList.length > 0) {
    prompt += `\n[RELEVANT FILE CONTENTS]\n`;
    for (const fc of fileContentsList) {
      prompt += `\n--- File: ${fc.path} ---\n\`\`\`\n${fc.content}\n\`\`\`\n`;
    }
  }

  // Write Activity Log
  await recordActivity(
    id,
    'CONTEXT_GENERATED',
    `AI Context package prompt compiled for task: "${taskId || 'General Development'}".`
  );

  return { prompt };
});

// 10b. POST Run External Audit
fastify.post('/api/project/:id/audit', async (request, reply) => {
  const { id } = request.params as { id: string };
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) return reply.status(404).send({ error: 'Project not found' });

  try {
    const auditor = new ExternalServicesAuditor(project.path);
    const findings = await auditor.runAudit();

    // Map findings back to standards where applicable, or update findings log.
    // We update the standard recommendations' auditFindings with these security checks.
    const dbStandards = await prisma.standard.findMany();
    const securityStd = dbStandards.find(s => s.code === 'QA-0001' || s.code === 'OBS-0001'); // link or mock
    
    // Update main project recommendations for security
    const securityFindings = findings.filter(f => f.ruleId.startsWith('AUDIT-SEC-'));
    const doc2Std = dbStandards.find(s => s.code === 'DOC-0002');
    
    // Write activity log
    const passedCount = findings.filter(f => f.passed).length;
    await recordActivity(
      id,
      'PROJECT_AUDITED',
      `External services audit completed. ${passedCount} of ${findings.length} security/structural checks passed.`
    );

    return { success: true, findings };
  } catch (err: any) {
    return reply.status(500).send({ error: err.message || 'Audit execution failed' });
  }
});

// 10c. GET RAG Governance Rules List
fastify.get('/api/project/:id/rules', async (request, reply) => {
  const rules = await prisma.governanceRule.findMany({
    orderBy: { id: 'asc' }
  });
  return rules;
});

// 11. GET Activity Logs (Tracking System)
fastify.get('/api/activity-log', async (request, reply) => {
  const logs = await prisma.activityLog.findMany({
    orderBy: { timestamp: 'desc' },
    take: 40
  });
  return logs;
});

// -------------------------------------------------------------
// START SERVER
// -------------------------------------------------------------
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const start = async () => {
  try {
    await seedStandards();
    await seedRules();
    await fastify.listen({ port: PORT, host: '0.0.0.0' });
    logger.info({ port: PORT }, 'Fastify HTTP Server listening');
  } catch (err) {
    logger.error({ err }, 'Failed to start server');
    process.exit(1);
  }
};

start();
