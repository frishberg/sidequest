import {
  computeParimutuelPayouts,
  lmsrProbYes,
  sharesForStake,
} from './lmsr.ts';
import type { PalshiMarket, Player, TradeRecord, WagerModeId } from './types';

export interface LiveQuestion {
  id: string;
  aboutId: string;
  byId: string;
  text: string;
  createdAt: number;
}

export interface LiveVote {
  subjectId: string;
  voterId: string;
  questionId: string;
}

export interface LiveEstimate {
  subjectId: string;
  voterId: string;
  text: string;
}

export interface LiveRoomPlayer {
  id: string;
  name: string;
}

export interface LiveRoomProgress {
  questions: LiveQuestion[];
  votes: LiveVote[];
  estimates: LiveEstimate[];
  players: LiveRoomPlayer[];
}

export interface LiveMarket {
  id: string;
  subjectId: string;
  questionId: string;
  sourceText: string;
  title: string;
  ticker: string;
  yesProb: number;
  createdAt: number;
}

export interface LiveTrade {
  id: string;
  marketId: string;
  playerId: string;
  side: 'YES' | 'NO';
  amount: number;
  createdAt: number;
}

export interface LiveSettle {
  marketId: string;
  votes?: Record<string, 'YES' | 'NO'>;
  locked?: boolean;
  outcome?: 'YES' | 'NO';
  settledAt?: number;
}

export function chooseWinningQuestion(
  questions: LiveQuestion[],
  votes: LiveVote[],
  random: () => number = Math.random
): LiveQuestion | null {
  if (!questions.length) return null;
  const tallies = new Map(questions.map((question) => [question.id, 0]));
  votes.forEach((vote) => {
    if (tallies.has(vote.questionId)) {
      tallies.set(vote.questionId, (tallies.get(vote.questionId) || 0) + 1);
    }
  });
  const highest = Math.max(...tallies.values());
  const tied = questions.filter((question) => (tallies.get(question.id) || 0) === highest);
  return tied[Math.min(tied.length - 1, Math.floor(random() * tied.length))] || null;
}

export function getWriteProgress(progress: LiveRoomProgress): {
  submitted: number;
  total: number;
  complete: boolean;
  canStartVoting: boolean;
} {
  const total = progress.players.length * Math.max(0, progress.players.length - 1);
  const submittedPairs = new Set(
    progress.questions.map((question) => `${question.aboutId}:${question.byId}`)
  );
  const submitted = Math.min(total, submittedPairs.size);
  const everyPairSubmitted = total > 0 && submittedPairs.size >= total;
  const hasQuestionPerSubject =
    progress.players.length >= 2 &&
    progress.players.every((player) =>
      progress.questions.some((question) => question.aboutId === player.id)
    );
  return {
    submitted,
    total,
    complete: everyPairSubmitted,
    canStartVoting: hasQuestionPerSubject,
  };
}

export function canAdvanceVote(
  players: LiveRoomPlayer[],
  subjectId: string,
  questions: LiveQuestion[],
  votes: LiveVote[],
  phaseEndsAt: number,
  now: number
): boolean {
  if (!questions.length) return true;
  if (questions.length === 1 && now < phaseEndsAt) return false;
  const eligible = players.filter((player) => player.id !== subjectId);
  return now >= phaseEndsAt || eligible.every((player) =>
    votes.some((vote) => vote.subjectId === subjectId && vote.voterId === player.id)
  );
}

export function canAdvanceEstimate(
  players: LiveRoomPlayer[],
  subjectId: string,
  estimates: LiveEstimate[],
  phaseEndsAt: number,
  now: number
): boolean {
  const eligible = players.filter((player) => player.id !== subjectId);
  return now >= phaseEndsAt || eligible.every((player) =>
    estimates.some((estimate) => estimate.subjectId === subjectId && estimate.voterId === player.id)
  );
}

