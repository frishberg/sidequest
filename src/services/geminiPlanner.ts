import type { Criterion, FoodCrawl } from '../food/types';
import { roundCriteriaWeights } from '../food/criteriaWeights';
import { getCriteriaForCuisine } from '../food/planner';
import { chooseRouteTravelMode } from '../hooks/routeLegMath.mjs';
import type { PubGolfCourse } from '../golf/types';
import { parForDrink } from '../golf/par';
import { AI_LIMIT_ENABLED, consumeAiQuota, getRateLimitStatus, loadUser } from './userIdentity';

const GEMINI_KEY_STORAGE = 'sidequest_gemini_api_key';
const PROXY_URL_STORAGE = 'sidequest_ai_proxy_url';
const CACHE_STORAGE_KEY = 'sidequest_route_cache_v2';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-helium';

export const MASTER_ROUTE_SYSTEM_PROMPT = `You are a sharp, opinionated local food & nightlife editor (The Infatuation + Eater + Beli) planning a walkable group crawl for friends in their 20s-30s.

STRICT RULES:
1. REAL, CURRENTLY-OPEN SPOTS IN THE EXACT NEIGHBORHOOD: Every stop AND every backup must genuinely exist in that exact neighborhood and specialize in the exact requested category. Never put an unrelated venue type in stops or backups. Never repeat the same venue under a short name and full name (e.g. "Los Hermanos" and "Tortilleria Mexicana Los Hermanos"). If you are not 100% certain a spot is real, open, and in that neighborhood, skip it.
2. ICONIC + CRAWL-FRIENDLY: Pick undisputed local favorites where 4-6 friends can walk in, share bites/drinks, and keep moving. Skip sit-down-only 2-hour waits or impossible reservations (e.g. Lucali, Carbone) and tourist traps (e.g. Grimaldi's, Times Square chains).
3. COHESIVE GEOGRAPHIC FLOW: Pick ONE cohesive pocket of the requested area and order stops sequentially along a natural line (zero zig-zagging).
4. SPECIFIC SIGNATURE ORDER: Name the exact 1-2 iconic items or drinks to split at each stop (never generic like "slice of pizza" or "draft beer").
5. BACKUPS: Include 3 backup swaps in the EXACT SAME category and walking corridor for instant swaps.

Return ONLY valid JSON:
{
  "title": "3-5 word punchy title",
  "borough": "Single borough or city",
  "corridor": "Tight walking pocket",
  "stops": [
    { "number": 1, "name": "Venue", "neighborhood": "Neighborhood", "order": "Exact signature item(s)", "walkToNextMins": 6 }
  ],
  "backups": [
    { "name": "Venue", "neighborhood": "Neighborhood", "order": "Exact signature item(s)" }
  ]
}`;

function routeTravelGuidance(game: 'food' | 'golf'): string {
  return game === 'golf'
    ? 'Walking is the point of the night. Keep most hops to a 5-15 minute walk, ideally under 20. A hop over 25-30 minutes of walking should usually become a closer bar instead. Use at most 1-2 subway hops in NYC, or 1-2 short Uber rides in car-oriented towns, where you should still pick a walkable cluster such as a downtown strip. This is a strong preference, not a hard rule: an exceptional bar can justify one longer hop. Maximize time at bars with friends, minimize transit and stress.'
    : 'Food quality comes first: pick the genuinely best spots. When quality is comparable, prefer the walkable option. Quick transit hops to acclaimed spots are fine.';
}

export interface AiRouteStop {
  number: number;
  name: string;
  address?: string;
  neighborhood: string;
  lat?: number;
  lng?: number;
  order: string;
  walkToNextMins: number;
}

