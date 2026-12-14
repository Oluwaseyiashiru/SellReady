// SellReady free relay.
//
// The website sends a visitor's business details here. This worker builds the
// SellReady prompts itself (from the same skill files as the site), asks
// Google's Gemini with Business Play's free-tier key, and streams the content
// pack back. It only ever writes SellReady content packs: it never forwards a
// prompt that a visitor wrote, so the key can't be used as a general AI.
//
// Routes
//   GET  /status    -> { open, reason?, left }
//   POST /generate  -> text/event-stream of {t} | {note} | {error, message} | {done}

import promptFile from "../../prompts/sellready-prompt.md";
import platforms from "../../references/platforms.md";
import hooks from "../../references/hooks-and-formulas.md";
import truthRules from "../../references/truth-rules.md";
import niches from "../../references/niches.md";
import { apiUserMessage, makeSystemPrompt, type Brief } from "../../site/src/prompt-core";
import type { Refusal, UsageCounter } from "./counter";

export { UsageCounter } from "./counter";

interface Env {
  GEMINI_API_KEY?: string;
  /** Only for local tests against a stand-in server. */
  GEMINI_BASE?: string;
  ALLOWED_ORIGINS: string;
  GEMINI_MODELS: string;
  DAILY_LIMIT: string;
  PER_VISITOR_LIMIT: string;
  COUNTER: DurableObjectNamespace<UsageCounter>;
}

const SYSTEM = makeSystemPrompt({ promptFile, platforms, hooks, truthRules, niches });

// Same values as the checkboxes on the site.
const PLATFORMS = ["WhatsApp status and channel", "Instagram", "Facebook", "TikTok", "LinkedIn", "X (Twitter)"];
const LIMITS = { name: 120, sells: 2000, link: 500, buyers: 600, voice: 300, notes: 1500 };

const MESSAGES: Record<Refusal | "not_configured" | "busy" | "failed", string> = {
  daily_limit: "Today's free packs are used up. Paste the prompt into your own AI app instead: it's free and gives the same pack.",
  visitor_limit: "You've used today's free packs. Paste the prompt into your own AI app instead: it's free and gives the same pack.",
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
  return { name, sells, link, buyers, voice, notes, platforms: plats.slice(0, PLATFORMS.length), days };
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

    if (request.method === "OPTIONS") return new Response(null, { status: allowedOrigin ? 204 : 403, headers: cors });

    if (url.pathname === "/status" && request.method === "GET") {
      if (!env.GEMINI_API_KEY?.trim()) return json({ open: false, reason: "not_configured", left: 0 }, 200, cors);
      const s = await counter.status(daily);
      return json({ open: s.ok, reason: s.reason, left: s.left }, 200, cors);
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
      const r = await counter.reserve(visitor, daily, perVisitor);
      if (!r.ok) return json({ error: r.reason, message: MESSAGES[r.reason!] }, 429, cors);

      const up = await callGemini(env, brief);
      if (!up.ok) {
        ctx.waitUntil(counter.refund(visitor));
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
            await write({ note: `Writing with Google Gemini. ${r.left} free packs left today.` });
            sent = await relay(up.res, write);
            if (!sent) {
              await counter.refund(visitor);
              await write({ error: "failed", message: MESSAGES.failed });
            }
            await write({ done: true });
          } catch (err) {
            console.warn("relay stopped", err instanceof Error ? err.message : String(err));
            if (!sent) await counter.refund(visitor).catch(() => {});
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
