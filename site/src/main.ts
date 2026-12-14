import "@fontsource-variable/archivo/wdth.css";
import "./styles.css";
import { basePrompt, copyPrompt, systemPrompt, apiUserMessage, type Brief } from "./prompt";
import { PROVIDERS, FriendlyError, generate, type ProviderId } from "./providers";
import { FREE_API, FreeClosedError, ShareNeededError, freeStatus, generateFree, type FreeStatus } from "./free";
import { JOINED_STORE, countIncomingVisit, joinList, myCode, shareMessage, shareUrl } from "./share";

const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T;
const $$ = <T extends HTMLElement = HTMLElement>(sel: string) => Array.from(document.querySelectorAll(sel)) as T[];

const KEY_STORE = "sellready:key:";
const BRIEF_STORE = "sellready:brief";

// ---------- toast + clipboard ----------
let toastTimer = 0;
function toast(msg: string): void {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove("show"), 3500);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers: fall back to a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

// ---------- the brief ----------
const form = $<HTMLFormElement>("#brief-form");

function readBrief(): Brief {
  const fd = new FormData(form);
  return {
    name: String(fd.get("name") ?? ""),
    sells: String(fd.get("sells") ?? ""),
    link: String(fd.get("link") ?? "").trim(),
    buyers: String(fd.get("buyers") ?? ""),
    platforms: fd.getAll("platforms").map(String),
    voice: String(fd.get("voice") ?? ""),
    days: fd.get("days") === "14" ? 14 : 7,
    notes: String(fd.get("notes") ?? ""),
    credit: fd.get("credit") === "on",
    ref: myCode(),
  };
}

function setFieldError(id: string, msg: string): void {
  const input = $<HTMLInputElement>(`#${id}`);
  const err = $(`#${id}-err`);
  if (msg) {
    err.textContent = msg;
    err.hidden = false;
    input.setAttribute("aria-invalid", "true");
  } else {
    err.textContent = "";
    err.hidden = true;
    input.removeAttribute("aria-invalid");
  }
}

function validateField(id: string): boolean {
  const el = $<HTMLInputElement>(`#${id}`);
  const v = el.value.trim();
  let msg = "";
  if (id === "f-name" && !v) msg = "Add your business name.";
  if (id === "f-sells" && v.length < 8) msg = "Tell us what you sell, in a few words. Prices help a lot.";
  if (id === "f-link" && v && !/^https?:\/\/\S+\.\S+/i.test(v)) msg = "Start the link with https:// (or leave it empty).";
  if (id === "f-key" && !v) msg = "Paste your API key, or switch to Paste into my AI app.";
  setFieldError(id, msg);
  return !msg;
}

/** Validates the fields this action needs; focuses the first problem. */
function validate(ids: string[]): boolean {
  let first: HTMLElement | null = null;
  for (const id of ids) {
    if (!validateField(id) && !first) first = $(`#${id}`);
  }
  if (first) {
    first.focus();
    return false;
  }
  return true;
}

for (const id of ["f-name", "f-sells", "f-link"]) {
  const el = $(`#${id}`);
  el.addEventListener("blur", () => {
    if ((el as HTMLInputElement).value.trim()) validateField(id);
  });
  el.addEventListener("input", () => {
    if (el.getAttribute("aria-invalid")) validateField(id);
  });
}

// Keep the brief between visits (nothing secret in it) and the preview fresh.
function saveBrief(): void {
  const b = readBrief();
  try {
    localStorage.setItem(BRIEF_STORE, JSON.stringify(b));
  } catch {
    /* private mode */
  }
  $<HTMLTextAreaElement>("#prompt-preview").value = copyPrompt(b);
  updateLinkNote();
}

function restoreBrief(): void {
  let b: Partial<Brief> | null = null;
  try {
    b = JSON.parse(localStorage.getItem(BRIEF_STORE) ?? "null");
  } catch {
    b = null;
  }
  if (!b) return;
  const set = (name: string, v: unknown) => {
    const el = form.elements.namedItem(name) as HTMLInputElement | null;
    if (el && typeof v === "string") el.value = v;
  };
  set("name", b.name);
  set("sells", b.sells);
  set("link", b.link);
  set("buyers", b.buyers);
  set("voice", b.voice);
  set("notes", b.notes);
  if (b.days) set("days", String(b.days));
  $<HTMLInputElement>("#f-credit").checked = b.credit !== false;
  if (Array.isArray(b.platforms)) {
    for (const box of $$<HTMLInputElement>('input[name="platforms"]')) box.checked = b.platforms.includes(box.value);
  }
}

