// FindSocks – „Împerechează tot” cu ajutorul lui Claude (opțional).
// Cheia o lipește omul în aplicație și rămâne doar în telefonul lui: NU se scrie niciodată în cod, pagina e publică.
// Fără cheie, fără internet sau la orice eroare, aplicația folosește potrivirea de pe telefon (pairs.js).
"use strict";

const FSAI = (() => {
  const SLOT = "fs_claude_key", MODEL = "claude-opus-5-6", WAIT = 45000;
  const cfg = { url: "https://api.anthropic.com" };
  const key = () => { try { return localStorage.getItem(SLOT) || ""; } catch (_) { return ""; } };
  const save = (k) => { try { if (k) localStorage.setItem(SLOT, k); else localStorage.removeItem(SLOT); return key() === k; } catch (_) { return false; } };
  const headers = (k) => ({ "x-api-key": k, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" });

  const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
  const int = { type: "integer" }, list = (items) => ({ type: "array", items });
  const SCHEMA = obj({
    socks: list(obj({ id: int, x1: int, y1: int, x2: int, y2: int, px: int, py: int })),
    pairs: list(obj({ a: int, b: int, sure: { type: "boolean" }, why: { type: "string" } })),
  });
  const prompt = (w, h, lang) => `This photo shows individual socks scattered on the floor; some touch or overlap. List every sock with a tight bounding box (x1,y1 top left, x2,y2 bottom right) and a point (px,py) that lies on the visible fabric near the middle of that sock, all in absolute pixels (the image is ${w}x${h}). Then list which socks are matching pairs: same design, colour, length and material. Socks may be folded, turned over or partly hidden. Only list real pairs; many socks may have no partner in the photo, and each sock belongs to at most one pair. Set sure to false when they merely look alike. In "why", tell the owner in ${lang}, in one short playful sentence of at most 12 words, what the two have in common.`;

  // greșelile, pe înțelesul omului
  class Trouble extends Error { constructor(text) { super(text); this.text = text; } }
  function reason(status, body) {
    const m = String((body && body.error && body.error.message) || "");
    if (/credit balance/i.test(m)) return "Contul Claude nu mai are credit.";
    if (status === 401 || status === 403) return "Claude nu recunoaște cheia. Verific-o pe prima pagină.";
    if (status === 429) return "Claude a atins limita. Mai încearcă peste un minut.";
    return "Claude e ocupat acum.";
  }
  async function call(path, k, body, ms) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
    try {
      const r = await fetch(cfg.url + path, { method: body ? "POST" : "GET", signal: stop.signal, headers: { ...headers(k), ...(body ? { "content-type": "application/json", "anthropic-beta": "server-side-fallback-2026-07-01" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      const d = await r.json().catch(() => null);
      if (!r.ok || !d) throw new Trouble(reason(r.status, d));
      return d;
    } catch (e) { throw e instanceof Trouble ? e : new Trouble(stop.signal.aborted ? "Claude nu a răspuns la timp." : "Nu ajung la Claude. Verifică internetul."); } finally { clearTimeout(timer); }
  }
  const check = (k) => call("/v1/models/" + MODEL, k, null, 15000);   // gratuit: doar întreabă dacă cheia e bună

  // răspunsul lui Claude → aceeași formă ca FSPairs.analyze
  function shape(d, W, H) {
    const lim = (v, m) => Math.max(0, Math.min(m, v)), at = new Map(), socks = [];
    for (const s of d.socks) {
      const x0 = lim(Math.min(s.x1, s.x2), W), x1 = lim(Math.max(s.x1, s.x2), W), y0 = lim(Math.min(s.y1, s.y2), H), y1 = lim(Math.max(s.y1, s.y2), H);
      if (x1 - x0 < 4 || y1 - y0 < 4 || at.has(s.id)) continue;
      // chenar cu colțuri rotunjite, din puncte la distanțe egale
      const outline = [], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, a = (x1 - x0) / 2, b = (y1 - y0) / 2, pt = (q) => { const c = Math.cos(q), n = Math.sin(q); return [cx + a * Math.sign(c) * Math.pow(Math.abs(c), 0.6), cy + b * Math.sign(n) * Math.pow(Math.abs(n), 0.6)]; };
      for (let i = 0, p = pt(0); i < 180; i++) { const q = pt(((i + 1) / 180) * 2 * Math.PI), m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / (W / 400))); for (let k = 0; k < m; k++) outline.push((p[0] + ((q[0] - p[0]) * k) / m) / W, (p[1] + ((q[1] - p[1]) * k) / m) / H); p = q; }
      at.set(s.id, socks.length);
      socks.push({ x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H, cx: Math.max(x0, Math.min(x1, s.px)) / W, cy: Math.max(y0, Math.min(y1, s.py)) / H, outline });
    }
    const used = new Set(), pairs = [];
    for (const p of d.pairs) { const a = at.get(p.a), b = at.get(p.b); if (a == null || b == null || a === b || used.has(a) || used.has(b)) continue; used.add(a); used.add(b); pairs.push({ a, b, sure: p.sure, why: p.why }); }
    pairs.sort((p, q) => q.sure - p.sure);
    return { ai: true, socks, pairs, singles: socks.map((_, i) => i).filter((i) => !used.has(i)) };
  }
  async function analyze(canvas, lang) {
    const W = canvas.width, H = canvas.height, data = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
    const r = await call("/v1/messages", key(), {
      model: MODEL, max_tokens: 16000, fallbacks: "default", output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: "image/jpeg", data } }, { type: "text", text: prompt(W, H, lang) }] }],
    }, WAIT);
    if (r.stop_reason !== "end_turn") throw new Trouble("Claude nu a putut citi poza.");
    try { return shape(JSON.parse(r.content.filter((c) => c.type === "text").pop().text), W, H); } catch (_) { throw new Trouble("Claude nu a putut citi poza."); }
  }
  return { key, save, check, analyze, shape, cfg };
})();
