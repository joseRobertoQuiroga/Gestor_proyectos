import * as fs from 'fs';
import * as path from 'path';
import { prisma } from '../platform/db';

// ----------------------------------------------------------------
// TYPES
// ----------------------------------------------------------------
interface RawPoint {
  id: string;           // e.g. "PA-04-01-601"
  auditId?: string;     // e.g. "AUDIT-LOG-INJ-0001" (PA-08 only)
  title: string;
  severity?: string;
  cwe?: string;
  operationalMetrics?: string;
  dominioRelacionado?: string;
  contextSections: Map<string, string>; // section header -> content
  vulnerableCode: { language: string; code: string } | null;
  optimizedCode: { language: string; code: string } | null;
  checklistItems: string[];
  originalText: string;
}

interface ParsedFile {
  fileName: string;
  paFolder: string;     // "PA-01", "PA-02", etc.
  domainId: number;
  subdomainName: string;
  points: RawPoint[];
}

// Domain mapping
const DOMAIN_MAP: Record<string, number> = {
  'PA-01': 1, 'PA-02': 2, 'PA-03': 3, 'PA-04': 4,
  'PA-05': 5, 'PA-06': 6, 'PA-07': 7, 'PA-08': 8
};

// Severity → priority mapping
function severityToPriority(sev: string): string {
  const s = sev.toLowerCase().replace(/[́]/g, '').replace(/\(.*\)/g, '').trim();
  if (s.startsWith('crit') || s.startsWith('alta')) return 'Indispensable';
  if (s.startsWith('media') || s.startsWith('medio')) return 'Casual';
  if (s.startsWith('baja') || s.startsWith('bajo')) return 'Ocasional';
  return 'Casual';
}

