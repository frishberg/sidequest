import React, { useMemo, useState } from 'react';
import { X, ArrowRight, TrendingUp } from 'lucide-react';
import { WAGER_MODES } from './types';
import type { PalshiMarket, Player, WagerModeId } from './types';
import {
  lmsrProbYes,
  previewBuyByStake,
  probToCents,
  proceedsFromSellShares,
} from './lmsr';
import { formatWager } from './seedData';

interface TradeDrawerProps {
  isOpen: boolean;
  market: PalshiMarket | null;
  player: Player;
  wagerMode: WagerModeId;
  initialSide: 'YES' | 'NO';
  onClose: () => void;
  onExecuteBuy: (marketId: string, side: 'YES' | 'NO', stake: number) => void;
  onExecuteSell: (marketId: string, side: 'YES' | 'NO', shares: number) => void;
}

export const TradeDrawer: React.FC<TradeDrawerProps> = ({
  isOpen,
  market,
  player,
  wagerMode,
  initialSide,
  onClose,
  onExecuteBuy,
  onExecuteSell,
}) => {
  const mode = WAGER_MODES[wagerMode];
  const [action, setAction] = useState<'buy' | 'sell'>('buy');
  const [side, setSide] = useState<'YES' | 'NO'>(initialSide);
  const [stake, setStake] = useState<number>(mode.quickStakes[1] || 2);
  const [sellPct, setSellPct] = useState<number>(100);

  React.useEffect(() => {
    if (isOpen) {
      setSide(initialSide);
      setAction('buy');
      setStake(Math.min(mode.quickStakes[1] || 2, Math.max(0.5, player.balance)));
      setSellPct(100);
    }
  }, [isOpen, initialSide, mode.quickStakes, player.balance]);

  const pos = market?.positions[player.id] ?? { yesShares: 0, noShares: 0, netSpent: 0 };
  const ownedShares = side === 'YES' ? pos.yesShares : pos.noShares;

  const probYes = market ? lmsrProbYes(market.qYes, market.qNo, market.liquidityB) : 0.5;
  const yesCents = probToCents(probYes);
  const noCents = 100 - yesCents;

  const buyPreview = useMemo(() => {
    if (!market) return null;
    return previewBuyByStake(market.qYes, market.qNo, market.liquidityB, side, Math.max(0, stake));
  }, [market, side, stake]);

  const sellShares = (ownedShares * sellPct) / 100;
  const sellProceeds = useMemo(() => {
    if (!market || sellShares <= 0) return 0;
    return proceedsFromSellShares(market.qYes, market.qNo, market.liquidityB, side, sellShares);
  }, [market, side, sellShares]);

  if (!isOpen || !market) return null;

  const canBuy = stake > 0 && stake <= player.balance + 1e-6;
  const canSell = sellShares > 0.01;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (action === 'buy' && canBuy) {
      onExecuteBuy(market.id, side, stake);
      onClose();
    } else if (action === 'sell' && canSell) {
      onExecuteSell(market.id, side, sellShares);
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="trade-title">
      <div className="k-box modal-sheet trade-sheet fade-up">
        <div className="sheet-header">
          <div>
            <span className="sheet-kicker kalshi-kicker">
              <TrendingUp size={13} /> {market.ticker} · LMSR LIVE MARKET
            </span>
            <h3 id="trade-title">{market.question}</h3>
            <p className="sheet-sub">{market.lineDetail}</p>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="trade-form">
          {/* Buy / Sell Toggle */}
          <div className="trade-mode-tabs">
            <button
              type="button"
              className={`mode-tab ${action === 'buy' ? 'active' : ''}`}
              onClick={() => setAction('buy')}
            >
              Buy Contracts
            </button>
            <button
              type="button"
              className={`mode-tab ${action === 'sell' ? 'active' : ''}`}
              onClick={() => setAction('sell')}
              disabled={pos.yesShares <= 0.01 && pos.noShares <= 0.01}
            >
              Sell Position
            </button>
          </div>

          {/* YES / NO Selector */}
          <div className="side-selector-grid">
            <button
              type="button"
              className={`side-btn yes ${side === 'YES' ? 'selected' : ''}`}
              onClick={() => setSide('YES')}
            >
              <span>YES</span>
              <strong className="mono">{yesCents}¢</strong>
            </button>
            <button
              type="button"
              className={`side-btn no ${side === 'NO' ? 'selected' : ''}`}
              onClick={() => setSide('NO')}
            >
              <span>NO</span>
              <strong className="mono">{noCents}¢</strong>
            </button>
          </div>

          {action === 'buy' ? (
            <>
              <div className="stake-header">
                <label htmlFor="stake-input">Wager ({mode.unitPlural})</label>
                <span className="mono balance-chip">
                  Available: {formatWager(player.balance, wagerMode)}
                </span>
              </div>

              <div className="quick-stake-row">
                {mode.quickStakes.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    className={`stake-pill mono ${Math.abs(stake - amt) < 0.01 ? 'active' : ''}`}
                    onClick={() => setStake(amt)}
                    disabled={amt > player.balance + 0.001}
                  >
                    {formatWager(amt, wagerMode, true)}
                  </button>
                ))}
              </div>

              <input
                id="stake-input"
                type="number"
                step="0.5"
                min="0.5"
                max={player.balance}
                value={stake}
                onChange={(e) => setStake(parseFloat(e.target.value) || 0)}
                className="text-input mono"
              />

              {buyPreview && (
                <div className="trade-summary-card">
                  <div className="summary-row">
                    <span>Contracts received</span>
                    <strong className="mono">{buyPreview.shares.toFixed(2)} shares</strong>
                  </div>
                  <div className="summary-row">
                    <span>Avg fill price</span>
                    <strong className="mono">{probToCents(buyPreview.avgPrice)}¢</strong>
                  </div>
                  <div className="summary-row">
                    <span>Live market move (YES)</span>
                    <strong className="mono move-highlight">
                      {probToCents(buyPreview.probBefore)}% <ArrowRight size={12} />{' '}
                      {probToCents(buyPreview.probAfter)}%
                    </strong>
                  </div>
                  <div className="summary-row payout-row">
                    <span>Payout if {side} wins</span>
                    <strong className="mono">
                      {formatWager(buyPreview.maxPayout, wagerMode)} (+
                      {formatWager(buyPreview.potentialProfit, wagerMode, true)})
                    </strong>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className={`btn big full-width ${side === 'YES' ? 'kalshi' : 'kalshi-no'}`}
                disabled={!canBuy}
              >
                Buy {side} for {formatWager(stake, wagerMode)}
              </button>
            </>
          ) : (
            <>
              <div className="stake-header">
                <label>Sell {side} shares</label>
                <span className="mono balance-chip">You hold: {ownedShares.toFixed(2)} shares</span>
              </div>
              <div className="quick-stake-row">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    className={`stake-pill mono ${sellPct === pct ? 'active' : ''}`}
                    onClick={() => setSellPct(pct)}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
              <div className="trade-summary-card">
                <div className="summary-row">
                  <span>Shares to sell</span>
                  <strong className="mono">{sellShares.toFixed(2)}</strong>
                </div>
                <div className="summary-row payout-row">
                  <span>Instant AMM payout</span>
                  <strong className="mono">{formatWager(sellProceeds, wagerMode)}</strong>
                </div>
              </div>
              <button
                type="submit"
                className="btn big full-width kalshi-dark"
                disabled={!canSell}
              >
                Sell {sellShares.toFixed(2)} {side} Shares
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
