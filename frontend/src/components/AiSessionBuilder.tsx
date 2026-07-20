import { useState } from 'react';
import type { FileStructure } from '../types';
import { api } from '../api';

interface AiSessionBuilderProps {
  projectId: string;
  fileStructure: FileStructure;
}

export default function AiSessionBuilder({ projectId, fileStructure }: AiSessionBuilderProps) {
  const [taskId, setTaskId] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [prompt, setPrompt] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  const toggleFile = (file: string) => {
    setSelectedFiles(prev =>
      prev.includes(file) ? prev.filter(f => f !== file) : [...prev, file]
    );
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const result = await api.aiSession.generate(projectId, taskId, selectedFiles);
      setPrompt(result.prompt);
    } catch (err) {
      console.error('Failed to generate context', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!prompt) return;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for browsers without clipboard API
      const el = document.createElement('textarea');
      el.value = prompt;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="grid grid-cols-2">
      {/* Setup Panel */}
      <div className="card">
        <div className="card-title">Compile AI Context Package</div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem' }}>
          Bundle active governance standards, ADRs, health metrics, and selected files into a
          structured markdown prompt — ready to paste into Cursor, Claude, Codex, or any AI assistant.
        </p>

        <div className="form-group">
          <label>Task Reference / Description</label>
          <input
            type="text"
            className="form-control"
            placeholder="e.g. Implement the user profile settings form"
            value={taskId}
            onChange={e => setTaskId(e.target.value)}
          />
        </div>

        <div className="form-group">
          <label>
            Context Files{' '}
            <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>
              ({selectedFiles.length} selected)
            </span>
          </label>
          <div style={{
            border: '1px solid var(--border-color)',
            borderRadius: '8px',
            padding: '0.75rem',
            maxHeight: '220px',
            overflowY: 'auto',
            backgroundColor: 'rgba(255,255,255,0.01)'
          }}>
            {fileStructure.documentationFiles.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                No documentation files scanned in this project.
              </p>
            ) : (
              fileStructure.documentationFiles.map((doc, idx) => (
                <label
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    marginBottom: '0.45rem',
                    fontSize: '0.85rem',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedFiles.includes(doc)}
                    onChange={() => toggleFile(doc)}
                    style={{ accentColor: 'var(--color-primary)' }}
                  />
                  <span>📄 {doc}</span>
                </label>
              ))
            )}
          </div>
        </div>

        <button
          className="btn btn-primary"
          style={{ width: '100%', marginTop: '0.5rem' }}
          onClick={handleGenerate}
          disabled={isGenerating}
        >
          {isGenerating ? '⏳ Compiling Context...' : '⚡ Generate Context Package'}
        </button>
      </div>

      {/* Output Panel */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
        <div className="card-title">
          <span>Context Package Prompt</span>
          {prompt && (
            <button
              className="btn btn-secondary"
              style={{ fontSize: '0.75rem', padding: '0.3rem 0.75rem' }}
              onClick={handleCopy}
            >
              {copied ? '✅ Copied!' : '📋 Copy to Clipboard'}
            </button>
          )}
        </div>

        {prompt ? (
          <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>
              Paste this prompt directly into your AI assistant. It encapsulates the active governance
              context so the agent operates under your approved engineering standards.
            </p>
            <div style={{ position: 'relative', flexGrow: 1 }}>
              <textarea
                readOnly
                value={prompt}
                className="prompt-textarea"
                style={{ height: '100%', minHeight: '280px' }}
              />
            </div>
          </div>
        ) : (
          <div style={{
            flexGrow: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted)',
            padding: '3rem',
            textAlign: 'center',
            gap: '0.75rem'
          }}>
            <span style={{ fontSize: '3rem' }}>🤖</span>
            <p>Configure your task and files on the left, then generate the context package.</p>
          </div>
        )}
      </div>
    </div>
  );
}
