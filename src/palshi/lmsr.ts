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
 * Self-funded bar-proof parimutuel pot math with early-bird ticket weighting.
 *
 * - Every drink/point won comes strictly from the losing side's pot (100% conservation).
 * - Early bettors who got better odds hold more ticket weight per unit staked than latecomers,
 *   so piling in late cannot farm free drinks out of thin air.
 * - If nobody bet on the losing side, winners simply receive their exact stake back.
 */
export function getMarketPots(positions: Record<string, { yesShares: number; noShares: number; yesStake?: number; noStake?: number; netSpent: number }>): {
  yesPot: number;
  noPot: number;
  totalPot: number;
  yesTickets: number;
  noTickets: number;
} {
  let yesPot = 0;
  let noPot = 0;
  let yesTickets = 0;
  let noTickets = 0;

  Object.values(positions).forEach((pos) => {
    const totalShares = pos.yesShares + pos.noShares;
    const yStake =
      pos.yesStake !== undefined
        ? pos.yesStake
        : totalShares > 0
          ? pos.netSpent * (pos.yesShares / totalShares)
          : 0;
    const nStake =
      pos.noStake !== undefined
        ? pos.noStake
        : totalShares > 0
          ? pos.netSpent * (pos.noShares / totalShares)
          : 0;

    yesPot += yStake;
    noPot += nStake;
    yesTickets += pos.yesShares;
    noTickets += pos.noShares;
  });

  return {
    yesPot: Math.round(yesPot * 100) / 100,
    noPot: Math.round(noPot * 100) / 100,
    totalPot: Math.round((yesPot + noPot) * 100) / 100,
    yesTickets,
    noTickets,
  };
}

export function estimateParimutuelBuy(params: {
  qYes: number;
  qNo: number;
  b: number;
  side: 'YES' | 'NO';
  stake: number;
  positions: Record<string, { yesShares: number; noShares: number; yesStake?: number; noStake?: number; netSpent: number }>;
}): {
  tickets: number;
  probBefore: number;
  probAfter: number;
  estPayout: number;
  estProfit: number;
  yesPotAfter: number;
  noPotAfter: number;
} {
  const { qYes, qNo, b, side, stake, positions } = params;
  const probBefore = lmsrProbYes(qYes, qNo, b);
  const tickets = sharesForStake(qYes, qNo, b, side, stake);
  const nextYes = side === 'YES' ? qYes + tickets : qYes;
  const nextNo = side === 'NO' ? qNo + tickets : qNo;
  const probAfter = lmsrProbYes(nextYes, nextNo, b);

  const pots = getMarketPots(positions);
  const yesPotAfter = pots.yesPot + (side === 'YES' ? stake : 0);
  const noPotAfter = pots.noPot + (side === 'NO' ? stake : 0);
  const winTicketsAfter = (side === 'YES' ? pots.yesTickets : pots.noTickets) + tickets;
  const losePot = side === 'YES' ? noPotAfter : yesPotAfter;

  const profit = winTicketsAfter > 0 ? (tickets / winTicketsAfter) * losePot : 0;
  const estPayout = stake + profit;

  return {
    tickets,
    probBefore,
    probAfter,
    estPayout: Math.round(estPayout * 100) / 100,
    estProfit: Math.round(profit * 100) / 100,
    yesPotAfter: Math.round(yesPotAfter * 100) / 100,
    noPotAfter: Math.round(noPotAfter * 100) / 100,
  };
}

export function computeParimutuelPayouts(
  positions: Record<string, { yesShares: number; noShares: number; yesStake?: number; noStake?: number; netSpent: number }>,
  outcome: 'YES' | 'NO'
): Record<string, number> {
  const pots = getMarketPots(positions);
  const winTicketsTotal = outcome === 'YES' ? pots.yesTickets : pots.noTickets;
  const losePot = outcome === 'YES' ? pots.noPot : pots.yesPot;
  const payouts: Record<string, number> = {};

  Object.entries(positions).forEach(([playerId, pos]) => {
    const totalShares = pos.yesShares + pos.noShares;
    const yStake =
      pos.yesStake !== undefined
        ? pos.yesStake
        : totalShares > 0
          ? pos.netSpent * (pos.yesShares / totalShares)
          : 0;
    const nStake =
      pos.noStake !== undefined
        ? pos.noStake
        : totalShares > 0
          ? pos.netSpent * (pos.noShares / totalShares)
          : 0;

    if (winTicketsTotal <= 0.0001) {
      // Nobody bet on the winning side: refund everyone's exact stake (zero lost drinks)
      payouts[playerId] = Math.round((yStake + nStake) * 100) / 100;
      return;
    }

    const myWinStake = outcome === 'YES' ? yStake : nStake;
    const myWinTickets = outcome === 'YES' ? pos.yesShares : pos.noShares;
    const myShareOfLosePot = (myWinTickets / winTicketsTotal) * losePot;
    payouts[playerId] = Math.round((myWinStake + myShareOfLosePot) * 100) / 100;
  });

  return payouts;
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