export function buildGoogleMapsUrl(
  name: string,
  address?: string,
  neighborhood?: string,
  city?: string
): string {
  const parts = [name.trim(), (address || '').trim(), (neighborhood || '').trim(), (city || '').trim()].filter(Boolean);
  const query = address?.trim()
    ? `${name.trim()} ${address.trim()}`
    : parts.join(' ');
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isApple = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && 'ontouchend' in document);
  if (isApple) {
    return `https://maps.apple.com/?q=${encodeURIComponent(query)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

export interface AiRouteBackup {
  name: string;
  neighborhood: string;
  order: string;
}

export interface AiRouteResponse {
  title: string;
  borough: string;
  corridor: string;
  warning?: string;
  travelMode?: 'walk_transit' | 'drive';
  stops: AiRouteStop[];
  backups: AiRouteBackup[];
  source: 'gemini' | 'proxy' | 'cache';
  model?: string;
}

export function getGeminiApiKey(): string {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (envKey) return envKey;
  try {
    return (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
  } catch {
    return '';
  }
}

export function setGeminiApiKey(key: string): void {
  try {
    const clean = key.trim();
    if (!clean) localStorage.removeItem(GEMINI_KEY_STORAGE);
    else localStorage.setItem(GEMINI_KEY_STORAGE, clean);
  } catch {
    // ignore
  }
}

export function getAiProxyUrl(): string {
  const envUrl = (import.meta.env.VITE_AI_PROXY_URL as string | undefined)?.trim();
  if (envUrl) return envUrl;
  try {
    const stored = (localStorage.getItem(PROXY_URL_STORAGE) || '').trim();
    if (stored) return stored;
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('aronfrishberg.com')) {
    return '/api/sidequest-ai';
  }
  return '';
}

export function setAiProxyUrl(url: string): void {
  try {
    const clean = url.trim().replace(/\/+$/, '');
    if (!clean) localStorage.removeItem(PROXY_URL_STORAGE);
    else localStorage.setItem(PROXY_URL_STORAGE, clean);
  } catch {
    // ignore
  }
}

export function hasLiveAiConfigured(): boolean {
  return Boolean(getAiProxyUrl() || getGeminiApiKey());
}

function readCache(cacheKey: string): AiRouteResponse | null {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return null;
    const store = JSON.parse(raw) as Record<string, { ts: number; data: AiRouteResponse }>;
    const hit = store[cacheKey];
    if (!hit) return null;
    // 24h TTL
    if (Date.now() - hit.ts > 24 * 60 * 60 * 1000) return null;
    return { ...hit.data, source: 'cache' };
  } catch {
    return null;
  }
}

function writeCache(cacheKey: string, data: AiRouteResponse): void {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    const store = raw ? (JSON.parse(raw) as Record<string, { ts: number; data: AiRouteResponse }>) : {};
    store[cacheKey] = { ts: Date.now(), data };
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore
  }
}

export async function generateRouteWithGemini(params: {
  game: 'food' | 'golf';
  category: string;
  area: string;
  count: number;
  notes?: string;
  bypassCache?: boolean;
}): Promise<AiRouteResponse | null> {
  const proxyUrl = getAiProxyUrl();
  const apiKey = getGeminiApiKey();
  if (!proxyUrl && !apiKey) return null;

  const notes = params.notes?.trim().slice(0, 200) || '';
  const cacheKey = `${params.game}:${params.category.toLowerCase().trim()}:${params.area.toLowerCase().trim()}:${params.count}:${notes}`;
  if (!params.bypassCache) {
    const cached = readCache(cacheKey);
    if (cached) return cached;
  }

  const user = loadUser();
  const userId = user?.userId || 'guest';
  const quota = getRateLimitStatus(userId);
  if (AI_LIMIT_ENABLED && quota.remaining <= 0) {
    throw new Error(`Daily AI limit reached (${quota.limit}/${quota.limit}). Resets tomorrow.`);
  }

  const basePrompt =
    params.game === 'food'
      ? `Game: Two Bites (Food Crawl). Category: ${params.category}. Area: ${params.area}. EXACT stops required: ${params.count}. Return EXACTLY ${params.count} stops.`
      : `Game: Pub Golf (Bar Crawl). Category: Bars, Dives & Cocktail Spots. Area: ${params.area}. EXACT stops required: ${params.count}. Return EXACTLY ${params.count} stops.`;
  const userPrompt = `${basePrompt}\n\n${routeTravelGuidance(params.game)}${notes ? `\n\nGroup notes (honor these): ${notes}` : ''}`;

  if (proxyUrl) {
    const res = await fetch(`${proxyUrl}/plan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidequest-User': userId,
      },
      body: JSON.stringify({ ...params, notes, prompt: userPrompt }),
    });
    if (!res.ok) throw new Error(`Proxy error (${res.status})`);
    const data = (await res.json()) as AiRouteResponse;
    consumeAiQuota(userId);
    writeCache(cacheKey, data);
    return { ...data, source: 'proxy' };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: MASTER_ROUTE_SYSTEM_PROMPT }] },
        contents: [{ parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature: 0.3,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    }
  );

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `Gemini HTTP ${res.status}`);
  }

  const payload = await res.json();
  const txt = payload?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
  const parsed = JSON.parse(txt) as AiRouteResponse;
  const result: AiRouteResponse = {
    ...parsed,
    source: 'gemini',
    model: DEFAULT_GEMINI_MODEL,
  };
  consumeAiQuota(userId);
  writeCache(cacheKey, result);
  return result;
}

