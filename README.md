# SellReady

**Give Claude your website, flyer or product brief. Get back what to post today.**

SellReady is a free, open-source skill for Claude that turns what a business already has into a ready-to-post sales content pack: posts, captions, hooks, short video scripts, polls, WhatsApp status lines, DM scripts and a 7 or 14 day posting plan. It's written for small and growing businesses, with WhatsApp, Instagram, TikTok, Facebook, LinkedIn and X built in.

**Try it in your browser:** [SellReady website](https://oluwaseyiashiru.com/sellready/). Type what you sell, then paste the prompt into your own AI app or write the pack right on the page.


No marketing lectures. You get words you can copy, paste and post, in your voice, for your buyers.

Built by Business Play Limited, Abuja, the team behind BusinessSense.

---

## What you get

Share a link, a flyer photo, a PDF or a few lines about what you sell. SellReady hands back:

- **Your Brand Card:** a one-screen summary of what you sell, who buys and what they need to see, for you to correct
- **Your core lines:** an offer line, the problem you fight, what you stand for, one clear next step, and the one promise for your bio
- **A posting plan:** 7 or 14 days, mixed so you're not selling hard every day, with each post aimed at one response: a comment, save, share, follow or sale
- **Ready posts** for each platform you use, with a note on the picture or clip to pair with each
- **Short video scripts** for Reels, TikTok and Shorts: what to say and what to show, second by second
- **WhatsApp status lines:** one line each, each ending with a reply prompt
- **Polls** that start conversations, plus the follow-up post when they close
- **Messages to send:** to past buyers, when someone asks the price, follow-ups, and a review and referral ask
- **A statement bank:** standalone lines you can post any day
- **Fill these first:** anything the skill couldn't find (a price, a number, a date) is left as a clear placeholder. It never makes them up.

**Posts not working?** Tell SellReady what you see, like "people view but nobody buys" or "no one comments". It names the likely cause and rewrites your posts to fix it. No idea what to post? Say so, and it gives you a starter week of seven posts.

## Why it works

Every pack quietly uses marketing psychology that holds up in research: specific details, proof from people like the buyer, honest deadlines, giving value first, naming what waiting costs (always with the fix), and stories. The skill also knows which famous "tricks" didn't replicate and uses them carefully or not at all. You can read the rules and the sources in [`references/psychology.md`](references/psychology.md).

It also follows truth rules. No invented reviews, numbers, prices, discounts or fake countdowns. A post that only works because it's untrue stops working the day a buyer notices.

## 18 niches built in

Food and catering · Fashion and tailoring · Beauty and salons · Fitness · Property and short-lets · Education and training · Coaching and consulting · Professional services · Events · Health and care · Auto · Agriculture and foodstuff · Retail and e-commerce · Tech and software · B2B services · Hospitality and travel · Faith, community and non-profit · Creators and personal brands

Plus a fallback for any business.

## Install

### Claude apps (web, desktop, mobile)
1. On this page, click **Code**, then **Download ZIP**.
2. In Claude, open **Settings** and find **Skills** (under Capabilities on most plans).
3. Upload the ZIP. Make sure the skill is switched on.
4. Start a new chat and try one of the prompts below.

Skills need a Claude plan with skills and code execution turned on. If you don't see the Skills section, check your plan's settings.

### Claude Code
```bash
git clone https://github.com/Oluwaseyiashiru/sellready ~/.claude/skills/sellready
```
Restart Claude Code. The skill loads when you ask for posts, captions or a content plan.

### ChatGPT, DeepSeek, Gemini or any other AI
Open `prompts/sellready-prompt.md`, copy everything under the line, paste it as your first message, then send your business details. In a ChatGPT GPT or Project, paste it into the Instructions box instead.

## Try it

- "Here's my website: [link]. What should I post this week?"
- "This is my flyer [attach image]. Give me captions for Instagram and WhatsApp status."
- "I sell small chops in Ikeja, ₦15,000 for 50 pieces, delivery same day. Write me a 7-day plan."
- "Make a 14-day launch pack for my online course. Platforms: WhatsApp channel and TikTok."
- "Give me 30 lines I can post anytime for my cleaning business."
- "Write it in Pidgin."

## What's inside

```
SKILL.md                      How Claude runs the skill, step by step
references/psychology.md      17 principles, evidence ratings, rules and sources
references/hooks-and-formulas.md  Offer lines, hooks, caption shapes, polls, scripts, launch arc
references/hooks-by-aim.md        21 more hook types, matched to each post's aim
references/platforms.md       How to write for each platform
references/niches.md          18 niche playbooks and a fallback
references/truth-rules.md     What never to invent, and the final checklist
templates/brand-card.md       The intake sheet
templates/content-pack.md     The output structure and pack sizes
prompts/sellready-prompt.md   The same rules as one prompt for ChatGPT, DeepSeek or any AI
```

## Website

The website lives at [oluwaseyiashiru.com/sellready](https://oluwaseyiashiru.com/sellready/). Its source is `site/`. To update it, run `npm run build` in `site/` and copy everything in `site/dist` into the `sellready/` folder of the oluwaseyiashiru.com repo. The old GitHub Pages address now sends visitors to the new one.

## Want help using it?

SellReady is free. If you'd rather have someone build your offer, your sales routine and your first customers with you, BusinessSense runs programmes for owners at every stage. Chat with Business Play on WhatsApp: [+234 803 292 5957](https://wa.me/2348032925957).

## License

MIT. Use it, change it, share it, build on it. See [LICENSE](LICENSE).

© 2026 Business Play Limited
