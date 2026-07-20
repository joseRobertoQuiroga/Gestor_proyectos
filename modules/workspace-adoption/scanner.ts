import fs from 'fs';
import path from 'path';

export interface ExecutiveAnalysis {
  projectIdea: string;
  documentationStatus: string;
  architecturalCoherence: string;
  processFlows: Array<{
    name: string;
    description: string;
    modulesUsed: string[];
  }>;
}

export interface ScanResult {
  name: string;
  purpose: string;
  techStack: string[];
  modules: string[];
  fileStructure: {
    totalFiles: number;
    directories: string[];
    documentationFiles: string[];
  };
  health: {
    overallScore: number;
    architectureScore: number;
    documentationScore: number;
    testingScore: number;
    securityScore: number;
    cicdScore: number;
    observabilityScore: number;
    details: {
      findings: string[];
      suggestions: string[];
    };
  };
  executiveAnalysis?: ExecutiveAnalysis;
}

/**
 * Scans a local project directory recursively and generates a Digital Twin profile and Health Baseline.
 */
export async function scanLocalDirectory(projectPath: string): Promise<ScanResult> {
  const absolutePath = path.resolve(projectPath);
  
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Project directory path does not exist: ${projectPath}`);
  }

  const stat = fs.statSync(absolutePath);
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a directory: ${projectPath}`);
  }

  const projectName = path.basename(absolutePath);
  
  // Scanned variables
  let totalFiles = 0;
  const directories: string[] = [];
  const documentationFiles: string[] = [];
  const techStackSet = new Set<string>();
  const modulesSet = new Set<string>();
  
  let hasReadme = false;
  let readmeContent = '';
  let hasDocsFolder = false;
  let hasTestsFolder = false;
  let hasGit = false;
  let hasCI = false;
  let hasDocker = false;
  let hasPrisma = false;
  let hasFastify = false;
  let hasReact = false;
  let hasTypescript = false;
  
  // Audit findings
  const findings: string[] = [];
  const suggestions: string[] = [];

  // Helper to scan directory recursively (up to 3 levels deep for security/performance)
  function scan(dir: string, depth = 0) {
    if (depth > 3) return;
    
    const items = fs.readdirSync(dir);
    
    for (const item of items) {
      const fullPath = path.join(dir, item);
      const relativePath = path.relative(absolutePath, fullPath);
      
      // Skip heavy or system folders
      if (
        item === 'node_modules' || 
        item === '.git' || 
        item === 'dist' || 
        item === 'build' || 
        item === '.next' ||
        item === '.gemini' ||
        item === 'coverage'
      ) {
        if (item === '.git') hasGit = true;
        continue;
      }
      
      let itemStat;
      try {
        itemStat = fs.statSync(fullPath);
      } catch (err) {
        continue;
      }
      
      if (itemStat.isDirectory()) {
        directories.push(relativePath);
        
        // Detect standard folder structures
        if (item.toLowerCase() === 'tests' || item.toLowerCase() === 'test' || item === '__tests__') {
          hasTestsFolder = true;
        }
        if (item.toLowerCase() === 'docs' || item.toLowerCase() === 'documentation') {
          hasDocsFolder = true;
        }
        if (item === 'modules') {
          modulesSet.add(relativePath);
        }
        
        // CI/CD detection
        if (item === '.github' || item === '.gitlab') {
          hasCI = true;
        }

        scan(fullPath, depth + 1);
      } else {
        totalFiles++;
        
        const ext = path.extname(item).toLowerCase();
        
        // Language detection
        if (ext === '.ts' || ext === '.tsx') {
          hasTypescript = true;
          techStackSet.add('TypeScript');
        } else if (ext === '.js' || ext === '.jsx') {
          techStackSet.add('JavaScript');
        } else if (ext === '.py') {
          techStackSet.add('Python');
        } else if (ext === '.rs') {
          techStackSet.add('Rust');
        } else if (ext === '.go') {
          techStackSet.add('Go');
        } else if (ext === '.java') {
          techStackSet.add('Java');
        } else if (ext === '.cs') {
          techStackSet.add('C#');
        } else if (ext === '.docx') {
          techStackSet.add('Microsoft Word spec documents');
        }
        
        // Configuration files
        if (item === 'package.json') {
          techStackSet.add('Node.js');
          try {
            const pkg = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
            const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
            
            if (deps.react) {
              hasReact = true;
              techStackSet.add('React');
            }
            if (deps.fastify) {
              hasFastify = true;
              techStackSet.add('Fastify');
            }
            if (deps.prisma || fs.existsSync(path.join(dir, 'prisma'))) {
              hasPrisma = true;
              techStackSet.add('Prisma ORM');
            }
            if (deps.typescript) {
              hasTypescript = true;
            }
            // Bug Fix: detect logging and testing tools from package.json
            if (deps.pino) techStackSet.add('Pino');
            if (deps.winston) techStackSet.add('Winston');
            if (deps.morgan) techStackSet.add('Morgan');
            if (deps.vitest) techStackSet.add('Vitest');
            if (deps.jest) techStackSet.add('Jest');
            if (deps.mocha) techStackSet.add('Mocha');
          } catch (e) {}
        }
        
        if (item === 'Dockerfile' || item === 'docker-compose.yml') {
          hasDocker = true;
          techStackSet.add('Docker');
        }

        if (item === 'Cargo.toml') {
          techStackSet.add('Rust (Cargo)');
        }
        
        if (item === 'requirements.txt' || item === 'Pipfile') {
          techStackSet.add('Python (Pip)');
        }

        // Documentation files
        if (ext === '.md' || ext === '.txt' || ext === '.docx') {
          documentationFiles.push(relativePath);
          // NOTE: Root README.md is read directly before scan() — skip here to avoid overwriting with subdirectory README files
        }
      }
    }
  }

  // Read root README.md directly BEFORE recursive scan to avoid being overwritten by sub-folder READMEs
  const rootReadmePath = path.join(absolutePath, 'README.md');
  if (fs.existsSync(rootReadmePath)) {
    hasReadme = true;
    // Bug Fix: also add root README to documentationFiles list for completeness
    documentationFiles.push('README.md');
    try {
      readmeContent = fs.readFileSync(rootReadmePath, 'utf8').substring(0, 1500);
    } catch (e) {}
  }

  // Run scanner (README.md detection inside scan() is now a fallback only)
  scan(absolutePath);

  // Purpose extraction: parse README title and first paragraph
  let purpose = 'No specific README.md project description found.';
  if (hasReadme && readmeContent) {
    const lines = readmeContent.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const firstParagraph = lines.find(l => !l.startsWith('#') && l.length > 40);
    if (firstParagraph) {
      purpose = firstParagraph;
    } else if (lines.length > 1) {
      purpose = lines.slice(0, 3).join(' ');
    }
  } else if (techStackSet.has('Microsoft Word spec documents')) {
    purpose = 'This project contains specifications in Microsoft Word format, representing the planning phase of an application.';
  }

  // Calculate Health Baseline Dimensions
  
  // 1. Architecture: monorepo modules score higher, flat repositories lower
  let architectureScore = 50;
  if (modulesSet.size > 0) {
    architectureScore = 95;
    findings.push('Strong architectural structure: Monorepo/Modules directory layout detected.');
  } else if (directories.includes('src')) {
    architectureScore = 75;
    findings.push('Standard single-application structure with src/ folder detected.');
    suggestions.push('As the project grows, consider separating domain contexts into explicit packages/modules.');
  } else {
    architectureScore = 40;
    findings.push('Flat directory structure detected with no dedicated src or modules folders.');
    suggestions.push('Create a dedicated src/ folder to separate application files from configurations.');
  }

  // 2. Documentation: README, doc folders, and standard files
  let documentationScore = 0;
  if (hasReadme) {
    documentationScore += 40;
    findings.push('Project contains README.md for onboarding and context.');
  } else {
    suggestions.push('Create a README.md file in the root to document project purpose and setup instructions.');
  }
  
  if (hasDocsFolder) {
    documentationScore += 40;
    findings.push('Dedicated documentation folder (docs/ or documentation/) detected.');
  } else {
    suggestions.push('Create a docs/ folder to centralize architectural guides, decisions (ADRs) and workflow specifications.');
  }
  
  if (documentationFiles.length > 3) {
    documentationScore += 20;
    findings.push(`Multiple documentation files (${documentationFiles.length}) exist.`);
  }
  documentationScore = Math.min(100, documentationScore);

  // 3. Testing: test folders and test dependencies
  let testingScore = 0;
  if (hasTestsFolder) {
    testingScore += 60;
    findings.push('Dedicated tests folder detected.');
  } else {
    suggestions.push('Create a test/ or tests/ folder to house automated tests.');
  }
  
  const hasTestDeps = techStackSet.has('Vitest') || techStackSet.has('Jest') || techStackSet.has('Mocha');
  if (hasTestDeps) {
    testingScore += 40;
    findings.push('Testing dependencies/tooling configured.');
  }
  
  if (testingScore === 0) {
    suggestions.push('Configure a testing framework (e.g. Vitest, Jest) to enforce code safety and functionality.');
  }
  testingScore = Math.min(100, testingScore);

  // 4. Security: Git ignores, package lock files, environment control
  let securityScore = 50;
  if (fs.existsSync(path.join(absolutePath, '.gitignore'))) {
    securityScore += 30;
    findings.push('.gitignore file exists to prevent committing credentials/node_modules.');
  } else {
    suggestions.push('Add a .gitignore file immediately to ensure credentials, config files, and node_modules are not versioned.');
  }
  
  if (fs.existsSync(path.join(absolutePath, 'package-lock.json')) || fs.existsSync(path.join(absolutePath, 'yarn.lock'))) {
    securityScore += 20;
    findings.push('Lockfile exists, ensuring consistent dependency installations.');
  }
  securityScore = Math.min(100, securityScore);

  // 5. CI/CD: Automated workflow files
  let cicdScore = 0;
  if (hasCI) {
    cicdScore = 100;
    findings.push('CI/CD configuration files (GitHub workflows or GitLab CI) detected.');
  } else {
    suggestions.push('Set up a basic CI pipeline (e.g., GitHub Actions) to run typechecks and tests automatically on commit.');
  }

  // 6. Observability: logger configuration or otel
  let observabilityScore = 0;
  const hasLogger = techStackSet.has('Pino') || techStackSet.has('Winston') || techStackSet.has('Morgan');
  if (hasLogger) {
    observabilityScore = 90;
    findings.push('Structured logging library detected in dependencies.');
  } else {
    observabilityScore = 20;
    suggestions.push('Implement structured logging (such as Pino) rather than relying on console.log.');
  }
  
  if (directories.some(d => d.includes('observability') || d.includes('telemetry'))) {
    observabilityScore = 100;
    findings.push('Dedicated observability package/module configured.');
  }

  // Average overall score
  const overallScore = Math.round(
    (architectureScore +
      documentationScore +
      testingScore +
      securityScore +
      cicdScore +
      observabilityScore) / 6
  );

  const executiveAnalysis = generateExecutiveAnalysis(
    projectName,
    directories,
    documentationFiles,
    hasReadme,
    readmeContent
  );

  return {
    name: projectName,
    purpose,
    techStack: Array.from(techStackSet),
    modules: Array.from(modulesSet),
    fileStructure: {
      totalFiles,
      directories: directories.slice(0, 15), // cap at 15 items for UI display
      documentationFiles: documentationFiles.slice(0, 10),
    },
    health: {
      overallScore,
      architectureScore,
      documentationScore,
      testingScore,
      securityScore,
      cicdScore,
      observabilityScore,
      details: {
        findings,
        suggestions,
      },
    },
    executiveAnalysis
  };
}

