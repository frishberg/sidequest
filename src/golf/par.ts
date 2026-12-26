const normalizeDrink = (order: string) =>
  String(order || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const hasKeyword = (text: string, keyword: string) => {
  const phrase = keyword
    .split(/\s+/)
    .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('\\s+');
  return new RegExp(`\\b${phrase}\\b`, 'i').test(text);
};

const SHOT_KEYWORDS = ['shot', 'shooter', 'bomb'];
const WINE_KEYWORDS = ['wine', 'champagne', 'prosecco', 'spritz', 'rose'];
const BIG_KEYWORDS = ['stout', 'guinness', 'tallboy', 'tall boy', 'frozen', 'pitcher', 'long island'];
const COCKTAIL_KEYWORDS = [
  'cocktail',
  'martini',
  'margarita',
  'negroni',
  'old fashioned',
  'daiquiri',
  'mule',
  'highball',
  'soda',
  'tonic',
];
const BEER_KEYWORDS = [
  'beer',
  'pint',
  'draft',
  'lager',
  'ipa',
  'ale',
  'pilsner',
  'cider',
  'seltzer',
  'can',
  'bottle',
  'pbr',
];

export function parForDrink(order: string): number {
  const text = normalizeDrink(order);
  const hasShot = SHOT_KEYWORDS.some((keyword) => hasKeyword(text, keyword));
  const categoryPars: number[] = [];

  if (WINE_KEYWORDS.some((keyword) => hasKeyword(text, keyword))) categoryPars.push(2);
  if (BIG_KEYWORDS.some((keyword) => hasKeyword(text, keyword))) categoryPars.push(4);
  if (COCKTAIL_KEYWORDS.some((keyword) => hasKeyword(text, keyword))) categoryPars.push(3);
  if (BEER_KEYWORDS.some((keyword) => hasKeyword(text, keyword))) categoryPars.push(3);

  if (categoryPars.length) return Math.max(...categoryPars);
  return hasShot ? 1 : 3;
}
