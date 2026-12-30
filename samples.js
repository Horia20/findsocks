// FindSocks – șosete desenate, pentru probe (nu sunt folosite în căutarea cu camera).
// Aceeași „sămânță” dă mereu același desen, ca rezultatele să poată fi comparate după fiecare reglaj.
"use strict";

const FSSamples = (() => {
  const PATH = "M40 6 h30 a6 6 0 0 1 6 6 v62 c0 12 -4 20 -14 27 l-26 20 c-12 9 -27 6 -33 -5 c-6 -11 -2 -23 9 -30 l16 -11 c5 -4 6 -7 6 -13 v-50 a6 6 0 0 1 6 -6 z";
  const rng = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // base: culoarea; stripes: [culoare, pas, grosime]; dots: [culoare, pas, rază]; argyle: [culoare]; toe: culoare
  const SOCKS = {
    "roșie simplă": { base: "#c62f2b" }, "bleumarin simplă": { base: "#232d55" }, "verde simplă": { base: "#3f8a4d" },
    "roz simplă": { base: "#e79ab4" }, "albastru deschis": { base: "#7fb2dd" },
    "roșu cu dungi albe": { base: "#c62f2b", stripes: ["#f1eee8", 14, 7] }, "bleumarin cu dungi albe": { base: "#232d55", stripes: ["#f1eee8", 14, 6] },
    "negru cu dungi galbene": { base: "#1d1c1f", stripes: ["#e8c02c", 18, 7] }, "gri cu dungi subțiri roz": { base: "#8d9096", stripes: ["#e58fae", 8, 3] },
    "albastru cu buline": { base: "#2f63b8", dots: ["#f4f1ea", 15, 4] }, "roșu cu buline": { base: "#c62f2b", dots: ["#f1eee8", 15, 4.6] },
    "romburi verde-crem": { base: "#2f6b4a", argyle: ["#e9ddb8"] }, "gri cu vârf roșu": { base: "#8d9096", toe: "#c62f2b" },
    "neagră simplă": { base: "#1c1b1e" }, "albă simplă": { base: "#efece6" }, "gri simplă": { base: "#85878c" },
  };
  const NEUTRAL = ["neagră simplă", "albă simplă", "gri simplă"];
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };

  function sock(def, r) {   // 260×360, fundal transparent, cu cute și textură
    const Z = 2.4, c = make(260, 360), g = c.getContext("2d");
    g.translate(14, 12); g.scale(Z, Z);
    const p = new Path2D(PATH);
    g.save(); g.clip(p);
    g.fillStyle = def.base; g.fillRect(-10, 0, 110, 140);
    if (def.stripes) { const [col, st, w] = def.stripes; g.fillStyle = col; for (let y = 4 + r() * 3; y < 80; y += st) g.fillRect(-10, y, 110, w); g.save(); g.translate(36, 80); g.rotate(0.9); for (let y = 2; y < 80; y += st) g.fillRect(-60, y, 130, w); g.restore(); }
    if (def.dots) { const [col, st, rad] = def.dots; g.fillStyle = col; for (let y = 6, j = 0; y < 135; y += st * 0.8, j++) for (let x = (j % 2) * st * 0.5 - 8; x < 100; x += st) { g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); } }
    if (def.argyle) { g.fillStyle = def.argyle[0]; for (let y = 0, j = 0; y < 140; y += 12, j++) for (let x = (j % 2) * 9 - 9; x < 100; x += 18) { g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 8, y); g.lineTo(x, y + 11); g.lineTo(x - 8, y); g.fill(); } }
    if (def.toe) { g.fillStyle = def.toe; g.beginPath(); g.arc(12, 112, 21, 0, 7); g.fill(); g.fillRect(30, 0, 60, 13); }
    for (let i = 0; i < 9; i++) {   // cute: umbre și lumini moi
      g.strokeStyle = i % 2 ? `rgba(0,0,0,${0.08 + r() * 0.14})` : `rgba(255,255,255,${0.05 + r() * 0.1})`; g.lineWidth = 2 + r() * 6; g.lineCap = "round";
      const x = r() * 90, y = r() * 130; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + r() * 40 - 20, y + r() * 30 - 15, x + r() * 60 - 30, y + r() * 40 - 20); g.stroke();
    }
    g.restore();
    return c;
  }
  function crumple(src, r) {   // îndoaie șoseta în valuri și o mai strânge puțin
    const c = make(src.width, src.height), g = c.getContext("2d"), a = 4 + r() * 9, f = 0.012 + r() * 0.02, ph = r() * 6, sq = 0.72 + r() * 0.28;
    for (let y = 0; y < src.height; y += 2) g.drawImage(src, 0, y, src.width, 2, Math.sin(y * f + ph) * a, y * sq, src.width, 2 * sq + 0.6);
    return c;
  }
  function background(g, W, H, kind, r) {
    const col = { wood: "#a9794f", sheet: "#d9d4cb", carpet: "#5f6b66", bed: "#8fa3b5" }[kind]; g.fillStyle = col; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = `rgba(${r() < 0.5 ? "0,0,0" : "255,255,255"},${0.03 + r() * 0.06})`; g.lineWidth = 1 + r() * (kind === "wood" ? 3 : 14);
      const y = r() * H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W / 3, y + r() * 30, W / 2, y - r() * 30, W, y + (kind === "wood" ? 0 : r() * 160 - 80)); g.stroke();
    }
  }
  // lumina camerei: mai tare sau mai slabă, caldă sau rece, neuniformă, cu zgomot
  function light(c, r, o) {
    const g = c.getContext("2d", { willReadFrequently: true }), im = g.getImageData(0, 0, c.width, c.height), d = im.data;
    const warm = (r() - 0.5) * 2 * (o.warm ?? 0.08), exp = o.exp ?? 1, dir = r() * 6.28, amp = o.grad ?? 0.15;
    for (let i = 0; i < d.length; i += 4) {
      const p = i / 4, x = (p % c.width) / c.width - 0.5, y = ((p / c.width) | 0) / c.height - 0.5;
      const k = exp * (1 + amp * 2 * (x * Math.cos(dir) + y * Math.sin(dir))), nz = (r() - 0.5) * (o.noise ?? 14);
      d[i] = d[i] * k * (1 + warm) + nz; d[i + 1] = d[i + 1] * k + nz; d[i + 2] = d[i + 2] * k * (1 - warm) + nz;
    }
    g.putImageData(im, 0, 0); return im;
  }
  function put(g, s, x, y, scale, rot, flip) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(flip ? -scale : scale, scale);
    g.shadowColor = "rgba(0,0,0,.4)"; g.shadowBlur = 7; g.shadowOffsetY = 3; g.drawImage(s, -s.width / 2 + 15, -s.height / 2 + 15); g.restore();
  }

  // șoseta arătată camerei
  function learnPhoto(name, seed, bg = "sheet") {
    const r = rng(seed), c = make(360, 480), g = c.getContext("2d", { willReadFrequently: true });
    background(g, 360, 480, bg, r); put(g, sock(SOCKS[name], r), 180, 240, 0.85, (r() - 0.5) * 0.5, false);
    return { canvas: c, image: light(c, r, { grad: 0.08 }), box: { x: 50, y: 75, w: 260, h: 330 } };
  }
  // grămada; mate = perechea (sau null, dacă lipsește); cover = cât din ea e ascuns sub alta
  function pilePhoto(mate, others, seed, o = {}) {
    const r = rng(seed), W = 432, H = 576, c = make(W, H), g = c.getContext("2d", { willReadFrequently: true });
    background(g, W, H, o.bg || ["wood", "sheet", "carpet", "bed"][Math.floor(r() * 4)], r);
    const spots = []; for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) spots.push([W * (0.18 + 0.32 * i) + (r() - 0.5) * 50, H * (0.14 + 0.24 * j) + (r() - 0.5) * 50]);
    spots.sort(() => r() - 0.5);
    let truth = null; const names = mate ? [mate, ...others] : others, sc = o.scale || 0.42;
    names.slice(0, spots.length).forEach((n, i) => {
      const [x, y] = spots[i]; put(g, crumple(sock(SOCKS[n], r), r), x, y, sc * (0.9 + r() * 0.2), r() * 6.28, r() < 0.5);
      if (mate && i === 0) truth = { x: x / W, y: y / H, r: 0.62 * 330 * sc / W };
    });
    if (mate && o.cover) {   // altă șosetă peste jumătate din pereche
      const a = r() * 6.28, n = others[0]; put(g, crumple(sock(SOCKS[n], r), r), truth.x * W + Math.cos(a) * 62, truth.y * H + Math.sin(a) * 62, sc, r() * 6.28, false);
    }
    return { canvas: c, image: light(c, r, { exp: o.exp ?? 0.75 + r() * 0.45 }), truth };
  }

  // podea cu șosete aruncate: perechi + văduve; touch = câte se ating de alta
  function floorPhoto(pairs, widows, seed, o = {}) {
    const r = rng(seed), W = 960, H = 1280, c = make(W, H), g = c.getContext("2d", { willReadFrequently: true });
    const kind = o.bg || ["wood", "sheet", "carpet", "tile", "parquet"][Math.floor(r() * 5)];
    if (kind === "tile") { for (let y = 0; y < H; y += 260) for (let x = 0; x < W; x += 260) { const v = 196 + r() * 14; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(x, y, 260, 260); } g.strokeStyle = "#8d8a84"; g.lineWidth = 6; for (let i = 0; i < H; i += 260) { g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); } }
    else if (kind === "parquet") { for (let x = 0; x < W; x += 90) for (let y = -r() * 300; y < H; y += 300) { const v = (r() - 0.5) * 26; g.fillStyle = `rgb(${176 + v},${132 + v},${88 + v})`; g.fillRect(x, y, 89, 299); } }
    else background(g, W, H, kind, r);
    const names = [...pairs.flatMap((n) => [n, n]), ...widows], spots = [], cols = names.length > 12 ? 4 : 3, rows = Math.ceil(names.length / cols), sc = o.scale || (cols === 4 ? 0.6 : 0.72);
    for (let i = 0; i < cols * rows; i++) spots.push([(W * ((i % cols) + 0.5)) / cols + (r() - 0.5) * 34, (H * (((i / cols) | 0) + 0.5)) / rows + (r() - 0.5) * 34]);
    spots.sort(() => r() - 0.5); const truth = [];
    names.forEach((n, i) => { let [x, y] = spots[i]; if (i < (o.touch || 0) * 2 && i % 2) { const p = spots[(i + 5) % names.length], a = r() * 6.28; x = p[0] + Math.cos(a) * 165 * sc; y = p[1] + Math.sin(a) * 165 * sc; } spots[i] = [x, y];
      put(g, crumple(sock(SOCKS[n], r), r), x, y, sc * (0.93 + r() * 0.14), r() * 6.28, r() < 0.5); truth.push({ name: n, x: x / W, y: y / H }); });
    return { canvas: c, image: light(c, r, { exp: 0.8 + r() * 0.35, grad: 0.13 }), truth, kind };
  }
  // compară rezultatul cu adevărul: o pereche e bună dacă ambele cercuri cad pe șosete cu același desen
  function judge(res, truth) {
    const near = (s) => { let b = null, bd = 0.085; truth.forEach((t) => { const d = Math.hypot((s.cx - t.x) * 0.75, s.cy - t.y); if (d < bd) { bd = d; b = t; } }); return b; };
    const who = res.socks.map(near), out = { socks: truth.length, found: new Set(who.filter(Boolean)).size, extra: res.socks.length - new Set(who.filter(Boolean)).size, good: 0, bad: 0, badSure: 0, sure: 0 };
    for (const p of res.pairs) { const ok = who[p.a] && who[p.b] && who[p.a] !== who[p.b] && who[p.a].name === who[p.b].name; ok ? out.good++ : out.bad++; if (p.sure) ok ? out.sure++ : out.badSure++; }
    return out;
  }

  // proba automată: câte șosete găsește, cât greșește, de câte ori „vede” o pereche care nu există
  async function benchmark(rounds = 8, onStep) {
    const names = Object.keys(SOCKS), rows = [];
    for (const name of names) {
      const row = { name, neutral: NEUTRAL.includes(name), n: 0, first: 0, top3: 0, sure: 0, wrongSure: 0, falseSure: 0, falseNone: 0, half: 0, score: 0, ms: 0 };
      for (let i = 0; i < rounds; i++) {
        const seed = names.indexOf(name) * 1000 + i * 17 + 5, r = rng(seed), l = learnPhoto(name, seed, ["sheet", "wood", "bed", "carpet"][i % 4]);
        const m = FSMatch.learn(l.image, l.box), others = names.filter((n) => n !== name).sort(() => r() - 0.5).slice(0, 9);
        const hit = (c, t) => c && Math.hypot((c.x - t.x) * 0.75, c.y - t.y) < t.r * 0.75;
        const p = pilePhoto(name, others, seed + 1), t0 = performance.now(), res = FSMatch.search(p.image, m); row.ms += performance.now() - t0;
        row.n++; row.score += res.candidates[0] ? res.candidates[0].score : 0;
        const ok = hit(res.candidates[0], p.truth); if (ok) row.first++;
        if (res.candidates.some((c) => hit(c, p.truth))) row.top3++;
        if (res.level === "good") ok ? row.sure++ : row.wrongSure++;
        const h = pilePhoto(name, others, seed + 2, { cover: true }), hr = FSMatch.search(h.image, m); if (hr.candidates.some((c) => hit(c, h.truth))) row.half++;
        const no = FSMatch.search(pilePhoto(null, others, seed + 3).image, m); if (no.level === "good") row.falseSure++; if (no.level === "none") row.falseNone++;
      }
      row.score /= row.n; row.ms /= row.n; rows.push(row);
      if (onStep) await onStep(row, rows.length / names.length);
    }
    return rows;
  }
  return { SOCKS, NEUTRAL, PATH, learnPhoto, pilePhoto, floorPhoto, judge, benchmark, sock, rng };
})();
