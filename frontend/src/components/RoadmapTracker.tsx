interface RoadmapPhase {
  title: string;
  objective: string;
  status: 'completed' | 'active' | 'pending';
  subObjectives: { text: string; done: boolean }[];
}

const PHASES: RoadmapPhase[] = [
  {
    title: 'Phase 0 — Specification & Foundation',
    objective: 'Product vision, documentation standards, and development guidelines.',
    status: 'completed',
    subObjectives: [
      { text: 'DOC-0001 Project Constitution (11 principles)', done: true },
      { text: 'DOC-0002 Documentation Standard (5 abstraction levels)', done: true },
      { text: 'DOC-0003 Development Workflow (RFC/ADR lifecycle)', done: true },
      { text: 'Sprint-00-Foundation-Master-Specification.docx', done: true },
    ],
  },
  {
    title: 'Phase 1 — Architectural Design',
    objective: 'Domain model, solution architecture, and API contracts.',
    status: 'completed',
    subObjectives: [
      { text: 'Sprint 02 — Bounded Contexts, Aggregates, Ubiquitous Language', done: true },
      { text: 'Sprint 03 — Hexagonal Monolith + Ports & Adapters', done: true },
      { text: 'Sprint 04 — Command/Query DTOs, REST/CLI surface, Webhook contracts', done: true },
    ],
  },
  {
    title: 'Phase 2 — Platform Initialization & Setup',
    objective: 'Monorepo structure, TypeScript config, SQLite DB persistence.',
    status: 'completed',
    subObjectives: [
      { text: 'package.json + tsconfig.json configured', done: true },
      { text: 'Prisma schema + prisma db push (SQLite dev.db)', done: true },
      { text: 'GitHub Actions CI/CD pipeline (.github/workflows/ci.yml)', done: true },
      { text: 'Pino structured logger (platform/observability/logger.ts)', done: true },
      { text: 'Vitest configured + scanner unit test', done: true },
    ],
  },
  {
    title: 'Phase 3 — Observational Discovery Engine',
    objective: 'Scan local folder, extract tech stack, generate Digital Twin and Health Baseline.',
    status: 'completed',
    subObjectives: [
      { text: 'LocalFolderAdapter recursive scanner (depth-3, skips node_modules)', done: true },
      { text: 'Tech stack detection from extensions + package.json deps', done: true },
      { text: 'Purpose extraction from README.md', done: true },
      { text: 'Auto-calculate 6-dimension Health Baseline score', done: true },
      { text: 'Persist DigitalTwin + HealthBaseline → SQLite', done: true },
    ],
  },
  {
    title: 'Phase 4 — Standards, Governance & Decision Tracking',
    objective: 'Compliance auditing, governance activation, and ADR logging.',
    status: 'completed',
    subObjectives: [
      { text: 'Seed standards: DOC-0002, TS-0001, QA-0001, OBS-0001', done: true },
      { text: 'Audit engine (runAudit) + Recommendation persistence', done: true },
      { text: 'Standard approval → project state Profiled → Reviewed → Governed → Evolving', done: true },
      { text: 'ActivityLog model + recordActivity() helper', done: true },
      { text: 'GET /api/activity-log endpoint (real-time tracking)', done: true },
    ],
  },
  {
    title: 'Phase 5 — Interactive Web Dashboard',
    objective: 'Vite + React SOLID-compliant frontend with premium dark UI.',
    status: 'active',
    subObjectives: [
      { text: 'CSS design system (dark theme, glassmorphism, animations)', done: true },
      { text: 'types.ts + api.ts (SRP + DIP)', done: true },
      { text: 'Sidebar, AdoptModal, WorkspaceDashboard (with ActivityLog panel)', done: true },
      { text: 'DigitalTwinExplorer, StandardsAudit', done: true },
      { text: 'DecisionLog, AdrModal, AiSessionBuilder, RoadmapTracker', done: true },
      { text: 'Refactor App.tsx — compose all isolated components', done: true },
      { text: 'Production build + Fastify static serving', done: true },
    ],
  },
  {
    title: 'Phase 6 — Verification, Polish & Session Close',
    objective: 'Validate complete adoption flow and all governance transitions.',
    status: 'pending',
    subObjectives: [
      { text: 'Re-adopt project — verify health score > 70%', done: false },
      { text: 'Approve standards → Governed state in UI', done: false },
      { text: 'Create ADR via UI → Evolving state', done: false },
      { text: 'Generate AI Context Package and verify output', done: false },
      { text: 'Vitest unit tests pass', done: false },
      { text: 'Update CONTEXT-0002 + DOC-0009 final version', done: false },
    ],
  },
];

export default function RoadmapTracker() {
  return (
    <div className="grid">
      <div className="card">
        <div className="card-title">
          <span>Development Roadmap (DOC-0009 v0.3.0)</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {PHASES.filter(p => p.status === 'completed').length}/{PHASES.length} phases complete
          </span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Live implementation progress of the AI Project Governance Platform, mapped directly to the
          active roadmap document (<code>documentation/DOC-0009-ROADMAP.md</code>).
        </p>

        {/* Overall progress bar */}
        <div style={{ marginBottom: '2rem' }}>
          {(() => {
            const allSubs = PHASES.flatMap(p => p.subObjectives);
            const doneCount = allSubs.filter(s => s.done).length;
            const pct = Math.round((doneCount / allSubs.length) * 100);
            return (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
                  <span>Overall Completion</span>
                  <span style={{ fontWeight: 'bold', color: 'var(--color-primary)' }}>{pct}% ({doneCount}/{allSubs.length} objectives)</span>
                </div>
                <div className="progress-bar-track" style={{ height: '8px' }}>
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${pct}%`,
                      background: 'linear-gradient(to right, var(--color-primary), var(--color-secondary))',
                      height: '100%',
                      borderRadius: '4px'
                    }}
                  />
                </div>
              </>
            );
          })()}
        </div>

        <div className="roadmap-timeline">
          {PHASES.map((phase, idx) => (
            <div key={idx} className={`roadmap-step ${phase.status}`}>
              <div className="roadmap-dot" />
              <div className="roadmap-content">
                <div className="roadmap-header">
                  <h4>{phase.title}</h4>
                  <span className={`badge ${
                    phase.status === 'completed' ? 'badge-governed' :
                    phase.status === 'active'    ? 'badge-evolving' :
                                                   'badge-profiled'
                  }`}>
                    {phase.status === 'completed' ? '✅ Completed' :
                     phase.status === 'active'    ? '🔄 In Progress' :
                                                    '⏳ Planned'}
                  </span>
                </div>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>
                  {phase.objective}
                </p>
                <ul className="roadmap-sub-objectives">
                  {phase.subObjectives.map((sub, sidx) => (
                    <li key={sidx} className={sub.done ? '' : 'pending'}>
                      {sub.text}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
