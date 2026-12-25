import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Sparkles,
  TrendingUp,
  Utensils,
  Lock,
  Unlock,
  Flag,
  Fish,
  KeyRound,
  History,
  MoreHorizontal,
  Share2,
  RotateCcw,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { DevinBadge } from './DevinBadge';
import type { HistoryEntry } from '../utils/historyStore';
import type { FoodCrawl } from '../food/types';
import { WAGER_MODES } from '../palshi/types';
import type { PalshiNight } from '../palshi/types';
import { ACTIVITY_MODES } from '../golf/types';
import type { PubGolfCourse } from '../golf/types';
import type { GemCrawl } from '../gems/types';
import type { SushiSession } from '../sushi/types';

interface HomeScreenProps {
  onOpenFood: () => void;
  onOpenPalshi: () => void;
  onOpenGolf: () => void;
  onOpenGems: () => void;
  onOpenSushi: () => void;
  onQuickJoin: () => void;
  activeCrawl: FoodCrawl;
  palshiNight: PalshiNight;
  golfCourse: PubGolfCourse;
  gemCrawl: GemCrawl;
  sushiSession: SushiSession;
  history: HistoryEntry[];
  onOpenHistoryGame: (entry: HistoryEntry) => void;
  onToggleImmortalize: (entryId: string) => void;
  onRenameHistory: (entryId: string, newTitle: string) => void;
  onDeleteHistory: (entryId: string) => void;
  onShareHistory: (entry: HistoryEntry) => void;
  onPlayAgainHistory: (entry: HistoryEntry) => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenFood,
  onOpenPalshi,
  onOpenGolf,
  onOpenSushi,
  onQuickJoin,
  activeCrawl,
  palshiNight,
  golfCourse,
  sushiSession,
  history,
  onOpenHistoryGame,
  onToggleImmortalize,
  onRenameHistory,
  onDeleteHistory,
  onShareHistory,
  onPlayAgainHistory,
}) => {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [armedUnlockId, setArmedUnlockId] = useState<string | null>(null);
  const [armedDeleteId, setArmedDeleteId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  useEffect(() => {
    if (!openMenuId) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('.history-menu-wrap')) return;
      setOpenMenuId(null);
      setArmedUnlockId(null);
      setArmedDeleteId(null);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [openMenuId]);
  const ratedStops = activeCrawl.stops.filter((s) => Object.keys(s.ratings).length > 0).length;
  const openMarkets = palshiNight.markets.filter((m) => !m.resolvedOutcome).length;
  const wagerMeta = WAGER_MODES[palshiNight.wagerMode];
  const golfMode = ACTIVITY_MODES[golfCourse.activityMode];
  const sushiTotal = sushiSession.players.reduce((s, p) => s + p.count, 0);
  const sushiLeader = [...sushiSession.players].sort((a, b) => b.count - a.count)[0];

  return (
    <div className="home-shell fade-in">
      <header className="home-topbar">
        <div className="wrap home-nav">
          <div className="sq-brand">
            <span className="sq-logo-mark" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="22" height="22" fill="none">
                <path
                  d="M22 50V14"
                  stroke="#FFFFFF"
                  strokeOpacity="0.4"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <path
                  d="M22 50V44C22 33 30 28 42 24"
                  stroke="#FFFFFF"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                />
                <circle cx="45" cy="22" r="5.5" fill="#FFFFFF" />
              </svg>
            </span>
            <span className="sq-brand-name">Sidequest</span>
          </div>
          <div className="home-nav-actions">
            <DevinBadge variant="warm" />
            <button type="button" className="home-join-pill" onClick={onQuickJoin}>
              <KeyRound size={12} strokeWidth={2.4} />
              <span>Join</span>
            </button>
          </div>
        </div>
      </header>

      <main className="wrap home-main">
        <section className="home-hero">
          <h1 className="home-title">
            What&apos;s the <em>move</em> tonight?
          </h1>
          <p className="home-lede">Pick a game and send the room code.</p>
        </section>

        <section className="app-launcher-grid" aria-label="Choose an activity">
          {/* App 1: Food Crawl */}
          <button
            type="button"
            className="box launcher-card launcher-food"
            onClick={onOpenFood}
            data-testid="launch-food-crawl"
          >
            <div className="launcher-card-top">
              <div className="launcher-icon-tile food-tile">
                <Utensils size={26} strokeWidth={2.4} />
              </div>
              <span className="launcher-pill food-pill">
                <Sparkles size={13} />
                AI Crawl Planner
              </span>
            </div>

            <div className="launcher-body">
              <div className="launcher-eyebrow">FOOD DAY &amp; TASTING TRACKER</div>
              <h2>Food Crawl</h2>
              <p>AI-planned food crawls with weighted tasting scores.</p>
            </div>

            <div className="launcher-preview-strip food-strip">
              <div className="preview-stat">
                <span className="preview-label">Active Crawl</span>
                <strong>{activeCrawl.title}</strong>
              </div>
              <div className="preview-stat">
                <span className="preview-label">Progress</span>
                <strong className="mono">
                  {ratedStops} / {activeCrawl.stops.length} stops
                </strong>
              </div>
            </div>

            <div className="launcher-cta-row">
              <span className="launcher-cta-text">Open Food Crawl</span>
              <span className="launcher-arrow">
                <ArrowRight size={18} strokeWidth={2.6} />
              </span>
            </div>
          </button>

          {/* App 2: Palshi */}
          <button
            type="button"
            className="k-box launcher-card launcher-palshi"
            onClick={onOpenPalshi}
            data-testid="launch-palshi"
          >
            <div className="launcher-card-top">
              <div className="launcher-icon-tile palshi-tile">
                <TrendingUp size={26} strokeWidth={2.6} />
              </div>
              <span className="launcher-pill palshi-pill">
                <Lock size={12} />
                Hidden-Subject Bets
              </span>
            </div>

            <div className="launcher-body">
              <div className="launcher-eyebrow palshi-eyebrow">FRIEND PREDICTION EXCHANGE</div>
              <h2>Palshi</h2>
              <p>Live YES/NO bets about your pals, hidden from the subject.</p>
            </div>

            <div className="launcher-preview-strip palshi-strip">
              <div className="preview-stat">
                <span className="preview-label">Tonight&apos;s Floor</span>
                <strong>{palshiNight.title}</strong>
              </div>
              <div className="preview-stat">
                <span className="preview-label">Open Markets</span>
                <strong className="mono">
                  {openMarkets} live · {wagerMeta.label}
                </strong>
              </div>
            </div>

            <div className="launcher-cta-row palshi-cta-row">
              <span className="launcher-cta-text">Enter Palshi Floor</span>
              <span className="launcher-arrow palshi-arrow">
                <ArrowRight size={18} strokeWidth={2.6} />
              </span>
            </div>
          </button>

          {/* App 3: Pub Golf */}
          <button
            type="button"
            className="box launcher-card launcher-golf"
            onClick={onOpenGolf}
            data-testid="launch-pub-golf"
          >
            <div className="launcher-card-top">
              <div className="launcher-icon-tile golf-tile">
                <Flag size={25} strokeWidth={2.5} />
              </div>
              <span className="launcher-pill golf-pill-tag">
                AI Bar Route
              </span>
            </div>

            <div className="launcher-body">
              <div className="launcher-eyebrow golf-eyebrow">BAR CRAWL SCORECARD</div>
              <h2>Pub Golf</h2>
              <p>AI-planned bar golf scorecard with pars, penalties, and rule modes.</p>
            </div>

            <div className="launcher-preview-strip golf-strip">
              <div className="preview-stat">
                <span className="preview-label">Active Course</span>
                <strong>{golfCourse.title}</strong>
              </div>
              <div className="preview-stat">
                <span className="preview-label">Holes &amp; Rules</span>
                <strong className="mono">
                  {golfCourse.holes.length} holes · {golfMode.shortLabel}
                </strong>
              </div>
            </div>

            <div className="launcher-cta-row">
              <span className="launcher-cta-text">Tee Off Pub Golf</span>
              <span className="launcher-arrow golf-arrow">
                <ArrowRight size={18} strokeWidth={2.6} />
              </span>
            </div>
          </button>

          {/* App 4: Roll Call (AYCE Sushi) — Hidden Gems archived in code for now */}
          <button
            type="button"
            className="box launcher-card launcher-sushi"
            onClick={onOpenSushi}
            data-testid="launch-sushi"
          >
            <div className="launcher-card-top">
              <div className="launcher-icon-tile sushi-tile">
                <Fish size={25} strokeWidth={2.4} />
              </div>
              <span className="launcher-pill sushi-pill-tag">
                AYCE Tally
              </span>
            </div>

            <div className="launcher-body">
              <div className="launcher-eyebrow sushi-eyebrow">ALL-YOU-CAN-EAT SUSHI</div>
              <h2>Roll Call</h2>
              <p>Live table tally with a giant fullscreen +/- piece counter.</p>
            </div>

            <div className="launcher-preview-strip sushi-strip">
              <div className="preview-stat">
                <span className="preview-label">Table Total</span>
                <strong className="mono">
                  {sushiTotal} {sushiSession.unit}
                </strong>
              </div>
              <div className="preview-stat">
                <span className="preview-label">Leading</span>
                <strong className="mono">
                  {sushiLeader ? `${sushiLeader.name} (${sushiLeader.count})` : '—'}
                </strong>
              </div>
            </div>

            <div className="launcher-cta-row">
              <span className="launcher-cta-text">Start Roll Call</span>
              <span className="launcher-arrow sushi-arrow">
                <ArrowRight size={18} strokeWidth={2.6} />
              </span>
            </div>
          </button>
        </section>

        {/* Game History with three-dot overflow menu */}
        <section id="game-history" className="history-section" aria-label="Game History">
          <div className="history-head">
            <div className="history-title-wrap">
              <History size={16} />
              <strong>Game History</strong>
            </div>
            <span className="history-sub mono">{history.length} recent</span>
          </div>

          <div className="history-list">
            {history.map((entry) => {
              const isHost = entry.isHost !== false;
              const isMenuOpen = openMenuId === entry.id;
              const isArmedUnlock = armedUnlockId === entry.id;
              const isArmedDelete = armedDeleteId === entry.id;
              const isRenaming = renamingId === entry.id;
              const openUpward = true;
              const GameIcon =
                entry.game === 'food'
                  ? Utensils
                  : entry.game === 'palshi'
                    ? TrendingUp
                    : entry.game === 'golf'
                      ? Flag
                      : Fish;
              return (
                <div
                  key={entry.id}
                  className={`history-row ${entry.immortalized ? 'is-immortalized' : ''} ${
                    isMenuOpen ? 'is-menu-open' : ''
                  }`}
                >
                  {isRenaming ? (
                    <form
                      className="history-rename-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        onRenameHistory(entry.id, renameDraft);
                        setRenamingId(null);
                      }}
                    >
                      <input
                        type="text"
                        className="history-rename-input"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        autoFocus
                      />
                      <button type="submit" className="history-rename-btn is-save" aria-label="Save name">
                        <Check size={14} strokeWidth={2.5} />
                      </button>
                      <button
                        type="button"
                        className="history-rename-btn"
                        aria-label="Cancel rename"
                        onClick={() => setRenamingId(null)}
                      >
                        <X size={14} strokeWidth={2.5} />
                      </button>
                    </form>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="history-main-btn"
                        onClick={() => onOpenHistoryGame(entry)}
                      >
                        <span className={`history-icon history-icon-${entry.game}`}>
                          <GameIcon size={15} strokeWidth={2.5} />
                        </span>
                        <div className="history-info">
                          <div className="history-name-line">
                            <strong>{entry.title}</strong>
                            {entry.immortalized && (
                              <span className="immortal-pill mono">
                                <Lock size={9} /> LOCKED
                              </span>
                            )}
                          </div>
                          <span className="history-meta mono">
                            {entry.dateLabel} · {entry.summaryStat}
                            {!isHost && entry.hostName ? ` · Host: ${entry.hostName}` : ''}
                          </span>
                        </div>
                      </button>

                      <div className="history-menu-wrap">
                        <button
                          type="button"
                          className={`history-dots-btn ${isMenuOpen ? 'is-open' : ''}`}
                          aria-label={`More options for ${entry.title}`}
                          aria-expanded={isMenuOpen}
                          onClick={(e) => {
                            e.stopPropagation();
                            setArmedUnlockId(null);
                            setArmedDeleteId(null);
                            setOpenMenuId((curr) => (curr === entry.id ? null : entry.id));
                          }}
                        >
                          <MoreHorizontal size={17} strokeWidth={2.2} />
                        </button>

                        {isMenuOpen && (
                          <div
                            className={`history-popover ${openUpward ? 'opens-up' : ''}`}
                            role="menu"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              className="history-menu-item"
                              onClick={() => {
                                onShareHistory(entry);
                                setOpenMenuId(null);
                              }}
                            >
                              <Share2 size={14} />
                              <span>Share Recap</span>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              className="history-menu-item"
                              onClick={() => {
                                onPlayAgainHistory(entry);
                                setOpenMenuId(null);
                              }}
                            >
                              <RotateCcw size={14} />
                              <span>Play Again</span>
                            </button>

                            {isHost && (
                              <>
                                <div className="history-menu-divider" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  className="history-menu-item"
                                  onClick={() => {
                                    setRenameDraft(entry.title);
                                    setRenamingId(entry.id);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  <Pencil size={14} />
                                  <span>Rename</span>
                                </button>

                                <button
                                  type="button"
                                  role="menuitem"
                                  className={`history-menu-item ${isArmedUnlock ? 'is-armed' : ''}`}
                                  onClick={() => {
                                    if (entry.immortalized && !isArmedUnlock) {
                                      setArmedUnlockId(entry.id);
                                      return;
                                    }
                                    setArmedUnlockId(null);
                                    onToggleImmortalize(entry.id);
                                    setOpenMenuId(null);
                                  }}
                                >
                                  {entry.immortalized ? (
                                    <>
                                      <Unlock size={14} />
                                      <span>{isArmedUnlock ? 'Confirm Unlock?' : 'Unimmortalize'}</span>
                                    </>
                                  ) : (
                                    <>
                                      <Lock size={14} />
                                      <span>Immortalize</span>
                                    </>
                                  )}
                                </button>
                              </>
                            )}

                            <div className="history-menu-divider" />
                            <button
                              type="button"
                              role="menuitem"
                              className={`history-menu-item is-danger ${isArmedDelete ? 'is-armed-danger' : ''}`}
                              onClick={() => {
                                if (!isArmedDelete) {
                                  setArmedDeleteId(entry.id);
                                  return;
                                }
                                setArmedDeleteId(null);
                                setOpenMenuId(null);
                                onDeleteHistory(entry.id);
                              }}
                            >
                              <Trash2 size={14} />
                              <span>
                                {isArmedDelete
                                  ? isHost
                                    ? 'Confirm Delete?'
                                    : 'Confirm Remove?'
                                  : isHost
                                    ? 'Delete'
                                    : 'Remove'}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
