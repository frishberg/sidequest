import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';

interface RouteTweakerBarProps {
  placeholder: string;
  suggestions: string[];
  accent?: 'warm' | 'golf' | 'gems';
  defaultOpen?: boolean;
  onSubmitPrompt: (prompt: string) => string;
}

export const RouteTweakerBar: React.FC<RouteTweakerBarProps> = ({
  placeholder,
  suggestions,
  accent = 'warm',
  defaultOpen = false,
  onSubmitPrompt,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [input, setInput] = useState('');
  const [lastReply, setLastReply] = useState<{ prompt: string; reply: string } | null>(null);

  const runPrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = onSubmitPrompt(clean);
    setLastReply({ prompt: clean, reply });
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runPrompt(input);
  };

  if (!open) {
    return (
      <div className="tweaker-collapsed-row">
        <button
          type="button"
          className={`tweaker-pill-btn tweaker-pill-${accent}`}
          onClick={() => setOpen(true)}
          aria-label="Open AI route assistant"
        >
          <Sparkles size={15} />
          <span>AI Route Edit</span>
        </button>
      </div>
    );
  }

  return (
    <div className={`box tweaker-bar tweaker-${accent} tab-panel-enter`}>
      {!defaultOpen && (
        <div className="tweaker-panel-head">
          <span className="tweaker-panel-label mono">
            <Sparkles size={12} /> AI ROUTE ASSISTANT
          </span>
          <button
            type="button"
            className="tweaker-dismiss"
            onClick={() => setOpen(false)}
            aria-label="Collapse AI route assistant"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <form onSubmit={handleSubmit} className="tweaker-form">
        <input
          type="text"
          className="text-input tweaker-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          aria-label="Tweak route with AI"
        />
        <button type="submit" className="btn small tweaker-send">
          <Sparkles size={13} />
          <span>Tweak</span>
        </button>
      </form>

      <div className="tweaker-chips">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            className="tweaker-chip"
            onClick={() => runPrompt(s)}
          >
            {s}
          </button>
        ))}
      </div>

      {lastReply && (
        <div className="tweaker-reply">
          <div className="tweaker-reply-text">
            <span className="mono tweaker-you">&ldquo;{lastReply.prompt}&rdquo;</span>
            <p>{lastReply.reply}</p>
          </div>
          <button
            type="button"
            className="tweaker-dismiss"
            onClick={() => setLastReply(null)}
            aria-label="Dismiss AI note"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
};
