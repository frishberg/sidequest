import { WAGER_MODES } from './types';
import type { PalshiMarket, PalshiNight, Player, PricePoint, TradeRecord, WagerModeId } from './types';
import { lmsrProbYes, sharesForStake } from './lmsr';

const PLAYER_COLORS = ['#00a86b', '#2563eb', '#d97706', '#9333ea', '#e11d48', '#0891b2'];

export function makePlayer(name: string, index: number, startingBalance: number): Player {
  const clean = name.trim();
  const initials = clean
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2);
  return {
    id: clean.toLowerCase().replace(/[^a-z0-9]/g, '') + '-' + index,
    name: clean,
    initials: initials || 'P',
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    balance: startingBalance,
  };
}

export const PROPOSAL_IDEAS = [
  { question: 'Will {name} have Over 5.5 drinks tonight?', lineDetail: 'O/U 5.5 standard drinks before 2:00 AM', category: 'Drinks' as const },
  { question: 'Will {name} order late-night food after midnight?', lineDetail: 'Pizza, tacos, or bodega run counts', category: 'Food' as const },
  { question: 'Will {name} be the first to Irish goodbye?', lineDetail: 'Leaves without telling at least 3 people', category: 'Timing' as const },
  { question: 'Will {name} text their ex or situationship tonight?', lineDetail: 'Screenshot proof or confession required', category: 'Social' as const },
  { question: 'Will {name} start a conversation with a complete stranger?', lineDetail: 'Must last at least 2 full minutes', category: 'Social' as const },
  { question: 'Will {name} ask the DJ or bartender to change the song?', lineDetail: 'Any aux takeover attempt counts', category: 'Chaos' as const },
  { question: 'Will {name} drop their phone or spill a drink?', lineDetail: 'Any visible splash or screen-down drop', category: 'Chaos' as const },
  { question: 'Will {name} suggest moving to a second bar before 11:30 PM?', lineDetail: 'First to pitch the bar hop wins', category: 'Timing' as const },
];

export function formatWager(amount: number, modeId: WagerModeId, short = false): string {
  const mode = WAGER_MODES[modeId];
  const rounded = Math.round(amount * 10) / 10;
  if (modeId === 'cash') {
    return `$${rounded.toFixed(rounded % 1 === 0 ? 0 : 2)}`;
  }
  if (short) {
    return `${rounded} ${mode.symbol}`;
  }
  const unit = Math.abs(rounded - 1) < 0.05 ? mode.unitSingular : mode.unitPlural;
  return `${rounded} ${unit}`;
}

