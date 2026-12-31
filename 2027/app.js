"use strict";
(() => {
const $ = id => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const show = id => { document.querySelectorAll(".screen").forEach(s => s.hidden = s.id !== id); };

/* ---------- embers and petals (30 fps, few particles) ---------- */
const dust = (() => {
  const c = $("dust"), g = c.getContext("2d");
  let W, H, parts = [], sparks = [], last = 0, quiet = false;
  const make = y => ({ x: Math.random() * W, y: y ?? -10, r: 1 + Math.random() * 2.6, v: 9 + Math.random() * 18,
    p: Math.random() * 7, petal: Math.random() < .3, a: .2 + Math.random() * .5 });
  function size() {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    parts = Array.from({ length: Math.min(46, W / 9 | 0) }, () => make(Math.random() * H));
  }
  function draw(o, a) {
    g.globalAlpha = a; g.fillStyle = o.petal ? "#e9a78f" : "#efca7d";
    g.beginPath(); g.ellipse(o.x, o.y, o.r * (o.petal ? 2 : 1), o.r, o.petal ? o.p : 0, 0, 6.3); g.fill();
  }
  function tick(t) {
    requestAnimationFrame(tick);
    if (t - last < 32) return;
    const dt = Math.min(.06, (t - last) / 1000); last = t;
    g.clearRect(0, 0, W, H);
    if (!quiet) parts.forEach((o, i) => {
      o.y += o.v * dt; o.p += dt; o.x += Math.sin(o.p) * 8 * dt;
      if (o.y > H + 10) parts[i] = make();
      draw(o, o.a);
    });
    sparks = sparks.filter(s => (s.life -= dt) > 0);
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 40 * dt; draw(s, Math.min(1, s.life)); }
  }
  size(); addEventListener("resize", size);
  if (!calm) requestAnimationFrame(tick);
  return {
    burst(rect) {
      if (calm) return;
      for (let i = 0; i < 26; i++) sparks.push({ x: rect.left + Math.random() * rect.width, y: rect.top + Math.random() * rect.height,
        r: .8 + Math.random() * 2, vx: (Math.random() - .5) * 90, vy: (Math.random() - .7) * 90, p: 0, life: .7 + Math.random() * .9 });
    },
    hide(v) { quiet = v; }
  };
})();

/* ---------- data ---------- */
const hex = s => Uint8Array.from(s.match(/../g), h => parseInt(h, 16));
const enc = s => new TextEncoder().encode(s);
let manifest, key;

async function get(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error("HTTP " + r.status);
  return r;
}
async function retry(fn, tries = 5) {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) { if (i >= tries) throw e; await sleep(600 * 2 ** (i - 1)); }
  }
}
const open = (part, buf, aad) => crypto.subtle.decrypt({ name: "AES-GCM", iv: hex(part.n), additionalData: enc(aad) }, key, buf);
const fetchPart = part => retry(async () => {
  const b = await (await get("data/" + part.f)).arrayBuffer();
  if (b.byteLength !== part.s) throw new Error("short read");
  return b;
});

async function unlock(code) {
  manifest ||= await retry(async () => (await get("data/manifest.json", { cache: "no-store" })).json(), 3);
  const link = manifest.link ? new URLSearchParams(location.hash.slice(1)).get("k") || "" : "";
  const base = await crypto.subtle.importKey("raw", enc(code + (link ? "\n" + link : "") + (gateKey ? "\n" + gateKey : "")), "PBKDF2", false, ["deriveKey"]);
  const headBuf = fetchPart(manifest.head);
  headBuf.catch(() => {});
  key = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: hex(manifest.salt), iterations: manifest.iter },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
  const raw = await headBuf;
  let plain;
  try { plain = await open(manifest.head, raw, "head"); } catch { return null; }
  const n = new DataView(plain).getUint32(0);
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(plain, 4, n)));
  const urls = {};
  let at = 4 + n;
  for (const f of index.files) {
    urls[f.name] = URL.createObjectURL(new Blob([new Uint8Array(plain, at, f.size)], { type: f.type }));
    at += f.size;
  }
  return { config: index.config, urls };
}

