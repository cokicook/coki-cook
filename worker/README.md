# Coki Cook Recipe AI — setup

This Worker analyzes **public YouTube videos** and returns an editable recipe draft.

## 1. Create a Gemini API key
1. Open Google AI Studio: https://aistudio.google.com/app/apikey
2. Create an API key for the Gemini API.
3. Keep the key private. Do not add it to GitHub or the website.

## 2. Deploy the Worker
1. Open https://dash.cloudflare.com/ and go to **Workers & Pages**.
2. Create a Worker (a simple Hello World Worker is fine).
3. Open **Edit code** and replace the starter code with the full contents of `recipe-ai.js`.
4. Save and deploy. Keep the generated `*.workers.dev` URL.

## 3. Add the secret
1. In the Worker, open **Settings → Variables and Secrets**.
2. Add a variable with type **Secret**:
   - Name: `GEMINI_API_KEY`
   - Value: your Google AI Studio API key
3. Save and deploy again.

Never use a plain-text variable for the API key.

## 4. Connect Coki Cook
Send the deployed Worker URL (the public `https://...workers.dev` address) back to the project maintainer. The website will then be configured to call it.

## Current limits
- Public YouTube videos are supported for AI video analysis.
- TikTok, Instagram and Facebook links are not yet analyzed by AI; the page may only retrieve their public title when the platform allows it.
- The extracted recipe is a draft. Review quantities, ingredients, steps and time before saving.
- Video availability, model limits and Google API billing/rate limits may affect results.
- The Worker includes basic in-memory request throttling; configure a Cloudflare rate-limiting rule before a public launch.
