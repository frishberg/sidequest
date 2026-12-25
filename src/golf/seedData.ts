import type { ActivityMode, GolfHole, GolfPlayer, PubGolfCourse } from './types';

const PLAYER_COLORS = ['#185a37', '#d9381e', '#2563eb', '#c4742a', '#9333ea', '#0d9488'];

export const CONSTANT_RULES = [
  'Left hand only: every sip at every bar must be with your non-dominant hand (+1 penalty if caught).',
  'No elbows on the bar: elbows cannot touch any bar top or table all night.',
  'Pinky up: pinky extended on every single sip at every hole.',
  'No pointing with fingers: use elbows, chins, or nods only across all bars.',
  'Golf broadcast voice: react to every finished drink like a hushed Masters announcer.',
  'The Forbidden Word: nobody can say "beer" or "drink" inside any bar (+1 penalty).',
];

export const PER_BAR_ACTIVITIES = [
  'Left hand only for this entire hole.',
  'Give a 10-second overly dramatic toast before the first sip.',
  'No phones out on the bar until everyone finishes the hole.',
  'Whisper your order like a golf commentator at the 18th green.',
  'Compliment a stranger on their jacket or shoes before your last sip.',
  'Pinky fully extended on every single sip at this bar.',
  'No saying the words "yes" or "no" until you walk out the door.',
  'Take your first sip while balancing on one foot.',
  'Everyone picks a walk-up song before touching their glass.',
  'No elbows on the bar top for the entire hole.',
  'Zero eye contact with your crew while actively sipping.',
  'First person to finish picks the booth or table at the next bar.',
];