/* ---------- film: background download, keeps finished parts across retries ---------- */
const parts = [];
let filmReady = false, filmBusy = false;
async function loadFilm() {
  if (filmBusy || filmReady) return;
  filmBusy = true;
  $("retry").hidden = true; $("loadText").textContent = "Phim đang tải, em đợi một chút nhé.";
  const total = manifest.film.length;
  try {
    for (let i = parts.length; i < total; i++) {
      $("loading").style.setProperty("--p", Math.max(6, i / total * 100));
      const buf = await fetchPart(manifest.film[i]);
      parts.push(new Blob([await open(manifest.film[i], buf, `film:${i}/${total}`)]));
    }
    film.src = URL.createObjectURL(new Blob(parts, { type: "video/mp4" }));
    filmReady = true;
    $("loading").hidden = true; $("play").hidden = false;
  } catch {
    $("loadText").textContent = "Mạng hơi yếu, phim chưa tải xong.";
    $("retry").hidden = false;
  }
  filmBusy = false;
}

/* ---------- vox: lá thư dạng video, tải trước phim ---------- */
const vox = $("voxv"), vparts = [];
let voxReady = false, voxBusy = false, voxWant = false, voxDone = false;
async function loadVox() {
  if (!manifest.vox) return loadFilm();
  if (voxBusy || voxReady) return;
  voxBusy = true; $("voxRetry").hidden = true; $("voxText").textContent = "Lá thư đang tới, em đợi một chút nhé.";
  const total = manifest.vox.length;
  try {
    for (let i = vparts.length; i < total; i++) vparts.push(new Blob([await open(manifest.vox[i], await fetchPart(manifest.vox[i]), `vox:${i}/${total}`)]));
    vox.src = URL.createObjectURL(new Blob(vparts, { type: "video/mp4" }));
    voxReady = true; $("voxLoad").hidden = true;
    if (voxWant) playVox();
    loadFilm();
  } catch {
    $("voxText").textContent = "Mạng hơi yếu, chưa tải xong."; $("voxRetry").hidden = false;
  }
  voxBusy = false;
}
function playVox() { vox.muted = false; vox.play().then(() => { $("voxTap").hidden = true; }, () => { $("voxTap").hidden = false; }); }
for (const e of ["pointerup", "touchend", "click"]) addEventListener(e, () => {   /* mở khoá tiếng bằng lần chạm sớm nhất */
  if (!voxReady || voxWant || vox.dataset.ok) return;
  vox.dataset.ok = 1; vox.muted = true;
  vox.play().then(() => { if (!voxWant) { vox.pause(); vox.currentTime = 0; } vox.muted = false; }).catch(() => { delete vox.dataset.ok; });
}, { passive: true });
function startVox(data) {
  const im = data.urls[data.config.frames.at(-1).image]; if (im) $("posterImg").src = im;
  voxWant = true; show("voxScreen"); dust.hide(true);
  if (voxReady) { vox.currentTime = 0; playVox(); }
}
function endVox() {
  if (voxDone) return;
  voxDone = true; vox.pause(); show("player");
  setTimeout(() => { URL.revokeObjectURL(vox.src); vox.removeAttribute("src"); vox.load(); vparts.length = 0; }, 1200);
}
vox.onended = endVox;
vox.ontimeupdate = () => { if (vox.duration) $("voxBar").style.transform = `scaleX(${vox.currentTime / vox.duration})`; };
vox.onclick = () => { if (!voxReady) return; if (vox.paused) playVox(); else { vox.pause(); $("voxTap").hidden = false; } };
$("voxTap").onclick = playVox;
$("voxRetry").onclick = loadVox;

