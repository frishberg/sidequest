import React, { useState } from 'react';
import { Sparkles, Send, X } from 'lucide-react';

interface RouteTweakerBarProps {
  placeholder: string;
  suggestions: string[];
  accent?: 'warm' | 'golf' | 'gems';
  onSubmitPrompt: (prompt: string) => string;
}

export const RouteTweakerBar: React.FC<RouteTweakerBarProps> = ({
  placeholder,
  suggestions,
  accent = 'warm',
  onSubmitPrompt,
}) => {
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

  return (
    <div className={`box tweaker-bar tweaker-${accent}`}>
      <div className="tweaker-head">
        <span className="tweaker-title">
          <Sparkles size={14} />
          <span>Tweak this route with AI</span>
        </span>
        <span className="tweaker-hint">
          Say what to swap, tighten distance, or shift the vibe
        </span>
      </div>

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
          <Send size={13} />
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
