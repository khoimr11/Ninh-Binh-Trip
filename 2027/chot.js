"use strict";
/* cửa đầu: các số riêng là một phần của chìa giải mã, tính ngay trên máy, không gửi đi đâu */
window.chot = {
  async key(v) {
    const e = new TextEncoder(), b = await crypto.subtle.importKey("raw", e.encode(v.join("|")), "PBKDF2", false, ["deriveBits"]);
    const d = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: e.encode("chuyen-xe-2027/cua-dau/v2"), iterations: 3000000 }, b, 256);
    return btoa(String.fromCharCode(...new Uint8Array(d)));
  },
  /* hiện cửa, chờ tới khi thử(key) trả về true */
  ask(root, tryKey) {
    root.innerHTML = '<div class="st"><video class="on" src="trang.mp4" poster="trang.jpg" autoplay muted loop playsinline webkit-playsinline></video><div class="lay"><form class="moonB gate" autocomplete="off" novalidate><h3>Cửa này chỉ hai đứa mình mở được, nhập 4 số cuối nha</h3><div class="gg"></div><button class="go" type="submit">Mở cửa</button></form><p class="hint" role="status">Không nhớ số nào thì hỏi anh nha</p></div></div>';
    const f = root.querySelector("form"), g = root.querySelector(".gg"), msg = root.querySelector(".hint"), go = root.querySelector(".go"); let miss = 0;
    const I = ["CCCD của Khôi", "CCCD của Thư", "SĐT của Khôi", "SĐT của Thư"].map((t, n) => {
      const l = document.createElement("label"), s = document.createElement("span"), i = document.createElement("input"); s.textContent = t; i.type = "text"; i.inputMode = "numeric"; i.autocomplete = "off"; i.maxLength = 4; i.enterKeyHint = n < 3 ? "next" : "go"; l.append(s, i); g.append(l);
      i.oninput = () => { i.value = i.value.replace(/\D/g, "").slice(0, 4); if (i.value.length === 4) I[n + 1]?.focus(); }; return i;
    });
    return new Promise(done => f.onsubmit = async e => {
      e.preventDefault(); if (go.disabled) return; const lack = I.find(i => i.value.length < 4); if (lack) { lack.focus(); return; }
      go.disabled = true; document.activeElement?.blur(); msg.textContent = "Đang mở, em đợi vài giây nha"; await new Promise(r => setTimeout(r, 60)); let ok = null, k;
      try { k = await this.key(I.map(i => i.value)); ok = await tryKey(k); } catch {}
      if (ok) return done(k);
      navigator.vibrate?.(60); g.classList.remove("bad"); void g.offsetWidth; g.classList.add("bad"); msg.textContent = ok === null ? "Mạng hơi yếu, em thử lại nha" : "Có số chưa khớp, em dò lại nha"; if (ok === false) await new Promise(r => setTimeout(r, Math.min(30000, 1000 * 2 ** miss++))); go.disabled = false;
    });
  }
};
