# Coki Cook Recipe AI — Cloudflare Git deployment

This Worker analyzes **public YouTube videos** and returns an editable recipe draft.

## Repository connection

The repository now has a root `wrangler.toml` that points to `worker/recipe-ai.js`.

In Cloudflare:
1. Open **Workers & Pages** and connect the GitHub repository `cokicook/coki-cook`.
2. Select the `main` branch.
3. Set the root directory to `/` (repository root).
4. Set the deploy command to `npx wrangler deploy`. Leave the build command empty unless Cloudflare requires one.
5. Save and deploy. The Worker name is `coki-cook-recipe-ai`.

The repository connection can deploy code, but it does not create the Gemini API key or add it automatically.

## Add the Gemini secret

1. Open Google AI Studio: https://aistudio.google.com/app/apikey
2. Create a Gemini API key and keep it private.
3. In the Cloudflare Worker, open **Settings → Variables and Secrets**.
4. Add a variable with type **Secret**:
   - Name: `GEMINI_API_KEY`
   - Value: your Google AI Studio API key
5. Save and deploy again.

Never add the key to GitHub, Wrangler configuration, or the website.

## Connect the website

After deployment, copy the Worker URL shown by Cloudflare (it will look like `https://coki-cook-recipe-ai.<your-account-subdomain>.workers.dev`). Add this URL to the website's `RECIPE_AI_ENDPOINT` setting in `my-recipes.html`.

## Current limits

- Public YouTube videos are supported for AI video analysis through Gemini's video input.
- TikTok, Instagram and Facebook links are not yet analyzed by AI; the page may only retrieve their public title when the platform allows it.
- The extracted recipe is a draft. Review quantities, ingredients, steps and time before saving.
- Video availability, model limits and Google API billing/rate limits may affect results.
- CORS allows the production GitHub Pages origin by default. Add any additional trusted HTTPS origin to `ALLOWED_ORIGINS`; localhost is disabled unless `ALLOW_LOCALHOST=true` is explicitly set for development.
- Request bodies are size-limited while streaming, JSON inputs are validated, and AI upstream error details are not returned to browsers.
- Recipe extraction and AI chat use hashed-IP rate-limit keys. A `RATE_LIMIT_KV` binding shares best-effort counters across Worker instances; Cloudflare KV is eventually consistent and not atomic, so configure a Cloudflare Rate Limiting rule or Durable Object for strict abuse prevention.
- Suspicious requests (rejected origins, malformed payloads, invalid video URLs, and rate-limit events) are written as structured Worker logs without recording message contents or raw IP addresses.
- The Worker sends API security headers, including HSTS, no-sniff, no-frame, restrictive CSP, and no-referrer. These headers protect the API responses only; GitHub Pages HTML response headers must be configured separately at the hosting/CDN layer.
- This Worker does not implement user accounts, password storage, session cookies, an admin console, or a database. The public website stores personal recipe/profile data in the visitor's browser storage; do not treat that as server-side authentication or private cloud storage.
