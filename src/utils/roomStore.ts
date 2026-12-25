import type { GameLaunchConfig, LobbyGameId } from '../components/GameLobbyFlow';

const ROOMS_KEY = 'sidequest_rooms_v1';

export interface StoredRoom {
  roomCode: string;
  game: LobbyGameId;
  config: GameLaunchConfig;
  updatedAt: string;
}

function loadRoomsMap(): Record<string, StoredRoom> {
  try {
    const raw = localStorage.getItem(ROOMS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, StoredRoom>;
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return {};
}

export function saveRoom(config: GameLaunchConfig): void {
  try {
    const map = loadRoomsMap();
    const code = config.roomCode.trim().toUpperCase();
    map[code] = {
      roomCode: code,
      game: config.game,
      config: { ...config, roomCode: code },
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(ROOMS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function findRoom(codeRaw: string): StoredRoom | null {
  const code = codeRaw.trim().toUpperCase();
  if (!code) return null;
  const map = loadRoomsMap();
  return map[code] ?? null;
}
