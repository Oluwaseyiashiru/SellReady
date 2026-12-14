// The free route: Business Play's relay writes the pack with Google Gemini's
// free tier, so the visitor needs no key. The relay's address is set at build
// time in site/.env.production (VITE_FREE_API_URL). Without it, the free
// option stays hidden and the site works as before.
import type { Brief } from "./prompt-core";
import { FriendlyError } from "./providers";

export const FREE_API: string = (import.meta.env.VITE_FREE_API_URL ?? "").trim().replace(/\/+$/, "");

/** The free route can't take this pack now; the page should offer the copy route. */
export class FreeClosedError extends FriendlyError {}

/** Today's own free pack is used and no extra packs are left: the page should point to sharing. */
export class ShareNeededError extends FriendlyError {}

export interface Mine {
  friends: number;
  bonus: number;
  joined: boolean;
  freeLeft: number;
}

export interface FreeStatus {
  open: boolean;
  left: number;
  perVisitor: number;
  mine?: Mine;
  message?: string;
}

const CLOSED: Record<string, string> = {
  daily_limit: "Today's free packs are used up. Paste the prompt into your own AI app instead: it's free too.",
  paused: "The free route is resting for a little while. Paste the prompt into your own AI app instead: it's free too.",
  not_configured: "The free route isn't switched on yet. Paste the prompt into your own AI app instead.",
};

export async function freeStatus(me: string): Promise<FreeStatus> {
  if (!FREE_API) return { open: false, left: 0, perVisitor: 3 };
  try {
    const res = await fetch(`${FREE_API}/status?me=${encodeURIComponent(me)}`, { cache: "no-store" });
    if (!res.ok) return { open: false, left: 0, perVisitor: 3, message: CLOSED.paused };
    const s = (await res.json()) as { open?: boolean; left?: number; reason?: string; perVisitor?: number; mine?: Mine };
    return {
      open: !!s.open,
      left: s.left ?? 0,
      perVisitor: s.perVisitor ?? 3,
      mine: s.mine,
      message: s.open ? undefined : CLOSED[s.reason ?? ""] ?? CLOSED.paused,
    };
  } catch {
    return { open: false, left: 0, perVisitor: 3, message: CLOSED.paused };
  }
}

export async function generateFree(
  brief: Brief,
  signal: AbortSignal,
  onText: (t: string) => void,
  onNote: (n: string) => void,
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(`${FREE_API}/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(brief),
      signal,
    });
  } catch (err) {
    if (signal.aborted) throw new FriendlyError("Stopped.");
    throw new FreeClosedError("We couldn't reach the free route. Check your connection, or paste the prompt into your own AI app.");
  }

  if (!res.ok || !res.body) {
    let message = "The free route couldn't write your pack. Paste the prompt into your own AI app instead.";
    let code = "";
    try {
      const j = (await res.json()) as { message?: string; error?: string };
      if (j.message) message = j.message;
      code = j.error ?? "";
    } catch {
      /* not JSON */
    }
    if (res.status === 400) throw new FriendlyError(message);
    if (res.status === 429 && code === "visitor_limit") throw new ShareNeededError(message);
    throw new FreeClosedError(message);
  }

  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let wrote = false;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      let cut: number;
      while ((cut = buffer.indexOf("\n\n")) >= 0) {
        const block = buffer.slice(0, cut).trim();
        buffer = buffer.slice(cut + 2);
        if (!block.startsWith("data:")) continue;
        const e = JSON.parse(block.slice(5).trim()) as { t?: string; note?: string; error?: string; message?: string };
        if (e.t) {
          wrote = true;
          onText(e.t);
        } else if (e.note) onNote(e.note);
        else if (e.error) {
          const msg = e.message ?? "The free route stopped. Paste the prompt into your own AI app instead.";
          throw wrote ? new FriendlyError(msg) : new FreeClosedError(msg);
        }
      }
    }
  } catch (err) {
    if (signal.aborted) throw new FriendlyError("Stopped. What was written so far is below.");
    throw err;
  }
}
