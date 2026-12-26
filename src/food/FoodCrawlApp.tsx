import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Star,
  MapPin,
  Clock,
  Trophy,
} from 'lucide-react';
import type { FoodCrawl, StopRating } from './types';
import { RouteTweakerBar } from '../components/RouteTweakerBar';
import { buildGoogleMapsUrl, hasLiveAiConfigured, tweakRouteWithGemini, type AiChatTurn } from '../services/geminiPlanner';
import { TransitLeg } from '../components/TransitLeg';
import { CrawlRouteMap } from '../components/CrawlRouteMap';
import { tweakFoodCrawl } from './planner';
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
  onCreateCrawl,
  onUpdateCrawl,
  onSaveRating,
  onBackHome,
  onToast,
}) => {
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [tweakHistory, setTweakHistory] = useState<AiChatTurn[]>([]);
  const [standingsView, setStandingsView] = useState<string>('all');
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

  const activeReviewer =
    standingsView === 'all'
      ? null
      : crawl.crew.find((m) => m.id === standingsView) || null;

  const displayedStandings = useMemo(() => {
    if (!activeReviewer) {
      return stats.ratedList.map((item, idx) => ({
        stop: item.stop,
        displayScore: item.avg,
        groupAvg: item.avg,
        groupRank: idx + 1,
        personalRating: null as StopRating | null,
      }));
    }
    const groupRankById = new Map<string, { rank: number; avg: number }>();
    stats.ratedList.forEach((item, idx) => {
      groupRankById.set(item.stop.id, { rank: idx + 1, avg: item.avg });
    });
    return crawl.stops
      .map((stop) => {
        const personal = stop.ratings[activeReviewer.id];
        if (!personal) return null;
        const grp = groupRankById.get(stop.id);
        return {
          stop,
          displayScore: personal.score10,
          groupAvg: grp?.avg ?? personal.score10,
          groupRank: grp?.rank ?? 1,
          personalRating: personal,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.displayScore - a.displayScore);
  }, [activeReviewer, crawl.stops, stats.ratedList]);

  return (
    <div className="food-shell fade-in">
      {/* Sticky Topbar */}
      <header className="topbar solid">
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
            <span className="game-nav-title">Two Bites</span>
          </div>

          <button
            type="button"
            className="game-nav-action"
            onClick={() =>
              setRateTarget({
                stopId: stats.nextStop?.id || crawl.stops[0]?.id || null,
                reviewerId: crawl.crew[0]?.id || null,
              })
            }
          >
            <Star size={13} strokeWidth={2.5} />
            <span>Rate</span>
          </button>
        </div>
      </header>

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
              <Star size={17} />
              <span>Rate Next Stop</span>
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
            <div className="lb-filter-wrap">
              <select
                aria-label="Filter standings by reviewer"
                className="lb-view-select"
                value={activeReviewer ? activeReviewer.id : 'all'}
                onChange={(e) => setStandingsView(e.target.value)}
              >
                <option value="all">Everyone (Avg)</option>
                {crawl.crew.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name}&apos;s Ranks
                  </option>
                ))}
              </select>
            </div>
          </div>

          {displayedStandings.length === 0 ? (
            <div className="box lb-empty">
              <div>
                <h3>
                  {activeReviewer
                    ? `${activeReviewer.name} hasn't scored yet.`
                    : 'First plate incoming.'}
                </h3>
                <p>
                  {activeReviewer
                    ? `Log ${activeReviewer.name}'s first rating to see their personal rankings.`
                    : "No stops scored yet. Tap Stop #1 below to log your crew's first rating and kick off the standings."}
                </p>
              </div>
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  setRateTarget({
                    stopId: crawl.stops[0]?.id || null,
                    reviewerId: activeReviewer?.id || crawl.crew[0]?.id || null,
                  })
                }
              >
                {activeReviewer ? `Rate as ${activeReviewer.name}` : 'Rate Stop #1'}
              </button>
            </div>
          ) : (
            <div className="lb-list">
              {displayedStandings.map((item, idx) => (
                <div
                  key={item.stop.id}
                  className={`box lb-row ${idx === 0 ? 'rank-1' : ''}`}
                  onClick={() =>
                    setRateTarget({
                      stopId: item.stop.id,
                      reviewerId: activeReviewer?.id || crawl.crew[0]?.id || null,
                    })
                  }
                >
                  <div className="lb-rank mono">
                    {idx === 0 ? <Trophy size={16} /> : `#${idx + 1}`}
                  </div>
                  <div className="lb-info">
                    <div className="lb-name">{item.stop.name}</div>
                    <div className="lb-sub">
                      {item.personalRating?.actualDish || item.stop.order} · {item.stop.neighborhood}
                    </div>
                  </div>
                  <div className="lb-splits">
                    {activeReviewer ? (
                      <span className="split-pill">
                        <span className="swatch" style={{ background: activeReviewer.color }} />
                        Group avg {item.groupAvg.toFixed(1)} · #{item.groupRank} overall
                      </span>
                    ) : (
                      crawl.crew.map((member) => {
                        const r = item.stop.ratings[member.id];
                        if (!r) return null;
                        return (
                          <span key={member.id} className="split-pill">
                            <span className="swatch" style={{ background: member.color }} />
                            {member.name} {r.score10.toFixed(1)}
                          </span>
                        );
                      })
                    )}
                  </div>
                  <div className="lb-total mono">{item.displayScore.toFixed(1)}</div>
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
            onSubmitPrompt={async (prompt) => {
              if (hasLiveAiConfigured()) {
                try {
                  const aiRes = await tweakRouteWithGemini({
                    game: 'food',
                    category: crawl.cuisine || 'Food',
                    area: crawl.city || 'NYC',
                    currentStops: crawl.stops.map((s) => ({
                      name: s.name,
                      address: s.address,
                      neighborhood: s.neighborhood,
                      order: s.order,
                    })),
                    instruction: prompt,
                    history: tweakHistory,
                  });
                  if (aiRes && aiRes.stops?.length) {
                    const summary = aiRes.stops.map((s, i) => `${i + 1}. ${s.name} (${s.neighborhood})`).join('\n');
                    setTweakHistory((prev) => [
                      ...prev.slice(-10),
                      { role: 'user', text: prompt },
                      { role: 'model', text: `${aiRes.reply || 'Updated.'}\n${summary}` },
                    ]);
                    const nextStops = aiRes.stops.map((s, idx) => {
                      const prev = crawl.stops.find((p) => p.name.toLowerCase() === s.name.toLowerCase());
                      return {
                        id: prev?.id || `stop_${Date.now()}_${idx}`,
                        number: idx + 1,
                        time: prev?.time || `${5 + Math.floor(idx * 0.7)}:${idx % 2 === 0 ? '00' : '30'} PM`,
                        name: s.name,
                        neighborhood: s.neighborhood || crawl.city,
                        address: (s.address || '').trim() || prev?.address || '',
                        ...(typeof s.lat === 'number' && typeof s.lng === 'number'
                          ? { lat: s.lat, lng: s.lng }
                          : prev?.lat != null && prev?.lng != null
                          ? { lat: prev.lat, lng: prev.lng }
                          : {}),
                        order: s.order,
                        vibeNote: prev?.vibeNote || '',
                        transitToNext:
                          idx < aiRes.stops.length - 1
                            ? [{ mode: 'walk' as const, text: `${Math.max(2, s.walkToNextMins || 6)} min walk` }]
                            : [],
                        ratings: prev?.ratings || {},
                      };
                    });
                    onUpdateCrawl({ ...crawl, stops: nextStops });
                    onToast('Updated crawl route!');
                    return aiRes.reply || 'Updated route.';
                  }
                } catch {
                  // fallback below
                }
              }
              const res = tweakFoodCrawl(crawl, prompt);
              onUpdateCrawl(res.updated);
              onToast('Updated crawl route!');
              return res.reply;
            }}
          />

          <CrawlRouteMap
            theme="food"
            city={crawl.city}
            actionLabel="Rate Stop"
            stops={crawl.stops.map((s) => {
              const vals = Object.values(s.ratings);
              const avg = vals.length ? vals.reduce((sum, r) => sum + r.score10, 0) / vals.length : null;
              return {
                id: s.id,
                number: s.number,
                name: s.name,
                address: s.address,
                neighborhood: s.neighborhood,
                subtitle: `Rec: ${s.order}`,
                badgeText: avg !== null ? avg.toFixed(1) : undefined,
                isCompleted: vals.length > 0,
                lat: s.lat,
                lng: s.lng,
              };
            })}
            onStopAction={(stopId) =>
              setRateTarget({
                stopId,
                reviewerId: activeReviewer?.id || crawl.crew[0]?.id || null,
              })
            }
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
                        <a
                          className="maps-stealth"
                          href={buildGoogleMapsUrl(stop.name, stop.address, stop.neighborhood, crawl.city)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${stop.name} in Google Maps`}
                        >
                          <h3>{stop.name}</h3>
                          <p className="stop-meta">
                            <MapPin size={13} />{' '}
                            {stop.address
                              ? `${stop.address} · ${stop.neighborhood}`
                              : stop.neighborhood}
                          </p>
                        </a>
                      </div>
                      <div className="stop-card-actions">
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
                      <span className="order-tag">RECOMMENDED</span>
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
                            {r.actualDish && (
                              <p className="rev-actual-dish">
                                <span>Got:</span> {r.actualDish}
                              </p>
                            )}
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
                    <TransitLeg legs={stop.transitToNext} />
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
