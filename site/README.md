# SellReady website

The SellReady site: a fast static page (Vite + TypeScript, no framework) that lets anyone use the SellReady skill with the AI they already use.

- **Write it here for free**: no key needed. The page sends the business details to Business Play's relay in `../worker`, which writes the pack with Google Gemini's free tier and a daily cap. It shows only when `VITE_FREE_API_URL` is set in `site/.env.production`.
- **Paste into my AI app** (free): builds one prompt from the skill files in this repo, copies it and opens ChatGPT, Claude, DeepSeek or Gemini.
- **Write it here with my API key**: calls Claude, OpenAI or DeepSeek straight from the visitor's browser with their own key. The key stays in that browser (this tab only, or this device if they tick "Remember"). Business Play never sees it and pays nothing.
- **Use it in my AI**: set-up steps for Claude (skill zip), Claude Code, ChatGPT, DeepSeek and any other chat app.

The prompt builders live in `src/prompt-core.ts`, which the relay shares. The prompt and references are read from `../prompts` and `../references` at build time, so the site and the skill never drift apart.

## Run it

```bash
cd site
npm install
npm run dev      # local preview at http://localhost:5173
npm run build    # typecheck, build to site/dist and make dist/sellready-skill.zip
```

## Publish

`.github/workflows/pages.yml` builds `site/` and publishes it to GitHub Pages on every push to `main`, once Pages is switched on in the repo settings (Settings > Pages > Source: GitHub Actions).
