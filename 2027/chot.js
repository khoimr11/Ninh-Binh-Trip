"use strict";
/* chốt cuối: biến các số riêng thành một phần của chìa giải mã. Tính ngay trên máy, không gửi đi đâu. */
window.chot = (() => {
  const F = { ck: ["CCCD Khôi, 4 số cuối", 1], ct: ["CCCD Thư, 4 số cuối", 1], pk: ["SĐT Khôi, 4 số cuối", 1], pt: ["SĐT Thư, 4 số cuối", 1], q: ["Câu bí mật", 0] };
  const clean = (k, v) => F[k][1] ? v.replace(/\D/g, "").slice(0, 4) : v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[đĐ]/g, "d").toLowerCase().replace(/[^a-z0-9]/g, "");
  async function key(fields, vals) {
    const e = new TextEncoder(), s = fields.map(k => k + "=" + clean(k, vals[k] || "")).join("|");
    const b = await crypto.subtle.importKey("raw", e.encode(s), "PBKDF2", false, ["deriveBits"]);
    const d = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: e.encode("chuyen-xe-2027/chot-cuoi/v1"), iterations: 3000000 }, b, 256);
    return btoa(String.fromCharCode(...new Uint8Array(d))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  return { F, clean, key };
})();
