import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  Plus,
  Shuffle,
  Trophy,
  MapPin,
  Minus,
  Check,
  X,
  Edit3,
  AlertTriangle,
  Users,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { ACTIVITY_MODES } from './types';
import type { ActivityMode, GolfHole, PubGolfCourse } from './types';
import {
  CONSTANT_RULES,
  PER_BAR_ACTIVITIES,
  planAiPubGolf,
  swapGolfHole,
  tweakGolfCourse,
  formatToPar,
  pickRandom,
  scoreTerm,
} from './seedData';
import { DevinBadge } from '../components/DevinBadge';
import { RouteTweakerBar } from '../components/RouteTweakerBar';

interface PubGolfAppProps {
  course: PubGolfCourse;
  onUpdateCourse: (next: PubGolfCourse) => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

export const PubGolfApp: React.FC<PubGolfAppProps> = ({
  course,
  onUpdateCourse,
  onBackHome,
  onToast,
}) => {
  const [scoreTarget, setScoreTarget] = useState<{
    holeId: string;
    playerId: string;
  } | null>(null);
  const [draftStrokes, setDraftStrokes] = useState(3);
  const [draftPenalty, setDraftPenalty] = useState(0);

  const [setupOpen, setSetupOpen] = useState(false);
  const [newArea, setNewArea] = useState('Williamsburg & Greenpoint');
  const [newHoleCount, setNewHoleCount] = useState(9);
  const [newPlayers, setNewPlayers] = useState('Aron, Josh, Ken, Maya');
  const [newMode, setNewMode] = useState<ActivityMode>('constant_random');
  const [planning, setPlanning] = useState(false);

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

  const openScoreModal = (hole: GolfHole, playerId: string) => {
    const existing = hole.scores[playerId];
    setDraftStrokes(existing ? existing.strokes : hole.par);
    setDraftPenalty(existing ? existing.penalty : 0);
    setScoreTarget({ holeId: hole.id, playerId });
  };

  const handleSaveScore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scoreTarget) return;
    const nextHoles = course.holes.map((h) =>
      h.id === scoreTarget.holeId
        ? {
            ...h,
            scores: {
              ...h.scores,
              [scoreTarget.playerId]: {
                strokes: draftStrokes,
                penalty: draftPenalty,
              },
            },
          }
        : h
    );
    const hole = course.holes.find((h) => h.id === scoreTarget.holeId);
    const player = course.players.find((p) => p.id === scoreTarget.playerId);
    const total = draftStrokes + draftPenalty;
    onUpdateCourse({ ...course, holes: nextHoles });
    setScoreTarget(null);
    if (hole && player) {
      onToast(`${player.name} carded ${total} (${scoreTerm(total, hole.par)}) on Hole #${hole.number}`);
    }
  };

  const handleChangeMode = (mode: ActivityMode) => {
    onUpdateCourse({ ...course, activityMode: mode });
    onToast(`Activity mode: ${ACTIVITY_MODES[mode].label}`);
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

  const handleCreateCourse = (e: React.FormEvent) => {
    e.preventDefault();
    setPlanning(true);
    window.setTimeout(() => {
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
      setSetupOpen(false);
      onToast(`AI planned ${created.title} (${created.holes.length} bars)!`);
    }, 320);
  };

  const activeScoreHole = scoreTarget
    ? course.holes.find((h) => h.id === scoreTarget.holeId) || null
    : null;
  const activeScorePlayer = scoreTarget
    ? course.players.find((p) => p.id === scoreTarget.playerId) || null
    : null;

  return (
    <div className="golf-shell fade-in">
      {/* Clubhouse Topbar */}
      <header className="golf-topbar">
        <div className="wrap nav">
          <div className="nav-left">
            <button type="button" className="back-pill" onClick={onBackHome}>
              <ArrowLeft size={15} strokeWidth={2.6} />
              <span>Sidequest</span>
            </button>
            <div className="golf-brand">
              <span className="golf-mark">
                <Flag size={15} strokeWidth={2.6} />
              </span>
              <span>Pub Golf</span>
            </div>
          </div>

          <div className="nav-actions">
            <DevinBadge variant="warm" />
            <button
              type="button"
              className="btn small golf-btn"
              onClick={() => setSetupOpen(true)}
            >
              <Sparkles size={14} />
              <span>AI Plan Area</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero Band */}
      <section className="golf-hero">
        <div className="wrap">
          <div className="hero-badges">
            <span className="golf-pill mono">
              <Flag size={12} /> {course.holes.length} HOLES · PAR {totalCoursePar}
            </span>
            <span className="golf-city-pill mono">{course.city.toUpperCase()}</span>
          </div>

          <h1>{course.title}</h1>
          <p className="golf-sub">
            Lowest score to Par wins the Green Jacket. Each sip counts as 1 stroke; rule breaks and
            spills add penalty strokes.
          </p>

          {/* 4 Activity Modes Selector */}
          <div className="box activity-mode-card">
            <div className="activity-mode-head">
              <div>
                <span className="eyebrow">BAR ACTIVITIES &amp; RULES</span>
                <strong>Choose how challenges work at each bar</strong>
              </div>
              {course.activityMode === 'constant_random' && (
                <button type="button" className="btn small ghost" onClick={handleRerollConstant}>
                  <Shuffle size={13} />
                  <span>Re-roll Rule</span>
                </button>
              )}
              {course.activityMode === 'totally_random' && (
                <button type="button" className="btn small ghost" onClick={handleShuffleAllHoles}>
                  <Shuffle size={13} />
                  <span>Shuffle All Bars</span>
                </button>
              )}
            </div>

            <div className="mode-pill-grid">
              {(Object.keys(ACTIVITY_MODES) as ActivityMode[]).map((modeId) => {
                const m = ACTIVITY_MODES[modeId];
                return (
                  <button
                    key={modeId}
                    type="button"
                    className={`mode-choice-btn ${course.activityMode === modeId ? 'active' : ''}`}
                    onClick={() => handleChangeMode(modeId)}
                  >
                    <strong>{m.label}</strong>
                    <span>{m.description}</span>
                  </button>
                );
              })}
            </div>

            {course.activityMode === 'constant_random' && (
              <div className="active-rule-banner">
                <span className="rule-tag mono">ALL BARS RULE</span>
                <p>{course.constantRule}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <main className="wrap golf-main">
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
              <span>POS</span>
              <span>PLAYER</span>
              <span>THRU</span>
              <span>STROKES</span>
              <span>TO PAR</span>
            </div>
            {leaderboard.map((row, idx) => (
              <div
                key={row.player.id}
                className={`golf-lb-row ${idx === 0 && row.holesPlayed > 0 ? 'leader' : ''}`}
              >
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
              </div>
            ))}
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

          <RouteTweakerBar
            accent="golf"
            placeholder={`Try "I don't like ${course.holes[0]?.barName || 'Hole 1'}", "${course.holes[4]?.barName || 'Hole 5'} is too far", or "more divey"`}
            suggestions={[
              `Swap Hole #${Math.min(2, course.holes.length)}`,
              'Too far, tighten walk',
              'More divey bar',
              'Add one more hole',
            ]}
            onSubmitPrompt={(prompt) => {
              const res = tweakGolfCourse(course, prompt);
              onUpdateCourse(res.updated);
              onToast('Updated Pub Golf course!');
              return res.reply;
            }}
          />

          <div className="holes-grid">
            {course.holes.map((hole) => (
              <article key={hole.id} className="box hole-card">
                <div className="hole-head">
                  <div className="hole-badges">
                    <span className="hole-num mono">HOLE {hole.number}</span>
                    <span className="par-badge mono">PAR {hole.par}</span>
                  </div>
                  <div className="hole-head-right">
                    <span className="hole-hood">
                      <MapPin size={12} /> {hole.neighborhood}
                    </span>
                    <button
                      type="button"
                      className="meh-mini-btn"
                      title="Meh: swap this bar for another"
                      onClick={() => {
                        const res = swapGolfHole(course, hole.id);
                        onUpdateCourse(res.updated);
                        onToast(`Swapped ${res.oldName} -> ${res.newName}`);
                      }}
                    >
                      <RefreshCw size={11} />
                      <span>Meh</span>
                    </button>
                  </div>
                </div>

                <h3>{hole.barName}</h3>
                <div className="hole-drink-row">
                  <span className="drink-tag mono">DRINK</span>
                  <strong>{hole.drink}</strong>
                </div>

                {hole.hazardNote && (
                  <div className="hazard-note">
                    <AlertTriangle size={13} />
                    <span>{hole.hazardNote}</span>
                  </div>
                )}

                {/* Per-hole Activity Block based on selected Activity Mode */}
                {course.activityMode === 'constant_random' && (
                  <div className="hole-activity-box constant">
                    <span className="act-tag mono">CONSTANT RULE</span>
                    <span>{course.constantRule}</span>
                  </div>
                )}

                {course.activityMode === 'totally_random' && (
                  <div className="hole-activity-box random">
                    <div className="act-top-row">
                      <span className="act-tag mono">BAR ACTIVITY</span>
                      <button
                        type="button"
                        className="reroll-mini"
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
                      <button
                        key={pl.id}
                        type="button"
                        className={`score-cell ${
                          diff === null
                            ? 'empty'
                            : diff < 0
                              ? 'birdie'
                              : diff === 0
                                ? 'par'
                                : 'bogey'
                        }`}
                        onClick={() => openScoreModal(hole, pl.id)}
                      >
                        <span className="score-cell-name">{pl.name}</span>
                        <strong className="mono">
                          {total !== null ? total : 'Tap'}
                        </strong>
                        {total !== null && (
                          <span className="score-cell-term">{scoreTerm(total, hole.par)}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>

      {/* Score Stepper Modal */}
      {scoreTarget && activeScoreHole && activeScorePlayer && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="box modal-sheet fade-up">
            <div className="sheet-header">
              <div>
                <span className="sheet-kicker">
                  HOLE #{activeScoreHole.number} · PAR {activeScoreHole.par}
                </span>
                <h3>
                  {activeScorePlayer.name} at {activeScoreHole.barName}
                </h3>
                <p className="sheet-sub">{activeScoreHole.drink}</p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setScoreTarget(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveScore} className="planner-form">
              <div className="stroke-stepper-box">
                <span className="eyebrow">SIPS / STROKES</span>
                <div className="stroke-controls">
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setDraftStrokes((s) => Math.max(1, s - 1))}
                  >
                    <Minus size={18} />
                  </button>
                  <div className="stroke-readout">
                    <strong className="mono">{draftStrokes + draftPenalty}</strong>
                    <span>{scoreTerm(draftStrokes + draftPenalty, activeScoreHole.par)}</span>
                  </div>
                  <button
                    type="button"
                    className="btn ghost"
                    onClick={() => setDraftStrokes((s) => Math.min(12, s + 1))}
                  >
                    <Plus size={18} />
                  </button>
                </div>
              </div>

              <div className="field-group">
                <label>Penalty strokes (rule break, spill, hazard)</label>
                <div className="chip-row">
                  {[0, 1, 2, 3].map((p) => (
                    <button
                      key={p}
                      type="button"
                      className={`pick-chip mono ${draftPenalty === p ? 'active' : ''}`}
                      onClick={() => setDraftPenalty(p)}
                    >
                      {p === 0 ? 'No Penalty' : `+${p} Penalty`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setScoreTarget(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn golf-btn">
                  <Check size={16} />
                  <span>Save Score ({draftStrokes + draftPenalty})</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AI Area Course Planner Modal */}
      {setupOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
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
                onClick={() => setSetupOpen(false)}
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
                <label>Bar Activities Mode</label>
                <div className="mode-pill-grid compact">
                  {(Object.keys(ACTIVITY_MODES) as ActivityMode[]).map((modeId) => {
                    const m = ACTIVITY_MODES[modeId];
                    return (
                      <button
                        key={modeId}
                        type="button"
                        className={`mode-choice-btn ${newMode === modeId ? 'active' : ''}`}
                        onClick={() => setNewMode(modeId)}
                      >
                        <strong>{m.label}</strong>
                        <span>{m.description}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setSetupOpen(false)}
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
