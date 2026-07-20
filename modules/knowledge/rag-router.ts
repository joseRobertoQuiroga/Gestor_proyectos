import { prisma } from '../../platform/db';

export interface RuleDetail {
  id: string;
  name: string;
  subdomain: string;
  priority: string;
  context: string;
  mitigationTemplate: string;
}

/**
 * Metadata Router & Hybrid Search (RAG Engine).
 * Analyzes target files to retrieve the 5 most relevant engineering rules
 * based on language, component layer, and keywords.
 */
export async function getRelevantRules(filePaths: string[] = [], codeContent: string = ''): Promise<RuleDetail[]> {
  // 1. Detect target languages and components from file paths
  const detectedLanguages = new Set<string>(['Configuration']); // Always include Configuration
  const detectedComponents = new Set<string>(['config']);       // Always include config

  for (const fp of filePaths) {
    const ext = fp.split('.').pop()?.toLowerCase();
    if (ext === 'ts' || ext === 'tsx') {
      detectedLanguages.add('TypeScript');
    } else if (ext === 'js' || ext === 'jsx') {
      detectedLanguages.add('JavaScript');
    } else if (ext === 'json' || ext === 'yml' || ext === 'yaml' || ext === 'conf') {
      detectedLanguages.add('Configuration');
    }

    if (fp.includes('.repository.')) {
      detectedComponents.add('repository');
    } else if (fp.includes('.controller.')) {
      detectedComponents.add('controller');
    } else if (fp.includes('.service.')) {
      detectedComponents.add('service');
    } else if (fp.includes('components/') || fp.includes('views/') || fp.includes('.tsx') || fp.includes('.jsx')) {
      detectedComponents.add('view');
    }
  }

  // 2. Query all rules that match the pre-filtered languages and components
  const rules = await prisma.governanceRule.findMany();

  const filteredRules = rules.filter(rule => {
    const ruleLangs = rule.targetLanguage.split(',').map(s => s.trim());
    const ruleComps = rule.targetComponent.split(',').map(s => s.trim());

    const langMatch = ruleLangs.some(lang => detectedLanguages.has(lang));
    const compMatch = ruleComps.some(comp => detectedComponents.has(comp));

    return langMatch && compMatch;
  });

  // 3. Relevance Scoring (Hybrid Search)
  // Calculate a keyword match score between rules context/name and code content / imports
  const scoredRules = filteredRules.map(rule => {
    let score = 0;

    // Direct priority weight
    if (rule.priority === 'Indispensable') score += 10;
    else if (rule.priority === 'Casual') score += 5;
    else score += 2;

    // Check keyword intersections with code content
    if (codeContent) {
      const lowerCode = codeContent.toLowerCase();
      
      // Check import dependencies (e.g. prisma, redis, pino, vitest)
      if (lowerCode.includes('prisma') && rule.context.toLowerCase().includes('prisma')) score += 15;
      if (lowerCode.includes('redis') && rule.context.toLowerCase().includes('redis')) score += 15;
      if (lowerCode.includes('pino') && rule.context.toLowerCase().includes('log')) score += 10;
      if (lowerCode.includes('$transaction') && rule.id === 'AUDIT-DB-ATOMIC-0001') score += 20;

      // Lexical match score
      const ruleWords = rule.context.toLowerCase().split(/\s+/).filter(w => w.length > 4);
      for (const word of ruleWords) {
        if (lowerCode.includes(word)) {
          score += 1;
        }
      }
    }

    return { rule, score };
  });

  // Sort by score descending and take top 5
  scoredRules.sort((a, b) => b.score - a.score);

  return scoredRules.slice(0, 5).map(sr => ({
    id: sr.rule.id,
    name: sr.rule.name,
    subdomain: sr.rule.subdomain,
    priority: sr.rule.priority,
    context: sr.rule.context,
    mitigationTemplate: sr.rule.mitigationTemplate
  }));
}
