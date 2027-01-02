import React, { useRef, useState } from 'react';
import { Pencil, RefreshCw, X } from 'lucide-react';
import { useClosingTransition } from '../hooks/useClosingTransition';

interface RouteTweakerBarProps {
  placeholder: string;
  accent?: 'warm' | 'golf' | 'gems';
  defaultOpen?: boolean;
  sheet?: boolean;
  onSubmitPrompt: (prompt: string) => string | Promise<string>;
}

export const RouteTweakerBar: React.FC<RouteTweakerBarProps> = ({
  placeholder,
  accent = 'warm',
  defaultOpen = false,
  sheet = false,
  onSubmitPrompt,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [lastReply, setLastReply] = useState<{ prompt: string; reply: string } | null>(null);
  const { closing, requestClose } = useClosingTransition(
    () => setOpen(false),
    120,
    open && sheet && !defaultOpen
  );

  const runPrompt = async (text: string) => {
    const clean = text.trim();
    if (!clean || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError('');
    try {
      const reply = await onSubmitPrompt(clean);
      setInput('');
      setLastReply({ prompt: clean, reply });
      if (sheet) requestClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update route. Try again.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runPrompt(input);
  };

  const editButton = (label: string, className: string) => (
    <button
      type="button"
      className={className}
      onClick={() => {
        setError('');
        setOpen(true);
      }}
      aria-label={label}
    >
      <Pencil size={16} strokeWidth={2.3} />
      <span>{label}</span>
    </button>
  );

  if (!defaultOpen && !open) {
    return (
      <div className="tweaker-collapsed-row">
        {editButton('Edit route', `btn big full-width route-edit-open route-edit-${accent}`)}
      </div>
    );
  }

  if (sheet && !defaultOpen) {
    return (
      <div
        className={`sheet-backdrop ${closing ? 'is-closing' : ''}`}
        onClick={() => {
          if (!busy) requestClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="route-tweaker-title"
      >
        <div
          className={`account-sheet route-tweaker-sheet tweaker-${accent}`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="sheet-handle" />
          <div className="route-tweaker-sheet-head">
            <h2 id="route-tweaker-title">Edit route</h2>
            <button
              type="button"
              className="icon-close-btn"
              onClick={requestClose}
              aria-label="Close"
              disabled={busy}
            >
              <X size={18} strokeWidth={2.4} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="route-tweaker-sheet-form">
            <textarea
              rows={3}
              className="text-input route-tweaker-sheet-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  e.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder={placeholder}
              disabled={busy}
              aria-label="Route update request"
            />
            {error && <p className="route-tweaker-sheet-error" role="alert">{error}</p>}
            <button
              type="submit"
              className={`btn big full-width route-edit-submit route-edit-${accent}`}
              disabled={busy || !input.trim()}
            >
              {busy ? <RefreshCw size={17} className="spin" /> : <Pencil size={17} />}
              <span>{busy ? 'Updating…' : 'Update route'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className={`box tweaker-bar tweaker-${accent} tab-panel-enter`}>
      <div className="tweaker-panel-head">
        <span className="tweaker-panel-label">
          <Pencil size={13} /> Edit with a message
        </span>
        {!defaultOpen && (
          <button
            type="button"
            className="tweaker-inline-close"
            onClick={() => setOpen(false)}
            aria-label="Close route editor"
          >
            <X size={15} />
          </button>
        )}
      </div>
      <form onSubmit={handleSubmit} className="tweaker-form">
        <input
          type="text"
          className="text-input tweaker-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={busy ? 'Updating route…' : placeholder}
          disabled={busy}
          aria-label="Edit route with a message"
        />
        <button type="submit" className={`btn small tweaker-send route-edit-${accent}`} disabled={busy || !input.trim()}>
          {busy ? <RefreshCw size={13} className="spin" /> : <Pencil size={13} />}
          <span>{busy ? 'Updating…' : 'Update'}</span>
        </button>
      </form>
      {lastReply && (
        <div className="tweaker-reply">
          <p>{lastReply.reply}</p>
          <button
            type="button"
            className="tweaker-dismiss"
            onClick={() => setLastReply(null)}
            aria-label="Dismiss route update"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
};
