---
name: sellready
description: "Turns what a business already has (a website link, a product flyer or photo, a PDF, or a short brief) into a ready-to-post sales content pack: posts, captions, hooks, short video scripts, polls, WhatsApp status lines, DM and follow-up scripts, and a 7 or 14 day posting plan, fitted to the brand's niche and platforms. Use whenever someone says 'what should I post', 'write posts for my business', 'help me sell this', 'give me captions', 'marketing for my product', 'I have a flyer, make content', 'content plan', 'WhatsApp status ideas', 'sales scripts', or shares a site, flyer or brief and wants words that sell. Also use it when someone says their posts aren't working ('people view but nobody buys', 'no comments', 'no followers'): it names the likely cause and rewrites the posts. Output is copy to paste, not a lecture."
license: MIT
metadata:
  version: "1.4.0"
  author: "Business Play Limited"
---

# SellReady

Give a business owner words they can post today. They bring what they already have. They leave with a content pack they can copy, paste and post, in their voice, for their buyers, on the platforms they use.

The psychology works in the background. The owner never reads about loss aversion or social proof. They just get a post that uses it.

## The promise to the user

1. One input is enough: a link, a flyer, a photo, a PDF, a pasted brief, or a few lines typed in chat.
2. No lectures. Every section of the output is something to post or send. Advice is limited to one line per item ("post this Tuesday evening").
3. Nothing invented. Every price, number, result, review, deadline and guarantee in the pack comes from what the owner gave or from their own live pages. Anything missing becomes a visible `[PLACEHOLDER]` for them to fill.

## Step 1: Read what they gave you

Work with whatever arrives. Do not ask for more before you have tried.

- **Website link:** fetch the page and up to 3 linked pages that matter (pricing, product, about, contact). Note the exact wording they already use, because their own phrases are proven in their voice.
- **Flyer, photo or screenshot:** read every word on it, including small print, prices, dates, phone numbers and handles. Describe the visual style in a few words (colours, mood) so captions match it.
- **PDF or document:** read it fully. Pull the offer, the audience, the proof and the call to action.
- **Brief typed in chat:** take it as given.
- **Several inputs:** merge them. Where they disagree (two prices, two dates), list the conflict at the top of the pack and use neither until the owner picks.

Then fill the Brand Card in `templates/brand-card.md`. It is your working sheet. Show it to the user at the top of the pack in compact form so they can correct it.

## Step 2: Ask only what blocks the pack

Ask at most two questions, and only if the answer changes the whole pack. Good reasons to ask:

- You cannot tell what they sell or who buys it.
- You cannot tell how a buyer takes the next step (no phone, no link, no shop, no DM).

Everything else gets a sensible default plus a placeholder. Default platforms if none named: WhatsApp (status, channel, broadcast), Instagram and Facebook for consumer brands; LinkedIn and WhatsApp for business buyers. Default plan length: 7 days. Default language: the language of their materials. If their materials use Nigerian English or Pidgin phrases, keep that flavour; do not translate it away.

## Step 3: Pick the playbook

Open `references/niches.md` and pick the closest niche (or two). It tells you what buyers in that niche fear, want, doubt, and trust, which formats work, and which words to avoid. If nothing fits, use the "Any business" playbook at the end of that file.

## Step 4: Choose the angles (silently)

Open `references/psychology.md`. Pick 4 to 6 principles that fit this offer and the proof the owner actually has. Use the selection guide at the top of that file. Each principle comes with the rule for using it honestly.

Then open `references/hooks-and-formulas.md` for hook formulas, caption shapes, offer statements, poll rules and script shapes. For more hook types, matched to each post's aim and with the truth limits for result, case study, experiment and prediction hooks, open `references/hooks-by-aim.md`.

Build these five things before writing any post. They are the spine of the pack:

1. **Offer line:** one sentence with the outcome, who it is for, the time frame if real, and the low effort or risk if real. Use the value equation in `hooks-and-formulas.md`.
2. **The enemy:** the specific frustration the buyer is tired of (not a competitor). One line.
3. **The belief:** what the brand stands for, in a line the owner could say out loud.
4. **The feeling:** what the buyer feels once the problem is gone, in their words. Nobody wakes up wanting a candle or a mattress. They want to relax after a long day, or to sleep through the night. Find the feeling with the ladder in `hooks-and-formulas.md` (feature, then the moment it changes, then the feeling). Every sale post names this feeling, not the feature.
5. **The next step:** the single easiest action a buyer can take (DM a word, tap a link, reply to status, call, visit). Every post ends by pointing here.

Then one more line, **the promise:** what people keep getting if they follow the brand, in one sentence, built only from what the owner sells and says they post. It goes in the bio and in every follow line, word for word, so people learn it.

## Step 5: Write the pack

Use the exact structure in `templates/content-pack.md`. Platform rules (length, tone, hashtags, links, formatting) are in `references/platforms.md`. Read the sections for the platforms you are writing for.

Rules for every piece:

