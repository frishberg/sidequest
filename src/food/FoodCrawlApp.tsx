import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  MapPin,
  Clock,
  Star,
  Trophy,
} from 'lucide-react';
import type { FoodCrawl, StopRating } from './types';
import { RouteTweakerBar } from '../components/RouteTweakerBar';
import { buildGoogleMapsUrl, hasLiveAiConfigured, tweakRouteWithGemini, type AiChatTurn } from '../services/geminiPlanner';
import { TransitLeg } from '../components/TransitLeg';
import { CrawlRouteMap } from '../components/RouteMap';
import { tweakFoodCrawl } from './planner';
import { PlannerModal } from './PlannerModal';
import { RateModal, type RateModalHandle } from './RateModal';
import { chooseRouteTravelMode, formatRouteLeg } from '../hooks/routeLegMath.mjs';
import { useRouteLegs } from '../hooks/useRouteLegs';

interface FoodCrawlAppProps {
  crawls: FoodCrawl[];
  activeCrawlId: string;
  onSelectCrawl: (id: string) => void;
  onCreateCrawl: (crawl: FoodCrawl) => void;
  onUpdateCrawl: (crawl: FoodCrawl) => void;
  onSaveRating: (crawlId: string, stopId: string, rating: StopRating) => boolean | void;
  onBackHome: () => void;
  onToast: (msg: string) => void;
  liveMode?: boolean;
  livePlayerId?: string;
  livePlayerIsHost?: boolean;
  liveGuestIds?: string[];
  livePlayerCount?: number;
  readOnly?: boolean;
}

