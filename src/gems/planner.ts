import type { GemBarStop, GemCrawl } from './types';

interface GemTemplate {
  name: string;
  neighborhood: string;
  address: string;
  gimmickTag: string;
  gimmickHook: string;
  aesthetic: string;
  signatureOrder: string;
  secretTip: string;
  walkNote: string;
  isSpeakeasy?: boolean;
  isGame?: boolean;
}

const GEM_AREAS: Record<string, GemTemplate[]> = {
  brooklyn: [
    {
      name: 'Sunshine Laundromat',
      neighborhood: 'Greenpoint',
      address: '860 Manhattan Ave',
      gimmickTag: 'Hidden Laundromat Pinball Bar',
      gimmickHook:
        'A real working coin-op laundromat up front: walk past the washers and push through the fake dryer door in the back into a glowing 30-machine vintage pinball bar.',
      aesthetic: 'Retro neon arcade meets gritty Brooklyn secret door',
      signatureOrder: 'Craft Can + $5 in Pinball Quarters',
      secretTip: 'Bring a few bucks in cash for the change machine; try Addams Family or Medieval Madness.',
      walkNote: '12 min walk south into Williamsburg',
      isSpeakeasy: true,
      isGame: true,
    },
    {
      name: 'Maison Premiere',
      neighborhood: 'Williamsburg',
      address: '298 Bedford Ave',
      gimmickTag: 'Absinthe Fountains & Secret Garden',
      gimmickHook:
        '19th-century New Orleans absinthe parlor with dripping brass absinthe fountains, a horseshoe marble oyster bar, and a lush ivy-wrapped courtyard.',
      aesthetic: 'Old-world Parisian-NOLA velvet & antique brass',
      signatureOrder: 'Old King Cole Absinthe Drip & East Coast Oysters',
      secretTip: 'Ask for the back garden if the weather is nice, or sit right at the horseshoe bar.',
      walkNote: '10 min walk to Wythe Ave',
    },
    {
      name: 'Royal Palms Shuffleboard Club',
      neighborhood: 'Gowanus',
      address: '514 Union St',
      gimmickTag: '10 Indoor Shuffleboard Courts',
      gimmickHook:
        'A 17,000 sq ft Miami-retro warehouse packed with regulation shuffleboard courts, giant palm wallpaper, tropical drinks, and a rotating indoor food truck.',
      aesthetic: '1970s Boca Raton resort meets Brooklyn warehouse',
      signatureOrder: 'Tropical Punch Pitcher & Court Rental',
      secretTip: 'Put your crew’s name on the court waitlist the second you walk in while you grab round one.',
      walkNote: '11 min hop to Downtown Brooklyn',
      isGame: true,
    },
    {
      name: 'Sunken Harbor Club',
      neighborhood: 'Downtown Brooklyn',
      address: '372 Fulton St (2nd Floor)',
      gimmickTag: 'Shipwrecked Explorer Cocktail Den',
      gimmickHook:
        'Hidden up a quiet staircase above Gage & Tollner, designed like a sunken 19th-century wooden ship cabin with portholes, nautical artifacts, and tropical thunder.',
      aesthetic: 'Moody maritime shipwreck meets high-craft tiki',
      signatureOrder: 'Black Pearl or House Grog',
      secretTip: 'No reservations: arrive early or put your name down at the podium and grab a quick stroll.',
      walkNote: '14 min G/L ride to Bushwick',
      isSpeakeasy: true,
    },
    {
      name: 'Mood Ring',
      neighborhood: 'Bushwick',
      address: '1260 Myrtle Ave',
      gimmickTag: 'Astrology & Neon Zodiac Bar',
      gimmickHook:
        'Every house cocktail is crafted around a zodiac sign in a glowing pink-and-ultraviolet room with a killer dance floor and astrology menus.',
      aesthetic: 'Dreamy magenta neon & retro cosmic lounge',
      signatureOrder: 'Your Own Zodiac Sign Cocktail',
      secretTip: 'Order a friend’s sign for them and compare whether the flavor actually matches their personality.',
      walkNote: '8 min walk to Jupiter Disco',
    },
    {
      name: 'Jupiter Disco',
      neighborhood: 'Bushwick',
      address: '1237 Flushing Ave',
      gimmickTag: 'Sci-Fi Cyberpunk Bunker',
      gimmickHook:
        'Feels like stepping into a Blade Runner cantina: brutalist concrete walls, custom analog rotary sound system, and glowing synth-wave lighting.',
      aesthetic: 'Retro-futuristic Star Wars cantina & audiophile club',
      signatureOrder: 'House Mezcal Highball or Japanese Whisky',
      secretTip: 'Peak vibe hits after 10 PM when the vinyl DJ locks in.',
      walkNote: '9 min walk',
    },
    {
      name: 'Pete’s Candy Store',
      neighborhood: 'Williamsburg',
      address: '709 Lorimer St',
      gimmickTag: 'Miniature Train-Car Back Room',
      gimmickHook:
        'Front room looks like a nostalgic neighborhood bar; step through the back curtain into a tiny velvet-lined railway-car music hall.',
      aesthetic: 'Cozy vintage apothecary & secret cabaret',
      signatureOrder: 'Crisp Draft or Pickleback',
      secretTip: 'Check the chalkboard for free indie sets or quirky late-night trivia.',
      walkNote: '7 min walk',
      isSpeakeasy: true,
    },
    {
      name: 'Hotel Delmano',
      neighborhood: 'Williamsburg',
      address: '82 Berry St',
      gimmickTag: 'Turn-of-the-Century Velvet Parlor',
      gimmickHook:
        'Looks like a hidden 1900s European grand hotel lobby with antique chandeliers, tin ceilings, and plush salon seating.',
      aesthetic: 'Candlelit gilded-age salon',
      signatureOrder: 'Smoky Mezcal Negroni or Raw Bar Tower',
      secretTip: 'Grab one of the tufted leather corner booths for the best group conversation spot.',
      walkNote: '6 min walk',
    },
    {
      name: 'Skinny Dennis',
      neighborhood: 'Williamsburg',
      address: '152 Metropolitan Ave',
      gimmickTag: 'Honky-Tonk & Peanut-Shell Floor',
      gimmickHook:
        'Full-blown Texas roadhouse dropped into Brooklyn with live country bands, taxidermy, free peanuts you toss on the floor, and frozen boozy coffee.',
      aesthetic: 'Neon Nashville honky-tonk roadhouse',
      signatureOrder: 'Willie’s Frozen Coffee',
      secretTip: 'Yes, the frozen coffee is dangerously smooth. Pace yourself.',
      walkNote: '8 min walk',
    },
    {
      name: 'Barcade',
      neighborhood: 'Williamsburg',
      address: '388 Union Ave',
      gimmickTag: '40+ Classic 80s Arcade Cabinets',
      gimmickHook:
        'Original Brooklyn arcade-bar pioneer stocked with Ms. Pac-Man, Donkey Kong, NBA Jam, and a rotating all-American craft beer tap list.',
      aesthetic: 'Industrial brick & glowing CRT cabinets',
      signatureOrder: 'Local IPA + 4-Player Simpsons Arcade',
      secretTip: 'Loser of 4-player NBA Jam buys the next round of tokens.',
      walkNote: 'Final stop',
      isGame: true,
    },
  ],
  manhattan: [
    {
      name: 'Please Don’t Tell (PDT)',
      neighborhood: 'East Village',
      address: '113 St Marks Pl',
      gimmickTag: 'Hot Dog Shop Phone-Booth Entrance',
      gimmickHook:
        'Walk down into Crif Dogs, step inside the vintage wooden phone booth, dial 1, and the back wall slides open into a dim taxidermy-lined cocktail den.',
      aesthetic: 'Secret Prohibition parlor behind a hot dog joint',
      signatureOrder: 'Benton’s Old Fashioned + Tater Tots from Crif Dogs',
      secretTip: 'You can order Crif Dogs hot dogs straight to your speakeasy table.',
      walkNote: '4 min walk to Burp Castle',
      isSpeakeasy: true,
    },
    {
      name: 'Burp Castle',
      neighborhood: 'East Village',
      address: '41 E 7th St',
      gimmickTag: 'Whisper-Only Monk Beer Temple',
      gimmickHook:
        'Monastery-themed Belgian beer sanctuary with murals of robed monks where bartenders literally SHUSH the whole room if voices rise above a whisper.',
      aesthetic: 'Medieval abbey meets quirky East Village dive',
      signatureOrder: 'Trappist Belgian Tripel in a Chalice',
      secretTip: 'See how long your crew lasts before getting shushed by the bartender.',
      walkNote: '10 min walk south to LES',
    },
    {
      name: 'The Back Room',
      neighborhood: 'Lower East Side',
      address: '102 Norfolk St',
      gimmickTag: '1920s Teacup Speakeasy Alley',
      gimmickHook:
        'One of two surviving Prohibition-era speakeasies in NYC: walk down a narrow alley marked "Lower East Side Toy Company" and drink cocktails out of porcelain teacups.',
      aesthetic: 'Gilded 1920s gangster parlor with hidden bookcase room',
      signatureOrder: 'Hooch in a Porcelain Teacup',
      secretTip: 'Beer bottles arrive wrapped in brown paper bags just like 1925.',
      walkNote: '7 min walk to Double Chicken Please',
      isSpeakeasy: true,
    },
    {
      name: 'Double Chicken Please',
      neighborhood: 'Lower East Side',
      address: '115 Allen St',
      gimmickTag: 'Liquid-Food Culinary Cocktails',
      gimmickHook:
        'World-famous back room ("The Coop") transforms iconic dishes into surreal, crystal-clear cocktails that taste uncannily like Cold Pizza or Waldorf Salad.',
      aesthetic: 'Sleek industrial design lab',
      signatureOrder: 'Cold Pizza Cocktail & Mochi Donut Chicken Sandwich',
      secretTip: 'Front room ("Free Range") is walk-in friendly with tap cocktails if the Coop line is long.',
      walkNote: '9 min walk to Chinatown',
    },
    {
      name: 'Apothéke',
      neighborhood: 'Chinatown',
      address: '9 Doyers St',
      gimmickTag: 'Lab-Coat Botanical Apothecary',
      gimmickHook:
        'Hidden on crooked Doyers Street behind an unmarked door: bartenders in white lab coats mix "prescriptions" categorized by mood (Euphoric, Aphrodisiac, Painkillers).',
      aesthetic: '19th-century European apothecary with glowing green bottles',
      signatureOrder: 'Deal Closer or House Botanical Prescription',
      secretTip: 'Look for the tiny "Chemist" sign halfway down the curve of Doyers St.',
      walkNote: '12 min walk west',
      isSpeakeasy: true,
    },
    {
      name: 'Paradise Lost',
      neighborhood: 'East Village',
      address: '100 2nd Ave',
      gimmickTag: 'Heavy-Metal Tiki Purgatory',
      gimmickHook:
        'Subterranean tiki bar themed around an infernal island with flaming scorpion bowls, horror-movie decor, and glowing volcanic booths.',
      aesthetic: 'Goth-rock tropical underworld',
      signatureOrder: 'Flaming Scorpion Bowl for the Crew',
      secretTip: 'Ask for the back volcanic booth if you have 4+ people.',
      walkNote: '8 min walk',
    },
    {
      name: 'Marie’s Crisis Cafe',
      neighborhood: 'West Village',
      address: '59 Grove St',
      gimmickTag: 'Basement Broadway Piano Sing-Along',
      gimmickHook:
        'Zero pretension, maximum volume: a packed basement piano bar where strangers and Broadway pros belt showtunes together all night.',
      aesthetic: 'Historic wood-paneled Village tavern',
      signatureOrder: 'Cash-Only Well Drink & Full-Volume Chorus',
      secretTip: 'Bring cash for drinks and tips for the pianist.',
      walkNote: 'Final stop',
    },
    {
      name: 'Patent Pending',
      neighborhood: 'NoMad',
      address: '49 W 27th St',
      gimmickTag: 'Nikola Tesla’s Secret Coffee-Shop Bar',
      gimmickHook:
        'Hidden behind a secret wall in a daytime coffee shop inside the historic Radio Wave Building where Nikola Tesla actually lived and conducted experiments.',
      aesthetic: 'Dark brick laboratory & moody Edison glow',
      signatureOrder: 'Tesla-Inspired Smoked Cocktail',
      secretTip: 'Menu is organized by "frequencies" — Energy, Light, Sound, and Vibration.',
      walkNote: 'Final stop',
      isSpeakeasy: true,
    },
  ],
  chicago: [
    {
      name: 'The Drifter',
      neighborhood: 'River North',
      address: '676 N Orleans St',
      gimmickTag: 'Tarot-Card Underground Speakeasy',
      gimmickHook:
        'Real 1920s basement speakeasy underneath the Green Door Tavern where the cocktail menu is dealt to you on illustrated tarot cards.',
      aesthetic: 'Velvet-draped Prohibition burlesque cellar',
      signatureOrder: 'Whatever Tarot Card You Draw',
      secretTip: 'Walk straight to the bookshelf in the basement of Green Door Tavern.',
      walkNote: '10 min walk',
      isSpeakeasy: true,
    },
    {
      name: 'Three Dots and a Dash',
      neighborhood: 'River North',
      address: '435 N Clark St',
      gimmickTag: 'Alleyway Skull-Wall Tiki Cave',
      gimmickHook:
        'Enter down a hidden alley staircase framed by tiki torches and a wall of ceramic skulls into an elaborate underground tropical hideaway.',
      aesthetic: 'Theatrical subterranean tiki temple',
      signatureOrder: 'Treasure Chest Shareable Bowl',
      secretTip: 'Look for the blue-lit alley door off Hubbard Street.',
      walkNote: '12 min hop',
      isSpeakeasy: true,
    },
    {
      name: 'The Violet Hour',
      neighborhood: 'Wicker Park',
      address: '1520 N Damen Ave',
      gimmickTag: 'Mural-Hidden Salon',
      gimmickHook:
        'Find the seamless hidden door painted right into a rotating street-art mural; inside are soaring blue curtains, chandeliers, and marble bars.',
      aesthetic: 'High-drama candlelit cocktail cathedral',
      signatureOrder: 'Juliet & Romeo or Seasonal Flight',
      secretTip: 'No standing room — put your name in and grab a quick bite nearby.',
      walkNote: '8 min walk',
      isSpeakeasy: true,
    },
    {
      name: 'Emporium Arcade Bar',
      neighborhood: 'Logan Square',
      address: '2363 N Milwaukee Ave',
      gimmickTag: 'Massive Arcade & Pinball Hall',
      gimmickHook:
        'Huge mural-covered warehouse packed with retro arcade games, pinball, air hockey, and foosball.',
      aesthetic: 'Neon street-art playground',
      signatureOrder: 'Local Draft + Pinball Tournament',
      secretTip: 'Winner of air hockey chooses the next bar.',
      walkNote: '9 min walk',
      isGame: true,
    },
    {
      name: 'Green Mill Cocktail Lounge',
      neighborhood: 'Uptown',
      address: '4802 N Broadway',
      gimmickTag: 'Al Capone’s 1907 Jazz Booth',
      gimmickHook:
        'Authentic Roaring Twenties jazz palace complete with Al Capone’s original corner booth (facing both doors) and underground escape tunnels.',
      aesthetic: 'Unchanged 1920s emerald-and-gold jazz hall',
      signatureOrder: 'Classic Martini (Cash Only)',
      secretTip: 'Cash only and zero talking during the jazz solo!',
      walkNote: 'Final stop',
    },
  ],
};