function generateExecutiveAnalysis(
  projectName: string,
  directories: string[],
  documentationFiles: string[],
  hasReadme: boolean,
  readmeContent: string
): any {
  let projectIdea = 'No se encontró una descripción detallada de la idea del proyecto en el archivo README.md.';
  if (hasReadme && readmeContent) {
    const paragraphs = readmeContent
      .split('\n')
      .map(p => p.trim())
      .filter(p => p.length > 50 && !p.startsWith('#') && !p.startsWith('`'));
    if (paragraphs.length > 0) {
      projectIdea = paragraphs[0];
    }
  } else {
    if (projectName.toLowerCase().includes('gestor') || projectName.toLowerCase().includes('gov')) {
      projectIdea = 'Plataforma interactiva para la gobernanza activa y auditoría técnica de proyectos de desarrollo asistidos por Inteligencia Artificial.';
    }
  }

  const docsList: string[] = [];
  if (hasReadme) docsList.push('README.md en la raíz');
  const hasDocsFolder = directories.some(d => d === 'docs' || d === 'documentation');
  if (hasDocsFolder) docsList.push('Directorio de documentación dedicado');
  const hasControlFolder = directories.some(d => d.includes('archivos_de_control_auditoria_y_sistema'));
  if (hasControlFolder) docsList.push('Carpeta de control y auditoría');

  let documentationStatus = 'Sin documentación formal identificada.';
  if (docsList.length > 0) {
    documentationStatus = `Documentación estructurada activa. Detectado: ${docsList.join(', ')}.`;
  }

  let architecturalCoherence = 'Estructura básica. No se identifican fronteras arquitectónicas claras.';
  const hasModules = directories.some(d => d === 'modules');
  const hasPlatform = directories.some(d => d === 'platform');
  const hasFrontend = directories.some(d => d === 'frontend');

  if (hasModules && hasPlatform) {
    architecturalCoherence = 'Alta coherencia arquitectónica. Implementación basada en Arquitectura Hexagonal/Limpia con separación clara entre lógica de negocio (modules) e infraestructura (platform y prisma).';
  } else if (hasFrontend && (directories.some(d => d.includes('components')) || directories.some(d => d.includes('src')))) {
    architecturalCoherence = 'Coherencia intermedia. Estructura estándar de aplicación web con separación de componentes del cliente.';
  }

  const processFlows: { name: string; description: string; modulesUsed: string[] }[] = [];

  if (directories.some(d => d.includes('workspace-adoption') || d.includes('adoption'))) {
    processFlows.push({
      name: 'Adopción y Escaneo de Espacios de Trabajo',
      description: 'Ingesta y análisis recursivo de directorios locales para la creación del Gemelo Digital y cálculo del Health Baseline.',
      modulesUsed: ['modules/workspace-adoption', 'platform/server.ts']
    });
  }

  if (directories.some(d => d.includes('prisma') || d.includes('db')) && (documentationFiles.some(f => f.includes('DOC-0010') || f.includes('ROADMAP')) || hasControlFolder)) {
    processFlows.push({
      name: 'Auditoría de Estándares de Gobernanza',
      description: 'Validación de conformidad del código con reglas técnicas y registro de decisiones de arquitectura (ADRs) persistidas en base de datos.',
      modulesUsed: ['platform/server.ts', 'prisma/schema.prisma']
    });
  }

  if (directories.some(d => d.includes('observability') || d.includes('logger'))) {
    processFlows.push({
      name: 'Consola de Seguimiento de Actividad',
      description: 'Registro de logs estructurados persistidos y monitoreo en tiempo real de eventos de gobernanza del sistema.',
      modulesUsed: ['platform/observability', 'frontend/src/components/WorkspaceDashboard.tsx']
    });
  }

  if (processFlows.length === 0) {
    processFlows.push({
      name: 'Flujo de Ejecución de Aplicación',
      description: 'Lógica estándar de peticiones HTTP/API y persistencia de estado del sistema.',
      modulesUsed: directories.slice(0, 2)
    });
  }

  return {
    projectIdea,
    documentationStatus,
    architecturalCoherence,
    processFlows
  };
}

