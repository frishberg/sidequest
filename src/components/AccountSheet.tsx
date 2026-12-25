import React, { useState } from 'react';
import { Check, Cpu, KeyRound, LogOut, MessageCircle, RefreshCw, ShieldCheck, X } from 'lucide-react';
import {
  getAiProxyUrl,
  getGeminiApiKey,
  hasLiveAiConfigured,
  setAiProxyUrl,
  setGeminiApiKey,
  testGeminiConnection,
} from '../services/geminiPlanner';
import { getRateLimitStatus, type SidequestUser } from '../services/userIdentity';

interface AccountSheetProps {
  user: SidequestUser | null;
  onClose: () => void;
  onReplayOnboarding: () => void;
  onSignOut: () => void;
}

export const AccountSheet: React.FC<AccountSheetProps> = ({
  user,
  onClose,
  onReplayOnboarding,
  onSignOut,
}) => {
  const [apiKey, setApiKey] = useState(() => getGeminiApiKey());
  const [proxyUrl, setProxyUrl] = useState(() => getAiProxyUrl());
  const [savedFlash, setSavedFlash] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const quota = getRateLimitStatus(user?.userId || 'guest');
  const liveConnected = hasLiveAiConfigured();
  const pctUsed = Math.min(100, Math.round((quota.used / quota.limit) * 100));

  const handleSaveAi = () => {
    setGeminiApiKey(apiKey);
    setAiProxyUrl(proxyUrl);
    setTestResult(null);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1600);
  };

  const handleTest = async () => {
    setGeminiApiKey(apiKey);
    setAiProxyUrl(proxyUrl);
    setTesting(true);
    setTestResult(null);
    const res = await testGeminiConnection();
    setTesting(false);
    setTestResult({ ok: res.ok, message: res.message });
  };

  return (
    <div className="sheet-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Account and AI settings">
      <div className="account-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />

        <div className="account-sheet-head">
          <div className="account-sheet-user">
            <span className="account-avatar-lg">
              {(user?.firstName || 'G').slice(0, 1).toUpperCase()}
            </span>
            <div>
              <h3>{user ? user.firstName : 'Guest Mode'}</h3>
              <p className="mono">
                {user ? user.phoneDisplay : 'No phone linked yet'}
              </p>
            </div>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} strokeWidth={2.4} />
          </button>
        </div>

        {/* Daily AI Quota */}
        <div className="account-card">
          <div className="account-card-row">
            <span className="account-card-label">
              <ShieldCheck size={15} /> Daily AI Route Quota
            </span>
            <strong className="mono">
              {quota.remaining} / {quota.limit} left
            </strong>
          </div>
          <div className="quota-track">
            <div className="quota-fill" style={{ width: `${Math.max(6, 100 - pctUsed)}%` }} />
          </div>
          <p className="account-card-sub">
            Tracked by {user ? `ID ${user.userId}` : 'device'}. Swap backups are always free.
          </p>
        </div>

        {/* Plug-in Gemini Helium Config */}
        <div className="account-card">
          <div className="account-card-row">
            <span className="account-card-label">
              <Cpu size={15} /> Gemini Helium
            </span>
            <span className={`ai-status-pill ${liveConnected ? 'live' : ''}`}>
              {liveConnected ? 'Live' : 'Fallback'}
            </span>
          </div>

          <label className="account-field">
            <span>
              <KeyRound size={12} /> Gemini API Key
            </span>
            <input
              type="password"
              placeholder="Paste AIza... key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              autoComplete="off"
              data-testid="gemini-key-input"
            />
          </label>

          <label className="account-field">
            <span>Cloudflare Worker URL (optional prod proxy)</span>
            <input
              type="url"
              placeholder="https://sidequest-ai.workers.dev"
              value={proxyUrl}
              onChange={(e) => setProxyUrl(e.target.value)}
              autoComplete="off"
            />
          </label>

          <div className="account-btn-row">
            <button type="button" className="account-btn primary" onClick={handleSaveAi}>
              {savedFlash ? (
                <>
                  <Check size={14} /> Saved
                </>
              ) : (
                'Save Key'
              )}
            </button>
            <button type="button" className="account-btn" onClick={handleTest} disabled={testing}>
              <RefreshCw size={14} className={testing ? 'spin' : ''} />
              {testing ? 'Testing...' : 'Test'}
            </button>
          </div>

          {testResult && (
            <p className={`account-test-msg ${testResult.ok ? 'ok' : 'err'}`}>
              {testResult.message}
            </p>
          )}
        </div>

        <div className="account-footer-actions">
          <button type="button" className="account-link-btn" onClick={onReplayOnboarding}>
            <MessageCircle size={15} />
            {user ? 'Replay texting signup' : 'Sign in with phone'}
          </button>
          {user && (
            <button type="button" className="account-link-btn danger" onClick={onSignOut}>
              <LogOut size={15} /> Sign out
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