form.addEventListener("input", saveBrief);
form.addEventListener("change", saveBrief);

// ---------- mode switch ----------
type Mode = "free" | "copy" | "key";
function currentMode(): Mode {
  return ($<HTMLInputElement>('input[name="mode"]:checked')?.value as Mode) ?? "copy";
}
function setMode(mode: Mode): void {
  const r = $<HTMLInputElement>(`input[name="mode"][value="${mode}"]`);
  if (r) r.checked = true;
  applyMode();
}
function applyMode(): void {
  const mode = currentMode();
  $("#panel-free").hidden = mode !== "free";
  $("#panel-copy").hidden = mode !== "copy";
  $("#panel-key").hidden = mode !== "key";
}
for (const r of $$<HTMLInputElement>('input[name="mode"]')) r.addEventListener("change", applyMode);

// The API key route is for people who already have a key, so it stays tucked away until asked for.
const keyToggle = $<HTMLButtonElement>("#show-key");
function revealKeyMode(select: boolean): void {
  $("#mode-key").hidden = false;
  keyToggle.hidden = true;
  keyToggle.setAttribute("aria-expanded", "true");
  if (select) {
    setMode("key");
    $<HTMLInputElement>('input[name="mode"][value="key"]').focus();
  }
}
keyToggle.addEventListener("click", () => revealKeyMode(true));

// ---------- copy path ----------
for (const btn of $$<HTMLButtonElement>("[data-open]")) {
  btn.addEventListener("click", async () => {
    if (!validate(["f-name", "f-sells", "f-link"])) return;
    // Open the tab first, in the same tap, so phone browsers don't block it.
    const win = window.open(btn.dataset.open, "_blank", "noopener");
    const ok = await copyText(copyPrompt(readBrief()));
    toast(ok ? "Prompt copied. Paste it into the chat and send." : "Couldn't copy. Open 'See the prompt we copy' and copy it by hand.");
    if (!win && ok) toast("Prompt copied. Your browser blocked the new tab, so open the app yourself and paste.");
  });
}

$("#copy-prompt").addEventListener("click", async () => {
  if (!validate(["f-name", "f-sells", "f-link"])) return;
  toast((await copyText(copyPrompt(readBrief()))) ? "Prompt copied." : "Couldn't copy. Select the text and copy it.");
});

for (const btn of $$("[data-copy-base]")) {
  btn.addEventListener("click", async () => {
    toast((await copyText(basePrompt)) ? "SellReady prompt copied." : "Couldn't copy. Try again.");
  });
}

for (const btn of $$<HTMLButtonElement>("[data-copy]")) {
  btn.addEventListener("click", async () => {
    const text = $(`#${btn.dataset.copy}`).textContent ?? "";
    toast((await copyText(text)) ? "Command copied." : "Couldn't copy. Select it and copy.");
  });
}

for (const li of $$("#prompt-list li")) {
  const text = li.textContent?.trim() ?? "";
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-ghost btn-sm";
  b.setAttribute("aria-label", `Copy: ${text}`);
  b.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-copy" /></svg>';
  b.append("Copy");
  b.addEventListener("click", async () => toast((await copyText(text)) ? "Copied." : "Couldn't copy."));
  li.append(b);
}

// ---------- API key path ----------
const providerSel = $<HTMLSelectElement>("#f-provider");
const keyInput = $<HTMLInputElement>("#f-key");
const modelInput = $<HTMLInputElement>("#f-model");
const remember = $<HTMLInputElement>("#f-remember");

function provider(): ProviderId {
  return providerSel.value as ProviderId;
}

function loadKey(): void {
  const p = provider();
  const saved = localStorage.getItem(KEY_STORE + p);
  const session = sessionStorage.getItem(KEY_STORE + p);
  keyInput.value = saved ?? session ?? "";
  remember.checked = saved !== null;
  $("#forget-key").hidden = saved === null;
}

function storeKey(): void {
  const p = provider();
  const v = keyInput.value.trim();
  try {
    if (remember.checked && v) {
      localStorage.setItem(KEY_STORE + p, v);
      sessionStorage.removeItem(KEY_STORE + p);
    } else {
      localStorage.removeItem(KEY_STORE + p);
      if (v) sessionStorage.setItem(KEY_STORE + p, v);
      else sessionStorage.removeItem(KEY_STORE + p);
    }
  } catch {
    /* storage off */
  }
  $("#forget-key").hidden = !(remember.checked && v);
}

