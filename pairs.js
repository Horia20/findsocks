// FindSocks – „Împerechează tot”: dintr-o singură imagine cu șosete împrăștiate găsește fiecare șosetă și face perechile.
// Ca și match.js: fără cameră, fără ecran, fără internet; primește un ImageData.
//
//   const r = FSPairs.analyze(imagine);
//   r.socks: [{ x, y, w, h, outline, … }] (0–1);  r.pairs: [{ a, b, score, sure, alike }];  r.singles: [indici]
"use strict";

const FSPairs = (() => {
  const { toLab, kmeans, integral, rect, resize, fit, dist, scaleModel, patternSim, labToCss, labToLin, linToLab, LIN, relight } = FSMatch.tools;
  const SEG = 480;                     // latura mare a imaginii pe care separăm șosetele de podea
  const SOFT = 1.04;                   // cât de netă trebuie să fie marginea unei pete deschise ca să fie șosetă
  const NECK = 0.95;                     // cât de îngustă trebuie să fie „talia” ca să fie două șosete, nu una lungă
  const PAIR = 0.45, SURE = 0.68;      // de la cât le punem împreună / de la cât suntem siguri

  // ---------- 1. podeaua ----------
  // Podeaua este culoarea cu cea mai mare suprafață legată; o urmărim pe bucăți, fiindcă lumina diferă de la un colț la altul.
  function components(m, W, H) {
    const n = W * H, id = new Int32Array(n).fill(-1), st = new Int32Array(n), list = [];
    for (let s = 0; s < n; s++) if (m[s] && id[s] < 0) {
      const c = { id: list.length, n: 0, x0: W, y0: H, x1: 0, y1: 0 }; let top = 0; st[top++] = s; id[s] = c.id;
      while (top) {
        const p = st[--top], x = p % W, y = (p / W) | 0; c.n++;
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        if (x > 0 && m[p - 1] && id[p - 1] < 0) { id[p - 1] = c.id; st[top++] = p - 1; }
        if (x < W - 1 && m[p + 1] && id[p + 1] < 0) { id[p + 1] = c.id; st[top++] = p + 1; }
        if (y > 0 && m[p - W] && id[p - W] < 0) { id[p - W] = c.id; st[top++] = p - W; }
        if (y < H - 1 && m[p + W] && id[p + W] < 0) { id[p + W] = c.id; st[top++] = p + W; }
      }
      list.push(c);
    }
    return { id, list };
  }
  function blur(src, W, H, r) { const S = integral(W, H, (i) => src[i]), o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.max(0, x - r), b = Math.max(0, y - r), w = Math.min(W, x + r + 1) - a, h = Math.min(H, y + r + 1) - b; o[y * W + x] = rect(S, W, a, b, w, h) / (w * h); } return o; }
  const major = (m, W, H, r, thr) => { const b = blur(m, W, H, r), o = new Uint8Array(W * H); for (let i = 0; i < o.length; i++) o[i] = b[i] >= thr ? 1 : 0; return o; };

  function floor(lab, W, H) {
    const n = W * H, cs = kmeans(lab, Array.from({ length: n }, (_, i) => i), 9).map((c) => c.c);
    let best = null;
    for (const c of cs) {
      const m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = Math.hypot(0.6 * (lab[i * 3] - c[0]), lab[i * 3 + 1] - c[1], lab[i * 3 + 2] - c[2]) < 13 ? 1 : 0;
      const top = components(major(m, W, H, 2, 0.5), W, H).list.reduce((a, b) => (b.n > a.n ? b : a), { n: 0 });
      // o șosetă mare e adunată; podeaua atinge marginile pozei
      const edges = top.n ? (top.x0 < 3) + (top.y0 < 3) + (top.x1 > W - 4) + (top.y1 > H - 4) : 0, v = top.n * (0.25 + edges);
      if (!best || v > best.v) best = { v, m, share: top.n / n };
    }
    const G = 14, field = [0, 1, 2].map(() => new Float32Array(n)); let bg = best.m, T = 12;
    for (let it = 0; it < 4; it++) {
      // culoarea podelei în fiecare pătrat, apoi netezită între pătrate
      const cell = Array.from({ length: G * G }, () => [[], [], []]);
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = y * W + x; if (bg[i]) { const c = cell[((y * G / H) | 0) * G + ((x * G / W) | 0)]; for (let k = 0; k < 3; k++) c[k].push(lab[i * 3 + k]); } }
      const min = (W * H) / (G * G * 4) * 0.2, med = cell.map((c) => (c[0].length > min ? c.map((v) => v.sort((a, b) => a - b)[v.length >> 1]) : null));
      if (!med.some(Boolean)) return null;
      const grid = med.map((_, q) => { const s = [0, 0, 0, 0]; med.forEach((c, j) => { if (!c) return; const d2 = ((q % G) - (j % G)) ** 2 + (((q / G) | 0) - ((j / G) | 0)) ** 2, w = 1 / (0.35 + d2 * d2); for (let k = 0; k < 3; k++) s[k] += c[k] * w; s[3] += w; }); return [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const gx = Math.min(G - 1.001, Math.max(0, (x * G) / W - 0.5)), gy = Math.min(G - 1.001, Math.max(0, (y * G) / H - 0.5)), ix = gx | 0, iy = gy | 0, fx = gx - ix, fy = gy - iy;
        for (let k = 0; k < 3; k++) field[k][y * W + x] = (grid[iy * G + ix][k] * (1 - fx) + grid[iy * G + ix + 1][k] * fx) * (1 - fy) + (grid[iy * G + G + ix][k] * (1 - fx) + grid[iy * G + G + ix + 1][k] * fx) * fy;
      }
      const d = new Float32Array(n), smp = [];
      for (let i = 0; i < n; i++) {
        const dl = lab[i * 3] - field[0][i], c = Math.hypot(lab[i * 3 + 1] - field[1][i], lab[i * 3 + 2] - field[2][i]);
        d[i] = Math.hypot((dl < 0 && c < 6 ? 0.42 : 0.6) * dl, c);   // puțin mai întunecat, aceeași nuanță: probabil o umbră
        if (bg[i] && i % 5 === 0) smp.push(d[i]);
      }
      smp.sort((a, b) => a - b);
      T = Math.max(7.5, Math.min(15, 2.6 * smp[Math.floor(smp.length * 0.7)] + 2));   // podea cu model: prag mai larg
      const next = new Uint8Array(n); for (let i = 0; i < n; i++) next[i] = d[i] < T ? 1 : 0; bg = next;
    }
    let share = 0; for (let i = 0; i < n; i++) share += bg[i];
    return { bg, field, share: share / n };
  }

  // ---------- 2. șosetele ----------
  // Umbra e podeaua însăși, mai întunecată: aceeași nuanță, doar mai puțină lumină.
  function shadows(im, f, m, W, H) {
    const o = new Uint8Array(W * H), d = im.data;
    for (let i = 0; i < W * H; i++) if (m[i]) {
      const fl = labToLin(f.field[0][i], f.field[1][i], f.field[2][i]), p = [LIN[d[i * 4]], LIN[d[i * 4 + 1]], LIN[d[i * 4 + 2]]];
      const k = (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / (0.2126 * fl[0] + 0.7152 * fl[1] + 0.0722 * fl[2] + 1e-4), neutral = Math.hypot(f.field[1][i], f.field[2][i]) < 9;
      if (k > 1 || k < (neutral ? 0.45 : 0.16)) continue;
      const e = linToLab(fl[0] * k, fl[1] * k, fl[2] * k), q = linToLab(p[0], p[1], p[2]);
      if (Math.hypot(e[1] - q[1], e[2] - q[2]) < (neutral ? 5 : 9)) o[i] = 1;
    }
    return o;
  }
  function find(img, opts = {}) {
    const im = fit(img, opts.side || SEG), W = im.width, H = im.height, n = W * H, lab = toLab(im), f = floor(lab, W, H);
    if (!f) return null;
    let m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = f.bg[i] ? 0 : 1;
    m = major(m, W, H, 1, 0.5);
    // dungile de culoarea podelei, prinse între două margini ale șosetei, fac parte din șosetă
    const gap = Math.round(Math.max(W, H) * 0.022), add = new Uint8Array(n);
    const fill = (start, step, len) => { let last = -1; for (let i = 0, p = start; i < len; i++, p += step) if (m[p]) { if (last >= 0 && i - last > 1 && i - last <= gap) for (let q = last + 1; q < i; q++) add[start + q * step]++; last = i; } };
    for (let y = 0; y < H; y++) fill(y * W, 1, W);
    for (let x = 0; x < W; x++) fill(x, W, H);
    for (let i = 0; i < n; i++) if (add[i] > 1) m[i] = 1;
    m = major(m, W, H, 2, 0.6);   // rosturile dintre plăci și firele de praf dispar
    // găurile închise complet
    const inv = new Uint8Array(n); for (let i = 0; i < n; i++) inv[i] = m[i] ? 0 : 1;
    const holes = components(inv, W, H); for (let i = 0; i < n; i++) if (inv[i]) { const c = holes.list[holes.id[i]]; if (c.n < n * 0.004 && c.x0 > 0 && c.y0 > 0 && c.x1 < W - 1 && c.y1 < H - 1) m[i] = 1; }

    let cc = components(m, W, H);
    {   // scoatem umbrele, dar numai dacă rămâne o șosetă adevărată (una gri pe podea gri seamănă și ea cu o umbră)
      const sh = major(shadows(im, f, m, W, H), W, H, 1, 0.5), cnt = new Int32Array(cc.list.length);
      for (let i = 0; i < n; i++) if (m[i] && sh[i]) cnt[cc.id[i]]++;
      const m2 = m.slice(); for (let i = 0; i < n; i++) if (m[i] && sh[i] && cnt[cc.id[i]] < cc.list[cc.id[i]].n * 0.6) m2[i] = 0;
      const m3 = major(m2, W, H, 2, 0.5), c3 = components(m3, W, H), big = new Uint8Array(cc.list.length), seen = new Uint8Array(c3.list.length);
      // dacă fără umbră șoseta se rupe în bucăți (dungi de culoarea podelei), o lăsăm cum era
      for (let i = 0; i < n; i++) if (c3.id[i] >= 0 && !seen[c3.id[i]] && cc.id[i] >= 0) { seen[c3.id[i]] = 1; if (c3.list[c3.id[i]].n > cc.list[cc.id[i]].n * 0.1) big[cc.id[i]]++; }
      for (let i = 0; i < n; i++) if (m[i] && big[cc.id[i]] > 1) m3[i] = 1;
      m = m3; cc = components(m, W, H);
    }
    let blobs = cc.list.filter((c) => c.n > n * 0.0012 && Math.min(c.x1 - c.x0, c.y1 - c.y0) > 7);
    if (!blobs.length) return { im, W, H, f, blobs: [], id: cc.id };
    // o pată de lumină (bec, soare) e mai deschisă decât podeaua și are marginea moale; o șosetă are marginea netă
    const st = new Map(blobs.map((b) => [b.id, [0, 0, 0, 0]]));
    for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) { const i = y * W + x, q = st.get(cc.id[i]); if (!q) continue;
      const dl = lab[i * 3] - f.field[0][i]; q[0] += dl; q[1]++;
      if (cc.id[i - 1] !== cc.id[i] || cc.id[i + 1] !== cc.id[i] || cc.id[i - W] !== cc.id[i] || cc.id[i + W] !== cc.id[i]) { const g = (o) => Math.hypot(lab[(i + o) * 3] - lab[(i - o) * 3], lab[(i + o) * 3 + 1] - lab[(i - o) * 3 + 1], lab[(i + o) * 3 + 2] - lab[(i - o) * 3 + 2]); q[2] += Math.max(g(3), g(3 * W)); q[3]++; } }
    blobs = blobs.filter((b) => { const q = st.get(b.id); b.soft = q[1] && q[3] ? q[2] / q[3] / Math.max(8, Math.abs(q[0] / q[1])) : 1; return !(q[0] / q[1] > 6 && b.soft < SOFT); });
    if (!blobs.length) return { im, W, H, f, blobs: [], id: cc.id };
    // mărimea obișnuită a unei șosete: fără bucățile tăiate de marginea pozei
    const cut = (b) => b.x0 < 2 || b.y0 < 2 || b.x1 > W - 3 || b.y1 > H - 3;
    let whole = blobs.filter((b) => !cut(b)); if (!whole.length) whole = blobs;
    const top = Math.max(...whole.map((b) => b.n)), areas = whole.map((b) => b.n).filter((v) => v > top * 0.15).sort((a, b) => a - b), ref = areas[Math.floor((areas.length - 1) * 0.4)];
    if (opts.raw) return { lab, im, W, H, f, id: cc.id, ref, blobs };
    // bucăți mici, vecine și de aceeași culoare = o singură șosetă, ruptă de dungile de culoarea podelei
    const tone = (b) => { const o = [0, 0, 0]; let c = 0; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (cc.id[i] === b.id) { c++; for (let q = 0; q < 3; q++) o[q] += lab[i * 3 + q]; } } return o.map((v) => v / c); };
    const reach = Math.max(4, Math.sqrt(ref) * 0.25), tones = new Map(blobs.filter((b) => b.n < ref * 0.85).map((b) => [b, tone(b)]));
    for (let go = true; go;) { go = false; for (const a of blobs) { const b = blobs.find((q) => q !== a && tones.has(a) && tones.has(q) && a.n + q.n < ref * 1.4 && Math.hypot(Math.max(0, a.x0 - q.x1, q.x0 - a.x1), Math.max(0, a.y0 - q.y1, q.y0 - a.y1)) < reach && dist(tones.get(a), tones.get(q)) < 16);
      if (!b) continue;
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (cc.id[y * W + x] === b.id) cc.id[y * W + x] = a.id;
      a.n += b.n; a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1); tones.set(a, tone(a)); blobs = blobs.filter((q) => q !== b); go = true; break; } }
    blobs = blobs.filter((b) => b.n > ref * (cut(b) ? 0.55 : 0.33)); // resturi tăiate
    // două șosete care se ating: le despărțim după culoarea generală, iar dacă e aceeași, după formă
    const id = cc.id; let nextId = cc.list.length;
    const queue = blobs.slice(), out = [], clumps = blobs.filter((b) => b.n > ref * 1.5 || blobs.length < 3);
    while (queue.length) {
      const b = queue.pop(), parts = b.n > ref * 1.45 && blobs.length > 2 ? split(b, id, lab, W, H, ref, () => nextId++) : null;
      if (parts) queue.push(...parts); else out.push(b);
    }
    // o lumină lipită de o șosetă: după despărțire, cea mai mare parte din marginea ei se topește în podea
    const glow = (b) => { let dl = 0, c = 0, soft = 0, e = 0;
      for (let y = Math.max(3, b.y0); y <= Math.min(H - 4, b.y1); y++) for (let x = Math.max(3, b.x0); x <= Math.min(W - 4, b.x1); x++) { const i = y * W + x; if (id[i] !== b.id) continue; dl += lab[i * 3] - f.field[0][i]; c++;
        if (id[i - 1] === b.id && id[i + 1] === b.id && id[i - W] === b.id && id[i + W] === b.id) continue;
        const g = (o) => Math.hypot(...[0, 1, 2].map((q) => lab[(i + o) * 3 + q] - lab[(i - o) * 3 + q])); e++; if (Math.max(g(3), g(3 * W)) < 14) soft++; }
      return c && e && dl / c > 6 && soft / e > 0.4; };
    return { im, W, H, f, id, ref, clumps, blobs: out.filter((b) => !(b.from != null && glow(b)) && b.n < n * 0.35 && !(cut(b) && b.n > ref * 3.4)) };   // picioare, mobilă
  }
  function split(b, id, lab, W, H, ref, newId) {
    const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, r = Math.max(3, Math.round(Math.sqrt(ref) * 0.2)), px = [], on = new Float32Array(w * h), ch = [0, 1, 2].map(() => new Float32Array(w * h));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y + b.y0) * W + x + b.x0; if (id[p] !== b.id) continue; const q = y * w + x; on[q] = 1; px.push(q); for (let k = 0; k < 3; k++) ch[k][q] = lab[p * 3 + k]; }
    const bo = blur(on, w, h, r), bc = ch.map((c) => blur(c, w, h, r)), u = Math.sqrt(ref);
    const attempt = (wc, wp) => {   // k-means cu două centre, pornit de la cele mai îndepărtate puncte
      const v = px.map((q) => [0.6 * wc * bc[0][q] / bo[q], wc * bc[1][q] / bo[q], wc * bc[2][q] / bo[q], (wp * (q % w)) / u, (wp * ((q / w) | 0)) / u]), D = (a, c) => a.reduce((s, x, i) => s + (x - c[i]) ** 2, 0);
      const far = (c) => v.reduce((a, x) => (D(x, c) > D(a, c) ? x : a), v[0]); let c1 = far(v[0]), c2 = far(c1); const lb = new Uint8Array(v.length);
      for (let it = 0; it < 12; it++) { const s = [[0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]]; v.forEach((x, i) => { const k = D(x, c1) <= D(x, c2) ? 0 : 1; lb[i] = k; x.forEach((y, j) => (s[k][j] += y)); s[k][5]++; }); if (!s[0][5] || !s[1][5]) return null; c1 = s[0].slice(0, 5).map((y) => y / s[0][5]); c2 = s[1].slice(0, 5).map((y) => y / s[1][5]); }
      const mk = new Uint8Array(w * h), parts = []; let kept = 0;
      for (const k of [0, 1]) { mk.fill(0); px.forEach((q, i) => { if (lb[i] === k) mk[q] = 1; }); const c = components(mk, w, h), top = c.list.reduce((a, x) => (x.n > a.n ? x : a), { n: 0 }); kept += top.n; parts.push({ c, top }); }
      if (parts.some((p) => p.top.n < ref * 0.45) || kept < px.length * 0.85) return null;
      return { parts, dc: Math.hypot(c1[0] - c2[0], c1[1] - c2[1], c1[2] - c2[2]) / (wc || 1) };
    };
    let s = null; for (const wp of b.n > ref * 2 ? [6, 14, 2] : [6]) { s = attempt(1, wp); if (s && s.dc >= 13) break; }
    if (!s || s.dc < 13) {
      s = b.n > ref * 1.7 ? attempt(0, 1) : null;
      if (s && b.n < ref * 4.5) {   // aceeași culoare: poate fi o singură șosetă lungă. O tăiem doar unde se îngustează.
        const [A, B] = s.parts, in1 = (q) => A.c.id[q] === A.top.id, in2 = (q) => B.c.id[q] === B.top.id; let seam = 0, pa = 0, pb = 0;
        for (const q of px) { const a = in1(q), z = in2(q); if (!a && !z) continue; let edge = false, meet = false;
          for (const o of [q % w ? q - 1 : -1, q % w < w - 1 ? q + 1 : -1, q - w, q + w]) { if (o < 0 || o >= w * h || !(a ? in1(o) : in2(o))) edge = true; if (o >= 0 && o < w * h && (a ? in2(o) : in1(o))) meet = true; }
          if (edge) a ? pa++ : pb++; if (meet && a) seam++; }
        if (seam > NECK * Math.min((2.3 * A.top.n) / pa, (2.3 * B.top.n) / pb)) s = null;
      }
    }
    if (!s) return null;
    return s.parts.map(({ c, top }) => { const nid = newId(); for (const q of px) if (c.id[q] === top.id) id[(((q / w) | 0) + b.y0) * W + (q % w) + b.x0] = nid; return { id: nid, from: b.from ?? b.id, depth: (b.depth || 0) + 1, n: top.n, x0: top.x0 + b.x0, x1: top.x1 + b.x0, y0: top.y0 + b.y0, y1: top.y1 + b.y0 }; });
  }

  // ---------- 3. cum arată fiecare ----------
  function describe(img, s, live) {
    const { W, H, f, id, ref } = s, k = img.width / W;
    let mean = 0; for (let i = 0; i < W * H; i += 7) mean += f.field[0][i]; mean /= Math.ceil((W * H) / 7);
    const z = Math.min(1, 62 / (Math.sqrt(ref) * k));   // aceeași scară pentru toate, altfel dungile nu se pot compara
    return s.blobs.map((b) => {
      const w = b.x1 - b.x0 + 1, h = b.y1 - b.y0 + 1, cw = Math.max(12, Math.round(w * k * z)), ch = Math.max(12, Math.round(h * k * z));
      const c = resize(img, b.x0 * k, b.y0 * k, w * k, h * k, cw, ch), mask = new Uint8Array(cw * ch);
      for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) mask[y * cw + x] = id[(b.y0 + Math.min(h - 1, ((y * h) / ch) | 0)) * W + b.x0 + Math.min(w - 1, ((x * w) / cw) | 0)] === b.id ? 1 : 0;
      // un colț al camerei e mai întunecat: aducem șoseta la lumina medie, după cât de luminată e podeaua din jur
      const here = f.field[0][((b.y0 + b.y1) >> 1) * W + ((b.x0 + b.x1) >> 1)], gain = live ? 1 : Math.max(0.7, Math.min(1.4, (mean + 16) / (here + 16)));
      for (let i = 0; i < c.data.length; i++) if (i % 4 < 3) c.data[i] = c.data[i] * gain;
      const m = scaleModel(c, mask); if (!m) return null;
      const outline = []; let sx = 0, sy = 0;
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const p = y * W + x; if (id[p] !== b.id) continue; sx += x; sy += y; if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || id[p - 1] !== b.id || id[p + 1] !== b.id || id[p - W] !== b.id || id[p + W] !== b.id) outline.push((x + 0.5) / W, (y + 0.5) / H); }
      const plain = m.pal[0].w > 0.88, chroma = Math.max(...m.pal.map((p) => Math.hypot(p.c[1], p.c[2])));
      return { ...m, from: b.from, area: b.n, big: b.n > ref * 2.6, plain, neutral: plain && chroma < (m.pal[0].c[0] > 80 ? 13 : 10), css: labToCss(m.pal[0].c), x: b.x0 / W, y: b.y0 / H, w: w / W, h: h / H, cx: sx / b.n / W, cy: sy / b.n / H, outline };
    }).filter(Boolean);
  }

  // cât „costă” să transformi culorile uneia în culorile celeilalte
  function colorGap(a, b) {
    const pa = a.pal.map((p) => p.w), pb = b.pal.map((p) => p.w), e = []; let s = 0;
    // aceleași culori, dar în alte proporții (șoseta e îndoită sau întoarsă) – costă mai puțin decât o culoare care lipsește
    const D = a.pal.map((p) => b.pal.map((q) => dist(p.c, q.c))), na = D.map((r) => Math.min(...r)), nb = b.pal.map((_, j) => Math.min(...D.map((r) => r[j])));
    a.pal.forEach((p, i) => b.pal.forEach((q, j) => e.push([Math.min(D[i][j], na[i] + nb[j] + 0.5 * Math.min(45, D[i][j])), i, j]))); e.sort((x, y) => x[0] - y[0]);
    for (const [d, i, j] of e) { const m = Math.min(pa[i], pb[j]); if (m > 0) { s += m * Math.min(d, 45); pa[i] -= m; pb[j] -= m; } }
    return s;
  }
  // aceeași șosetă în altă lumină: încercăm câteva luminozități și o păstrăm pe cea mai potrivită
  const LIGHTS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.12, 1.27, 1.45, 1.7, 2];
  function versions(sock) { return LIGHTS.map((e) => ({ cost: 4 * Math.abs(Math.log(e)), pal: sock.pal.map((p) => ({ w: p.w, c: relight(p.c, e) })) })); }
  function similarity(a, b, lights) {
    const gap = lights ? Math.min(...lights.map((v) => colorGap(v, b) + v.cost)) : colorGap(a, b);
    const size = lights ? 1 : Math.min(a.area, b.area) / Math.max(a.area, b.area);   // îndoite sau acoperite pot părea mai mici, deci contează puțin
    return Math.exp(-Math.pow(Math.max(0, gap - 2.5) / 11, 2)) * patternSim(a.pat, b.pat) * (0.75 + 0.25 * Math.min(1, size / 0.7));
  }

  // ---------- 4. perechile ----------
  function match(socks) {
    const n = socks.length, S = socks.map((a, i) => socks.map((b, j) => (i === j ? 0 : similarity(a, b)))), mate = new Array(n).fill(-1), val = (i, j) => (i < 0 || j < 0 || S[i][j] < PAIR ? 0 : S[i][j]);
    const e = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (S[i][j] >= PAIR) e.push([S[i][j], i, j]);
    e.sort((a, b) => b[0] - a[0]); for (const [, i, j] of e) if (mate[i] < 0 && mate[j] < 0) { mate[i] = j; mate[j] = i; }
    // schimbăm partenerii între două perechi când totalul iese mai bun
    for (let go = true, it = 0; go && it < 50; it++) { go = false;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) { const b = mate[a], d = mate[c]; if (b < 0 || c === a || c === b) continue;
        if (val(a, c) + (d < 0 ? 0 : val(b, d)) > val(a, b) + val(c, d) + 1e-6) { mate[a] = c; mate[c] = a; mate[b] = -1; if (d >= 0) { mate[d] = -1; if (val(b, d)) { mate[b] = d; mate[d] = b; } } go = true; } } }
    const pairs = [], singles = [];
    for (let i = 0; i < n; i++) { if (mate[i] < 0) singles.push(i); else if (mate[i] > i) {
      const j = mate[i], score = S[i][j]; let rival = 0; for (let k = 0; k < n; k++) if (k !== i && k !== j) rival = Math.max(rival, S[i][k], S[j][k]);
      const alike = rival > score * 0.92;                       // mai există una la fel de potrivită
      const same = socks[i].from != null && socks[i].from === socks[j].from;   // s-au atins în poză și le-am despărțit noi: poate fi una singură, mai mare
      pairs.push({ a: i, b: j, score, alike, neutral: socks[i].neutral, sure: !same && !socks[i].big && !socks[j].big && score >= SURE && !alike && !socks[i].neutral });
    } }
    pairs.sort((p, q) => q.sure - p.sure || q.score - p.score);
    return { pairs, singles, S };
  }

  function analyze(img) {
    const s = find(img); if (!s || !s.blobs.length) return { socks: [], pairs: [], singles: [] };
    const socks = describe(img, s); return { socks, ...match(socks) };
  }
  // Șoseta arătată camerei: bucata de pe podea care stă cel mai mult în cadru.
  function isolate(img, box) {
    const s = find(img, { raw: true }); if (!s || !s.blobs.length) return null;
    const { W, H, id } = s, k = W / img.width, hit = new Map(); let nb = 0;
    for (let y = Math.max(0, Math.round(box.y * k)); y < Math.min(H, (box.y + box.h) * k); y++) for (let x = Math.max(0, Math.round(box.x * k)); x < Math.min(W, (box.x + box.w) * k); x++) { nb++; const c = id[y * W + x]; if (c >= 0) hit.set(c, (hit.get(c) || 0) + 1); }
    let best = null, v = 0; for (const b of s.blobs) { const h = hit.get(b.id) || 0; if (h > v) { v = h; best = b; } }
    if (!best || v < best.n * 0.55 || v < nb * 0.012 || v > nb * 0.8) return null;
    const mask = new Uint8Array(W * H); for (let i = 0; i < mask.length; i++) if (id[i] === best.id) mask[i] = 1;
    // dungi de culoarea podelei: bucăți de aceeași culoare, una lângă alta → o singură șosetă, cu tot cu ce e între ele
    const tone = (b) => { const o = [0, 0, 0]; let c = 0; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (id[i] === b.id) { c++; for (let q = 0; q < 3; q++) o[q] += s.lab[i * 3 + q]; } } return o.map((v) => v / c); };
    const near = (p, q) => Math.hypot(Math.max(0, p.x0 - q.x1, q.x0 - p.x1), Math.max(0, p.y0 - q.y1, q.y0 - p.y1)), bt = tone(best), set = [best], reach = 0.4 * Math.sqrt(best.n);
    for (let go = true; go;) { go = false; for (const b of s.blobs) if (!set.includes(b) && b.n > best.n * 0.12 && (hit.get(b.id) || 0) > b.n * 0.6 && set.some((q) => near(b, q) < reach) && dist(tone(b), bt) < 20) { set.push(b); go = true; } }
    if (set.length > 1) {
      const ids = new Set(set.map((b) => b.id)), pts = [];
      for (let y = 0; y < H; y++) { let l = -1, r = -1; for (let x = 0; x < W; x++) if (ids.has(id[y * W + x])) { if (l < 0) l = x; r = x; } if (l >= 0) pts.push([l, y], [r, y]); }
      pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); };
      const hull = [...half(pts), ...half(pts.slice().reverse())]; let c = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
      const id2 = new Int32Array(W * H).fill(-1); mask.fill(0);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let ok = true; for (let i = 0; i < hull.length && ok; i++) { const p = hull[i], q = hull[(i + 1) % hull.length]; if ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) < 0) ok = false; } if (ok) { c++; mask[y * W + x] = 1; id2[y * W + x] = 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      const whole = { id: 0, n: c, x0, x1, y0, y1 };
      return { found: { ...s, id: id2, ref: c, blobs: [whole] }, W, H, mask, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
    }
    return { found: { ...s, ref: best.n, blobs: [best] }, W, H, mask, box: { x: best.x0, y: best.y0, w: best.x1 - best.x0 + 1, h: best.y1 - best.y0 + 1 } };
  }
  // câți pixeli din poza mare acoperă șoseta decupată și cât din cealaltă variantă conține
  function extent(m, o) {
    const p = m.preview, r = p.rect, kx = r.w / p.width, ky = r.h / p.height; let n = 0, both = 0, on = 0;
    for (const v of p.mask) n += v;
    if (o) { const q = o.preview, e = q.rect; for (let y = 0; y < q.height; y++) for (let x = 0; x < q.width; x++) if (q.mask[y * q.width + x]) { on++;
      const X = Math.floor((e.x + ((x + 0.5) * e.w) / q.width - r.x) / kx), Y = Math.floor((e.y + ((y + 0.5) * e.h) / q.height - r.y) / ky); if (X >= 0 && Y >= 0 && X < p.width && Y < p.height && p.mask[Y * p.width + X]) both++; } }
    return { area: n * kx * ky, holds: on ? both / on : 0 };
  }
  // descrierea șosetei când n-am putut-o separa de podea ca la „Împerechează tot”
  function known(m) {
    if (!m || !m.separated || m.sock) return m;
    const p = m.preview; let n = 0; for (const v of p.mask) n += v;
    const z = Math.min(1, 62 / Math.sqrt(n)), w = Math.max(12, Math.round(p.width * z)), h = Math.max(12, Math.round(p.height * z)), c = resize(p, 0, 0, p.width, p.height, w, h), mask = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) mask[y * w + x] = p.mask[Math.min(p.height - 1, Math.floor((y + 0.5) / z)) * p.width + Math.min(p.width - 1, Math.floor((x + 0.5) / z))];
    const d = scaleModel(c, mask); if (d) { m.sock = { ...d, area: n }; m.sockLights = versions(d); }
    return m;
  }
  function learn(img, box) {
    box = box || { x: img.width * 0.18, y: img.height * 0.18, w: img.width * 0.64, h: img.height * 0.64 };
    const iso = isolate(img, box), plain = FSMatch.learn(img, box); if (!iso) return known(plain);
    const m = FSMatch.learn(img, box, iso); if (!m) return known(plain);
    // dungi albe pe cearșaf alb: separarea de podea vede doar dungile colorate; cealaltă metodă vede șoseta întreagă
    if (plain && plain.separated) { const a = extent(m).area, b = extent(plain, m); if (b.holds > 0.85 && b.area > a * 1.3 && b.area < a * 4) return known(plain); }
    if (Math.max(m.preview.rect.w / box.w, m.preview.rect.h / box.h) < 0.45) return known(plain) || m;   // un vârf colorat pe o șosetă de culoarea podelei: n-am văzut-o toată
    const d = describe(img, iso.found, true)[0]; if (d) { m.sock = d; m.sockLights = versions(d); }
    return m;
  }

  // Căutarea live, pe două căi care se verifică una pe alta: fereastră cu fereastră (bună în grămezi)
  // și șosetă cu șosetă, separate de podea (bună când sunt împrăștiate).
  function search(img, model) {
    const r = FSMatch.search(img, model); if (!model.sock) return r;
    const s = find(img, { side: 300 }); if (!s || !s.blobs.length) return r;
    const list = r.candidates.map((c) => ({ ...c }));
    for (const k of describe(img, s, true)) {
      const v = similarity(model.sock, k, model.sockLights), pad = 0.01, box = { x: k.x - pad, y: k.y - pad, w: k.w + 2 * pad, h: k.h + 2 * pad };
      const on = list.filter((c) => c.x > box.x && c.x < box.x + box.w && c.y > box.y && c.y < box.y + box.h);
      if (v < FSMatch.MAYBE && !on.length) continue;
      const w = Math.max(0, ...on.map((c) => c.raw)), raw = v >= FSMatch.MAYBE ? Math.max(v, w) : Math.min(0.6, (v + w) / 2);   // nu se înțeleg între ele: cel mult „poate”
      for (const c of on) list.splice(list.indexOf(c), 1);
      list.push({ raw, x: k.cx, y: k.cy, box, parts: {} });
    }
    for (const c of list) c.score = model.neutral ? Math.min(c.raw, 0.62) : c.raw;
    list.sort((a, b) => b.raw - a.raw);
    const c = list.slice(0, 3), top = c[0] ? c[0].raw : 0;
    return { candidates: c, level: top < FSMatch.MAYBE ? "none" : model.neutral ? "ambiguous" : c[0].score >= FSMatch.GOOD + 0.02 ? "good" : "maybe", twins: c.length > 1 && c[1].raw > top * 0.93, tooClose: c.length > 0 && Math.max(c[0].box.w, c[0].box.h) > 0.95 };
  }
  return { analyze, learn, search };
})();