// Infer targetLanguage from code language strings
function extractLanguages(p: RawPoint): string[] {
  const langs = new Set<string>();
  const langMap: Record<string, string> = {
    'typescript': 'TypeScript', 'javascript': 'JavaScript', 'python': 'Python',
    'go': 'Go', 'java': 'Java', 'c#': 'C#', 'rust': 'Rust', 'c++': 'C++',
    'c': 'C', 'ruby': 'Ruby', 'php': 'PHP', 'swift': 'Swift', 'kotlin': 'Kotlin',
    'sql': 'SQL', 'pl/pgsql': 'SQL', 'plsql': 'SQL', 'yaml': 'YAML', 'yml': 'YAML',
    'json': 'JSON', 'docker': 'Docker', 'dockerfile': 'Docker', 'xml': 'XML',
    'html': 'HTML', 'css': 'CSS', 'bash': 'Bash', 'shell': 'Bash',
    'configuration': 'Configuration', 'config': 'Configuration',
    'cql': 'Cassandra CQL', 'cypher': 'Neo4j Cypher', 'ldap': 'LDAP',
    'prisma': 'TypeScript', 'pg-driver': 'TypeScript',
    'node.js': 'TypeScript', 'express': 'TypeScript',
  };

  const checkLang = (rawLang: string) => {
    const key = rawLang.toLowerCase().trim();
    if (!key) return;
    // Remove trailing colon and common suffixes
    const cleanKey = key.replace(/:$/, '').replace(/\/\/.*$/, '').replace(/\/.*$/, '').trim();
    if (!cleanKey) return;

    for (const [pattern, mapped] of Object.entries(langMap)) {
      if (cleanKey.includes(pattern)) { langs.add(mapped); return; }
    }
    // If it looks like a real language name, keep it
    if (/^[a-zA-Z+#]/.test(cleanKey) && cleanKey.length <= 30 && !/\s/.test(cleanKey)) {
      langs.add(cleanKey.charAt(0).toUpperCase() + cleanKey.slice(1));
    }
  };

  if (p.vulnerableCode?.language) checkLang(p.vulnerableCode.language);
  if (p.optimizedCode?.language) checkLang(p.optimizedCode.language);

  if (langs.size === 0) {
    const langKeywords = ['TypeScript', 'JavaScript', 'Python', 'Go', 'Java', 'SQL', 'Rust', 'C++', 'C#', 'Ruby', 'PHP', 'Bash', 'YAML', 'JSON'];
    const allContent = [...p.contextSections.values()].join(' ');
    for (const kw of langKeywords) {
      const escaped = kw.replace(/[.+*?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp('\\b' + escaped + '\\b', 'i');
      if (re.test(allContent)) {
        langs.add(kw);
      }
    }
  }

  if (langs.size === 0) langs.add('Configuration');
  const result = [...langs].filter(l => l.trim());
  return result.length > 0 ? result : ['Configuration'];
}

// Infer targetComponent from content keywords
function inferComponents(p: RawPoint): string[] {
  const comps = new Set<string>();
  const text = p.originalText.toLowerCase();
  const title = p.title.toLowerCase();

  const rules: [RegExp, string][] = [
    [/(sql|query|orm|prisma|database|transaction|repository|\.create\(|\.find)/, 'repository'],
    [/(http|api|route|endpoint|controller|request|response|express|fastify)/, 'controller'],
    [/(component|view|render|react|vue|angular|ui|frontend)/, 'view'],
    [/(config|docker|redis|env|\.conf|\.yml|\.yaml|\.env)/, 'config'],
    [/(service|business|logic|domain)/, 'service'],
  ];

  for (const [regex, comp] of rules) {
    if (regex.test(text)) comps.add(comp);
  }

  // Default based on domain
  if (comps.size === 0) {
    if (DOMAIN_MAP[`PA-${String(p.id).split('-')[0]}`] <= 2) comps.add('service');
    else comps.add('config');
  }

  return [...comps];
}

// ----------------------------------------------------------------
// PARSER
// ----------------------------------------------------------------
const POINT_START = /^(?:🛑\s)?(PA-\d{2}-\d{2}-\d{3,4})(?:\s+\(([^)]+)\))?[\s:—]+\s*(.*)/;

function splitPoints(lines: string[]): { pointId: string; auditId?: string; title: string; text: string }[] {
  const points: { pointId: string; auditId?: string; title: string; text: string }[] = [];
  let current: { pointId: string; auditId?: string; title: string; text: string[] } | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const m = line.match(POINT_START);
    if (m) {
      if (current) {
        points.push({ pointId: current.pointId, auditId: current.auditId, title: current.title, text: current.text.join('\n') });
      }
      current = { pointId: m[1], auditId: m[2] || undefined, title: m[3], text: [] };
    } else if (current) {
      current.text.push(line);
    }
  }
  if (current) {
    points.push({ pointId: current.pointId, auditId: current.auditId, title: current.title, text: current.text.join('\n') });
  }
  return points;
}

// Extract code blocks from text
function extractCodeBlock(text: string, headingPattern: RegExp): { language: string; code: string } | null {
  // Find the heading
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    if (headingPattern.test(lines[i])) {
      // Next non-empty line is the language
      let langLine = '';
      for (let j = i + 1; j < lines.length; j++) {
        if (lines[j].trim()) { langLine = lines[j].trim(); break; }
      }
      // Collect code lines (until blank line or next heading or end)
      const codeLines: string[] = [];
      for (let j = i + 2; j < lines.length; j++) {
        const trimmed = lines[j];
        // Stop at next code heading or section heading
        if (/^(Código (Vulnerable|Optimizado|Inseguro|Seguro)|Configuración (Insegura|Segura))/.test(trimmed)) break;
        if (/^\d+\.\s+\S/.test(trimmed) && j > i + 2) break;
        codeLines.push(trimmed);
      }

      let language = langLine.replace(/:$/, '').replace(/\/\/.*$/, '').trim();
      // Better clean: remove file paths, version numbers, extra info
      language = language.replace(/^\([^)]+\)\s*/g, '').replace(/\s*\(.*\)$/g, '').trim();
      // Map common framework/driver specs to base language
      const langAliases: Record<string, string> = {
        'node.js': 'TypeScript', 'express': 'TypeScript', 'pg-driver': 'TypeScript',
        'prisma': 'TypeScript', 'sequelize': 'TypeScript', 'typeorm': 'TypeScript',
        'django': 'Python', 'flask': 'Python', 'sqlalchemy': 'Python',
        'winston': 'TypeScript', 'pino': 'TypeScript',
        'react': 'TypeScript', 'vue': 'TypeScript', 'angular': 'TypeScript',
      };
      const aliased = langAliases[language.toLowerCase()];
      if (aliased) language = aliased;
      const code = codeLines.join('\n').trim();
      if (code) return { language, code };
    }
  }
  return null;
}

