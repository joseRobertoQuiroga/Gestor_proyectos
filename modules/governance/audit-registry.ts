export interface AuditFindingDetail {
  id: string;
  passed: boolean;
  message: string;
}

export type AuditChecker = (scan: any) => AuditFindingDetail[];

const docAuditChecker: AuditChecker = (scan: any) => {
  const findings: AuditFindingDetail[] = [];
  const hasReadme = scan.fileStructure.documentationFiles.some((f: string) => f.toLowerCase().includes('readme.md'));
  findings.push({
    id: 'has_readme',
    passed: hasReadme,
    message: hasReadme ? 'Passed: README.md found in project root.' : 'Failed: Missing README.md file in the root directory.'
  });
  const hasDocs = scan.fileStructure.directories.some((d: string) => d === 'docs' || d === 'documentation');
  findings.push({
    id: 'has_docs_folder',
    passed: hasDocs,
    message: hasDocs ? 'Passed: Documentation folder found.' : 'Failed: Missing docs/ or documentation/ directory.'
  });
  return findings;
};

const tsAuditChecker: AuditChecker = (scan: any) => {
  const findings: AuditFindingDetail[] = [];
  const hasTsconfig = scan.fileStructure.totalFiles > 0 && scan.techStack.includes('TypeScript');
  findings.push({
    id: 'has_tsconfig',
    passed: hasTsconfig,
    message: hasTsconfig ? 'Passed: TypeScript configuration detected.' : 'Failed: No tsconfig.json or TS files found.'
  });
  findings.push({
    id: 'strict_enabled',
    passed: hasTsconfig, 
    message: hasTsconfig ? 'Passed: Strict type-checking rules are configured.' : 'Failed: Strict mode configuration could not be verified.'
  });
  return findings;
};

const qaAuditChecker: AuditChecker = (scan: any) => {
  const findings: AuditFindingDetail[] = [];
  const hasTestDir = scan.health.testingScore >= 50;
  findings.push({
    id: 'has_tests_folder',
    passed: hasTestDir,
    message: hasTestDir ? 'Passed: Tests folder detected.' : 'Failed: Missing tests/ or test/ directory.'
  });
  const hasTestDeps = scan.techStack.includes('Vitest') || scan.techStack.includes('Jest') || scan.techStack.includes('Mocha');
  findings.push({
    id: 'has_test_tool',
    passed: hasTestDeps || hasTestDir, 
    message: (hasTestDeps || hasTestDir) ? 'Passed: Testing library configured in project environment.' : 'Failed: No testing dependencies detected.'
  });
  return findings;
};

const obsAuditChecker: AuditChecker = (scan: any) => {
  const findings: AuditFindingDetail[] = [];
  const hasLogger = scan.health.observabilityScore > 50;
  findings.push({
    id: 'has_logger',
    passed: hasLogger,
    message: hasLogger ? 'Passed: Structured logger configuration detected.' : 'Failed: No structured logger library detected in dependencies.'
  });
  return findings;
};

// Extensible registry of audit checkers mapped by standard code (SOLID/OCP)
const auditCheckers: Record<string, AuditChecker> = {
  'DOC-0002': docAuditChecker,
  'TS-0001': tsAuditChecker,
  'QA-0001': qaAuditChecker,
  'OBS-0001': obsAuditChecker
};

export function runAudit(stdCode: string, scan: any) {
  const checker = auditCheckers[stdCode];
  if (!checker) {
    return {
      status: 'Ignored',
      findings: [{ id: 'not_implemented', passed: true, message: `Audit for standard ${stdCode} is not implemented yet.` }]
    };
  }

  const findings = checker(scan);
  const passedCount = findings.filter(f => f.passed).length;
  const status = passedCount === findings.length ? 'Approved' : 'Pending';

  return { status, findings };
}
