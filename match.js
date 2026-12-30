// FindSocks – potrivirea șosetelor (culoare + model). Fără cameră, fără ecran, fără internet:
// funcțiile primesc o imagine ({width, height, data RGBA}, adică un ImageData) și întorc un rezultat.
//
//   const model = FSMatch.learn(imagine, {x, y, w, h});   // cadrul în care stă șoseta (în pixeli)
//   const r = FSMatch.search(imagine, model);             // r.candidates: cele mai bune 0–3 locuri
//
// Cum merge, pe scurt:
//  1. learn: separă șoseta de fundal, îi găsește 1–5 culori principale (în spațiul Lab), cât ocupă fiecare
//     și cât de des se schimbă culoarea pe fiecare direcție (dungi / buline / simplă).
//  2. search: plimbă ferestre de mai multe mărimi peste imagine și caută același amestec de culori, în mai multe
//     variante de lumină; pentru cele mai bune locuri compară și modelul.
"use strict";

const FSMatch = (() => {
  const SIDE = 288;               // latura mare a imaginii analizate
  const LEARN_SIDE = 200;
  const WL = 0.6;                 // luminozitatea contează mai puțin decât nuanța
  // reglate pe șosetele desenate din samples.js (test.html → „Pornește proba”)
  const T_ASSIGN = 25;            // cât de departe poate fi un pixel de culoarea șosetei
  const FULL_MULTI = 0.55;        // la fel ca FULL, pentru șosete cu model (marginile culorilor se amestecă)
  const LIGHT_COST = 5;           // cât „costă” să presupunem altă lumină decât la fotografiere
  const COLOR_SIGMA = 18;         // cât de repede scade siguranța când culoarea diferă
  const FREE_PLAIN = 2, FREE_MULTI = 6;   // diferențe de nuanță iertate (camera schimbă singură tonul)
  const BG = 0.82;                // penalizare când o culoare a șosetei e și culoarea fundalului
  const NONE = 255;
  const FULL = 0.75;              // de la cât acoperire a ferestrei considerăm că e plină de șosetă
  const GOOD = 0.66, MAYBE = 0.52;   // praguri: „asta e” / „poate”
  const AMBIGUOUS_CAP = 0.62;     // șosetele simple negre/albe/gri nu trec niciodată de atât

  // ---------- culori ----------
  const LIN = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
  const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);

  function linToLab(r, g, b) {
    const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505);
    const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
    const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const rgbToLab = (r, g, b) => linToLab(LIN[r], LIN[g], LIN[b]);

  function labToLin(L, a, b) {
    const y = (L + 16) / 116, x = y + a / 500, z = y - b / 200;
    const g = (v) => (v > 0.2069 ? v * v * v : (v - 16 / 116) / 7.787);
    const X = 0.9505 * g(x), Y = g(y), Z = 1.089 * g(z);
    return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z]
      .map((v) => Math.min(1, Math.max(0, v)));
  }
  function labToCss(c) {
    return "rgb(" + labToLin(c[0], c[1], c[2]).map((v) => Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055))).join(",") + ")";
  }
  const dist = (p, q, wl = WL) => Math.hypot(wl * (p[0] - q[0]), p[1] - q[1], p[2] - q[2]);
  const relight = (c, e) => { const l = labToLin(c[0], c[1], c[2]); return linToLab(...l.map((v) => Math.min(1, v * e))); };

  // ---------- imagini ----------
  // micșorare prin medie (nu sare peste pixeli, deci dungile subțiri nu dispar la întâmplare)
  function resize(img, sx, sy, sw, sh, dw, dh) {
    const out = new Uint8ClampedArray(dw * dh * 4), d = img.data, W = img.width, H = img.height;
    for (let y = 0; y < dh; y++) {
      const y0 = Math.max(0, Math.min(H - 1, Math.floor(sy + (y * sh) / dh))), y1 = Math.max(y0 + 1, Math.min(H, Math.floor(sy + ((y + 1) * sh) / dh)));
      for (let x = 0; x < dw; x++) {
        const x0 = Math.max(0, Math.min(W - 1, Math.floor(sx + (x * sw) / dw))), x1 = Math.max(x0 + 1, Math.min(W, Math.floor(sx + ((x + 1) * sw) / dw)));
        let r = 0, g = 0, b = 0, n = 0;
        for (let yy = y0; yy < y1; yy++) for (let xx = x0, i = (yy * W + x0) * 4; xx < x1; xx++, i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
        const o = (y * dw + x) * 4;
        out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
      }
    }
    return { width: dw, height: dh, data: out };
  }
  function fit(img, side) {
    const s = Math.min(1, side / Math.max(img.width, img.height));
    return s === 1 ? img : resize(img, 0, 0, img.width, img.height, Math.max(1, Math.round(img.width * s)), Math.max(1, Math.round(img.height * s)));
  }
  function toLab(img) {
    const n = img.width * img.height, out = new Float32Array(n * 3), d = img.data;
    for (let i = 0; i < n; i++) { const c = rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2]; }
    return out;
  }
  // sumă pe orice dreptunghi în timp constant
  function integral(W, H, val) {
    const S = new Float64Array((W + 1) * (H + 1));
    for (let y = 0; y < H; y++) { let row = 0; for (let x = 0; x < W; x++) { row += val(y * W + x); S[(y + 1) * (W + 1) + x + 1] = S[y * (W + 1) + x + 1] + row; } }
    return S;
  }
  const rect = (S, W, x, y, w, h) => S[(y + h) * (W + 1) + x + w] - S[y * (W + 1) + x + w] - S[(y + h) * (W + 1) + x] + S[y * (W + 1) + x];

  // ---------- gruparea culorilor (k-means, mereu același rezultat pentru aceeași poză) ----------
  function kmeans(lab, idx, K) {
    const step = Math.max(1, Math.floor(idx.length / 4000)), pts = [];
    for (let i = 0; i < idx.length; i += step) pts.push([lab[idx[i] * 3], lab[idx[i] * 3 + 1], lab[idx[i] * 3 + 2]]);
    if (!pts.length) return [];
    const mean = [0, 0, 0]; pts.forEach((p) => { for (let j = 0; j < 3; j++) mean[j] += p[j] / pts.length; });
    // primul centru: cel mai aproape de medie; apoi mereu cel mai îndepărtat, dar nu pixeli rătăciți (percentila 98)
    let cs = [pts.reduce((a, p) => (dist(p, mean) < dist(a, mean) ? p : a), pts[0])];
    while (cs.length < K) {
      const ds = pts.map((p) => [Math.min(...cs.map((c) => dist(p, c))), p]).sort((a, b) => a[0] - b[0]);
      const far = ds[Math.floor(ds.length * 0.98)] || ds[ds.length - 1];
      if (far[0] < 4) break;
      cs.push(far[1]);
    }
    let count = [];
    for (let it = 0; it < 10; it++) {
      const sum = cs.map(() => [0, 0, 0, 0]);
      for (const p of pts) { let b = 0, bd = 1e9; for (let k = 0; k < cs.length; k++) { const q = dist(p, cs[k]); if (q < bd) { bd = q; b = k; } } const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
      cs = cs.map((c, k) => (sum[k][3] ? [sum[k][0] / sum[k][3], sum[k][1] / sum[k][3], sum[k][2] / sum[k][3]] : c));
      count = sum.map((s) => s[3]);
    }
    return cs.map((c, k) => ({ c, w: count[k] / pts.length })).filter((x) => x.w > 0);
  }
  function nearest(lab, i, cs) {
    let b = 0, bd = 1e9; const p = [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]];
    for (let k = 0; k < cs.length; k++) { const q = dist(p, cs[k]); if (q < bd) { bd = q; b = k; } }
    return b;
  }
  // unește nuanțele apropiate (umbrele aceleiași culori) și aruncă resturile
  function palette(lab, idx) {
    const cl = kmeans(lab, idx, 6);
    for (;;) {
      let best = null;
      for (let i = 0; i < cl.length; i++) for (let j = i + 1; j < cl.length; j++) {
        const q = dist(cl[i].c, cl[j].c); if (q < 14 && (!best || q < best[0])) best = [q, i, j];
      }
      if (!best) break;
      const [, i, j] = best, a = cl[i], b = cl[j], w = a.w + b.w;
      cl[i] = { c: a.c.map((v, n) => (v * a.w + b.c[n] * b.w) / w), w }; cl.splice(j, 1);
    }
    const keep = cl.filter((x) => x.w >= 0.05).sort((a, b) => b.w - a.w).slice(0, 5);
    const tot = keep.reduce((s, x) => s + x.w, 0) || 1;
    return keep.map((x) => ({ c: x.c, w: x.w / tot }));
  }

  // ---------- modelul (dungi, buline…) ----------
  // Cât de des diferă culoarea la distanța d, pe 8 direcții. Dungi: mult pe o direcție, deloc pe cealaltă.
  const DS = [2, 4, 7], DIRS = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8)]);
  function pattern(lbl, W, x0, y0, w, h) {
    const T = [];
    for (const d of DS) T.push(DIRS.map(([ax, ay]) => {
      const dx = Math.round(ax * d), dy = Math.round(ay * d); let n = 0, diff = 0;
      for (let y = y0; y < y0 + h - dy; y++) for (let x = Math.max(x0, x0 - dx); x < x0 + w - Math.max(0, dx); x++) {
        const a = lbl[y * W + x]; if (a === NONE) continue;
        const b = lbl[(y + dy) * W + x + dx]; if (b === NONE) continue;
        n++; if (a !== b) diff++;
      }
      return n > 20 ? diff / n : 0;
    }));
    const curve = T.map((t) => t.reduce((s, v) => s + v, 0) / t.length);
    return { curve };
  }
  // Au marginile din model o singură direcție (dungi → aproape 1) sau toate direcțiile (buline, romburi → aproape 0)?
  // S = câți pixeli au culorile șosetei; marginea dintre șosetă și fundal nu se numără.
  function direction(rgb, S, W, H, x0, y0, s) {
    const h = s >> 1; let num = 0, den = 0;
    for (let q = 0; q < 4; q++) {   // pe sferturi, ca o șosetă îndoită să nu strice măsura
      let xx = 0, yy = 0, xy = 0;
      const ax = Math.max(2, x0 + (q & 1) * h), ay = Math.max(2, y0 + (q >> 1) * h), bx = Math.min(W - 3, x0 + (q & 1) * h + h), by = Math.min(H - 3, y0 + (q >> 1) * h + h);
      for (let y = ay; y < by; y++) for (let x = ax; x < bx; x++) {
        let n = 0; for (const t of S) n += rect(t, W, x - 2, y - 2, 5, 5);
        if (n < 15) continue;
        const i = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) { const gx = rgb[i + 4 + c] - rgb[i - 4 + c], gy = rgb[i + W * 4 + c] - rgb[i - W * 4 + c]; xx += gx * gx; yy += gy * gy; xy += gx * gy; }
      }
      num += Math.hypot(xx - yy, 2 * xy); den += xx + yy;
    }
    return den ? num / den : 0;
  }
  function patternSim(a, b) {
    let dT = 0; for (let i = 0; i < DS.length; i++) dT += Math.abs(a.curve[i] - b.curve[i]) / (a.curve[i] + b.curve[i] + 0.12) / DS.length;
    const busy = Math.min(1, Math.min(Math.max(...a.curve), Math.max(...b.curve)) / 0.12);
    return Math.max(0, 1 - 0.55 * dT - 0.9 * busy * Math.max(0, Math.abs(a.aniso - b.aniso) - 0.15));
  }

  // De câte ori intri și ieși din culorile șosetei pe o linie. Marginea unei șosete: 1–2; dungile altei șosete: multe.
  function crossings(lbl, W, x0, y0, s) {
    let a = 0, b = 0, rows = 0;
    for (let j = 1; j < s; j += 3) { rows++; for (let i = 2; i < s; i++) {
      const p = (y0 + j) * W + x0 + i, q = (y0 + i) * W + x0 + j;
      if ((lbl[p] === NONE) !== (lbl[p - 1] === NONE)) a++;
      if ((lbl[q] === NONE) !== (lbl[q - W] === NONE)) b++;
    } }
    return Math.max(a, b) / rows;
  }

  // ---------- 1. învățarea ----------
  function segment(lab, W, H, box) {
    const n = W * H, all = Array.from({ length: n }, (_, i) => i);
    const cs = kmeans(lab, all, 8).map((x) => x.c), lbl = new Uint8Array(n);
    const inC = new Float64Array(cs.length), inR = new Float64Array(cs.length); let nC = 0, nR = 0;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    for (let i = 0; i < n; i++) {
      const x = i % W, y = (i / W) | 0, k = (lbl[i] = nearest(lab, i, cs));
      if (Math.abs(x - cx) < box.w * 0.25 && Math.abs(y - cy) < box.h * 0.25) { inC[k]++; nC++; }
      if (x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) { inR[k]++; nR++; }
    }
    if (nR < n * 0.05) return null;
    const fg = cs.map((_, k) => inC[k] / nC > 0.02 && inC[k] / nC > 1.7 * (inR[k] / nR));
    let m = new Uint8Array(n);
    for (let i = 0; i < n; i++) m[i] = fg[lbl[i]] ? 1 : 0;
    // curățenie: păstrăm doar pixelii cu destui vecini
    const major = (src, r, thr) => {
      const S = integral(W, H, (i) => src[i]), o = new Uint8Array(n);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const a = Math.max(0, x - r), b = Math.max(0, y - r), w = Math.min(W, x + r + 1) - a, h = Math.min(H, y + r + 1) - b;
        o[y * W + x] = rect(S, W, a, b, w, h) >= thr * w * h ? 1 : 0;
      }
      return o;
    };
    m = major(m, 1, 0.5);
    // o dungă de culoarea fundalului, prinsă între două dungi ale șosetei, face parte din șosetă
    const gap = Math.round(Math.max(W, H) * 0.13), add = new Uint8Array(n);
    const fill = (start, step, len) => { let last = -1; for (let i = 0, p = start; i < len; i++, p += step) if (m[p]) { if (last >= 0 && i - last > 1 && i - last <= gap) for (let q = last + 1; q < i; q++) add[start + q * step]++; last = i; } };
    for (let y = 0; y < H; y++) fill(y * W, 1, W);
    for (let x = 0; x < W; x++) fill(x, W, H);
    for (let i = 0; i < n; i++) if (add[i]) m[i] = 1;
    m = major(m, 2, 0.55);
    // cea mai mare bucată
    const seen = new Int32Array(n).fill(-1), st = new Int32Array(n); let bestId = -1, bestN = 0;
    for (let s = 0, id = 0; s < n; s++) if (m[s] && seen[s] < 0) {
      let top = 0, cnt = 0; st[top++] = s; seen[s] = id;
      while (top) {
        const p = st[--top], x = p % W; cnt++;
        for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, p - W, p + W]) if (q >= 0 && q < n && m[q] && seen[q] < 0) { seen[q] = id; st[top++] = q; }
      }
      if (cnt > bestN) { bestN = cnt; bestId = id; } id++;
    }
    if (bestN < box.w * box.h * 0.08) return null;
    for (let i = 0; i < n; i++) m[i] = seen[i] === bestId && bestId >= 0 ? 1 : 0;
    return m;
  }

  function scaleModel(img, mask) {
    const W = img.width, H = img.height, lab = toLab(img), inner = [];
    for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = y * W + x; if (mask[i] && mask[i - 2] && mask[i + 2] && mask[i - 2 * W] && mask[i + 2 * W]) inner.push(i); }
    if (inner.length < 60) return null;
    const pal = palette(lab, inner), lbl = new Uint8Array(W * H).fill(NONE), cs = pal.map((p) => p.c);
    if (!pal.length) return null;
    for (const i of inner) lbl[i] = nearest(lab, i, cs);
    // modelul se măsoară pe bucăți mici, ca o șosetă îndoită să nu încurce direcțiile
    const S = integral(W, H, (i) => (lbl[i] !== NONE ? 1 : 0)), ws = Math.max(18, Math.round(Math.min(W, H) * 0.2)), pats = [];
    for (let y = 0; y + ws <= H; y += ws >> 1) for (let x = 0; x + ws <= W; x += ws >> 1) if (rect(S, W, x, y, ws, ws) > 0.75 * ws * ws) pats.push(Object.assign(pattern(lbl, W, x, y, ws, ws), { aniso: direction(img.data, [S], W, H, x, y, ws) }));
    if (!pats.length) pats.push(Object.assign(pattern(lbl, W, 0, 0, W, H), { aniso: direction(img.data, [S], W, H, 0, 0, Math.min(W, H)) }));
    const avg = (g) => pats.reduce((s, p) => s + g(p), 0) / pats.length;
    const wsum = pats.reduce((s, p) => s + Math.max(...p.curve), 0) || 1;
    const pat = { curve: DS.map((_, i) => avg((p) => p.curve[i])), aniso: pats.reduce((s, p) => s + p.aniso * Math.max(...p.curve), 0) / wsum };
    return { pal, pat };
  }

  // tabel: pentru fiecare culoare posibilă (32×32×32), ce culoare a șosetei este – pe câte o variantă de lumină
  const Q = new Float32Array(32768 * 3);
  for (let i = 0; i < 32768; i++) { const e = (v) => Math.min(255, v * 8 + 4); Q.set(rgbToLab(e(i >> 10), e((i >> 5) & 31), e(i & 31)), i * 3); }
  function buildLut(pal, e) {
    const cs = pal.map((p) => (e === 1 ? p.c : relight(p.c, e))), lut = new Uint8Array(32768);
    for (let i = 0; i < 32768; i++) {
      let b = NONE, bd = T_ASSIGN;
      for (let k = 0; k < cs.length; k++) { const q = Math.hypot(WL * (Q[i * 3] - cs[k][0]), Q[i * 3 + 1] - cs[k][1], Q[i * 3 + 2] - cs[k][2]); if (q < bd) { bd = q; b = k; } }
      lut[i] = b;
    }
    return { lut, cs, e };
  }

  // iso: șoseta gata separată de podea (FSPairs.isolate) – { W, H, mask, box } pe imaginea micșorată
  function learn(img, box, iso) {
    if (iso) { const k = img.width / iso.W; box = { x: iso.box.x * k, y: iso.box.y * k, w: iso.box.w * k, h: iso.box.h * k }; }
    box = box || { x: img.width * 0.18, y: img.height * 0.18, w: img.width * 0.64, h: img.height * 0.64 };
    const mg = iso ? 0.06 : 0.2, sx = Math.max(0, box.x - box.w * mg), sy = Math.max(0, box.y - box.h * mg);
    const sw = Math.min(img.width, box.x + box.w * (1 + mg)) - sx, sh = Math.min(img.height, box.y + box.h * (1 + mg)) - sy;
    const s = Math.min(1, LEARN_SIDE / Math.max(sw, sh)), W = Math.max(8, Math.round(sw * s)), H = Math.max(8, Math.round(sh * s));
    const crop = resize(img, sx, sy, sw, sh, W, H);
    const b = { x: (box.x - sx) * s, y: (box.y - sy) * s, w: box.w * s, h: box.h * s };
    let mask;
    if (iso) {
      mask = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) mask[y * W + x] = iso.mask[Math.min(iso.H - 1, Math.floor(((sy + ((y + 0.5) * sh) / H) * iso.H) / img.height)) * iso.W + Math.min(iso.W - 1, Math.floor(((sx + ((x + 0.5) * sw) / W) * iso.W) / img.width))];
    } else {
      mask = segment(toLab(crop), W, H, b);
      if (mask) {   // dacă „șoseta” se lipește de marginile pozei, probabil am prins podeaua
        let edge = 0; for (let x = 0; x < W; x++) edge += mask[x] + mask[(H - 1) * W + x]; for (let y = 0; y < H; y++) edge += mask[y * W] + mask[y * W + W - 1];
        if (edge > (W + H) * 0.16) mask = null;
      }
    }
    const separated = !!mask;
    if (!mask) {   // nu se vede clar unde se termină șoseta: luăm mijlocul cadrului
      mask = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.abs(x - b.x - b.w / 2) < b.w * 0.27 && Math.abs(y - b.y - b.h / 2) < b.h * 0.27) mask[y * W + x] = 1;
    }
    const m1 = scaleModel(crop, mask);
    if (!m1) return null;
    const plain = m1.pal[0].w > 0.88;
    const chroma = Math.max(...m1.pal.map((p) => Math.hypot(p.c[1], p.c[2])));
    const neutral = plain && chroma < (m1.pal[0].c[0] > 80 ? 13 : 10);
    const variants = [m1];
    if (!plain) {   // în grămadă șoseta se vede mai mică: dungile subțiri se amestecă, deci o învățăm și de departe
      for (const z of [0.68, 0.45]) {
      const w2 = Math.round(W * z), h2 = Math.round(H * z), small = resize(crop, 0, 0, W, H, w2, h2), mk = new Uint8Array(w2 * h2);
      for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) mk[y * w2 + x] = mask[Math.min(H - 1, Math.round(y / z)) * W + Math.min(W - 1, Math.round(x / z))];
      const m2 = scaleModel(small, mk); if (m2) variants.push(m2);
      }
    }
    const passes = [];
    const lights = (neutral ? [0.75, 0.87, 1, 1.15, 1.3] : [0.42, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.12, 1.27, 1.45, 1.7, 2]).map((e, i) => ({ e, i, cost: LIGHT_COST * Math.abs(Math.log(e)) }));
    variants.forEach((v, vi) => { for (const e of neutral ? [1, 0.8, 1.25] : [1, 0.72, 0.5, 1.4, 1.9]) passes.push(Object.assign(buildLut(v.pal, e), { pal: v.pal, lit: lights.map((l) => v.pal.map((p) => relight(p.c, l.e))), pat: v.pat, v: vi, prior: e === 1 ? 1 : e < 0.6 || e > 1.6 ? 0.95 : 0.98 })); });
    const busy = Math.max(...m1.pat.curve), L = m1.pal[0].c[0];
    return {
      passes, lights, separated, plain, neutral,
      tone: neutral ? (L < 34 ? "black" : L > 72 ? "white" : "grey") : null,
      kind: plain ? "plain" : m1.pat.curve[0] < 0.07 ? "blocks" : m1.pat.aniso > 0.5 ? "stripes" : "pattern",
      colors: m1.pal.map((p) => ({ css: labToCss(p.c), share: p.w, lab: p.c })), pattern: m1.pat,
      preview: { width: W, height: H, data: crop.data, mask, rect: { x: sx, y: sy, w: sw, h: sh } },
    };
  }

  // ---------- 2. căutarea ----------
  function search(img, model, opts = {}) {
    const im = fit(img, SIDE), W = im.width, H = im.height, n = W * H, d = im.data;
    const code = new Uint16Array(n), min = Math.min(W, H);
    for (let i = 0; i < n; i++) code[i] = ((d[i * 4] >> 3) << 10) | ((d[i * 4 + 1] >> 3) << 5) | (d[i * 4 + 2] >> 3);
    const raw = [], sizes = [0.15, 0.22, 0.32, 0.46].map((s) => Math.round(s * min));
    const maps = model.passes.map((ps) => {
      const lbl = new Uint8Array(n); let on = 0;
      for (let i = 0; i < n; i++) { lbl[i] = ps.lut[code[i]]; if (lbl[i] !== NONE) on++; }
      return { lbl, cover: on / n, S: ps.pal.map((_, k) => integral(W, H, (i) => (lbl[i] === k ? 1 : 0))) };
    });
    model.passes.forEach((ps, pi) => {
      const { S } = maps[pi];
      sizes.forEach((s, si) => {
        const step = Math.max(3, s >> 2), area = s * s, bonus = 0.93 + 0.07 * Math.min(1, si / 2);
        for (let y = 0; y + s <= H; y += step) for (let x = 0; x + s <= W; x += step) {
          // șoseta e îngustă, deci fereastra prinde și puțin fundal: comparăm amestecul din partea care seamănă
          let cov = 0, inter = 0; const p = [];
          for (let k = 0; k < S.length; k++) cov += p[k] = rect(S[k], W, x, y, s, s) / area;
          if (cov < 0.4) continue;
          for (let k = 0; k < S.length; k++) inter += Math.min(p[k] / cov, ps.pal[k].w);
          inter *= Math.min(1, cov / (model.plain ? FULL : FULL_MULTI));
          const c = inter * bonus * ps.prior;
          if (c > 0.5) raw.push({ x, y, s, pi, inter, c });
        }
      });
    });
    raw.sort((a, b) => b.c - a.c);
    // rărim ferestrele aproape identice, apoi verificăm atent ce rămâne
    const picked = [], ps0 = (q) => model.passes[q.pi].v;   // păstrăm câte una pentru fiecare mărime și depărtare
    for (const r of raw) {
      if (picked.length >= 80) break;
      if (!picked.some((p) => Math.abs(p.x + p.s / 2 - r.x - r.s / 2) < 0.35 * p.s && Math.abs(p.y + p.s / 2 - r.y - r.s / 2) < 0.35 * p.s && p.s === r.s && ps0(p) === ps0(r))) picked.push(r);
    }
    for (const r of picked) {
      const ps = model.passes[r.pi], lbl = maps[r.pi].lbl, px = ps.pal.map(() => []);
      const st = r.s > 40 ? 3 : 2; let tot = 0;
      for (let y = r.y; y < r.y + r.s; y += st) for (let x = r.x; x < r.x + r.s; x += st) {
        const i = y * W + x, k = lbl[i]; if (k === NONE) continue;
        px[k].push(rgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2])); tot++;
      }
      // Ce lumină explică cel mai bine culorile de aici? Numărăm doar cei mai buni 60% din pixeli:
      // la marginea dungilor și a bulinelor culorile se amestecă și ar strica media.
      let dd = 1e9;
      for (const L of model.lights) {
        if (Math.abs(Math.log(L.e / ps.e)) > 0.6) continue;
        let q = 0;
        px.forEach((list, k) => { if (!list.length) return;
          const ds = Float32Array.from(list, (c) => dist(c, ps.lit[L.i][k])).sort(), n6 = Math.ceil(ds.length * 0.6);
          let t = 0; for (let j = 0; j < n6; j++) t += ds[j];
          q += (list.length / tot) * (t / n6); });
        dd = Math.min(dd, Math.max(0, q - (model.plain ? FREE_PLAIN : FREE_MULTI)) + L.cost);
      }
      r.color = Math.exp(-Math.pow(dd / COLOR_SIGMA, 2));
      if (r.inter * r.color < 0.3) { r.score = 0; continue; }   // fără șanse: nu mai pierdem timp
      r.pt = pattern(lbl, W, r.x, r.y, r.s, r.s); r.pt.aniso = model.plain ? 0 : direction(d, maps[r.pi].S, W, H, r.x, r.y, r.s);
      r.pattern = patternSim(ps.pat, r.pt);
      r.clean = Math.max(0.4, 1 - 0.14 * Math.max(0, crossings(lbl, W, r.x, r.y, r.s) - 1.7));
      // și tot ce e în jur are culoarea șosetei? Atunci e cearșaful sau covorul (ori telefonul e lipit de șosetă)
      const R = Math.round(Math.max(r.s, min * 0.3) * 1.1), ax = Math.max(0, r.x + (r.s >> 1) - R), ay = Math.max(0, r.y + (r.s >> 1) - R), aw = Math.min(W, r.x + (r.s >> 1) + R) - ax, ah = Math.min(H, r.y + (r.s >> 1) + R) - ay;
      r.flood = maps[r.pi].S.reduce((q, S) => q + rect(S, W, ax, ay, aw, ah), 0) / (aw * ah) > 0.75;
      // o culoare a șosetei care umple imaginea e, cel mai probabil, fundalul: suntem mai puțin siguri
      const bg = maps[r.pi].S.some((S) => S[S.length - 1] / n > 0.35);
      const sure = !model.plain && r.pattern > 0.88 && Math.max(...r.pt.curve) > 0.3;   // modelul se vede clar: fundalul nu mai încurcă
      if (sure) r.flood = false;
      r.score = (sure ? (bg ? 0.94 : 1) : r.flood ? 0.6 : bg ? BG : 1) * r.inter * r.clean * (0.93 + 0.07 * Math.min(1, sizes.indexOf(r.s) / 2)) * ps.prior * r.color * r.pattern;
      if (!model.plain) r.score = Math.pow(r.score, 0.8);
    }
    picked.sort((a, b) => b.score - a.score);
    // două ferestre legate printr-un drum de aceeași culoare sunt aceeași șosetă
    const out = [];
    for (const r of picked) {
      if (r.score < MAYBE * 0.8) break;
      const cx = r.x + r.s / 2, cy = r.y + r.s / 2;
      const host = out.find((o) => {
        if (Math.hypot(o.cx - cx, o.cy - cy) < (o.s + r.s) * 0.7) return true;
        let ok = 0; const N = 14, lbl = maps[o.pi].lbl;
        for (let j = 0; j <= N; j++) { const p = Math.round(o.cy + ((cy - o.cy) * j) / N) * W + Math.round(o.cx + ((cx - o.cx) * j) / N); if (lbl[p] !== NONE) ok++; }
        return ok >= N * 0.9;
      });
      if (host) { if (r.score > host.score * 0.85 && Math.max(Math.max(host.x1, r.x + r.s) - Math.min(host.x0, r.x), Math.max(host.y1, r.y + r.s) - Math.min(host.y0, r.y)) < min * 0.6) { host.x0 = Math.min(host.x0, r.x); host.y0 = Math.min(host.y0, r.y); host.x1 = Math.max(host.x1, r.x + r.s); host.y1 = Math.max(host.y1, r.y + r.s); } continue; }
      out.push(Object.assign(r, { cx, cy, x0: r.x, y0: r.y, x1: r.x + r.s, y1: r.y + r.s }));
      if (out.length >= 6) break;
    }
    const cands = out.slice(0, opts.max || 3).map((o) => ({
      score: model.neutral ? Math.min(AMBIGUOUS_CAP, o.score) : o.score, raw: o.score,
      x: o.cx / W, y: o.cy / H,                                    // punctul cel mai sigur (0–1)
      box: { x: o.x0 / W, y: o.y0 / H, w: (o.x1 - o.x0) / W, h: (o.y1 - o.y0) / H },
      parts: { mix: o.inter, clean: o.clean, color: o.color, pattern: o.pattern },
    }));
    const best = cands[0];
    return {
      candidates: cands,
      level: !best || best.raw < MAYBE ? "none" : model.neutral ? "ambiguous" : best.score >= GOOD ? "good" : "maybe",
      twins: cands.length > 1 && cands[1].raw > best.raw * 0.93 && cands[1].raw >= MAYBE,
      tooClose: !!best && out[0].flood,   // culoarea umple tot ecranul: prea aproape sau e chiar fundalul
    };
  }

  // procentul arătat omului: nu promitem niciodată 100%
  const percent = (score) => Math.round(Math.max(5, Math.min(96, score * 100 * 1.04)));

  // folosite și de pairs.js
  const tools = { toLab, kmeans, integral, rect, resize, fit, dist, scaleModel, patternSim, labToCss, labToLin, linToLab, LIN, relight };
  return { learn, search, resize, percent, GOOD, MAYBE, SIDE, tools };
})();
if (typeof module !== "undefined") module.exports = FSMatch;
