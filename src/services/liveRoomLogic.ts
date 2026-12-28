import type { FoodCrawl, StopRating } from '../food/types';
import type { PubGolfCourse } from '../golf/types';
import type { SushiSession } from '../sushi/types';

export type LiveGameId = 'food' | 'golf' | 'sushi';

export interface LiveRoomPlayer {
  id: string;
  name: string;
  isGuest?: boolean;
}

export interface LiveGameRoom {
  code: string;
  game: LiveGameId;
  hostId: string;
  memberIds: string[];
  players: LiveRoomPlayer[];
  status: 'lobby' | 'active' | 'ended';
  config: Record<string, unknown>;
  state: Record<string, unknown>;
  createdAt?: unknown;
  updatedAt?: unknown;
  expiresAt?: unknown;
}

export interface LiveRoomChildDocument {
  id: string;
  data: Record<string, unknown>;
}

export const LIVE_ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const AVATAR_COLORS = ['#f26a4b', '#00c874', '#3a7ca5', '#e09f3e', '#d94f4f', '#74a846'];

export function normalizeRoomCode(code: string): string {
  return code.trim().toUpperCase();
}

export function isValidRoomCode(code: string): boolean {
  const normalized = normalizeRoomCode(code);
  return normalized.length >= 4 && normalized.length <= 5 &&
    [...normalized].every((character) => LIVE_ROOM_CODE_ALPHABET.includes(character));
}

export function generateLiveRoomCode(random = Math.random, length = 5): string {
  return Array.from({ length }, () =>
    LIVE_ROOM_CODE_ALPHABET[Math.floor(random() * LIVE_ROOM_CODE_ALPHABET.length)]
  ).join('');
}

export function cleanFirestoreData<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .map((item) => cleanFirestoreData(item))
      .filter((item) => item !== undefined && typeof item !== 'function') as T;
  }
  if (value && typeof value === 'object') {
    if (value instanceof Date) return value.toISOString() as T;
    const cleaned: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
      if (item === undefined || typeof item === 'function') return;
      cleaned[key] = cleanFirestoreData(item);
    });
    return cleaned as T;
  }
  return value;
}

export function roomGameState(room: Pick<LiveGameRoom, 'game' | 'state'>):
  FoodCrawl | PubGolfCourse | SushiSession | null {
  const value = room.state?.[
    room.game === 'food' ? 'crawl' : room.game === 'golf' ? 'course' : 'session'
  ];
  return value && typeof value === 'object'
    ? value as FoodCrawl | PubGolfCourse | SushiSession
    : null;
}

export function syncGameRoster(
  game: LiveGameId,
  state: Record<string, unknown>,
  players: LiveRoomPlayer[],
  preserveProgress = false
): Record<string, unknown> {
  if (game === 'food') {
    const crawl = state.crawl as FoodCrawl | undefined;
    if (!crawl) return state;
    return {
      ...state,
      crawl: {
        ...crawl,
        crew: players.map((player, index) => ({
          id: player.id,
          name: player.name,
          color: crawl.crew?.find((member) => member.id === player.id)?.color ||
            AVATAR_COLORS[index % AVATAR_COLORS.length],
        })),
        stops: crawl.stops.map((stop) => ({ ...stop, ratings: preserveProgress ? stop.ratings : {} })),
      },
    };
  }
  if (game === 'golf') {
    const course = state.course as PubGolfCourse | undefined;
    if (!course) return state;
    return {
      ...state,
      course: {
        ...course,
        players: players.map((player, index) => ({
          id: player.id,
          name: player.name,
          initials: player.name.slice(0, 2).toUpperCase(),
          color: course.players?.find((member) => member.id === player.id)?.color ||
            AVATAR_COLORS[index % AVATAR_COLORS.length],
        })),
        holes: course.holes.map((hole) => ({ ...hole, scores: preserveProgress ? hole.scores : {} })),
      },
    };
  }
  const session = state.session as SushiSession | undefined;
  if (!session) return state;
  return {
    ...state,
    session: {
      ...session,
      players: players.map((player, index) => ({
        id: player.id,
        name: player.name,
        initials: player.name
          .split(/\s+/)
          .map((part) => part[0]?.toUpperCase() || '')
          .join('')
          .slice(0, 2) || 'S',
        color: session.players?.find((member) => member.id === player.id)?.color ||
          AVATAR_COLORS[index % AVATAR_COLORS.length],
        count: session.players?.find((member) => member.id === player.id)?.count || 0,
      })),
    },
  };
}

