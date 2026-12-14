// Business Play's private page for the WhatsApp sign-up list. It holds no data
// itself: it asks for the EXPORT_TOKEN password and then fetches the list.
export const ADMIN_PAGE = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>SellReady sign-up list</title>
<style>
  :root { color-scheme: light dark; --red: #e40404; }
  body { font: 16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 24px 16px; max-width: 560px; margin-inline: auto; }
  h1 { font-size: 1.4rem; margin: 0 0 4px; }
  p { margin: 0 0 12px; }
  .muted { opacity: .75; font-size: .9rem; }
  label { display: block; font-weight: 600; margin: 16px 0 6px; }
  input { width: 100%; box-sizing: border-box; font: inherit; padding: 12px; border: 1px solid #999; border-radius: 8px; }
  button { font: 600 1rem/1.2 inherit; padding: 12px 18px; border-radius: 8px; border: 0; background: var(--red); color: #fff; cursor: pointer; margin-top: 12px; }
  button.secondary { background: transparent; color: inherit; border: 1px solid #999; }
  .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 16px 0; }
  .stat { border: 1px solid #9996; border-radius: 8px; padding: 12px; }
  .stat b { display: block; font-size: 1.6rem; }
  .err { color: #c40303; font-weight: 600; }
  @media (prefers-color-scheme: dark) { .err { color: #ff8a80; } }
  [hidden] { display: none !important; }
</style>
</head>
<body>
<h1>SellReady WhatsApp list</h1>
<p class="muted">Business Play only. Type the password you saved as EXPORT_TOKEN in Cloudflare.</p>

<form id="login">
  <label for="token">Password</label>
  <input id="token" type="password" autocomplete="current-password" required>
  <button type="submit">Open the list</button>
  <p class="err" id="login-err" role="alert" hidden></p>
</form>

<section id="panel" hidden>
  <div class="stats">
    <div class="stat"><b id="s-signups">0</b>people on the list</div>
    <div class="stat"><b id="s-offers">0</b>said yes to offers</div>
    <div class="stat"><b id="s-links">0</b>share links opened</div>
    <div class="stat"><b id="s-friends">0</b>friends who came by a link</div>
  </div>
  <button type="button" id="download">Download the list (CSV)</button>
  <p class="muted">Opens in Excel or Google Sheets. Only message people with "Yes" in "Said yes to offers" about BusinessSense offers.</p>

  <form id="remove">
    <label for="number">Someone asked to leave? Remove their number</label>
    <input id="number" type="tel" placeholder="+234 803 123 4567">
    <button type="submit" class="secondary">Remove this number</button>
    <p id="remove-msg" role="status"></p>
  </form>
</section>

<script>
  let token = "";
  const $ = (id) => document.getElementById(id);
  const call = (path, opts = {}) =>
    fetch(path, { ...opts, headers: { ...(opts.headers || {}), Authorization: "Bearer " + token } });

  async function load() {
    let res;
    try {
      res = await call("/admin/summary");
    } catch {
      throw new Error("Couldn't reach the relay. Check your internet connection and try again.");
    }
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || "Couldn't open the list.");
    const s = await res.json();
    $("s-signups").textContent = s.signups;
    $("s-offers").textContent = s.offers;
    $("s-links").textContent = s.links;
    $("s-friends").textContent = s.friends;
  }

  $("login").addEventListener("submit", async (e) => {
    e.preventDefault();
    token = $("token").value.trim();
    $("login-err").hidden = true;
    try {
      await load();
      $("login").hidden = true;
      $("panel").hidden = false;
    } catch (err) {
      $("login-err").textContent = err.message;
      $("login-err").hidden = false;
    }
  });

  $("download").addEventListener("click", async () => {
    const res = await call("/admin/signups.csv");
    if (!res.ok) return alert("Couldn't download the list. Open this page again and retype the password.");
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "sellready-whatsapp-list-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $("remove").addEventListener("submit", async (e) => {
    e.preventDefault();
    const res = await call("/admin/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number: $("number").value }),
    });
    const j = await res.json().catch(() => ({}));
    $("remove-msg").textContent = !res.ok ? (j.message || "Couldn't remove it.") : j.removed ? "Removed " + j.number + "." : j.number + " wasn't on the list.";
    if (res.ok) { $("number").value = ""; load().catch(() => {}); }
  });
</script>
</body>
</html>`;
