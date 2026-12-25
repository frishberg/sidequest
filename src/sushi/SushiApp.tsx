import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Fish,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Settings2,
  Trophy,
  X,
} from 'lucide-react';
import type { SushiSession, SushiUnit } from './types';
import { makeSushiPlayer } from './types';
import { DevinBadge } from '../components/DevinBadge';

interface SushiAppProps {
  session: SushiSession;
  onUpdateSession: (next: SushiSession) => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

export const SushiApp: React.FC<SushiAppProps> = ({
  session,
  onUpdateSession,
  onBackHome,
  onToast,
}) => {
  const [activePlayerId, setActivePlayerId] = useState<string>(session.players[0]?.id || '');
  const [fullscreen, setFullscreen] = useState(false);
  const [bumpKey, setBumpKey] = useState(0);
  const [setupOpen, setSetupOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const [draftRestaurant, setDraftRestaurant] = useState(session.restaurant);
  const [draftHood, setDraftHood] = useState(session.neighborhood);
  const [draftPrice, setDraftPrice] = useState(session.pricePerPerson);
  const [draftUnit, setDraftUnit] = useState<SushiUnit>(session.unit);
  const [draftCrew, setDraftCrew] = useState(session.players.map((p) => p.name).join(', '));

  const activePlayer =
    session.players.find((p) => p.id === activePlayerId) || session.players[0];

  const sorted = useMemo(
    () => [...session.players].sort((a, b) => b.count - a.count),
    [session.players]
  );

  const totalTable = useMemo(
    () => session.players.reduce((sum, p) => sum + p.count, 0),
    [session.players]
  );

  const adjustCount = (playerId: string, delta: number) => {
    const nextPlayers = session.players.map((p) =>
      p.id === playerId ? { ...p, count: Math.max(0, p.count + delta) } : p
    );
    onUpdateSession({ ...session, players: nextPlayers });
    setBumpKey((k) => k + 1);
  };

  const handleToggleUnit = (unit: SushiUnit) => {
    if (unit === session.unit) return;
    onUpdateSession({ ...session, unit });
    onToast(`Counting by ${unit}`);
  };

  const handleResetCounts = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      onToast('Tap Reset again to zero all counts');
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    setConfirmReset(false);
    onUpdateSession({
      ...session,
      players: session.players.map((p) => ({ ...p, count: 0 })),
    });
    onToast('Reset all table counts to 0');
  };

  const handleSaveSetup = (e: React.FormEvent) => {
    e.preventDefault();
    const names = draftCrew
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
    if (!names.length) return;
    const prevByName = new Map(
      session.players.map((p) => [p.name.toLowerCase(), p.count])
    );
    const players = names.map((name, idx) =>
      makeSushiPlayer(name, idx, prevByName.get(name.toLowerCase()) ?? 0)
    );
    onUpdateSession({
      ...session,
      restaurant: draftRestaurant.trim() || 'AYCE Sushi',
      neighborhood: draftHood.trim() || 'NYC',
      pricePerPerson: Math.max(1, Number(draftPrice) || 35),
      unit: draftUnit,
      players,
    });
    setActivePlayerId(players[0].id);
    setSetupOpen(false);
    onToast(`Updated table at ${draftRestaurant.trim() || 'AYCE Sushi'}`);
  };

  const unitSingular = session.unit === 'pieces' ? 'piece' : 'plate';
  const unitLabel = activePlayer?.count === 1 ? unitSingular : session.unit;

  // --- Fullscreen Ultra-Simple +/- Counter View ---
  if (fullscreen && activePlayer) {
    const costPerUnit =
      activePlayer.count > 0
        ? `$${(session.pricePerPerson / activePlayer.count).toFixed(2)}/${
            session.unit === 'pieces' ? 'pc' : 'pl'
          }`
        : `$${session.pricePerPerson} AYCE`;

    return (
      <div className="sushi-fullscreen fade-in" role="region" aria-label="Fullscreen sushi counter">
        <div className="sushi-fs-top">
          <div className="sushi-fs-players">
            {session.players.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`sushi-fs-pill ${p.id === activePlayer.id ? 'active' : ''}`}
                onClick={() => setActivePlayerId(p.id)}
              >
                <span>{p.name}</span>
                <strong className="mono">{p.count}</strong>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="sushi-fs-exit"
            onClick={() => setFullscreen(false)}
            aria-label="Exit fullscreen counter"
          >
            <Minimize2 size={16} />
            <span>Exit</span>
          </button>
        </div>

        <div className="sushi-fs-center">
          <span className="sushi-fs-who">{activePlayer.name}</span>
          <div key={`${activePlayer.id}-${bumpKey}`} className="sushi-fs-number mono">
            {activePlayer.count}
          </div>
          <span className="sushi-fs-unit mono">
            {unitLabel} · {costPerUnit}
          </span>
        </div>

        <div className="sushi-fs-controls">
          <button
            type="button"
            className="sushi-fs-btn minus"
            onClick={() => adjustCount(activePlayer.id, -1)}
            disabled={activePlayer.count <= 0}
            aria-label="Subtract one"
          >
            <Minus size={36} strokeWidth={2.8} />
          </button>
          <button
            type="button"
            className="sushi-fs-btn plus"
            onClick={() => adjustCount(activePlayer.id, 1)}
            aria-label="Add one"
          >
            <Plus size={40} strokeWidth={2.8} />
          </button>
        </div>
      </div>
    );
  }

  // --- Standard Roll Call Table View ---
  return (
    <div className="sushi-shell fade-in">
      <header className="sushi-topbar">
        <div className="wrap nav">
          <div className="nav-left">
            <button type="button" className="back-pill" onClick={onBackHome}>
              <ArrowLeft size={15} strokeWidth={2.6} />
              <span>Sidequest</span>
            </button>
            <div className="sushi-brand">
              <span className="sushi-mark">
                <Fish size={15} strokeWidth={2.5} />
              </span>
              <span>Roll Call</span>
            </div>
          </div>

          <div className="nav-actions">
            <DevinBadge variant="warm" />
            <button
              type="button"
              className="btn small ghost"
              onClick={() => setSetupOpen(true)}
            >
              <Settings2 size={14} />
              <span>Table</span>
            </button>
            <button
              type="button"
              className="btn small sushi-btn"
              onClick={() => setFullscreen(true)}
            >
              <Maximize2 size={14} />
              <span>Fullscreen</span>
            </button>
          </div>
        </div>
      </header>

      <section className="sushi-hero">
        <div className="wrap sushi-hero-inner">
          <div>
            <span className="sushi-kicker mono">
              AYCE SUSHI · {session.neighborhood.toUpperCase()} · ${session.pricePerPerson}/PP
            </span>
            <h1>{session.restaurant}</h1>
          </div>

          <div className="sushi-hero-actions">
            <div className="sushi-unit-toggle" role="group" aria-label="Count unit">
              <button
                type="button"
                className={session.unit === 'pieces' ? 'active' : ''}
                onClick={() => handleToggleUnit('pieces')}
              >
                Pieces
              </button>
              <button
                type="button"
                className={session.unit === 'plates' ? 'active' : ''}
                onClick={() => handleToggleUnit('plates')}
              >
                Plates
              </button>
            </div>
            <button
              type="button"
              className="btn sushi-btn"
              onClick={() => setFullscreen(true)}
            >
              <Maximize2 size={15} />
              <span>Fullscreen Counter</span>
            </button>
          </div>
        </div>
      </section>

      <main className="wrap sushi-main">
        {/* Spotlight Counter Card */}
        {activePlayer && (
          <section className="sushi-spotlight">
            <div className="sushi-spotlight-head">
              <div>
                <span className="sushi-mini-label mono">NOW COUNTING</span>
                <h2>{activePlayer.name}</h2>
              </div>
              <button
                type="button"
                className="btn small ghost"
                onClick={() => setFullscreen(true)}
              >
                <Maximize2 size={13} />
                <span>Go Fullscreen</span>
              </button>
            </div>

            <div className="sushi-counter-row">
              <button
                type="button"
                className="sushi-tap-btn minus"
                onClick={() => adjustCount(activePlayer.id, -1)}
                disabled={activePlayer.count <= 0}
                aria-label="Minus 1"
              >
                <Minus size={24} strokeWidth={2.6} />
              </button>

              <div className="sushi-big-readout">
                <strong key={`${activePlayer.id}-${bumpKey}`} className="mono">
                  {activePlayer.count}
                </strong>
                <span className="mono">
                  {unitLabel}
                  {activePlayer.count > 0
                    ? ` · $${(session.pricePerPerson / activePlayer.count).toFixed(2)}/${
                        session.unit === 'pieces' ? 'pc' : 'pl'
                      }`
                    : ''}
                </span>
              </div>

              <button
                type="button"
                className="sushi-tap-btn plus"
                onClick={() => adjustCount(activePlayer.id, 1)}
                aria-label="Plus 1"
              >
                <Plus size={26} strokeWidth={2.6} />
              </button>
            </div>

            {session.unit === 'pieces' && (
              <div className="sushi-quick-adds">
                <button
                  type="button"
                  className="sushi-chip mono"
                  onClick={() => adjustCount(activePlayer.id, 2)}
                >
                  +2 Nigiri
                </button>
                <button
                  type="button"
                  className="sushi-chip mono"
                  onClick={() => adjustCount(activePlayer.id, 6)}
                >
                  +6 Roll
                </button>
                <button
                  type="button"
                  className="sushi-chip mono"
                  onClick={() => adjustCount(activePlayer.id, 8)}
                >
                  +8 Special
                </button>
              </div>
            )}
          </section>
        )}

        {/* Table Leaderboard */}
        <section className="sushi-board">
          <div className="sushi-board-head">
            <h3>
              <Trophy size={16} /> Table Tally
            </h3>
            <div className="sushi-board-meta">
              <span className="mono">
                {totalTable} total {session.unit}
              </span>
              <button
                type="button"
                className="sushi-reset-btn"
                onClick={handleResetCounts}
                title="Reset all counts to 0"
              >
                <RotateCcw size={12} /> Reset
              </button>
            </div>
          </div>

          <div className="sushi-player-list">
            {sorted.map((pl, idx) => {
              const isSelected = pl.id === activePlayer?.id;
              const perUnit =
                pl.count > 0
                  ? `$${(session.pricePerPerson / pl.count).toFixed(2)}/${
                      session.unit === 'pieces' ? 'pc' : 'pl'
                    }`
                  : '—';
              return (
                <div
                  key={pl.id}
                  className={`sushi-player-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => setActivePlayerId(pl.id)}
                >
                  <div className="sushi-player-left">
                    <span className="sushi-rank mono">#{idx + 1}</span>
                    <span className="avatar-dot" style={{ background: pl.color }}>
                      {pl.initials}
                    </span>
                    <div>
                      <strong>{pl.name}</strong>
                      <small className="mono">{perUnit}</small>
                    </div>
                  </div>

                  <div
                    className="sushi-row-controls"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className="sushi-mini-btn"
                      onClick={() => adjustCount(pl.id, -1)}
                      disabled={pl.count <= 0}
                      aria-label={`Minus 1 for ${pl.name}`}
                    >
                      <Minus size={14} />
                    </button>
                    <strong className="sushi-row-count mono">{pl.count}</strong>
                    <button
                      type="button"
                      className="sushi-mini-btn plus"
                      onClick={() => adjustCount(pl.id, 1)}
                      aria-label={`Plus 1 for ${pl.name}`}
                    >
                      <Plus size={14} />
                    </button>
                    <button
                      type="button"
                      className="sushi-mini-btn fs"
                      title={`Fullscreen counter for ${pl.name}`}
                      onClick={() => {
                        setActivePlayerId(pl.id);
                        setFullscreen(true);
                      }}
                    >
                      <Maximize2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {setupOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sushi-setup-title">
          <div className="modal-sheet sushi-modal fade-up">
            <div className="sheet-header">
              <div>
                <span className="sheet-kicker">ROLL CALL SETUP</span>
                <h3 id="sushi-setup-title">Table Details</h3>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setSetupOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveSetup} className="planner-form">
              <div className="form-field">
                <label htmlFor="sushi-spot">Restaurant</label>
                <input
                  id="sushi-spot"
                  type="text"
                  className="text-input"
                  value={draftRestaurant}
                  onChange={(e) => setDraftRestaurant(e.target.value)}
                  required
                />
              </div>

              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="sushi-hood">Neighborhood</label>
                  <input
                    id="sushi-hood"
                    type="text"
                    className="text-input"
                    value={draftHood}
                    onChange={(e) => setDraftHood(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="sushi-price">AYCE Price ($)</label>
                  <input
                    id="sushi-price"
                    type="number"
                    min="1"
                    className="text-input mono"
                    value={draftPrice}
                    onChange={(e) => setDraftPrice(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Count By</label>
                <div className="sushi-unit-toggle full">
                  <button
                    type="button"
                    className={draftUnit === 'pieces' ? 'active' : ''}
                    onClick={() => setDraftUnit('pieces')}
                  >
                    Pieces
                  </button>
                  <button
                    type="button"
                    className={draftUnit === 'plates' ? 'active' : ''}
                    onClick={() => setDraftUnit('plates')}
                  >
                    Plates
                  </button>
                </div>
              </div>

              <div className="form-field">
                <label htmlFor="sushi-crew">Table Crew (comma-separated)</label>
                <input
                  id="sushi-crew"
                  type="text"
                  className="text-input"
                  value={draftCrew}
                  onChange={(e) => setDraftCrew(e.target.value)}
                  required
                />
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setSetupOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn sushi-btn">
                  Save Table
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