function matchGemArea(areaRaw: string): string | null {
  const a = areaRaw.toLowerCase();
  if (a.includes('brooklyn') || a.includes('greenpoint') || a.includes('williamsburg') || a.includes('bushwick') || a.includes('gowanus') || a.includes('bk')) {
    return 'brooklyn';
  }
  if (a.includes('manhattan') || a.includes('east village') || a.includes('west village') || a.includes('les') || a.includes('lower east') || a.includes('chinatown') || a.includes('nyc') || a.includes('new york')) {
    return 'manhattan';
  }
  if (a.includes('chicago') || a.includes('river north') || a.includes('wicker') || a.includes('logan')) {
    return 'chicago';
  }
  return null;
}

function generateProceduralGems(area: string, count: number): GemTemplate[] {
  const cap = area.trim().replace(/\b\w/g, (l) => l.toUpperCase()) || 'Downtown';
  const templates: GemTemplate[] = [
    {
      name: `The Back-Door Laundromat (${cap})`,
      neighborhood: cap,
      address: '114 Side Alley',
      gimmickTag: 'Secret Front-Shop Entrance',
      gimmickHook: `Disguised behind an everyday storefront in ${cap}; push through the unmarked back door into a hidden cocktail room.`,
      aesthetic: 'Neon speakeasy & hidden curiosities',
      signatureOrder: 'House Secret Menu Highball',
      secretTip: 'Ask the bartender about the off-menu house infusion.',
      walkNote: '8 min walk',
      isSpeakeasy: true,
    },
    {
      name: `Velvet & Vinyl Listening Room`,
      neighborhood: cap,
      address: '248 Arts Row',
      gimmickTag: 'Hi-Fi Japanese Listening Bar',
      gimmickHook: 'Floor-to-ceiling vinyl shelves, custom horn speakers, and hand-carved crystal ice.',
      aesthetic: 'Warm cedar wood & warm amber glow',
      signatureOrder: 'Yuzu Whisky Highball',
      secretTip: 'Sit near the turntable booth to watch the vinyl selector work.',
      walkNote: '10 min walk',
    },
    {
      name: `Neon Arcade & Pinball Social`,
      neighborhood: cap,
      address: '390 Market Ave',
      gimmickTag: 'Vintage Pinball & Skeeball',
      gimmickHook: 'Packed with restored 80s/90s pinball machines, skeeball lanes, and throwback cocktails.',
      aesthetic: 'Glowing retro arcade',
      signatureOrder: 'Draft Flight + Token Cup',
      secretTip: 'Run a 1-round crew pinball tournament before leaving.',
      walkNote: '7 min walk',
      isGame: true,
    },
    {
      name: `The Apothecary Cellar`,
      neighborhood: cap,
      address: '512 Old Quarter',
      gimmickTag: 'Botanical Lab Cocktails',
      gimmickHook: 'Menus organized by mood and flavor alchemy with smoking herbs and vintage glassware.',
      aesthetic: 'Candlelit 19th-century apothecary',
      signatureOrder: 'Smoked Rosemary Elixir',
      secretTip: 'Tell the bartender one flavor you love and let them improvise.',
      walkNote: '9 min walk',
      isSpeakeasy: true,
    },
    {
      name: `Skyline Observatory Lounge`,
      neighborhood: cap,
      address: '640 Tower Pl',
      gimmickTag: 'Panoramic Rooftop Aesthetic',
      gimmickHook: 'Dramatic wraparound city views paired with theatrical cocktails to close out the crawl.',
      aesthetic: 'Art Deco glass & night skyline',
      signatureOrder: 'House Martini Finale',
      secretTip: 'Step out onto the corner terrace for the crew photo.',
      walkNote: 'Final stop',
    },
    {
      name: `The Hidden Bookshop Bar`,
      neighborhood: cap,
      address: '722 Elm St',
      gimmickTag: 'Rotating Bookshelf Door',
      gimmickHook: 'Pull the brass lamp on the third shelf to swing open a secret library lounge.',
      aesthetic: 'Moody dark academia & leather armchairs',
      signatureOrder: 'Espresso Martini or Old Fashioned',
      secretTip: 'Check the stamped library cards under your coaster.',
      walkNote: '8 min walk',
      isSpeakeasy: true,
    },
  ];
  return Array.from({ length: count }, (_, i) => templates[i % templates.length]);
}

