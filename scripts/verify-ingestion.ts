import { prisma } from '../platform/db';

async function main() {
  const total = await prisma.governanceRule.count();

  const byDomain = await prisma.governanceRule.groupBy({
    by: ['domainId'], _count: true, orderBy: { domainId: 'asc' }
  });

  const byPriority = await prisma.governanceRule.groupBy({
    by: ['priority'], _count: true
  });

  const byComponent = await prisma.governanceRule.groupBy({
    by: ['targetComponent'], _count: true, orderBy: { _count: { targetComponent: 'desc' } }
  });

  const byLang = await prisma.governanceRule.groupBy({
    by: ['targetLanguage'], _count: true, orderBy: { _count: { targetLanguage: 'desc' } }, take: 10
  });

  const samples = await prisma.governanceRule.findMany({ take: 5, orderBy: { id: 'asc' } });
  const richSamples = await prisma.governanceRule.findMany({ take: 3, skip: 600, orderBy: { id: 'asc' } });

  console.log('=== Ingestion Verification ===');
  console.log(`Total rules: ${total}`);
  console.log('');

  console.log('--- By Domain ---');
  for (const d of byDomain) {
    console.log(`  Domain ${d.domainId}: ${d._count} rules`);
  }

  console.log('--- By Priority ---');
  for (const p of byPriority) {
    console.log(`  ${p.priority}: ${p._count}`);
  }

  console.log('--- By Component (top) ---');
  for (const c of byComponent.slice(0, 8)) {
    console.log(`  ${c.targetComponent}: ${c._count}`);
  }

  console.log('--- By Language (top) ---');
  for (const l of byLang) {
    console.log(`  ${l.targetLanguage}: ${l._count}`);
  }

  console.log('');
  console.log('--- Sample Rules (first 5) ---');
  for (const s of samples) {
    console.log(`  [${s.id}] ${s.name.substring(0, 60)}`);
    console.log(`    Domain=${s.domainId} | Priority=${s.priority} | Lang=${s.targetLanguage} | Comp=${s.targetComponent}`);
    console.log(`    Context: ${s.context.substring(0, 100)}...`);
    console.log('');
  }

  console.log('--- Rich Samples (skip 600) ---');
  for (const s of richSamples) {
    console.log(`  [${s.id}] ${s.name.substring(0, 60)}`);
    console.log(`    Domain=${s.domainId} | Priority=${s.priority} | Lang=${s.targetLanguage} | Comp=${s.targetComponent}`);
    console.log(`    Context: ${s.context.substring(0, 120)}...`);
    console.log(`    AST: ${(s.ruleAstdPattern || '(auto-generated)').substring(0, 100)}...`);
    console.log('');
  }

  await prisma.$disconnect();
}

main();
