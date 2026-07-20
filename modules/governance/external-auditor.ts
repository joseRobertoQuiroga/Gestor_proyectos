import fs from 'fs';
import path from 'path';

export interface AuditFinding {
  ruleId: string;
  passed: boolean;
  message: string;
  severity: 'Baja' | 'Media' | 'Alta' | 'Crítica';
  details?: string;
  mitigationCode?: string;
}

export class ExternalServicesAuditor {
  private projectPath: string;

  constructor(projectPath: string) {
    this.projectPath = path.resolve(projectPath);
  }

  /**
   * Runs the complete external services audit.
   * Includes static analysis (superficial) and active checks (deep).
   */
  public async runAudit(): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];

    // 1. SQLite Audit (AUDIT-SEC-SQLITE-0001)
    findings.push(await this.auditSQLite());

    // 2. Redis Audit (AUDIT-SEC-REDIS-0001)
    findings.push(await this.auditRedis());

    // 3. Docker Compose Configuration (AUDIT-SEC-DOCKER-0001)
    findings.push(await this.auditDocker());

    // 4. Code level atomic operations (AUDIT-DB-ATOMIC-0001)
    findings.push(...(await this.auditCodeAtomicWrites()));

    return findings;
  }

  /**
   * Checks if SQLite database files are correctly ignored or secured.
   */
  private async auditSQLite(): Promise<AuditFinding> {
    const gitignorePath = path.join(this.projectPath, '.gitignore');
    let hasGitignore = false;
    let ignoresDb = false;

    if (fs.existsSync(gitignorePath)) {
      hasGitignore = true;
      const content = fs.readFileSync(gitignorePath, 'utf8');
      ignoresDb = content.includes('*.db') || content.includes('.db') || content.includes('dev.db');
    }

    // Find any physical sqlite files
    let hasPhysicalDb = false;
    const findDbFiles = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      const files = fs.readdirSync(dir);
      for (const file of files) {
        if (file === 'node_modules' || file === '.git' || file === 'dist' || file === 'frontend') continue;
        const fullPath = path.join(dir, file);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            findDbFiles(fullPath);
          } else if (file.endsWith('.db') || file.endsWith('.sqlite')) {
            hasPhysicalDb = true;
          }
        } catch {}
      }
    };
    findDbFiles(this.projectPath);

    if (hasPhysicalDb && !ignoresDb) {
      return {
        ruleId: 'AUDIT-SEC-SQLITE-0001',
        passed: false,
        severity: 'Crítica',
        message: 'SQLite database files (.db/.sqlite) were found but are NOT ignored in .gitignore.',
        details: 'Committing SQLite binary files directly exposes local data to version control, which is a major security risk.',
        mitigationCode: '# Add this line to your root .gitignore:\n*.db\n*.sqlite\n*.db-journal'
      };
    }

    return {
      ruleId: 'AUDIT-SEC-SQLITE-0001',
      passed: true,
      severity: 'Indispensable',
      message: 'Passed: SQLite files are not committed or are correctly added to .gitignore.'
    };
  }

  /**
   * Audits Redis configuration or env variables looking for requirepass configuration.
   */
  private async auditRedis(): Promise<AuditFinding> {
    let requirepassConfigured = false;
    let hasRedis = false;
    let details = '';

    // Check env files
    const envPath = path.join(this.projectPath, '.env');
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      if (content.toLowerCase().includes('redis')) {
        hasRedis = true;
        const lines = content.split('\n');
        const passLine = lines.find(l => l.toUpperCase().includes('REDIS_PASSWORD') || l.toUpperCase().includes('REDIS_PASS'));
        if (passLine && passLine.includes('=') && passLine.split('=')[1].trim().length > 0) {
          requirepassConfigured = true;
        } else {
          details = 'Found REDIS environment variable configuration but password key is empty or missing.';
        }
      }
    }

    // Check any local redis.conf if exists
    const findRedisConf = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      const files = fs.readdirSync(dir);
      for (const file of files) {
        if (file === 'node_modules' || file === '.git' || file === 'dist') continue;
        const fullPath = path.join(dir, file);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            findRedisConf(fullPath);
          } else if (file === 'redis.conf') {
            hasRedis = true;
            const conf = fs.readFileSync(fullPath, 'utf8');
            if (conf.includes('requirepass') && !conf.match(/^\s*#\s*requirepass/m)) {
              requirepassConfigured = true;
            } else {
              details = 'Found redis.conf configuration file but the "requirepass" directive is commented out or missing.';
            }
          }
        } catch {}
      }
    };
    findRedisConf(this.projectPath);

    if (hasRedis && !requirepassConfigured) {
      return {
        ruleId: 'AUDIT-SEC-REDIS-0001',
        passed: false,
        severity: 'Alta',
        message: 'Redis configuration detected but authentication password (requirepass) is not enabled.',
        details: details || 'Exposing Redis without a secure requirepass directive leaves it vulnerable to remote buffer exploits and key extraction.',
        mitigationCode: '# Edit redis.conf and uncomment or append:\nrequirepass your_secure_redis_password_here\n# Bind only to localhost:\nbind 127.0.0.1'
      };
    }

    return {
      ruleId: 'AUDIT-SEC-REDIS-0001',
      passed: true,
      severity: 'Indispensable',
      message: 'Passed: Redis requirepass is properly configured or Redis service is not used.'
    };
  }

  /**
   * Audits Docker configuration compose files looking for global mapping bindings or privileged mode.
   */
  private async auditDocker(): Promise<AuditFinding> {
    const composePath = path.join(this.projectPath, 'docker-compose.yml');
    
    if (fs.existsSync(composePath)) {
      const content = fs.readFileSync(composePath, 'utf8');
      
      const hasPrivileged = content.includes('privileged: true');
      const hasPublicPorts = content.includes('"3306:3306"') || content.includes('"5432:5432"') || content.includes('"6379:6379"') || content.includes('"27017:27017"');

      if (hasPrivileged || hasPublicPorts) {
        let details = '';
        if (hasPrivileged) details += 'Container runs with privileged: true (elevated root host escape risk). ';
        if (hasPublicPorts) details += 'Database ports mapped globally to 0.0.0.0 instead of 127.0.0.1. ';

        return {
          ruleId: 'AUDIT-SEC-DOCKER-0001',
          passed: false,
          severity: 'Alta',
          message: 'Insecure parameters detected in docker-compose.yml configuration.',
          details: details.trim(),
          mitigationCode: '# Bind port locally to localhost instead of exposing globally:\nports:\n  - "127.0.0.1:5432:5432"\n# Ensure privileged container access is disabled:\nprivileged: false'
        };
      }
    }

    return {
      ruleId: 'AUDIT-SEC-DOCKER-0001',
      passed: true,
      severity: 'Casual',
      message: 'Passed: Docker configuration does not contain privileged parameters or insecure bindings.'
    };
  }

  /**
   * Scans TS/JS source files looking for database transactional atomic operation violations.
   */
  private async auditCodeAtomicWrites(): Promise<AuditFinding[]> {
    const findings: AuditFinding[] = [];
    let databaseAtomicPassed = true;
    const filesWithIssues: string[] = [];

    const scanFilesForAtomicViolation = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      const files = fs.readdirSync(dir);
      for (const file of files) {
        if (file === 'node_modules' || file === '.git' || file === 'dist' || file === 'frontend' || file === 'archivos_de_control_auditoria_y_sistema') continue;
        const fullPath = path.join(dir, file);
        try {
          const stat = fs.statSync(fullPath);
          if (stat.isDirectory()) {
            scanFilesForAtomicViolation(fullPath);
          } else if (file.endsWith('.ts') || file.endsWith('.js')) {
            const code = fs.readFileSync(fullPath, 'utf8');
            // Detección simple: Múltiples escrituras del cliente Prisma en el mismo fichero sin bloque $transaction
            const writeMatches = code.match(/prisma\.[a-zA-Z]+\.(create|update|delete|upsert)/g);
            if (writeMatches && writeMatches.length > 1) {
              const hasTransaction = code.includes('$transaction') || code.includes('tx.');
              if (!hasTransaction) {
                databaseAtomicPassed = false;
                const relativePath = path.relative(this.projectPath, fullPath);
                filesWithIssues.push(relativePath);
              }
            }
          }
        } catch {}
      }
    };

    scanFilesForAtomicViolation(this.projectPath);

    if (!databaseAtomicPassed) {
      findings.push({
        ruleId: 'AUDIT-DB-ATOMIC-0001',
        passed: false,
        severity: 'Alta',
        message: 'Sequential database writes detected outside an atomic transaction block.',
        details: `Found multiple database writes in files: [${filesWithIssues.join(', ')}] without transaction encapsulation. Failure during subsequent writes will result in partial states / database corruption.`,
        mitigationCode: '// Wrap sequential Prisma writes in transaction:\nconst result = await prisma.$transaction(async (tx) => {\n  const res1 = await tx.item.create({ ... });\n  const res2 = await tx.other.update({ ... });\n});'
      });
    } else {
      findings.push({
        ruleId: 'AUDIT-DB-ATOMIC-0001',
        passed: true,
        severity: 'Indispensable',
        message: 'Passed: All database writes are atomic or correctly encapsulated in transactions.'
      });
    }

    return findings;
  }
}
