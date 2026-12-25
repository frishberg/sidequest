import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Sparkles,
  Star,
  MapPin,
  Clock,
  Footprints,
  TrainFront,
  Trophy,
  Plus,
  RefreshCw,
} from 'lucide-react';
import type { FoodCrawl, StopRating } from './types';
import { DevinBadge } from '../components/DevinBadge';
import { RouteTweakerBar } from '../components/RouteTweakerBar';
import { swapFoodStop, tweakFoodCrawl } from './planner';
import { PlannerModal } from './PlannerModal';
import { RateModal } from './RateModal';

interface FoodCrawlAppProps {
  crawls: FoodCrawl[];
  activeCrawlId: string;
  onSelectCrawl: (id: string) => void;
  onCreateCrawl: (crawl: FoodCrawl) => void;
  onUpdateCrawl: (crawl: FoodCrawl) => void;
  onSaveRating: (crawlId: string, stopId: string, rating: StopRating) => void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
}

export const FoodCrawlApp: React.FC<FoodCrawlAppProps> = ({
  crawls,
  activeCrawlId,
  onSelectCrawl,
  onCreateCrawl,
  onUpdateCrawl,
  onSaveRating,
  onBackHome,
  onToast,
}) => {
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [rateTarget, setRateTarget] = useState<{
    stopId: string | null;
    reviewerId: string | null;
  } | null>(null);

  const crawl = crawls.find((c) => c.id === activeCrawlId) || crawls[0];

  const stats = useMemo(() => {
    const ratedList = crawl.stops
      .map((stop) => {
        const vals = Object.values(stop.ratings);
        if (!vals.length) return null;
        const avg = vals.reduce((s, r) => s + r.score10, 0) / vals.length;
        return { stop, avg, vals };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.avg - a.avg);

    const visitedStops = ratedList.length;
    const leader = ratedList[0] || null;
    const avgScore =
      ratedList.length > 0
        ? ratedList.reduce((sum, item) => sum + item.avg, 0) / ratedList.length
        : null;
    const nextStop = crawl.stops.find((s) => Object.keys(s.ratings).length === 0) || null;

    return { ratedList, visitedStops, leader, avgScore, nextStop };
  }, [crawl]);

  return (
    <div className="food-shell fade-in">
      {/* Sticky Topbar */}
      <header className="topbar solid">
        <div className="wrap nav">
          <div className="nav-left">
            <button type="button" className="back-pill" onClick={onBackHome}>
              <ArrowLeft size={15} strokeWidth={2.6} />
              <span>Sidequest</span>
            </button>
            <span className="brand-inline">
              <span>Food Crawl</span>
            </span>
          </div>
          <div className="nav-actions">
            <button
              type="button"
              className="btn small ghost"
              onClick={() => setPlannerOpen(true)}
              data-testid="open-ai-planner"
            >
              <Sparkles size={14} />
              <span>AI Plan</span>
            </button>
            <button
              type="button"
              className="btn small"
              onClick={() =>
                setRateTarget({
                  stopId: stats.nextStop?.id || crawl.stops[0]?.id || null,
                  reviewerId: crawl.crew[0]?.id || null,
                })
              }
            >
              <Star size={14} />
              <span>Rate</span>
            </button>
          </div>
        </div>
      </header>

      {/* Crawl Switcher Bar */}
      <div className="crawl-switcher-bar">
        <div className="wrap switcher-inner">
          <span className="switcher-label">YOUR CRAWLS</span>
          <div className="switcher-pills">
            {crawls.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`crawl-tab ${c.id === crawl.id ? 'active' : ''}`}
                onClick={() => onSelectCrawl(c.id)}
              >
                <span>{c.title}</span>
                {c.isAiPlanned && <span className="ai-mini-tag">AI</span>}
              </button>
            ))}
            <button
              type="button"
              className="crawl-tab add-tab"
              onClick={() => setPlannerOpen(true)}
            >
              <Plus size={14} />
              <span>New Crawl</span>
            </button>
          </div>
        </div>
      </div>

      {/* Hero Band */}
      <section className="hero-band">
        <div className="wrap">
          <div className="hero-badges">
            <div className="live-pill">
              <span className="dot" />
              <span>
                {crawl.city.toUpperCase()} · {stats.visitedStops} OF {crawl.stops.length} STOPS RATED
              </span>
            </div>
            <DevinBadge variant="warm" />
          </div>

          <h1 className="food-hero-title">
            <em>{crawl.title}</em>
          </h1>
          <p className="food-lede">{crawl.subtitle}</p>

          <div className="crew-strip">
            <span className="crew-label">CREW:</span>
            {crawl.crew.map((member) => (
              <span key={member.id} className="crew-chip">
                <span className="swatch" style={{ background: member.color }} />
                {member.name}
              </span>
            ))}
            <span className="criteria-count mono">{crawl.criteria.length} custom criteria</span>
          </div>

          <div className="hero-ctas">
            <button
              type="button"
              className="btn big"
              onClick={() =>
                setRateTarget({
                  stopId: stats.nextStop?.id || crawl.stops[0]?.id || null,
                  reviewerId: crawl.crew[0]?.id || null,
                })
              }
            >
              <span>Rate a Stop</span>
            </button>
            <button
              type="button"
              className="btn big ghost"
              onClick={() => setPlannerOpen(true)}
            >
              <Sparkles size={17} />
              <span>Plan Another City or Cuisine</span>
            </button>
          </div>

          {/* Summary Stat Strip */}
          <div className="stats-strip">
            <div className="box stat-card">
              <span className="stat-label">Stops Rated</span>
              <strong className="stat-val mono">
                {stats.visitedStops} / {crawl.stops.length}
              </strong>
            </div>
            <div className="box stat-card stat-leader">
              <span className="stat-label">Current #1</span>
              <strong className="stat-val">
                {stats.leader
                  ? `${stats.leader.stop.name} · ${stats.leader.avg.toFixed(1)}`
                  : 'First bite up'}
              </strong>
            </div>
            <div className="box stat-card">
              <span className="stat-label">Crawl Avg</span>
              <strong className="stat-val mono">
                {stats.avgScore !== null ? `${stats.avgScore.toFixed(1)} / 10` : '—'}
              </strong>
            </div>
            <div className="box stat-card">
              <span className="stat-label">Next Up</span>
              <strong className="stat-val">
                {stats.nextStop
                  ? `${stats.nextStop.time} ${stats.nextStop.name}`
                  : `All ${crawl.stops.length} conquered!`}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Standings */}
      <section className="section">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow">LIVE LEADERBOARD</span>
              <h2>The Standings</h2>
            </div>
            <div className="sync-chip">
              <span className="sync-dot" />
              <span>Live</span>
            </div>
          </div>

          {stats.ratedList.length === 0 ? (
            <div className="box lb-empty">
              <div>
                <h3>First plate incoming.</h3>
                <p>
                  No stops scored yet. Tap Stop #1 below to log your crew&apos;s first rating and
                  kick off the standings.
                </p>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  setRateTarget({
                    stopId: crawl.stops[0]?.id || null,
                    reviewerId: crawl.crew[0]?.id || null,
                  })
                }
              >
                Rate Stop #1
              </button>
            </div>
          ) : (
            <div className="lb-list">
              {stats.ratedList.map((item, idx) => (
                <div
                  key={item.stop.id}
                  className={`box lb-row ${idx === 0 ? 'rank-1' : ''}`}
                  onClick={() =>
                    setRateTarget({
                      stopId: item.stop.id,
                      reviewerId: crawl.crew[0]?.id || null,
                    })
                  }
                >
                  <div className="lb-rank mono">
                    {idx === 0 ? <Trophy size={16} /> : `#${idx + 1}`}
                  </div>
                  <div className="lb-info">
                    <div className="lb-name">{item.stop.name}</div>
                    <div className="lb-sub">
                      {item.stop.order} · {item.stop.neighborhood}
                    </div>
                  </div>
                  <div className="lb-splits">
                    {crawl.crew.map((member) => {
                      const r = item.stop.ratings[member.id];
                      if (!r) return null;
                      return (
                        <span key={member.id} className="split-pill">
                          <span className="swatch" style={{ background: member.color }} />
                          {member.name} {r.score10.toFixed(1)}
                        </span>
                      );
                    })}
                  </div>
                  <div className="lb-total mono">{item.avg.toFixed(1)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Stop Timeline */}
      <section className="section section-alt">
        <div className="wrap">
          <div className="sec-head">
            <div>
              <span className="eyebrow">THE ROUTE</span>
              <h2>{crawl.stops.length}-Stop Itinerary</h2>
            </div>
          </div>

          <RouteTweakerBar
            accent="warm"
            placeholder={`Try "I don't like ${crawl.stops[0]?.name || 'Stop 1'}", "${crawl.stops[1]?.name || 'Stop 2'} is too far", or "add one more"`}
            suggestions={[
              `Swap #${Math.min(2, crawl.stops.length)}`,
              'Too far, tighten walk',
              'Add one more stop',
              'Cut last stop',
            ]}
            onSubmitPrompt={(prompt) => {
              const res = tweakFoodCrawl(crawl, prompt);
              onUpdateCrawl(res.updated);
              onToast('Updated crawl route!');
              return res.reply;
            }}
          />

          <div className="stops-timeline">
            {crawl.stops.map((stop) => {
              const ratingVals = Object.values(stop.ratings);
              const avg =
                ratingVals.length > 0
                  ? ratingVals.reduce((s, r) => s + r.score10, 0) / ratingVals.length
                  : null;

              return (
                <React.Fragment key={stop.id}>
                  <article className="box stop-card">
                    <div className="stop-card-head">
                      <div className="stop-num-wrap">
                        <span className="stop-num mono">#{stop.number}</span>
                        <span className="stop-time mono">
                          <Clock size={12} /> {stop.time}
                        </span>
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
                          title="Meh: swap this spot for another"
                          onClick={() => {
                            const res = swapFoodStop(crawl, stop.id);
                            onUpdateCrawl(res.updated);
                            onToast(`Swapped ${res.oldName} -> ${res.newName}`);
                          }}
                        >
                          <RefreshCw size={13} />
                          <span>Meh · Swap</span>
                        </button>
                        <button
                          type="button"
                          className="btn small"
                          onClick={() =>
                            setRateTarget({
                              stopId: stop.id,
                              reviewerId: crawl.crew[0]?.id || null,
                            })
                          }
                        >
                          {ratingVals.length > 0 ? 'Update Score' : 'Rate Stop'}
                        </button>
                      </div>
                    </div>

                    <div className="stop-order-box">
                      <span className="order-tag">MUST ORDER</span>
                      <strong>{stop.order}</strong>
                    </div>
                    <p className="stop-vibe">{stop.vibeNote}</p>

                    <div className="ratings-grid">
                      {crawl.crew.map((member) => {
                        const r = stop.ratings[member.id];
                        if (!r) {
                          return (
                            <div key={member.id} className="rev-card waiting">
                              <span>
                                <strong>{member.name}</strong> hasn&apos;t scored yet
                              </span>
                              <button
                                type="button"
                                className="btn small ghost"
                                onClick={() =>
                                  setRateTarget({ stopId: stop.id, reviewerId: member.id })
                                }
                              >
                                Rate
                              </button>
                            </div>
                          );
                        }
                        return (
                          <div key={member.id} className="rev-card">
                            <div className="rev-head">
                              <span className="rev-name">
                                <span className="swatch" style={{ background: member.color }} />
                                {member.name}
                              </span>
                              <span className="mono rev-score">
                                {r.score10.toFixed(1)}
                                <small>
                                  ({r.raw.toFixed(1)}/{r.maxPossible})
                                </small>
                              </span>
                            </div>
                            {r.notes && <p className="rev-note">&ldquo;{r.notes}&rdquo;</p>}
                            {r.photoDataUrl && (
                              <img src={r.photoDataUrl} alt={stop.name} className="rev-photo" />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>

                  {stop.transitToNext && stop.transitToNext.length > 0 && (
                    <div className="transit-leg">
                      {stop.transitToNext.map((leg, i) => (
                        <span key={i} className="transit-pill">
                          {leg.mode === 'transit' ? (
                            <>
                              <span className="mta-bullet">{leg.line || 'T'}</span>
                              <TrainFront size={13} />
                            </>
                          ) : (
                            <Footprints size={13} />
                          )}
                          <span>{leg.text}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </section>

      <PlannerModal
        isOpen={plannerOpen}
        onClose={() => setPlannerOpen(false)}
        onCreated={(newCrawl) => {
          onCreateCrawl(newCrawl);
          onToast(`Planned ${newCrawl.title} (${newCrawl.stops.length} stops)!`);
        }}
      />

      <RateModal
        isOpen={rateTarget !== null}
        crawl={crawl}
        initialStopId={rateTarget?.stopId ?? null}
        initialReviewerId={rateTarget?.reviewerId ?? null}
        onClose={() => setRateTarget(null)}
        onSaveRating={(stopId, rating) => {
          onSaveRating(crawl.id, stopId, rating);
          onToast(`Saved ${rating.score10.toFixed(1)} / 10!`);
        }}
      />
    </div>
  );
};