function applyProvider(): void {
  const info = PROVIDERS[provider()];
  const help = $("#f-key-help");
  help.textContent = `${info.keyHint} `;
  const a = document.createElement("a");
  a.href = info.keyUrl;
  a.target = "_blank";
  a.rel = "noopener";
  a.textContent = "Get a key";
  help.append(a);
  modelInput.value = localStorage.getItem(`sellready:model:${provider()}`) ?? info.defaultModel;
  loadKey();
  updateLinkNote();
  setFieldError("f-key", "");
}

function updateLinkNote(): void {
  const note = $("#link-note");
  const hasLink = $<HTMLInputElement>("#f-link").value.trim() !== "";
  const info = PROVIDERS[provider()];
  note.hidden = !hasLink;
  note.textContent = info.canOpenLinks
    ? "Claude will read your website link before writing."
    : `${info.label} can't open your link from here. For better posts, paste your main page text into "What you sell".`;
}

providerSel.addEventListener("change", applyProvider);
keyInput.addEventListener("change", storeKey);
remember.addEventListener("change", storeKey);
modelInput.addEventListener("change", () => {
  const v = modelInput.value.trim();
  if (v && v !== PROVIDERS[provider()].defaultModel) localStorage.setItem(`sellready:model:${provider()}`, v);
  else localStorage.removeItem(`sellready:model:${provider()}`);
});
$("#forget-key").addEventListener("click", () => {
  localStorage.removeItem(KEY_STORE + provider());
  sessionStorage.removeItem(KEY_STORE + provider());
  keyInput.value = "";
  remember.checked = false;
  $("#forget-key").hidden = true;
  toast("Key removed from this device.");
});
$("#toggle-key").addEventListener("click", (e) => {
  const btn = e.currentTarget as HTMLButtonElement;
  const show = keyInput.type === "password";
  keyInput.type = show ? "text" : "password";
  btn.setAttribute("aria-pressed", String(show));
  btn.setAttribute("aria-label", show ? "Hide key" : "Show key");
});

// ---------- generation ----------
let controller: AbortController | null = null;
let outputText = "";

async function renderMarkdown(md: string): Promise<string> {
  const [{ marked }, { default: DOMPurify }] = await Promise.all([import("marked"), import("dompurify")]);
  return DOMPurify.sanitize(await marked.parse(md, { gfm: true, breaks: false }));
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const mode = currentMode();
  if (mode === "copy") return;
  if (!validate(mode === "key" ? ["f-name", "f-sells", "f-link", "f-key"] : ["f-name", "f-sells", "f-link"])) return;
  if (mode === "key") storeKey();

  const brief = readBrief();
  const p = provider();
  const who = mode === "free" ? "Google Gemini" : PROVIDERS[p].label;
  const out = $("#output");
  const body = $("#output-body");
  const status = $("#output-status");
  const genBtn = $<HTMLButtonElement>(mode === "free" ? "#generate-free" : "#generate");
  const stopBtn = $<HTMLButtonElement>("#stop");
  const copyBtn = $<HTMLButtonElement>("#copy-output");
  const dlBtn = $<HTMLButtonElement>("#download-output");
  const formErr = $("#form-error");

  formErr.hidden = true;
  outputText = "";
  body.innerHTML = "";
  out.hidden = false;
  copyBtn.disabled = true;
  dlBtn.disabled = true;
  stopBtn.hidden = false;
  genBtn.disabled = true;
  genBtn.querySelector("span")!.textContent = "Writing…";
  status.textContent = `${who} is writing your pack. This usually takes one to three minutes.`;
  status.classList.remove("is-error");
  out.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });

  controller = new AbortController();
  let pending = false;
  const paint = () => {
    if (pending) return;
    pending = true;
    window.setTimeout(async () => {
      pending = false;
      body.innerHTML = await renderMarkdown(outputText);
    }, 200);
  };
  const notes: string[] = [];

  try {
    const onText = (t: string) => {
      outputText += t;
      paint();
    };
    const onNote = (n: string) => {
      notes.push(n);
      status.textContent = n;
    };
    if (mode === "free") await generateFree(brief, controller.signal, onText, onNote);
    else await generate({
      provider: p,
      apiKey: keyInput.value.trim(),
      model: modelInput.value.trim() || PROVIDERS[p].defaultModel,
      system: systemPrompt,
      user: apiUserMessage(brief),
      hasLink: brief.link !== "",
      signal: controller.signal,
      onText,
      onNote,
    });
    body.innerHTML = await renderMarkdown(outputText);
    status.textContent = outputText.trim()
      ? `Done. Fill every [PLACEHOLDER] before you post.${notes.length ? ` ${notes.join(" ")}` : ""}`
      : "The AI sent back an empty reply. Try again.";
  } catch (err) {
    const msg = err instanceof FriendlyError ? err.message : `Something went wrong: ${err instanceof Error ? err.message : String(err)}`;
    status.textContent = msg;
    status.classList.add("is-error");
    if (err instanceof ShareNeededError && !outputText) {
      // Today's free pack is used: point to sharing, and keep the free route open for when friends come.
      out.hidden = true;
      formErr.textContent = msg;
      formErr.hidden = false;
      showShareBox(true);
    } else if (err instanceof FreeClosedError && !outputText) {
      // The free route can't take it now: hand over to the copy route, which is free too.
      out.hidden = true;
      closeFree(msg);
      setMode("copy");
      formErr.textContent = msg;
      formErr.hidden = false;
      formErr.focus();
    } else if (!outputText) {
      out.hidden = true;
      formErr.textContent = msg;
      formErr.hidden = false;
      formErr.focus();
    } else {
      body.innerHTML = await renderMarkdown(outputText);
    }
  } finally {
    controller = null;
    stopBtn.hidden = true;
    genBtn.disabled = mode === "free" && freeClosed;
    genBtn.querySelector("span")!.textContent = "Write my content pack";
    copyBtn.disabled = !outputText;
    dlBtn.disabled = !outputText;
    if (mode === "free") void refreshFree();
  }
});

