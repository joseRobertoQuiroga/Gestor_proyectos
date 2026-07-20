/**
 * SecurityAuditPanel — Phase 9 Frontend Component
 * Single Responsibility: Displays external services audit results + RAG rule registry.
 * Follows SOLID principles — depends on api.ts abstraction, not on fetch() directly.
 */

import { useState, useEffect, useCallback } from 'react';
import { api } from '../api';
import type { AuditFinding, GovernanceRule } from '../types';

interface Props {
  projectId: string;
}

type InnerTab = 'audit' | 'rules';

const severityConfig: Record<string, { icon: string; color: string; bg: string }> = {
  'Crítica':      { icon: '🔴', color: '#ff4757', bg: 'rgba(255,71,87,0.12)' },
  'Alta':         { icon: '🟠', color: '#ff6b35', bg: 'rgba(255,107,53,0.12)' },
  'Media':        { icon: '🟡', color: '#ffa502', bg: 'rgba(255,165,2,0.12)' },
  'Baja':         { icon: '🔵', color: '#5352ed', bg: 'rgba(83,82,237,0.12)' },
  'Indispensable':{ icon: '✅', color: '#2ed573', bg: 'rgba(46,213,115,0.12)' },
  'Casual':       { icon: '✅', color: '#1e90ff', bg: 'rgba(30,144,255,0.12)' },
};

