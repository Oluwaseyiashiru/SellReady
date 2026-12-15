// The website's prompts, built from the skill files in this repo. Vite inlines
// these at build time. The builders live in prompt-core.ts, which the free
// relay (worker/) shares.
import promptFile from "../../prompts/sellready-prompt.md?raw";
import platforms from "../../references/platforms.md?raw";
import hooks from "../../references/hooks-and-formulas.md?raw";
import hooksByAim from "../../references/hooks-by-aim.md?raw";
import truthRules from "../../references/truth-rules.md?raw";
import niches from "../../references/niches.md?raw";
import { apiUserMessage, briefRules, briefText, makeBasePrompt, makeSystemPrompt, type Brief } from "./prompt-core";

export type { Brief };
export { apiUserMessage, briefText };

export const basePrompt: string = makeBasePrompt(promptFile);

/** One message to paste into any chat app: the SellReady prompt plus the brief. */
export function copyPrompt(b: Brief): string {
  return `${basePrompt}\n\n---\n\n${briefText(b)}\n\n${briefRules(b)}\n\nMake my content pack now.`;
}

export const systemPrompt: string = makeSystemPrompt({ promptFile, platforms, hooks, hooksByAim, truthRules, niches });
