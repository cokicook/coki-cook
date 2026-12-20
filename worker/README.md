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
- The Worker includes basic in-memory request throttling; configure a Cloudflare rate-limiting rule before a public launch.
