// Pure prompt builders, shared by the website and the free relay (worker/).
// They take the skill's own files as text, so the site, the relay and the
// skill never drift apart.

export interface SkillFiles {
  promptFile: string;
  platforms: string;
  hooks: string;
  hooksByAim: string;
  truthRules: string;
  niches: string;
}

export interface Brief {
  name: string;
  sells: string;
  link: string;
  buyers: string;
  platforms: string[];
  voice: string;
  days: 7 | 14;
  notes: string;
  /** Add the "Made with SellReady" line to each post. On unless the owner turns it off. */
  credit?: boolean;
  /** The owner's own share code, so the credit line's link counts their friends. */
  ref?: string;
}

export const SITE_URL = "https://oluwaseyiashiru.com/sellready/";

/** The line at the end of each post. Short, with the owner's share code when there is one. */
export function creditLine(b: Brief): string {
  const address = SITE_URL.replace(/^https:\/\//, "").replace(/\/$/, "");
  return `Made with SellReady: ${address}${b.ref ? `?r=${b.ref}` : ""}`;
}

/** The "works in any AI" prompt: everything after the first `---` line. */
export function makeBasePrompt(promptFile: string): string {
  const parts = promptFile.split(/\r?\n---\r?\n/);
  return (parts.length > 1 ? parts.slice(1).join("\n---\n") : promptFile).trim();
}

function line(label: string, value: string): string {
  const v = value.trim();
  return v ? `${label}: ${v}` : "";
}

/** The business details, written the way an owner would send them. */
export function briefText(b: Brief): string {
  const lines = [
    "MY BUSINESS",
    line("Business name", b.name),
    line("What I sell (with prices)", b.sells),
    line("Website or page", b.link),
    line("Who buys from me", b.buyers),
    line("Where I post", b.platforms.join(", ")),
    line("How it should sound", b.voice),
    `Plan length: ${b.days} days (use this length for the posting plan)`,
    line("Anything else", b.notes),
  ].filter(Boolean);
  return lines.join("\n");
}

/**
 * System prompt for the API routes. It carries the reference files too, since
 * an API call has no skill installed. The model gets one turn, so it must not
 * stop to ask questions.
 */
export function makeSystemPrompt(f: SkillFiles): string {
  return [
    makeBasePrompt(f.promptFile),
    "THIS SESSION",
    "You get one reply and cannot ask questions back. Do not ask anything. Where a detail is missing, use a clear [PLACEHOLDER] and list it under \"Fill these first\". Format the whole pack in Markdown with clear headings, and use tables only for the posting plan.",
    "STAY TRUE TO THE BRIEF. Write only from the owner's details. Do not add products, menu items, prices, customer quotes or stories, reviews, results, quality claims (like \"freshly fried\" or \"always on time\"), slots or orders left, deadlines, promises of what followers get (like \"menu updates\" or \"weekly deals\"), or guesses about a buyer's life (like \"hope your party went well\") that the owner did not give. Where a post needs one, write a [PLACEHOLDER] and list it under \"Fill these first\", or drop that line. Before you reply, read every post and cut or replace any sentence that the owner's details don't back up.",
    "# REFERENCE: TRUTH RULES",
    f.truthRules,
    "# REFERENCE: HOOKS BY AIM",
    // The aim map and truth limits only; the fill-in lines stay in the skill so the free route stays quick.
    f.hooksByAim.split(/\n## The hooks\n/)[0].trim(),
    "# REFERENCE: PLATFORMS",
    f.platforms,
    "# REFERENCE: HOOKS AND FORMULAS",
    f.hooks,
    "# REFERENCE: NICHE PLAYBOOKS",
    f.niches,
  ].join("\n\n");
}

/**
 * Strict rules repeated at the end of the owner's message, where models
 * follow them best. They stop the pack inventing items, customer reactions,
 * deliveries, quality claims and scarcity.
 */
export function briefRules(b: Brief): string {
  const sells = b.sells.trim().replace(/\s+/g, " ");
  const rules = [
    "RULES FOR THIS PACK (follow every one)",
    `1. What I sell is exactly this: "${sells}". Do not name any item, flavour, variety, size or service that isn't written there. If you need to show the range, write [ITEMS IN THE PACK].`,
    "2. Do not write anything a customer said, did or felt, and no story about an order you just packed, a place you delivered to, or a big order you finished. Proof posts use [PHOTO: ...] or [REVIEW: paste a real one with permission].",
    "3. Do not say how many slots, orders or items are left, and no \"today only\" or \"last chance\", unless I wrote it above.",
    "4. Do not call my product the best, freshest, hottest or tastiest, and don't promise it arrives hot or on time, unless I wrote that above.",
    "5. Every price, number, place and time must come from what I wrote above. Anything else is a [PLACEHOLDER] listed under \"Fill these first\".",
    "6. My bio and follow line promise only what I sell or said I post: no \"menu updates\", \"weekly deals\" or \"tips\" unless I wrote that. Messages to past buyers guess nothing about them: not what they ordered, why, or how it went. Use [WHAT THEY ORDERED] instead.",
    b.link.trim()
      ? "7. If you can open my website link, read it (and at most 3 linked pages) first and use only what it says. If you can't, say so in one line at the top."
      : "7. I gave no website link, so don't mention links or websites at the top.",
    ...(b.credit !== false
      ? [`8. End each numbered post with this exact line on its own, after a blank line: ${creditLine(b)}`, "Don't add it to WhatsApp status lines, polls, video scripts or private messages."]
      : []),
    "Before you reply, check every post against these rules and fix any line that breaks one.",
  ];
  return rules.join("\n");
}

/** The user turn for the API routes. */
export function apiUserMessage(b: Brief): string {
  return `${briefText(b)}\n\n${briefRules(b)}\n\nWrite my full ${b.days}-day content pack now.`;
}