export const FoodCrawlApp: React.FC<FoodCrawlAppProps> = ({
  crawls,
  activeCrawlId,
  onCreateCrawl,
  onUpdateCrawl,
  onSaveRating,
  onBackHome,
  onToast,
  liveMode = false,
  livePlayerId,
  livePlayerIsHost = false,
  liveGuestIds = [],
  livePlayerCount = 0,
  readOnly = false,
}) => {
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [tweakHistory, setTweakHistory] = useState<AiChatTurn[]>([]);
  const [standingsView, setStandingsView] = useState<string>('all');
  const rateModalRef = useRef<RateModalHandle>(null);
  const ratePointerOpenedRef = useRef(false);

  const crawl = crawls.find((c) => c.id === activeCrawlId) || crawls[0];
  const routePoints = useMemo(
    () =>
      crawl.stops.map((stop) =>
        typeof stop.lat === 'number' && typeof stop.lng === 'number'
          ? { lat: stop.lat, lng: stop.lng }
          : null
      ),
    [crawl.stops]
  );
  const routeLegs = useRouteLegs(routePoints, crawl.travelMode || 'walk_transit');
  const nextUnratedStopId = crawl.stops.find((stop) => !Object.keys(stop.ratings).length)?.id || crawl.stops[0]?.id;
  const [mapSelection, setMapSelection] = useState<{ crawlId: string; stopId: string } | null>(null);
  const selectedMapStopId = mapSelection?.crawlId === crawl.id ? mapSelection.stopId : nextUnratedStopId;
  const canRate = !readOnly && (!liveMode || Boolean(livePlayerId));
  const allowedReviewerIds = liveMode
    ? livePlayerIsHost
      ? [livePlayerId, ...liveGuestIds].filter((id): id is string => Boolean(id))
      : livePlayerId ? [livePlayerId] : []
    : crawl.crew.map((member) => member.id);
  const openRating = (stopId: string | null, reviewerId?: string | null) => {
    if (!canRate) return;
    const targetStopId = stopId || crawl.stops[0]?.id;
    if (!targetStopId) return;
    rateModalRef.current?.open(
      targetStopId,
      liveMode ? livePlayerId || null : reviewerId || crawl.crew[0]?.id || null
    );
  };
  const beginRatePointer = (stopId: string | null) => {
    ratePointerOpenedRef.current = true;
    openRating(stopId);
  };
  const completeRateClick = (stopId: string | null) => {
    if (ratePointerOpenedRef.current) {
      ratePointerOpenedRef.current = false;
      return;
    }
    openRating(stopId);
  };
  const clearRatePointer = () => {
    window.setTimeout(() => {
      ratePointerOpenedRef.current = false;
    }, 0);
  };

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
    const avgScore =
      ratedList.length > 0
        ? ratedList.reduce((sum, item) => sum + item.avg, 0) / ratedList.length
        : null;
    const nextStop = crawl.stops.find((s) => Object.keys(s.ratings).length === 0) || null;

    return { ratedList, visitedStops, avgScore, nextStop };
  }, [crawl]);
  const currentStop = stats.nextStop;
  const currentStopIndex = currentStop
    ? crawl.stops.findIndex((stop) => stop.id === currentStop.id)
    : -1;
  const nextStop = currentStopIndex >= 0 ? crawl.stops[currentStopIndex + 1] || null : null;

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

          {liveMode && <span className="live-room-pill">Live · {livePlayerCount}</span>}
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
                <span className="crew-chip-name">{member.name}</span>
              </span>
            ))}
          </div>

          {canRate && <div className="hero-ctas">
            <button
              type="button"
              className="btn big"
              onPointerDown={() => beginRatePointer(stats.nextStop?.id || crawl.stops[0]?.id || null)}
              onPointerUp={clearRatePointer}
              onPointerCancel={clearRatePointer}
              onClick={() => completeRateClick(stats.nextStop?.id || crawl.stops[0]?.id || null)}
            >
              <Star size={17} />
              <span>Rate Next Stop</span>
            </button>
          </div>}

          {/* Summary Stat Strip */}
          <div className="stats-strip">
            <div className="box stat-card stat-leader">
              <span className="stat-label">
                {currentStop ? `Current #${currentStop.number}` : 'Current'}
              </span>
              <strong className="stat-val">
                {currentStop?.name || 'All stops rated'}
              </strong>
            </div>
            <div className="box stat-card">
              <span className="stat-label">Next Up</span>
              <strong className="stat-val">
                {currentStop
                  ? nextStop
                    ? `${nextStop.time} ${nextStop.name}`
                    : 'Last stop'
                  : 'All stops rated'}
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
                <h3>No scores yet</h3>
                <p>
                  {activeReviewer
                    ? `${activeReviewer.name}'s rankings will appear here after their first rating.`
                    : 'Rate a stop to start the leaderboard.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="lb-list">
              {displayedStandings.map((item, idx) => (
                <div
                  key={item.stop.id}
                  className={`box lb-row ${idx === 0 ? 'rank-1' : ''}`}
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

          {!readOnly && <RouteTweakerBar
            accent="warm"
            sheet
            placeholder="e.g. keep it walkable, cheaper spots, swap stop 3"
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
                    notes: crawl.notes || '',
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
                    onUpdateCrawl({
                      ...crawl,
                      travelMode: chooseRouteTravelMode(
                        aiRes.travelMode || crawl.travelMode,
                        nextStops.map((stop) =>
                          typeof stop.lat === 'number' && typeof stop.lng === 'number'
                            ? { lat: stop.lat, lng: stop.lng }
                            : null
                        )
                      ),
                      stops: nextStops,
                    });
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
          />}

          <CrawlRouteMap
            theme="food"
            city={crawl.city}
            travelMode={crawl.travelMode}
            selectedStopId={selectedMapStopId}
            onSelectedStopChange={(stopId) => setMapSelection({ crawlId: crawl.id, stopId })}
            stops={crawl.stops.map((s) => {
              const vals = Object.values(s.ratings);
              const avg = vals.length ? vals.reduce((sum, r) => sum + r.score10, 0) / vals.length : null;
              return {
                id: s.id,
                number: s.number,
                name: s.name,
                address: s.address,
                neighborhood: s.neighborhood,
                subtitle: `House rec: ${s.order}`,
                badgeText: avg !== null ? avg.toFixed(1) : undefined,
                isCompleted: vals.length > 0,
                lat: s.lat,
                lng: s.lng,
              };
            })}
          />

          <div className="stops-timeline">
            {crawl.stops.map((stop, idx) => {
              const routeLeg = routeLegs.legs[idx];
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
                          aria-label={`Open ${stop.name} in Maps`}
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
                      {canRate && <div className="stop-card-actions">
                        <button
                          type="button"
                          className="btn small"
                          onPointerDown={() => beginRatePointer(stop.id)}
                          onPointerUp={clearRatePointer}
                          onPointerCancel={clearRatePointer}
                          onClick={() => completeRateClick(stop.id)}
                        >
                          Rate Stop
                        </button>
                      </div>}
                    </div>

                    <div className="stop-order-box">
                      <span className="order-tag">House rec</span>
                      <span className="stop-order-text" title={stop.order}>{stop.order}</span>
                    </div>
                    <p className="stop-vibe">{stop.vibeNote}</p>

                    <div className="ratings-grid">
                      {crawl.crew.map((member) => {
                        const r = stop.ratings[member.id];
                        return (
                          <span key={member.id} className={`rating-status-chip ${r ? 'is-rated' : 'is-unrated'}`}>
                            <span className="swatch" style={{ background: r ? member.color : '#9ca3af' }} />
                            {member.name}{r ? ` ${r.score10.toFixed(1)}` : ''}
                          </span>
                        );
                      })}
                    </div>
                    <div className="rating-details-list">
                      {crawl.crew.map((member) => {
                        const rating = stop.ratings[member.id];
                        const actualDish = rating?.actualDish?.trim();
                        const note = rating?.notes?.trim();
                        if (!rating || (!actualDish && !note && !rating.photoDataUrl)) return null;
                        const detailText = [
                          actualDish ? `Got: ${actualDish}` : '',
                          note ? `“${note}”` : '',
                        ].filter(Boolean).join(' · ');
                        return (
                          <div key={member.id} className="rating-detail-row">
                            <span className="swatch" style={{ background: member.color }} />
                            <strong className="rating-detail-name">{member.name}</strong>
                            {detailText && <span className="rating-detail-text">{detailText}</span>}
                            {rating.photoDataUrl && (
                              <img
                                className="rating-detail-photo"
                                src={rating.photoDataUrl}
                                alt={`${member.name}'s dish`}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>

                  {idx < crawl.stops.length - 1 &&
                    (routeLeg ? (
                      <TransitLeg
                        legs={[{ mode: routeLeg.mode, text: formatRouteLeg(routeLeg) }]}
                      />
                    ) : !crawl.isAiPlanned && stop.transitToNext && stop.transitToNext.length > 0 ? (
                      <TransitLeg legs={stop.transitToNext} />
                    ) : null)}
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
        ref={rateModalRef}
        crawl={crawl}
        allowedReviewerIds={allowedReviewerIds}
        showReviewerSelect={!liveMode || (livePlayerIsHost && liveGuestIds.length > 0)}
        onSaveRating={(stopId, rating) => {
          const next = crawl.stops.find((stop) => stop.id !== stopId && !Object.keys(stop.ratings).length);
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => setMapSelection({ crawlId: crawl.id, stopId: next?.id || stopId }))
            )
          );
          if (onSaveRating(crawl.id, stopId, rating) !== false) {
            requestAnimationFrame(() => onToast(`Saved ${rating.score10.toFixed(1)}`));
          }
        }}
      />
    </div>
  );
};
