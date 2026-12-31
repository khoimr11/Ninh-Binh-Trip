"use strict";
/* trò chơi mở quà. Toàn bộ câu hỏi, hình và phim nằm trong gói mã hoá, file này chỉ có cơ chế. */
window.startGame = async io => {
const root = document.getElementById("game");
root.innerHTML = '<div class="st"><video muted playsinline webkit-playsinline preload="auto"></video><video muted playsinline webkit-playsinline preload="auto"></video><div class="hud"></div><div class="lay"></div><canvas></canvas><div class="flash"></div></div>';
const st = root.firstChild, lay = st.querySelector(".lay"), hud = st.querySelector(".hud"), flash = st.querySelector(".flash"), vids = st.querySelectorAll("video");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, wait = ms => new Promise(r => setTimeout(r, ms));
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const save = { get() { try { return JSON.parse(sessionStorage.getItem("g27") || "{}"); } catch { return {}; } }, set(o) { try { sessionStorage.setItem("g27", JSON.stringify(o)); } catch {} } };

/* ---------- hạt sáng, cánh hoa, nét mực quét ---------- */
const fx = (() => {
  const c = st.querySelector("canvas"), g = c.getContext("2d"); let W = 1, H = 1, P = [], w = null, last = 0;
  const size = () => { const d = Math.min(devicePixelRatio || 1, 2); W = st.clientWidth; H = st.clientHeight; c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); };
  size(); addEventListener("resize", size);
  const col = ["#ffd06a", "#ff8a78", "#fff2d8", "#ffb3cc", "#e8503c"], edge = ["#d8442f", "#ffb64a"];
  function tick(t) {
    requestAnimationFrame(tick); const dt = Math.min(.05, (t - last) / 1000); last = t;
    if (!P.length && !w) { if (c.dirty) { g.clearRect(0, 0, W, H); c.dirty = 0; } return; }
    c.dirty = 1; g.clearRect(0, 0, W, H);
    P = P.filter(p => (p.l -= dt) > 0);
    for (const p of P) {
      p.vx *= 1 - 1.5 * dt; p.vy += (p.g - p.vy * 1.3) * dt; p.x += p.vx * dt + Math.sin(p.a * 2) * 16 * dt; p.y += p.vy * dt; p.a += p.s * dt;
      g.globalAlpha = Math.min(1, p.l * 1.6); g.fillStyle = p.c;
      if (p.k) { g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.scale(1, .35 + .65 * Math.abs(Math.cos(p.a * 1.7))); g.beginPath(); g.moveTo(0, -p.r); g.quadraticCurveTo(p.r * .95, 0, 0, p.r); g.quadraticCurveTo(-p.r * .95, 0, 0, -p.r); g.fill(); g.restore(); }
      else { g.globalCompositeOperation = "lighter"; g.globalAlpha *= .8; g.beginPath(); g.arc(p.x, p.y, p.r * .45, 0, 7); g.fill(); g.globalAlpha *= .25; g.beginPath(); g.arc(p.x, p.y, p.r * 1.3, 0, 7); g.fill(); g.globalCompositeOperation = "source-over"; }
    }
    g.globalAlpha = 1;
    if (w) {
      const u = (t - w.t) / 1000, n = 11, bh = H / n;
      for (const pass of [0, 1, 2]) for (let i = 0; i < n; i++) {
        const q = w.o[i], a = Math.max(0, Math.min(1, (u - q * .16) / .38)), b = Math.max(0, Math.min(1, (u - .62 - (1 - q) * .16) / .42)), e = x => 1 - (1 - x) ** 3, lead = [26, 12, 0][pass];
        let x0 = -60 + (W + 150) * e(b) - (b > 0 ? lead : 0), x1 = -60 + (W + 150) * e(a) + (a < 1 ? lead : 0); if (x1 - x0 < 3) continue;
        g.fillStyle = [edge[1], edge[0], "#0f0a22"][pass]; g.beginPath(); const y = i * bh - bh * .22, h = bh * 1.46;
        for (let k = 0; k <= 9; k++) g.lineTo(x1 + w.r[(i * 7 + k) % 60] * 46, y + h * k / 9);
        for (let k = 9; k >= 0; k--) g.lineTo(x0 + w.r[(i * 5 + k + 20) % 60] * 46, y + h * k / 9); g.fill();
      }
      if (u > .56 && w.cb) { const f = w.cb; w.cb = null; f(); } if (u > 1.24) { w.done(); w = null; }
    }
  }
  requestAnimationFrame(tick);
  return {
    burst(x, y, n = 40, v = 360, up = 120) { if (calm) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = v * (.25 + Math.random()); P.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, g: 210, r: 4 + Math.random() * 7, a: a * 3, s: 2 + Math.random() * 5, l: 1.1 + Math.random() * 1.3, k: i % 3, c: col[i % 5] }); } },
    rain(n = 60) { if (calm) return; for (let i = 0; i < n; i++) P.push({ x: Math.random() * W, y: -20 - Math.random() * H * .6, vx: 20, vy: 90, g: 150, r: 5 + Math.random() * 7, a: Math.random() * 6, s: 1 + Math.random() * 3, l: 3 + Math.random() * 2.4, k: 1, c: col[i % 5] }); },
    wipe(cb) { if (calm) { cb(); return Promise.resolve(); } snd.whoosh(); return new Promise(done => { const o = [...Array(11)].map(Math.random), r = [...Array(60)].map(Math.random); w = { t: performance.now(), cb, done, o, r }; }); }
  };
})();