/* ---------- lock ---------- */
const input = $("code"), cells = [...document.querySelectorAll(".cell")];
let busy = false, gift;
var gateKey = "";
function paint() {
  const v = input.value;
  cells.forEach((c, i) => { c.textContent = v[i] || ""; c.classList.toggle("cur", i === Math.min(v.length, 5)); });
}
input.addEventListener("input", async () => {
  if (busy) return;
  input.value = input.value.replace(/\D/g, "").slice(0, 6);
  paint();
  if (input.value.length < 6) { if (input.value) $("msg").textContent = ""; return; }
  busy = true; input.readOnly = true; $("work").hidden = false; $("msg").textContent = "";
  let data, failed = false;
  try {
    if (!window.crypto?.subtle) throw new Error("insecure");
    data = await unlock(input.value);
  } catch { failed = true; }
  $("work").hidden = true;
  if (data) {
    input.blur();
    dust.burst($("cells").getBoundingClientRect());
    $("cells").classList.add("gone");
    loadVox();
    await sleep(calm ? 100 : 1100);
    startCard(data);
    return;
  }
  $("msg").textContent = failed ? "Chưa tải được, em kiểm tra mạng rồi thử lại nhé." : "Chưa đúng rồi, em thử lại nhé.";
  const box = $("cells");
  box.classList.remove("shake"); void box.offsetWidth; box.classList.add("shake");
  input.value = ""; input.readOnly = false; busy = false; paint(); input.focus();
});
paint();
(async () => {
  const k = new URLSearchParams(location.hash.slice(1)).get("k");
  try { manifest ||= await retry(async () => (await get("data/manifest.json", { cache: "no-store" })).json(), 3); } catch { input.focus(); return; }
  if (manifest.link && !k) { $("lock").innerHTML = '<p id="empty">Trang này không có gì ở đây.</p>'; return; }
  if (!manifest.game || !window.crypto?.subtle) { input.focus(); return; }
  /* trò chơi: mở bằng mã trong link, thắng thì có mật khẩu để giải mã phần quà */
  try {
    let gk;
    const setKey = async x => { const b = await crypto.subtle.importKey("raw", enc("game\n" + k + (x ? "\n" + x : "")), "PBKDF2", false, ["deriveKey"]);
    gk = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: hex(manifest.salt), iterations: 20000 }, b, { name: "AES-GCM", length: 256 }, false, ["decrypt"]); };
    const pack = async (i, name) => {
      const q = manifest.game[i], buf = i === 0 && head ? head[1] : await fetchPart(q), p = await crypto.subtle.decrypt({ name: "AES-GCM", iv: hex(q.n), additionalData: enc("game:" + name) }, gk, buf);
      const n = new DataView(p).getUint32(0), idx = JSON.parse(new TextDecoder().decode(new Uint8Array(p, 4, n))), urls = {}, raw = {};
      let at = 4 + n;
      for (const f of idx.files) { const u = new Uint8Array(p, at, f.size); if (f.name === "music.m4a") raw.music = u.slice().buffer; else urls[f.name.replace(/\.\w+$/, "")] = URL.createObjectURL(new Blob([u], { type: f.type })); at += f.size; }
      return { game: idx.game, urls, raw };
    };
    show("game"); $("glass").style.visibility = "hidden"; dust.hide(true);
    let head;
    if (manifest.gate) {
      const part = async () => { const q = manifest.game[0]; return head ||= [q, await fetchPart(q)]; }; part().catch(() => {});
      const test = async x => { await setKey(x); const [q, buf] = await part(); try { await crypto.subtle.decrypt({ name: "AES-GCM", iv: hex(q.n), additionalData: enc("game:a") }, gk, buf); return true; } catch { return false; } };
      let x = ""; try { x = sessionStorage.getItem("g27k") || ""; } catch {}
      if (!x || !(await test(x))) x = await chot.ask($("game"), test);
      gateKey = x; try { sessionStorage.setItem("g27k", x); } catch {}
    } else await setKey("");
    await window.startGame({
      first: () => pack(0, "a"), second: () => pack(1, "b"),
      async tryCode(code) { const d = await unlock(code); if (d) { gift = d; loadVox(); } return !!d; },
      done() { $("glass").style.visibility = ""; dust.hide(false); startCard(gift); }
    });
  } catch (e) { console.warn(e); $("glass").style.visibility = ""; dust.hide(false); show("lock"); input.focus(); }
})();

