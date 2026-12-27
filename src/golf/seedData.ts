import type { ActivityMode, GolfHole, GolfPlayer, PubGolfCourse } from './types';
import { parForDrink } from './par';

const PLAYER_COLORS = ['#13294b', '#5da9cf', '#3a7ca5', '#8ecae6', '#486581', '#7b8794'];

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

interface HoleTemplate {
  barName: string;
  neighborhood: string;
  lat?: number;
  lng?: number;
  drink: string;
  par: number;
  hazardNote?: string;
  divey?: boolean;
}

const AREA_COURSES: Record<string, HoleTemplate[]> = {
  west_village_les: [
    { barName: 'White Horse Tavern', neighborhood: 'West Village', lat: 40.7356943, lng: -74.0061832, drink: 'Draft Pilsner', par: 3, hazardNote: 'Water Hazard: no bathroom break on Hole 1 (+1)' },
    { barName: 'Blind Tiger Ale House', neighborhood: 'West Village', lat: 40.7318556, lng: -74.0032442, drink: 'Craft IPA Pint', par: 4, hazardNote: 'Bunker: spill a drop and add +1 stroke' },
    { barName: 'Corner Bistro', neighborhood: 'West Village', lat: 40.7380378, lng: -74.0037665, drink: 'Draft Lager', par: 3, hazardNote: 'Optional Mulligan: split a burger to drop 1 stroke', divey: true },
    { barName: 'Bleecker Street Bar', neighborhood: 'NoHo', lat: 40.7266137, lng: -73.9953734, drink: 'Well Highball', par: 3, divey: true },
    { barName: 'McSorley’s Old Ale House', neighborhood: 'East Village', lat: 40.7287612, lng: -73.9897021, drink: 'Light & Dark Ale Pair', par: 2, hazardNote: 'Speed Hole: both mugs count as 1 combined hole', divey: true },
    { barName: 'Welcome to the Johnsons', neighborhood: 'Lower East Side', lat: 40.7195723, lng: -73.9873459, drink: 'PBR Tallboy Can', par: 3, divey: true },
    { barName: '169 Bar', neighborhood: 'Lower East Side', lat: 40.7138777, lng: -73.9897569, drink: 'Beer & Shot Combo', par: 4, hazardNote: 'Island Green: finish the shot before touching the beer', divey: true },
    { barName: 'Ray’s Bar', neighborhood: 'Lower East Side', lat: 40.721182, lng: -73.992504, drink: 'Frozen Margarita', par: 3 },
    { barName: 'Double Down Saloon', neighborhood: 'East Village', lat: 40.7225431, lng: -73.9857863, drink: 'House Draft Finale', par: 3, hazardNote: '18th Green: lowest total to Par wins the Green Jacket', divey: true },
    { barName: 'Julius’ Bar', neighborhood: 'West Village', drink: 'Cold Draft Lager', par: 3, divey: true },
    { barName: 'Kettle of Fish', neighborhood: 'West Village', drink: 'Midwest Lager Bottle', par: 3, divey: true },
    { barName: 'WXOU Radio Bar', neighborhood: 'West Village', drink: 'Gin & Tonic', par: 3, divey: true },
    { barName: 'Rudy’s-Style Dive: Milano’s', neighborhood: 'NoLita', drink: 'Draft + Pickled Egg Dare', par: 3, divey: true },
    { barName: 'Clockwork Bar', neighborhood: 'Lower East Side', drink: 'Narragansett Tallboy', par: 3, divey: true },
  ],
  williamsburg_greenpoint: [
    { barName: 'Skinny Dennis', neighborhood: 'Williamsburg', drink: 'Frozen Willie’s Coffee', par: 3, hazardNote: 'Water Hazard: peanut shells on the floor, zero spills (+1)', divey: true },
    { barName: 'George and Jack’s Tap Room', neighborhood: 'Williamsburg', drink: 'Draft Pilsner', par: 3, divey: true },
    { barName: 'The Levee', neighborhood: 'Williamsburg', drink: 'Cheese Ball Bucket + High Life', par: 3, hazardNote: 'Bunker: finish before grabbing another cheese ball', divey: true },
    { barName: 'Union Pool', neighborhood: 'Williamsburg', drink: 'Tecate & Tequila Combo', par: 4, hazardNote: 'Island Green: taco truck pitstop allowed' },
    { barName: 'Pete’s Candy Store', neighborhood: 'Williamsburg', drink: 'House Draft Ale', par: 3 },
    { barName: 'Turkey’s Nest Tavern', neighborhood: 'Williamsburg', drink: 'Styrofoam Cup Margarita', par: 4, hazardNote: 'Long Par 4: legendary giant cup', divey: true },
    { barName: 'Black Rabbit', neighborhood: 'Greenpoint', drink: 'Guinness Pint', par: 4 },
    { barName: 'Capri Social Club', neighborhood: 'Greenpoint', drink: 'Cold Lager Bottle', par: 2, hazardNote: 'Speed Hole: classic old-school Greenpoint bar', divey: true },
    { barName: 'Pencil Factory', neighborhood: 'Greenpoint', drink: 'Whiskey Ginger Finale', par: 3, hazardNote: '18th Green: corner views to crown the winner' },
    { barName: 'Barcade', neighborhood: 'Williamsburg', drink: 'Craft IPA Draft', par: 4, hazardNote: 'Bonus: beat a crew member’s arcade score for -1' },
    { barName: 'Diamond Lil', neighborhood: 'Greenpoint', drink: 'House Spritz', par: 3 },
    { barName: 'Twins Lounge', neighborhood: 'Greenpoint', drink: 'Well Vodka Soda', par: 3, divey: true },
    { barName: 'Tuffet', neighborhood: 'Williamsburg', drink: 'Cider', par: 3 },
  ],
  east_village: [
    { barName: 'McSorley’s Old Ale House', neighborhood: 'East Village', drink: 'Light & Dark Ale Pair', par: 2, hazardNote: 'Speed Hole: both mugs count as 1 hole', divey: true },
    { barName: 'Doc Holliday’s', neighborhood: 'East Village', drink: 'Cold PBR Draft', par: 3, divey: true },
    { barName: 'Sophie’s', neighborhood: 'East Village', drink: 'Well Whiskey Ginger', par: 3, divey: true },
    { barName: 'Mona’s', neighborhood: 'East Village', drink: 'Guinness Pint', par: 4, hazardNote: 'Bunker: keep your gaze off the pool table while sipping', divey: true },
    { barName: 'Vazac’s Horseshoe Bar (7B)', neighborhood: 'East Village', drink: 'Draft Lager', par: 3, divey: true },
    { barName: 'Tile Bar (WCOU)', neighborhood: 'East Village', drink: 'House Highball', par: 3 },
    { barName: 'Niagara', neighborhood: 'East Village', drink: 'Beer & Shot Special', par: 4, divey: true },
    { barName: 'Lovers of Today', neighborhood: 'East Village', drink: 'Classic Gin Cocktail', par: 4 },
    { barName: 'Double Down Saloon', neighborhood: 'East Village', drink: 'House Draft Finale', par: 3, divey: true },
    { barName: 'Bua', neighborhood: 'East Village', drink: 'Crisp Pilsner', par: 3 },
    { barName: 'Paradise Lost', neighborhood: 'East Village', drink: 'Mini Tiki Punch', par: 4 },
    { barName: 'Keybar', neighborhood: 'East Village', drink: 'House Shot + Chaser', par: 3 },
  ],
  bushwick: [
    { barName: 'Mood Ring', neighborhood: 'Bushwick', drink: 'Zodiac House Cocktail', par: 4 },
    { barName: 'Birdy’s', neighborhood: 'Bushwick', drink: 'High Life + Shot Combo', par: 3, divey: true },
    { barName: 'Left Hand Path', neighborhood: 'Bushwick', drink: 'Craft Draft Pilsner', par: 3 },
    { barName: 'Carmelo’s', neighborhood: 'Bushwick', drink: 'Cheap Tallboy Can', par: 2, hazardNote: 'Speed Hole: classic Bushwick dive', divey: true },
    { barName: 'Jupiter Disco', neighborhood: 'Bushwick', drink: 'Sci-Fi House Highball', par: 4 },
    { barName: 'Clara’s', neighborhood: 'Bushwick', drink: 'Draft Lager', par: 3, divey: true },
    { barName: 'Bootleg Bar', neighborhood: 'Bushwick', drink: 'Well Tequila Soda', par: 3, divey: true },
    { barName: 'Pearl’s Social & Billy Club', neighborhood: 'Bushwick', drink: 'House Spritz', par: 3 },
    { barName: 'Boobie Trap', neighborhood: 'Bushwick', drink: 'Draft Beer Finale', par: 3, divey: true },
    { barName: 'The Johnsons', neighborhood: 'Bushwick', drink: 'PBR Tallboy', par: 3, divey: true },
  ],
  chicago: [
    { barName: 'Old Town Ale House', neighborhood: 'Old Town', drink: 'Old Style Draft', par: 3, divey: true },
    { barName: 'Rossi’s Liquors', neighborhood: 'River North', drink: 'Cold Can + Malort Dare', par: 3, hazardNote: 'Hazard: surviving a Malort sip drops -1 stroke', divey: true },
    { barName: 'Delilah’s', neighborhood: 'Lincoln Park', drink: 'Whiskey Ginger', par: 3, divey: true },
    { barName: 'Rainbo Club', neighborhood: 'Wicker Park', drink: 'PBR Tallboy', par: 3, divey: true },
    { barName: 'Best Intentions', neighborhood: 'Logan Square', drink: 'Draft Lager', par: 3 },
    { barName: 'Estereo', neighborhood: 'Logan Square', drink: 'House Mezcal Highball', par: 4 },
    { barName: 'Billy Sunday', neighborhood: 'Logan Square', drink: 'Craft Beer', par: 4 },
    { barName: 'Green Mill', neighborhood: 'Uptown', drink: 'Classic Gin & Tonic', par: 3 },
    { barName: 'Simon’s Tavern', neighborhood: 'Andersonville', drink: 'Nordic Draft Finale', par: 3, divey: true },
    { barName: 'Three Dots and a Dash', neighborhood: 'River North', drink: 'Tiki Punch', par: 4 },
  ],
};

