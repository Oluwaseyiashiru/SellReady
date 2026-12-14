# SellReady free relay

This small Cloudflare Worker lets people make a SellReady content pack on the website with no key of their own. It uses Business Play's Google Gemini key on Google's free tier.

- It only writes SellReady packs. It builds the prompt itself from the skill files in this repo, so nobody can use the key as a general AI.
- It keeps a daily cap: `DAILY_LIMIT` packs for everyone together and `PER_VISITOR_LIMIT` per visitor each day (UTC). Visitors are counted by a hash of their IP address, kept for one day.
- Share to unlock: each browser gets its own share link (`?r=CODE`). Each friend who opens it adds 1 extra pack to that link (each friend's device counts once per link, at most 2 per connection per day, up to 20 extra packs held). Extra packs are used after the day's own free packs, and still count towards `DAILY_LIMIT`.
- WhatsApp list: people can leave their WhatsApp number on the site. Joining adds 1 extra pack, once. The "BusinessSense offers" tick starts unticked and is stored as "Said yes to offers". Only Business Play can read the list, at `/admin`.
- When the cap is reached, or Google says the free limit is used up, the site moves people to the free "paste into my AI app" route.
- Google may use what people type on its free tier to improve its products. The site says so next to the button.

## Settings

| Name | Where | What it does |
|---|---|---|
| `GEMINI_API_KEY` | Cloudflare dashboard, as a secret | Business Play's key from Google AI Studio. Never put it in this repo. |
| `ALLOWED_ORIGINS` | `wrangler.toml` | Sites allowed to call the relay. |
| `GEMINI_MODELS` | `wrangler.toml` | Free-tier Gemini models to try, in order. |
| `DAILY_LIMIT` | `wrangler.toml` | Free packs per day for everyone together. |
| `PER_VISITOR_LIMIT` | `wrangler.toml` | Free packs per visitor per day, before extra packs. |
| `EXPORT_TOKEN` | Cloudflare dashboard, as a secret | Password for the `/admin` page where you download the WhatsApp list. Use a long random password (at least 16 characters). Without it, `/admin` stays shut. |

## Set it up (once)

1. Get a free Gemini API key in Google AI Studio (aistudio.google.com) under **Get API key**.
2. In the Cloudflare dashboard, go to **Workers & Pages**, select **Create application**, choose **GitHub** and pick this repository.
3. Name the project `sellready-free` (it must match `name` in `wrangler.toml`), set **Root directory** to `worker`, keep the deploy command `npx wrangler deploy`, and select **Save and Deploy**.
4. In the new Worker, open **Settings** > **Variables and Secrets**, add a **Secret** named `GEMINI_API_KEY` with the key, and deploy.
5. Copy the Worker's address (`https://sellready-free.<your-subdomain>.workers.dev`) and put it in `site/.env.production` as `VITE_FREE_API_URL=...`. The free option appears on the site after the next publish.

## Read the WhatsApp list

1. Open `https://sellready-free.<your-subdomain>.workers.dev/admin`.
2. Type the `EXPORT_TOKEN` password and select **Open the list**.
3. Select **Download the list (CSV)** and open it in Excel or Google Sheets.
4. When someone replies STOP, type their number under **Remove this number**.

Only message people about BusinessSense offers when their row says **Yes** under "Said yes to offers".

## Work on it

```bash
cd worker
npm install
npm run check        # typecheck and bundle without deploying
npx wrangler dev     # run it locally; put GEMINI_API_KEY in worker/.dev.vars
```
