/**
 * Coki Cook — YouTube recipe extraction Worker
 * Required secret: GEMINI_API_KEY
 * Deploy from this folder with: npx wrangler deploy
 */
const ALLOWED_ORIGINS = new Set([
  "https://cokicook.github.io",
  "http://localhost:8787",
  "http://127.0.0.1:8787"
]);
const WINDOW_MS = 30 * 60 * 1000;
const MAX_REQUESTS = 5;
const hits = new Map();

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Access-Control-Allow-Origin": origin || "https://cokicook.github.io",
      "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
      "Access-Control-Allow-Headers": "Content-Type",
      "Vary": "Origin"
    }
  });
}

function validYouTubeUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== "https:") return false;
  const host = u.hostname.toLowerCase();
  if (!["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(host)) return false;
  if (host === "youtu.be") return u.pathname.length > 1;
  return Boolean(u.searchParams.get("v")) || /^\/(shorts|embed|live)\/[\w-]+/.test(u.pathname);
}

function rateLimited(ip) {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || now - entry.start > WINDOW_MS) {
    hits.set(ip, { start: now, count: 1 });
    return false;
  }
  entry.count++;
  return entry.count > MAX_REQUESTS;
}

function cleanRecipe(value) {
  const r = value && typeof value === "object" ? value : {};
  const strings = (v, max) => Array.isArray(v) ? v.map(x => String(x || "").trim().slice(0, max)).filter(Boolean).slice(0, 35) : [];
  return {
    title: String(r.title || "").trim().slice(0, 100),
    description: String(r.description || "").trim().slice(0, 500),
    ingredients: strings(r.ingredients, 180),
    steps: strings(r.steps, 500),
    prepMinutes: Number.isFinite(Number(r.prepMinutes)) && Number(r.prepMinutes) > 0 ? Math.min(600, Math.round(Number(r.prepMinutes))) : null
  };
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin && !ALLOWED_ORIGINS.has(origin)) return json({ error: "Origin not allowed." }, 403, "https://cokicook.github.io");
    if (request.method === "OPTIONS") return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": origin || "https://cokicook.github.io",
        "Access-Control-Allow-Methods": "POST, OPTIONS, GET",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
        "Vary": "Origin"
      }
    });
    if (request.method === "GET") {
      const configured = typeof env.GEMINI_API_KEY === "string" && env.GEMINI_API_KEY.trim().length > 0;
      return json({
        service: "Coki Cook Recipe AI",
        status: configured ? "ready" : "configuration_required",
        configured,
        accepts: "public YouTube videos"
      }, configured ? 200 : 503, origin);
    }
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405, origin);
    if (typeof env.GEMINI_API_KEY !== "string" || !env.GEMINI_API_KEY.trim()) {
      return json({ error: "GEMINI_API_KEY is missing from this Worker environment. Add it as a Production Secret, then deploy a new Worker version." }, 503, origin);
    }

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    if (rateLimited(ip)) return json({ error: "Too many requests. Please wait and try again." }, 429, origin);

    let body;
    try {
      const raw = await request.text();
      if (raw.length > 8000) return json({ error: "Request is too large." }, 413, origin);
      body = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid request body." }, 400, origin);
    }

    const videoUrl = String(body.url || "").trim();
    if (videoUrl.length > 2048 || !validYouTubeUrl(videoUrl)) {
      return json({ error: "Only public YouTube video links are supported at this stage." }, 400, origin);
    }
    const language = ["ar", "fr", "en"].includes(body.language) ? body.language : "ar";
    const languageName = { ar: "Arabic", fr: "French", en: "English" }[language];

    const prompt = `Analyze this cooking video and extract ONLY information supported by the video. Return valid JSON with exactly these keys:
{
  "title": "dish name in ${languageName}",
  "description": "short recipe description in ${languageName}",
  "ingredients": ["ingredient with quantity, in ${languageName}"],
  "steps": ["one clear preparation step, in ${languageName}"],
  "prepMinutes": 30
}
Rules:
- Identify the actual dish shown; do not invent a dish.
- Include quantities only when stated or clearly measurable. If a quantity is unclear, write the ingredient name and mark the quantity as "to taste" or "unspecified" in ${languageName}.
- Separate preparation steps in chronological order.
- Estimate total preparation/cooking time only if the video gives enough evidence; otherwise use null.
- If the video is not a cooking/recipe video or there is not enough evidence, return empty strings/arrays and null for prepMinutes.
- Do not infer missing ingredients or steps from a typical recipe.
- Output JSON only, no Markdown fences or extra commentary.`;

    let upstream;
    try {
      upstream = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": env.GEMINI_API_KEY
        },
        body: JSON.stringify({
          contents: [{
            role: "user",
            parts: [
              // Keep the video MIME type with the YouTube fileData input.
              { fileData: { fileUri: videoUrl, mimeType: "video/mp4" } },
              { text: prompt }
            ]
          }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            maxOutputTokens: 4096
          }
        })
      });
    } catch {
      return json({ error: "Could not connect to the video analysis service." }, 502, origin);
    }

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const message = result?.error?.message || "Video analysis failed.";
      return json({ error: message.slice(0, 260) }, upstream.status >= 500 ? 502 : 422, origin);
    }
    const text = result?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("").trim() || "";
    let parsed;
    try {
      const normalized = text.replace(/^\uFEFF/, "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
      parsed = JSON.parse(normalized);
    } catch {
      return json({ error: "The video was analyzed, but the recipe could not be formatted. Please try again." }, 502, origin);
    }
    const recipe = cleanRecipe(parsed);
    if (!recipe.title && !recipe.ingredients.length && !recipe.steps.length) {
      return json({ error: "No reliable recipe details were found in this video. Try a clearer public video." }, 422, origin);
    }
    return json({ recipe, sourceUrl: videoUrl, model: "gemini-3.8-flash" }, 200, origin);
  }
};
