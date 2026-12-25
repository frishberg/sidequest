import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Sparkles,
  MapPin,
  RefreshCw,
  Star,
  KeyRound,
  Palette,
  Footprints,
  Trophy,
  X,
  Check,
  Wand2,
} from 'lucide-react';
import type { GemBarStop, GemCrawl, GemRating } from './types';
import { planAiGemCrawl, swapGemStop, tweakGemCrawl } from './planner';
import { DevinBadge } from '../components/DevinBadge';
import { RouteTweakerBar } from '../components/RouteTweakerBar';

interface GemsCrawlAppProps {
  crawl: GemCrawl;
  onUpdateCrawl: (next: GemCrawl) => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

export const GemsCrawlApp: React.FC<GemsCrawlAppProps> = ({
  crawl,
  onUpdateCrawl,
  onBackHome,
  onToast,
}) => {
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [areaInput, setAreaInput] = useState('Brooklyn (Greenpoint & Williamsburg)');
  const [stopCount, setStopCount] = useState(5);
  const [planning, setPlanning] = useState(false);

  const [rateStop, setRateStop] = useState<GemBarStop | null>(null);
  const [reviewer, setReviewer] = useState('Aron');
  const [gimmickScore, setGimmickScore] = useState(9.0);
  const [aestheticScore, setAestheticScore] = useState(9.0);
  const [drinksScore, setDrinksScore] = useState(8.5);
  const [note, setNote] = useState('');

  const leaderboard = useMemo(() => {
    return crawl.stops
      .map((s) => {
        if (!s.ratings.length) return null;
        const avg = s.ratings.reduce((sum, r) => sum + r.score10, 0) / s.ratings.length;
        return { stop: s, avg };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.avg - a.avg);
  }, [crawl]);

  const handlePlan = (e: React.FormEvent) => {
    e.preventDefault();
    setPlanning(true);
    window.setTimeout(() => {
      const next = planAiGemCrawl({ area: areaInput, stopCount });
      onUpdateCrawl(next);
      setPlanning(false);
      setPlannerOpen(false);
      onToast(`Planned ${next.title} (${next.stops.length} unique bars)!`);
    }, 320);
  };

  const openVibeCheck = (stop: GemBarStop) => {
    setRateStop(stop);
    setGimmickScore(9.0);
    setAestheticScore(9.0);
    setDrinksScore(8.5);
    setNote('');
  };

  const handleSaveRating = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rateStop) return;
    const score10 =
      Math.round((gimmickScore * 0.4 + aestheticScore * 0.35 + drinksScore * 0.25) * 10) / 10;
    const entry: GemRating = {
      reviewer: reviewer.trim() || 'Aron',
      gimmick: gimmickScore,
      aesthetic: aestheticScore,
      drinks: drinksScore,
      score10,
      note: note.trim() || undefined,
    };
    const nextStops = crawl.stops.map((s) =>
      s.id === rateStop.id
        ? {
            ...s,
            ratings: [
              ...s.ratings.filter(
                (r) => r.reviewer.toLowerCase() !== entry.reviewer.toLowerCase()
              ),
              entry,
            ],
          }
        : s
    );
    onUpdateCrawl({ ...crawl, stops: nextStops });
    setRateStop(null);
    onToast(`Rated ${rateStop.name} ${score10.toFixed(1)} / 10!`);
  };

  const livePreviewScore =
    Math.round((gimmickScore * 0.4 + aestheticScore * 0.35 + drinksScore * 0.25) * 10) / 10;

