import { useState } from 'react';

interface AdoptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdopt: (path: string) => Promise<{ id: string }>;
}

export default function AdoptModal({ isOpen, onClose, onAdopt }: AdoptModalProps) {
  const [path, setPath] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleClose = () => {
    setPath('');
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!path.trim()) return;

    setIsScanning(true);
    setError(null);
    try {
      await onAdopt(path.trim());
      setPath('');
      handleClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to scan and adopt project.');
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal">
        <div className="modal-header">
          <h3>Adopt Existing Project</h3>
          <button
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.25rem', cursor: 'pointer' }}
            onClick={handleClose}
            disabled={isScanning}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Local Folder Directory Path</label>
            <input
              id="adopt-path-input"
              type="text"
              className="form-control"
              placeholder="e.g. C:\proyectos\my-app"
              required
              value={path}
              onChange={e => setPath(e.target.value)}
              disabled={isScanning}
              autoFocus
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginTop: '0.35rem' }}>
              Tip: Adopt <code>C:\proyectos\Gestor_proyectos</code> to test self-scanning!
            </span>
          </div>

          <div style={{ marginTop: '0.5rem', marginBottom: '1rem', padding: '0.75rem', backgroundColor: 'rgba(0, 242, 254, 0.03)', borderRadius: '8px', border: '1px solid rgba(0, 242, 254, 0.08)', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--color-primary)' }}>Discovery Mode:</strong> The scanner will read your project
            structure and create a digital twin snapshot without modifying any files.
          </div>

          {error && (
            <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: 'rgba(239, 68, 68, 0.08)', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)', fontSize: '0.85rem', color: '#f87171' }}>
              ⚠️ {error}
            </div>
          )}

          {isScanning && (
            <div style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--color-primary)', fontSize: '0.85rem', padding: '0.75rem', backgroundColor: 'rgba(0, 242, 254, 0.03)', borderRadius: '8px' }}>
              <span style={{ display: 'inline-block', animation: 'spin 1s linear infinite' }}>⚙️</span>
              Scanning project files... This may take a moment.
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
            <button type="button" className="btn btn-secondary" onClick={handleClose} disabled={isScanning}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isScanning || !path.trim()}>
              {isScanning ? 'Scanning...' : '⚡ Scan & Adopt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
