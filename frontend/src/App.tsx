import { useState, useEffect, useCallback } from 'react';

// ─── Types & API ─────────────────────────────────────────────────────────────
import type { Project, Recommendation, Decision, FileStructure, HealthBaseline, TabId } from './types';
import { api } from './api';

// ─── Isolated Components (SOLID: Single Responsibility per component) ─────────
import Sidebar from './components/Sidebar';
import AdoptModal from './components/AdoptModal';
import WorkspaceDashboard from './components/WorkspaceDashboard';
import DigitalTwinExplorer from './components/DigitalTwinExplorer';
import StandardsAudit from './components/StandardsAudit';
import DecisionLog from './components/DecisionLog';
import AdrModal from './components/AdrModal';
import AiSessionBuilder from './components/AiSessionBuilder';
import RoadmapTracker from './components/RoadmapTracker';
import SecurityAuditPanel from './components/SecurityAuditPanel';

// ─── App Root ─────────────────────────────────────────────────────────────────
export default function App() {
  // ── Core state ──────────────────────────────────────────────────────────────
  const [workspace, setWorkspace] = useState<{ name: string } | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');

  // ── Modal visibility ────────────────────────────────────────────────────────
  const [isAdoptModalOpen, setIsAdoptModalOpen] = useState(false);
  const [isAdrModalOpen, setIsAdrModalOpen] = useState(false);

  // ── Project-level sub-data ──────────────────────────────────────────────────
  const [recs, setRecs] = useState<Recommendation[]>([]);
  const [decisions, setDecisions] = useState<Decision[]>([]);

  // ─────────────────────────────────────────────────────────────────────────────
  // Data loading helpers (all via api.ts abstraction — DIP principle)
  // ─────────────────────────────────────────────────────────────────────────────
  const loadWorkspace = useCallback(async () => {
    try {
      const data = await api.workspace.get() as { name: string };
      setWorkspace(data);
    } catch (e) {
      console.error('[App] fetchWorkspace error', e);
    }
  }, []);

  const loadProjects = useCallback(async () => {
    try {
      const data = await api.projects.list() as Project[];
      setProjects(data);
      if (data.length > 0 && !activeProject) {
        setActiveProject(data[0]);
      }
    } catch (e) {
      console.error('[App] fetchProjects error', e);
    }
  }, [activeProject]);

  const loadProjectDetails = useCallback(async (id: string) => {
    try {
      const proj = await api.projects.get(id) as Project;
      setActiveProject(proj);
      setProjects(prev => prev.map(p => p.id === id ? proj : p));

      const [recsData, decisionsData] = await Promise.all([
        api.recommendations.list(id) as Promise<Recommendation[]>,
        api.decisions.list(id) as Promise<Decision[]>,
      ]);
      setRecs(recsData);
      setDecisions(decisionsData);
    } catch (e) {
      console.error('[App] loadProjectDetails error', e);
    }
  }, []);

  // ─────────────────────────────────────────────────────────────────────────────
  // Effects
  // ─────────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    loadWorkspace();
    loadProjects();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (activeProject) {
      loadProjectDetails(activeProject.id);
    }
  }, [activeProject?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─────────────────────────────────────────────────────────────────────────────
  // Event Handlers — passed down as props to keep children free of side effects
  // ─────────────────────────────────────────────────────────────────────────────
  const handleAdoptProject = async (path: string): Promise<{ id: string }> => {
    const data = await api.projects.adopt(path) as { id: string };
    await loadProjects();
    await loadProjectDetails(data.id);
    setActiveTab('digitalTwin');
    return data;
  };

  const handleApproveRecommendation = async (recId: string) => {
    await api.recommendations.approve(recId);
    if (activeProject) await loadProjectDetails(activeProject.id);
  };

  const handleEnterGovernance = async () => {
    if (!activeProject) return;
    await api.projects.govern(activeProject.id);
    await loadProjectDetails(activeProject.id);
  };

  const handleAddAdr = async (data: {
    title: string; context: string; decision: string; consequences: string;
  }) => {
    if (!activeProject) return;
    await api.decisions.create(activeProject.id, data);
    setIsAdrModalOpen(false);
    await loadProjectDetails(activeProject.id);
  };

  const handleSelectProject = (projectId: string) => {
    const p = projects.find(proj => proj.id === projectId);
    if (p) setActiveProject(p);
  };

  const handleExploreProject = (p: Project) => {
    setActiveProject(p);
    setActiveTab('digitalTwin');
  };

  // ─────────────────────────────────────────────────────────────────────────────
  // Derived display data
  // ─────────────────────────────────────────────────────────────────────────────
  const dt = activeProject?.digitalTwin;
  const baseline: HealthBaseline | null = activeProject?.healthBaselines?.[0] ?? null;
  const techStack: string[] = dt ? JSON.parse(dt.techStack) : [];
  const fileStructure: FileStructure = dt
    ? JSON.parse(dt.fileStructure)
    : { totalFiles: 0, directories: [], documentationFiles: [] };

  // ─────────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────────
  return (
    <div className="app-container">

      {/* ── Navigation Sidebar (isolated) ───────────────────────────────────── */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        version="v0.3.0 (SQLite)"
      />

      {/* ── Main Content Area ───────────────────────────────────────────────── */}
      <main className="main-content">

        {/* Global Header */}
        <header className="header">
          <div className="header-title">
            <h1>AI Project Governance</h1>
            <p>Active project governance layer for AI-assisted engineering</p>
          </div>

          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
            {projects.length > 0 && (
              <select
                className="form-control"
                style={{ width: '220px' }}
                value={activeProject?.id || ''}
                onChange={e => handleSelectProject(e.target.value)}
                id="project-selector"
                aria-label="Select active project"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            )}
            <button
              id="adopt-project-btn"
              className="btn btn-primary"
              onClick={() => setIsAdoptModalOpen(true)}
            >
              + Adopt Project
            </button>
          </div>
        </header>

        {/* ── Tab: Dashboard ────────────────────────────────────────────────── */}
        {activeTab === 'dashboard' && (
          <WorkspaceDashboard
            workspace={workspace}
            projects={projects}
            activeProject={activeProject}
            recs={recs}
            decisions={decisions}
            fileStructure={fileStructure}
            onExploreProject={handleExploreProject}
            onAdoptClick={() => setIsAdoptModalOpen(true)}
          />
        )}

        {/* ── Tab: Digital Twin Explorer ─────────────────────────────────────── */}
        {activeTab === 'digitalTwin' && activeProject && (
          <DigitalTwinExplorer
            activeProject={activeProject}
            techStack={techStack}
            fileStructure={fileStructure}
            baseline={baseline}
          />
        )}
        {activeTab === 'digitalTwin' && !activeProject && (
          <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
            <p style={{ color: 'var(--text-muted)' }}>No project selected. Adopt a project first.</p>
          </div>
        )}

        {/* ── Tab: Standards Audit ──────────────────────────────────────────── */}
        {activeTab === 'standards' && activeProject && (
          <StandardsAudit
            activeProject={activeProject}
            recs={recs}
            onApproveRecommendation={handleApproveRecommendation}
            onEnterGovernance={handleEnterGovernance}
          />
        )}
        {activeTab === 'standards' && !activeProject && (
          <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
            <p style={{ color: 'var(--text-muted)' }}>No project selected.</p>
          </div>
        )}

        {/* ── Tab: Decision Log (ADRs) ──────────────────────────────────────── */}
        {activeTab === 'changeLog' && activeProject && (
          <>
            <DecisionLog
              decisions={decisions}
              onAddClick={() => setIsAdrModalOpen(true)}
            />
            <AdrModal
              isOpen={isAdrModalOpen}
              onClose={() => setIsAdrModalOpen(false)}
              onSubmit={handleAddAdr}
            />
          </>
        )}
        {activeTab === 'changeLog' && !activeProject && (
          <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
            <p style={{ color: 'var(--text-muted)' }}>No project selected.</p>
          </div>
        )}

        {/* ── Tab: AI Session Builder ───────────────────────────────────────── */}
        {activeTab === 'aiSession' && activeProject && (
          <AiSessionBuilder
            projectId={activeProject.id}
            fileStructure={fileStructure}
          />
        )}
        {activeTab === 'aiSession' && !activeProject && (
          <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
            <p style={{ color: 'var(--text-muted)' }}>No project selected.</p>
          </div>
        )}

        {/* ── Tab: Roadmap Tracker ─────────────────────────────────────────── */}
        {activeTab === 'roadmap' && (
          <RoadmapTracker />
        )}

        {/* ── Tab: Security Audit & RAG Rules ─────────────────────────────── */}
        {activeTab === 'security' && activeProject && (
          <SecurityAuditPanel projectId={activeProject.id} />
        )}
        {activeTab === 'security' && !activeProject && (
          <div className="card" style={{ textAlign: 'center', padding: '4rem' }}>
            <p style={{ color: 'var(--text-muted)' }}>No project selected. Adopt a project to run security audits.</p>
          </div>
        )}

      </main>

      {/* ── Adopt Modal (always rendered, shown when open) ─────────────────── */}
      <AdoptModal
        isOpen={isAdoptModalOpen}
        onClose={() => setIsAdoptModalOpen(false)}
        onAdopt={handleAdoptProject}
      />

    </div>
  );
}