/* ---------- card: tấm kính lỏng ---------- */
const SF = '-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text",Inter,system-ui,sans-serif';
function startCard(data) {
  const card = $("card"), t = data.config.card || {};
  let p = 0, axis = "x", drag = null, anim = 0, idle = 0, done = false, left = false;
  const photo = new Image();
  const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d")]; };
  const fitText = (g, s, wt, size, max) => { do { g.font = `${wt} ${size}px ${SF}`; size -= 2; } while (g.measureText(s).width > max && size > 12); };

  function paint() {
    const w = Math.min(innerWidth * .84, (innerHeight - 200) * .68, 430), h = w / .68, y = (innerHeight - 96) / 2;
    card.style.width = w + "px"; card.style.height = h + "px"; card.style.top = y - h / 2 + "px";
    glass.card = { x: innerWidth / 2, y, w, h };
    const pw = 176, ph = 54, py = Math.min(innerHeight - 58, y + h / 2 + 62);
    glass.pill = { x: innerWidth / 2, y: py, w: pw, h: ph };
    $("onward").style.top = py - ph / 2 + "px"; $("autoBtn").style.top = $("cardHint").style.top = "";
    if (!glass.ok) return;
    /* mặt trong */
    const W = 1080, H = Math.round(W / .68), [c, g] = canvas(W, H);
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#fffaf6"); bg.addColorStop(.5, "#fdf1f4"); bg.addColorStop(1, "#eef0fd"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const m = 44, iw = W - 2 * m, ih = H * .70, k = Math.max(iw / photo.naturalWidth, ih / photo.naturalHeight), sw = iw / k, sh = ih / k;
    g.save(); g.beginPath(); g.roundRect(m, m, iw, ih, 58); g.clip(); g.drawImage(photo, (photo.naturalWidth - sw) * (t.fx ?? .5), (photo.naturalHeight - sh) * (t.fy ?? .5), sw, sh, m, m, iw, ih); g.restore();
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#2c2740"; const L = (t.inside || "").split("\n"); let fs = 78;
    L.forEach(l => { g.font = `600 ${fs}px ${SF}`; while (g.measureText(l).width > iw - 20) { fs -= 2; g.font = `600 ${fs}px ${SF}`; } });
    if ("letterSpacing" in g) g.letterSpacing = "-1.5px";
    const y0 = m + ih, room = H - y0, gap = fs * 1.2; L.forEach((l, n) => g.fillText(l, W / 2, y0 + room * .42 + (n - (L.length - 1) / 2) * gap));
    if ("letterSpacing" in g) g.letterSpacing = "3px"; g.font = `500 32px ${SF}`; g.fillStyle = "#8d86a5"; g.fillText(t.date || "", W / 2, y0 + room * .80);
    glass.tex("inn", c);
    /* chữ trên mặt kính: r = nét, g = độ cao, b = mực */
    const Q = 860, Z = Math.round(Q * (h + 20) / (w + 20)), layer = f => { const [q, e] = canvas(Q, Z); e.fillStyle = "#000"; e.fillRect(0, 0, Q, Z); e.fillStyle = "#fff"; e.textAlign = "center"; e.textBaseline = "middle"; f(e); return q; };
    const big = e => { const s = t.year || "2027"; if ("letterSpacing" in e) e.letterSpacing = "-14px"; fitText(e, s, 800, 420, Q * .86); e.fillText(s, Q / 2 - 6, Z * .44); };
    const small = e => { e.font = `600 40px ${SF}`; if ("letterSpacing" in e) e.letterSpacing = "-.5px"; e.fillText(t.to || "", Q / 2, Z * .115); e.font = `500 30px ${SF}`; e.fillText(t.note || "", Q / 2, Z * .90); };
    const A = layer(big), B = layer(e => { e.filter = "blur(9px)"; if (e.filter !== "blur(9px)") { for (let i = 0; i < 28; i++) { const r = 11 * Math.sqrt(i / 28), a = i * 2.4; e.globalAlpha = 1 / (i + 1); e.drawImage(A, Math.cos(a) * r, Math.sin(a) * r); } } else e.drawImage(A, 0, 0); }), C = layer(small);
    const [o, e] = canvas(Q, Z), X = [A, B, C].map(q => q.getContext("2d").getImageData(0, 0, Q, Z).data), out = e.createImageData(Q, Z);
    for (let i = 0; i < out.data.length; i += 4) { out.data[i] = X[0][i]; out.data[i + 1] = X[1][i]; out.data[i + 2] = X[2][i]; out.data[i + 3] = 255; }
    e.putImageData(out, 0, 0); glass.tex("gly", o);
  }
  photo.onload = () => { paint(); glass.want = 1; $("fallback").src = photo.src; $("fallback").hidden = glass.ok; };
  addEventListener("resize", paint);
  photo.src = data.urls["card/inside.jpg"];
  glass.p = 0; show("cardScreen"); audio.src(data);

  const set = v => { p = Math.max(0, Math.min(1, v)); glass.p = p; };
  function tween(to, ms, then) {
    cancelAnimationFrame(anim);
    const from = p, t0 = performance.now();
    const step = n => {
      const k = calm ? 1 : Math.min(1, Math.max(0, (n - t0) / ms));
      set(from + (to - from) * (1 - (1 - k) ** 3.2));
      if (k < 1) anim = requestAnimationFrame(step); else then && then();
    };
    anim = requestAnimationFrame(step);
  }
  function opened() {
    done = true; clearTimeout(idle);
    card.style.pointerEvents = "none";
    $("cardHint").hidden = $("autoBtn").hidden = true;
    $("onward").hidden = false;
    idle = setTimeout(next, (data.config.cardSeconds || 12) * 1000);
  }
  function next() {
    if (left) return;
    left = true; clearTimeout(idle); removeEventListener("resize", paint);
    if (manifest.vox) startVox(data); else startStrip(data);
    setTimeout(() => { glass.want = 0; $("glass").hidden = true; }, 900);
  }
  const auto = ms => { if (done) return; clearTimeout(idle); tween(1, ms * (1 - p) + 300, opened); };
  const arm = () => { clearTimeout(idle); idle = setTimeout(() => auto(3200), 7000); };
  $("onward").onclick = next;
  $("autoBtn").onclick = () => auto(2400);
  card.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); auto(2400); } };
  card.onpointerdown = e => {
    if (done) return;
    clearTimeout(idle); cancelAnimationFrame(anim);
    try { card.setPointerCapture(e.pointerId); } catch {}
    drag = { x: e.clientX, y: e.clientY, from: p, locked: false, sign: 0 };
  };
  card.onpointermove = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.locked) { if (Math.hypot(dx, dy) < 6) return; axis = Math.abs(dx) >= Math.abs(dy) ? "x" : "y"; drag.locked = true; drag.sign = Math.sign(axis === "x" ? dx : dy) || 1; }
    set(drag.from + (axis === "x" ? dx : dy) * drag.sign / (card.offsetWidth * .95));
  };
  card.onpointerup = card.onpointercancel = () => {
    if (!drag) return;
    const tap = !drag.locked; drag = null;
    if (tap) return auto(2400);
    if (p > .28) tween(1, 1300 * (1 - p) + 350, opened); else tween(0, 520, arm);
  };
  arm();
}

