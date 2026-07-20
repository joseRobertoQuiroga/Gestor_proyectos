import type { Project, Recommendation } from '../types';

interface StandardsAuditProps {
  activeProject: Project;
  recs: Recommendation[];
  onApproveRecommendation: (recId: string) => Promise<void>;
  onEnterGovernance: () => Promise<void>;
}

export default function StandardsAudit({
  activeProject,
  recs,
  onApproveRecommendation,
  onEnterGovernance
}: StandardsAuditProps) {
  return (
    <div className="grid">
      <div className="card">
        <div className="card-title">
          <span>Standards Compliance Audits</span>
          {activeProject.state === 'Profiled' ? (
            <button className="btn btn-primary" onClick={onEnterGovernance}>
              Enable Governance Mode
            </button>
          ) : (
            <span className="badge badge-governed">Governance Active</span>
          )}
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
          {recs.map(rec => {
            const findingsList: { id: string; passed: boolean; message: string }[] = JSON.parse(rec.auditFindings);
            return (
              <div key={rec.id} style={{ border: '1px solid var(--border-color)', borderRadius: '8px', padding: '1.25rem', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <div>
                    <span style={{ fontWeight: 'bold', fontSize: '1rem', color: 'var(--text-primary)' }}>{rec.standard.name}</span>
                    <span style={{ color: 'var(--color-primary)', fontSize: '0.8rem', marginLeft: '0.5rem', fontFamily: 'monospace' }}>[{rec.standard.code}]</span>
                  </div>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <span className={`badge ${rec.status === 'Approved' ? 'badge-governed' : 'badge-profiled'}`}>
                      {rec.status}
                    </span>
                    {rec.status !== 'Approved' && (
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '0.2rem 0.5rem', fontSize: '0.7rem' }}
                        onClick={() => onApproveRecommendation(rec.id)}
                      >
                        Approve Standard
                      </button>
                    )}
                  </div>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1rem' }}>{rec.standard.description}</p>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {findingsList.map((f, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}>
                      <span>{f.passed ? '✅' : '❌'}</span>
                      <span style={{ color: f.passed ? 'var(--text-primary)' : 'var(--text-secondary)' }}>{f.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