/* ---------- tiếng ---------- */
const snd = (() => {
  let A, out, mus, on = true;
  const tone = (f, t, d, v = .16, type = "triangle") => { if (!A) return; const o = A.createOscillator(), g = A.createGain(), s = A.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + .008); g.gain.exponentialRampToValueAtTime(.0008, s + d); o.connect(g).connect(out); o.start(s); o.stop(s + d + .02); return o; };
  const hiss = (t, d, f0, f1, v) => { if (!A) return; const n = A.sampleRate * d | 0, b = A.createBuffer(1, n, A.sampleRate), q = b.getChannelData(0); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n) ** 1.5; const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; f.type = "bandpass"; f.Q.value = .8; f.frequency.setValueAtTime(f0, A.currentTime + t); f.frequency.exponentialRampToValueAtTime(f1, A.currentTime + t + d); g.gain.value = v; s.connect(f).connect(g).connect(out); s.start(A.currentTime + t); };
  return {
    start() { if (A) return; try { A = new (window.AudioContext || window.webkitAudioContext)(); out = A.createGain(); out.connect(A.destination); A.resume(); } catch { A = null; } },
    async music(buf) { if (!A || !buf || mus) return; try { const b = await A.decodeAudioData(buf.slice(0)); mus = A.createGain(); mus.gain.value = 0; mus.connect(out); const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = Math.max(1, b.duration - 3); s.connect(mus); s.start(); mus.gain.linearRampToValueAtTime(.34, A.currentTime + 3); } catch {} },
    toggle() { on = !on; if (out) out.gain.value = on ? 1 : 0; return on; },
    stop(d = 1.6) { if (!A) return; try { out.gain.setValueAtTime(out.gain.value, A.currentTime); out.gain.linearRampToValueAtTime(0, A.currentTime + d); } catch {} setTimeout(() => { A && A.close().catch(() => {}); A = null; }, d * 1000 + 300); },
    tap() { tone(520, 0, .10, .09); }, key(i = 0) { tone([392, 440, 494, 523, 587, 659, 698, 784, 880, 988][i % 10], 0, .16, .11); },
    good() { [523, 659, 784, 1047].forEach((f, i) => { tone(f, i * .085, .55, .14); tone(f * 2, i * .085, .4, .04, "sine"); }); },
    bad() { tone(196, 0, .22, .16, "sawtooth"); tone(147, .13, .34, .14, "sawtooth"); }, whoosh() { hiss(0, .55, 500, 3200, .22); hiss(.55, .5, 2600, 500, .16); },
    lock() { tone(1568, .34, .09, .12, "square"); tone(2093, .42, .5, .10); hiss(.36, .10, 5000, 2500, .5); tone(110, .95, .3, .22, "sine"); },
    open() { hiss(.2, 1.6, 300, 6000, .25); [262, 330, 392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .55 + i * .09, 1.6, .10)); }
  };
})();