export function createDemoGemCrawl(): GemCrawl {
  const stops: GemBarStop[] = GEM_AREAS.brooklyn.slice(0, 5).map((t, idx) => ({
    id: `gem-${idx + 1}`,
    number: idx + 1,
    name: t.name,
    neighborhood: t.neighborhood,
    address: t.address,
    gimmickTag: t.gimmickTag,
    gimmickHook: t.gimmickHook,
    aesthetic: t.aesthetic,
    signatureOrder: t.signatureOrder,
    secretTip: t.secretTip,
    walkNote: idx < 4 ? t.walkNote : undefined,
    ratings:
      idx === 0
        ? [
            {
              reviewer: 'Aron',
              gimmick: 9.8,
              aesthetic: 9.2,
              drinks: 8.4,
              score10: 9.2,
              note: 'Walking past real washing machines into a 30-machine pinball bar never gets old.',
            },
          ]
        : [],
  }));

  return {
    id: 'bk-oddball-gems',
    title: 'Brooklyn Oddballs & Gimmicks',
    area: 'Brooklyn, NYC',
    subtitle:
      'Skip generic dive bars: secret laundromat doors, shipwreck cocktail dens, indoor shuffleboard, and neon astrology lounges.',
    stops,
    createdAt: new Date().toISOString(),
  };
}

