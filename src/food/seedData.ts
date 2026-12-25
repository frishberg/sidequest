import type { FoodCrawl } from './types';
import { computeRatingScore, getCriteriaForCuisine } from './planner';

const pizzaMeta = getCriteriaForCuisine('pizza');
const thaiMeta = getCriteriaForCuisine('thai');

function makeRating(
  criteria: typeof pizzaMeta.criteria,
  reviewerId: string,
  scores: Record<string, number>,
  notes: string
) {
  const { raw, maxPossible, score10 } = computeRatingScore(criteria, scores);
  return {
    reviewerId,
    scores,
    raw,
    maxPossible,
    score10,
    notes,
    updatedAt: new Date().toISOString(),
  };
}

export const INITIAL_CRAWLS: FoodCrawl[] = [
  {
    id: 'two-bites-nyc-pizza',
    title: 'Two Bites: NYC Pizza',
    subtitle: 'Everyone knows the rules: score every undercarriage, crust, and cheese pull across NYC.',
    cuisine: 'Pizza',
    city: 'NYC',
    emoji: '🍕',
    createdAt: '2026-12-17T16:00:00Z',
    isAiPlanned: false,
    crew: [
      { id: 'aron', name: 'Aron', color: '#d9381e' },
      { id: 'josh', name: 'Josh', color: '#2e7d47' },
    ],
    criteria: pizzaMeta.criteria,
    stops: [
      {
        id: 'mamas-too',
        number: 1,
        time: '4:00 PM',
        name: "Mama's TOO!",
        neighborhood: 'Upper West Side',
        address: '2750 Broadway',
        order: 'House Slice & Cacio e Pepe Square',
        vibeNote: 'Crisp, lacy cheese edges and serious crunch right out of the deck oven.',
        transitToNext: [{ mode: 'transit', line: '1', text: '18 min downtown on the 1 train' }],
        ratings: {
          aron: makeRating(
            pizzaMeta.criteria,
            'aron',
            { sauce: 8.6, crust: 9.1, crispiness: 7.4, cheese: 7.2, thin: 4.8, overall: 33.5 },
            'Elite crunch on the square, unreal opener.'
          ),
          josh: makeRating(
            pizzaMeta.criteria,
            'josh',
            { sauce: 8.4, crust: 8.9, crispiness: 7.2, cheese: 7.1, thin: 4.9, overall: 32.5 },
            'Zero flop, bright sauce, sets the bar high.'
          ),
        },
      },
      {
        id: 'lindustrie',
        number: 2,
        time: '5:00 PM',
        name: "L'Industrie Pizzeria",
        neighborhood: 'West Village',
        address: '104 Christopher St',
        order: 'Burrata Slice & Classic Plain',
        vibeNote: 'Airy sourdough-adjacent crust with cold creamy burrata melting on contact.',
        transitToNext: [{ mode: 'walk', text: '8 min walk down Bleecker St' }],
        ratings: {
          aron: makeRating(
            pizzaMeta.criteria,
            'aron',
            { sauce: 9.2, crust: 9.5, crispiness: 7.7, cheese: 7.6, thin: 5.5, overall: 35.5 },
            'Might be the cleanest undercarriage in Manhattan.'
          ),
          josh: makeRating(
            pizzaMeta.criteria,
            'josh',
            { sauce: 9.1, crust: 9.3, crispiness: 7.6, cheese: 7.5, thin: 5.4, overall: 35.0 },
            'Burrata slice is pure magic. Worth the line.'
          ),
        },
      },
      {
        id: 'joes-carmine',
        number: 3,
        time: '5:45 PM',
        name: "Joe's Pizza",
        neighborhood: 'Greenwich Village',
        address: '7 Carmine St',
        order: 'Classic Cheese Slice',
        vibeNote: 'The textbook NYC street slice benchmark. Fold it once and eat on the sidewalk.',
        transitToNext: [{ mode: 'walk', text: '10 min walk to SoHo' }],
        ratings: {
          aron: makeRating(
            pizzaMeta.criteria,
            'aron',
            { sauce: 8.1, crust: 7.9, crispiness: 6.5, cheese: 6.8, thin: 5.3, overall: 31.0 },
            'Dependable classic, sweet sauce, great fold.'
          ),
        },
      },
      {
        id: 'scarrs',
        number: 4,
        time: '6:40 PM',
        name: "Scarr's Pizza",
        neighborhood: 'Lower East Side',
        address: '35 Orchard St',
        order: 'Hot Boi & Sicilian',
        vibeNote: 'House-milled grain flour gives the crust a nutty depth you taste immediately.',
        transitToNext: [{ mode: 'transit', line: 'F', text: '14 min across to Brooklyn' }],
        ratings: {},
      },
      {
        id: 'lucali',
        number: 5,
        time: '7:45 PM',
        name: 'Lucali',
        neighborhood: 'Carroll Gardens',
        address: '575 Henry St',
        order: 'Plain Pie with Fresh Basil & Calzone',
        vibeNote: 'Candlelit finale. Paper-thin crust rolled with a wine bottle and rich basil aroma.',
        ratings: {},
      },
    ],
  },
  {
    id: 'nyc-thai-crawl-preset',
    title: 'NYC Thai Crawl',
    subtitle: '5 fiery stops from NoHo to Queens: spice, wok hei, and khao soi showdown.',
    cuisine: 'Thai',
    city: 'NYC',
    emoji: '🌶️',
    createdAt: '2026-12-24T12:00:00Z',
    isAiPlanned: true,
    crew: [
      { id: 'aron', name: 'Aron', color: '#d9381e' },
      { id: 'josh', name: 'Josh', color: '#2e7d47' },
      { id: 'maya', name: 'Maya', color: '#2563eb' },
    ],
    criteria: thaiMeta.criteria,
    stops: [
      {
        id: 'fish-cheeks',
        number: 1,
        time: '1:00 PM',
        name: 'Fish Cheeks',
        neighborhood: 'NoHo',
        address: '55 Bond St',
        order: 'Coconut Crab Curry & Zabb Wings',
        vibeNote: 'Bright, loud, fiery seafood-forward Thai. Start with the wings before the heat builds.',
        transitToNext: [{ mode: 'walk', text: '11 min walk east to East Village' }],
        ratings: {},
      },
      {
        id: 'soothr',
        number: 2,
        time: '1:55 PM',
        name: 'Soothr',
        neighborhood: 'East Village',
        address: '204 E 13th St',
        order: 'Koong Karee & Sukhothai Noodle Soup',
        vibeNote: 'Silky noodle bar energy with deep regional broths and killer cocktails.',
        transitToNext: [{ mode: 'walk', text: '9 min walk south on 2nd Ave' }],
        ratings: {},
      },
      {
        id: 'thai-diner',
        number: 3,
        time: '2:50 PM',
        name: 'Thai Diner',
        neighborhood: 'Nolita',
        address: '186 Mott St',
        order: 'Thai Disco Fries & Khao Soi',
        vibeNote: 'Retro diner booths meets bold Thai comfort. Split the khao soi so you save room.',
        transitToNext: [{ mode: 'transit', line: 'F', text: '18 min to Woodside / Elmhurst' }],
        ratings: {},
      },
      {
        id: 'sripraphai',
        number: 4,
        time: '3:50 PM',
        name: 'SriPraPhai',
        neighborhood: 'Woodside',
        address: '64-13 39th Ave',
        order: 'Crispy Watercress Salad & Drunken Noodles',
        vibeNote: 'Queens legend. Order medium-spicy unless the whole crew is brave.',
        transitToNext: [{ mode: 'walk', text: '8 min walk to Elmhurst Ave' }],
        ratings: {},
      },
      {
        id: 'ayada',
        number: 5,
        time: '4:45 PM',
        name: 'Ayada Thai',
        neighborhood: 'Elmhurst',
        address: '77-08 Woodside Ave',
        order: 'Crispy Duck Panang & Papaya Salad',
        vibeNote: 'Zero-compromise spice levels and wok hei that hits the table sizzling.',
        ratings: {},
      },
    ],
  },
];
