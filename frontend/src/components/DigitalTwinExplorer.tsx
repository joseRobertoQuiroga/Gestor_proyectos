import type { Project, FileStructure, HealthBaseline } from '../types';

interface DigitalTwinExplorerProps {
  activeProject: Project;
  techStack: string[];
  fileStructure: FileStructure;
  baseline: HealthBaseline | null;
}

export default function DigitalTwinExplorer({
  activeProject,
  techStack,
  fileStructure,
  baseline
}: DigitalTwinExplorerProps) {
  const dt = activeProject.digitalTwin;

  // Safe parse modules and executiveAnalysis (backwards compatible)
  let executiveAnalysis: any = null;
  if (dt?.modules) {
    try {
      const parsed = JSON.parse(dt.modules);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        executiveAnalysis = parsed.executiveAnalysis;
      }
    } catch (e) {
      console.error('Failed to parse modules metadata', e);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      
      {/* Top Grid: Dials and Basic Specs */}
      <div className="grid grid-cols-2" style={{ margin: 0 }}>
        
        {/* Left Col: Project Summary and Stack */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card">
            <div className="card-title">
              <span>Project Profile: {activeProject.name}</span>
              <span className={`badge badge-${activeProject.state.toLowerCase()}`}>{activeProject.state}</span>
            </div>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>PURPOSE</label>
              <p style={{ fontSize: '0.95rem', lineHeight: '1.4' }}>{dt?.purpose || 'No purpose extracted yet.'}</p>
            </div>
            <div style={{ marginBottom: '1.5rem' }}>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem' }}>LOCAL PATH</label>
              <code style={{ fontSize: '0.85rem', color: 'var(--color-primary)' }}>{activeProject.path}</code>
            </div>
            <div>
              <label style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.4rem' }}>DETECTED STACK</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {techStack.map((tech: string, i: number) => (
                  <span key={i} style={{ backgroundColor: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: '4px', padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}>
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Modules and Directories structure */}
          <div className="card" style={{ flexGrow: 1 }}>
            <div className="card-title">Project Structure Analysis</div>
            <div style={{ marginBottom: '1.25rem' }}>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Scanned Directories</h4>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', maxHeight: '120px', overflowY: 'auto' }}>
                {fileStructure.directories.map((dir, i) => (
                  <span key={i} style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', backgroundColor: 'rgba(0, 242, 254, 0.03)', border: '1px solid rgba(0, 242, 254, 0.1)', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>
                    📁 {dir}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <h4 style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Documentation Files</h4>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                {fileStructure.documentationFiles.map((doc, i) => (
                  <li key={i}>📄 {doc}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Right Col: Health Dials */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', margin: 0 }}>
          <div className="card-title">Maturity Health Baseline</div>
          
          {baseline ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', flexGrow: 1, justifyContent: 'center' }}>
              <div style={{ display: 'flex', justifyContent: 'space-around', alignItems: 'center' }}>
                <div className="health-ring-container">
                  <svg className="health-ring-svg" width="120" height="120">
                    <circle className="health-ring-bg" cx="60" cy="60" r="50"></circle>
                    <circle 
                      className="health-ring-bar" 
                      cx="60" 
                      cy="60" 
                      r="50" 
                      stroke={baseline.overallScore > 70 ? 'var(--color-success)' : baseline.overallScore > 40 ? 'var(--color-warning)' : 'var(--color-danger)'}
                      strokeDasharray="314.16"
                      strokeDashoffset={314.16 - (314.16 * baseline.overallScore) / 100}
                    ></circle>
                    <text className="health-ring-text" x="60" y="60" transform="rotate(90 60 60)">
                      {baseline.overallScore}%
                    </text>
                  </svg>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.5rem', fontWeight: 'bold' }}>Overall Score</span>
                </div>

                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '0.5rem', maxWidth: '50%' }}>
                  <p>✨ Calculated baseline score represents project compliance across 6 engineering dimensions.</p>
                  <p>🔒 State transitions to <strong>Governance Mode</strong> are recommended when overall health exceeds 60%.</p>
                </div>
              </div>

              {/* Horizontal progress dimensions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {[
                  { name: 'Architecture', val: baseline.architectureScore, color: 'var(--color-primary)' },
                  { name: 'Documentation', val: baseline.documentationScore, color: '#a855f7' },
                  { name: 'Testing', val: baseline.testingScore, color: '#3b82f6' },
                  { name: 'Security', val: baseline.securityScore, color: '#f43f5e' },
                  { name: 'CI/CD', val: baseline.cicdScore, color: '#ec4899' },
                  { name: 'Observability', val: baseline.observabilityScore, color: '#10b981' }
                ].map((dim, idx) => (
                  <div key={idx} className="progress-bar-container" style={{ margin: 0 }}>
                    <div className="progress-bar-header">
                      <span>{dim.name}</span>
                      <span style={{ fontWeight: 'bold' }}>{dim.val}%</span>
                    </div>
                    <div className="progress-bar-track">
                      <div className="progress-bar-fill" style={{ width: `${dim.val}%`, backgroundColor: dim.color }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p>No health baseline captures found. Please re-adopt or scan project folder.</p>
          )}
        </div>
      </div>

      {/* Bottom Row: Executive Context and Process Flows Analysis */}
      {executiveAnalysis && (
        <div className="card" style={{ width: '100%' }}>
          <div className="card-title">
            <span>Executive Context & Core Business Analysis</span>
            <span className="badge badge-governed">AI Discovery Twin</span>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '1rem' }}>
            
            {/* Business Idea and Documentation */}
            <div className="grid grid-cols-2" style={{ gap: '1.5rem', margin: 0, padding: 0 }}>
              <div style={{ padding: '1rem', backgroundColor: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.40rem' }}>
                  Core Project Idea & Scope
                </strong>
                <p style={{ fontSize: '0.9rem', lineHeight: '1.5', color: 'var(--text-primary)' }}>
                  {executiveAnalysis.projectIdea}
                </p>
              </div>
              <div style={{ padding: '1rem', backgroundColor: 'rgba(255,255,255,0.01)', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
                <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.40rem' }}>
                  Planning & Active Documentation Status
                </strong>
                <p style={{ fontSize: '0.9rem', lineHeight: '1.5', color: 'var(--text-primary)' }}>
                  {executiveAnalysis.documentationStatus}
                </p>
              </div>
            </div>

            {/* Architectural Coherence */}
            <div style={{ padding: '1rem', backgroundColor: 'rgba(0, 242, 254, 0.01)', border: '1px solid rgba(0, 242, 254, 0.12)', borderRadius: '8px' }}>
              <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.40rem' }}>
                SOLID & Clean Architecture Coherence Rating
              </strong>
              <p style={{ fontSize: '0.9rem', lineHeight: '1.5', color: 'var(--text-primary)' }}>
                {executiveAnalysis.architecturalCoherence}
              </p>
            </div>

            {/* Atomic Process Flows Map */}
            <div>
              <strong style={{ display: 'block', fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>
                Identified Atomic Process & Module Flows
              </strong>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {executiveAnalysis.processFlows.map((flow: any, idx: number) => (
                  <div key={idx} style={{ padding: '1rem', backgroundColor: 'rgba(255, 255, 255, 0.01)', border: '1px solid var(--border-color)', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ maxWidth: '70%' }}>
                      <span style={{ fontWeight: 'bold', display: 'block', fontSize: '0.95rem', color: 'var(--text-primary)', marginBottom: '0.2rem' }}>
                        ⚙️ {flow.name}
                      </span>
                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        {flow.description}
                      </p>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Bound Modules</span>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {flow.modulesUsed.map((mod: string, midx: number) => (
                          <code key={midx} style={{ fontSize: '0.75rem', backgroundColor: 'rgba(255,255,255,0.03)', padding: '0.15rem 0.35rem', borderRadius: '4px', border: '1px solid rgba(255,255,255,0.06)' }}>
                            {mod}
                          </code>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