export function planAiGemCrawl(params: { area: string; stopCount?: number }): GemCrawl {
  const areaClean = params.area.trim() || 'Brooklyn';
  const count = Math.min(8, Math.max(3, params.stopCount || 5));
  const key = matchGemArea(areaClean);
  const pool = key ? GEM_AREAS[key] : generateProceduralGems(areaClean, count);
  const chosen =
    pool.length >= count
      ? pool.slice(0, count)
      : [...pool, ...generateProceduralGems(areaClean, count - pool.length)];

  const stops: GemBarStop[] = chosen.map((t, idx) => ({
    id: `gem-${Date.now()}-${idx + 1}`,
    number: idx + 1,
    name: t.name,
    neighborhood: t.neighborhood,
    address: t.address,
    gimmickTag: t.gimmickTag,
    gimmickHook: t.gimmickHook,
    aesthetic: t.aesthetic,
    signatureOrder: t.signatureOrder,
    secretTip: t.secretTip,
    walkNote: idx < count - 1 ? t.walkNote : undefined,
    ratings: [],
  }));

  return {
    id: `gemcrawl-${Date.now()}`,
    title: `${areaClean} Hidden Gems Crawl`,
    area: areaClean,
    subtitle: `${count} wild-aesthetic, secret-entrance, and gimmick bars curated for ${areaClean}.`,
    stops,
    createdAt: new Date().toISOString(),
  };
}