/* ---------- hình nền ---------- */
let U = {}, cur = 0;
const ic = (n, d = 1.6, dl = 0) => `<i class="ic" style="background-image:url(${U[n]});--d:${d}s;--dl:${dl}s"></i>`;
function video(name, { loop = true, onend } = {}) {
  return new Promise(done => {
    const v = vids[cur ^= 1], o = vids[cur ^ 1]; let ok = false; v.style.filter = v.style.objectPosition = ""; v.onended = onend || null; v.loop = loop; v.src = U[name]; v.currentTime = 0;
    const go = () => { if (ok) return; ok = true; v.style.zIndex = 2; o.style.zIndex = 1; v.classList.add("on"); setTimeout(() => { if (vids[cur] === v) { o.classList.remove("on"); o.pause(); } }, 380); done(v); };
    v.onplaying = go; v.play().catch(go); setTimeout(go, 900);
  });
}

/* ---------- đường đi 5 chặng ---------- */
const road = (() => {
  let R, car, stops, path, len = 0; const X = [6, 23, 40.5, 58, 75.5, 94], Y = [66, 40, 62, 38, 60, 40];
  return {
    make() {
      const pts = X.map((x, i) => [x * 3.4, Y[i] * .74]); let d = `M-30 ${pts[0][1] + 6}L${pts[0]}`; for (let i = 1; i < 6; i++) { const [a, b] = pts[i - 1], [c, e] = pts[i], m = (a + c) / 2; d += `C${m} ${b} ${m} ${e} ${c} ${e}`; }
      R = el("div", "road", `<svg viewBox="0 0 340 74" preserveAspectRatio="none"><path class="r0" d="${d}"/><path class="r1" d="${d}"/><path class="r2" d="${d}"/><path class="r3" d="${d}"/></svg>`); hud.replaceChildren(R); path = R.querySelector(".r2"); len = path.getTotalLength(); path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
      stops = G.q.map((q, i) => { const s = el("span", "gstop", ic(q.o[0][0], 2.2)); s.style.left = X[i + 1] + "%"; s.style.top = Y[i + 1] + "%"; R.append(s); return s; });
      car = el("i", "car"); car.style.backgroundImage = `url(${U.car})`; R.append(car); this.at(0, true);
    },
    at(n, now) { const x = X[n], y = Y[n]; if (now) car.style.transition = "none"; car.style.left = (n < 5 ? x + (n ? 8.6 : 2) : 84) + "%"; car.style.top = y + 8 + "%"; const L = path.getTotalLength(); let k = 0; for (; k < L; k += 2) if (path.getPointAtLength(k).x >= x * 3.4) break; path.style.strokeDashoffset = L - k; stops.forEach((s, i) => s.classList.toggle("ok", i < n)); if (now) { void car.offsetWidth; car.style.transition = ""; } else { car.classList.add("run"); setTimeout(() => car.classList.remove("run"), 1150); } },
    spot(i) { const r = stops[i].getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; },
    show(v) { R.style.transition = "opacity .4s,transform .4s"; R.style.opacity = v ? 1 : 0; R.style.transform = v ? "" : "translateY(-90px)"; }
  };
})();
const local = (x, y) => { const r = st.getBoundingClientRect(); return [x - r.left, y - r.top]; };
const mid = e => { const r = e.getBoundingClientRect(); return local(r.left + r.width / 2, r.top + r.height / 2); };
const click = e => new Promise(r => e.addEventListener("click", r, { once: true }));

