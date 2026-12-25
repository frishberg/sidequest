export type SushiUnit = 'pieces' | 'plates';

export interface SushiPlayer {
  id: string;
  name: string;
  initials: string;
  color: string;
  count: number;
}

export interface SushiSession {
  id: string;
  restaurant: string;
  neighborhood: string;
  pricePerPerson: number;
  unit: SushiUnit;
  players: SushiPlayer[];
}

const AVATAR_COLORS = ['#f26a4b', '#74a846', '#e09f3e', '#3a7ca5', '#c8553d', '#5c8001'];

export function makeSushiPlayer(name: string, idx: number, count = 0): SushiPlayer {
  const clean = name.trim();
  const initials = clean
    .split(/\s+/)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('')
    .slice(0, 2);
  return {
    id: `su-${idx}-${clean.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    name: clean,
    initials: initials || 'S',
    color: AVATAR_COLORS[idx % AVATAR_COLORS.length],
    count,
  };
}

export function createSeedSushiSession(): SushiSession {
  return {
    id: 'sushi-nyc-1',
    restaurant: 'Kikoo Sushi',
    neighborhood: 'East Village',
    pricePerPerson: 38,
    unit: 'pieces',
    players: [
      makeSushiPlayer('Aron', 0, 26),
      makeSushiPlayer('Ken', 1, 31),
      makeSushiPlayer('Brandon', 2, 19),
      makeSushiPlayer('Maya', 3, 22),
      makeSushiPlayer('Josh', 4, 14),
    ],
  };
}