export function mergeFoodRatings(
  crawl: FoodCrawl,
  documents: LiveRoomChildDocument[]
): FoodCrawl {
  const ratingsByStop: Record<string, Record<string, StopRating>> = {};
  documents.forEach(({ id, data }) => {
    const reviewerId = typeof data.reviewerId === 'string' ? data.reviewerId : '';
    const stop = crawl.stops.find((item) => id.startsWith(`${item.id}_`));
    if (!stop || !reviewerId) return;
    const { reviewerName: _reviewerName, stopId: _stopId, ...ratingData } = data;
    ratingsByStop[stop.id] ||= {};
    ratingsByStop[stop.id][reviewerId] = {
      ...ratingData,
      reviewerId,
    } as StopRating;
  });
  return {
    ...crawl,
    stops: crawl.stops.map((stop) => ({
      ...stop,
      ratings: ratingsByStop[stop.id] || {},
    })),
  };
}

export function mergeGolfScores(
  course: PubGolfCourse,
  documents: LiveRoomChildDocument[]
): PubGolfCourse {
  const scoresByPlayer = new Map<string, Record<string, { strokes: number; penalty: number }>>();
  documents.forEach(({ id, data }) => {
    const holes = data.holes;
    if (holes && typeof holes === 'object') {
      scoresByPlayer.set(
        typeof data.playerId === 'string' ? data.playerId : id,
        holes as Record<string, { strokes: number; penalty: number }>
      );
    }
  });
  return {
    ...course,
    holes: course.holes.map((hole) => {
      const scores: Record<string, { strokes: number; penalty: number }> = {};
      scoresByPlayer.forEach((playerScores, playerId) => {
        const score = playerScores[hole.id];
        if (score) scores[playerId] = score;
      });
      return { ...hole, scores };
    }),
  };
}

export function mergeSushiCounts(
  session: SushiSession,
  documents: LiveRoomChildDocument[]
): SushiSession {
  const countByPlayer = new Map(
    documents.map(({ id, data }) => [id, Number(data.pieces) || 0])
  );
  return {
    ...session,
    players: session.players.map((player) => ({
      ...player,
      count: countByPlayer.get(player.id) ?? 0,
    })),
  };
}

export function calculateFoodStandings(crawl: FoodCrawl) {
  return crawl.stops
    .map((stop) => {
      const ratings = Object.values(stop.ratings);
      if (!ratings.length) return null;
      const average = ratings.reduce((sum, rating) => sum + rating.score10, 0) / ratings.length;
      return { stop, average, ratings };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => b.average - a.average);
}

export function calculateGolfTotals(course: PubGolfCourse) {
  return course.players
    .map((player) => {
      let holesPlayed = 0;
      let totalStrokes = 0;
      let parPlayed = 0;
      course.holes.forEach((hole) => {
        const score = hole.scores[player.id];
        if (!score) return;
        holesPlayed += 1;
        totalStrokes += score.strokes + score.penalty;
        parPlayed += hole.par;
      });
      return { player, holesPlayed, totalStrokes, toPar: totalStrokes - parPlayed };
    })
    .sort((a, b) => {
      if (a.holesPlayed === 0 && b.holesPlayed > 0) return 1;
      if (b.holesPlayed === 0 && a.holesPlayed > 0) return -1;
      return a.toPar - b.toPar || a.totalStrokes - b.totalStrokes;
    });
}

export function calculateSushiTotals(session: SushiSession) {
  return {
    total: session.players.reduce((sum, player) => sum + player.count, 0),
    players: [...session.players].sort((a, b) => b.count - a.count),
  };
}