/* ---------- các màn ---------- */
async function question(i) {
  const q = G.q[i], box = el("div", "lay ques"), h = el("h2", "", esc(q.q)), grid = el("div", "opts"), say = el("p", "say"); say.setAttribute("role", "status");
  const o = q.o.map((v, k) => ({ v, ok: k === 0 })).sort(() => Math.random() - .5); let miss = 0;
  box.append(h, grid, say); lay.replaceChildren(box); video("sky").then(v => { v.style.filter = `hue-rotate(${[0, 14, -14, 22, 6][i]}deg) saturate(1.1)`; }); hud.style.visibility = "";
  const right = await new Promise(done => o.forEach((x, n) => {
    const b = el("button", "lan", `<b style="--n:${n}">${ic(x.v[0], 1.7, -n * .4)}<span class="tx">${esc(x.v[1])}</span></b>`); b.style.setProperty("--n", n); grid.append(b); x.b = b;
    b.onclick = () => {
      if (box.dataset.done || b.classList.contains("no")) return;
      if (x.ok) { box.dataset.done = 1; done(x); return; }
      snd.bad(); navigator.vibrate?.(60); b.classList.add("no"); say.textContent = G.wrong[miss++ % G.wrong.length]; say.classList.remove("in"); void say.offsetWidth; say.classList.add("in");
    };
  }));
  const [tx, ty] = road.spot(i), r = right.b.getBoundingClientRect(), [mx, my] = mid(right.b);
  snd.good(); navigator.vibrate?.([30, 40, 30]); fx.burst(mx, my, 60, 460); say.textContent = "";
  right.b.style.setProperty("--fx", tx - r.left - r.width / 2 + "px"); right.b.style.setProperty("--fy", ty - r.top - r.height / 2 + "px"); right.b.classList.add("yes"); o.forEach(x => x !== right && x.b.classList.add("off")); h.style.transition = "opacity .4s"; h.style.opacity = 0;
  await wait(900); road.at(i + 1); fx.burst(...local(tx, ty), 16, 150, 20); save.set({ q: i + 1 });
  await wait(260); await second;
  const m = el("div", "lay mem", `<div class="win">${esc(q.win)}</div><p>${esc(q.cap)}</p>`), nx = el("button", "go", esc(G.next)); m.append(nx);
  await new Promise(res => fx.wipe(() => { lay.replaceChildren(); video(q.m).then(v => { v.style.objectPosition = q.pos || ""; res(); }); }));
  await wait(420); lay.replaceChildren(m); fx.rain(40);
  await Promise.race([click(m), wait(9000)]); snd.tap();
}

function slots(n, pre = "") { const w = el("div", "slots"), a = [...Array(n)].map((_, i) => { const s = el("span", "slot" + (i < pre.length ? " fix" : ""), pre[i] || ""); w.append(s); return s; }); return { w, a }; }
let fails = 0;
const LX = [21.5, 49.5, 77];
const found = el("div", "found");
function showFound(n) { found.replaceChildren(...G.p.slice(0, n).map((p, i) => { const b = el("b", "", p.a); b.style.left = LX[i] + "%"; return b; })); st.insertBefore(found, lay); }

