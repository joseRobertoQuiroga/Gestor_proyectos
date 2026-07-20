import type { Decision } from '../types';

interface DecisionLogProps {
  decisions: Decision[];
  onAddClick: () => void;
}

export default function DecisionLog({ decisions, onAddClick }: DecisionLogProps) {
  return (
    <div className="grid">
      <div className="card">
        <div className="card-title">
          <span>Architecture Decision Records (ADRs)</span>
          <button className="btn btn-primary" onClick={onAddClick}>
            + Record Decision
          </button>
        </div>

        {decisions.length === 0 ? (
          <div style={{
            padding: '3rem',
            textAlign: 'center',
            backgroundColor: 'rgba(255,255,255,0.01)',
            borderRadius: '8px',
            border: '1px dashed var(--border-color)',
            marginTop: '1rem'
          }}>
            <p style={{ color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
              No ADRs recorded for this project yet.
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
              Architecture Decision Records capture the "why" behind every significant technical choice.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', marginTop: '1rem' }}>
            {decisions.map(dec => (
              <div
                key={dec.id}
                style={{
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '1.5rem',
                  backgroundColor: 'rgba(255,255,255,0.01)'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                  <div>
                    <span style={{ color: 'var(--color-primary)', fontFamily: 'monospace', fontWeight: 'bold', fontSize: '1.1rem', marginRight: '0.5rem' }}>
                      {dec.code}
                    </span>
                    <span style={{ fontWeight: 600, fontSize: '1.1rem' }}>{dec.title}</span>
                  </div>
                  <span className={`badge ${dec.status === 'Accepted' ? 'badge-governed' : dec.status === 'Proposed' ? 'badge-profiled' : 'badge-discovered'}`}>
                    {dec.status}
                  </span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', fontSize: '0.875rem', lineHeight: '1.6' }}>
                  {dec.context && (
                    <div>
                      <strong style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>
                        Context
                      </strong>
                      <p style={{ color: 'var(--text-secondary)' }}>{dec.context}</p>
                    </div>
                  )}
                  <div>
                    <strong style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>
                      Decision
                    </strong>
                    <p style={{ color: 'var(--text-primary)', fontWeight: 500 }}>{dec.decision}</p>
                  </div>
                  {dec.consequences && (
                    <div>
                      <strong style={{ color: 'var(--text-secondary)', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>
                        Consequences
                      </strong>
                      <p style={{ color: 'var(--text-secondary)' }}>{dec.consequences}</p>
                    </div>
                  )}
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Recorded: {new Date(dec.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
