export interface SidequestUser {
  userId: string;
  firstName: string;
  createdAt: string;
}

export interface RateLimitStatus {
  used: number;
  limit: number;
  remaining: number;
  dateKey: string;
}

const USER_STORAGE_KEY = 'sidequest_user_v1';
const QUOTA_STORAGE_KEY = 'sidequest_ai_quota_v1';
export const DAILY_AI_PLAN_LIMIT = 10;
export const AI_LIMIT_ENABLED = false; // TODO: revert to true after testing

export function loadUser(): SidequestUser | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SidequestUser;
    if (!parsed?.firstName) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUser(firstName: string, firebaseUid?: string): SidequestUser {
  const cleanName = firstName.trim().split(/\s+/)[0] || 'Friend';
  const user: SidequestUser = {
    userId: firebaseUid || `sq_guest_${Date.now().toString(36)}`,
    firstName: cleanName,
    createdAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  } catch {
    // ignore storage errors
  }
  return user;
}

export function clearUser(): void {
  try {
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // ignore
  }
}

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getRateLimitStatus(userId = 'guest'): RateLimitStatus {
  const dateKey = todayKey();
  try {
    const raw = localStorage.getItem(QUOTA_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    const used = map[`${userId}:${dateKey}`] || 0;
    return {
      used,
      limit: DAILY_AI_PLAN_LIMIT,
      remaining: AI_LIMIT_ENABLED ? Math.max(0, DAILY_AI_PLAN_LIMIT - used) : 9999,
      dateKey,
    };
  } catch {
    return { used: 0, limit: DAILY_AI_PLAN_LIMIT, remaining: DAILY_AI_PLAN_LIMIT, dateKey };
  }
}

export function consumeAiQuota(userId = 'guest'): RateLimitStatus {
  const status = getRateLimitStatus(userId);
  const nextUsed = status.used + 1;
  try {
    const raw = localStorage.getItem(QUOTA_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[`${userId}:${status.dateKey}`] = nextUsed;
    localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return {
    ...status,
    used: nextUsed,
    remaining: Math.max(0, status.limit - nextUsed),
  };
}
