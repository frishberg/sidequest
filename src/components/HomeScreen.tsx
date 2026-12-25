import React from 'react';
import { ArrowRight, Sparkles, TrendingUp, Utensils, Lock, Compass, Camera, Flag, Wand2, Fish, Maximize2 } from 'lucide-react';
import { DevinBadge } from './DevinBadge';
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
  activeCrawl: FoodCrawl;
  palshiNight: PalshiNight;
  golfCourse: PubGolfCourse;
  gemCrawl: GemCrawl;
  sushiSession: SushiSession;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  onOpenFood,
  onOpenPalshi,
  onOpenGolf,
  onOpenGems,
  onOpenSushi,
  activeCrawl,
  palshiNight,
  golfCourse,
  gemCrawl,
  sushiSession,
}) => {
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
              <Compass size={20} strokeWidth={2.6} />
            </span>
            <div>
              <span className="sq-brand-name">Sidequest</span>
              <span className="sq-brand-sub">FRIENDS EDITION</span>
            </div>
          </div>
          <DevinBadge variant="warm" />
        </div>
      </header>

      <main className="wrap home-main">
        <section className="home-hero">
          <div className="home-kicker-row">
            <span className="live-pill">
              <span className="dot" />
              <span>5 LIVE APPS READY</span>
            </span>
            <span className="ios-chip">iOS App Preview</span>
          </div>

          <h1 className="home-title">
            What&apos;s the <em>sidequest</em> tonight?
          </h1>
          <p className="home-lede">
            Pick tonight&apos;s game with your crew.
          </p>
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
                {golfMode.shortLabel}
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

          {/* App 4: Hidden Gems (Interesting Bar Crawl) */}
          <button
            type="button"
            className="box launcher-card launcher-gems"
            onClick={onOpenGems}
            data-testid="launch-hidden-gems"
          >
            <div className="launcher-card-top">
              <div className="launcher-icon-tile gems-tile">
                <Wand2 size={25} strokeWidth={2.4} />
              </div>
              <span className="launcher-pill gems-pill-tag">
                <Sparkles size={12} />
                Gimmicks &amp; Aesthetics
              </span>
            </div>

            <div className="launcher-body">
              <div className="launcher-eyebrow gems-eyebrow">INTERESTING BAR CRAWL</div>
              <h2>Hidden Gems</h2>
              <p>Secret entrances, pinball speakeasies, and wild-aesthetic bars.</p>
            </div>

            <div className="launcher-preview-strip gems-strip">
              <div className="preview-stat">
                <span className="preview-label">Featured Route</span>
                <strong>{gemCrawl.title}</strong>
              </div>
              <div className="preview-stat">
                <span className="preview-label">Lineup</span>
                <strong className="mono">
                  {gemCrawl.stops.length} unique bars
                </strong>
              </div>
            </div>

            <div className="launcher-cta-row">
              <span className="launcher-cta-text">Explore Hidden Gems</span>
              <span className="launcher-arrow gems-arrow">
                <ArrowRight size={18} strokeWidth={2.6} />
              </span>
            </div>
          </button>

          {/* App 5: Roll Call (AYCE Sushi) */}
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
                <Maximize2 size={12} />
                Fullscreen Counter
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

        {/* Subtle upcoming modules strip to sell the umbrella iOS vision */}
        <section className="upcoming-strip" aria-label="More sidequests coming soon">
          <div className="upcoming-head">
            <span className="upcoming-eyebrow">ON THE ROADMAP</span>
            <span className="upcoming-sub">More games for the crew</span>
          </div>
          <div className="upcoming-grid">
            <div className="upcoming-card">
              <span className="upcoming-icon">
                <Camera size={18} />
              </span>
              <div>
                <strong>Photo Scavenger</strong>
                <span>Timed city bounty board with crew voting</span>
              </div>
              <span className="soon-tag">SOON</span>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
