import { roundCriteriaWeights } from './criteriaWeights';
import type { CrawlStop, CrewMember, Criterion, FoodCrawl } from './types';

export const CREW_COLORS = ['#d9381e', '#2e7d47', '#2563eb', '#9333ea', '#c4742a', '#0d9488'];

export function computeRatingScore(
  criteria: Criterion[],
  scores: Record<string, number>
): { raw: number; maxPossible: number; score10: number } {
  const maxPossible = criteria.reduce((sum, c) => sum + c.max, 0);
  const raw = criteria.reduce((sum, c) => sum + (scores[c.key] ?? 0), 0);
  const score10 = maxPossible > 0 ? Math.round((raw / maxPossible) * 100) / 10 : 0;
  return { raw: Math.round(raw * 10) / 10, maxPossible, score10 };
}

function getRawCriteriaForCuisine(cuisineRaw: string): { emoji: string; criteria: Criterion[] } {
  const c = cuisineRaw.toLowerCase();

  if (c.includes('pizza') || c.includes('slice')) {
    return {
      emoji: '🍕',
      criteria: [
        { key: 'sauce', label: 'Sauce', max: 12, step: 0.1, nudge: 0.1, hint: 'Tang, balance, brightness' },
        { key: 'crust', label: 'Crust', max: 12, step: 0.1, nudge: 0.1, hint: 'Char, chew, flavor' },
        { key: 'crispiness', label: 'Crispiness', max: 10, step: 0.1, nudge: 0.1, hint: 'Undercarriage and zero flop' },
        { key: 'cheese', label: 'Cheese', max: 10, step: 0.1, nudge: 0.1, hint: 'Melt, pull, quality' },
        { key: 'thin', label: 'Thin', max: 8, step: 0.1, nudge: 0.1, hint: 'Ratio and foldability' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole bite comes together' },
      ],
    };
  }

  if (c.includes('thai') || c.includes('curry') || c.includes('noodle')) {
    return {
      emoji: '🌶️',
      criteria: [
        { key: 'balance', label: 'Sweet / Sour / Salty', max: 15, step: 0.1, nudge: 0.1, hint: 'Classic Thai flavor balance' },
        { key: 'heat', label: 'Spice & Heat', max: 15, step: 0.1, nudge: 0.1, hint: 'Chili kick without masking flavor' },
        { key: 'wok', label: 'Wok Hei & Texture', max: 12, step: 0.1, nudge: 0.1, hint: 'Smoky char and noodle bounce' },
        { key: 'aromatics', label: 'Herbs & Aromatics', max: 12, step: 0.1, nudge: 0.1, hint: 'Thai basil, lime leaf, galangal' },
        { key: 'overall', label: 'Overall', max: 46, step: 0.5, nudge: 0.5, hint: 'How the whole dish comes together' },
      ],
    };
  }

  if (c.includes('ramen') || c.includes('pho') || c.includes('soup')) {
    return {
      emoji: '🍜',
      criteria: [
        { key: 'broth', label: 'Broth Depth', max: 16, step: 0.1, nudge: 0.1, hint: 'Richness, umami, collagen body' },
        { key: 'noodles', label: 'Noodle Chew', max: 14, step: 0.1, nudge: 0.1, hint: 'Snap, spring, broth cling' },
        { key: 'toppings', label: 'Protein & Egg', max: 12, step: 0.1, nudge: 0.1, hint: 'Chashu tenderness and jammy yolk' },
        { key: 'aroma', label: 'Tare & Aroma Oil', max: 10, step: 0.1, nudge: 0.1, hint: 'First-sip fragrance and seasoning' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole bowl comes together' },
      ],
    };
  }

  if (c.includes('taco') || c.includes('burrito') || c.includes('mexican')) {
    return {
      emoji: '🌮',
      criteria: [
        { key: 'tortilla', label: 'Tortilla', max: 15, step: 0.1, nudge: 0.1, hint: 'Fresh nixtamal corn or pillowy flour' },
        { key: 'filling', label: 'Meat & Sear', max: 15, step: 0.1, nudge: 0.1, hint: 'Juiciness, crispy edges, seasoning' },
        { key: 'salsa', label: 'Salsa & Heat', max: 12, step: 0.1, nudge: 0.1, hint: 'Brightness, smoke, kick' },
        { key: 'ratio', label: 'Bite Ratio', max: 10, step: 0.1, nudge: 0.1, hint: 'Structural integrity to the last bite' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole taco comes together' },
      ],
    };
  }

  if (c.includes('bagel') || c.includes('bakery') || c.includes('pastry')) {
    return {
      emoji: '🥯',
      criteria: [
        { key: 'crust', label: 'Exterior Blister', max: 15, step: 0.1, nudge: 0.1, hint: 'Kettle-boiled gloss and crackle' },
        { key: 'chew', label: 'Crumb & Chew', max: 15, step: 0.1, nudge: 0.1, hint: 'Dense, malty interior pull' },
        { key: 'schmear', label: 'Schmear / Filling', max: 12, step: 0.1, nudge: 0.1, hint: 'Freshness, generous ratio' },
        { key: 'warmth', label: 'Freshness', max: 10, step: 0.1, nudge: 0.1, hint: 'Straight-out-of-the-oven factor' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole bite comes together' },
      ],
    };
  }

  if (c.includes('ice cream') || c.includes('gelato') || c.includes('dessert') || c.includes('cookie')) {
    return {
      emoji: '🍦',
      criteria: [
        { key: 'texture', label: 'Texture & Scoop', max: 15, step: 0.1, nudge: 0.1, hint: 'Creaminess, density, zero ice crystals' },
        { key: 'flavor', label: 'Flavor Clarity', max: 15, step: 0.1, nudge: 0.1, hint: 'True ingredients, not just sugar' },
        { key: 'sweetness', label: 'Sweetness Balance', max: 12, step: 0.1, nudge: 0.1, hint: 'Rich without being cloying' },
        { key: 'vessel', label: 'Cone / Mix-ins', max: 10, step: 0.1, nudge: 0.1, hint: 'Crunch, contrast, finish' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole scoop comes together' },
      ],
    };
  }

  if (c.includes('burger') || c.includes('smash')) {
    return {
      emoji: '🍔',
      criteria: [
        { key: 'patty', label: 'Patty & Lace', max: 16, step: 0.1, nudge: 0.1, hint: 'Maillard crust and beef flavor' },
        { key: 'bun', label: 'Bun', max: 12, step: 0.1, nudge: 0.1, hint: 'Toasted potato roll squish' },
        { key: 'cheese', label: 'Cheese & Sauce', max: 14, step: 0.1, nudge: 0.1, hint: 'Melt and tangy-savory drip' },
        { key: 'fries', label: 'Side / Fries', max: 10, step: 0.1, nudge: 0.1, hint: 'Crispness and salt' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole burger comes together' },
      ],
    };
  }

  if (c.includes('coffee') || c.includes('espresso') || c.includes('matcha')) {
    return {
      emoji: '☕',
      criteria: [
        { key: 'extraction', label: 'Extraction & Body', max: 15, step: 0.1, nudge: 0.1, hint: 'Syrupy crema, zero bitterness' },
        { key: 'notes', label: 'Tasting Notes', max: 15, step: 0.1, nudge: 0.1, hint: 'Clarity, sweetness, acidity' },
        { key: 'milk', label: 'Microfoam / Temp', max: 12, step: 0.1, nudge: 0.1, hint: 'Silky texture and drinkable heat' },
        { key: 'vibe', label: 'Cafe Vibe', max: 10, step: 0.1, nudge: 0.1, hint: 'Seating, playlist, baristas' },
        { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole cup comes together' },
      ],
    };
  }

  return {
    emoji: '🍽️',
    criteria: [
      { key: 'flavor', label: 'Flavor Depth', max: 15, step: 0.1, nudge: 0.1, hint: 'Seasoning, balance, punch' },
      { key: 'texture', label: 'Texture & Execution', max: 15, step: 0.1, nudge: 0.1, hint: 'Cook, contrast, craft' },
      { key: 'signature', label: 'Signature Factor', max: 12, step: 0.1, nudge: 0.1, hint: 'Memorable dish identity' },
      { key: 'vibe', label: 'Vibe & Pace', max: 10, step: 0.1, nudge: 0.1, hint: 'Energy, hospitality, value' },
      { key: 'overall', label: 'Overall', max: 48, step: 0.5, nudge: 0.5, hint: 'How the whole bite comes together' },
    ],
  };
}

export function getCriteriaForCuisine(cuisineRaw: string): { emoji: string; criteria: Criterion[] } {
  const preset = getRawCriteriaForCuisine(cuisineRaw);
  return { ...preset, criteria: roundCriteriaWeights(preset.criteria) };
}

interface SpotTemplate {
  name: string;
  neighborhood: string;
  address: string;
  order: string;
  vibeNote: string;
  transitText: string;
  transitLine?: string;
  lat?: number;
  lng?: number;
}

const CURATED_DB: Record<string, SpotTemplate[]> = {
  'nyc:pizza': [
    {
      name: 'Scarr’s Pizza',
      neighborhood: 'Lower East Side',
      address: '35 Orchard St',
      order: 'Hot Boi & Sicilian Square',
      vibeNote: 'House-milled grain dough, retro wood-paneled diner vibe, crisp undercarriage.',
      transitText: '8 min walk west',
      lat: 40.71522,
      lng: -73.99102,
    },
    {
      name: 'Una Pizza Napoletana',
      neighborhood: 'Lower East Side',
      address: '175 Orchard St',
      order: 'Margherita Pizza',
      vibeNote: 'A careful, naturally leavened Neapolitan pie from a neighborhood institution.',
      transitText: '8 min walk north',
      lat: 40.72248,
      lng: -73.99012,
    },
    {
      name: 'Ceres Pizza',
      neighborhood: 'Nolita',
      address: '164 Mott St',
      order: 'Classic Cheese & Vodka Pie',
      vibeNote: 'Fine-dining pedigree turned razor-thin NYC slice obsession.',
      transitText: '4 min walk north',
      lat: 40.72092,
      lng: -73.99529,
    },
    {
      name: 'Lombardi’s',
      neighborhood: 'Nolita',
      address: '32 Spring St',
      order: 'Classic Margherita Pie',
      vibeNote: 'Coal-oven char and a classic New York slice-house finish.',
      transitText: '2 min walk north',
      lat: 40.72166,
      lng: -73.99552,
    },
    {
      name: 'Rubirosa',
      neighborhood: 'Nolita',
      address: '235 Mulberry St',
      order: 'Tie-Dye Vodka & Pesto Pie',
      vibeNote: 'Paper-thin Staten Island style crust with swirling tomato, vodka, and pesto.',
      transitText: '4 min walk south',
      lat: 40.72263,
      lng: -73.99558,
    },
    {
      name: 'Prince Street Pizza',
      neighborhood: 'Nolita',
      address: '27 Prince St',
      order: 'Spicy Spring Square',
      vibeNote: 'Crisp Sicilian squares with a signature spicy pepperoni finish.',
      transitText: '2 min walk north',
      lat: 40.72319,
      lng: -73.99452,
    },
    {
      name: '2 Bros Pizza',
      neighborhood: 'East Village',
      address: '32 St Marks Pl',
      order: 'Classic Cheese Slice',
      vibeNote: 'A quick neighborhood slice with a crisp, foldable crust.',
      transitText: '8 min walk northeast',
      lat: 40.72847,
      lng: -73.98934,
    },
    {
      name: 'Joe’s Pizza',
      neighborhood: 'East Village',
      address: '150 E 14th St',
      order: 'Classic Cheese Slice',
      vibeNote: 'A classic New York slice with a well-browned, crisp base.',
      transitText: '7 min walk north',
      lat: 40.73391,
      lng: -73.98951,
    },
  ],
  'nyc:thai': [
    {
      name: 'Fish Cheeks',
      neighborhood: 'NoHo',
      address: '55 Bond St',
      order: 'Coconut Crab Curry & Zabb Wings',
      vibeNote: 'Bright, loud, fiery seafood-forward Thai. Start with the wings before the heat builds.',
      transitText: '11 min walk east to East Village',
      lat: 40.7257377,
      lng: -73.9927035,
    },
    {
      name: 'Soothr',
      neighborhood: 'East Village',
      address: '204 E 13th St',
      order: 'Koong Karee & Sukhothai Noodle Soup',
      vibeNote: 'Silky noodle bar energy with deep regional broths and killer cocktails.',
      transitText: '9 min walk south on 2nd Ave',
      lat: 40.7322692,
      lng: -73.9873518,
    },
    {
      name: 'Thai Diner',
      neighborhood: 'Nolita',
      address: '186 Mott St',
      order: 'Thai Disco Fries & Khao Soi',
      vibeNote: 'Retro diner booths meets bold Thai comfort. Split the khao soi so you save room.',
      transitText: '14 min on F train to Elmhurst',
      transitLine: 'F',
      lat: 40.7207443,
      lng: -73.9957016,
    },
    {
      name: 'SriPraPhai',
      neighborhood: 'Woodside',
      address: '64-13 39th Ave',
      order: 'Crispy Watercress Salad & Drunken Noodles',
      vibeNote: 'Queens legend. Order medium-spicy unless the whole crew is brave.',
      transitText: '8 min walk to Elmhurst Ave',
      lat: 40.746494,
      lng: -73.899213,
    },
    {
      name: 'Ayada Thai',
      neighborhood: 'Elmhurst',
      address: '77-08 Woodside Ave',
      order: 'Crispy Duck Panang & Papaya Salad',
      vibeNote: 'Zero-compromise spice levels and wok hei that hits the table sizzling.',
      transitText: '12 min on 7 train toward Midtown',
      transitLine: '7',
      lat: 40.7434245,
      lng: -73.8876193,
    },
    {
      name: 'Somtum Der',
      neighborhood: 'East Village',
      address: '85 Avenue A',
      order: 'Tum Thai Khai Kem & Moo Ping Skewers',
      vibeNote: 'Isan specialist with smoky grilled pork skewers and razor-sharp papaya salads.',
      transitText: '6 min walk to Alphabet City',
      lat: 40.7253267,
      lng: -73.9844468,
    },
    {
      name: 'Ugly Baby',
      neighborhood: 'Carroll Gardens',
      address: '407 Smith St',
      order: 'Khao Soi & Kang Hoh',
      vibeNote: 'Unapologetically regional and fiery. Keep Thai iced tea on standby.',
      transitText: '10 min walk north',
      lat: 40.6779351,
      lng: -73.9960483,
    },
    {
      name: 'Chalong',
      neighborhood: 'Hell’s Kitchen',
      address: '749 9th Ave',
      order: 'Southern Yellow Crab Curry & Roti',
      vibeNote: 'Southern Thai powerhouse with flaky roti built for scooping every drop of curry.',
      transitText: 'Final stop',
      lat: 40.7639563,
      lng: -73.9889775,
    },
  ],
  'nyc:ramen': [
    {
      name: 'Tonchin',
      neighborhood: 'Midtown',
      address: '13 W 36th St',
      order: 'Tokyo Tonkotsu & Smoked Dashi',
      vibeNote: 'House-made wavy noodles and rich, balanced pork-seafood broth.',
      transitText: '12 min on R/W to Union Square',
      transitLine: 'R',
      lat: 40.7503151,
      lng: -73.9844819,
    },
    {
      name: 'Ramen Ishida',
      neighborhood: 'Lower East Side',
      address: '122 Ludlow St',
      order: 'New Tokyo Style Shoyu',
      vibeNote: 'Crystal-clear chicken shoyu broth with insane aroma oil precision.',
      transitText: '7 min walk to East Village',
      lat: 40.7195965,
      lng: -73.9883524,
    },
    {
      name: 'Minca',
      neighborhood: 'East Village',
      address: '536 E 5th St',
      order: 'Shio Pork & Spicy Miso',
      vibeNote: 'Old-school NYC staple. Cash-only energy and deep, comforting bowls.',
      transitText: '8 min walk west',
      lat: 40.7240023,
      lng: -73.9829652,
    },
    {
      name: 'Nakamura',
      neighborhood: 'Lower East Side',
      address: '172 Delancey St',
      order: 'Torigara White Chicken & Tontoro',
      vibeNote: 'Tiny counter with Michelin-pedigree broth clarity.',
      transitText: '15 min on F train to Brooklyn',
      transitLine: 'F',
      lat: 40.7179656,
      lng: -73.9851246,
    },
    {
      name: 'Okiboru House of Tsukemen',
      neighborhood: 'Lower East Side',
      address: '117 Orchard St',
      order: 'Signature Dipping Tsukemen',
      vibeNote: 'Thick cold noodles dipped into a super-concentrated 12-hour fish-pork broth.',
      transitText: 'Final stop',
      lat: 40.7193755,
      lng: -73.9897046,
    },
  ],
  'nyc:tacos': [
    {
      name: 'Los Tacos No. 1',
      neighborhood: 'Chelsea Market',
      address: '75 9th Ave',
      order: 'Adobada on Corn with Everything',
      vibeNote: 'Spit-roasted pork shaved straight onto hand-pressed tortillas. Non-negotiable opener.',
      transitText: '14 min on L train to 1st Ave',
      transitLine: 'L',
      lat: 40.7420513,
      lng: -74.0048973,
    },
    {
      name: 'Taqueria Ramirez',
      neighborhood: 'Greenpoint',
      address: '94 Franklin St',
      order: 'Suadero & Campechano',
      vibeNote: 'Mexico City street-stall perfection with crispy confit beef and bright salsa verde.',
      transitText: '10 min walk toward Williamsburg',
      lat: 40.7278863,
      lng: -73.9570052,
    },
    {
      name: 'Birria-Landia',
      neighborhood: 'Williamsburg',
      address: '491 Metropolitan Ave',
      order: 'Taco de Birria + Consome Cup',
      vibeNote: 'Crisp red-dipped tortillas and rich spiced beef consome for dunking.',
      transitText: '15 min on G/L train',
      transitLine: 'G',
      lat: 40.7139819,
      lng: -73.9520455,
    },
    {
      name: 'Tacos El Bronco',
      neighborhood: 'Sunset Park',
      address: '4324 4th Ave',
      order: 'Al Pastor & Lengua',
      vibeNote: 'Brooklyn truck institution with generous scoops of pineapple and charred onions.',
      transitText: '12 min walk south',
      lat: 40.6500425,
      lng: -74.0091831,
    },
    {
      name: 'Carnitas Ramirez',
      neighborhood: 'East Village',
      address: '210 E 3rd St',
      order: 'Surtida & Costilla Carnitas',
      vibeNote: 'Every cut of slow-cooked pork, tender and crisp at the same time.',
      transitText: 'Final stop',
      lat: 40.7224776,
      lng: -73.982765,
    },
  ],
  'chicago:pizza': [
    {
      name: 'Vito & Nick’s',
      neighborhood: 'Ashburn',
      address: '8433 S Pulaski Rd',
      order: 'Sausage Tavern-Style Thin Crust',
      vibeNote: 'The blueprint for Chicago cracker-thin tavern cut. Crispy squares from edge to center.',
      transitText: '20 min drive north',
      lat: 41.7392889,
      lng: -87.7212823,
    },
    {
      name: 'Pequod’s Pizza',
      neighborhood: 'Lincoln Park',
      address: '2207 N Clybourn Ave',
      order: 'Caramelized Crust Pan Pepperoni',
      vibeNote: 'That famous charred cheese halo around the rim. Pace yourself here.',
      transitText: '12 min on Brown Line',
      transitLine: 'BRN',
      lat: 41.9219163,
      lng: -87.6643863,
    },
    {
      name: 'Spacca Napoli',
      neighborhood: 'Ravenswood',
      address: '1769 W Sunnyside Ave',
      order: 'Margherita & Pistacchio',
      vibeNote: 'Authentic leopard-spotted Neapolitan pies baked in a wood-fired oven.',
      transitText: '15 min walk south',
      lat: 41.9632016,
      lng: -87.6737278,
    },
    {
      name: 'Zarella Pizzeria',
      neighborhood: 'River North',
      address: '531 N Wells St',
      order: 'Artisan Tavern & Hot Honey',
      vibeNote: 'High-energy dining room with ultra-crisp dough and sharp provolone.',
      transitText: '10 min walk to West Loop',
      lat: 41.8917574,
      lng: -87.6337956,
    },
    {
      name: 'Lou Malnati’s',
      neighborhood: 'Gold Coast',
      address: '1120 N State St',
      order: 'Buttercrust Classic Deep Dish',
      vibeNote: 'Classic closer: flaky buttercrust, vine-ripened tomato sauce, and sliced mozzarella.',
      transitText: 'Final stop',
      lat: 41.9025581,
      lng: -87.6285189,
    },
  ],
  'chicago:thai': [
    {
      name: 'Sticky Rice',
      neighborhood: 'North Center',
      address: '4018 N Western Ave',
      order: 'Khao Soi & Northern Larb',
      vibeNote: 'Tiny, beloved Northern Thai gem with rich curry noodles and fiery salads.',
      transitText: '11 min drive to Uptown',
      lat: 41.9546741,
      lng: -87.6887791,
    },
    {
      name: 'Immm Rice & Beyond',
      neighborhood: 'Uptown',
      address: '4949 N Broadway',
      order: 'Boat Noodles & Crispy Pork Belly',
      vibeNote: 'Bangkok street-market counter with steam-table gems and bold spice.',
      transitText: '14 min on Red Line south',
      transitLine: 'RED',
      lat: 41.9720649,
      lng: -87.6598663,
    },
    {
      name: 'Aroy Thai',
      neighborhood: 'Ravenswood',
      address: '4656 N Damen Ave',
      order: 'Pad See Ew & Duck Curry',
      vibeNote: 'Deep wok char on the wide rice noodles and super consistent sauces.',
      transitText: '15 min toward Logan Square',
      lat: 41.966538,
      lng: -87.679232,
    },
    {
      name: 'Opart Thai House',
      neighborhood: 'West Town',
      address: '1906 S Western Ave',
      order: 'Tiger Cry Beef & Spicy Basil',
      vibeNote: 'Chicago institution with smoky grilled beef and serious chili heat.',
      transitText: '10 min walk to Pilsen edge',
      lat: 41.8555434,
      lng: -87.6858426,
    },
    {
      name: 'JJ Thai Street Food',
      neighborhood: 'West Town',
      address: '1715 W Chicago Ave',
      order: 'Crab Fried Rice & Thai Iced Tea',
      vibeNote: 'Casual counter serving fragrant, high-heat street classics.',
      transitText: 'Final stop',
      lat: 41.8958892,
      lng: -87.6704013,
    },
  ],
  'la:tacos': [
    {
      name: 'Leo’s Tacos Truck',
      neighborhood: 'Mid-City',
      address: '1515 S La Brea Ave',
      order: 'Al Pastor off the Trompo',
      vibeNote: 'Crisp pineapple flicked straight from the spit into your taco. Pure LA magic.',
      transitText: '12 min drive east',
      lat: 34.0468627,
      lng: -118.3451404,
    },
    {
      name: 'Mariscos Jalisco',
      neighborhood: 'Boyle Heights',
      address: '3040 E Olympic Blvd',
      order: 'Tacos de Camaron',
      vibeNote: 'Golden fried shrimp tacos drowned in cool avocado and fresh salsa.',
      transitText: '9 min drive to Arts District',
      lat: 34.0211071,
      lng: -118.2128274,
    },
    {
      name: 'Sonoratown',
      neighborhood: 'Downtown LA',
      address: '208 E 8th St',
      order: 'Costilla on Flour Tortilla',
      vibeNote: 'Mesquite-grilled carne asada wrapped in handmade San Luis Rio Colorado flour tortillas.',
      transitText: '10 min drive north',
      lat: 34.041615,
      lng: -118.252184,
    },
    {
      name: 'Villa’s Tacos',
      neighborhood: 'Highland Park',
      address: '5455 N Figueroa St',
      order: 'Blue Corn Quesataco Trio',
      vibeNote: 'Hand-pressed blue corn tortillas griddled with crispy cheese and crema.',
      transitText: '14 min drive west',
      lat: 34.1086004,
      lng: -118.1969425,
    },
    {
      name: 'Tire Shop Taqueria',
      neighborhood: 'South Central',
      address: '4077 S Avalon Blvd',
      order: 'Charcoal Carne Asada',
      vibeNote: 'Smoke-kissed beef chopped to order over glowing mesquite coals.',
      transitText: 'Final stop',
      lat: 33.9308738,
      lng: -118.2651646,
    },
  ],
};

function normalizeCityKey(city: string): string {
  const c = city.toLowerCase().trim();
  if (
    c.includes('new york') ||
    c === 'nyc' ||
    c.includes('manhattan') ||
    c.includes('brooklyn') ||
    /\b(les|nolita|lower east side|east village|west village|noho|soho|tribeca)\b/.test(c)
  ) return 'nyc';
  if (c.includes('chicago') || c === 'chi') return 'chicago';
  if (c.includes('los angeles') || c === 'la') return 'la';
  return c.replace(/[^a-z0-9]/g, '');
}

function normalizeCuisineKey(cuisine: string): string {
  const c = cuisine.toLowerCase().trim();
  if (c.includes('thai')) return 'thai';
  if (c.includes('pizza') || c.includes('slice')) return 'pizza';
  if (c.includes('ramen')) return 'ramen';
  if (c.includes('taco')) return 'tacos';
  return c.replace(/[^a-z0-9]/g, '');
}

function generateProceduralStops(city: string, cuisine: string, count: number): SpotTemplate[] {
  const capCuisine = cuisine.trim().replace(/\b\w/g, (l) => l.toUpperCase());
  const capCity = city.trim().replace(/\b\w/g, (l) => l.toUpperCase());

  const archetypes = [
    {
      prefix: 'House of',
      hood: 'Downtown',
      order: `Classic Signature ${capCuisine}`,
      vibe: `High-energy opener in ${capCity} to set the baseline score for the whole crew.`,
      transit: '9 min walk north',
    },
    {
      prefix: 'Little',
      hood: 'Arts District',
      order: `Chef’s Tasting Plate (${capCuisine})`,
      vibe: `Counter-service favorite known for bold seasoning and zero shortcuts.`,
      transit: '11 min walk east',
    },
    {
      prefix: 'Old Town',
      hood: 'Westside',
      order: `Spicy House Special`,
      vibe: `Neighborhood legend where regulars swear by the original recipe.`,
      transit: '8 min transit hop',
    },
    {
      prefix: 'Golden',
      hood: 'Midtown',
      order: `Crispy Shareable & House Classic`,
      vibe: `Great mid-crawl breather: split two plates so everyone stays in fighting shape.`,
      transit: '10 min walk south',
    },
    {
      prefix: 'Corner',
      hood: 'Market Quarter',
      order: `Late-Afternoon Cult Favorite`,
      vibe: `Small menu, massive flavor. Expect debate on the leaderboard after this bite.`,
      transit: '7 min walk west',
    },
    {
      prefix: 'Bistro',
      hood: 'Riverfront',
      order: `Modern Twist ${capCuisine}`,
      vibe: `Upscale execution with bright ingredients and crisp presentation.`,
      transit: '12 min walk',
    },
    {
      prefix: 'Midnight',
      hood: 'Old Quarter',
      order: `Street-Style Closer`,
      vibe: `Rowdy late-day stop that always steals a few 9+ scores.`,
      transit: '6 min walk',
    },
    {
      prefix: 'Grand',
      hood: 'Central Square',
      order: `The Finale Dish`,
      vibe: `Victory-lap finale to crown the undisputed #1 of ${capCity}.`,
      transit: 'Final stop',
    },
  ];

  return Array.from({ length: count }, (_, idx) => {
    const a = archetypes[idx % archetypes.length];
    return {
      name: `${a.prefix} ${capCuisine}`,
      neighborhood: `${a.hood}, ${capCity}`,
      address: `${110 + idx * 74} Main St`,
      order: a.order,
      vibeNote: a.vibe,
      transitText: idx === count - 1 ? 'Final stop' : a.transit,
    };
  });
}

export function generateAiFoodCrawl(params: {
  cuisine: string;
  city: string;
  stopCount?: number;
  crewNames: string[];
}): FoodCrawl {
  const cuisine = params.cuisine.trim() || 'Thai';
  const city = params.city.trim() || 'NYC';
  const count = Math.min(8, Math.max(3, params.stopCount || 5));

  const cityKey = normalizeCityKey(city);
  const cuisineKey = normalizeCuisineKey(cuisine);
  const dbKey = `${cityKey}:${cuisineKey}`;

  const curated = CURATED_DB[dbKey];
  const templates =
    curated && curated.length >= count
      ? curated.slice(0, count)
      : curated
        ? [...curated, ...generateProceduralStops(city, cuisine, count - curated.length)]
        : generateProceduralStops(city, cuisine, count);

  const { emoji, criteria } = getCriteriaForCuisine(cuisine);

  const crew: CrewMember[] = (params.crewNames.length ? params.crewNames : ['Aron', 'Josh']).map(
    (raw, i) => {
      const name = raw.trim();
      return {
        id: name.toLowerCase().replace(/[^a-z0-9]/g, '') + '-' + i,
        name,
        color: CREW_COLORS[i % CREW_COLORS.length],
      };
    }
  );

  // Schedule stops starting at 1:00 PM, 50 mins apart
  const startMinutes = 13 * 60;
  const stops: CrawlStop[] = templates.map((t, idx) => {
    const totalMin = startMinutes + idx * 50;
    const hr24 = Math.floor(totalMin / 60) % 24;
    const min = totalMin % 60;
    const suffix = hr24 >= 12 ? 'PM' : 'AM';
    const hr12 = hr24 % 12 === 0 ? 12 : hr24 % 12;
    const timeStr = `${hr12}:${min.toString().padStart(2, '0')} ${suffix}`;

    return {
      id: `stop-${Date.now()}-${idx}`,
      number: idx + 1,
      time: timeStr,
      name: t.name,
      neighborhood: t.neighborhood,
      address: t.address,
      order: t.order,
      vibeNote: t.vibeNote,
      lat: t.lat,
      lng: t.lng,
      transitToNext:
        idx < templates.length - 1
          ? [
              t.transitLine
                ? { mode: 'transit', line: t.transitLine, text: t.transitText }
                : { mode: 'walk', text: t.transitText },
            ]
          : undefined,
      ratings: {},
    };
  });

  const capCuisine = cuisine.replace(/\b\w/g, (l) => l.toUpperCase());
  const capCity = city.length <= 3 ? city.toUpperCase() : city.replace(/\b\w/g, (l) => l.toUpperCase());

  return {
    id: `crawl-${Date.now()}`,
    title: `${capCity} ${capCuisine} Crawl`,
    subtitle: `${count} curated stops across ${capCity}: taste, score, and crown the undisputed #1.`,
    cuisine: capCuisine,
    city: capCity,
    emoji,
    createdAt: new Date().toISOString(),
    isAiPlanned: true,
    crew,
    criteria,
    stops,
  };
}

function getBackupFoodTemplates(crawl: FoodCrawl): SpotTemplate[] {
  const dbKey = `${normalizeCityKey(crawl.city)}:${normalizeCuisineKey(crawl.cuisine)}`;
  const curated = CURATED_DB[dbKey] || [];
  const procedural = generateProceduralStops(crawl.city, crawl.cuisine, 10);
  return [...curated, ...procedural];
}

const nameKey = (n: string) => n.toLowerCase().replace(/[^a-z0-9]/g, '');

function pickFreshFoodTemplate(crawl: FoodCrawl, excludeNames: Set<string>, preferClose?: boolean): SpotTemplate {
  const pool = getBackupFoodTemplates(crawl);
  const candidates = pool.filter((t) => !excludeNames.has(nameKey(t.name)));
  if (candidates.length === 0) {
    const fallback = generateProceduralStops(crawl.city, crawl.cuisine, 1)[0];
    return { ...fallback, name: `${fallback.name} #${Math.floor(Math.random() * 90 + 10)}` };
  }
  if (preferClose) {
    const hoods = new Set(crawl.stops.map((s) => s.neighborhood.toLowerCase()));
    const closeMatch = candidates.find(
      (c) => hoods.has(c.neighborhood.toLowerCase()) || !c.transitLine
    );
    if (closeMatch) return closeMatch;
  }
  return candidates[Math.floor(Math.random() * Math.min(candidates.length, 4))];
}

export function swapFoodStop(
  crawl: FoodCrawl,
  stopId: string,
  opts?: { preferClose?: boolean }
): { updated: FoodCrawl; oldName: string; newName: string; newHood: string } {
  const existingNames = new Set(crawl.stops.map((s) => nameKey(s.name)));
  const target = crawl.stops.find((s) => s.id === stopId);
  if (!target) {
    return { updated: crawl, oldName: '', newName: '', newHood: '' };
  }
  const fresh = pickFreshFoodTemplate(crawl, existingNames, opts?.preferClose);
  const nextStops = crawl.stops.map((s, idx) =>
    s.id === stopId
      ? {
          ...s,
          id: `stop-${Date.now()}-${idx}`,
          name: fresh.name,
          neighborhood: fresh.neighborhood,
          address: fresh.address,
          order: fresh.order,
          vibeNote: fresh.vibeNote,
          transitToNext:
            idx < crawl.stops.length - 1
              ? [
                  {
                    mode: 'walk' as const,
                    text: opts?.preferClose ? '5 min walk (tighter route)' : fresh.transitText,
                  },
                ]
              : undefined,
          ratings: {},
        }
      : s
  );
  return {
    updated: { ...crawl, stops: nextStops },
    oldName: target.name,
    newName: fresh.name,
    newHood: fresh.neighborhood,
  };
}

export function tweakFoodCrawl(
  crawl: FoodCrawl,
  promptRaw: string
): { updated: FoodCrawl; reply: string } {
  const p = promptRaw.toLowerCase().trim();

  // Check if user wants to add a stop
  if (/\b(add|more stop|another stop|extra stop|one more)\b/.test(p) && !/\b(swap|replace|instead)\b/.test(p)) {
    const existingNames = new Set(crawl.stops.map((s) => nameKey(s.name)));
    const fresh = pickFreshFoodTemplate(crawl, existingNames, true);
    const nextNum = crawl.stops.length + 1;
    const newStop: CrawlStop = {
      id: `stop-${Date.now()}-${nextNum}`,
      number: nextNum,
      time: `${((12 + nextNum) % 12) || 12}:30 PM`,
      name: fresh.name,
      neighborhood: fresh.neighborhood,
      address: fresh.address,
      order: fresh.order,
      vibeNote: fresh.vibeNote,
      ratings: {},
    };
    const nextStops = crawl.stops.map((s, i) =>
      i === crawl.stops.length - 1
        ? { ...s, transitToNext: [{ mode: 'walk' as const, text: '8 min walk to finale' }] }
        : s
    );
    return {
      updated: { ...crawl, stops: [...nextStops, newStop] },
      reply: `Added Stop #${nextNum}: ${fresh.name} (${fresh.neighborhood}). Must order: ${fresh.order}.`,
    };
  }

  // Check if user wants fewer stops
  if (/\b(shorter|fewer|cut last|remove last|too many)\b/.test(p) && crawl.stops.length > 2) {
    const dropped = crawl.stops[crawl.stops.length - 1];
    const trimmed = crawl.stops.slice(0, -1).map((s, i, arr) =>
      i === arr.length - 1 ? { ...s, transitToNext: undefined } : s
    );
    return {
      updated: { ...crawl, stops: trimmed },
      reply: `Trimmed the route to ${trimmed.length} stops by dropping ${dropped.name}.`,
    };
  }

  const wantsCloser = /\b(far|distance|closer|walk|tighter|too long|subway|train)\b/.test(p);

  // Match by stop name or stop number (#2 / stop 2)
  let target = crawl.stops.find((s) => {
    const tokens = s.name
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, '')
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    return tokens.some((tok) => p.includes(tok));
  });

  if (!target) {
    const numMatch = p.match(/(?:#|stop\s*|number\s*)(\d+)/);
    if (numMatch) {
      const idx = Number(numMatch[1]) - 1;
      if (idx >= 0 && idx < crawl.stops.length) target = crawl.stops[idx];
    }
  }

  if (!target && wantsCloser) {
    // Pick a stop that currently uses transit, or the last unrated stop
    target =
      crawl.stops.find((s) => s.transitToNext?.some((t) => t.mode === 'transit')) ||
      [...crawl.stops].reverse().find((s) => Object.keys(s.ratings).length === 0) ||
      crawl.stops[crawl.stops.length - 1];
  }

  if (!target) {
    target =
      crawl.stops.find((s) => Object.keys(s.ratings).length === 0) ||
      crawl.stops[crawl.stops.length - 1];
  }

  const res = swapFoodStop(crawl, target.id, { preferClose: wantsCloser });
  const reasonNote = wantsCloser
    ? 'to tighten the walking distance'
    : 'for a fresh pick that fits the crawl better';
  return {
    updated: res.updated,
    reply: `Swapped out ${res.oldName} ${reasonNote} -> put in ${res.newName} (${res.newHood}).`,
  };
}