async function puzzle(i) {
  const p = G.p[i], box = el("div", "lay"), bd = el("div", "moonB"); let inner = "";
  const S = slots(2, p.pre || ""), first = (p.pre || "").length; bd.append(el("h3", "", esc(p.t)));
  if (p.k === "eq") p.rows.forEach((r, k) => { const last = k === p.rows.length - 1, e = el("div", "eq" + (last ? " q" : "")); r.forEach(x => { if (x === "?") e.append(S.w); else e.insertAdjacentHTML("beforeend", U[x] ? ic(x, 2) : `<span>${x}</span>`); }); bd.append(e); });
  if (p.k === "yr") { bd.append(el("div", "yr", `<figure><img src="${U[p.from[0]]}" alt=""><figcaption>${p.from[1]}</figcaption></figure><svg viewBox="0 0 80 40" fill="none" stroke="#d8442f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 28C22 6 46 6 70 22"/><path d="M58 24l13-1-3-13"/></svg><figure><img src="${U[p.to[0]]}" alt=""><figcaption>${p.to[1]}</figcaption></figure>`), S.w); }
  if (p.k === "cal") bd.append(el("div", "cal", `<i>${esc(p.place)}</i><b>${p.d}<s>.</s>${p.m}</b>`), S.w);
  const keys = el("div", "keys"), quit = el("button", "quit", esc(G.giveup)); let v = p.pre || "", busy = false;
  const paint = () => S.a.forEach((s, k) => { s.textContent = v[k] || ""; s.classList.toggle("cur", k === v.length); });
  box.append(bd, keys, quit); lay.replaceChildren(box); paint(); road.show(false); showFound(i);
  return new Promise(done => {
    quit.onclick = () => { snd.tap(); done("quit"); };
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((d, n) => { const b = el("button", "", String(d)); b.style.setProperty("--n", n); keys.append(b); b.onclick = async () => {
      if (busy) return; snd.key(d); v += d; paint(); if (v.length < 2) return; busy = true; await wait(180);
      if (v === p.a) {
        fails = 0; snd.good(); fx.burst(...mid(S.w), 50, 380); await wait(620); bd.style.transition = keys.style.transition = quit.style.transition = "opacity .35s"; bd.style.opacity = keys.style.opacity = quit.style.opacity = 0; await wait(260);
        const vd = await video("l" + (i + 1), { loop: false }); snd.lock(); await wait(420); fx.burst(st.clientWidth * LX[i] / 100, st.clientHeight * .74, 44, 260); await wait(500); showFound(i + 1); await wait(950); video("idle" + (i + 1)); save.set({ q: 5, p: i + 1 }); done("ok");
      } else { snd.bad(); navigator.vibrate?.(60); S.w.classList.remove("bad"); void S.w.offsetWidth; S.w.classList.add("bad"); await wait(460); v = p.pre || ""; paint(); busy = false; if (++fails >= 3) { fails = 0; done("quit"); } }
    }; });
  });
}

async function tease() {
  await new Promise(res => fx.wipe(() => { found.remove(); lay.replaceChildren(); video("tease").then(res); }));
  const box = el("div", "lay tz"), bub = el("div", "bub", `${esc(G.tease)} ${ic("v1", 1.2)}`), beg = el("div", "beg"); box.append(bub);
  [["8%", "40%", 0], ["63%", "50%", .5], ["12%", "58%", .9]].forEach(([x, y, d], k) => { const h = el("i", "hee", ["hehe", "hehehe", "hé hé"][k]); h.style.cssText = `left:${x};top:${y};animation-delay:-${d}s;font-style:normal`; box.append(h); });
  const lb = el("label"), S = slots(6), inp = el("input"), msg = el("p", "", esc(G.ask)), again = el("button", "quit", esc(G.again)); inp.inputMode = "numeric"; inp.autocomplete = "off"; inp.maxLength = 6; inp.setAttribute("aria-label", G.ask); lb.append(inp, ...S.a); beg.append(msg, lb, again); box.append(beg); lay.replaceChildren(box); fx.rain(24);
  const paint = () => S.a.forEach((s, k) => { s.textContent = inp.value[k] || ""; s.classList.toggle("cur", document.activeElement === inp && k === inp.value.length); }); inp.onfocus = inp.onblur = paint;
  return new Promise(done => {
    again.onclick = async () => { snd.tap(); await new Promise(res => fx.wipe(() => { lay.replaceChildren(); video("idle" + (save.get().p || "")).then(res); })); done("again"); };
    inp.oninput = async () => { inp.value = inp.value.replace(/\D/g, "").slice(0, 6); paint(); if (inp.value.length < 6) return; inp.readOnly = true; snd.tap(); let ok = null; if (io.gate) { await wait(300); ok = inp.value === G.code; } else try { ok = await io.tryCode(inp.value); } catch {}
      if (ok) { inp.blur(); done("code"); return; } snd.bad(); msg.textContent = ok === null ? G.net : G.badcode; lb.classList.remove("bad"); void lb.offsetWidth; lb.classList.add("bad"); inp.value = ""; inp.readOnly = false; paint(); };
  });
}

