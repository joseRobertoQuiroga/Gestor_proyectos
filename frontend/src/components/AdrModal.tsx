import React, { useState } from 'react';

interface AdrFormData {
  title: string;
  context: string;
  decision: string;
  consequences: string;
}

interface AdrModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: AdrFormData) => Promise<void>;
}

const EMPTY_FORM: AdrFormData = { title: '', context: '', decision: '', consequences: '' };

export default function AdrModal({ isOpen, onClose, onSubmit }: AdrModalProps) {
  const [form, setForm] = useState<AdrFormData>(EMPTY_FORM);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const set = (field: keyof AdrFormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.decision.trim()) return;
    setIsSubmitting(true);
    try {
      await onSubmit(form);
      setForm(EMPTY_FORM);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setForm(EMPTY_FORM);
    onClose();
  };

  return (
    <div className="modal-overlay">
      <div className="modal" style={{ width: '600px' }}>
        <div className="modal-header">
          <h3>Record Architectural Decision (ADR)</h3>
          <button
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.25rem', cursor: 'pointer' }}
            onClick={handleClose}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Decision Title *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Use SQLite instead of PostgreSQL for MVP"
              required
              value={form.title}
              onChange={set('title')}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label>Context <span style={{ color: 'var(--text-muted)' }}>(optional)</span></label>
            <textarea
              className="form-control"
              style={{ height: '75px', resize: 'vertical' }}
              placeholder="What forces are at play? What problem triggered this decision?"
              value={form.context}
              onChange={set('context')}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label>Decision *</label>
            <textarea
              className="form-control"
              style={{ height: '75px', resize: 'vertical' }}
              required
              placeholder="State the chosen approach clearly and unambiguously."
              value={form.decision}
              onChange={set('decision')}
              disabled={isSubmitting}
            />
          </div>

          <div className="form-group">
            <label>Consequences <span style={{ color: 'var(--text-muted)' }}>(optional)</span></label>
            <textarea
              className="form-control"
              style={{ height: '75px', resize: 'vertical' }}
              placeholder="What trade-offs, benefits, or risks does this decision introduce?"
              value={form.consequences}
              onChange={set('consequences')}
              disabled={isSubmitting}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1.5rem' }}>
            <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Recording...' : 'Record ADR'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
