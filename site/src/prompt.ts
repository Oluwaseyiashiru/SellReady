// Builds the prompts from the skill files in this repo, so the site and the
// skill never drift apart. Vite inlines these at build time.
import promptFile from "../../prompts/sellready-prompt.md?raw";
import platforms from "../../references/platforms.md?raw";
import hooks from "../../references/hooks-and-formulas.md?raw";
import truthRules from "../../references/truth-rules.md?raw";
import niches from "../../references/niches.md?raw";

/** The "works in any AI" prompt: everything after the first `---` line. */
export const basePrompt: string = (() => {
  const parts = promptFile.split(/\r?\n---\r?\n/);
  return (parts.length > 1 ? parts.slice(1).join("\n---\n") : promptFile).trim();
})();

export interface Brief {
  name: string;
  sells: string;
  link: string;
  buyers: string;
  platforms: string[];
  voice: string;
  days: 7 | 14;
  notes: string;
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

/** One message to paste into any chat app: the SellReady prompt plus the brief. */
export function copyPrompt(b: Brief): string {
  return `${basePrompt}\n\n---\n\n${briefText(b)}\n\nMake my content pack now.`;
}

/**
 * System prompt for the API route. It carries the reference files too, since
 * an API call has no skill installed. The model gets one turn, so it must not
 * stop to ask questions.
 */
export const systemPrompt: string = [
  basePrompt,
  "THIS SESSION",
  "You get one reply and cannot ask questions back. Do not ask anything. Where a detail is missing, use a clear [PLACEHOLDER] and list it under \"Fill these first\". Format the whole pack in Markdown with clear headings, and use tables only for the posting plan.",
  "If a website link is given and you have a web fetch tool, read the page (and at most 3 linked pages) before writing. If you cannot open it, say so in one line at the top and work from the details given.",
  "# REFERENCE: TRUTH RULES",
  truthRules,
  "# REFERENCE: PLATFORMS",
  platforms,
  "# REFERENCE: HOOKS AND FORMULAS",
  hooks,
  "# REFERENCE: NICHE PLAYBOOKS",
  niches,
].join("\n\n");

/** The user turn for the API route. */
export function apiUserMessage(b: Brief): string {
  return `${briefText(b)}\n\nWrite my full ${b.days}-day content pack now.`;
}