function getBackupGems(crawl: GemCrawl): GemTemplate[] {
  const key = matchGemArea(crawl.area) || matchGemArea(crawl.title);
  const primary = key ? GEM_AREAS[key] : [];
  const otherNyc =
    key === 'brooklyn'
      ? GEM_AREAS.manhattan
      : key === 'manhattan'
        ? GEM_AREAS.brooklyn
        : [];
  return [...primary, ...otherNyc, ...generateProceduralGems(crawl.area, 6)];
}

export function swapGemStop(
  crawl: GemCrawl,
  stopId: string,
  opts?: { preferSpeakeasy?: boolean; preferGame?: boolean; preferClose?: boolean }
): { updated: GemCrawl; oldName: string; newName: string; newHood: string; newGimmick: string } {
  const target = crawl.stops.find((s) => s.id === stopId);
  if (!target) {
    return { updated: crawl, oldName: '', newName: '', newHood: '', newGimmick: '' };
  }
  const existing = new Set(crawl.stops.map((s) => s.name.toLowerCase()));
  const pool = getBackupGems(crawl).filter((t) => !existing.has(t.name.toLowerCase()));

  let pick: GemTemplate | undefined;
  if (opts?.preferSpeakeasy) pick = pool.find((t) => t.isSpeakeasy);
  if (!pick && opts?.preferGame) pick = pool.find((t) => t.isGame);
  if (!pick && opts?.preferClose) {
    const hoods = new Set(crawl.stops.map((s) => s.neighborhood.toLowerCase()));
    pick = pool.find((t) => hoods.has(t.neighborhood.toLowerCase()));
  }
  if (!pick) {
    pick = pool[Math.floor(Math.random() * Math.min(pool.length, 4))] || generateProceduralGems(crawl.area, 1)[0];
  }

  const nextStops = crawl.stops.map((s, idx) =>
    s.id === stopId
      ? {
          ...s,
          id: `gem-${Date.now()}-${idx + 1}`,
          name: pick.name,
          neighborhood: pick.neighborhood,
          address: pick.address,
          gimmickTag: pick.gimmickTag,
          gimmickHook: pick.gimmickHook,
          aesthetic: pick.aesthetic,
          signatureOrder: pick.signatureOrder,
          secretTip: pick.secretTip,
          walkNote: idx < crawl.stops.length - 1 ? (opts?.preferClose ? '6 min walk (closer stop)' : pick.walkNote) : undefined,
          ratings: [],
        }
      : s
  );

  return {
    updated: { ...crawl, stops: nextStops },
    oldName: target.name,
    newName: pick.name,
    newHood: pick.neighborhood,
    newGimmick: pick.gimmickTag,
  };
}