  return (
    <div className="gems-shell fade-in">
      {/* Topbar */}
      <header className="gems-topbar">
        <div className="wrap nav">
          <div className="nav-left">
            <button type="button" className="back-pill" onClick={onBackHome}>
              <ArrowLeft size={15} strokeWidth={2.6} />
              <span>Sidequest</span>
            </button>
            <div className="gems-brand">
              <span className="gems-mark">
                <Wand2 size={15} strokeWidth={2.5} />
              </span>
              <span>Hidden Gems</span>
            </div>
          </div>

          <div className="nav-actions">
            <DevinBadge variant="warm" />
            <button
              type="button"
              className="btn small gems-btn"
              onClick={() => setPlannerOpen(true)}
            >
              <Sparkles size={14} />
              <span>AI Plan Area</span>
            </button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="gems-hero">
        <div className="wrap">
          <div className="hero-badges">
            <span className="gems-pill mono">
              <Wand2 size={12} /> INTERESTING BAR CRAWL · {crawl.stops.length} GEMS
            </span>
            <span className="gems-area-pill mono">{crawl.area.toUpperCase()}</span>
          </div>

          <h1>{crawl.title}</h1>
          <p className="gems-sub">{crawl.subtitle}</p>

          <div className="hero-ctas">
            <button
              type="button"
              className="btn big gems-btn"
              onClick={() => setPlannerOpen(true)}
            >
              <Sparkles size={17} />
              <span>AI Plan Another Neighborhood</span>
            </button>
          </div>
        </div>
      </section>

      <main className="wrap gems-main">
        {/* Vibe Leaderboard */}
        {leaderboard.length > 0 && (
          <section className="gems-section">
            <div className="sec-head">
              <div>
                <span className="eyebrow">VIBE STANDINGS</span>
                <h2>Top Gems Tonight</h2>
              </div>
            </div>
            <div className="lb-list">
              {leaderboard.map((item, idx) => (
                <div
                  key={item.stop.id}
                  className={`box lb-row ${idx === 0 ? 'gems-rank-1' : ''}`}
                  onClick={() => openVibeCheck(item.stop)}
                >
                  <div className="lb-rank mono">
                    {idx === 0 ? <Trophy size={16} /> : `#${idx + 1}`}
                  </div>
                  <div className="lb-info">
                    <div className="lb-name">{item.stop.name}</div>
                    <div className="lb-sub">
                      {item.stop.gimmickTag} · {item.stop.neighborhood}
                    </div>
                  </div>
                  <div className="lb-total mono">{item.avg.toFixed(1)}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Route & Tweaker */}
        <section className="gems-section">
          <div className="sec-head">
            <div>
              <span className="eyebrow">THE LINEUP</span>
              <h2>{crawl.stops.length} Weird &amp; Wonderful Bars</h2>
            </div>
          </div>

          <RouteTweakerBar
            accent="gems"
            placeholder={`Try "I don't like ${crawl.stops[1]?.name || 'Stop 2'}", "${crawl.stops[2]?.name || 'Stop 3'} is too far", or "more secret entrances"`}
            suggestions={[
              `Swap #${Math.min(2, crawl.stops.length)}`,
              'Too far, tighten walk',
              'More secret entrances',
              'More game / pinball bars',
            ]}
            onSubmitPrompt={(prompt) => {
              const res = tweakGemCrawl(crawl, prompt);
              onUpdateCrawl(res.updated);
              onToast('Tweaked your Hidden Gems crawl!');
              return res.reply;
            }}
          />

          <div className="stops-timeline">
            {crawl.stops.map((stop) => {
              const avg =
                stop.ratings.length > 0
                  ? stop.ratings.reduce((sum, r) => sum + r.score10, 0) / stop.ratings.length
                  : null;
              return (
                <React.Fragment key={stop.id}>
                  <article className="box gem-stop-card">
                    <div className="stop-card-head">
                      <div className="stop-num-wrap">
                        <span className="gem-num mono">#{stop.number}</span>
                        <span className="gem-gimmick-pill">{stop.gimmickTag}</span>
                      </div>
                      {avg !== null ? (
                        <span className="stop-score-pill mono">{avg.toFixed(1)} / 10</span>
                      ) : (
                        <span className="stop-unrated-pill">Unrated</span>
                      )}
                    </div>

                    <div className="stop-main">
                      <div>
                        <h3>{stop.name}</h3>
                        <p className="stop-meta">
                          <MapPin size={13} /> {stop.neighborhood} · {stop.address}
                        </p>
                      </div>
                      <div className="stop-card-actions">
                        <button
                          type="button"
                          className="btn small ghost meh-btn"
                          title="Meh: swap this bar for another gem"
                          onClick={() => {
                            const res = swapGemStop(crawl, stop.id);
                            onUpdateCrawl(res.updated);
                            onToast(`Swapped ${res.oldName} -> ${res.newName}`);
                          }}
                        >
                          <RefreshCw size={13} />
                          <span>Meh · Swap</span>
                        </button>
                        <button
                          type="button"
                          className="btn small gems-btn"
                          onClick={() => openVibeCheck(stop)}
                        >
                          <Star size={13} />
                          <span>Vibe Check</span>
                        </button>
                      </div>
                    </div>

                    <div className="gem-hook-box">
                      <span className="gem-hook-tag mono">THE GIMMICK</span>
                      <p>{stop.gimmickHook}</p>
                    </div>

                    <div className="gem-meta-grid">
                      <div className="gem-meta-cell">
                        <span className="gem-meta-label mono">
                          <Palette size={11} /> AESTHETIC
                        </span>
                        <strong>{stop.aesthetic}</strong>
                      </div>
                      <div className="gem-meta-cell">
                        <span className="gem-meta-label mono">
                          <KeyRound size={11} /> SECRET TIP &amp; ORDER
                        </span>
                        <strong>{stop.signatureOrder}</strong>
                        <p>{stop.secretTip}</p>
                      </div>
                    </div>

                    {stop.ratings.length > 0 && (
                      <div className="ratings-grid">
                        {stop.ratings.map((r, i) => (
                          <div key={i} className="rev-card">
                            <div className="rev-head">
                              <span className="rev-name">{r.reviewer}</span>
                              <span className="mono rev-score">
                                {r.score10.toFixed(1)}
                                <small>
                                  (G:{r.gimmick.toFixed(1)} · A:{r.aesthetic.toFixed(1)} · D:
                                  {r.drinks.toFixed(1)})
                                </small>
                              </span>
                            </div>
                            {r.note && <p className="rev-note">&ldquo;{r.note}&rdquo;</p>}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>

                  {stop.walkNote && (
                    <div className="transit-leg">
                      <span className="transit-pill">
                        <Footprints size={13} />
                        <span>{stop.walkNote}</span>
                      </span>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </section>
      </main>

      {/* AI Area Planner Modal */}
      {plannerOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="box modal-sheet fade-up">
            <div className="sheet-header">
              <div>
                <span className="sheet-kicker">AI HIDDEN GEMS PLANNER</span>
                <h3>Find Weird &amp; Wonderful Bars</h3>
                <p className="sheet-sub">
                  Pick a neighborhood and Sidequest curates secret entrances, wild aesthetics, and
                  interactive gimmick bars (zero generic sports bars).
                </p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setPlannerOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handlePlan} className="planner-form">
              <div className="field-group">
                <label htmlFor="gem-area">
                  <MapPin size={14} /> Neighborhood or City
                </label>
                <input
                  id="gem-area"
                  type="text"
                  className="text-input"
                  value={areaInput}
                  onChange={(e) => setAreaInput(e.target.value)}
                  placeholder="e.g. Brooklyn, East Village & LES, Chicago..."
                  required
                />
                <div className="chip-row">
                  {[
                    'Brooklyn (Greenpoint & Williamsburg)',
                    'Manhattan (East Village & LES)',
                    'Chicago River North & Wicker Park',
                    'Tokyo Shibuya',
                  ].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`pick-chip ${areaInput === preset ? 'active' : ''}`}
                      onClick={() => setAreaInput(preset)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label>Number of Bars (defaults to 5)</label>
                <div className="chip-row">
                  {[3, 4, 5, 6, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`pick-chip mono ${stopCount === n ? 'active' : ''}`}
                      onClick={() => setStopCount(n)}
                    >
                      {n} Bars
                    </button>
                  ))}
                </div>
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setPlannerOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn gems-btn" disabled={planning}>
                  <Sparkles size={15} />
                  <span>{planning ? 'Curating Gems...' : `Plan ${stopCount} Hidden Gems`}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Vibe Check Modal */}
      {rateStop && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="box modal-sheet fade-up">
            <div className="sheet-header">
              <div>
                <span className="sheet-kicker">VIBE CHECK</span>
                <h3>{rateStop.name}</h3>
                <p className="sheet-sub">{rateStop.gimmickTag}</p>
              </div>
              <button
                type="button"
                className="icon-close-btn"
                onClick={() => setRateStop(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveRating} className="planner-form">
              <div className="field-group">
                <label htmlFor="gem-reviewer">Your Name</label>
                <input
                  id="gem-reviewer"
                  type="text"
                  className="text-input"
                  value={reviewer}
                  onChange={(e) => setReviewer(e.target.value)}
                  required
                />
              </div>

              <div className="criteria-sliders">
                <div className="slider-card">
                  <div className="slider-head">
                    <div>
                      <strong>Gimmick Factor (40%)</strong>
                      <span className="slider-hint">How memorable was the hook or secret door?</span>
                    </div>
                    <span className="mono slider-val">{gimmickScore.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.1}
                    value={gimmickScore}
                    onChange={(e) => setGimmickScore(Number(e.target.value))}
                  />
                </div>

                <div className="slider-card">
                  <div className="slider-head">
                    <div>
                      <strong>Aesthetic &amp; Room (35%)</strong>
                      <span className="slider-hint">Lighting, decor, music, overall energy</span>
                    </div>
                    <span className="mono slider-val">{aestheticScore.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.1}
                    value={aestheticScore}
                    onChange={(e) => setAestheticScore(Number(e.target.value))}
                  />
                </div>

                <div className="slider-card">
                  <div className="slider-head">
                    <div>
                      <strong>Drinks &amp; Value (25%)</strong>
                      <span className="slider-hint">Did the cocktails back up the vibe?</span>
                    </div>
                    <span className="mono slider-val">{drinksScore.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.1}
                    value={drinksScore}
                    onChange={(e) => setDrinksScore(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="field-group">
                <label htmlFor="gem-note">Quick Note (optional)</label>
                <input
                  id="gem-note"
                  type="text"
                  className="text-input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Best moment, favorite pinball machine, or secret detail..."
                />
              </div>

              <div className="sheet-actions">
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setRateStop(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn gems-btn">
                  <Check size={16} />
                  <span>Save Vibe ({livePreviewScore.toFixed(1)} / 10)</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