function FindingCard({ finding }: { finding: AuditFinding }) {
  const [expanded, setExpanded] = useState(false);
  const cfg = severityConfig[finding.severity] ?? { icon: '⚪', color: '#aaa', bg: 'rgba(170,170,170,0.1)' };

  return (
    <div
      style={{
        background: finding.passed ? 'rgba(46,213,115,0.07)' : cfg.bg,
        border: `1px solid ${finding.passed ? '#2ed573' : cfg.color}44`,
        borderRadius: 12,
        padding: '14px 18px',
        marginBottom: 10,
        cursor: finding.details || finding.mitigationCode ? 'pointer' : 'default',
        transition: 'transform 0.15s',
      }}
      onClick={() => setExpanded(e => !e)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 18 }}>{finding.passed ? '✅' : cfg.icon}</span>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{
              fontFamily: 'monospace',
              fontSize: 11,
              background: 'rgba(255,255,255,0.1)',
              borderRadius: 4,
              padding: '2px 7px',
              color: '#aaa',
            }}>{finding.ruleId}</span>
            <span style={{
              fontSize: 11,
              background: finding.passed ? '#2ed57322' : `${cfg.color}22`,
              color: finding.passed ? '#2ed573' : cfg.color,
              borderRadius: 4,
              padding: '2px 7px',
              fontWeight: 600,
            }}>{finding.severity}</span>
          </div>
          <p style={{ margin: '6px 0 0', color: finding.passed ? '#ccc' : '#eee', fontSize: 13 }}>
            {finding.message}
          </p>
        </div>
        {(finding.details || finding.mitigationCode) && (
          <span style={{ color: '#888', fontSize: 16, marginLeft: 'auto' }}>
            {expanded ? '▲' : '▼'}
          </span>
        )}
      </div>

      {expanded && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          {finding.details && (
            <p style={{ color: '#bbb', fontSize: 12, marginBottom: 10 }}>
              <strong style={{ color: '#ffa502' }}>ⓘ Detalle:</strong> {finding.details}
            </p>
          )}
          {finding.mitigationCode && (
            <div>
              <p style={{ color: '#2ed573', fontSize: 12, marginBottom: 6 }}>
                <strong>🔧 Mitigación sugerida:</strong>
              </p>
              <pre style={{
                background: 'rgba(0,0,0,0.4)',
                padding: '10px 14px',
                borderRadius: 8,
                fontSize: 11,
                color: '#7efff5',
                overflowX: 'auto',
                margin: 0,
                whiteSpace: 'pre-wrap',
              }}>
                {finding.mitigationCode}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RuleCard({ rule }: { rule: GovernanceRule }) {
  const [expanded, setExpanded] = useState(false);
  const isIndispensable = rule.priority === 'Indispensable';

  return (
    <div
      style={{
        background: 'rgba(255,255,255,0.03)',
        border: `1px solid ${isIndispensable ? '#5352ed44' : '#ffffff15'}`,
        borderRadius: 12,
        padding: '14px 18px',
        marginBottom: 10,
        cursor: 'pointer',
        transition: 'border-color 0.2s',
      }}
      onClick={() => setExpanded(e => !e)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
            <span style={{
              fontFamily: 'monospace',
              fontSize: 11,
              background: 'rgba(255,255,255,0.08)',
              borderRadius: 4,
              padding: '2px 7px',
              color: '#aaa',
            }}>{rule.id}</span>
            <span style={{
              fontSize: 11,
              background: isIndispensable ? '#5352ed22' : '#2ed57322',
              color: isIndispensable ? '#7b8ef7' : '#2ed573',
              borderRadius: 4,
              padding: '2px 7px',
              fontWeight: 600,
            }}>{rule.priority}</span>
            <span style={{
              fontSize: 11,
              background: 'rgba(255,255,255,0.07)',
              borderRadius: 4,
              padding: '2px 7px',
              color: '#888',
            }}>{rule.subdomain}</span>
          </div>
          <strong style={{ color: '#e0e0e0', fontSize: 13 }}>{rule.name}</strong>
          <div style={{ display: 'flex', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 10, color: '#666' }}>
              📁 {rule.targetComponent} &nbsp;|&nbsp; 💻 {rule.targetLanguage}
            </span>
          </div>
        </div>
        <span style={{ color: '#555', fontSize: 14 }}>{expanded ? '▲' : '▼'}</span>
      </div>

      {expanded && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <p style={{ color: '#bbb', fontSize: 12, marginBottom: 10 }}>
            <strong style={{ color: '#7b8ef7' }}>📋 Contexto:</strong> {rule.context}
          </p>
          <div>
            <p style={{ color: '#2ed573', fontSize: 12, marginBottom: 6 }}>
              <strong>🔧 Plantilla de mitigación:</strong>
            </p>
            <pre style={{
              background: 'rgba(0,0,0,0.4)',
              padding: '10px 14px',
              borderRadius: 8,
              fontSize: 11,
              color: '#7efff5',
              overflowX: 'auto',
              margin: 0,
              whiteSpace: 'pre-wrap',
            }}>
              {rule.mitigationTemplate}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SecurityAuditPanel({ projectId }: Props) {
  const [innerTab, setInnerTab] = useState<InnerTab>('audit');
  const [isRunning, setIsRunning] = useState(false);
  const [findings, setFindings] = useState<AuditFinding[] | null>(null);
  const [rules, setRules] = useState<GovernanceRule[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAudit = useCallback(async () => {
    setIsRunning(true);
    setError(null);
    try {
      const result = await api.audit.run(projectId);
      setFindings(result.findings);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setIsRunning(false);
    }
  }, [projectId]);

  const loadRules = useCallback(async () => {
    if (rules !== null) return; // already loaded
    try {
      const data = await api.audit.getRules(projectId);
      setRules(data);
    } catch (e: any) {
      setError(e.message);
    }
  }, [projectId, rules]);

  useEffect(() => {
    if (innerTab === 'rules') loadRules();
  }, [innerTab, loadRules]);

  const passedCount = findings ? findings.filter(f => f.passed).length : 0;
  const failedCount = findings ? findings.length - passedCount : 0;

  return (
    <div style={{ padding: '0 0 40px', maxWidth: 900, margin: '0 auto' }}>

      {/* Header */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(83,82,237,0.2), rgba(30,144,255,0.1))',
        border: '1px solid rgba(83,82,237,0.3)',
        borderRadius: 16,
        padding: '24px 28px',
        marginBottom: 24,
      }}>
        <h2 style={{ margin: 0, color: '#fff', fontSize: 22, fontWeight: 700 }}>
          🛡️ Centro de Seguridad & Gobernanza
        </h2>
        <p style={{ margin: '8px 0 0', color: '#aaa', fontSize: 13 }}>
          Auditoría de servicios externos, base de datos, configuraciones y motor RAG de reglas de ingeniería.
        </p>
      </div>

      {/* Inner Tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {(['audit', 'rules'] as InnerTab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setInnerTab(tab)}
            style={{
              padding: '8px 20px',
              borderRadius: 20,
              border: innerTab === tab ? '1px solid #5352ed' : '1px solid rgba(255,255,255,0.1)',
              background: innerTab === tab ? 'rgba(83,82,237,0.25)' : 'transparent',
              color: innerTab === tab ? '#7b8ef7' : '#888',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: innerTab === tab ? 600 : 400,
              transition: 'all 0.2s',
            }}
          >
            {tab === 'audit' ? '🔍 Auditoría de Seguridad' : '📚 Reglas RAG'}
          </button>
        ))}
      </div>

      {/* Error display */}
      {error && (
        <div style={{
          background: 'rgba(255,71,87,0.12)',
          border: '1px solid #ff475744',
          borderRadius: 10,
          padding: '12px 16px',
          color: '#ff4757',
          fontSize: 13,
          marginBottom: 16,
        }}>
          ⚠️ {error}
        </div>
      )}

      {/* ─── AUDIT TAB ─── */}
      {innerTab === 'audit' && (
        <div>
          {/* Stats summary bar */}
          {findings && (
            <div style={{
              display: 'flex',
              gap: 12,
              marginBottom: 20,
              flexWrap: 'wrap',
            }}>
              <div style={{
                flex: 1, minWidth: 120,
                background: 'rgba(46,213,115,0.1)',
                border: '1px solid #2ed57344',
                borderRadius: 12,
                padding: '14px 18px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#2ed573' }}>{passedCount}</div>
                <div style={{ fontSize: 12, color: '#888' }}>Checks aprobados</div>
              </div>
              <div style={{
                flex: 1, minWidth: 120,
                background: 'rgba(255,71,87,0.1)',
                border: '1px solid #ff475744',
                borderRadius: 12,
                padding: '14px 18px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#ff4757' }}>{failedCount}</div>
                <div style={{ fontSize: 12, color: '#888' }}>Riesgos detectados</div>
              </div>
              <div style={{
                flex: 1, minWidth: 120,
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 12,
                padding: '14px 18px',
                textAlign: 'center',
              }}>
                <div style={{ fontSize: 28, fontWeight: 700, color: '#fff' }}>
                  {findings.length > 0 ? Math.round((passedCount / findings.length) * 100) : 100}%
                </div>
                <div style={{ fontSize: 12, color: '#888' }}>Score de seguridad</div>
              </div>
            </div>
          )}

          {/* Run button */}
          <button
            onClick={runAudit}
            disabled={isRunning}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '12px 24px',
              borderRadius: 12,
              border: 'none',
              background: isRunning
                ? 'rgba(83,82,237,0.2)'
                : 'linear-gradient(135deg, #5352ed, #1e90ff)',
              color: '#fff',
              cursor: isRunning ? 'not-allowed' : 'pointer',
              fontWeight: 600,
              fontSize: 14,
              marginBottom: 24,
              transition: 'opacity 0.2s',
              opacity: isRunning ? 0.7 : 1,
            }}
          >
            {isRunning ? (
              <>
                <span style={{ animation: 'spin 1s linear infinite', display: 'inline-block' }}>⟳</span>
                Ejecutando auditoría...
              </>
            ) : (
              <>{findings ? '🔄 Re-ejecutar Auditoría' : '▶ Ejecutar Auditoría de Seguridad'}</>
            )}
          </button>

          {/* Empty state */}
          {!findings && !isRunning && (
            <div style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px dashed rgba(255,255,255,0.12)',
              borderRadius: 16,
              padding: '48px 24px',
              textAlign: 'center',
              color: '#555',
            }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>🔍</div>
              <p style={{ fontSize: 14 }}>
                Ejecuta la auditoría para analizar la configuración de servicios externos del proyecto.
              </p>
              <p style={{ fontSize: 12, marginTop: 8, color: '#444' }}>
                Verifica: exposición SQLite en git, Redis requirepass, Docker privileged, escrituras atómicas
              </p>
            </div>
          )}

          {/* Findings list */}
          {findings && (
            <div>
              <h3 style={{ color: '#ccc', fontSize: 15, marginBottom: 12, fontWeight: 600 }}>
                Resultados del análisis
              </h3>
              {findings.map(f => <FindingCard key={f.ruleId} finding={f} />)}
            </div>
          )}
        </div>
      )}

      {/* ─── RAG RULES TAB ─── */}
      {innerTab === 'rules' && (
        <div>
          {rules === null ? (
            <div style={{ textAlign: 'center', padding: '48px 0', color: '#555' }}>
              <div style={{ fontSize: 32, marginBottom: 12 }}>⟳</div>
              Cargando reglas...
            </div>
          ) : rules.length === 0 ? (
            <div style={{
              background: 'rgba(255,255,255,0.03)',
              border: '1px dashed rgba(255,255,255,0.12)',
              borderRadius: 16,
              padding: '48px 24px',
              textAlign: 'center',
              color: '#555',
            }}>
              <div style={{ fontSize: 48, marginBottom: 16 }}>📭</div>
              <p style={{ fontSize: 14 }}>No hay reglas cargadas en el motor RAG aún.</p>
              <p style={{ fontSize: 12, marginTop: 8, color: '#444' }}>
                Las reglas se cargan automáticamente al iniciar el servidor.
              </p>
            </div>
          ) : (
            <div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 16,
              }}>
                <h3 style={{ color: '#ccc', fontSize: 15, fontWeight: 600, margin: 0 }}>
                  Motor de Conocimiento RAG — {rules.length} reglas activas
                </h3>
                <span style={{
                  fontSize: 11,
                  color: '#5352ed',
                  background: 'rgba(83,82,237,0.15)',
                  padding: '4px 10px',
                  borderRadius: 10,
                }}>
                  Hybrid Search activo
                </span>
              </div>
              <p style={{ color: '#666', fontSize: 12, marginBottom: 16 }}>
                Estas reglas se inyectan automáticamente en los paquetes de contexto AI según la coincidencia de archivos, lenguaje y contenido de código.
              </p>
              {rules.map(r => <RuleCard key={r.id} rule={r as GovernanceRule} />)}
            </div>
          )}
        </div>
      )}

      {/* Spinner keyframes */}
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}