export function replayPalshiTrades(params: {
  players: LiveRoomPlayer[];
  markets: LiveMarket[];
  trades: LiveTrade[];
  settles: LiveSettle[];
  wagerMode: WagerModeId;
}): { players: Player[]; markets: PalshiMarket[]; trades: TradeRecord[]; phase: 'live' | 'closed' } {
  const { players: roomPlayers, markets: liveMarkets, trades: liveTrades, settles, wagerMode } = params;
  const startingBalance = {
    drinks: 12,
    points: 100,
    dares: 20,
    cash: 25,
  }[wagerMode];
  const players: Player[] = roomPlayers.map((player, index) => ({
    ...player,
    initials: player.name
      .trim()
      .split(/\s+/)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('')
      .slice(0, 2),
    color: ['#f26a4b', '#00c874', '#3a7ca5', '#e09f3e', '#d94f4f', '#74a846'][
      index % 6
    ],
    balance: startingBalance,
  }));
  const balances = new Map(players.map((player) => [player.id, startingBalance]));
  const settleByMarket = new Map(settles.map((settle) => [settle.marketId, settle]));
  const nowLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const markets: PalshiMarket[] = liveMarkets.map((market) => {
    const b = startingBalance * 0.65;
    const probability = Math.min(0.95, Math.max(0.05, market.yesProb));
    const qYes = b * Math.log(probability / (1 - probability));
    const settle = settleByMarket.get(market.id);
    return {
      id: market.id,
      subjectPlayerId: market.subjectId,
      ticker: market.ticker,
      question: market.title,
      lineDetail: market.sourceText,
      category: 'Social',
      liquidityB: b,
      qYes,
      qNo: 0,
      volume: 0,
      locked: settle?.locked || Boolean(settle?.outcome),
      history: [{ ts: nowLabel, probYes: probability, label: 'Open' }],
      positions: {},
      resolutionVotes: settle?.votes || {},
      resolvedOutcome: settle?.outcome || null,
      ...(settle?.settledAt
        ? {
            resolvedAt: new Date(settle.settledAt).toLocaleTimeString([], {
              hour: 'numeric',
              minute: '2-digit',
            }),
          }
        : {}),
    };
  });
  const marketById = new Map(markets.map((market) => [market.id, market]));
  const orderedTrades = [...liveTrades].sort(
    (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id)
  );
  const trades: TradeRecord[] = orderedTrades.flatMap((trade) => {
    const market = marketById.get(trade.marketId);
    if (!market || trade.amount <= 0) return [];
    const shares = sharesForStake(
      market.qYes,
      market.qNo,
      market.liquidityB,
      trade.side,
      trade.amount
    );
    if (!Number.isFinite(shares) || shares <= 0) return [];
    if (trade.side === 'YES') market.qYes += shares;
    else market.qNo += shares;
    market.volume = Math.round((market.volume + trade.amount) * 100) / 100;
    const previous = market.positions[trade.playerId] || {
      yesShares: 0,
      noShares: 0,
      yesStake: 0,
      noStake: 0,
      netSpent: 0,
    };
    market.positions[trade.playerId] = {
      yesShares: previous.yesShares + (trade.side === 'YES' ? shares : 0),
      noShares: previous.noShares + (trade.side === 'NO' ? shares : 0),
      yesStake: (previous.yesStake || 0) + (trade.side === 'YES' ? trade.amount : 0),
      noStake: (previous.noStake || 0) + (trade.side === 'NO' ? trade.amount : 0),
      netSpent: previous.netSpent + trade.amount,
    };
    balances.set(trade.playerId, (balances.get(trade.playerId) || 0) - trade.amount);
    const probAfter = lmsrProbYes(market.qYes, market.qNo, market.liquidityB);
    market.history.push({
      ts: new Date(trade.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      probYes: probAfter,
    });
    return [{
      id: trade.id,
      marketId: trade.marketId,
      playerId: trade.playerId,
      action: 'buy',
      side: trade.side,
      shares,
      cost: trade.amount,
      avgPrice: trade.amount / shares,
      probAfter,
      timestamp: new Date(trade.createdAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
    }];
  });
  markets.forEach((market) => {
    const settle = settleByMarket.get(market.id);
    if (!settle?.outcome) return;
    const payouts = computeParimutuelPayouts(market.positions, settle.outcome);
    Object.entries(payouts).forEach(([playerId, payout]) => {
      balances.set(playerId, (balances.get(playerId) || 0) + payout);
    });
  });
  players.forEach((player) => {
    player.balance = Math.max(0, Math.round((balances.get(player.id) || 0) * 100) / 100);
  });
  return {
    players,
    markets,
    trades: trades.reverse(),
    phase: markets.length > 0 && markets.every((market) => market.resolvedOutcome !== null)
      ? 'closed'
      : 'live',
  };
}
