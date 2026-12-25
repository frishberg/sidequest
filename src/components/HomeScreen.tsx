import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  Utensils,
  Lock,
  Unlock,
  Flag,
  Fish,
  KeyRound,
  MoreHorizontal,
  Share2,
  RotateCcw,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import type { HistoryEntry } from '../utils/historyStore';
import type { FoodCrawl } from '../food/types';
import type { PalshiNight } from '../palshi/types';
import type { PubGolfCourse } from '../golf/types';
import type { GemCrawl } from '../gems/types';
import type { SushiSession } from '../sushi/types';
import type { SidequestUser } from '../services/userIdentity';
import { hasLiveAiConfigured } from '../services/geminiPlanner';

interface HomeScreenProps {
  view: 'home' | 'history';
  user?: SidequestUser | null;
  onOpenAccount?: () => void;
  onSelectHome: () => void;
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
  view,
  user,
  onOpenAccount,
  onSelectHome,
  onOpenFood,
  onOpenPalshi,
  onOpenGolf,
  onOpenSushi,
  onQuickJoin,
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

  return (
    <div className="home-shell fade-in">
      <header className="home-topbar">
        <div className="wrap home-nav">
          <button
            type="button"
            className="sq-brand"
            onClick={onSelectHome}
            style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer' }}
            aria-label="Go to Sidequest Home"
          >
            <span className="sq-logo-mark" aria-hidden="true">
              <svg viewBox="0 0 64 64" width="21" height="21" fill="none">
                <path
                  d="M20 52V13"
                  stroke="currentColor"
                  strokeOpacity="0.3"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <path
                  d="M20 52C20 33 44 34 44 17"
                  stroke="currentColor"
                  strokeWidth="6"
                  strokeLinecap="round"
                />
                <circle cx="44" cy="14" r="5" fill="currentColor" />
              </svg>
            </span>
            <span className="sq-brand-name">sidequest</span>
          </button>
          <div className="home-nav-actions">
            <button type="button" className="home-join-pill" onClick={onQuickJoin}>
              <KeyRound size={12} strokeWidth={2.4} />
              <span>Join</span>
            </button>
            {onOpenAccount && (
              <button
                type="button"
                className="home-account-pill"
                onClick={onOpenAccount}
                aria-label="Account and Gemini API settings"
                data-testid="open-account-sheet"
              >
                <span className="home-account-initial">
                  {(user?.firstName || 'G').slice(0, 1).toUpperCase()}
                </span>
                {hasLiveAiConfigured() && <span className="home-ai-dot" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>
      </header>

      <main
        key={view}
        className={`wrap home-main ${view === 'history' ? 'tab-glide-left' : 'tab-glide-right'}`}
      >
        {view === 'home' ? (
          <>
            <section className="home-hero">
              {user && <span className="home-greeting-tag">hey, {user.firstName}</span>}
              <h1 className="home-title">What&apos;s the move tonight?</h1>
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
            <div className="launcher-inline-head">
              <h2>Two Bites</h2>
              <div className="launcher-icon-tile food-tile" aria-hidden="true">
                <Utensils size={19} strokeWidth={2.3} />
              </div>
            </div>
            <p className="launcher-desc">Plan a neighborhood food route and rate every stop together.</p>
          </button>

          {/* App 2: Palshi */}
          <button
            type="button"
            className="k-box launcher-card launcher-palshi"
            onClick={onOpenPalshi}
            data-testid="launch-palshi"
          >
            <div className="launcher-inline-head">
              <h2>Palshi</h2>
              <div className="launcher-icon-tile palshi-tile" aria-hidden="true">
                <TrendingUp size={19} strokeWidth={2.5} />
              </div>
            </div>
            <p className="launcher-desc">Live YES/NO bets on the events of the night, hidden from the subject.</p>
          </button>

          {/* App 3: Pub Golf */}
          <button
            type="button"
            className="box launcher-card launcher-golf"
            onClick={onOpenGolf}
            data-testid="launch-pub-golf"
          >
            <div className="launcher-inline-head">
              <h2>Pub Golf</h2>
              <div className="launcher-icon-tile golf-tile" aria-hidden="true">
                <Flag size={18} strokeWidth={2.4} />
              </div>
            </div>
            <p className="launcher-desc">Bar crawl scorecard with pars, penalties, and house rules.</p>
          </button>

          {/* App 4: Roll Call (AYCE Sushi) — Hidden Gems archived in code for now */}
          <button
            type="button"
            className="box launcher-card launcher-sushi"
            onClick={onOpenSushi}
            data-testid="launch-sushi"
          >
            <div className="launcher-inline-head">
              <h2>Roll Call</h2>
              <div className="launcher-icon-tile sushi-tile" aria-hidden="true">
                <Fish size={19} strokeWidth={2.3} />
              </div>
            </div>
            <p className="launcher-desc">All-you-can-eat sushi tally with a fullscreen table counter.</p>
          </button>
            </section>
          </>
        ) : (
          <section id="game-history" className="history-page fade-in" aria-label="Game History">
            <section className="home-hero">
              <h1 className="home-title">Game History</h1>
              <p className="home-lede">
                {history.length === 0
                  ? 'No games played yet.'
                  : `${history.length} recent ${history.length === 1 ? 'session' : 'sessions'}. Tap any game to reopen.`}
              </p>
            </section>

            <div className="history-list">
              {history.map((entry, idx) => {
                const isHost = entry.isHost !== false;
                const isMenuOpen = openMenuId === entry.id;
                const isArmedUnlock = armedUnlockId === entry.id;
                const isArmedDelete = armedDeleteId === entry.id;
                const isRenaming = renamingId === entry.id;
                const openUpward = idx >= 2 && idx >= history.length - 2;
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
        )}
      </main>
    </div>
  );
};