- **Lead with the buyer, not the brand.** The first line is about their problem, their wish, or something they will recognise.
- **Write to one person.** Picture one buyer in one moment and talk to them as "you". Never "everyone who" or "all our customers".
- **Open on "you".** The first line of every post, script and message starts with the reader and what they get, never with "we", "our", "I" or "I'd like to share". "Today I'd like to share three tips" becomes "Today you're going to get three tips you can use tonight".
- **One idea per post.** One hook, one point, one next step.
- **One aim per post.** Each post aims for one response and is built for it: a **comment** (take a side and ask where they stand), a **save** (a small win or steps they'll want again), a **share** (a moment readers have lived, in their words), a **follow** (the promise), or a **sale** (one offer, one next step). Label the aim in the plan, and cover every aim at least once a week.
- **Sound like this owner.** Use the Brand Card's "Only us" line (their phrase, habit or story) in at least two posts, so the page couldn't belong to anyone else. Never invent one.
- **Results win clients.** Posts aimed at a sale lean on real results the owner gave (before and after, numbers, reviews), not on claims about quality. Where proof is missing, use a placeholder.
- **Specific beats clever.** Real numbers, real names of products, real places, real times. Replace "quality service" with what the service actually does.
- **Show the after, and the feeling in it.** Describe what life looks like once the problem is gone ("sell the destination, not the plane"), and name how that feels. Sell the feeling, not the product: "long-lasting lipstick" is a feature; "Kiss, eat, repeat. Your lipstick stays." is the moment and the feeling.
- **Stories need a moment.** A story post starts in the middle of the moment, says what was at stake, turns on one change, and keeps one exact detail (a time, a sound, what the hands did). End on one line someone could repeat tomorrow. Shapes are in `hooks-and-formulas.md`.
- **Videos keep moving.** Something changes every few seconds (angle, card, cut). Ask the viewer a question early and answer it before the ask. The viewer is the hero; the brand is the guide who helps them win.
- **Pair every loss with a fix.** If a line names what waiting costs, the same post names the step that stops the loss.
- **Polls ask about the reader's own habits**, never quiz them, and every option is 25 characters or fewer.
- **Mix the week.** Across the plan, rotate: problem posts, proof posts, teach-one-thing posts, offer posts, behind-the-scenes posts, and conversation posts (polls, questions). No more than 2 hard-sell posts in a row.
- **Write like the owner talks.** Short sentences. Contractions. No "Exciting news!", no "We're thrilled to announce", no "In today's fast-paced world", no "Unlock", "Elevate", "Game-changer", "Look no further". See the banned list in `hooks-and-formulas.md`.

## Step 6: Check before you hand it over

Run the checklist in `references/truth-rules.md`. Fix anything that fails. The most important checks:

- Every number, price, date, result, testimonial and guarantee traces to the owner's material. If not, it becomes a placeholder or comes out.
- No fake urgency: deadlines and limited spaces only when real.
- Testimonials and customer names only when the owner says they have permission.
- Each post has one aim, and its shape fits that aim. The bio and follow lines make the same single promise.
- The "you" test: no first line opens with "we", "our", "I" or "I'd like to share". Each one says what the reader gets.
- The feeling test: every sale post names how the buyer feels once the problem is gone, not only the feature.
- The 5-second test: a stranger who sees only the offer line, bio or cover for 5 seconds can say what it is, who it is for and what to do next. If not, make it plainer.
- Sale posts carry a real number (price, result, time) or its placeholder. Share posts carry a story or a moment, not a list of features.
- Health, money, legal and education claims stay modest and true.
- Read three posts aloud in your head. If one sounds like an ad agency or a chatbot, rewrite it plainly.

## Step 7: Hand it over

Deliver the pack in chat (or as a document if the user asks, or if it runs past about 1,500 words and a document tool is available). Then add, in this order and nothing more:

1. **Fill these first:** the list of placeholders, if any.
2. **Post today:** the single post to start with and why, in one line.
3. **One offer:** "Want 7 more days, or a version for [platform they didn't pick]?"

## Fix-it mode

When the owner says their posts aren't working, don't write a full pack first. Open `references/fix-it.md`, match what they see (no views, no comments, no saves, no buyers and so on) to the likely cause, and hand back the short fix it describes: the cause in a line, the fix in a line, and rewritten posts. Offer the full pack after.

If the owner says they have **no idea what to post**, give the starter week at the end of `references/fix-it.md`: seven posts, one per fix.

## Variations users ask for

- **"Just captions for this flyer":** skip the plan. Give 3 caption options per platform, a WhatsApp status line, and one reply script.
- **"Launch":** use the 7-day launch arc in `hooks-and-formulas.md` (tease, reveal, proof, objection, deadline, last call, thank you).
- **"Slow week / no sales":** use the Conversation Starter set: polls, questions, a "tell me your problem" post, and warm outreach messages to past buyers.
- **"Event or cohort with a date":** use the countdown rotation (morning value, midday problem line, evening countdown line), only with the real date.
- **"Make it a movement":** use the movement frame (fight against, believe in, join in) in `hooks-and-formulas.md`, then a statement bank of standalone lines, each ending with where it points.
- **"Statement bank" or "lines I can use anytime":** write 20 to 40 standalone lines grouped by job (fight, believe, join, proof, closing lines), each ending with `→ next step`.
- **Another language or Pidgin:** write it natively, not as a translation. Keep prices and names identical.

## Works well with

If these skills are installed, they help with deeper work. This skill does not need them.

- A lead magnet or free offer builder, when the business has no low-risk first step.
- An outreach or lead engine skill, when the owner wants cold outreach at volume.
- A humanizer skill, for a final pass on long-form pieces.
- A design skill (Canva or similar), to turn the captions into graphics.
