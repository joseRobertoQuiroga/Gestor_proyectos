import { prisma } from './db';

export async function seedStandards() {
  const standards = [
    {
      code: 'DOC-0002',
      name: 'Documentation Standard',
      description: 'Enforces documentation structure: requires a README.md file in the root and a dedicated docs/ or documentation/ directory.',
      category: 'Documentation',
      checklist: JSON.stringify([
        { id: 'has_readme', name: 'Root README.md exists', desc: 'Checks if README.md is present in the project root' },
        { id: 'has_docs_folder', name: 'Documentation directory exists', desc: 'Checks if docs/ or documentation/ folder is present' }
      ])
    },
    {
      code: 'TS-0001',
      name: 'TypeScript Configuration Standard',
      description: 'Enforces strict typing and TS setup. Requires tsconfig.json and typescript configured.',
      category: 'Architecture',
      checklist: JSON.stringify([
        { id: 'has_tsconfig', name: 'tsconfig.json exists', desc: 'Checks if typescript configuration file is present' },
        { id: 'strict_enabled', name: 'Strict type checking', desc: 'Requires strict compiler options' }
      ])
    },
    {
      code: 'QA-0001',
      name: 'Quality & Automated Testing Standard',
      description: 'Ensures code safety: requires a test directory and a configured testing framework.',
      category: 'Testing',
      checklist: JSON.stringify([
        { id: 'has_tests_folder', name: 'Tests folder exists', desc: 'Checks if test/ or tests/ folder is present' },
        { id: 'has_test_tool', name: 'Testing framework configured', desc: 'Checks for Vitest, Jest, or Mocha in package dependencies' }
      ])
    },
    {
      code: 'OBS-0001',
      name: 'Observability & Logging Standard',
      description: 'Ensures standard log format: requires structured logger dependency (pino/winston).',
      category: 'Observability',
      checklist: JSON.stringify([
        { id: 'has_logger', name: 'Structured logger configured', desc: 'Checks for pino, winston, or morgan logging library' }
      ])
    }
  ];

  for (const std of standards) {
    await prisma.standard.upsert({
      where: { code: std.code },
      update: std,
      create: std,
    });
  }
}

export async function seedRules() {
  const count = await prisma.governanceRule.count();
  if (count > 10) {
    // DB already populated from RAG knowledge base ETL (scripts/rag-etl.ts)
    return;
  }

  // Fallback seed rules for demo / fresh database
  const rules = [
    {
      id: 'AUDIT-ARCH-SOLID-0001',
      domainId: 2,
      subdomain: 'SOLID Rules',
      name: 'Single Responsibility Principle (SRP)',
      priority: 'Indispensable',
      targetLanguage: 'TypeScript,JavaScript',
      targetComponent: 'repository,controller,service,view',
      context: 'SRP: Every class, module, or component must have one single reason to change. Check if classes or UI views are performing database operations, routing logic, and rendering at the same time.',
      ruleAstdPattern: 'class_complexity_check',
      mitigationTemplate: 'Split code into cohesive classes/methods or smaller React components.'
    },
    {
      id: 'AUDIT-ARCH-SOLID-0002',
      domainId: 2,
      subdomain: 'SOLID Rules',
      name: 'Dependency Inversion Principle (DIP)',
      priority: 'Indispensable',
      targetLanguage: 'TypeScript,JavaScript',
      targetComponent: 'repository,controller,service',
      context: 'DIP: High-level modules should not depend on low-level modules. Both should depend on abstractions. Check if controllers are importing database clients directly instead of using intermediate services or data repositories.',
      ruleAstdPattern: 'direct_import_check',
      mitigationTemplate: 'Inject repository interfaces or create intermediate abstractions instead of direct database imports.'
    },
    {
      id: 'AUDIT-DB-ATOMIC-0001',
      domainId: 3,
      subdomain: 'Atomicidad de Procesos',
      name: 'Atomic Database Operations',
      priority: 'Indispensable',
      targetLanguage: 'TypeScript,JavaScript',
      targetComponent: 'repository,service',
      context: 'Sequential database writes (creates, updates, deletes) must be executed inside an explicit transaction block (e.g. tx.$transaction in Prisma) to ensure all-or-nothing rollback capabilities.',
      ruleAstdPattern: 'prisma\\.[a-zA-Z]+\\.(create|update|delete)',
      mitigationTemplate: 'Wrap sequential queries in prisma.$transaction(async (tx) => { ... })'
    },
    {
      id: 'AUDIT-SEC-SQLITE-0001',
      domainId: 5,
      subdomain: 'Servicios Externos',
      name: 'SQLite Database Exposure Check',
      priority: 'Indispensable',
      targetLanguage: 'Configuration',
      targetComponent: 'config',
      context: 'SQLite files (.db, .sqlite) must be explicitly listed in the project .gitignore to prevent committing database files with sensitive local records to public repositories.',
      ruleAstdPattern: '\\.db',
      mitigationTemplate: 'Add *.db to your project .gitignore file immediately.'
    },
    {
      id: 'AUDIT-SEC-REDIS-0001',
      domainId: 5,
      subdomain: 'Servicios Externos',
      name: 'Redis Authentication (requirepass)',
      priority: 'Indispensable',
      targetLanguage: 'Configuration',
      targetComponent: 'config',
      context: 'Redis instances should have requirepass authentication enabled in redis.conf and port 6379 should not bind globally to 0.0.0.0.',
      ruleAstdPattern: 'requirepass',
      mitigationTemplate: 'Add requirepass <secure_password> to redis.conf and bind 127.0.0.1'
    },
    {
      id: 'AUDIT-SEC-DOCKER-0001',
      domainId: 9,
      subdomain: 'DevOps & Despliegue',
      name: 'Docker Privileged Container Check',
      priority: 'Casual',
      targetLanguage: 'Configuration',
      targetComponent: 'config',
      context: 'Docker containers must not run with privileged=true flags. Map ports locally to 127.0.0.1 rather than exposing them globally to 0.0.0.0.',
      ruleAstdPattern: 'privileged',
      mitigationTemplate: 'Set privileged: false or remove the parameter, and restrict port binds to localhost.'
    }
  ];

  for (const rule of rules) {
    await prisma.governanceRule.upsert({
      where: { id: rule.id },
      update: rule,
      create: rule
    });
  }
}