function extractChecklist(text: string): string[] {
  const items: string[] = [];
  const lines = text.split('\n');
  for (const line of lines) {
    if (/^\s*\[[ x]?\]/.test(line) || /^\s*[•\-*]\s*(?:Verificar|Asegurar|Comprobar|Validar|Garantizar|Evitar|Prohibir|Forzar|Auditar)/.test(line.trim())) {
      items.push(line.replace(/^\s*\[[ x]?\]\s*/, '').replace(/^[•\-*]\s*/, '').trim());
    }
  }
  return items;
}

function extractSections(text: string): Map<string, string> {
  const sections = new Map<string, string>();
  const lines = text.split('\n');
  let currentSection: string | null = null;
  let currentContent: string[] = [];

  const sectionHeaders: [RegExp, string][] = [
    [/^\d+\.\s+(Contexto y Detalle Técnico)/, '$1'],
    [/^\d+\.\s+(Puntos Clave de Verificación\s*\(?Checklist\)?)/, 'Puntos Clave de Verificación (Checklist)'],
    [/^\d+\.\s+(Patrón de Validación Automatizable\s*\(?AST\s*\/?\s*Regex\)?)/, 'Patrón de Validación Automatizable (AST / Regex)'],
    [/^\d+\.\s+(Plantilla de Mitigación y Corrección)/, '$1'],
    [/^\d+\.\s+(Diagnóstico Técnico e Incumplimiento)/, '$1'],
    [/^\d+\.\s+(Evidencia del Hallazgo)/, '$1'],
    [/^\d+\.\s+(Refactorización Segura Propuesta)/, '$1'],
    [/^(Descripción):/i, '$1'],
    [/^(Mecanismo de Fallo):/i, '$1'],
    [/^(Patrón de Detección):/i, '$1'],
    [/^(Mitigación):/i, '$1'],
  ];

  for (const line of lines) {
    let matched = false;
    for (const [regex, label] of sectionHeaders) {
      const m = line.match(regex);
      if (m) {
        if (currentSection && currentContent.length > 0) {
          sections.set(currentSection, currentContent.join('\n').trim());
        }
        currentSection = m[1] || label;
        currentContent = [];
        matched = true;
        break;
      }
    }
    if (!matched && currentSection) {
      currentContent.push(line);
    }
  }
  if (currentSection && currentContent.length > 0) {
    sections.set(currentSection, currentContent.join('\n').trim());
  }
  return sections;
}

// Generate context for simple format points
function generateContext(title: string, severity: string | undefined, cwe: string | undefined, operationalMetrics: string | undefined, vulnerableCode: { language: string; code: string } | null, optimizedCode: { language: string; code: string } | null): string {
  let ctx = `${title}.`;
  if (cwe) ctx += `\n\nClasificación CWE: ${cwe}.`;
  if (severity) ctx += `\nSeveridad: ${severity}.`;
  if (operationalMetrics) ctx += `\n\nImpacto Operacional: ${operationalMetrics}.`;
  if (vulnerableCode) {
    ctx += `\n\nEl código vulnerable en ${vulnerableCode.language} presenta este patrón problemático que debe ser detectado y corregido.`;
  }
  if (optimizedCode) {
    ctx += `\nLa versión optimizada en ${optimizedCode.language} muestra la implementación correcta que mitiga el riesgo.`;
  }
  return ctx;
}