function matchAreaKey(areaRaw: string): string | null {
  const a = areaRaw.toLowerCase();
  if (a.includes('williamsburg') || a.includes('greenpoint') || a.includes('brooklyn') || a.includes('bk')) {
    return a.includes('bushwick') ? 'bushwick' : 'williamsburg_greenpoint';
  }
  if (a.includes('bushwick') || a.includes('ridgewood')) return 'bushwick';
  if (a.includes('east village') || a.includes('alphabet') || a.includes('st marks')) return 'east_village';
  if (a.includes('west village') || a.includes('les') || a.includes('lower east') || a.includes('nyc') || a.includes('manhattan') || a.includes('new york')) {
    return 'west_village_les';
  }
  if (a.includes('chicago') || a.includes('river north') || a.includes('logan') || a.includes('wicker')) {
    return 'chicago';
  }
  return null;
}

function generateProceduralHoles(area: string, count: number): HoleTemplate[] {
  const cap = area.trim().replace(/\b\w/g, (l) => l.toUpperCase()) || 'Downtown';
  const templates: HoleTemplate[] = [
    { barName: `The ${cap} Taproom`, neighborhood: cap, drink: 'Draft Pilsner', par: 3, hazardNote: 'Water Hazard: no bathroom break on Hole 1 (+1)' },
    { barName: `Lucky’s Corner Tavern`, neighborhood: cap, drink: 'Cold Lager Pint', par: 3, divey: true },
    { barName: `Old Brick Pub`, neighborhood: cap, drink: 'Craft IPA Pint', par: 4, hazardNote: 'Bunker: zero spills allowed (+1)' },
    { barName: `Neon Dive & Lounge`, neighborhood: cap, drink: 'Well Highball', par: 3, divey: true },
    { barName: `Halfway House Bar`, neighborhood: cap, drink: 'Beer & Shot Combo', par: 4, hazardNote: 'Island Green: shot before beer' },
    { barName: `Alleycat Saloon`, neighborhood: cap, drink: 'Tallboy Can', par: 2, hazardNote: 'Speed Hole: quick Par 2', divey: true },
    { barName: `The Velvet Booth`, neighborhood: cap, drink: 'House Spritz', par: 3 },
    { barName: `Midnight Rail Tavern`, neighborhood: cap, drink: 'Whiskey Ginger', par: 3, divey: true },
    { barName: `Clubhouse 19th Hole`, neighborhood: cap, drink: 'House Draft Finale', par: 3, hazardNote: '18th Green: lowest total to Par wins' },
    { barName: `Copper Still Pub`, neighborhood: cap, drink: 'Crisp Kolsch', par: 3 },
    { barName: `Side Street Dive`, neighborhood: cap, drink: 'Cold Bottle Lager', par: 3, divey: true },
    { barName: `Last Call Social`, neighborhood: cap, drink: 'Margarita', par: 4 },
  ];
  return Array.from({ length: count }, (_, i) => {
    const template = templates[i % templates.length];
    return { ...template, par: parForDrink(template.drink) };
  });
}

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

