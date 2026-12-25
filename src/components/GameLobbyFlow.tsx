import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Fish,
  Flag,
  KeyRound,
  Play,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import type { ActivityMode } from '../golf/types';
import { ACTIVITY_MODES } from '../golf/types';
import type { WagerModeId } from '../palshi/types';
import { WAGER_MODES } from '../palshi/types';
import type { SushiUnit } from '../sushi/types';
import { DevinBadge } from './DevinBadge';

export type LobbyGameId = 'food' | 'palshi' | 'golf' | 'sushi';

export interface GameLaunchConfig {
  game: LobbyGameId;
  roomCode: string;
  players: string[];
  // Food Crawl
  cuisine?: string;
  city?: string;
  stopCount?: number;
  // Palshi
  nightTitle?: string;
  wagerMode?: WagerModeId;
  // Pub Golf
  golfArea?: string;
  holeCount?: number;
  activityMode?: ActivityMode;
  // Roll Call
  restaurant?: string;
  sushiPrice?: number;
  sushiUnit?: SushiUnit;
}

interface GameLobbyFlowProps {
  game: LobbyGameId;
  initialMode?: 'host' | 'join';
  onBackHome: () => void;
  onResumeActive: () => void;
  onStartGame: (config: GameLaunchConfig) => void;
  onToast: (msg: string) => void;
}

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

