/**
 * Production Cloudflare Worker Proxy for Sidequest AI Route Planner.
 * Deploy with:
 *   wrangler secret put GEMINI_API_KEY
 *   wrangler deploy
 *
 * Holds your GEMINI_API_KEY safely off-device, enforces per-phone daily rate limits,
 * caches popular combos for 24h, and enables Google Search + Maps grounding.
 */

export interface Env {
  GEMINI_API_KEY: string;
  SIDEQUEST_KV?: KVNamespace;
}

const MODEL = 'gemini-4-helium';
const DAILY_LIMIT = 10;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Sidequest-User, X-Sidequest-Phone',
};

const SYSTEM_PROMPT = `You are a sharp, opinionated local food & nightlife editor (The Infatuation + Eater + Beli) planning a walkable group crawl for friends in their 20s-30s.

STRICT RULES:
1. REAL, CURRENTLY-OPEN SPOTS IN THE EXACT NEIGHBORHOOD: Every stop AND every backup must genuinely exist in that exact neighborhood and specialize in the exact requested category. Never put an unrelated venue type in stops or backups. Never repeat the same venue under a short name and full name.
2. ICONIC + CRAWL-FRIENDLY: Pick undisputed local favorites where 4-6 friends can walk in, share bites/drinks, and keep moving. Skip sit-down-only 2-hour waits or impossible reservations and tourist traps.
3. ONE TIGHT WALKING CORRIDOR: Pick ONE cohesive pocket and order stops sequentially so every leg is ~3-12 min walk.
4. SPECIFIC SIGNATURE ORDER: Name the exact 1-2 iconic items or drinks to split at each stop.
5. BACKUPS: Include 3 backup swaps in the EXACT SAME category and walking corridor.

Return ONLY valid JSON:
{
  "title": "3-5 word punchy title",
  "borough": "Single borough or city",
  "corridor": "Tight walking pocket",
  "stops": [{ "number": 1, "name": "Venue", "neighborhood": "Neighborhood", "order": "Exact signature item(s)", "walkToNextMins": 6 }],
  "backups": [{ "name": "Venue", "neighborhood": "Neighborhood", "order": "Exact signature item(s)" }]
}`;

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: CORS });
    }

    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return Response.json({ ok: true, model: MODEL }, { headers: CORS });
    }

    if (url.pathname === '/plan' && request.method === 'POST') {
      const userId = request.headers.get('X-Sidequest-Phone') || request.headers.get('X-Sidequest-User') || 'anon';
      const today = new Date().toISOString().slice(0, 10);
      const rateKey = `rl:${userId}:${today}`;

      if (env.SIDEQUEST_KV) {
        const used = Number((await env.SIDEQUEST_KV.get(rateKey)) || '0');
        if (used >= DAILY_LIMIT) {
          return Response.json(
            { error: `Daily limit of ${DAILY_LIMIT} AI plans reached.` },
            { status: 429, headers: CORS }
          );
        }
      }

      const body = (await request.json()) as { game: string; category: string; area: string; count: number; prompt: string };
      const cacheKey = `route:${body.game}:${body.category}:${body.area}:${body.count}`.toLowerCase();

      if (env.SIDEQUEST_KV) {
        const cached = await env.SIDEQUEST_KV.get(cacheKey);
        if (cached) {
          return new Response(cached, {
            headers: { ...CORS, 'Content-Type': 'application/json', 'X-Cache': 'HIT' },
          });
        }
      }

      const geminiRes = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
            contents: [{ parts: [{ text: body.prompt }] }],
            tools: [{ google_search: {} }, { google_maps: {} }],
            generationConfig: {
              temperature: 0.3,
              responseMimeType: 'application/json',
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        }
      );

      if (!geminiRes.ok) {
        const err = await geminiRes.text();
        return Response.json({ error: err }, { status: geminiRes.status, headers: CORS });
      }

      const payload = (await geminiRes.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = payload.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';

      if (env.SIDEQUEST_KV) {
        const used = Number((await env.SIDEQUEST_KV.get(rateKey)) || '0');
        await env.SIDEQUEST_KV.put(rateKey, String(used + 1), { expirationTtl: 86400 });
        await env.SIDEQUEST_KV.put(cacheKey, text, { expirationTtl: 86400 });
      }

      return new Response(text, {
        headers: { ...CORS, 'Content-Type': 'application/json', 'X-Cache': 'MISS' },
      });
    }

    return new Response('Not found', { status: 404, headers: CORS });
  },
};
