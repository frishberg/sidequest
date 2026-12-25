import React, { useMemo, useState } from 'react';
import { X, ArrowRight, TrendingUp } from 'lucide-react';
import { WAGER_MODES } from './types';
import type { PalshiMarket, Player, WagerModeId } from './types';
import { estimateParimutuelBuy, lmsrProbYes, probToCents } from './lmsr';
import { formatWager } from './seedData';

interface TradeDrawerProps {
  isOpen: boolean;
  market: PalshiMarket | null;
  player: Player;
  wagerMode: WagerModeId;
  initialSide: 'YES' | 'NO';
  onClose: () => void;
  onExecuteBuy: (marketId: string, side: 'YES' | 'NO', stake: number) => void;
}

export const TradeDrawer: React.FC<TradeDrawerProps> = ({
  isOpen,
  market,
  player,
  wagerMode,
  initialSide,
  onClose,
  onExecuteBuy,
}) => {
  const mode = WAGER_MODES[wagerMode];
  const [side, setSide] = useState<'YES' | 'NO'>(initialSide);
  const [stake, setStake] = useState<number>(mode.quickStakes[1] || 2);

  React.useEffect(() => {
    if (isOpen) {
      setSide(initialSide);
      setStake(Math.min(mode.quickStakes[1] || 2, Math.max(0.5, player.balance)));
    }
  }, [isOpen, initialSide, mode.quickStakes, player.balance]);

  const probYes = market ? lmsrProbYes(market.qYes, market.qNo, market.liquidityB) : 0.5;
  const yesCents = probToCents(probYes);
  const noCents = 100 - yesCents;

  const preview = useMemo(() => {
    if (!market) return null;
    return estimateParimutuelBuy({
      qYes: market.qYes,
      qNo: market.qNo,
      b: market.liquidityB,
      side,
      stake: Math.max(0, stake),
      positions: market.positions,
    });
  }, [market, side, stake]);

  if (!isOpen || !market) return null;

  const canBuy = stake > 0 && stake <= player.balance + 1e-6;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (canBuy) {
      onExecuteBuy(market.id, side, stake);
      onClose();
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="trade-title">
      <div className="k-box modal-sheet trade-sheet fade-up">
        <div className="sheet-header">
          <div>
            <span className="sheet-kicker kalshi-kicker">
              <TrendingUp size={13} /> {market.ticker}
            </span>
            <h3 id="trade-title">{market.question}</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="trade-form">
          {/* Simple YES / NO Selector (Buy Only) */}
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

          <div className="stake-header">
            <label htmlFor="stake-input">Bet ({mode.unitPlural})</label>
            <span className="mono balance-chip">
              Bal: {formatWager(player.balance, wagerMode)}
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
                {wagerMode === 'cash' ? `$${amt}` : amt}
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

          {preview && (
            <div className="trade-glance-grid">
              <div className="trade-glance-cell payout">
                <span>Est. win if {side}</span>
                <strong className="mono">
                  {formatWager(preview.estPayout, wagerMode)}
                </strong>
                <small className="mono">
                  {preview.estProfit > 0.01
                    ? `+${formatWager(preview.estProfit, wagerMode, true)} from ${side === 'YES' ? 'NO' : 'YES'} pot`
                    : `Needs ${side === 'YES' ? 'NO' : 'YES'} bets in pot`}
                </small>
              </div>
              <div className="trade-glance-cell">
                <span>YES odds move</span>
                <strong className="mono move-highlight">
                  {probToCents(preview.probBefore)}% <ArrowRight size={13} />{' '}
                  {probToCents(preview.probAfter)}%
                </strong>
                <small className="mono">
                  Pot: {preview.yesPotAfter.toFixed(1)} Y · {preview.noPotAfter.toFixed(1)} N
                </small>
              </div>
            </div>
          )}

          <button
            type="submit"
            className={`btn big full-width ${side === 'YES' ? 'kalshi' : 'kalshi-no'}`}
            disabled={!canBuy}
          >
            Bet {side} · {formatWager(stake, wagerMode)}
          </button>
        </form>
      </div>
    </div>
  );
};