// Generate checklist from code patterns
function generateChecklist(title: string, vulnerableCode: { language: string; code: string } | null): string[] {
  const items: string[] = [];
  if (vulnerableCode?.code) {
    const code = vulnerableCode.code.toLowerCase();
    if (code.includes('for') || code.includes('while') || code.includes('loop')) {
      items.push('Verificar que los bucles no contengan operaciones de complejidad cuadrática o exponencial.');
    }
    if (code.includes('concat') || code.includes('+=') || code.includes('append')) {
      items.push('Asegurar que las operaciones de concatenación en bucles utilicen estructuras de datos optimizadas (String Builder, Array join).');
    }
    if (code.includes('join') || code.includes('select') || code.includes('query')) {
      items.push('Validar que las consultas a bases de datos dentro de bucles sean reemplazadas por eager loading o consultas por lote.');
    }
    if (code.includes('regex') || code.includes('regexp') || code.includes('match')) {
      items.push('Comprobar que las expresiones regulares no contengan cuantificadores anidados que puedan causar ReDoS.');
    }
    if (code.includes('eval') || code.includes('exec')) {
      items.push('Prohibir el uso de evaluación dinámica de código (eval, exec) con entradas de usuario.');
    }
    if (code.includes('password') || code.includes('secret') || code.includes('token')) {
      items.push('Asegurar que no se hardcodeen credenciales o secretos en el código fuente.');
    }
  }
  if (items.length === 0) {
    items.push('Identificar el patrón de código vulnerable y aplicar la mitigación correspondiente.');
    items.push('Validar que la implementación optimizada cumple con los principios de seguridad y rendimiento.');
  }
  return items;
}

// Generate AST pattern
function generateAstPattern(title: string, vulnerableCode: { language: string; code: string } | null): string {
  if (vulnerableCode?.code) {
    const code = vulnerableCode.code;
    // Try to create a meaningful pattern
    const lines = code.split('\n').filter(l => l.trim() && !l.trim().startsWith('//') && !l.trim().startsWith('#'));
    if (lines.length > 0) {
      const keyPattern = lines[0].trim();
      return `Detectar patrones similares a: "${keyPattern.substring(0, 100)}". El análisis AST debe identificar estructuras equivalentes en el código fuente que coincidan con este patrón de vulnerabilidad.`;
    }
  }
  return 'Análisis manual requerido. Identificar la presencia del patrón de código vulnerable descrito.';
}

function generateMitigationTemplate(title: string, optimizedCode: { language: string; code: string } | null): string {
  if (optimizedCode?.code) {
    return `\`\`\`${optimizedCode.language}\n${optimizedCode.code}\n\`\`\``;
  }
  return 'Aplicar la corrección según la guía de mitigación estándar para este tipo de vulnerabilidad.';
}