/* ---------- tiếng: một file đã trộn sẵn nhạc và giọng; mở khoá bằng lần chạm đầu ---------- */
const audio = (() => {
  const a = $("voice"); let ready = false, want = false;
  const touch = () => { if (!a.src) return; if (want) { a.play().catch(() => {}); return; } if (ready) return; ready = true; a.muted = true; a.play().then(() => { if (!want) { a.pause(); a.currentTime = 0; } a.muted = false; }).catch(() => { ready = false; a.muted = false; }); };
  for (const e of ["pointerup", "touchend", "click", "keydown"]) addEventListener(e, touch, { passive: true });
  return { el: a, src(d) { const u = d.urls[d.config.audio]; if (u) a.src = u; }, play() { want = true; a.muted = false; a.currentTime = 0; return a.src ? a.play().then(() => true, () => false) : Promise.resolve(false); }, stop() { want = false; let v = 1; const t = setInterval(() => { v -= .08; if (v <= 0) { clearInterval(t); a.pause(); } else try { a.volume = v; } catch {} }, 60); } };
})();

/* ---------- collage strip ---------- */
function startStrip({ config, urls }) {
  const sc = $("scroller"), track = $("track"), svg = $("thread"), path = svg.firstElementChild;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const torn = () => {
    const pts = [], n = 16, j = () => rnd(0, 5).toFixed(1) + "px";
    for (let i = 0; i <= n; i++) pts.push(`${i / n * 100}% ${j()}`);
    for (let i = 1; i < n; i++) pts.push(`calc(100% - ${j()}) ${i / n * 100}%`);
    for (let i = n; i >= 0; i--) pts.push(`${i / n * 100}% calc(100% - ${j()})`);
    for (let i = n - 1; i > 0; i--) pts.push(`${j()} ${i / n * 100}%`);
    return `polygon(${pts.join(",")})`;
  };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
  const rich = (box, f) => {              /* [[h:tô vàng]] [[u:gạch đỏ]]; mỗi từ một thẻ để sáng lên theo tiếng */
    let n = 0; const words = [];
    const put = (to, s) => s.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) return to.append(t); const w = el("span", "w", t); words.push(w); to.append(w); });
    f.text.split(/(\[\[\w:.*?\]\])/).forEach(s => {
      const m = /^\[\[(\w):(.*)\]\]$/.exec(s);
      if (!m) return put(box, s);
      const k = el("mark", m[1]); k.style.setProperty("--d", .7 + n++ * .9 + "s"); put(k, m[2]); box.append(k);
    });
    return words;
  };
  const cupid = () => {                   /* ba lần, ba chiếc ghế, lần nào Lâm Nhật cũng có mặt */
    const d = el("div", "stops");
    [["2019", "Passio"], ["2022", "cuộc gọi tìm LN"], ["17.4.2026", "LN cancel"]].forEach(([y, t], n) => {
      const c = el("div", "stop"); c.style.setProperty("--d", .5 + n * .6 + "s");
      const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 64 64");
      s.innerHTML = '<path class="heart" d="M32 54C8 37 9 16 21 14c6-1 10 4 11 8 1-4 5-9 11-8 12 2 13 23-11 40Z"/><path class="arrow" d="M4 50 58 10M58 10l-11 1M58 10l-3 10M4 50l1-9M4 50l9 0"/>';
      c.append(s, el("b", "", y), el("span", "", t)); d.append(c);
    });
    return d;
  };
  const frames = config.frames.map((f, i) => {
    const fig = el("figure", "frame " + (f.kind || ""));
    fig.style.setProperty("--r", (i % 2 ? 1 : -1) * rnd(.6, 2.2) + "deg");
    fig.style.setProperty("--c", ["#ffd93b", "#ff7a59", "#58c4b6", "#8fa8ff"][i % 4]);
    if (f.kind === "cupid") fig.append(cupid());
    else {
      const ph = el("div", "photo"), cut = el("div", "cut"), img = el("img"), tape = el("i", "tape");
      tape.style.setProperty("--t", rnd(-7, 7) + "deg");
      img.src = urls[f.image]; img.alt = ""; img.draggable = false;
      cut.style.clipPath = torn(); cut.append(img, el("i", "dots"));
      ph.append(el("i", "blob"), cut, tape); fig.append(ph);
    }
    if (f.tag) fig.append(el("b", "tag", f.tag));
    if (f.text) {
      const sheet = el("div", "sheet"), p = el("p");
      sheet.style.clipPath = torn(); fig.w = rich(p, f); fig.at = f.w; fig.cue = f.cue; sheet.append(p); fig.append(sheet);
      fig.words = f.text.split(/\s+/).length;
    }
    track.append(fig);
    return fig;
  });
  $("closing").textContent = config.closing || "";
  show("strip");

  let len = 0, at = 0, timer = 0, held = false, finished = false, lastSeen = 0;
  const read = i => Math.max(4200, (frames[i].words || 6) / 3.3 * 1000 + 1500);
  const target = i => { const f = frames[i], h = sc.clientHeight; return Math.max(0, f.offsetHeight > h * .86 ? f.offsetTop - h * .08 : f.offsetTop + f.offsetHeight / 2 - h / 2); };
  let glide = 0;
  function pan(i, ms) {                   /* cuộn chậm trong khung dài */
    const f = frames[i], a = target(i), b = f.offsetTop + f.offsetHeight - sc.clientHeight * .90;
    cancelAnimationFrame(glide);
    if (b <= a + 4) return;
    const t0 = performance.now() + 1800, d = Math.max(1000, ms - 3200);
    const go = t => { if (held || finished) return; const k = Math.min(1, Math.max(0, (t - t0) / d)); if (k > 0) sc.scrollTop = a + (b - a) * k; if (k < 1) glide = requestAnimationFrame(go); };
    glide = requestAnimationFrame(go);
  }
  function draw() {
    const w = track.clientWidth;
    svg.setAttribute("viewBox", `0 0 ${w} ${track.scrollHeight}`);
    let d = "", prev;
    for (const f of frames) {
      const q = [f.offsetLeft + f.offsetWidth / 2, f.offsetTop + f.offsetHeight / 2];
      if (!prev) d = `M${w * .5} 0 Q${w * .1} ${q[1] / 2} ${q}`;
      else d += ` C${prev[0] + (q[0] > prev[0] ? -110 : 110)} ${prev[1] + 190},${q[0] + (q[0] > prev[0] ? 120 : -120)} ${q[1] - 170},${q}`;
      prev = q;
    }
    path.setAttribute("d", d);
    len = path.getTotalLength();
    path.style.strokeDasharray = len;
    reveal();
  }
  function reveal() {
    const mid = sc.scrollTop + sc.clientHeight / 2;
    let best = 0;
    frames.forEach((f, i) => {
      if (f.offsetTop < sc.scrollTop + sc.clientHeight * .72) f.classList.add("on");
      if (f.offsetTop <= mid) best = i;
    });
    at = best;
    path.style.strokeDashoffset = calm ? 0 : len * Math.max(0, 1 - (sc.scrollTop + sc.clientHeight * .9) / track.scrollHeight);
    
  }
  function schedule(ms) {
    clearTimeout(timer);
    if (finished || held || live) return;
    if (calm && at < frames.length - 1) return;
    const i = at;
    timer = setTimeout(() => {
      if (i >= frames.length - 1) return finish();
      cancelAnimationFrame(glide);
      sc.scrollTo({ top: target(i + 1), behavior: "smooth" });
      at = i + 1;
      setTimeout(() => { if (!held && !finished) { at = i + 1; pan(at, read(at)); schedule(); } }, 900);
    }, ms ?? read(i));
  }
  function finish() {
    if (finished) return;
    finished = true; clearTimeout(timer); ro.disconnect(); audio.stop(); $("tap").hidden = true;
    const img = frames.at(-1).querySelector("img"), r = img.getBoundingClientRect();
    $("posterImg").src = img.src;
    const done = () => { show("player"); dust.hide(true); };
    if (calm || !img.animate) return done();
    const z = img.cloneNode();
    z.className = "zoom"; document.body.append(z);
    z.animate([{ left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", filter: "brightness(1)" },
      { left: "0px", top: "0px", width: innerWidth + "px", height: innerHeight + "px", filter: "brightness(.45)" }],
      { duration: 1100, easing: "cubic-bezier(.6,0,.2,1)", fill: "forwards" }).onfinish = () => { done(); setTimeout(() => z.remove(), 500); };
  }

  /* any touch pauses; resumes a moment after release. Mouse can drag the page too. */
  /* đi theo tiếng: khung, từng chữ và bút tô đều bám theo thời gian của file âm thanh */
  let cur = -1, back = 0, seen = 0, live = false;
  const cues = config.audio && frames.every(f => f.cue);
  const flat = cues ? frames.flatMap(f => (f.w || []).map((w, i) => [f.at?.[i] ?? f.cue[0], w])) : [];
  function tick() {
    if (finished) return;
    requestAnimationFrame(tick);
    const au = audio.el;
    if (!cues || au.paused) return;
    if (!live) { live = true; clearTimeout(timer); track.classList.add("sync"); }
    const t = au.currentTime;
    while (seen < flat.length && flat[seen][0] <= t + .12) { const w = flat[seen++][1]; w.classList.add("said"); if (w.parentNode.tagName === "MARK") w.parentNode.classList.add("go"); }
    if (t > config.end - 1.6) return finish();
    if (held || performance.now() < back) return;
    let i = 0; frames.forEach((f, k) => { if (t >= f.cue[0] - 1.1) i = k; });
    if (i !== cur) {
      cur = at = i; cancelAnimationFrame(glide);
      const f = frames[i], ms = (f.cue[1] - t) * 1000;
      sc.scrollTo({ top: target(i), behavior: calm ? "auto" : "smooth" });
      setTimeout(() => { if (cur === i && !held) pan(i, ms - 900); }, 950);
    }
  }
  audio.play().then(() => { tick(); setTimeout(() => { if (!live && !finished) { $("tap").hidden = false; schedule(); } }, 700); });
  audio.el.addEventListener("playing", () => { $("tap").hidden = true; }, { once: true });
  let grab = null, moved = 0;
  const hold = () => { held = true; clearTimeout(timer); cancelAnimationFrame(glide); };
  const release = () => { held = false; grab = null; back = performance.now() + 5000; cur = -1; schedule(Math.max(5000, read(at) * .8)); };
  sc.addEventListener("pointerdown", e => { hold(); moved = 0; if (e.pointerType === "mouse") grab = { y: e.clientY, top: sc.scrollTop }; });
  sc.addEventListener("pointermove", e => { if (grab) { moved = Math.abs(e.clientY - grab.y); sc.scrollTop = grab.top + grab.y - e.clientY; } });
  sc.addEventListener("touchstart", hold, { passive: true });
  sc.addEventListener("touchend", release);
  sc.addEventListener("touchcancel", release);
  addEventListener("pointerup", e => { if (e.pointerType === "mouse" && grab) release(); });
  sc.addEventListener("wheel", () => { clearTimeout(timer); cancelAnimationFrame(glide); back = performance.now() + 5000; cur = -1; timer = setTimeout(schedule, 6000); }, { passive: true });
  sc.addEventListener("scroll", reveal, { passive: true });
  frames.at(-1).addEventListener("click", () => { if (moved < 8) finish(); });
  const ro = new ResizeObserver(draw);
  ro.observe(track);
}

