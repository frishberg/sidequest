/**
 * Logarithmic Market Scoring Rule (LMSR) Automated Market Maker.
 *
 * Every contract pays out exactly 1.00 wager unit if its side wins (0.00 otherwise),
 * matching Kalshi's 1c-99c implied probability pricing.
 */

export function lmsrCost(qYes: number, qNo: number, b: number): number {
  const m = Math.max(qYes, qNo);
  return m + b * Math.log(Math.exp((qYes - m) / b) + Math.exp((qNo - m) / b));
}

export function lmsrProbYes(qYes: number, qNo: number, b: number): number {
  const diff = (qNo - qYes) / b;
  const p = 1 / (1 + Math.exp(diff));
  return Math.min(0.99, Math.max(0.01, p));
}

export function probToCents(prob: number): number {
  return Math.min(99, Math.max(1, Math.round(prob * 100)));
}

/**
 * Exact closed-form number of shares received for spending `stake` units on `side`.
 * Numerically stable via shifted log-sum-exp.
 */
export function sharesForStake(
  qYes: number,
  qNo: number,
  b: number,
  side: 'YES' | 'NO',
  stake: number
): number {
  if (stake <= 0) return 0;
  const qTarget = side === 'YES' ? qYes : qNo;
  const qOther = side === 'YES' ? qNo : qYes;
  const m = Math.max(qTarget, qOther);
  const A = Math.exp((qTarget - m) / b);
  const B = Math.exp((qOther - m) / b);
  const inner = A + B - B * Math.exp(-stake / b);
  const d = stake + b * Math.log(Math.max(inner, 1e-12)) - (qTarget - m);
  return Math.max(0, d);
}

/**
 * Exact cost to buy `shares` of `side`.
 */
export function costToBuyShares(
  qYes: number,
  qNo: number,
  b: number,
  side: 'YES' | 'NO',
  shares: number
): number {
  if (shares <= 0) return 0;
  const nextYes = side === 'YES' ? qYes + shares : qYes;
  const nextNo = side === 'NO' ? qNo + shares : qNo;
  return Math.max(0, lmsrCost(nextYes, nextNo, b) - lmsrCost(qYes, qNo, b));
}

/**
 * Exact proceeds returned when selling `shares` of `side` back to the AMM.
 */
export function proceedsFromSellShares(
  qYes: number,
  qNo: number,
  b: number,
  side: 'YES' | 'NO',
  shares: number
): number {
  if (shares <= 0) return 0;
  const nextYes = side === 'YES' ? qYes - shares : qYes;
  const nextNo = side === 'NO' ? qNo - shares : qNo;
  return Math.max(0, lmsrCost(qYes, qNo, b) - lmsrCost(nextYes, nextNo, b));
}

export interface TradePreview {
  shares: number;
  cost: number;
  avgPrice: number;
  probBefore: number;
  probAfter: number;
  maxPayout: number;
  potentialProfit: number;
}

export function previewBuyByStake(
  qYes: number,
  qNo: number,
  b: number,
  side: 'YES' | 'NO',
  stake: number
): TradePreview {
  const probBefore = lmsrProbYes(qYes, qNo, b);
  const shares = sharesForStake(qYes, qNo, b, side, stake);
  const nextYes = side === 'YES' ? qYes + shares : qYes;
  const nextNo = side === 'NO' ? qNo + shares : qNo;
  const probAfter = lmsrProbYes(nextYes, nextNo, b);
  const avgPrice = shares > 0 ? stake / shares : side === 'YES' ? probBefore : 1 - probBefore;

  return {
    shares,
    cost: stake,
    avgPrice,
    probBefore,
    probAfter,
    maxPayout: shares,
    potentialProfit: Math.max(0, shares - stake),
  };
}

/**
 * Majority resolution threshold:
 * Eligible voters = all players except the market's subject (N - 1).
 * Requires strict majority (> 50%), with a minimum of min(3, eligible) so 1-2 people can't rig it,
 * while still tolerating dead phones or friends who aren't checking the app.
 */
export function requiredResolutionVotes(totalPlayers: number): number {
  const eligible = Math.max(1, totalPlayers - 1);
  const strictMajority = Math.floor(eligible / 2) + 1;
  return Math.min(eligible, Math.max(Math.min(3, eligible), strictMajority));
}