export interface AiChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface AiTweakResponse {
  title?: string;
  reply: string;
  warning?: string;
  travelMode?: 'walk_transit' | 'drive';
  stops: AiRouteStop[];
  backups?: AiRouteBackup[];
}

export function logSidequestEvent(payload: {
  event: string;
  game?: string;
  playersCount?: number;
  meta?: Record<string, unknown>;
}): void {
  const proxyUrl = getAiProxyUrl();
  if (!proxyUrl) return;
  const user = loadUser();
  fetch(`${proxyUrl}/event`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Sidequest-User': user?.userId || 'guest',
    },
    body: JSON.stringify({ ...payload, action: 'event' }),
  }).catch(() => {
    // non-blocking analytics
  });
}

export async function tweakRouteWithGemini(params: {
  game: 'food' | 'golf';
  category: string;
  area: string;
  currentStops: Array<{ name: string; address?: string; neighborhood: string; order: string }>;
  instruction: string;
  notes?: string;
  history?: AiChatTurn[];
}): Promise<AiTweakResponse | null> {
  const proxyUrl = getAiProxyUrl();
  const apiKey = getGeminiApiKey();
  if (!proxyUrl && !apiKey) return null;
  const notes = params.notes?.trim().slice(0, 200) || '';

  const user = loadUser();
  const userId = user?.userId || 'guest';

  if (proxyUrl) {
    const res = await fetch(`${proxyUrl}/tweak`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidequest-User': userId,
      },
      body: JSON.stringify({ ...params, notes, action: 'tweak' }),
    });
    if (!res.ok) throw new Error(`Proxy error (${res.status})`);
    const data = (await res.json()) as AiTweakResponse;
    if (!data?.stops?.length) return null;
    return data;
  }

  const stopsList = params.currentStops
    .map((s, i) => `${i + 1}. ${s.name} (${s.neighborhood}) - ${s.order}`)
    .join('\n');
  const prompt = `Edit this ${params.game === 'golf' ? 'Pub Golf bar crawl' : 'Two Bites food crawl'} (${params.category} in ${params.area}):\n${stopsList}\n\nRequest: "${params.instruction}"\n\n${routeTravelGuidance(params.game)}${notes ? `\n\nGroup notes (honor these): ${notes}` : ''}\nReturn ONLY JSON: {"reply":"1 sentence summary","stops":[{"number":1,"name":"","neighborhood":"","order":"","walkToNextMins":6}]}`;
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingBudget: 0 },
        },
      }),
    }
  );
  if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
  const payload = await res.json();
  const txt = payload?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '';
  const parsed = JSON.parse(txt) as AiTweakResponse;
  return parsed?.stops?.length ? parsed : null;
}

export async function testGeminiConnection(): Promise<{ ok: boolean; model: string; ms: number; message: string }> {
  const apiKey = getGeminiApiKey();
  const proxyUrl = getAiProxyUrl();
  const t0 = Date.now();
  if (!apiKey && !proxyUrl) {
    return { ok: false, model: DEFAULT_GEMINI_MODEL, ms: 0, message: 'Add a Gemini API key or Worker URL first.' };
  }
  try {
    if (proxyUrl) {
      const r = await fetch(`${proxyUrl}/health`);
      return {
        ok: r.ok,
        model: 'Cloudflare Worker Proxy',
        ms: Date.now() - t0,
        message: r.ok ? 'Worker proxy reachable.' : `Worker returned HTTP ${r.status}`,
      };
    }
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${DEFAULT_GEMINI_MODEL}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: 'Reply with OK' }] }],
          generationConfig: { maxOutputTokens: 8, thinkingConfig: { thinkingBudget: 0 } },
        }),
      }
    );
    const ms = Date.now() - t0;
    if (!r.ok) {
      const e = await r.json().catch(() => ({}));
      return { ok: false, model: DEFAULT_GEMINI_MODEL, ms, message: e?.error?.message || `HTTP ${r.status}` };
    }
    return { ok: true, model: DEFAULT_GEMINI_MODEL, ms, message: `Connected to ${DEFAULT_GEMINI_MODEL} (${ms}ms)` };
  } catch (err) {
    return { ok: false, model: DEFAULT_GEMINI_MODEL, ms: Date.now() - t0, message: String(err) };
  }
}

