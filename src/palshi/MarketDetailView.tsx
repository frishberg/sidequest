import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Unlock, TrendingUp } from 'lucide-react';
import type { PalshiMarket, PalshiNight, Player } from './types';
import { getMarketPots, lmsrProbYes, probToCents } from './lmsr';
import { formatWager } from './seedData';
import { ProbChart } from './ProbChart';

interface MarketDetailViewProps {
  night: PalshiNight;
  market: PalshiMarket;
  viewer: Player;
  quorum: number;
  isRevealed: boolean;
  onBack: () => void;
  onOpenTrade: (marketId: string, side: 'YES' | 'NO') => void;
  onVoteResolve: (marketId: string, outcome: 'YES' | 'NO') => void;
  onToggleLock: (marketId: string) => void;
}

export const MarketDetailView: React.FC<MarketDetailViewProps> = ({
  night,
  market,
  viewer,
  quorum,
  isRevealed,
  onBack,
  onOpenTrade,
  onVoteResolve,
  onToggleLock,
}) => {
  const [confirmLock, setConfirmLock] = useState(false);
  const subject = night.players.find((p) => p.id === market.subjectPlayerId);
  const probYes = lmsrProbYes(market.qYes, market.qNo, market.liquidityB);
  const yesCents = probToCents(probYes);
  const noCents = 100 - yesCents;
  const openProb = market.history[0]?.probYes ?? 0.5;
  const delta = Math.round((probYes - openProb) * 100);

  const myPos = market.positions[viewer.id];
  const hasPos = myPos && (myPos.yesShares > 0.01 || myPos.noShares > 0.01);

  const yesVoters = Object.entries(market.resolutionVotes)
    .filter(([, v]) => v === 'YES')
    .map(([id]) => night.players.find((p) => p.id === id)?.name || '');
  const noVoters = Object.entries(market.resolutionVotes)
    .filter(([, v]) => v === 'NO')
    .map(([id]) => night.players.find((p) => p.id === id)?.name || '');
  const myResVote = market.resolutionVotes[viewer.id];

  const marketTrades = night.trades.filter((t) => t.marketId === market.id);
  const pots = getMarketPots(market.positions);

  return (
    <section className="market-detail-view page-enter">
      <div className="detail-top-row">
        <button type="button" className="back-pill back-pill-kalshi" onClick={onBack}>
          <ArrowLeft size={15} strokeWidth={2.4} />
          <span>All Markets</span>
        </button>
        <div className="market-subject-chip">
          <span className="avatar-dot" style={{ background: subject?.color || '#00d97e' }}>
            {subject?.initials}
          </span>
          <span className="mono ticker">{market.ticker}</span>
          <span className="mono vol-text">
            Pot {formatWager(pots.totalPot, night.wagerMode, true)} ({pots.yesPot.toFixed(1)} Y · {pots.noPot.toFixed(1)} N)
          </span>
          {!market.resolvedOutcome && !isRevealed && (
            <button
              type="button"
              className={`res-mini-btn ${confirmLock ? 'btn-confirm-armed' : ''}`}
              onClick={() => {
                if (!confirmLock) {
                  setConfirmLock(true);
                  window.setTimeout(() => setConfirmLock(false), 4000);
                  return;
                }
                setConfirmLock(false);
                onToggleLock(market.id);
              }}
              title="Freeze betting when the event happens so nobody can pile in late"
            >
              {confirmLock ? (
                <>
                  <Lock size={11} /> {market.locked ? 'Confirm Unlock?' : 'Confirm Lock?'}
                </>
              ) : market.locked ? (
                <>
                  <Unlock size={11} /> Unlock
                </>
              ) : (
                <>
                  <Lock size={11} /> Lock Odds
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <div className="k-box detail-hero-card">
        <div className="detail-head">
          <div>
            <span className="k-eyebrow">
              <TrendingUp size={12} /> {market.category.toUpperCase()} · ABOUT {subject?.name.toUpperCase()}
            </span>
            <h2>{market.question}</h2>
            <p className="detail-rule">{market.lineDetail}</p>
          </div>
          <div className="detail-odds-box">
            <strong className="mono">{yesCents}%</strong>
            <span className={`mono delta-badge ${delta >= 0 ? 'up' : 'down'}`}>
              {delta >= 0 ? `+${delta}%` : `${delta}%`} tonight
            </span>
          </div>
        </div>

        <div className="detail-chart-wrap">
          <ProbChart history={market.history} height={140} />
        </div>

        {hasPos && (
          <div className="my-pos-strip mono">
            <span>Your Position:</span>
            {myPos.yesShares > 0.01 && (
              <strong className="pos-yes">{myPos.yesShares.toFixed(1)} YES</strong>
            )}
            {myPos.noShares > 0.01 && (
              <strong className="pos-no">{myPos.noShares.toFixed(1)} NO</strong>
            )}
          </div>
        )}

        {market.resolvedOutcome ? (
          <div className={`settled-banner ${market.resolvedOutcome === 'YES' ? 'yes' : 'no'}`}>
            <CheckCircle2 size={16} />
            <span>
              Settled <strong>{market.resolvedOutcome}</strong> ({market.resolvedAt})
            </span>
          </div>
        ) : isRevealed || market.locked ? (
          <div className="closed-trading-pill">
            <Lock size={13} />
            <span>
              {isRevealed
                ? 'Trading Closed · Final Odds Locked'
                : 'Betting Locked (Anti-Snipe) · Vote Below to Settle'}
            </span>
          </div>
        ) : (
          <div className="trade-btn-pair detail-trade-pair">
            <button
              type="button"
              className="trade-pill-btn yes"
              onClick={() => onOpenTrade(market.id, 'YES')}
            >
              <span>Bet YES</span>
              <strong className="mono">{yesCents}¢</strong>
            </button>
            <button
              type="button"
              className="trade-pill-btn no"
              onClick={() => onOpenTrade(market.id, 'NO')}
            >
              <span>Bet NO</span>
              <strong className="mono">{noCents}¢</strong>
            </button>
          </div>
        )}
      </div>

      {/* Majority Resolution */}
      {!market.resolvedOutcome && (
        <div className="k-box detail-sub-card">
          <div className="detail-sub-head">
            <h3>Majority Resolution</h3>
            <span className="mono res-inline-label">{quorum} votes needed</span>
          </div>
          <div className="detail-vote-bars">
            <button
              type="button"
              className={`res-mini-btn yes detail-res-btn ${myResVote === 'YES' ? 'voted' : ''}`}
              onClick={() => onVoteResolve(market.id, 'YES')}
            >
              <span>{myResVote === 'YES' ? '✓ Voted YES' : 'Vote YES'}</span>
              <strong>
                {yesVoters.length}/{quorum}
              </strong>
            </button>
            <button
              type="button"
              className={`res-mini-btn no detail-res-btn ${myResVote === 'NO' ? 'voted' : ''}`}
              onClick={() => onVoteResolve(market.id, 'NO')}
            >
              <span>{myResVote === 'NO' ? '✓ Voted NO' : 'Vote NO'}</span>
              <strong>
                {noVoters.length}/{quorum}
              </strong>
            </button>
          </div>
          {(yesVoters.length > 0 || noVoters.length > 0) && (
            <div className="detail-voters-line mono">
              {yesVoters.length > 0 && <span>YES: {yesVoters.join(', ')}</span>}
              {noVoters.length > 0 && <span>NO: {noVoters.join(', ')}</span>}
            </div>
          )}
        </div>
      )}

      {/* Market-Specific Trade History */}
      <div className="k-box detail-sub-card">
        <div className="detail-sub-head">
          <h3>Market Activity</h3>
          <span className="mono res-inline-label">{marketTrades.length} trades</span>
        </div>
        {marketTrades.length === 0 ? (
          <p className="muted-note">No trades yet. Make the first move.</p>
        ) : (
          <div className="tape-list">
            {marketTrades.map((tr) => {
              const trader = night.players.find((p) => p.id === tr.playerId);
              return (
                <div key={tr.id} className="tape-row">
                  <span className="avatar-dot" style={{ background: trader?.color || '#00d97e' }}>
                    {trader?.initials}
                  </span>
                  <div className="tape-body">
                    <strong>{trader?.name}</strong> {tr.action === 'buy' ? 'bought' : 'sold'}{' '}
                    <span className={`side-tag ${tr.side === 'YES' ? 'yes' : 'no'}`}>{tr.side}</span>{' '}
                    ({formatWager(tr.cost, night.wagerMode, true)})
                  </div>
                  <div className="tape-right mono">
                    <span>YES {probToCents(tr.probAfter)}%</span>
                    <small>{tr.timestamp}</small>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
