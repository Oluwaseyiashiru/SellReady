// SellReady free relay.
//
// The website sends a visitor's business details here. This worker builds the
// SellReady prompts itself (from the same skill files as the site), asks
// Google's Gemini with Business Play's free-tier key, and streams the content
// pack back. It only ever writes SellReady content packs: it never forwards a
// prompt that a visitor wrote, so the key can't be used as a general AI.
//
// Routes
//   GET  /status?me=CODE -> { open, reason?, left, perVisitor, mine? }
//   POST /generate       -> text/event-stream of {t} | {note} | {error, message} | {done}
//   POST /visit          -> a friend opened someone's share link: { counted }
//   POST /signup         -> joins the WhatsApp list: { ok, bonus, already }
//   GET  /admin          -> Business Play's page to download the sign-up list
//                           (needs the EXPORT_TOKEN secret)

import promptFile from "../../prompts/sellready-prompt.md";
import platforms from "../../references/platforms.md";
import hooks from "../../references/hooks-and-formulas.md";
import hooksByAim from "../../references/hooks-by-aim.md";
import truthRules from "../../references/truth-rules.md";
import niches from "../../references/niches.md";
import { apiUserMessage, makeSystemPrompt, type Brief } from "../../site/src/prompt-core";
import type { Refusal, UsageCounter } from "./counter";
import type { LeadStore, SignupRow } from "./leads";
import { ADMIN_PAGE } from "./admin";

export { UsageCounter } from "./counter";
export { LeadStore } from "./leads";

interface Env {
  GEMINI_API_KEY?: string;
  /** Only for local tests against a stand-in server. */
  GEMINI_BASE?: string;
  ALLOWED_ORIGINS: string;
  GEMINI_MODELS: string;
  DAILY_LIMIT: string;
  PER_VISITOR_LIMIT: string;
  COUNTER: DurableObjectNamespace<UsageCounter>;
  LEADS: DurableObjectNamespace<LeadStore>;
  /** Password for /admin, set as a Cloudflare secret. Without it, /admin stays shut. */
  EXPORT_TOKEN?: string;
}

const SYSTEM = makeSystemPrompt({ promptFile, platforms, hooks, hooksByAim, truthRules, niches });

// Same values as the checkboxes on the site.
const PLATFORMS = ["WhatsApp status and channel", "Instagram", "Facebook", "TikTok", "LinkedIn", "X (Twitter)"];
const LIMITS = { name: 120, sells: 2000, link: 500, buyers: 600, voice: 300, notes: 1500 };

const MESSAGES: Record<Refusal | "not_configured" | "busy" | "failed", string> = {
  daily_limit: "Today's free packs are used up. Paste the prompt into your own AI app instead: it's free and gives the same pack.",
  visitor_limit: "You've used today's free pack. Share your SellReady link: each friend who opens it gives you 1 more free pack. Or paste the prompt into your own AI app, which is free too.",
  paused: "The free route is resting for a little while. Paste the prompt into your own AI app instead: it's free and gives the same pack.",
  not_configured: "The free route isn't switched on yet. Paste the prompt into your own AI app instead.",
  busy: "Google's free AI is busy right now. Try again in a few minutes, or paste the prompt into your own AI app.",
  failed: "The free AI couldn't write your pack this time. Try again, or paste the prompt into your own AI app.",
};

// ---------- helpers ----------

function corsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = env.ALLOWED_ORIGINS.split(",").map((s) => s.trim());
  const h: Record<string, string> = { Vary: "Origin" };
  if (origin && allowed.includes(origin)) {
    h["Access-Control-Allow-Origin"] = origin;
    h["Access-Control-Allow-Methods"] = "GET, POST, OPTIONS";
    h["Access-Control-Allow-Headers"] = "Content-Type";
    h["Access-Control-Max-Age"] = "86400";
  }
  return h;
}

function json(body: unknown, status: number, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors },
  });
}