export async function generateCriteriaWithGemini(params: {
  cuisine: string;
  area?: string;
}): Promise<Criterion[] | null> {
  const proxyUrl = getAiProxyUrl();
  if (!proxyUrl) return null;
  const user = loadUser();
  const userId = user?.userId || 'guest';
  try {
    const res = await fetch(`${proxyUrl}/criteria`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sidequest-User': userId,
      },
      body: JSON.stringify({
        cuisine: params.cuisine,
        area: params.area || '',
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { criteria?: Criterion[] };
    if (!Array.isArray(data?.criteria) || data.criteria.length < 2) return null;
    return roundCriteriaWeights(data.criteria);
  } catch {
    return null;
  }
}

export function aiResponseToFoodCrawl(
  ai: AiRouteResponse,
  cuisine: string,
  city: string,
  players: string[],
  customCriteria?: Criterion[]
): FoodCrawl {
  const colors = ['#E14C2E', '#1F8A5B', '#2563EB', '#D97706', '#9333EA', '#0D9488'];
  const crew = players.map((name, i) => ({
    id: `p_${i + 1}`,
    name,
    color: colors[i % colors.length],
  }));
  const fallbackMeta = getCriteriaForCuisine(cuisine);
  const criteria = customCriteria && customCriteria.length > 0 ? customCriteria : fallbackMeta.criteria;

  return {
    id: `crawl_${Date.now()}`,
    title: ai.title || `${city} ${cuisine} Crawl`,
    city,
    travelMode: chooseRouteTravelMode(
      ai.travelMode,
      ai.stops.map((stop) =>
        typeof stop.lat === 'number' && typeof stop.lng === 'number'
          ? { lat: stop.lat, lng: stop.lng }
          : null
      )
    ),
    subtitle: `Curated ${cuisine} route in ${ai.corridor || ai.borough || city}.`,
    cuisine,
    emoji: fallbackMeta.emoji || '🍽️',
    createdAt: new Date().toISOString(),
    isAiPlanned: true,
    crew,
    criteria,
    stops: ai.stops.map((s, idx) => ({
      id: `stop_${Date.now()}_${idx}`,
      number: idx + 1,
      time: `${5 + Math.floor(idx * 0.7)}:${idx % 2 === 0 ? '00' : '30'} PM`,
      name: s.name,
      neighborhood: s.neighborhood || ai.borough || city,
      address: (s.address || '').trim(),
      ...(typeof s.lat === 'number' && typeof s.lng === 'number' ? { lat: s.lat, lng: s.lng } : {}),
      order: s.order,
      vibeNote: '',
      transitToNext:
        idx < ai.stops.length - 1
          ? [{ mode: 'walk' as const, text: `${Math.max(3, s.walkToNextMins || 6)} min walk` }]
          : [],
      ratings: {},
    })),
  };
}

export function aiResponseToPubGolf(
  ai: AiRouteResponse,
  area: string,
  players: string[]
): PubGolfCourse {
  const colors = ['#13294B', '#C8102E', '#0F766E', '#B45309', '#6D28D9', '#0369A1'];
  return {
    id: `golf_${Date.now()}`,
    title: ai.title || `${area} Pub Golf`,
    city: area,
    travelMode: chooseRouteTravelMode(
      ai.travelMode,
      ai.stops.map((stop) =>
        typeof stop.lat === 'number' && typeof stop.lng === 'number'
          ? { lat: stop.lat, lng: stop.lng }
          : null
      )
    ),
    activityMode: 'constant_random',
    constantRule: 'Left hand only: every sip must be with your non-dominant hand (+1 penalty if caught).',
    createdAt: new Date().toISOString(),
    players: players.map((name, i) => ({
      id: `gp_${i + 1}`,
      name,
      initials: name.slice(0, 1).toUpperCase(),
      color: colors[i % colors.length],
    })),
    holes: ai.stops.map((s, idx) => ({
      id: `hole_${Date.now()}_${idx}`,
      number: idx + 1,
      barName: s.name,
      neighborhood: s.neighborhood || ai.borough || area,
      address: (s.address || '').trim(),
      ...(typeof s.lat === 'number' && typeof s.lng === 'number' ? { lat: s.lat, lng: s.lng } : {}),
      drink: s.order,
      par: parForDrink(s.order),
      randomActivity: 'Cheers the whole table before the first sip.',
      presetActivity: '',
      scores: {},
    })),
  };
}
