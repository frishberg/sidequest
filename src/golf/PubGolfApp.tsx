import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Plus,
  Shuffle,
  Trophy,
  MapPin,
  Minus,
  X,
  Edit3,
  Users,
  Sparkles,
} from 'lucide-react';
import type { ActivityMode, PubGolfCourse } from './types';
import { parForDrink } from './par';
import { TransitLeg } from '../components/TransitLeg';
import { CrawlRouteMap } from '../components/RouteMap';
import { RuleStylePicker } from '../components/RuleStylePicker';
import { useClosingTransition } from '../hooks/useClosingTransition';
import {
  CONSTANT_RULES,
  PER_BAR_ACTIVITIES,
  planAiPubGolf,
  tweakGolfCourse,
  formatToPar,
  pickRandom,
  scoreTerm,
} from './seedData';
import { RouteTweakerBar } from '../components/RouteTweakerBar';
import { hasLiveAiConfigured, tweakRouteWithGemini, type AiChatTurn } from '../services/geminiPlanner';
import { chooseRouteTravelMode, formatRouteLeg } from '../hooks/routeLegMath.mjs';
import { useRouteLegs } from '../hooks/useRouteLegs';

interface PubGolfAppProps {
  course: PubGolfCourse;
  onUpdateCourse: (next: PubGolfCourse) => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
  liveMode?: boolean;
  livePlayerId?: string;
  liveIsHost?: boolean;
  liveGuestIds?: string[];
  livePlayerCount?: number;
  readOnly?: boolean;
}

