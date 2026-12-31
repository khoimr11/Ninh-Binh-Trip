"use strict";
(() => {
  const $ = i => document.getElementById(i);
  for (const k of ["ck", "ct", "pk", "pt"]) $(k).oninput = () => { $(k).value = chot.clean(k, $(k).value); };
  $("f").onsubmit = async e => {
    e.preventDefault(); $("out").hidden = true;
    const v = {}, f = [];
    for (const k of ["ck", "ct", "pk", "pt", "q"]) { v[k] = $(k).value; const c = chot.clean(k, v[k]); if (!c) continue; if (k !== "q" && c.length < 4) { $("msg").textContent = "Có mục chưa đủ 4 số."; $(k).focus(); return; } f.push(k); }
    if (f.includes("q") !== !!$("qq").value.trim()) { $("msg").textContent = "Câu hỏi và câu trả lời phải đi cùng nhau."; return; }
    if (f.length < 2) { $("msg").textContent = "Điền ít nhất hai mục nhé."; return; }
    $("go").disabled = true; $("msg").textContent = "Đang tính, đợi vài giây…";
    try {
      const o = { f, k: await chot.key(f, v) }; if (f.includes("q")) o.q = $("qq").value.trim();
      $("code").textContent = "CHOT1." + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") + ".HET";
      $("msg").textContent = ""; $("out").hidden = false; $("out").scrollIntoView({ behavior: "smooth" });
    } catch { $("msg").textContent = "Trình duyệt này không tính được, bạn mở bằng Safari hoặc Chrome nhé."; }
    $("go").disabled = false;
  };
  $("cp").onclick = async () => { try { await navigator.clipboard.writeText($("code").textContent); $("cp").textContent = "Đã chép"; } catch { getSelection().selectAllChildren($("code")); } };
})();