function generateRoomCode(): string {
  let out = '';
  for (let i = 0; i < 4; i += 1) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

const AVATAR_COLORS = ['#f26a4b', '#00c874', '#3a7ca5', '#e09f3e', '#d94f4f', '#74a846'];

const GAME_META: Record<
  LobbyGameId,
  {
    name: string;
    eyebrow: string;
    accentClass: string;
    icon: React.ReactNode;
    ctaLabel: string;
  }
> = {
  food: {
    name: 'Food Crawl',
    eyebrow: 'SETUP · FOOD DAY',
    accentClass: 'lobby-theme-food',
    icon: <Utensils size={22} strokeWidth={2.4} />,
    ctaLabel: 'Start Food Crawl',
  },
  palshi: {
    name: 'Palshi',
    eyebrow: 'SETUP · PREDICTION NIGHT',
    accentClass: 'lobby-theme-palshi',
    icon: <TrendingUp size={22} strokeWidth={2.5} />,
    ctaLabel: 'Open Trading Floor',
  },
  golf: {
    name: 'Pub Golf',
    eyebrow: 'SETUP · BAR SCORECARD',
    accentClass: 'lobby-theme-golf',
    icon: <Flag size={22} strokeWidth={2.4} />,
    ctaLabel: 'Tee Off',
  },
  sushi: {
    name: 'Roll Call',
    eyebrow: 'SETUP · AYCE SUSHI',
    accentClass: 'lobby-theme-sushi',
    icon: <Fish size={22} strokeWidth={2.4} />,
    ctaLabel: 'Start Counting',
  },
};

export const GameLobbyFlow: React.FC<GameLobbyFlowProps> = ({
  game,
  initialMode = 'host',
  onBackHome,
  onResumeActive,
  onStartGame,
  onToast,
}) => {
  const meta = GAME_META[game];
  const [step, setStep] = useState<'setup' | 'lobby'>('setup');
  const [entryMode, setEntryMode] = useState<'host' | 'join'>(initialMode);
  const [roomCode, setRoomCode] = useState<string>(() => generateRoomCode());
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState('');
  const [joinedAs, setJoinedAs] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Shared Lobby Roster
  const [players, setPlayers] = useState<string[]>(['Aron', 'Ken', 'Brandon', 'Maya', 'Josh']);
  const [newPlayer, setNewPlayer] = useState('');

  // Food Crawl Setup
  const [cuisine, setCuisine] = useState('Pizza');
  const [city, setCity] = useState('NYC');
  const [stopCount, setStopCount] = useState(5);

  // Palshi Setup
  const [nightTitle, setNightTitle] = useState('Friday in West Village');
  const [wagerMode, setWagerMode] = useState<WagerModeId>('drinks');

  // Pub Golf Setup
  const [golfArea, setGolfArea] = useState('West Village to LES');
  const [holeCount, setHoleCount] = useState(9);
  const [activityMode, setActivityMode] = useState<ActivityMode>('constant_random');

  // Roll Call Setup
  const [restaurant, setRestaurant] = useState('Kikoo Sushi');
  const [sushiPrice, setSushiPrice] = useState(38);
  const [sushiUnit, setSushiUnit] = useState<SushiUnit>('pieces');

  const summaryPills = useMemo(() => {
    if (game === 'food') return [cuisine, city, `${stopCount} stops`];
    if (game === 'palshi') return [WAGER_MODES[wagerMode].label, nightTitle];
    if (game === 'golf') return [golfArea, `${holeCount} holes`, ACTIVITY_MODES[activityMode].shortLabel];
    return [restaurant, `$${sushiPrice} AYCE`, sushiUnit === 'pieces' ? 'Pieces' : 'Plates'];
  }, [game, cuisine, city, stopCount, wagerMode, nightTitle, golfArea, holeCount, activityMode, restaurant, sushiPrice, sushiUnit]);

  const handleCopyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(roomCode).catch(() => {});
    }
    setCopied(true);
    onToast(`Room code ${roomCode} copied!`);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPlayer.trim();
    if (!clean) return;
    if (players.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setNewPlayer('');
      return;
    }
    setPlayers((prev) => [...prev, clean]);
    setNewPlayer('');
  };

  const handleRemovePlayer = (name: string) => {
    if (players.length <= 2) return;
    setPlayers((prev) => prev.filter((p) => p !== name));
  };

  const handleJoinByCode = (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    const name = joinName.trim();
    if (code.length !== 4) {
      onToast('Enter a 4-letter room code to join.');
      return;
    }
    if (!name) {
      onToast('Enter your name first.');
      return;
    }
    setRoomCode(code);
    setJoinedAs(name);
    setPlayers((prev) =>
      prev.some((p) => p.toLowerCase() === name.toLowerCase()) ? prev : [...prev, name]
    );
    setStep('lobby');
    onToast(`Joined room ${code} as ${name}!`);
  };

  const handleLaunch = () => {
    onStartGame({
      game,
      roomCode,
      players,
      cuisine,
      city,
      stopCount,
      nightTitle,
      wagerMode,
      golfArea,
      holeCount,
      activityMode,
      restaurant,
      sushiPrice,
      sushiUnit,
    });
  };

  return (
    <div className={`lobby-shell ${meta.accentClass} fade-in`}>
      <header className="lobby-topbar">
        <div className="wrap nav">
          <div className="nav-left">
            <button
              type="button"
              className="back-pill"
              onClick={step === 'lobby' ? () => setStep('setup') : onBackHome}
            >
              <ArrowLeft size={15} strokeWidth={2.6} />
              <span>{step === 'lobby' ? 'Settings' : 'Sidequest'}</span>
            </button>
            <div className="lobby-brand">
              <span className="lobby-mark">{meta.icon}</span>
              <span>{meta.name}</span>
            </div>
          </div>

          <div className="nav-actions">
            <button
              type="button"
              className="btn small ghost"
              onClick={onResumeActive}
            >
              <span>Resume Active</span>
              <ArrowRight size={13} />
            </button>
            <DevinBadge variant="warm" />
          </div>
        </div>
      </header>

      <main className="wrap lobby-main">
        {step === 'setup' ? (
          <section key={`step-${entryMode}`} className="lobby-stage tab-panel-enter">
            <div className="lobby-head">
              <span className="lobby-eyebrow mono">{meta.eyebrow}</span>
              <h1>{entryMode === 'host' ? `Set up ${meta.name}` : `Join ${meta.name}`}</h1>
            </div>

            {/* Host vs Join Toggle */}
            <div className="lobby-mode-toggle" role="tablist" aria-label="Host or Join">
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'host'}
                className={entryMode === 'host' ? 'active' : ''}
                onClick={() => setEntryMode('host')}
              >
                <Sparkles size={15} />
                <span>Host Game</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={entryMode === 'join'}
                className={entryMode === 'join' ? 'active' : ''}
                onClick={() => setEntryMode('join')}
              >
                <KeyRound size={15} />
                <span>Join with Code</span>
              </button>
            </div>

            {entryMode === 'join' ? (
              <form onSubmit={handleJoinByCode} className="lobby-stage">
                <div className="lobby-card">
                  <div className="setup-stack">
                    <div className="setup-group">
                      <label htmlFor="join-code-input">4-Letter Room Code</label>
                      <input
                        id="join-code-input"
                        type="text"
                        maxLength={4}
                        className="text-input join-code-input mono"
                        value={joinCode}
                        onChange={(e) =>
                          setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                        }
                        placeholder="WXYZ"
                        autoComplete="off"
                        required
                      />
                    </div>
                    <div className="setup-group">
                      <label htmlFor="join-name-input">Your Name</label>
                      <input
                        id="join-name-input"
                        type="text"
                        className="text-input setup-big-input"
                        value={joinName}
                        onChange={(e) => setJoinName(e.target.value)}
                        placeholder="e.g. Alex"
                        required
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="btn big full-width lobby-primary-cta"
                  disabled={joinCode.trim().length !== 4 || !joinName.trim()}
                >
                  <KeyRound size={18} />
                  <span>Join Lobby</span>
                  <ArrowRight size={18} />
                </button>
              </form>
            ) : (
            <>
            <div className="lobby-card">
              {/* FOOD CRAWL SETTINGS */}
              {game === 'food' && (
                <div className="setup-stack">
                  <div className="setup-group">
                    <label>Cuisine</label>
                    <div className="big-choice-row">
                      {['Pizza', 'Thai', 'Tacos', 'Ramen', 'Bagels'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          className={`big-chip ${cuisine === c ? 'active' : ''}`}
                          onClick={() => setCuisine(c)}
                        >
                          {c}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      className="text-input setup-big-input"
                      value={cuisine}
                      onChange={(e) => setCuisine(e.target.value)}
                      placeholder="Or type any cuisine..."
                    />
                  </div>

                  <div className="setup-row-2">
                    <div className="setup-group">
                      <label>City / Area</label>
                      <input
                        type="text"
                        className="text-input setup-big-input"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="NYC, Chicago, Brooklyn..."
                      />
                    </div>
                    <div className="setup-group">
                      <label>Stops</label>
                      <div className="big-choice-row">
                        {[3, 5, 7].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={`big-chip mono ${stopCount === n ? 'active' : ''}`}
                            onClick={() => setStopCount(n)}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* PALSHI SETTINGS */}
              {game === 'palshi' && (
                <div className="setup-stack">
                  <div className="setup-group">
                    <label>Wager Currency</label>
                    <div className="big-choice-grid-2">
                      {(Object.keys(WAGER_MODES) as WagerModeId[]).map((id) => {
                        const m = WAGER_MODES[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`big-tile-choice ${wagerMode === id ? 'active' : ''}`}
                            onClick={() => setWagerMode(id)}
                          >
                            <strong>{m.label}</strong>
                            <span className="mono">{m.startingBankroll} {m.unitPlural}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="setup-group">
                    <label>Night Name</label>
                    <input
                      type="text"
                      className="text-input setup-big-input"
                      value={nightTitle}
                      onChange={(e) => setNightTitle(e.target.value)}
                      placeholder="Friday in West Village"
                    />
                  </div>
                </div>
              )}

              {/* PUB GOLF SETTINGS (Bar Rules live cleanly here!) */}
              {game === 'golf' && (
                <div className="setup-stack">
                  <div className="setup-row-2">
                    <div className="setup-group">
                      <label>Neighborhood / Area</label>
                      <input
                        type="text"
                        className="text-input setup-big-input"
                        value={golfArea}
                        onChange={(e) => setGolfArea(e.target.value)}
                        placeholder="West Village, Williamsburg..."
                      />
                    </div>
                    <div className="setup-group">
                      <label>Holes</label>
                      <div className="big-choice-row">
                        {[6, 9, 12].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={`big-chip mono ${holeCount === n ? 'active' : ''}`}
                            onClick={() => setHoleCount(n)}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="setup-group">
                    <label>Bar Rules</label>
                    <div className="big-choice-grid-2">
                      {(Object.keys(ACTIVITY_MODES) as ActivityMode[]).map((id) => {
                        const m = ACTIVITY_MODES[id];
                        return (
                          <button
                            key={id}
                            type="button"
                            className={`big-tile-choice ${activityMode === id ? 'active' : ''}`}
                            onClick={() => setActivityMode(id)}
                          >
                            <strong>{m.label}</strong>
                            <span>{m.description}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ROLL CALL SETTINGS */}
              {game === 'sushi' && (
                <div className="setup-stack">
                  <div className="setup-group">
                    <label>Sushi Spot</label>
                    <input
                      type="text"
                      className="text-input setup-big-input"
                      value={restaurant}
                      onChange={(e) => setRestaurant(e.target.value)}
                      placeholder="Kikoo Sushi"
                    />
                  </div>

                  <div className="setup-row-2">
                    <div className="setup-group">
                      <label>AYCE Price</label>
                      <div className="big-choice-row">
                        {[32, 38, 45].map((p) => (
                          <button
                            key={p}
                            type="button"
                            className={`big-chip mono ${sushiPrice === p ? 'active' : ''}`}
                            onClick={() => setSushiPrice(p)}
                          >
                            ${p}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="setup-group">
                      <label>Count By</label>
                      <div className="big-choice-row">
                        <button
                          type="button"
                          className={`big-chip ${sushiUnit === 'pieces' ? 'active' : ''}`}
                          onClick={() => setSushiUnit('pieces')}
                        >
                          Pieces
                        </button>
                        <button
                          type="button"
                          className={`big-chip ${sushiUnit === 'plates' ? 'active' : ''}`}
                          onClick={() => setSushiUnit('plates')}
                        >
                          Plates
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn big full-width lobby-primary-cta"
              onClick={() => setStep('lobby')}
            >
              <Sparkles size={18} />
              <span>Create Room Lobby</span>
              <ArrowRight size={18} />
            </button>
            </>
            )}
          </section>
        ) : (
          /* STEP 2: JACKBOX-STYLE ROOM CODE LOBBY */
          <section key="step-lobby" className="lobby-stage tab-panel-enter">
            <div className="room-code-hero">
              <span className="lobby-eyebrow mono">JOIN AT SIDEQUEST · ROOM CODE</span>
              <button
                type="button"
                className="room-code-tiles"
                onClick={handleCopyCode}
                title="Tap to copy room code"
              >
                {roomCode.split('').map((ch, idx) => (
                  <span
                    key={`${ch}-${idx}`}
                    className="code-tile mono"
                    style={{ animationDelay: `${idx * 65}ms` }}
                  >
                    {ch}
                  </span>
                ))}
              </button>
              <button type="button" className="copy-code-pill" onClick={handleCopyCode}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Code Copied' : 'Tap to Copy Code'}</span>
              </button>

              <div className="lobby-summary-pills">
                {summaryPills.map((pill) => (
                  <span key={pill} className="lobby-summary-pill mono">
                    {pill}
                  </span>
                ))}
              </div>
            </div>

            <div className="lobby-card">
              <div className="lobby-roster-head">
                <h2>
                  <Users size={18} /> Crew Ready ({players.length})
                </h2>
                <span className="mono waiting-dot">
                  <span className="dot" /> Lobby Open
                </span>
              </div>

              <div className="lobby-player-grid">
                {players.map((name, idx) => {
                  const initials = name
                    .split(/\s+/)
                    .map((w) => w[0]?.toUpperCase() || '')
                    .join('')
                    .slice(0, 2);
                  return (
                    <div
                      key={name}
                      className="lobby-player-chip"
                      style={{ animationDelay: `${idx * 45}ms` }}
                    >
                      <span
                        className="avatar-dot"
                        style={{ background: AVATAR_COLORS[idx % AVATAR_COLORS.length] }}
                      >
                        {initials}
                      </span>
                      <strong>{name}</strong>
                      {joinedAs && joinedAs.toLowerCase() === name.toLowerCase() && (
                        <span className="you-badge mono">YOU</span>
                      )}
                      {players.length > 2 && (
                        <button
                          type="button"
                          className="lobby-remove-player"
                          onClick={() => handleRemovePlayer(name)}
                          aria-label={`Remove ${name}`}
                        >
                          <X size={13} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleAddPlayer} className="lobby-add-form">
                <input
                  type="text"
                  className="text-input setup-big-input"
                  value={newPlayer}
                  onChange={(e) => setNewPlayer(e.target.value)}
                  placeholder="Add friend's name..."
                />
                <button type="submit" className="btn ghost lobby-add-btn">
                  <Plus size={16} />
                  <span>Add</span>
                </button>
              </form>
            </div>

            <button
              type="button"
              className="btn big full-width lobby-primary-cta"
              onClick={handleLaunch}
            >
              <Play size={18} />
              <span>{meta.ctaLabel}</span>
            </button>
          </section>
        )}
      </main>
    </div>
  );
};
