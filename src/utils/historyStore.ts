import type { LobbyGameId } from '../components/GameLobbyFlow';

const HISTORY_KEY = 'sidequest_history_v2';

export interface HistoryEntry {
  id: string;
  game: LobbyGameId;
  title: string;
  subtitle: string;
  dateLabel: string;
  roomCode?: string;
  status?: 'lobby' | 'active' | 'ended';
  summaryStat: string;
  immortalized: boolean;
  isHost?: boolean;
  hostName?: string;
  updatedAt?: number;
}

export function formatHistoryDate(updatedAt?: number): string {
  if (!updatedAt) return 'Today';
  const date = new Date(updatedAt);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(date, today)) return 'Today';
  if (sameDay(date, yesterday)) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function loadHistory(seed: HistoryEntry[]): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HistoryEntry[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return seed;
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries));
  } catch {
    // ignore storage errors
  }
}
