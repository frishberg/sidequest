export type WagerModeId = 'drinks' | 'points' | 'dares' | 'cash';

export interface WagerMode {
  id: WagerModeId;
  label: string;
  unitSingular: string;
  unitPlural: string;
  symbol: string;
  startingBankroll: number;
  quickStakes: number[];
  description: string;
}

export const WAGER_MODES: Record<WagerModeId, WagerMode> = {
  drinks: {
    id: 'drinks',
    label: 'Drinks / Beers',
    unitSingular: 'drink',
    unitPlural: 'drinks',
    symbol: 'drinks',
    startingBankroll: 12,
    quickStakes: [1, 2, 3, 5],
    description: 'Settle tabs in beers or rounds at the bar. Zero cash awkwardness.',
  },
  points: {
    id: 'points',
    label: 'Bragging Points',
    unitSingular: 'pt',
    unitPlural: 'pts',
    symbol: 'pts',
    startingBankroll: 100,
    quickStakes: [5, 10, 20, 35],
    description: 'Pure leaderboard glory with a 100 pt starting stack.',
  },
  dares: {
    id: 'dares',
    label: 'Favor Tokens',
    unitSingular: 'token',
    unitPlural: 'tokens',
    symbol: 'tkns',
    startingBankroll: 20,
    quickStakes: [1, 2, 4, 6],
    description: 'Loser buys late-night slices, grabs the next round, or controls aux.',
  },
  cash: {
    id: 'cash',
    label: 'Friendly Stakes ($)',
    unitSingular: 'dollar',
    unitPlural: 'dollars',
    symbol: '$',
    startingBankroll: 25,
    quickStakes: [1, 2, 5, 10],
    description: 'Low-stakes friendly cap ($25 bankroll per player).',
  },
};

export type NightPhase = 'propose' | 'vote' | 'live' | 'closed';

export interface Player {
  id: string;
  name: string;
  initials: string;
  color: string;
  balance: number;
}

export interface BetProposal {
  id: string;
  subjectPlayerId: string;
  authorPlayerId: string;
  question: string;
  lineDetail: string;
  category: 'Drinks' | 'Chaos' | 'Social' | 'Food' | 'Timing';
  voterIds: string[];
}

export interface PricePoint {
  ts: string;
  probYes: number;
  label?: string;
}

export interface TradeRecord {
  id: string;
  marketId: string;
  playerId: string;
  action: 'buy' | 'sell';
  side: 'YES' | 'NO';
  shares: number;
  cost: number;
  avgPrice: number;
  probAfter: number;
  timestamp: string;
}

export interface PlayerPosition {
  yesShares: number;
  noShares: number;
  yesStake?: number;
  noStake?: number;
  netSpent: number;
}

export interface PalshiMarket {
  id: string;
  subjectPlayerId: string;
  ticker: string;
  question: string;
  lineDetail: string;
  category: 'Drinks' | 'Chaos' | 'Social' | 'Food' | 'Timing';
  liquidityB: number;
  qYes: number;
  qNo: number;
  volume: number;
  locked?: boolean;
  history: PricePoint[];
  positions: Record<string, PlayerPosition>;
  resolutionVotes: Record<string, 'YES' | 'NO'>;
  resolvedOutcome: 'YES' | 'NO' | null;
  resolvedAt?: string;
}

export interface PalshiNight {
  id: string;
  title: string;
  location: string;
  wagerMode: WagerModeId;
  phase: NightPhase;
  players: Player[];
  proposals: BetProposal[];
  markets: PalshiMarket[];
  trades: TradeRecord[];
  createdAt: string;
}