async function finale() {
  const box = el("div", "lay"), bd = el("div", "moonB"), w = el("div", "slots"), S = [0, 1, 2].map(k => { const s = el("button", "slot w2"); w.append(s); if (k < 2) w.append(el("span", "", ".")); return s; }), coins = el("div", "coins"), quit = el("button", "quit", esc(G.giveup)); let put = [], busy = false;
  bd.append(el("h3", "", esc(G.last)), w); bd.style.top = "19cqh"; bd.style.gap = "18px"; box.append(bd, el("p", "hint", esc(G.lastSub)), coins, quit); lay.replaceChildren(box); found.remove();
  const C = G.tiles.map((t, n) => { const b = el("button", "coin", t); b.style.setProperty("--n", n * 4); coins.append(b); return b; }), paint = () => { S.forEach((s, k) => { s.textContent = put[k] == null ? "" : G.tiles[put[k]]; s.classList.toggle("cur", k === put.length); }); C.forEach((c, k) => c.classList.toggle("used", put.includes(k))); }; paint();
  return new Promise(done => {
    quit.onclick = () => { snd.tap(); done("quit"); };
    S.forEach((s, k) => s.onclick = () => { if (busy || k >= put.length) return; put.splice(k, 1); snd.tap(); paint(); });
    C.forEach((c, k) => c.onclick = async () => {
      if (busy || put.includes(k)) return; put.push(k); snd.key(put.length * 2); paint(); if (put.length < 3) return; busy = true; await wait(260);
      if (put.map(x => G.tiles[x]).join("") !== G.code) { snd.bad(); w.classList.remove("bad"); void w.offsetWidth; w.classList.add("bad"); await wait(520); put = []; paint(); busy = false; if (++fails >= 3) { fails = 0; done("quit"); } return; }
      snd.good(); fx.burst(...mid(w), 90, 520); box.querySelector("h3").textContent = G.done;
      if (io.gate) { await wait(1100); return done("code"); }
      for (;;) { let ok = null; try { [ok] = await Promise.all([io.tryCode(G.code), wait(900)]); } catch {} if (ok) return done("code"); box.querySelector("h3").textContent = G.net; await click(box); }
    });
  });
}

async function gate() {
  await new Promise(res => fx.wipe(() => { found.remove(); lay.replaceChildren(); video("idle3").then(res); }));
  const box = el("div", "lay"), bd = el("form", "moonB gate"), g = el("div", "gg"), msg = el("p", "hint", esc(G.gateSub)), go = el("button", "go", esc(G.gateGo)), I = {}; msg.setAttribute("role", "status"); go.type = "submit"; bd.autocomplete = "off"; bd.noValidate = true;
  bd.append(el("h3", "", esc(G.gate)), g);
  io.gate.forEach((k, n) => { const dig = chot.F[k][1], l = el("label", dig ? "" : "wide", `<span>${esc(k === "q" ? G.gateQ : chot.F[k][0])}</span>`), i = el("input"); i.type = "text"; if (dig) { i.inputMode = "numeric"; i.maxLength = 4; } i.autocomplete = "off"; i.setAttribute("autocapitalize", "off"); i.spellcheck = false; i.enterKeyHint = n === io.gate.length - 1 ? "go" : "next"; l.append(i); g.append(l); I[k] = i;
    i.oninput = () => { if (!dig) return; i.value = chot.clean(k, i.value); if (i.value.length === 4) I[io.gate[n + 1]]?.focus(); }; });
  bd.append(go); box.append(bd, msg); lay.replaceChildren(box); let miss = 0;
  return new Promise(done => bd.onsubmit = async e => {
    e.preventDefault(); if (go.disabled) return; const lack = io.gate.find(k => { const c = chot.clean(k, I[k].value); return chot.F[k][1] ? c.length < 4 : !c; }); if (lack) { I[lack].focus(); return; }
    go.disabled = true; document.activeElement?.blur(); snd.tap(); msg.textContent = G.gateWait; await wait(80); let ok = null; try { ok = await io.tryCode(G.code, Object.fromEntries(io.gate.map(k => [k, I[k].value]))); } catch {}
    if (ok) { snd.good(); fx.burst(...mid(go), 90, 520); await wait(500); return done(); }
    snd.bad(); g.classList.remove("bad"); void g.offsetWidth; g.classList.add("bad"); msg.textContent = ok === null ? G.net : G.gateBad; if (ok === false) await wait(Math.min(30000, 1000 * 2 ** miss++)); go.disabled = false;
  });
}