// ----------------------------------------------------------------
// MAIN PARSE FUNCTION
// ----------------------------------------------------------------
function parseTextFile(filePath: string): ParsedFile {
  const content = fs.readFileSync(filePath, 'utf-8');
  const lines = content.split('\n');
  const fileName = path.basename(filePath);
  const paMatch = fileName.match(/(PA-\d{2})/);
  const paFolder = paMatch ? paMatch[1] : 'PA-00';

  // Determine domain
  const domainId = DOMAIN_MAP[paFolder] || 0;

  // Extract subdomain from header
  let subdomainName = `${paFolder} - General`;
  for (const line of lines.slice(0, 50)) {
    const sdMatch = line.match(/Subdominio\s+\d+\.\d+:\s*([^(]+)/);
    if (sdMatch) {
      subdomainName = sdMatch[1].trim();
      break;
    }
    // PA-08 format
    const lotMatch = line.match(/Lote\s+\d+\s*\(DOMINIO\s+\d+\):\s*(.+)/i);
    if (lotMatch) {
      subdomainName = lotMatch[1].trim();
      break;
    }
  }

  // Remove header lines before first point
  const firstPointIdx = lines.findIndex(l => POINT_START.test(l));
  const pointLines = firstPointIdx >= 0 ? lines.slice(firstPointIdx) : lines;

  // Split into individual points
  const rawPoints = splitPoints(pointLines);

  const points: RawPoint[] = [];

  for (const rp of rawPoints) {
    const text = rp.text;

    // Extract severity
    const sevMatch = text.match(/Severidad:\s*([^\n]+)/i);
    const severity = sevMatch ? sevMatch[1].trim() : undefined;

    // Extract CWE
    const cweMatch = text.match(/Mapeo\s+CWE:\s*([^\n]+)/i);
    const cwe = cweMatch ? cweMatch[1].trim() : undefined;

    // Extract operational metrics
    const metricsMatch = text.match(/Métricas\s+Operacionales:\s*([^\n]+)/i);
    const operationalMetrics = metricsMatch ? metricsMatch[1].trim() : undefined;

    // Extract Dominio Relacionado
    const domMatch = text.match(/Dominio\s+Relacionado:\s*([^\n]+)/i);
    const dominioRelacionado = domMatch ? domMatch[1].trim() : undefined;

    // Detect code blocks - try all variants
    let vulnerableCode = extractCodeBlock(text, /^(Código\s+Vulnerable|Código\s+Inseguro|Configuración\s+Insegura)/);
    let optimizedCode = extractCodeBlock(text, /^(Código\s+Optimizado|Código\s+Seguro|Configuración\s+Segura)/);

    // Fallback: extract code from PA-06/07 "Evidencia" / "Refactorización" sections
    if (!vulnerableCode) vulnerableCode = extractCodeBlock(text, /^\d+\.\s+Evidencia del Hallazgo/);
    if (!optimizedCode) optimizedCode = extractCodeBlock(text, /^\d+\.\s+Refactorización Segura Propuesta/);

    // Fallback: extract code from PA-02/03 "Mitigación" prose section
    if (!vulnerableCode || !optimizedCode) {
      const mitigMatch = text.match(/(?:^|\n)Mitigación:\s*([\s\S]*?)(?=\n(?:$|PA-\d{2}-\d{2}-\d{3}|Descripción:|Mecanismo de Fallo:|Patrón de Detección:|Código|$))/i);
      if (mitigMatch) {
        const mitigText = mitigMatch[1].trim();
        // Try to extract code blocks from the mitigation text
        const codeLines: string[] = [];
        let inCode = false;
        let codeLang = '';
        for (const line of mitigText.split('\n')) {
          if (/^(?:TypeScript|JavaScript|Python|Go|Java|SQL|Bash|Ruby|PHP|Rust|YAML|XML|JSON)\s*$/i.test(line.trim()) && !inCode) {
            codeLang = line.trim();
            inCode = true;
            continue;
          }
          if (inCode) {
            const trimmed = line.trim();
            if (trimmed && !trimmed.startsWith('//') && !trimmed.startsWith('#') && /^[a-zA-Z]/.test(trimmed) && trimmed.length < 60 && !trimmed.includes('(') && !trimmed.includes('{') && !trimmed.includes('=')) {
              // Check if this is the start of another field
              if (/^(Descripción|Mecanismo de Fallo|Patrón de Detección|Mitigación):/i.test(trimmed)) { inCode = false; break; }
            }
            codeLines.push(line);
          }
        }
        if (codeLines.length > 0) {
          if (!vulnerableCode) vulnerableCode = { language: codeLang || 'Unknown', code: codeLines.join('\n') };
          if (!optimizedCode) optimizedCode = { language: codeLang || 'Unknown', code: codeLines.join('\n') };
        }
      }
    }

    // Extract sections
    const sections = extractSections(text);

    // Extract checklist items
    const checklistItemsRaw = extractChecklist(text);
    const checklistItems = sections.has('Puntos Clave de Verificación (Checklist)')
      ? extractChecklist(sections.get('Puntos Clave de Verificación (Checklist)')!)
      : checklistItemsRaw;

    // Build context from all available content
    let contextContent = '';
    if (sections.has('Contexto y Detalle Técnico')) {
      contextContent = sections.get('Contexto y Detalle Técnico')!;
    } else if (sections.has('Diagnóstico Técnico e Incumplimiento')) {
      contextContent = sections.get('Diagnóstico Técnico e Incumplimiento')!;
    } else if (sections.has('Descripción')) {
      contextContent = sections.get('Descripción')!;
      if (sections.has('Mecanismo de Fallo')) {
        contextContent += '\n\nMecanismo de Fallo:\n' + sections.get('Mecanismo de Fallo');
      }
    } else {
      // Generate context for simple format
      contextContent = generateContext(rp.title, severity, cwe, operationalMetrics, vulnerableCode, optimizedCode);
    }

    // Build AST pattern
    let astPattern = '';
    if (sections.has('Patrón de Validación Automatizable (AST / Regex)')) {
      astPattern = sections.get('Patrón de Validación Automatizable (AST / Regex)')!;
    } else if (sections.has('Patrón de Detección')) {
      astPattern = sections.get('Patrón de Detección')!;
    } else {
      astPattern = generateAstPattern(rp.title, vulnerableCode);
    }

    // Build mitigation template
    let mitigation = '';
    if (sections.has('Plantilla de Mitigación y Corrección')) {
      mitigation = sections.get('Plantilla de Mitigación y Corrección')!;
    } else if (sections.has('Mitigación')) {
      mitigation = sections.get('Mitigación')!;
    } else {
      mitigation = generateMitigationTemplate(rp.title, optimizedCode);
    }

    // Build full text for component/language inference
    const fullText = `${rp.title}\n${severity || ''}\n${cwe || ''}\n${operationalMetrics || ''}\n${contextContent}\n${astPattern}\n${mitigation}`;

    points.push({
      id: rp.pointId,
      auditId: rp.auditId,
      title: rp.title,
      severity,
      cwe,
      operationalMetrics,
      dominioRelacionado,
      contextSections: sections,
      vulnerableCode,
      optimizedCode,
      checklistItems,
      originalText: fullText,
    });
  }

  return { fileName, paFolder, domainId, subdomainName, points };
}

// ----------------------------------------------------------------
// TRANSFORM TO GOVERNANCE RULE
// ----------------------------------------------------------------
interface GovernanceInput {
  id: string;
  domainId: number;
  subdomain: string;
  name: string;
  priority: string;
  targetLanguage: string;
  targetComponent: string;
  context: string;
  ruleAstdPattern: string;
  mitigationTemplate: string;
}

function transformToGovernanceRule(parsed: ParsedFile, point: RawPoint): GovernanceInput {
  const priority = severityToPriority(point.severity || 'Media');
  const languages = extractLanguages(point);
  const components = inferComponents(point);

  // Build context - prefer rich sections, fall back to generated
  let context = '';
  if (point.contextSections.has('Contexto y Detalle Técnico')) {
    context = point.contextSections.get('Contexto y Detalle Técnico')!;
  } else if (point.contextSections.has('Diagnóstico Técnico e Incumplimiento')) {
    context = point.contextSections.get('Diagnóstico Técnico e Incumplimiento')!;
  } else if (point.contextSections.has('Descripción')) {
    context = point.contextSections.get('Descripción')!;
    if (point.contextSections.has('Mecanismo de Fallo')) {
      context += '\n\n' + point.contextSections.get('Mecanismo de Fallo');
    }
  } else {
    context = generateContext(point.title, point.severity, point.cwe, point.operationalMetrics, point.vulnerableCode, point.optimizedCode);
  }

  // Build checklist into context if available
  const checklist = point.checklistItems.length > 0
    ? '\n\nPuntos de Verificación:\n' + point.checklistItems.map((c, i) => `${i + 1}. ${c}`).join('\n')
    : '';
  if (checklist) context += checklist;

  // Add CWE context
  if (point.cwe) {
    context = `[${point.cwe}] ${context}`;
  }

  // AST pattern
  let astPattern = '';
  if (point.contextSections.has('Patrón de Validación Automatizable (AST / Regex)')) {
    astPattern = point.contextSections.get('Patrón de Validación Automatizable (AST / Regex)')!;
  } else if (point.contextSections.has('Patrón de Detección')) {
    astPattern = point.contextSections.get('Patrón de Detección')!;
  } else {
    astPattern = generateAstPattern(point.title, point.vulnerableCode);
  }

  // Mitigation template
  let mitigation = '';
  if (point.contextSections.has('Plantilla de Mitigación y Corrección')) {
    mitigation = point.contextSections.get('Plantilla de Mitigación y Corrección')!;
  } else if (point.contextSections.has('Mitigación')) {
    mitigation = point.contextSections.get('Mitigación')!;
  } else if (point.optimizedCode?.code) {
    mitigation = `\`\`\`${point.optimizedCode.language}\n${point.optimizedCode.code}\n\`\`\``;
  }
  // Include vulnerable code in mitigation as reference
  if (point.vulnerableCode?.code) {
    mitigation = `⚠️ Código Vulnerable:\n\`\`\`${point.vulnerableCode.language}\n${point.vulnerableCode.code}\n\`\`\`\n\n✅ Código Seguro:\n${mitigation}`;
  }

  return {
    id: point.id,
    domainId: parsed.domainId,
    subdomain: parsed.subdomainName,
    name: point.title,
    priority,
    targetLanguage: languages.join(','),
    targetComponent: components.join(','),
    context: context.substring(0, 2000), // limit context size
    ruleAstdPattern: astPattern.substring(0, 1000), // limit pattern size
    mitigationTemplate: mitigation.substring(0, 2000), // limit template size
  };
}

// ----------------------------------------------------------------
// LOADER
// ----------------------------------------------------------------
async function ingestRules(rules: GovernanceInput[]): Promise<{ inserted: number; updated: number; errors: number }> {
  let inserted = 0;
  let updated = 0;
  let errors = 0;

  for (const rule of rules) {
    try {
      await prisma.governanceRule.upsert({
        where: { id: rule.id },
        update: rule,
        create: rule,
      });
      inserted++;
    } catch (err: any) {
      // If upsert fails with unique constraint on create, try update
      if (err.code === 'P2002') {
        try {
          await prisma.governanceRule.update({
            where: { id: rule.id },
            data: rule,
          });
          updated++;
        } catch { errors++; }
      } else {
        console.error(`[ERROR] ${rule.id}: ${err.message?.substring(0, 200)}`);
        errors++;
      }
    }

    if (inserted % 100 === 0) {
      console.log(`  Progress: ${inserted} inserted, ${updated} updated, ${errors} errors`);
    }
  }

  return { inserted, updated, errors };
}

// ----------------------------------------------------------------
// MAIN
// ----------------------------------------------------------------
async function main() {
  const txtDir = path.join(__dirname, 'txt-raw');
  const files = fs.readdirSync(txtDir).filter(f => f.endsWith('.txt')).sort();

  console.log(`Found ${files.length} text files to process`);
  console.log('');

  const allRules: GovernanceInput[] = [];
  let totalPoints = 0;
  let filesWithErrors = 0;

  for (const file of files) {
    try {
      const filePath = path.join(txtDir, file);
      const parsed = parseTextFile(filePath);

      console.log(`[${parsed.paFolder}] ${file} → ${parsed.subdomainName.substring(0, 60)} (${parsed.points.length} points)`);

      for (const point of parsed.points) {
        const rule = transformToGovernanceRule(parsed, point);
        allRules.push(rule);
        totalPoints++;
      }
    } catch (err: any) {
      console.error(`[FAIL] ${file}: ${err.message}`);
      filesWithErrors++;
    }
  }

  console.log('');
  console.log('=== Parse Summary ===');
  console.log(`Files processed: ${files.length}`);
  console.log(`Files with errors: ${filesWithErrors}`);
  console.log(`Total points parsed: ${totalPoints}`);
  console.log('');

  // Ingest into database
  console.log('=== Starting Database Ingestion ===');
  const result = await ingestRules(allRules);

  console.log('');
  console.log('=== Ingestion Complete ===');
  console.log(`Inserted: ${result.inserted}`);
  console.log(`Updated: ${result.updated}`);
  console.log(`Errors: ${result.errors}`);

  // Verify
  const dbCount = await prisma.governanceRule.count();
  console.log(`Total rules in database: ${dbCount}`);

  await prisma.$disconnect();
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
