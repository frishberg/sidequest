import React, { useMemo, useState } from 'react';
import { X, ArrowRight, TrendingUp, ChevronDown, ChevronUp } from 'lucide-react';
import { useClosingTransition } from '../hooks/useClosingTransition';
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

const LAST_WAGER_KEY = 'sidequest_last_wager_v1';

function loadLastWager(playerId: string, wagerMode: WagerModeId): number | null {
  try {
    const raw = localStorage.getItem(LAST_WAGER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, number>;
      const val = parsed[`${playerId}:${wagerMode}`];
      if (typeof val === 'number' && val > 0) return val;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveLastWager(playerId: string, wagerMode: WagerModeId, amount: number): void {
  try {
    const raw = localStorage.getItem(LAST_WAGER_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    parsed[`${playerId}:${wagerMode}`] = amount;
    localStorage.setItem(LAST_WAGER_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage errors
  }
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
  const stepSize = wagerMode === 'points' ? 5 : wagerMode === 'drinks' ? 0.5 : 1;

  const [side, setSide] = useState<'YES' | 'NO'>(initialSide);
  const { closing, requestClose } = useClosingTransition(onClose, 140, isOpen);
  const [stake, setStake] = useState<number>(mode.quickStakes[1] || 2);
  const [bump, setBump] = useState(0);

  React.useEffect(() => {
    if (isOpen) {
      setSide(initialSide);
      const remembered = loadLastWager(player.id, wagerMode);
      const fallback = remembered ?? (mode.quickStakes[1] || 2);
      const initial = Math.min(fallback, Math.max(stepSize, player.balance));
      setStake(Math.max(stepSize, Math.round(initial * 10) / 10));
      setBump((b) => b + 1);
    }
  }, [isOpen, initialSide, mode.quickStakes, player.id, player.balance, stepSize, wagerMode]);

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

  const adjustStake = (delta: number) => {
    const next = Math.min(
      player.balance,
      Math.max(stepSize, Math.round((stake + delta) * 10) / 10)
    );
    setStake(next);
    setBump((b) => b + 1);
  };

  const canBuy = stake > 0 && stake <= player.balance + 1e-6;
  const unitLabel = stake === 1 ? mode.unitSingular : mode.unitPlural;
  const displayStake = wagerMode === 'cash' ? `$${stake}` : `${stake}`;

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (canBuy) {
      saveLastWager(player.id, wagerMode, stake);
      onExecuteBuy(market.id, side, stake);
      requestClose();
    }
  };

  return (
    <div
      className={`modal-backdrop ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="trade-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
    >
      <div className="k-box modal-sheet trade-sheet fade-up">
        <div className="sheet-header">
          <div>
            <span className="sheet-kicker kalshi-kicker">
              <TrendingUp size={13} /> {market.ticker}
            </span>
            <h3 id="trade-title">{market.question}</h3>
          </div>
          <button type="button" className="icon-close-btn" onClick={requestClose} aria-label="Close">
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
            <span>Wager</span>
            <span className="mono balance-chip">
              Bal: {formatWager(player.balance, wagerMode)}
            </span>
          </div>

          {/* Huge Mobile-Friendly Stepper */}
          <div className="wager-stepper" role="group" aria-label="Adjust wager amount">
            <button
              type="button"
              className="wager-step-btn down"
              onClick={() => adjustStake(-stepSize)}
              disabled={stake <= stepSize + 0.001}
              aria-label={`Decrease wager by ${stepSize}`}
            >
              <ChevronDown size={36} strokeWidth={2.8} />
            </button>

            <div className="wager-step-readout">
              <strong key={bump} className="mono wager-step-num">
                {displayStake}
              </strong>
              {wagerMode !== 'cash' && <span className="wager-step-unit">{unitLabel}</span>}
            </div>

            <button
              type="button"
              className="wager-step-btn up"
              onClick={() => adjustStake(stepSize)}
              disabled={stake + stepSize > player.balance + 0.001}
              aria-label={`Increase wager by ${stepSize}`}
            >
              <ChevronUp size={36} strokeWidth={2.8} />
            </button>
          </div>

          {preview && (
            <div className="trade-glance-grid">
              <div className="trade-glance-cell payout">
                <span>Est. win if {side}</span>
                <strong key={`${side}-${bump}-pay`} className="mono number-pop-subtle">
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
                <strong key={`${side}-${bump}-odds`} className="mono move-highlight number-pop-subtle">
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
