import { useState, useEffect } from 'react';
import type { Project, Recommendation, Decision, FileStructure } from '../types';
import { api } from '../api';

interface ActivityLog {
  id: string;
  action: string;
  details: string;
  timestamp: string;
}

interface WorkspaceDashboardProps {
  workspace: { name: string } | null;
  projects: Project[];
  activeProject: Project | null;
  recs: Recommendation[];
  decisions: Decision[];
  fileStructure: FileStructure;
  onExploreProject: (project: Project) => void;
  onAdoptClick: () => void;
}

export default function WorkspaceDashboard({
  workspace,
  projects,
  activeProject,
  recs,
  decisions,
  fileStructure,
  onExploreProject,
  onAdoptClick,
}: WorkspaceDashboardProps) {
  const [activities, setActivities] = useState<ActivityLog[]>([]);

  const fetchActivities = async () => {
    try {
      const data = await api.activityLog.list() as ActivityLog[];
      setActivities(data);
    } catch (e) {
      console.error('[WorkspaceDashboard] Failed to load activity logs', e);
    }
  };

  useEffect(() => {
    fetchActivities();
    const interval = setInterval(fetchActivities, 10_000); // refresh every 10 s
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="grid" style={{ gridTemplateRows: 'auto' }}>

      {/* ── Projects Table ─────────────────────────────────────────────────── */}
      <div className="card">
        <div className="card-title">
          <span>Adopted Projects ({projects.length}) — {workspace?.name || 'Workspace'}</span>
          <span className="badge badge-governed">Active Workspace</span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', marginBottom: '1.5rem' }}>
          All projects adopted into the current workspace are monitored in Discovery or Governance mode.
        </p>

        {projects.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', backgroundColor: 'rgba(255,255,255,0.01)', borderRadius: '8px', border: '1px dashed var(--border-color)' }}>
            <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>No projects adopted yet.</p>
            <button className="btn btn-primary" onClick={onAdoptClick}>Adopt Your First Project</button>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.9rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '0.75rem 0' }}>Project Name</th>
                <th>Path</th>
                <th>State</th>
                <th>Health</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {projects.map(p => {
                const score = p.healthBaselines?.[0]?.overallScore ?? 0;
                return (
                  <tr key={p.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.03)' }}>
                    <td style={{ padding: '1rem 0', fontWeight: 600 }}>{p.name}</td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {p.path}
                    </td>
                    <td>
                      <span className={`badge badge-${p.state.toLowerCase()}`}>{p.state}</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <div style={{ width: '60px', height: '6px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '3px' }}>
                          <div style={{
                            height: '100%',
                            width: `${score}%`,
                            backgroundColor: score > 70 ? 'var(--color-success)' : score > 40 ? 'var(--color-warning)' : 'var(--color-danger)',
                            borderRadius: '3px'
                          }} />
                        </div>
                        <span style={{ fontWeight: 'bold', fontSize: '0.85rem' }}>{score}%</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-secondary"
                        style={{ padding: '0.3rem 0.75rem', fontSize: '0.75rem' }}
                        onClick={() => onExploreProject(p)}
                      >
                        Explore →
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Quick Stats ────────────────────────────────────────────────────── */}
      {activeProject && (
        <div className="grid grid-cols-3">
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ fontSize: '2.5rem' }}>🌀</div>
            <div>
              <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Scanned Files</h4>
              <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{fileStructure.totalFiles}</p>
            </div>
          </div>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ fontSize: '2.5rem' }}>📜</div>
            <div>
              <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Audit Standards</h4>
              <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{recs.length} Loaded</p>
            </div>
          </div>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <div style={{ fontSize: '2.5rem' }}>📝</div>
            <div>
              <h4 style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>Recorded ADRs</h4>
              <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>{decisions.length} ADRs</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Activity Log (Real-time tracking) ─────────────────────────────── */}
      <div className="card">
        <div className="card-title">
          <span>Governance Activity Log</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            ● Live — refreshes every 10s
          </span>
        </div>

        {activities.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>
            No governance events recorded yet. Adopt a project to begin tracking.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '320px', overflowY: 'auto' }}>
            {activities.map(log => (
              <div key={log.id} style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                padding: '0.75rem',
                borderRadius: '6px',
                backgroundColor: 'rgba(255,255,255,0.01)',
                border: '1px solid var(--border-color)',
                fontSize: '0.8rem',
              }}>
                <div>
                  <span style={{ fontWeight: 600, color: 'var(--color-primary)', marginRight: '0.5rem' }}>
                    [{log.action}]
                  </span>
                  <span style={{ color: 'var(--text-secondary)' }}>{log.details}</span>
                </div>
                <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap', marginLeft: '1rem', fontSize: '0.75rem' }}>
                  {new Date(log.timestamp).toLocaleTimeString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