$("#stop").addEventListener("click", () => controller?.abort());

$("#copy-output").addEventListener("click", async () => {
  toast((await copyText(outputText)) ? "Pack copied." : "Couldn't copy. Select the text and copy it.");
});

$("#download-output").addEventListener("click", () => {
  const name = (readBrief().name.trim() || "sellready").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const blob = new Blob([outputText], { type: "text/markdown;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${name || "sellready"}-content-pack.md`;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ---------- tabs (WAI-ARIA tabs pattern) ----------
for (const tabs of $$("[data-tabs]")) {
  const list = Array.from(tabs.querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const select = (tab: HTMLButtonElement, focus = true) => {
    for (const t of list) {
      const on = t === tab;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute("aria-controls")!);
      if (panel) panel.hidden = !on;
    }
    if (focus) tab.focus();
  };
  list.forEach((tab, i) => {
    tab.addEventListener("click", () => select(tab, false));
    tab.addEventListener("keydown", (e) => {
      let next = -1;
      if (e.key === "ArrowRight") next = (i + 1) % list.length;
      if (e.key === "ArrowLeft") next = (i - 1 + list.length) % list.length;
      if (e.key === "Home") next = 0;
      if (e.key === "End") next = list.length - 1;
      if (next >= 0) {
        e.preventDefault();
        select(list[next]);
      }
    });
  });
}

// ---------- WhatsApp help link with a starter message ----------
for (const wa of $$<HTMLAnchorElement>("[data-wa]")) {
  wa.href = `https://wa.me/2348032925957?text=${encodeURIComponent("Hello Business Play, I'd like help setting up SellReady for my business.")}`;
}

// ---------- GitHub star count (optional, fails quietly) ----------
async function loadStars(): Promise<void> {
  try {
    const res = await fetch("https://api.github.com/repos/Oluwaseyiashiru/SellReady", { headers: { Accept: "application/vnd.github+json" } });
    if (!res.ok) return;
    const data = (await res.json()) as { stargazers_count?: number };
    if (typeof data.stargazers_count !== "number") return;
    const el = $("[data-star-count]");
    el.textContent = new Intl.NumberFormat("en", { notation: "compact" }).format(data.stargazers_count);
    el.hidden = false;
    el.setAttribute("aria-label", `${data.stargazers_count} stars`);
  } catch {
    /* offline or rate-limited: the button still works */
  }
}

// ---------- free route ----------
let freeClosed = false;
function closeFree(message: string): void {
  freeClosed = true;
  $("#free-status").textContent = message;
  $<HTMLButtonElement>("#generate-free").disabled = true;
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function showFreeStatus(s: FreeStatus): void {
  $("#free-per-day").textContent = plural(s.perVisitor, "free pack", "free packs");
  const m = s.mine;
  if (!m) return;
  const parts = [
    m.freeLeft > 0 ? `Free packs left today: ${m.freeLeft}.` : "You've used today's free packs.",
    `Extra packs ready: ${m.bonus}.`,
    `Friends who opened your link: ${m.friends}.`,
  ];
  $("#share-count").textContent = parts.join(" ");
  if (m.joined) markJoined("You're on the SellReady WhatsApp list.");
}

async function refreshFree(): Promise<FreeStatus> {
  const s = await freeStatus(myCode());
  showFreeStatus(s);
  return s;
}

function setupFree(): void {
  if (!FREE_API) return;
  $("#mode-free").hidden = false;
  setMode("free");
  void countIncomingVisit()
    .then(() => refreshFree())
    .then((s) => {
      if (s.open) return;
      closeFree(s.message ?? "The free route is closed for now. Paste the prompt into your own AI app instead.");
      if (currentMode() === "free") setMode("copy");
    });
}

// ---------- share to unlock ----------
function setupShare(): void {
  const wa = $<HTMLAnchorElement>("#share-wa");
  wa.href = `https://wa.me/?text=${encodeURIComponent(shareMessage())}`;
  $("#share-link").textContent = `Your link: ${shareUrl()}`;
  $("#share-copy").addEventListener("click", async () => {
    toast((await copyText(shareUrl())) ? "Your link is copied. Paste it in a chat, status or group." : "Couldn't copy. Copy the link shown under the buttons.");
  });
}

function showShareBox(focus: boolean): void {
  if (currentMode() !== "free") setMode("free");
  const box = $("#share-box");
  box.classList.remove("is-pulse");
  void box.offsetWidth;
  box.classList.add("is-pulse");
  if (focus) {
    box.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    box.focus({ preventScroll: true });
  }
}

// ---------- WhatsApp list ----------
function markJoined(message: string): void {
  $("#join-form").hidden = true;
  const done = $("#join-done");
  done.textContent = message;
  done.hidden = false;
  try {
    localStorage.setItem(JOINED_STORE, "1");
  } catch {
    /* storage off */
  }
}

function setupJoin(): void {
  if (!FREE_API) return;
  $("#join").hidden = false;
  const joined = (() => {
    try {
      return localStorage.getItem(JOINED_STORE) === "1";
    } catch {
      return false;
    }
  })();
  if (joined) {
    markJoined("You're on the SellReady WhatsApp list.");
    return;
  }
  const business = $<HTMLInputElement>("#j-business");
  const syncBusiness = () => {
    if (!business.dataset.touched) business.value = $<HTMLInputElement>("#f-name").value.trim();
  };
  business.addEventListener("input", () => (business.dataset.touched = "1"));
  $("#f-name").addEventListener("input", syncBusiness);
  syncBusiness();

  const numberInput = $<HTMLInputElement>("#j-number");
  const numberOk = (v: string) => {
    const n = v.replace(/[\s().-]/g, "");
    return /^(\+|00)?[1-9]\d{7,14}$/.test(n) || /^0\d{10}$/.test(n);
  };
  numberInput.addEventListener("input", () => {
    if (numberInput.getAttribute("aria-invalid")) setFieldError("j-number", numberOk(numberInput.value) ? "" : $("#j-number-err").textContent ?? "");
  });

  $<HTMLFormElement>("#join-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const err = $("#join-error");
    err.hidden = true;
    if (!numberOk(numberInput.value)) {
      setFieldError("j-number", "Type your WhatsApp number with the country code, like +234 803 123 4567, or as 0803 123 4567.");
      numberInput.focus();
      return;
    }
    setFieldError("j-number", "");
    const btn = $<HTMLButtonElement>("#join-btn");
    btn.disabled = true;
    btn.querySelector("span")!.textContent = "Joining…";
    const r = await joinList({
      number: numberInput.value,
      name: $<HTMLInputElement>("#j-name").value.trim(),
      business: business.value.trim(),
      offers: $<HTMLInputElement>("#j-offers").checked,
    });
    btn.disabled = false;
    btn.querySelector("span")!.textContent = "Join the list";
    if (!r.ok) {
      err.textContent = r.message ?? "We couldn't add you just now. Try again in a minute.";
      err.hidden = false;
      err.focus();
      return;
    }
    markJoined(r.already ? "You're on the SellReady WhatsApp list. Your details are updated." : "You're on the SellReady WhatsApp list. 1 extra free pack is added for you on this page.");
    void refreshFree();
  });
}

// ---------- start ----------
restoreBrief();
try {
  if (Object.keys(PROVIDERS).some((p) => localStorage.getItem(KEY_STORE + p) !== null)) revealKeyMode(false);
} catch {
  /* storage off */
}
setupShare();
setupJoin();
setupFree();
applyMode();
applyProvider();
saveBrief();
window.setTimeout(() => void loadStars(), 1200);