export function createDemoNight(): PalshiNight {
  const wagerMode: WagerModeId = 'drinks';
  const startBal = WAGER_MODES[wagerMode].startingBankroll;

  const players: Player[] = [
    makePlayer('Aron', 0, startBal),
    makePlayer('Ken', 1, startBal),
    makePlayer('Brandon', 2, startBal),
    makePlayer('Josh', 3, startBal),
    makePlayer('Maya', 4, startBal),
    makePlayer('Priya', 5, startBal),
  ];

  const [aron, ken, brandon, josh, maya, priya] = players;
  const liquidityB = 8;

  const rawMarkets: Array<{
    id: string;
    subject: Player;
    ticker: string;
    question: string;
    lineDetail: string;
    category: PalshiMarket['category'];
    seedTrades: Array<{ player: Player; side: 'YES' | 'NO'; stake: number; ts: string }>;
    votes?: Record<string, 'YES' | 'NO'>;
  }> = [
    {
      id: 'mkt-ken',
      subject: ken,
      ticker: 'KEN-5.5',
      question: 'Will Ken have Over 5.5 drinks tonight?',
      lineDetail: 'Standard beers, cocktails, or shots counted before 2:00 AM',
      category: 'Drinks',
      seedTrades: [
        { player: aron, side: 'YES', stake: 2, ts: '8:35 PM' },
        { player: maya, side: 'YES', stake: 1.5, ts: '8:52 PM' },
        { player: brandon, side: 'NO', stake: 1, ts: '9:10 PM' },
        { player: josh, side: 'YES', stake: 2, ts: '9:28 PM' },
      ],
      votes: { [maya.id]: 'YES', [josh.id]: 'YES' },
    },
    {
      id: 'mkt-brandon',
      subject: brandon,
      ticker: 'BRN-AUX',
      question: 'Will Brandon try to take over the aux or request a song?',
      lineDetail: 'Asking the bartender, DJ, or TouchTunes all count',
      category: 'Chaos',
      seedTrades: [
        { player: priya, side: 'YES', stake: 2.5, ts: '8:40 PM' },
        { player: ken, side: 'NO', stake: 1.5, ts: '9:04 PM' },
        { player: aron, side: 'YES', stake: 1, ts: '9:22 PM' },
      ],
    },
    {
      id: 'mkt-josh',
      subject: josh,
      ticker: 'JSH-IRISH',
      question: 'Will Josh be the first to Irish goodbye tonight?',
      lineDetail: 'Leaves the venue without saying bye to at least 3 friends',
      category: 'Timing',
      seedTrades: [
        { player: maya, side: 'NO', stake: 2, ts: '8:44 PM' },
        { player: ken, side: 'NO', stake: 1.5, ts: '9:08 PM' },
        { player: priya, side: 'YES', stake: 1, ts: '9:30 PM' },
      ],
    },
    {
      id: 'mkt-maya',
      subject: maya,
      ticker: 'MYA-PIZZA',
      question: 'Will Maya convince the group to get late-night pizza?',
      lineDetail: 'Slice shop visit after 11:30 PM initiated by Maya',
      category: 'Food',
      seedTrades: [
        { player: aron, side: 'YES', stake: 1.5, ts: '8:50 PM' },
        { player: josh, side: 'YES', stake: 2, ts: '9:15 PM' },
        { player: priya, side: 'YES', stake: 1.5, ts: '9:33 PM' },
      ],
    },
    {
      id: 'mkt-priya',
      subject: priya,
      ticker: 'PRY-CHAT',
      question: 'Will Priya make a brand-new best friend in the bar line?',
      lineDetail: 'Must exchange Instagrams or invite them to the table',
      category: 'Social',
      seedTrades: [
        { player: brandon, side: 'YES', stake: 1.5, ts: '8:48 PM' },
        { player: maya, side: 'NO', stake: 1.5, ts: '9:06 PM' },
        { player: ken, side: 'YES', stake: 1, ts: '9:25 PM' },
      ],
    },
    {
      id: 'mkt-aron',
      subject: aron,
      ticker: 'ARN-DEAL',
      question: 'Will Aron pitch an app idea before midnight?',
      lineDetail: 'Must include at least one napkin sketch or "hear me out"',
      category: 'Social',
      seedTrades: [
        { player: josh, side: 'YES', stake: 2.5, ts: '8:38 PM' },
        { player: ken, side: 'YES', stake: 2, ts: '9:02 PM' },
        { player: brandon, side: 'NO', stake: 1, ts: '9:19 PM' },
        { player: priya, side: 'YES', stake: 1.5, ts: '9:36 PM' },
      ],
    },
  ];

  const trades: TradeRecord[] = [];
  const markets: PalshiMarket[] = rawMarkets.map((rm) => {
    let qYes = 0;
    let qNo = 0;
    let volume = 0;
    const history: PricePoint[] = [{ ts: '8:30 PM', probYes: 0.5, label: 'Open' }];
    const positions: PalshiMarket['positions'] = {};

    rm.seedTrades.forEach((st, idx) => {
      const shares = sharesForStake(qYes, qNo, liquidityB, st.side, st.stake);
      if (st.side === 'YES') qYes += shares;
      else qNo += shares;
      volume += st.stake;

      const p = players.find((pl) => pl.id === st.player.id)!;
      p.balance = Math.max(0, Math.round((p.balance - st.stake) * 100) / 100);

      const pos = positions[p.id] ?? { yesShares: 0, noShares: 0, netSpent: 0 };
      if (st.side === 'YES') pos.yesShares += shares;
      else pos.noShares += shares;
      pos.netSpent += st.stake;
      positions[p.id] = pos;

      const probAfter = lmsrProbYes(qYes, qNo, liquidityB);
      history.push({ ts: st.ts, probYes: probAfter });

      trades.push({
        id: `seed-${rm.id}-${idx}`,
        marketId: rm.id,
        playerId: p.id,
        action: 'buy',
        side: st.side,
        shares,
        cost: st.stake,
        avgPrice: st.stake / shares,
        probAfter,
        timestamp: st.ts,
      });
    });

    return {
      id: rm.id,
      subjectPlayerId: rm.subject.id,
      ticker: rm.ticker,
      question: rm.question,
      lineDetail: rm.lineDetail,
      category: rm.category,
      liquidityB,
      qYes,
      qNo,
      volume: Math.round(volume * 10) / 10,
      history,
      positions,
      resolutionVotes: rm.votes ?? {},
      resolvedOutcome: null,
    };
  });

  return {
    id: 'night-demo-west-village',
    title: 'Friday in West Village',
    location: 'Bleecker St & MacDougal',
    wagerMode,
    phase: 'live',
    players,
    proposals: [],
    markets,
    trades: trades.reverse(),
    createdAt: new Date().toISOString(),
  };
}