export function tweakGemCrawl(
  crawl: GemCrawl,
  promptRaw: string
): { updated: GemCrawl; reply: string } {
  const p = promptRaw.toLowerCase().trim();

  if (/\b(add|another|one more|extra)\b/.test(p) && !/\b(swap|replace)\b/.test(p)) {
    const existing = new Set(crawl.stops.map((s) => s.name.toLowerCase()));
    const pool = getBackupGems(crawl).filter((t) => !existing.has(t.name.toLowerCase()));
    const pick = pool[0] || generateProceduralGems(crawl.area, 1)[0];
    const nextNum = crawl.stops.length + 1;
    const added: GemBarStop = {
      id: `gem-${Date.now()}-${nextNum}`,
      number: nextNum,
      name: pick.name,
      neighborhood: pick.neighborhood,
      address: pick.address,
      gimmickTag: pick.gimmickTag,
      gimmickHook: pick.gimmickHook,
      aesthetic: pick.aesthetic,
      signatureOrder: pick.signatureOrder,
      secretTip: pick.secretTip,
      ratings: [],
    };
    const prev = crawl.stops.map((s, i) =>
      i === crawl.stops.length - 1 ? { ...s, walkNote: '9 min walk to finale' } : s
    );
    return {
      updated: { ...crawl, stops: [...prev, added] },
      reply: `Added Stop #${nextNum}: ${pick.name} (${pick.neighborhood}) — ${pick.gimmickTag}.`,
    };
  }

  if (/\b(shorter|fewer|cut last|remove last|too many)\b/.test(p) && crawl.stops.length > 2) {
    const dropped = crawl.stops[crawl.stops.length - 1];
    const trimmed = crawl.stops.slice(0, -1).map((s, i, arr) =>
      i === arr.length - 1 ? { ...s, walkNote: undefined } : s
    );
    return {
      updated: { ...crawl, stops: trimmed },
      reply: `Trimmed to ${trimmed.length} stops by dropping ${dropped.name}.`,
    };
  }

  const wantsCloser = /\b(far|distance|closer|walk|tighter|too long)\b/.test(p);
  const wantsSpeakeasy = /\b(speakeasy|secret|hidden|door|mystery|gimmick)\b/.test(p);
  const wantsGame = /\b(game|pinball|arcade|shuffleboard|interactive|play)\b/.test(p);

  let target = crawl.stops.find((s) => {
    const tokens = s.name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    return tokens.some((tok) => p.includes(tok));
  });

  if (!target) {
    const numMatch = p.match(/(?:#|stop\s*|bar\s*)(\d+)/);
    if (numMatch) {
      const idx = Number(numMatch[1]) - 1;
      if (idx >= 0 && idx < crawl.stops.length) target = crawl.stops[idx];
    }
  }

  if (!target) {
    target =
      crawl.stops.find((s) => s.ratings.length === 0) ||
      crawl.stops[crawl.stops.length - 1];
  }

  const res = swapGemStop(crawl, target.id, {
    preferClose: wantsCloser,
    preferSpeakeasy: wantsSpeakeasy,
    preferGame: wantsGame,
  });

  const reason = wantsCloser
    ? 'for a closer neighborhood walk'
    : wantsSpeakeasy
      ? 'for a wilder secret-entrance speakeasy'
      : wantsGame
        ? 'for an interactive game bar'
        : 'for a fresh gimmick gem';

  return {
    updated: res.updated,
    reply: `Swapped out ${res.oldName} ${reason} -> put in ${res.newName} (${res.newHood}: ${res.newGimmick}).`,
  };
}