function num(v: string, fallback: number): number {
  const n = Number.parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

async function visitorId(request: Request): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const data = new TextEncoder().encode(`${ip}|${new Date().toISOString().slice(0, 10)}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** A hash of the connection only (no day), used to stop one person farming share links or sign-ups. */
async function networkId(request: Request): Promise<string> {
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`net|${ip}`));
  return [...new Uint8Array(hash).slice(0, 12)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Each browser makes its own random share code (see site/src/share.ts). */
function code(v: unknown): string | null {
  return typeof v === "string" && /^[a-z0-9]{10}$/.test(v) ? v : null;
}

/** Turns what people type into +<country><number>. Numbers starting with 0 are read as Nigerian. */
export function whatsappNumber(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 40) return null;
  let n = raw.replace(/[\s().-]/g, "");
  if (n.startsWith("00")) n = `+${n.slice(2)}`;
  if (/^0\d{10}$/.test(n)) n = `+234${n.slice(1)}`;
  if (/^234\d{10}$/.test(n)) n = `+${n}`;
  return /^\+[1-9]\d{7,14}$/.test(n) ? n : null;
}

function str(v: unknown, max: number): string | null {
  if (v === undefined || v === null) return "";
  if (typeof v !== "string" || v.length > max) return null;
  return v.trim();
}

/** Checks the business details and keeps only what the prompt uses. */
function readBrief(body: unknown): Brief | string {
  if (!body || typeof body !== "object") return "Send the business details as JSON.";
  const b = body as Record<string, unknown>;
  const name = str(b.name, LIMITS.name);
  const sells = str(b.sells, LIMITS.sells);
  const link = str(b.link, LIMITS.link);
  const buyers = str(b.buyers, LIMITS.buyers);
  const voice = str(b.voice, LIMITS.voice);
  const notes = str(b.notes, LIMITS.notes);
  if (name === null || sells === null || link === null || buyers === null || voice === null || notes === null)
    return "One of the fields is too long. Shorten it and try again.";
  if (!name) return "Add your business name.";
  if (sells.length < 8) return "Tell us what you sell, in a few words.";
  if (link && !/^https?:\/\/[^\s]+\.[^\s]+$/i.test(link)) return "Start the link with https://, or leave it empty.";
  const plats = Array.isArray(b.platforms) ? b.platforms.filter((p): p is string => typeof p === "string" && PLATFORMS.includes(p)) : [];
  const days = b.days === 14 || b.days === "14" ? 14 : 7;
  return {
    name, sells, link, buyers, voice, notes,
    platforms: plats.slice(0, PLATFORMS.length),
    days,
    credit: b.credit !== false,
    ref: code(b.ref) ?? "",
  };
}

// ---------- Gemini ----------

interface GeminiPart {
  text?: string;
  thought?: boolean;
}
interface GeminiChunk {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
}

type Upstream = { ok: true; res: Response } | { ok: false; kind: "busy" | "limit" | "not_configured" | "failed" };

async function callGemini(env: Env, brief: Brief): Promise<Upstream> {
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return { ok: false, kind: "not_configured" };
  const models = env.GEMINI_MODELS.split(",").map((s) => s.trim()).filter(Boolean);
  let last: Upstream = { ok: false, kind: "failed" };

  for (const model of models) {
    for (const withLinkTool of brief.link ? [true, false] : [false]) {
      const res = await fetch(
        `${env.GEMINI_BASE || "https://generativelanguage.googleapis.com"}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: SYSTEM }] },
            contents: [{ role: "user", parts: [{ text: apiUserMessage(brief) }] }],
            ...(withLinkTool ? { tools: [{ url_context: {} }] } : {}),
            generationConfig: { maxOutputTokens: 16384 },
          }),
        },
      );
      if (res.ok && res.body) return { ok: true, res };
      const detail = (await res.text().catch(() => "")).slice(0, 300);
      console.warn(`gemini ${model} ${withLinkTool ? "+link" : ""} -> ${res.status} ${detail}`);
      if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key not valid/i.test(detail))
        return { ok: false, kind: "not_configured" };
      if (res.status === 400 && withLinkTool) continue; // the link tool isn't available here: try without it
      if (res.status === 429) last = { ok: false, kind: "limit" };
      else if (res.status >= 500) last = { ok: false, kind: "busy" };
      else last = { ok: false, kind: "failed" };
      break; // next model
    }
  }
  return last;
}

/** Turns Gemini's stream into the site's simple events. Returns how much text was sent. */
async function relay(upstream: Response, write: (event: object) => Promise<void>): Promise<number> {
  const reader = upstream.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let sent = 0;
  let finish = "";
  let blocked = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let cut: number;
    while ((cut = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, cut).trim();
      buffer = buffer.slice(cut + 1);
      if (!line.startsWith("data:")) continue;
      let chunk: GeminiChunk;
      try {
        chunk = JSON.parse(line.slice(5).trim()) as GeminiChunk;
      } catch {
        continue;
      }
      if (chunk.promptFeedback?.blockReason) blocked = chunk.promptFeedback.blockReason;
      const cand = chunk.candidates?.[0];
      if (cand?.finishReason) finish = cand.finishReason;
      const text = (cand?.content?.parts ?? [])
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text)
        .join("");
      if (text) {
        sent += text.length;
        await write({ t: text });
      }
    }
  }
  if (finish === "MAX_TOKENS") await write({ note: "The pack hit the free AI's length limit, so the end may be cut off." });
  if (!sent && (blocked || finish === "SAFETY" || finish === "PROHIBITED_CONTENT"))
    await write({ error: "failed", message: "Google's free AI declined to write this pack. Paste the prompt into your own AI app instead." });
  return sent;
}