async function openBox() {
  lay.replaceChildren(); found.remove(); road.show(false); await video("open", { loop: false }); snd.open(); setTimeout(() => fx.burst(st.clientWidth / 2, st.clientHeight * .6, 110, 620, 260), 800); setTimeout(() => fx.rain(70), 1500);
  await wait(2700); flash.classList.add("on"); snd.stop(); await wait(750); try { sessionStorage.removeItem("g27"); } catch {}
}

/* ---------- chạy ---------- */
const ld = el("div", "lay wait", "<i></i><p></p>"); lay.replaceChildren(ld);
const pg = setInterval(() => { const p = Math.min(1, (+ld.style.getPropertyValue("--p") || 0) + .06); ld.style.setProperty("--p", p); }, 120);
const A = await io.first(), G = A.game; Object.assign(U, A.urls); clearInterval(pg);
let music; const second = (async () => { for (let n = 0; ; n++) try { const b = await io.second(); Object.assign(U, b.urls); music = b.raw.music; return; } catch (e) { if (n > 6) throw e; await wait(1500); } })();
await Promise.all([...document.fonts].filter(f => /Dela|Mp/.test(f.family)).map(f => f.load().catch(() => {}))); road.make(); hud.style.visibility = "hidden";
await video("intro"); second.then(() => snd.music(music)).catch(() => {});
{ const b = el("div", "lay", `<div class="moonT">${G.title.map(t => `<span>${esc(t)}</span>`).join("")}</div>`), f = el("div", "foot", `<p>${esc(G.sub)}</p>`), go = el("button", "go", esc(G.start)); f.append(go); b.append(f); lay.replaceChildren(b); await click(go); snd.start(); snd.tap(); second.then(() => snd.music(music)).catch(() => {}); fx.burst(...mid(go), 40, 380); }
const mute = el("button", "snd", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff0cf" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="#fff0cf"/><path class="w" d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/><path class="x" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>'); mute.setAttribute("aria-label", "Bật tắt tiếng"); mute.onclick = () => mute.classList.toggle("off", !snd.toggle()); st.append(mute);
let s = save.get(), qi = s.q || 0;
if (qi < 5) { road.at(qi, true); for (; qi < 5; qi++) { const i = qi; await new Promise(res => fx.wipe(() => { question(i).then(res); })); }; }
s = save.get(); let pi = s.p || 0; await second;
if (!pi) { await new Promise(res => fx.wipe(() => { lay.replaceChildren(); video("idle").then(res); })); const b = el("div", "lay", ""), bd = el("div", "moonB"), go = el("button", "go", esc(G.open)); bd.append(el("h3", "", esc(G.chest)), go); bd.style.gap = "18px"; hud.style.visibility = ""; b.append(bd); bd.style.top = "26cqh"; lay.replaceChildren(b); fx.rain(50); await click(go); snd.tap(); }
else await new Promise(res => fx.wipe(() => { lay.replaceChildren(); video("idle" + pi).then(res); }));
road.show(false);
let code = false;
while (!code) { const r = pi < 3 ? await puzzle(pi) : await finale(); if (r === "ok") pi++; else if (r === "code") code = true; else if (await tease() === "code") code = true; }
if (io.gate) await gate();
await openBox(); io.done(); setTimeout(() => { snd.stop(.1); vids.forEach(v => { v.pause(); v.removeAttribute("src"); v.load(); }); Object.values(U).forEach(u => URL.revokeObjectURL(u)); root.innerHTML = ""; }, 1500);
};