export const PubGolfApp: React.FC<PubGolfAppProps> = ({
  course,
  onUpdateCourse,
  onBackHome,
  onToast,
  liveMode = false,
  livePlayerId,
  liveIsHost = false,
  liveGuestIds = [],
  livePlayerCount = 0,
  readOnly = false,
}) => {
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedHoleId, setSelectedHoleId] = useState<string | null>(null);
  const holeDotRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [draftStrokes, setDraftStrokes] = useState(3);
  const [draftPenalty, setDraftPenalty] = useState(0);
  const [ballBouncing, setBallBouncing] = useState(false);
  const [ballSinking, setBallSinking] = useState(false);
  const [resultPopping, setResultPopping] = useState(false);
  const [armedAction, setArmedAction] = useState<string | null>(null);
  const routePoints = useMemo(
    () =>
      course.holes.map((hole) =>
        typeof hole.lat === 'number' && typeof hole.lng === 'number'
          ? { lat: hole.lat, lng: hole.lng }
          : null
      ),
    [course.holes]
  );
  const routeLegs = useRouteLegs(routePoints, course.travelMode || 'walk_transit');

  const runWithConfirm = (key: string, label: string, fn: () => void) => {
    if (armedAction !== key) {
      setArmedAction(key);
      onToast(`Tap "${label}" again to confirm`);
      window.setTimeout(() => {
        setArmedAction((curr) => (curr === key ? null : curr));
      }, 4000);
      return;
    }
    setArmedAction(null);
    fn();
  };

  const [setupOpen, setSetupOpen] = useState(false);
  const { closing: setupClosing, requestClose: closeSetup } = useClosingTransition(
    () => setSetupOpen(false),
    120,
    setupOpen
  );
  const [newArea, setNewArea] = useState('Williamsburg & Greenpoint');
  const [newHoleCount, setNewHoleCount] = useState(9);
  const [newPlayers, setNewPlayers] = useState('Aron, Josh, Ken, Maya');
  const [newMode, setNewMode] = useState<ActivityMode>('constant_random');
  const [planning, setPlanning] = useState(false);
  const [tweakHistory, setTweakHistory] = useState<AiChatTurn[]>([]);

  const totalCoursePar = useMemo(
    () => course.holes.reduce((sum, h) => sum + h.par, 0),
    [course.holes]
  );

  const leaderboard = useMemo(() => {
    return course.players
      .map((pl) => {
        let holesPlayed = 0;
        let totalStrokes = 0;
        let parPlayed = 0;
        course.holes.forEach((h) => {
          const sc = h.scores[pl.id];
          if (sc) {
            holesPlayed += 1;
            totalStrokes += sc.strokes + sc.penalty;
            parPlayed += h.par;
          }
        });
        const toPar = totalStrokes - parPlayed;
        return { player: pl, holesPlayed, totalStrokes, toPar };
      })
      .sort((a, b) => {
        if (a.holesPlayed === 0 && b.holesPlayed > 0) return 1;
        if (b.holesPlayed === 0 && a.holesPlayed > 0) return -1;
        if (a.toPar !== b.toPar) return a.toPar - b.toPar;
        return a.totalStrokes - b.totalStrokes;
      });
  }, [course]);

  const activePlayerId = liveMode
    ? liveIsHost && selectedPlayerId && liveGuestIds.includes(selectedPlayerId)
      ? selectedPlayerId
      : livePlayerId || ''
    : selectedPlayerId && course.players.some((player) => player.id === selectedPlayerId)
      ? selectedPlayerId
      : course.players[0]?.id || '';
  const activePlayer = course.players.find((player) => player.id === activePlayerId) || null;
  const canScorePlayer = (playerId: string) =>
    !readOnly &&
    (!liveMode ||
      (playerId === livePlayerId && Boolean(livePlayerId)) ||
      (liveIsHost && liveGuestIds.includes(playerId)));
  const firstUnscoredHole = activePlayer
    ? course.holes.find((hole) => !hole.scores[activePlayer.id]) || null
    : null;
  const activeHole = selectedHoleId
    ? course.holes.find((hole) => hole.id === selectedHoleId) || firstUnscoredHole
    : firstUnscoredHole;
  const activeScore = activeHole && activePlayer ? activeHole.scores[activePlayer.id] : undefined;
  const resultLabel = activeHole
    ? (() => {
        const diff = draftStrokes + draftPenalty - activeHole.par;
        if (draftStrokes + draftPenalty === 1) return 'Hole in one!';
        if (diff <= -2) return 'Eagle';
        if (diff === -1) return 'Birdie';
        if (diff === 0) return 'Par';
        if (diff === 1) return 'Bogey';
        if (diff === 2) return 'Double bogey';
        return `+${diff}`;
      })()
    : '';
  const roundComplete = Boolean(activePlayer && !firstUnscoredHole && !selectedHoleId);
  const roundStrokes = activePlayer
    ? course.holes.reduce((sum, hole) => {
        const score = hole.scores[activePlayer.id];
        return sum + (score?.strokes || 0) + (score?.penalty || 0);
      }, 0)
    : 0;
  const roundPar = course.holes.reduce((sum, hole) => sum + hole.par, 0);

  useEffect(() => {
    if (!activeHole) return;
    setDraftStrokes(activeScore?.strokes ?? activeHole.par);
    setDraftPenalty(activeScore?.penalty ?? 0);
  }, [activeHole?.id, activeHole?.par, activeScore?.strokes, activeScore?.penalty, activePlayerId]);

  useEffect(() => {
    if (course.holes.length <= 10 || !activeHole) return;
    holeDotRefs.current[activeHole.id]?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeHole?.id, course.holes.length]);

  useEffect(() => {
    if (draftStrokes < 1) return;
    setResultPopping(true);
    const timer = window.setTimeout(() => setResultPopping(false), 180);
    return () => window.clearTimeout(timer);
  }, [draftStrokes, draftPenalty]);

  const handleSinkIt = () => {
    if (!activeHole || !activePlayer || !canScorePlayer(activePlayer.id)) return;
    const nextHoles = course.holes.map((h) =>
      h.id === activeHole.id
        ? {
            ...h,
            scores: {
              ...h.scores,
              [activePlayer.id]: {
                strokes: draftStrokes,
                penalty: draftPenalty,
              },
            },
          }
        : h
    );
    onUpdateCourse({ ...course, holes: nextHoles });
    setBallSinking(true);
    const nextHole = nextHoles.find((hole) => !hole.scores[activePlayer.id]);
    window.setTimeout(() => {
      setBallSinking(false);
      setSelectedHoleId(nextHole?.id || null);
    }, 120);
  };

  const handleRerollConstant = () => {
    const nextRule = pickRandom(CONSTANT_RULES, course.constantRule);
    onUpdateCourse({ ...course, constantRule: nextRule });
    onToast('Dealt a fresh course-wide house rule!');
  };

  const handleRerollHole = (holeId: string) => {
    const nextHoles = course.holes.map((h) =>
      h.id === holeId
        ? { ...h, randomActivity: pickRandom(PER_BAR_ACTIVITIES, h.randomActivity) }
        : h
    );
    onUpdateCourse({ ...course, holes: nextHoles });
  };

  const handleShuffleAllHoles = () => {
    const shuffled = [...PER_BAR_ACTIVITIES].sort(() => Math.random() - 0.5);
    const nextHoles = course.holes.map((h, i) => ({
      ...h,
      randomActivity: shuffled[i % shuffled.length],
    }));
    onUpdateCourse({ ...course, holes: nextHoles });
    onToast('Shuffled random activities for every bar!');
  };

  const handleUpdatePreset = (holeId: string, val: string) => {
    const nextHoles = course.holes.map((h) =>
      h.id === holeId ? { ...h, presetActivity: val } : h
    );
    onUpdateCourse({ ...course, holes: nextHoles });
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlanning(true);
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 0));
    });
    const names = newPlayers
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean);
    const created = planAiPubGolf({
      area: newArea,
      holeCount: newHoleCount,
      playerNames: names.length ? names : ['Aron', 'Josh'],
      activityMode: newMode,
    });
    onUpdateCourse(created);
    setPlanning(false);
    closeSetup();
    onToast(`AI planned ${created.title} (${created.holes.length} bars)!`);
  };

  return (
    <div className="golf-shell fade-in">
      {/* Clubhouse Topbar */}
      <header className="golf-topbar">
        <div className="wrap game-nav-bar">
          <button
            type="button"
            className="game-back-circle"
            aria-label="Back to Sidequest Home"
            onClick={onBackHome}
          >
            <ArrowLeft size={16} strokeWidth={2.5} />
          </button>

          <div className="game-nav-center">
            <span className="golf-mark">
              <Flag size={14} strokeWidth={2.6} />
            </span>
            <span className="game-nav-title">Pub Golf</span>
          </div>

          {liveMode
            ? <span className="live-room-pill">Live · {livePlayerCount}</span>
            : <span className="lobby-topbar-spacer" aria-hidden="true" />}
        </div>
      </header>

      {/* Hero Band */}
      <section className="golf-hero">
        <div className="wrap">
          <h1>{course.title}</h1>
          <p className="golf-sub">
            {course.holes.length} holes · par {totalCoursePar}
          </p>

          {course.activityMode === 'constant_random' && (
            <div className="golf-rule-card">
              <div className="golf-rule-card-top">
                <span className="golf-rule-label mono">HOUSE RULE</span>
                <button
                  type="button"
                  className={`golf-rule-reroll ${armedAction === 'reroll-house' ? 'btn-confirm-armed' : ''}`}
                  disabled={readOnly}
                  onClick={() => runWithConfirm('reroll-house', 'Confirm Re-roll', handleRerollConstant)}
                  title="Deal a different house rule"
                >
                  <Shuffle size={12} />
                  <span>{armedAction === 'reroll-house' ? 'Confirm?' : 'Re-roll'}</span>
                </button>
              </div>
              <p className="golf-rule-text">{course.constantRule}</p>
            </div>
          )}

          {course.activityMode === 'totally_random' && (
            <div className="golf-rule-card">
              <div className="golf-rule-card-top">
                <span className="golf-rule-label mono">BAR RULES</span>
                <button
                  type="button"
                  className={`golf-rule-reroll ${armedAction === 'shuffle-all' ? 'btn-confirm-armed' : ''}`}
                  onClick={() => runWithConfirm('shuffle-all', 'Confirm Shuffle', handleShuffleAllHoles)}
                >
                  <Shuffle size={12} />
                  <span>{armedAction === 'shuffle-all' ? 'Confirm?' : 'Shuffle'}</span>
                </button>
              </div>
              <p className="golf-rule-text">Random challenge at every bar.</p>
            </div>
          )}
        </div>
      </section>

      <main className="wrap golf-main">
        {!readOnly && (
          <section className="golf-section golf-your-hole-section">
            <div className="sec-head">
              <div>
                <h2>Your hole</h2>
              </div>
              {liveMode && liveIsHost && activePlayerId !== livePlayerId && (
                <button
                  type="button"
                  className="golf-return-player"
                  onClick={() => {
                    setSelectedPlayerId(null);
                    setSelectedHoleId(null);
                  }}
                >
                  Your card
                </button>
              )}
            </div>

            {activePlayer ? (
              <div className="box golf-your-hole-card">
                <div
                  className={`golf-hole-dots ${course.holes.length > 10 ? 'is-scrollable' : ''}`}
                  aria-label="Choose a hole"
                >
                  {course.holes.map((hole) => (
                    <button
                      key={hole.id}
                      ref={(node) => {
                        holeDotRefs.current[hole.id] = node;
                      }}
                      type="button"
                      className={`golf-hole-dot ${hole.scores[activePlayer.id] ? 'is-scored' : ''} ${activeHole?.id === hole.id ? 'is-current' : ''}`}
                      aria-label={`Hole ${hole.number}${hole.scores[activePlayer.id] ? ', scored' : ''}`}
                      aria-pressed={activeHole?.id === hole.id}
                      onClick={() => setSelectedHoleId(hole.id)}
                    >
                      {hole.number}
                    </button>
                  ))}
                </div>

                {activeHole ? (
                  <>
                    <div className="golf-your-hole-heading">
                      <span className="golf-hole-chip mono">
                        <Flag size={12} /> Hole {activeHole.number} · Par {activeHole.par}
                      </span>
                      <strong title={activeHole.barName}>{activeHole.barName}</strong>
                      <span>{activeHole.drink}</span>
                    </div>

                    <div className="golf-score-control">
                      <button
                        type="button"
                        className="golf-score-adjust"
                        aria-label="Subtract one sip"
                        disabled={!canScorePlayer(activePlayer.id) || draftStrokes <= 1 || ballSinking}
                        onClick={() => {
                          setDraftStrokes((score) => Math.max(1, score - 1));
                          setBallBouncing(true);
                          window.setTimeout(() => setBallBouncing(false), 220);
                        }}
                      >
                        <Minus size={20} />
                      </button>
                      <div className={`golf-score-ball ${ballBouncing ? 'is-bouncing' : ''} ${ballSinking ? 'is-sinking' : ''}`}>
                        <strong className="mono">{draftStrokes + draftPenalty}</strong>
                        <span>SIPS</span>
                      </div>
                      <button
                        type="button"
                        className="golf-score-adjust"
                        aria-label="Add one sip"
                        disabled={!canScorePlayer(activePlayer.id) || draftStrokes >= 12 || ballSinking}
                        onClick={() => {
                          setDraftStrokes((score) => Math.min(12, score + 1));
                          setBallBouncing(true);
                          window.setTimeout(() => setBallBouncing(false), 220);
                        }}
                      >
                        <Plus size={20} />
                      </button>
                    </div>

                    <span className={`golf-score-result ${resultPopping ? 'is-popping' : ''}`} aria-live="polite">
                      {resultLabel}
                    </span>

                    <div className="golf-penalty-control">
                      <span>Penalty</span>
                      <button
                        type="button"
                        aria-label="Remove penalty"
                        disabled={!canScorePlayer(activePlayer.id) || draftPenalty <= 0}
                        onClick={() => setDraftPenalty((penalty) => Math.max(0, penalty - 1))}
                      >
                        <Minus size={13} />
                      </button>
                      <strong className="mono">+{draftPenalty}</strong>
                      <button
                        type="button"
                        aria-label="Add penalty"
                        disabled={!canScorePlayer(activePlayer.id) || draftPenalty >= 3}
                        onClick={() => setDraftPenalty((penalty) => Math.min(3, penalty + 1))}
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn golf-btn golf-sink-it"
                      disabled={!canScorePlayer(activePlayer.id) || ballSinking}
                      onClick={handleSinkIt}
                    >
                      Sink it
                    </button>
                  </>
                ) : roundComplete ? (
                  <div className="golf-round-complete">
                    <Trophy size={20} />
                    <strong>Round complete · {roundStrokes} ({formatToPar(roundStrokes - roundPar)})</strong>
                  </div>
                ) : (
                  <p className="golf-round-complete">No hole selected.</p>
                )}
              </div>
            ) : (
              <div className="box golf-your-hole-card golf-score-waiting">Waiting for your player slot.</div>
            )}
          </section>
        )}

        {/* Masters-Style Live Leaderboard */}
        <section className="golf-section">
          <div className="sec-head">
            <div>
              <span className="eyebrow">CLUBHOUSE STANDINGS</span>
              <h2>Live Leaderboard</h2>
            </div>
          </div>

          <div className="box golf-lb-card">
            <div className="golf-lb-header mono">
              <span>#</span>
              <span>Player</span>
              <span>Thru</span>
              <span>Stk</span>
              <span>+/−</span>
            </div>
            {leaderboard.map((row, idx) => {
              const canSelect = !readOnly && (
                !liveMode || (liveIsHost && liveGuestIds.includes(row.player.id))
              );
              const selected = row.player.id === activePlayerId;
              const rowClass = `golf-lb-row ${idx === 0 && row.holesPlayed > 0 ? 'leader' : ''} ${selected ? 'is-active' : ''} ${canSelect ? 'is-selectable' : ''}`;
              const contents = (
                <>
                <span className="mono golf-pos">
                  {idx === 0 && row.holesPlayed > 0 ? <Trophy size={15} /> : idx + 1}
                </span>
                <span className="golf-player-cell">
                  <span className="avatar-dot" style={{ background: row.player.color }}>
                    {row.player.initials}
                  </span>
                  <strong>{row.player.name}</strong>
                </span>
                <span className="mono">{row.holesPlayed}/{course.holes.length}</span>
                <span className="mono">{row.holesPlayed > 0 ? row.totalStrokes : '—'}</span>
                <span
                  className={`mono to-par-pill ${
                    row.holesPlayed === 0
                      ? 'even'
                      : row.toPar < 0
                        ? 'under'
                        : row.toPar > 0
                          ? 'over'
                          : 'even'
                  }`}
                >
                  {row.holesPlayed > 0 ? formatToPar(row.toPar) : 'E'}
                </span>
                </>
              );
              return canSelect ? (
                <button
                  key={row.player.id}
                  type="button"
                  className={rowClass}
                  aria-pressed={selected}
                  onClick={() => {
                    setSelectedPlayerId(row.player.id);
                    setSelectedHoleId(null);
                  }}
                >
                  {contents}
                </button>
              ) : (
                <div key={row.player.id} className={rowClass}>{contents}</div>
              );
            })}
          </div>
        </section>

        {/* Hole-by-Hole Scorecard */}
        <section className="golf-section">
          <div className="sec-head">
            <div>
              <span className="eyebrow">THE COURSE</span>
              <h2>{course.holes.length}-Hole Scorecard</h2>
            </div>
          </div>

          {!readOnly && <RouteTweakerBar
            accent="golf"
            sheet
            placeholder="e.g. keep it walkable, cheaper bars, swap hole 3"
            onSubmitPrompt={async (prompt) => {
              if (hasLiveAiConfigured()) {
                try {
                  const aiRes = await tweakRouteWithGemini({
                    game: 'golf',
                    category: 'Bars & Pubs',
                    area: course.city || 'NYC',
                    currentStops: course.holes.map((h) => ({
                      name: h.barName,
                      neighborhood: h.neighborhood,
                      order: h.drink,
                    })),
                    instruction: prompt,
                    notes: course.notes || '',
                    history: tweakHistory,
                  });
                  if (aiRes && aiRes.stops?.length) {
                    const summary = aiRes.stops.map((s, i) => `${i + 1}. ${s.name} (${s.neighborhood})`).join('\n');
                    setTweakHistory((prev) => [
                      ...prev.slice(-10),
                      { role: 'user', text: prompt },
                      { role: 'model', text: `${aiRes.reply || 'Updated.'}\n${summary}` },
                    ]);
                    const nextHoles = aiRes.stops.map((s, idx) => {
                      const prev = course.holes.find((p) => p.barName.toLowerCase() === s.name.toLowerCase());
                      return {
                        id: prev?.id || `hole_${Date.now()}_${idx}`,
                        number: idx + 1,
                        barName: s.name,
                        neighborhood: s.neighborhood || course.city,
                        address: (s.address || '').trim() || prev?.address || '',
                        ...(typeof s.lat === 'number' && typeof s.lng === 'number'
                          ? { lat: s.lat, lng: s.lng }
                          : prev?.lat != null && prev?.lng != null
                          ? { lat: prev.lat, lng: prev.lng }
                          : {}),
                        drink: s.order,
                        par: parForDrink(s.order),
                        randomActivity: prev?.randomActivity || 'Cheers the whole table before the first sip.',
                        presetActivity: prev?.presetActivity || '',
                        scores: prev?.scores || {},
                      };
                    });
                    onUpdateCourse({
                      ...course,
                      travelMode: chooseRouteTravelMode(
                        aiRes.travelMode || course.travelMode,
                        nextHoles.map((hole) =>
                          typeof hole.lat === 'number' && typeof hole.lng === 'number'
                            ? { lat: hole.lat, lng: hole.lng }
                            : null
                        )
                      ),
                      holes: nextHoles,
                    });
                    onToast('Updated Pub Golf course!');
                    return aiRes.reply || 'Updated course.';
                  }
                } catch {
                  // fallback below
                }
              }
              const res = tweakGolfCourse(course, prompt);
              onUpdateCourse(res.updated);
              onToast('Updated Pub Golf course!');
              return res.reply;
            }}
          />}

          <CrawlRouteMap
            theme="golf"
            city={course.city}
            travelMode={course.travelMode}
            actionLabel={readOnly ? undefined : 'Log Score'}
            stops={course.holes.map((h) => {
              const scored = Object.keys(h.scores).length > 0;
              return {
                id: h.id,
                number: h.number,
                name: h.barName,
                address: h.address,
                neighborhood: h.neighborhood,
                subtitle: `Par ${h.par} · ${h.drink}`,
                badgeText: `PAR ${h.par}`,
                isCompleted: scored,
                lat: h.lat,
                lng: h.lng,
              };
            })}
            onStopAction={readOnly ? undefined : (holeId) => {
              setSelectedHoleId(holeId);
              document.querySelector('.golf-your-hole-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
          />

          <div className="holes-grid">
            {course.holes.map((hole, idx) => {
              const isLast = idx === course.holes.length - 1;
              const routeLeg = routeLegs.legs[idx];
              return (
              <React.Fragment key={hole.id}>
              <article className="box hole-card">
                <div className="hole-head">
                  <div className="hole-badges">
                    <span className="hole-num mono">HOLE {hole.number}</span>
                    <span className="par-badge mono">PAR {hole.par}</span>
                  </div>
                  <div className="hole-head-right">
                    <span className="hole-hood">
                      <MapPin size={12} /> {hole.neighborhood}, {course.city}
                    </span>
                  </div>
                </div>

                <h3>{hole.barName}</h3>
                <div className="hole-drink-row">
                  <span className="drink-tag mono">DRINK</span>
                  <strong>{hole.drink}</strong>
                </div>

                {/* Per-hole Activity Block (constant rule lives once in hero) */}
                {course.activityMode === 'totally_random' && (
                  <div className="hole-activity-box random">
                    <div className="act-top-row">
                      <span className="act-tag mono">BAR ACTIVITY</span>
                      <button
                        type="button"
                        className="reroll-mini"
                        disabled={readOnly}
                        onClick={() => handleRerollHole(hole.id)}
                      >
                        <Shuffle size={11} /> Re-roll
                      </button>
                    </div>
                    <span>{hole.randomActivity}</span>
                  </div>
                )}

                {course.activityMode === 'preset' && (
                  <div className="hole-activity-box preset">
                    <label className="act-tag mono" htmlFor={`preset-${hole.id}`}>
                      <Edit3 size={11} /> CUSTOM ACTIVITY
                    </label>
                    <input
                      id={`preset-${hole.id}`}
                      type="text"
                      className="text-input small-input"
                      value={hole.presetActivity}
                      disabled={readOnly}
                      onChange={(e) => handleUpdatePreset(hole.id, e.target.value)}
                      placeholder={`Type your rule for ${hole.barName}...`}
                    />
                  </div>
                )}

                {/* Player Score Cells */}
                <div className="hole-scores-grid">
                  {course.players.map((pl) => {
                    const sc = hole.scores[pl.id];
                    const total = sc ? sc.strokes + sc.penalty : null;
                    const diff = total !== null ? total - hole.par : null;
                    return (
                      <div
                        key={pl.id}
                        className={`score-cell ${
                          diff === null
                            ? 'empty'
                            : diff < 0
                              ? 'birdie'
                              : diff === 0
                              ? 'par'
                              : 'bogey'
                        }`}
                      >
                        <span className="score-cell-name">{pl.name}</span>
                        <strong className="mono">
                          {total !== null ? total : '—'}
                        </strong>
                        {total !== null && (
                          <span className="score-cell-term">{scoreTerm(total, hole.par)}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
              {!isLast && routeLeg && <TransitLeg legs={[{ mode: routeLeg.mode, text: formatRouteLeg(routeLeg) }]} compact />}
              </React.Fragment>
              );
            })}
          </div>
        </section>
      </main>

      {/* AI Area Course Planner Modal */}
      {!readOnly && setupOpen && (
        <div
          className={`modal-backdrop ${setupClosing ? 'is-closing' : ''}`}
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) closeSetup();
          }}
        >
          <div className="box modal-sheet fade-up">
            <div className="sheet-header">
              <div>
                <span className="sheet-kicker">AI PUB GOLF PLANNER</span>
                <h3>Pick an Area, AI Builds the Course</h3>
                <p className="sheet-sub">
                  Give it any neighborhood or city and Sidequest plans a walkable bar route with
                  drinks, pars, and hazards.
                </p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={closeSetup}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCourse} className="planner-form">
              <div className="field-group">
                <label htmlFor="golf-area">
                  <MapPin size={14} /> Neighborhood or Area
                </label>
                <input
                  id="golf-area"
                  type="text"
                  className="text-input"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  placeholder="e.g. Williamsburg & Greenpoint, East Village, Bushwick..."
                  required
                />
                <div className="chip-row">
                  {[
                    'Williamsburg & Greenpoint',
                    'West Village & LES',
                    'East Village',
                    'Bushwick',
                    'Chicago River North',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`pick-chip ${newArea === preset ? 'active' : ''}`}
                      onClick={() => setNewArea(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-row-2">
                <div className="field-group">
                  <label>Holes (defaults to 9)</label>
                  <div className="chip-row">
                    {[6, 9, 12].map((n) => (
                      <button
                        key={n}
                        type="button"
                        className={`pick-chip mono ${newHoleCount === n ? 'active' : ''}`}
                        onClick={() => setNewHoleCount(n)}
                      >
                        {n} Holes
                      </button>
                    ))}
                  </div>
                </div>
                <div className="field-group">
                  <label htmlFor="golf-players">
                    <Users size={14} /> Players
                  </label>
                  <input
                    id="golf-players"
                    type="text"
                    className="text-input"
                    value={newPlayers}
                    onChange={(e) => setNewPlayers(e.target.value)}
                  />
                </div>
              </div>

              <div className="field-group">
                <RuleStylePicker value={newMode} onChange={setNewMode} />
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={closeSetup}
                >
                  Cancel
                </button>
                <button type="submit" className="btn golf-btn" disabled={planning}>
                  <Sparkles size={15} />
                  <span>{planning ? 'Planning Course...' : `AI Plan ${newHoleCount}-Hole Course`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
