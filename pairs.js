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
  const SHADE = 0.16;                   // mai întunecat de atât nu mai e umbră, e o șosetă închisă la culoare
  const QREF = 0.3;                    // mărimea de referință: mai degrabă o șosetă mică decât două lipite
  const CUT = 0.35;                    // cât de clară trebuie să fie tăietura dintre două șosete care se ating
  const PAIR = 0.6, SURE = 0.68;      // de la cât le punem împreună / de la cât suntem siguri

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

  function floor(lab, W, H, grain) {
    // pe covor, un loc neted nu e podea, chiar dacă are aproape aceeași culoare
    const rug = grain && grain.typical > 1.2, slick = new Uint8Array(W * H); if (rug) for (let i = 0; i < slick.length; i++) slick[i] = grain.map[i] < grain.typical * 0.55 ? 1 : 0;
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
      for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const i = y * W + x; if (bg[i] && !slick[i]) { const c = cell[((y * G / H) | 0) * G + ((x * G / W) | 0)]; for (let k = 0; k < 3; k++) c[k].push(lab[i * 3 + k]); } }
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
        if (bg[i] && !slick[i] && i % 5 === 0) smp.push(d[i]);
      }
      smp.sort((a, b) => a - b);
      T = Math.max(7.5, Math.min(15, 2.6 * smp[Math.floor(smp.length * 0.7)] + 2));   // podea cu model: prag mai larg
      const next = new Uint8Array(n); for (let i = 0; i < n; i++) next[i] = d[i] < (slick[i] ? T * 0.45 : T) ? 1 : 0; bg = next;
    }
    let share = 0; for (let i = 0; i < n; i++) share += bg[i];
    return { bg, field, T, rug, slick, share: share / n };
  }

  // Covorul are firicele: culoarea sare de la un punct la altul, iar șoseta e netedă. Măsurăm cât de „aspru” e fiecare loc…
  function roughness(lab, W, H) {
    const n = W * H, d = new Float32Array(n);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, l = (q) => lab[q * 3]; d[i] = Math.abs(l(i) - (l(i - 1) + l(i + 1) + l(i - W) + l(i + W)) / 4); }
    for (let x = 0; x < W; x++) { d[x] = d[x + W]; d[n - 1 - x] = d[n - 1 - x - W]; } for (let y = 0; y < H; y++) { d[y * W] = d[y * W + 1]; d[y * W + W - 1] = d[y * W + W - 2]; }
    const map = blur(d, W, H, 3), smp = []; for (let i = 0; i < n; i += 7) smp.push(map[i]); smp.sort((a, b) => a - b);
    return { map, typical: smp[smp.length >> 1] };
  }
  // …și netezim firicelele fără să ștergem marginile
  function smooth(lab, W, H, grain) {
    if (grain < 1) return lab;
    const n = W * H, s2 = 2 * Math.pow(Math.min(16, 4 + 3 * grain), 2); const lut = new Float32Array(1024); for (let i = 0; i < 1024; i++) lut[i] = Math.exp(-(i * 4) / s2);
    let a = lab;
    for (let it = 0; it < 2; it++) { const o = new Float32Array(n * 3);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 3; let w = 0, l = 0, p = 0, q = 0;
        for (let v = Math.max(0, y - 2); v <= Math.min(H - 1, y + 2); v++) for (let u = Math.max(0, x - 2); u <= Math.min(W - 1, x + 2); u++) { const j = (v * W + u) * 3, e = a[j] - a[i], g = a[j + 1] - a[i + 1], h = a[j + 2] - a[i + 2], z = (e * e + g * g + h * h) >> 2, k = z < 1024 ? lut[z] : 0; w += k; l += k * a[j]; p += k * a[j + 1]; q += k * a[j + 2]; }
        o[i] = l / w; o[i + 1] = p / w; o[i + 2] = q / w; }
      a = o; }
    return a;
  }

  // ---------- 2. șosetele ----------
  // Umbra e podeaua însăși, mai întunecată: aceeași nuanță, doar mai puțină lumină.
  function shadows(im, f, m, W, H) {
    const o = new Uint8Array(W * H), d = im.data;
    for (let i = 0; i < W * H; i++) if (m[i]) {
      const fl = labToLin(f.field[0][i], f.field[1][i], f.field[2][i]), p = [LIN[d[i * 4]], LIN[d[i * 4 + 1]], LIN[d[i * 4 + 2]]];
      const k = (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / (0.2126 * fl[0] + 0.7152 * fl[1] + 0.0722 * fl[2] + 1e-4), neutral = Math.hypot(f.field[1][i], f.field[2][i]) < 9;
      if (k > 1 || k < (f.rug ? 0.7 : neutral ? 0.45 : 0.03)) continue;
      const e = linToLab(fl[0] * k, fl[1] * k, fl[2] * k), q = linToLab(p[0], p[1], p[2]);
      if (k < SHADE && Math.hypot(e[1], e[2]) < 14) continue;   // atât de întuneric încât umbra și negrul nu se mai deosebesc
      if (Math.hypot(e[1] - q[1], e[2] - q[2]) < (neutral ? 5 : k < SHADE ? 7 : 9)) o[i] = 1;
    }
    return o;
  }
  function find(img, opts = {}) {
    const im = fit(img, opts.side || SEG), W = im.width, H = im.height, n = W * H, raw = toLab(im), grain = roughness(raw, W, H), lab = smooth(raw, W, H, grain.typical), f = floor(lab, W, H, grain);
    if (!f) return null;
    let m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = f.bg[i] ? 0 : 1;
    if (f.rug) {   // un desen des, mult mai aspru decât covorul, e tot șosetă
      const busy = new Uint8Array(n); for (let i = 0; i < n; i++) busy[i] = grain.map[i] > grain.typical * 1.9 ? 1 : 0;
      const core = major(busy, W, H, 4, 0.97), grown = blur(core, W, H, 4); for (let i = 0; i < n; i++) if (grown[i] > 0.02) m[i] = 1;
    }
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
    const holes = components(inv, W, H), filled = new Uint8Array(n); for (let i = 0; i < n; i++) if (inv[i]) { const c = holes.list[holes.id[i]]; if (c.n < n * 0.004 && c.x0 > 0 && c.y0 > 0 && c.x1 < W - 1 && c.y1 < H - 1) { m[i] = 1; if (c.n > 10) filled[i] = 1; } }

    let cc = components(m, W, H);
    {   // scoatem umbrele, dar numai dacă rămâne o șosetă adevărată (una gri pe podea gri seamănă și ea cu o umbră)
      const sh = major(shadows(im, f, m, W, H), W, H, 1, 0.5), cnt = new Int32Array(cc.list.length);
      for (let i = 0; i < n; i++) if (m[i] && sh[i]) cnt[cc.id[i]]++;
      const m2 = m.slice(); for (let i = 0; i < n; i++) if (m[i] && sh[i] && cnt[cc.id[i]] < cc.list[cc.id[i]].n * 0.6) m2[i] = 0;
      m = major(m2, W, H, 2, 0.5); cc = components(m, W, H);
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
    const sizes = whole.map((b) => b.n).sort((a, b) => a - b), mid = sizes[sizes.length >> 1], areas = sizes.filter((v) => v > mid * 0.35); let ref = areas[Math.floor((areas.length - 1) * QREF)];
    // o șosetă are cam de 3–6 ori lungimea lățimii; ce e mult mai mare decât atât e un ghem de șosete lipite
    for (const b of blobs) { b.hw = halfWidth(b, cc.id, W); b.heap = b.n > 50 * b.hw * b.hw; }
    const heaps = whole.filter((b) => b.heap), sum = (l) => l.reduce((t, b) => t + b.n, 0);
    if (heaps.length && sum(heaps) > 0.5 * sum(whole)) ref = 11 * Math.pow(heaps.reduce((t, b) => t + b.hw * b.n, 0) / sum(heaps), 2);
    if (opts.raw) return { lab, im, W, H, f, id: cc.id, ref, blobs };
    // bucăți mici, vecine și de aceeași culoare = o singură șosetă, ruptă de dungile de culoarea podelei
    const tone = (b) => { const o = [0, 0, 0]; let c = 0; for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (cc.id[i] === b.id) { c++; for (let q = 0; q < 3; q++) o[q] += lab[i * 3 + q]; } } return o.map((v) => v / c); };
    const reach = Math.max(4, Math.sqrt(ref) * 0.12), tones = new Map(blobs.filter((b) => b.n < ref * 0.85).map((b) => [b, tone(b)]));
    for (let go = true; go;) { go = false; for (const a of blobs) { const b = blobs.find((q) => q !== a && tones.has(a) && tones.has(q) && a.n + q.n < ref * 1.25 && Math.hypot(Math.max(0, a.x0 - q.x1, q.x0 - a.x1), Math.max(0, a.y0 - q.y1, q.y0 - a.y1)) < reach && dist(tones.get(a), tones.get(q)) < 16);
      if (!b) continue;
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (cc.id[y * W + x] === b.id) cc.id[y * W + x] = a.id;
      a.n += b.n; a.x0 = Math.min(a.x0, b.x0); a.y0 = Math.min(a.y0, b.y0); a.x1 = Math.max(a.x1, b.x1); a.y1 = Math.max(a.y1, b.y1); tones.set(a, tone(a)); blobs = blobs.filter((q) => q !== b); go = true; break; } }
    blobs = blobs.filter((b) => b.n > ref * (cut(b) ? 0.55 : 0.33)); // resturi tăiate
    // două șosete care se ating: le despărțim după culoarea generală, iar dacă e aceeași, după formă
    const id = cc.id; let nextId = cc.list.length;
    const queue = blobs.slice(), out = [], clumps = blobs.filter((b) => b.n > ref * 1.5 || blobs.length < 3);
    while (queue.length) {
      const b = queue.pop(); let parts = null;
      if (b.n > ref * 1.45 && (blobs.length > 2 || b.heap || b.from != null)) {
        if (b.from == null) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) { const i = y * W + x; if (id[i] === b.id && filled[i]) { id[i] = -1; b.n--; } }   // golurile dintre șosete lipite sunt iar podea
        parts = split(b, id, lab, W, H, ref, () => nextId++) || (b.n > ref * 1.6 ? split(b, id, lab, W, H, ref, () => nextId++, true) : null);
      }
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
  // Conturul unei bucăți, punct cu punct
  function contour(b, id, W, H) {
    const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && id[y * W + x] === b.id, D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
    let sx = b.x0, sy = b.y0; for (sx = b.x0; sx <= b.x1 && !on(sx, sy); sx++);
    const out = []; let x = sx, y = sy, d = 0;
    for (let guard = 0; guard < 12000; guard++) {
      out.push([x, y]); let k = 0; for (; k < 8; k++) { const q = (d + 6 + k) % 8; if (on(x + D[q][0], y + D[q][1])) { x += D[q][0]; y += D[q][1]; d = q; break; } }
      if (k === 8 || (x === sx && y === sy && out.length > 2)) break;
    }
    return out;
  }
  // Jumătatea lățimii tipice: cât de departe de margine ajunge mijlocul petei
  function halfWidth(b, id, W) {
    const w = b.x1 - b.x0 + 3, h = b.y1 - b.y0 + 3, d = new Float32Array(w * h), D = 1.414;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (id[(y - 1 + b.y0) * W + x - 1 + b.x0] === b.id) { const i = y * w + x; d[i] = Math.min(d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + D, d[i - w + 1] + D); }
    for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; if (d[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + D, d[i + w - 1] + D); }
    const r = []; for (let i = w; i < d.length - w; i++) if (d[i] > 1.5 && d[i] >= d[i - 1] && d[i] >= d[i + 1] && d[i] >= d[i - w] && d[i] >= d[i + w]) r.push(d[i]);
    r.sort((a, z) => a - z); return r.length ? r[Math.floor(r.length * 0.6)] : 1;
  }
  // Șosete care se ating: căutăm tăietura scurtă care pornește din „colțul” dintre ele și unde se schimbă culoarea.
  // „soft”: a doua încercare, pentru șosete puse cap la cap, unde nu există colț, doar altă culoare.
  // Când mai multe se ating în cerc, rămân goluri între ele; tăieturile pot merge și de la un gol la altul.
  function split(b, id, lab, W, H, ref, newId, soft) {
    const u = Math.sqrt(ref), wide = 0.55 * u, R = Math.max(4, Math.round(u * 0.2)), step = Math.max(2, Math.round(u / 16)), at = (x, y) => (x >= 0 && y >= 0 && x < W && y < H ? id[Math.round(y) * W + Math.round(x)] : -1), lines = [];
    const undo = () => { for (const i of lines) if (id[i] === -2) id[i] = b.id; };
    for (let turn = 0; turn < 24; turn++) {
      const w = b.x1 - b.x0 + 3, h = b.y1 - b.y0 + 3, air = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!(x && y && x < w - 1 && y < h - 1) || id[(y + b.y0 - 1) * W + x + b.x0 - 1] !== b.id) air[y * w + x] = 1;
      const gaps = components(air, w, h), rings = [contour(b, id, W, H)]; if (rings[0].length < 20) { undo(); return null; }
      for (const g of gaps.list) if (g.n > 8 && !(g.x0 === 0 && g.y0 === 0)) rings.push(contour(g, gaps.id, w, h).map(([x, y]) => [x + b.x0 - 1, y + b.y0 - 1]));
      const area = [0], c = rings[0]; for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; area.push(area[i] + (p[0] * q[1] - q[0] * p[1]) / 2); }
      const total = Math.abs(area[c.length]), P = [];
      rings.forEach((ring, k) => { for (let i = 0; i < ring.length; i += step) { let n = 0, m = 0, slit = false; const [cx, cy] = ring[i]; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (at(cx + x, cy + y) === -2) slit = true;
        if (slit) continue;   // tăieturile noastre nu sunt margini adevărate
        for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) if (x * x + y * y <= R * R) { const X = cx + x, Y = cy + y; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; n++; if (id[Y * W + X] === b.id) m++; } P.push({ k, i, x: cx, y: cy, corner: Math.max(-0.15, Math.min(0.4, m / n - 0.54)) }); } });
      let best = null;
      for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
        const p = P[i], q = P[j]; if (p.k && p.k === q.k) continue;
        const L = Math.hypot(p.x - q.x, p.y - q.y); if (L > wide * 2 || L < 1) continue;
        const corner = p.corner + q.corner, apart = p.k !== q.k; let small = ref;
        if (!apart) { const A = Math.abs(area[q.i] - area[p.i] + (q.x * p.y - p.x * q.y) / 2); small = Math.min(A, total - A); if (small < ref * (soft ? 0.55 : 0.3)) continue; }
        else if (corner < 0.12) continue;
        const base = 2.2 * corner - 0.55 * (L / wide) + 0.12 * Math.min(1, small / ref); if (best && base + 0.75 < best.v) continue;
        const dx = (q.x - p.x) / L, dy = (q.y - p.y) / L; let inside = true; for (let t = 0; t <= L && inside; t += 0.5) if (at(p.x + dx * t, p.y + dy * t) === -2) inside = false;
        for (let t = 1.5; t < L - 1 && inside; t += 1.5) if (at(p.x + dx * t, p.y + dy * t) !== b.id && at(p.x + dx * t + dy, p.y + dy * t - dx) !== b.id && at(p.x + dx * t - dy, p.y + dy * t + dx) !== b.id) inside = false;
        if (!inside) continue;
        const side = [1, -1].map((g) => { const s = [0, 0, 0, 0, []]; for (let t = 0.1; t < 1; t += 0.13) for (const o of [0.12, 0.2, 0.3]) { const X = p.x + dx * L * t - g * dy * u * o, Y = p.y + dy * L * t + g * dx * u * o; if (at(X, Y) !== b.id) continue; const e = (Math.round(Y) * W + Math.round(X)) * 3; s[0] += lab[e]; s[1] += lab[e + 1]; s[2] += lab[e + 2]; s[3]++; s[4].push(lab[e]); } s[4].sort((a, z) => a - z); return s; });
        if (!side[0][3] || !side[1][3]) continue;
        // comparăm toate nuanțele, nu media: alb cu negru în dungi nu e gri
        let dl = 0; for (let k = 0; k < 9; k++) dl += Math.abs(side[0][4][Math.floor(((k + 0.5) / 9) * side[0][3])] - side[1][4][Math.floor(((k + 0.5) / 9) * side[1][3])]) / 9;
        const diff = Math.hypot(dl, ...[1, 2].map((k) => side[0][k] / side[0][3] - side[1][k] / side[1][3])), v = base + 0.75 * Math.min(1, diff / 40) * (soft ? 1 : Math.max(0, Math.min(1, Math.min(p.corner, q.corner) / 0.12)));   // fără colț în ambele capete: e modelul șosetei, nu altă șosetă
        if (!best || v > best.v) best = { v, p, q, L, apart };
      }
      if (!best || best.v < (b.n > ref * 2.6 ? CUT - 0.12 : CUT)) { undo(); return null; }
      // tragem linia și luăm bucățile rămase
      const { p, q, L } = best, line = []; for (let t = -1; t <= L + 1; t += 0.4) { const X = Math.round(p.x + ((q.x - p.x) * t) / L), Y = Math.round(p.y + ((q.y - p.y) * t) / L); for (const o of [0, 1]) if (at(X + o, Y) === b.id) { line.push(Y * W + X + o); id[Y * W + X + o] = -2; } }
      lines.push(...line);
      if (!line.length) { undo(); return null; }
      const W2 = b.x1 - b.x0 + 1, H2 = b.y1 - b.y0 + 1, mk = new Uint8Array(W2 * H2); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) if (id[(y + b.y0) * W + x + b.x0] === b.id) mk[y * W2 + x] = 1;
      const cc = components(mk, W2, H2), top = cc.list.sort((a, z) => z.n - a.n).filter((t) => t.n >= ref * 0.28);
      if (!top.length) { undo(); return null; }
      if (top.length < 2) {   // golul s-a deschis sau a căzut doar o firimitură; mai căutăm
        for (let i = 0; i < mk.length; i++) if (cc.id[i] >= 0 && cc.id[i] !== top[0].id) { const q = (((i / W2) | 0) + b.y0) * W + (i % W2) + b.x0; id[q] = -2; lines.push(q); }
        continue; }
      return top.map((t) => { const nid = newId(); for (let i = 0; i < mk.length; i++) if (cc.id[i] === t.id) id[(((i / W2) | 0) + b.y0) * W + (i % W2) + b.x0] = nid; return { id: nid, from: b.from ?? b.id, n: t.n, x0: t.x0 + b.x0, x1: t.x1 + b.x0, y0: t.y0 + b.y0, y1: t.y1 + b.y0, v: best.v }; });
    }
    undo(); return null;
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
      // lungimea și lățimea șosetei întinse, din arie și din lungimea conturului (merg și când e îndoită)
      const per = contour(b, id, W, H).reduce((t, p, i, l) => { const q = l[(i + 1) % l.length]; return t + Math.hypot(p[0] - q[0], p[1] - q[1]); }, 0) * 0.95, disc = Math.sqrt(Math.max(0, (per * per) / 16 - b.n)), long = per / 4 + disc, wide = b.n / long;
      return { ...m, cut: b.x0 < 2 || b.y0 < 2 || b.x1 > W - 3 || b.y1 > H - 3, long, wide, from: b.from, area: b.n, big: b.n > ref * 2.6, plain, neutral: (plain && chroma < (m.pal[0].c[0] > 80 ? 13 : 10)) || m.pal.reduce((t, p) => t + (p.c[0] < 25 ? p.w : 0), 0) > 0.88, css: labToCss(m.pal[0].c), x: b.x0 / W, y: b.y0 / H, w: w / W, h: h / H, cx: sx / b.n / W, cy: sy / b.n / H, outline };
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
    // mărimea: o șosetă scurtă nu e perechea uneia lungi. Cele tăiate de marginea pozei sunt iertate.
    const rt = (k) => Math.min(a[k], b[k]) / Math.max(a[k], b[k]), size = lights ? 1 : Math.sqrt(rt("area") * rt("long")), fit = lights ? 1 : Math.max(0, Math.min(1, (size - 0.55) / 0.3)), low = a.cut || b.cut ? 0.75 : 0.45;
    return Math.exp(-Math.pow(Math.max(0, gap - 2.5) / 11, 2)) * patternSim(a.pat, b.pat) * (low + (1 - low) * fit);
  }

  // ---------- 4. perechile ----------
  function match(socks) {
    const n = socks.length, S = socks.map((a, i) => socks.map((b, j) => (i === j || (a.cut && b.cut) ? 0 : similarity(a, b)))), mate = new Array(n).fill(-1), val = (i, j) => (i < 0 || j < 0 || S[i][j] < PAIR ? 0 : S[i][j]);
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
    const socks = describe(img, s), r = match(socks);
    // cutii, picioare, șosete tăiate de marginea pozei: fără pereche nu le mai arătăm, nu știm ce sunt
    const keep = socks.map((k, i) => !(k.cut && r.singles.includes(i))), at = []; let n = 0; keep.forEach((k, i) => { at[i] = k ? n++ : -1; });
    return { socks: socks.filter((_, i) => keep[i]), pairs: r.pairs.map((p) => ({ ...p, a: at[p.a], b: at[p.b] })), singles: r.singles.filter((i) => keep[i]).map((i) => at[i]) };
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
      const one = mask.slice();
      const ids = new Set(set.map((b) => b.id)), pts = [];
      for (let y = 0; y < H; y++) { let l = -1, r = -1; for (let x = 0; x < W; x++) if (ids.has(id[y * W + x])) { if (l < 0) l = x; r = x; } if (l >= 0) pts.push([l, y], [r, y]); }
      pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } return h.slice(0, -1); };
      const hull = [...half(pts), ...half(pts.slice().reverse())]; let c = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
      const id2 = new Int32Array(W * H).fill(-1); mask.fill(0);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let ok = true; for (let i = 0; i < hull.length && ok; i++) { const p = hull[i], q = hull[(i + 1) % hull.length]; if ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) < 0) ok = false; } if (ok) { c++; mask[y * W + x] = 1; id2[y * W + x] = 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } }
      if (set.reduce((t, b) => t + b.n, 0) < c * 0.42) return { found: { ...s, ref: best.n, blobs: [best] }, one: best.id, W, H, mask: one, box: { x: best.x0, y: best.y0, w: best.x1 - best.x0 + 1, h: best.y1 - best.y0 + 1 } };   // șosete diferite, nu dungile uneia
      const whole = { id: 0, n: c, x0, x1, y0, y1 };
      return { found: { ...s, id: id2, ref: c, blobs: [whole] }, W, H, mask, box: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
    }
    return { one: best.id, found: { ...s, ref: best.n, blobs: [best] }, W, H, mask, box: { x: best.x0, y: best.y0, w: best.x1 - best.x0 + 1, h: best.y1 - best.y0 + 1 } };
  }
  function learn(img, box) {
    box = box || { x: img.width * 0.18, y: img.height * 0.18, w: img.width * 0.64, h: img.height * 0.64 };
    const iso = isolate(img, box);
    if (!iso) { const plain = FSMatch.learn(img, box); if (plain) plain.separated = false; return plain; }   // nu știm unde se termină: aplicația cere alt fundal
    const m = FSMatch.learn(img, box, iso); if (!m) return null;
    if (iso.one != null) { const all = find(img); m.many = !!all && all.blobs.filter((b) => b.from === iso.one).length > 1; }   // mai multe șosete lipite
    const k = img.width / iso.W; m.small = Math.max((iso.box.w * k) / box.w, (iso.box.h * k) / box.h) < 0.4;   // prea departe sau s-a văzut doar o bucată din ea
    const d = describe(img, iso.found, true)[0]; if (d) { m.sock = d; m.sockLights = versions(d); }
    return m;
  }

  // două bucăți despărțite de o tăietură a noastră
  function touch(a, b, s) {
    let c = 0; for (let y = Math.max(a.y0, b.y0 - 4); y <= Math.min(a.y1, b.y1 + 4); y++) for (let x = Math.max(a.x0, b.x0 - 4); x <= Math.min(a.x1, b.x1 + 4); x++) if (s.id[y * s.W + x] === a.id)
      for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < s.W && Y < s.H && s.id[Y * s.W + X] === b.id) { c++; break; } }
    return c > 12;
  }

  // Căutarea live, pe două căi care se verifică una pe alta: fereastră cu fereastră (bună în grămezi)
  // și șosetă cu șosetă, separate de podea (bună când sunt împrăștiate).
  function search(img, model) {
    const r = FSMatch.search(img, model), DOUBT = 0.6;   // ce n-a trecut de a doua verificare rămâne „poate”
    const list = r.candidates.map((c) => ({ ...c, raw: Math.min(c.raw, DOUBT) })), s = model.sock ? find(img, { side: 360 }) : null;
    const value = (k) => {
      const slim = (q) => q.long / q.wide, form = Math.min(slim(model.sock), slim(k)) / Math.max(slim(model.sock), slim(k));   // lungă și subțire sau scurtă și lată
      return similarity(model.sock, k, model.sockLights) * (k.cut ? 1 : 0.6 + 0.4 * Math.min(1, form / 0.65)); };
    const around = (k) => ({ x: k.x - 0.01, y: k.y - 0.01, w: k.w + 0.02, h: k.h + 0.02 }), inside = (c, box) => c.x > box.x && c.x < box.x + box.w && c.y > box.y && c.y < box.y + box.h;
    if (s) for (const k of describe(img, s, true)) {
      const v = value(k), box = around(k);
      const on = list.filter((c) => inside(c, box));
      if (v < FSMatch.MAYBE && !on.length) continue;
      const w = Math.max(0, ...on.map((c) => c.raw)), raw = v < FSMatch.MAYBE ? Math.min(DOUBT, (v + w) / 2) : k.area > s.ref * 1.7 ? Math.min(DOUBT, v) : v;   // prea mare: pot fi două lipite
      for (const c of on) list.splice(list.indexOf(c), 1);
      list.push({ raw, x: k.cx, y: k.cy, box, parts: {} });
    }
    // o șosetă acoperită de alta poate fi tăiată greșit: încercăm și bucățile vecine puse la loc, dar rămân „poate”
    if (s && !list.some((c) => c.raw >= FSMatch.GOOD)) for (let i = 0; i < s.blobs.length; i++) for (let j = i + 1; j < s.blobs.length; j++) {
      const a = s.blobs[i], b = s.blobs[j]; if (a.from == null || a.from !== b.from || a.n + b.n > s.ref * 2.2 || !touch(a, b, s)) continue;
      const id = s.id.slice(), u = { id: a.id, n: a.n + b.n, x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), from: a.from };
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (id[y * s.W + x] === b.id) id[y * s.W + x] = a.id;
      const d = describe(img, { ...s, id, blobs: [u] }, true)[0]; if (!d) continue;
      const raw = Math.min(DOUBT, value(d)), box = around(d); if (raw < FSMatch.MAYBE || list.some((c) => c.raw >= raw && inside(c, box))) continue;
      for (const c of list.filter((c) => inside(c, box))) list.splice(list.indexOf(c), 1);
      list.push({ raw, x: d.cx, y: d.cy, box, parts: {} });
    }
    for (const c of list) c.score = model.neutral ? Math.min(c.raw, 0.62) : c.raw;
    list.sort((a, b) => b.raw - a.raw);
    const c = list.slice(0, 3), top = c[0] ? c[0].raw : 0;
    return { candidates: c, level: top < FSMatch.MAYBE ? "none" : model.neutral ? "ambiguous" : c[0].score >= FSMatch.GOOD + 0.02 ? "good" : "maybe", twins: c.length > 1 && c[1].raw > top * 0.93, tooClose: c.length > 0 && Math.max(c[0].box.w, c[0].box.h) > 0.95 };
  }
  return { analyze, learn, search };
})();