// ---------- routes ----------

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    const cors = corsHeaders(origin, env);
    const allowedOrigin = "Access-Control-Allow-Origin" in cors;
    const daily = num(env.DAILY_LIMIT, 100);
    const perVisitor = num(env.PER_VISITOR_LIMIT, 3);
    const counter = env.COUNTER.get(env.COUNTER.idFromName("free-route"));
    const leads = env.LEADS.get(env.LEADS.idFromName("leads"));

    if (request.method === "OPTIONS") return new Response(null, { status: allowedOrigin ? 204 : 403, headers: cors });

    if (url.pathname === "/status" && request.method === "GET") {
      if (!env.GEMINI_API_KEY?.trim()) return json({ open: false, reason: "not_configured", left: 0, perVisitor }, 200, cors);
      const s = await counter.status(daily);
      const me = code(url.searchParams.get("me"));
      let mine;
      if (me) {
        const [m, freeLeft] = await Promise.all([leads.mine(me), counter.visitorLeft(await visitorId(request), perVisitor)]);
        mine = { ...m, freeLeft };
      }
      return json({ open: s.ok, reason: s.reason, left: s.left, perVisitor, mine }, 200, cors);
    }

    if (url.pathname === "/visit" && request.method === "POST") {
      if (!allowedOrigin) return json({ error: "origin" }, 403, cors);
      const body = (await request.json().catch(() => null)) as { ref?: unknown; me?: unknown } | null;
      const ref = code(body?.ref);
      const me = code(body?.me);
      if (!ref || !me) return json({ error: "bad_request" }, 400, cors);
      const counted = await leads.visit(ref, me, await networkId(request));
      return json({ counted }, 200, cors);
    }

    if (url.pathname === "/signup" && request.method === "POST") {
      if (!allowedOrigin) return json({ error: "origin", message: "This only works from the SellReady website." }, 403, cors);
      const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
      const me = code(b?.me);
      const number = whatsappNumber(b?.number);
      const name = str(b?.name, 80);
      const business = str(b?.business, LIMITS.name);
      if (!me || name === null || business === null) return json({ error: "bad_request", message: "Something in the form is too long. Shorten it and try again." }, 400, cors);
      if (!number) return json({ error: "bad_number", message: "Type your WhatsApp number with the country code, like +234 803 123 4567, or as 0803 123 4567." }, 400, cors);
      const r = await leads.signup({ code: me, number, name, business, offers: b?.offers === true }, await networkId(request));
      if (!r.ok) return json({ error: "too_many", message: "Too many sign-ups from this connection today. Try again tomorrow." }, 429, cors);
      return json(r, 200, cors);
    }

    if (url.pathname === "/admin" && request.method === "GET") {
      return new Response(ADMIN_PAGE, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Robots-Tag": "noindex",
          "Referrer-Policy": "no-referrer",
          "X-Frame-Options": "DENY",
        },
      });
    }

    if (url.pathname.startsWith("/admin/")) {
      const access = await adminAccess(request, env);
      if (access !== "ok") return json({ error: access, message: ADMIN_MESSAGES[access] }, access === "denied" ? 401 : 503, {});
      if (url.pathname === "/admin/summary" && request.method === "GET") return json(await leads.summary(), 200, {});
      if (url.pathname === "/admin/signups.csv" && request.method === "GET") {
        return new Response(toCsv(await leads.signups()), {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="sellready-whatsapp-list-${new Date().toISOString().slice(0, 10)}.csv"`,
            "Cache-Control": "no-store",
          },
        });
      }
      if (url.pathname === "/admin/remove" && request.method === "POST") {
        const b = (await request.json().catch(() => null)) as { number?: unknown } | null;
        const number = whatsappNumber(b?.number);
        if (!number) return json({ error: "bad_number", message: "Type the number with its country code." }, 400, {});
        return json({ removed: await leads.remove(number), number }, 200, {});
      }
      return json({ error: "not_found" }, 404, {});
    }

    if (url.pathname === "/generate" && request.method === "POST") {
      if (!allowedOrigin) return json({ error: "origin", message: "This relay only works from the SellReady website." }, 403, cors);
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json({ error: "bad_request", message: "Send the business details as JSON." }, 400, cors);
      }
      const brief = readBrief(body);
      if (typeof brief === "string") return json({ error: "bad_request", message: brief }, 400, cors);

      const visitor = await visitorId(request);
      const me = code((body as Record<string, unknown>).ref);
      let r = await counter.reserve(visitor, daily, perVisitor);
      // Today's own free pack is used: spend an extra pack earned by sharing, if there is one.
      let extra = false;
      if (!r.ok && r.reason === "visitor_limit" && me && (await leads.useBonus(me))) {
        r = await counter.reserveExtra(daily);
        if (r.ok) extra = true;
        else await leads.refundBonus(me);
      }
      if (!r.ok) return json({ error: r.reason, message: MESSAGES[r.reason!] }, 429, cors);
      const giveBack = async () => {
        if (extra && me) await Promise.all([counter.refundExtra(), leads.refundBonus(me)]);
        else await counter.refund(visitor);
      };

      const up = await callGemini(env, brief);
      if (!up.ok) {
        ctx.waitUntil(giveBack());
        if (up.kind === "limit") {
          ctx.waitUntil(counter.pause(15 * 60_000));
          return json({ error: "paused", message: MESSAGES.paused }, 429, cors);
        }
        const status = up.kind === "not_configured" ? 503 : 502;
        return json({ error: up.kind, message: MESSAGES[up.kind] }, status, cors);
      }

      const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
      const writer = writable.getWriter();
      const enc = new TextEncoder();
      const write = (event: object) => writer.write(enc.encode(`data: ${JSON.stringify(event)}\n\n`));

      ctx.waitUntil(
        (async () => {
          let sent = 0;
          try {
            await write({ note: `Writing with Google Gemini${extra ? ", using 1 of the extra packs you earned" : ""}.` });
            sent = await relay(up.res, write);
            if (!sent) {
              await giveBack();
              await write({ error: "failed", message: MESSAGES.failed });
            }
            await write({ done: true });
          } catch (err) {
            console.warn("relay stopped", err instanceof Error ? err.message : String(err));
            if (!sent) await giveBack().catch(() => {});
            await write({ error: "failed", message: MESSAGES.failed }).catch(() => {});
          } finally {
            await writer.close().catch(() => {});
          }
        })(),
      );

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
          ...cors,
        },
      });
    }

    if (url.pathname === "/") return new Response("SellReady free relay is running.", { headers: { "Content-Type": "text/plain" } });
    return json({ error: "not_found" }, 404, cors);
  },
} satisfies ExportedHandler<Env>;

// ---------- admin ----------

const ADMIN_MESSAGES = {
  not_set:
    "The relay has no list password yet. In Cloudflare, open sellready-free, then Settings, then Variables and Secrets (not the Build section). Add a Secret named EXPORT_TOKEN, then select Deploy.",
  too_short:
    "The list password saved in Cloudflare is shorter than 16 characters, so this page won't accept it. Replace EXPORT_TOKEN with a longer password, then select Deploy.",
  denied: "That password doesn't match the one saved in Cloudflare. Check for a missing letter, a capital letter or an extra space.",
} as const;

/** Strip spaces and one pair of wrapping quotes, which are easy to paste by mistake. */
function cleanToken(v: string | undefined | null): string {
  const t = (v ?? "").trim();
  return /^(["']).*\1$/.test(t) && t.length >= 2 ? t.slice(1, -1).trim() : t;
}

async function adminAccess(request: Request, env: Env): Promise<"ok" | keyof typeof ADMIN_MESSAGES> {
  const want = cleanToken(env.EXPORT_TOKEN);
  if (!want) return "not_set";
  if (want.length < 16) return "too_short";
  const got = cleanToken((request.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (!got) return "denied";
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(want)), crypto.subtle.digest("SHA-256", enc.encode(got))]);
  return crypto.subtle.timingSafeEqual(a, b) ? "ok" : "denied";
}

/** Spreadsheet-safe cell: quoted, and never read as a formula. */
function cell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return `"${safe.replace(/"/g, '""')}"`;
}

function toCsv(rows: SignupRow[]): string {
  const head = ["WhatsApp number (with country code)", "WhatsApp link", "Name", "Business", "Said yes to offers", "Joined (UTC)", "Last updated (UTC)"];
  const lines = rows.map((r) =>
    [
      cell(r.number.slice(1).replace(/^(\d{3})(\d{3})(\d{3})/, "$1 $2 $3 ")),
      cell(`https://wa.me/${r.number.slice(1)}`),
      cell(r.name),
      cell(r.business),
      cell(r.offers ? "Yes" : "No"),
      cell(r.created.slice(0, 16).replace("T", " ")),
      cell(r.updated.slice(0, 16).replace("T", " ")),
    ].join(","),
  );
  return `\ufeff${[head.map(cell).join(","), ...lines].join("\r\n")}\r\n`;
}
