// Share to unlock and the WhatsApp list.
//
// Each browser makes its own random share code. A friend who opens the site
// through someone's link (?r=CODE) tells the relay once, and the relay adds an
// extra free pack to that code. The relay counts each friend's device once per
// link, so reloading the page doesn't add more.
import { SITE_URL } from "./prompt-core";
import { FREE_API } from "./free";

const CODE_STORE = "sellready:code";
const SEEN_STORE = "sellready:seen:";
export const JOINED_STORE = "sellready:joined";

let memoryCode = "";

function makeCode(): string {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

/** This browser's share code, made once and kept. */
export function myCode(): string {
  try {
    let c = localStorage.getItem(CODE_STORE);
    if (!c || !/^[a-z0-9]{10}$/.test(c)) {
      c = makeCode();
      localStorage.setItem(CODE_STORE, c);
    }
    return c;
  } catch {
    // Storage off (some private modes): keep one code for this visit.
    memoryCode ||= makeCode();
    return memoryCode;
  }
}

export function shareUrl(code = myCode()): string {
  return `${SITE_URL}?r=${code}`;
}

export function shareMessage(code = myCode()): string {
  return `Make a week of ready-to-post sales content for your business, free, with SellReady: ${shareUrl(code)}`;
}

/** If this visit came through someone's share link, count it for them once, then tidy the address bar. */
export async function countIncomingVisit(): Promise<void> {
  const url = new URL(location.href);
  const ref = url.searchParams.get("r") ?? url.searchParams.get("ref");
  if (!ref) return;
  url.searchParams.delete("r");
  url.searchParams.delete("ref");
  history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  const me = myCode();
  if (!FREE_API || !/^[a-z0-9]{10}$/.test(ref) || ref === me) return;
  try {
    if (localStorage.getItem(SEEN_STORE + ref)) return;
  } catch {
    /* storage off */
  }
  try {
    const res = await fetch(`${FREE_API}/visit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref, me }),
    });
    if (res.ok) localStorage.setItem(SEEN_STORE + ref, "1");
  } catch {
    /* offline: try again next visit */
  }
}

export interface SignupReply {
  ok: boolean;
  bonus?: number;
  already?: boolean;
  message?: string;
}

export async function joinList(form: { number: string; name: string; business: string; offers: boolean }): Promise<SignupReply> {
  try {
    const res = await fetch(`${FREE_API}/signup`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, me: myCode() }),
    });
    const j = (await res.json().catch(() => ({}))) as SignupReply;
    if (!res.ok) return { ok: false, message: j.message ?? "We couldn't add you just now. Try again in a minute." };
    return { ...j, ok: true };
  } catch {
    return { ok: false, message: "We couldn't reach the list. Check your connection and try again." };
  }
}