/* ---------- player ---------- */
const film = $("film"), stage = $("stage"), controls = $("controls"), seek = $("seek");
let hideTimer = 0;
function wake() {
  controls.classList.remove("idle");
  clearTimeout(hideTimer);
  if (!film.paused) hideTimer = setTimeout(() => controls.classList.add("idle"), 2600);
}
function start() {
  $("poster").hidden = $("end").hidden = true;
  controls.hidden = false;
  film.play().catch(() => wake());   /* called inside her tap, so sound is allowed */
}
$("play").onclick = start;
$("replay").onclick = () => { film.currentTime = 0; start(); };
$("retry").onclick = loadFilm;
const flip = () => film.paused ? film.play() : film.pause();
film.onclick = () => { if (controls.classList.contains("idle")) wake(); else flip(); };
$("toggle").onclick = flip;
$("mute").onclick = () => { film.muted = !film.muted; $("mute").classList.toggle("muted", film.muted); wake(); };
film.onplay = film.onpause = () => {
  $("toggle").classList.toggle("paused", film.paused);
  $("toggle").setAttribute("aria-label", film.paused ? "Phát" : "Tạm dừng");
  wake();
};
const bar = () => { seek.style.setProperty("--p", seek.value / 10 + "%"); };
film.ontimeupdate = () => { if (film.duration) { seek.value = film.currentTime / film.duration * 1000; bar(); } };
seek.oninput = () => { if (film.duration) film.currentTime = seek.value / 1000 * film.duration; bar(); wake(); };
film.onended = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  if (film.webkitDisplayingFullscreen) film.webkitExitFullscreen();
  controls.hidden = true; $("end").hidden = false;
};
if (!stage.requestFullscreen && !film.webkitEnterFullscreen) $("full").hidden = true;
$("full").onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
  else film.webkitEnterFullscreen();
};
})();