export function pickRandom<T>(arr: T[], exclude?: T): T {
  const pool = exclude && arr.length > 1 ? arr.filter((x) => x !== exclude) : arr;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function makeGolfPlayer(name: string, idx: number): GolfPlayer {
  const clean = name.trim();
  const initials = clean
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
    .slice(0, 2);
  return {
    id: clean.toLowerCase().replace(/[^a-z0-9]/g, '') + '-' + idx,
    name: clean,
    initials: initials || 'G',
    color: PLAYER_COLORS[idx % PLAYER_COLORS.length],
  };
}

export function formatToPar(diff: number): string {
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `${diff}`;
}

export function scoreTerm(strokes: number, par: number): string {
  const diff = strokes - par;
  if (strokes === 1) return 'Hole-in-One';
  if (diff <= -2) return 'Eagle';
  if (diff === -1) return 'Birdie';
  if (diff === 0) return 'Par';
  if (diff === 1) return 'Bogey';
  if (diff === 2) return 'Double';
  return `+${diff}`;
}

const NYC_HOLES_TEMPLATE = [
  {
    barName: 'White Horse Tavern',
    neighborhood: 'West Village',
    drink: 'Draft Pilsner',
    par: 3,
    hazardNote: 'Water Hazard: no bathroom break on Hole 1 (+1)',
  },
  {
    barName: 'Blind Tiger Ale House',
    neighborhood: 'West Village',
    drink: 'Craft IPA Pint',
    par: 4,
    hazardNote: 'Bunker: spill a drop and add +1 stroke',
  },
  {
    barName: 'Corner Bistro',
    neighborhood: 'West Village',
    drink: 'McSorley’s or Draft Lager',
    par: 3,
    hazardNote: 'Optional Mulligan: split a burger to drop 1 stroke',
  },
  {
    barName: 'Bleecker Street Bar',
    neighborhood: 'NoHo',
    drink: 'Well Highball',
    par: 3,
  },
  {
    barName: 'McSorley’s Old Ale House',
    neighborhood: 'East Village',
    drink: 'Light & Dark Ale Pair',
    par: 2,
    hazardNote: 'Speed Hole: both mugs count as 1 combined hole',
  },
  {
    barName: 'Welcome to the Johnsons',
    neighborhood: 'Lower East Side',
    drink: 'PBR Tallboy Can',
    par: 3,
  },
  {
    barName: '169 Bar',
    neighborhood: 'Lower East Side',
    drink: 'Beer & Shot Combo',
    par: 4,
    hazardNote: 'Island Green: finish the shot before touching the beer',
  },
  {
    barName: 'Ray’s Bar',
    neighborhood: 'Lower East Side',
    drink: 'Frozen Margarita or Draft',
    par: 3,
  },
  {
    barName: 'Double Down Saloon',
    neighborhood: 'East Village',
    drink: 'House Draft Finale',
    par: 3,
    hazardNote: '18th Green: lowest total to Par wins the Green Jacket',
  },
];

export function createDemoPubGolf(): PubGolfCourse {
  const players = ['Aron', 'Josh', 'Ken', 'Maya'].map((n, i) => makeGolfPlayer(n, i));
  const [aron, josh, ken, maya] = players;

  const holes: GolfHole[] = NYC_HOLES_TEMPLATE.map((t, idx) => ({
    id: `hole-${idx + 1}`,
    number: idx + 1,
    barName: t.barName,
    neighborhood: t.neighborhood,
    drink: t.drink,
    par: t.par,
    hazardNote: t.hazardNote,
    randomActivity: PER_BAR_ACTIVITIES[idx % PER_BAR_ACTIVITIES.length],
    presetActivity: '',
    scores:
      idx === 0
        ? {
            [aron.id]: { strokes: 2, penalty: 0 },
            [josh.id]: { strokes: 3, penalty: 0 },
            [ken.id]: { strokes: 4, penalty: 0 },
            [maya.id]: { strokes: 3, penalty: 0 },
          }
        : idx === 1
          ? {
              [aron.id]: { strokes: 4, penalty: 0 },
              [josh.id]: { strokes: 3, penalty: 0 },
              [ken.id]: { strokes: 4, penalty: 1 },
              [maya.id]: { strokes: 4, penalty: 0 },
            }
          : {},
  }));

  return {
    id: 'nyc-9-hole-classic',
    title: 'West Village to LES 9-Hole',
    city: 'NYC',
    activityMode: 'constant_random',
    constantRule: CONSTANT_RULES[0],
    players,
    holes,
    createdAt: new Date().toISOString(),
  };
}

export function createCustomPubGolf(params: {
  title: string;
  city: string;
  holeCount: number;
  playerNames: string[];
  activityMode: ActivityMode;
  constantRule?: string;
}): PubGolfCourse {
  const count = Math.min(12, Math.max(3, params.holeCount || 9));
  const players = (params.playerNames.length ? params.playerNames : ['Aron', 'Josh']).map((n, i) =>
    makeGolfPlayer(n, i)
  );
  const cityClean = params.city.trim() || 'NYC';
  const useNyc = cityClean.toLowerCase().includes('nyc') || cityClean.toLowerCase().includes('new york');

  const shuffledActivities = [...PER_BAR_ACTIVITIES].sort(() => Math.random() - 0.5);

  const holes: GolfHole[] = Array.from({ length: count }, (_, idx) => {
    const nyc = useNyc ? NYC_HOLES_TEMPLATE[idx] : undefined;
    return {
      id: `hole-${Date.now()}-${idx + 1}`,
      number: idx + 1,
      barName: nyc?.barName ?? `Hole ${idx + 1} Bar`,
      neighborhood: nyc?.neighborhood ?? cityClean,
      drink: nyc?.drink ?? (idx % 3 === 0 ? 'Draft Lager' : idx % 3 === 1 ? 'IPA or Cider' : 'Well Highball'),
      par: nyc?.par ?? (idx % 3 === 1 ? 4 : 3),
      hazardNote: nyc?.hazardNote,
      randomActivity: shuffledActivities[idx % shuffledActivities.length],
      presetActivity: '',
      scores: {},
    };
  });

  return {
    id: `golf-${Date.now()}`,
    title: params.title.trim() || `${cityClean} ${count}-Hole Pub Golf`,
    city: cityClean,
    activityMode: params.activityMode,
    constantRule: params.constantRule || pickRandom(CONSTANT_RULES),
    players,
    holes,
    createdAt: new Date().toISOString(),
  };
}