export function createDemoPubGolf(): PubGolfCourse {
  const players = ['Aron', 'Josh', 'Ken', 'Maya'].map((n, i) => makeGolfPlayer(n, i));
  const [aron, josh, ken, maya] = players;

  const holes: GolfHole[] = AREA_COURSES.west_village_les.slice(0, 9).map((t, idx) => ({
    id: `hole-${idx + 1}`,
    number: idx + 1,
    barName: t.barName,
    neighborhood: t.neighborhood,
    lat: t.lat,
    lng: t.lng,
    drink: t.drink,
    par: parForDrink(t.drink),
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
    city: 'West Village & LES, NYC',
    activityMode: 'constant_random',
    constantRule: CONSTANT_RULES[0],
    players,
    holes,
    createdAt: new Date().toISOString(),
  };
}

export function planAiPubGolf(params: {
  area: string;
  holeCount: number;
  playerNames: string[];
  activityMode: ActivityMode;
  constantRule?: string;
}): PubGolfCourse {
  const count = Math.min(12, Math.max(3, params.holeCount || 9));
  const players = (params.playerNames.length ? params.playerNames : ['Aron', 'Josh']).map((n, i) =>
    makeGolfPlayer(n, i)
  );
  const areaClean = params.area.trim() || 'Williamsburg & Greenpoint';
  const key = matchAreaKey(areaClean);
  const basePool = key ? AREA_COURSES[key] : generateProceduralHoles(areaClean, count);
  const templates =
    basePool.length >= count
      ? basePool.slice(0, count)
      : [...basePool, ...generateProceduralHoles(areaClean, count - basePool.length)];

  const shuffledActivities = [...PER_BAR_ACTIVITIES].sort(() => Math.random() - 0.5);

  const holes: GolfHole[] = templates.map((t, idx) => ({
    id: `hole-${Date.now()}-${idx + 1}`,
    number: idx + 1,
    barName: t.barName,
    neighborhood: t.neighborhood,
    lat: t.lat,
    lng: t.lng,
    drink: t.drink,
    par: parForDrink(t.drink),
    hazardNote: t.hazardNote,
    randomActivity: shuffledActivities[idx % shuffledActivities.length],
    presetActivity: '',
    scores: {},
  }));

  return {
    id: `golf-${Date.now()}`,
    title: `${areaClean} ${count}-Hole`,
    city: areaClean,
    activityMode: params.activityMode,
    constantRule: params.constantRule || pickRandom(CONSTANT_RULES),
    players,
    holes,
    createdAt: new Date().toISOString(),
  };
}

function getBackupHoles(course: PubGolfCourse): HoleTemplate[] {
  const key = matchAreaKey(course.city) || matchAreaKey(course.title);
  const curated = key ? AREA_COURSES[key] : [];
  return [...curated, ...generateProceduralHoles(course.city, 12)].map((template) => ({
    ...template,
    par: parForDrink(template.drink),
  }));
}

export function swapGolfHole(
  course: PubGolfCourse,
  holeId: string,
  opts?: { preferDivey?: boolean; preferClose?: boolean }
): { updated: PubGolfCourse; oldName: string; newName: string; newHood: string } {
  const target = course.holes.find((h) => h.id === holeId);
  if (!target) return { updated: course, oldName: '', newName: '', newHood: '' };

  const existing = new Set(course.holes.map((h) => h.barName.toLowerCase()));
  const pool = getBackupHoles(course).filter((t) => !existing.has(t.barName.toLowerCase()));

  let pick: HoleTemplate | undefined;
  if (opts?.preferDivey) {
    pick = pool.find((t) => t.divey);
  }
  if (!pick && opts?.preferClose) {
    const hoods = new Set(course.holes.map((h) => h.neighborhood.toLowerCase()));
    pick = pool.find((t) => hoods.has(t.neighborhood.toLowerCase()));
  }
  if (!pick) {
    pick = pool[Math.floor(Math.random() * Math.min(pool.length, 4))] || {
      barName: `${course.city} Reserve Tavern`,
      neighborhood: target.neighborhood,
      drink: 'Draft Lager',
      par: 3,
    };
  }

  const nextHoles = course.holes.map((h) =>
    h.id === holeId
      ? {
          ...h,
          id: `hole-${Date.now()}-${h.number}`,
          barName: pick.barName,
          neighborhood: pick.neighborhood,
          drink: pick.drink,
          par: parForDrink(pick.drink),
          hazardNote: pick.hazardNote,
          scores: {},
        }
      : h
  );

  return {
    updated: { ...course, holes: nextHoles },
    oldName: target.barName,
    newName: pick.barName,
    newHood: pick.neighborhood,
  };
}

export function tweakGolfCourse(
  course: PubGolfCourse,
  promptRaw: string
): { updated: PubGolfCourse; reply: string } {
  const p = promptRaw.toLowerCase().trim();

  if (/\b(add|another hole|extra hole|one more)\b/.test(p) && !/\b(swap|replace)\b/.test(p)) {
    const existing = new Set(course.holes.map((h) => h.barName.toLowerCase()));
    const pool = getBackupHoles(course).filter((t) => !existing.has(t.barName.toLowerCase()));
    const pick = pool[0] || {
      barName: `${course.city} Bonus Bar`,
      neighborhood: course.city,
      drink: 'House Draft',
      par: 3,
    };
    const nextNum = course.holes.length + 1;
    const newHole: GolfHole = {
      id: `hole-${Date.now()}-${nextNum}`,
      number: nextNum,
      barName: pick.barName,
      neighborhood: pick.neighborhood,
      drink: pick.drink,
      par: parForDrink(pick.drink),
      hazardNote: pick.hazardNote,
      randomActivity: pickRandom(PER_BAR_ACTIVITIES),
      presetActivity: '',
      scores: {},
    };
    return {
      updated: { ...course, holes: [...course.holes, newHole] },
      reply: `Added Hole #${nextNum}: ${pick.barName} (${pick.neighborhood}, Par ${parForDrink(pick.drink)}).`,
    };
  }

  if (/\b(shorter|fewer|cut last|remove last|too many)\b/.test(p) && course.holes.length > 3) {
    const dropped = course.holes[course.holes.length - 1];
    return {
      updated: { ...course, holes: course.holes.slice(0, -1) },
      reply: `Shortened to ${course.holes.length - 1} holes by dropping ${dropped.barName}.`,
    };
  }

  const wantsCloser = /\b(far|distance|closer|walk|tighter|too long)\b/.test(p);
  const wantsDivey = /\b(dive|divey|cheap|grungy|casual)\b/.test(p);

  let target = course.holes.find((h) => {
    const tokens = h.barName
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    return tokens.some((tok) => p.includes(tok));
  });

  if (!target) {
    const numMatch = p.match(/(?:#|hole\s*|bar\s*)(\d+)/);
    if (numMatch) {
      const idx = Number(numMatch[1]) - 1;
      if (idx >= 0 && idx < course.holes.length) target = course.holes[idx];
    }
  }

  if (!target) {
    target =
      course.holes.find((h) => Object.keys(h.scores).length === 0) ||
      course.holes[course.holes.length - 1];
  }

  const res = swapGolfHole(course, target.id, {
    preferClose: wantsCloser,
    preferDivey: wantsDivey,
  });

  const reason = wantsCloser
    ? 'for a closer walk'
    : wantsDivey
      ? 'for a more divey bar'
      : 'for a fresh neighborhood pick';

  return {
    updated: res.updated,
    reply: `Swapped out ${res.oldName} ${reason} -> put in ${res.newName} (${res.newHood}).`,
  };
}
