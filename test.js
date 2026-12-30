// FindSocks – pagina de probe: aceeași potrivire ca în aplicație, dar pe poze din galerie sau pe șosete desenate.
"use strict";

const el = (id) => document.getElementById(id);
const T = { a: null, b: null, model: null, truth: null };

async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();   // browserul rotește singur poza făcută cu telefonul pe o parte
    const s = Math.min(1, 1000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas");
    c.width = Math.round(im.naturalWidth * s); c.height = Math.round(im.naturalHeight * s);
    const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height);
    return g.getImageData(0, 0, c.width, c.height);
  } finally { URL.revokeObjectURL(url); }
}
function paint(canvas, img) { canvas.hidden = false; canvas.width = img.width; canvas.height = img.height; canvas.getContext("2d").putImageData(img, 0, 0); return canvas.getContext("2d"); }

function learnIt(img, box) {
  T.a = img; T.box = box; T.model = FSMatch.learn(img, box);
  const m = T.model, g = paint(el("c1"), img);
  el("chips").replaceChildren();
  if (!m) { el("o1").textContent = t("Nu văd nicio șosetă"); return; }
  // întunecăm ce NU a fost luat drept șosetă
  const p = m.preview, c = document.createElement("canvas"), d = new ImageData(p.width, p.height), b = box || { x: img.width * 0.18, y: img.height * 0.18, w: img.width * 0.64, h: img.height * 0.64 };
  c.width = p.width; c.height = p.height;
  for (let i = 0; i < p.mask.length; i++) { d.data[i * 4] = 6; d.data[i * 4 + 1] = 38; d.data[i * 4 + 2] = 46; d.data[i * 4 + 3] = p.mask[i] ? 0 : 175; }
  c.getContext("2d").putImageData(d, 0, 0);
  const x = Math.max(0, b.x - b.w * 0.2), y = Math.max(0, b.y - b.h * 0.2);
  g.drawImage(c, x, y, Math.min(img.width, b.x + b.w * 1.2) - x, Math.min(img.height, b.y + b.h * 1.2) - y);
  el("chips").replaceChildren(...m.colors.map((q) => { const i = document.createElement("i"); i.style.background = q.css; i.style.flex = q.share; return i; }));
  const kind = { stripes: "Cu dungi", pattern: "Cu model", blocks: "Bucăți de culori", plain: "Simplă, colorată" };
  el("o1").textContent = !m.separated ? t("Nu văd unde se termină șoseta. Am luat mijlocul pozei.") : m.neutral ? t("Simplă, neagră/albă/gri: va fi greu.") : t(kind[m.kind]);
}
function searchIt() {
  if (!T.b) return;
  const g = paint(el("c2"), T.b);
  if (!T.model) { el("o2").textContent = t("Alege și poza cu o șosetă."); return; }
  const r = FSMatch.search(T.b, T.model), W = T.b.width, H = T.b.height, z = W / 100, list = r.candidates.filter((c) => c.raw >= FSMatch.MAYBE);
  list.forEach((c, i) => {
    const x = (c.box.x + c.box.w / 2) * W, y = (c.box.y + c.box.h / 2) * H, R = Math.max(c.box.w * W, c.box.h * H) * 0.6;
    g.lineWidth = z * 1.6; g.strokeStyle = r.level === "good" && c.score >= FSMatch.GOOD ? "#35c26b" : "#ffc83d"; g.beginPath(); g.arc(x, y, R, 0, 7); g.stroke();
    const txt = i + 1 + " · " + FSMatch.percent(c.score) + "%"; g.font = `bold ${z * 5}px system-ui, sans-serif`; const w = g.measureText(txt).width + z * 3, ty = Math.max(0, y - R - z * 7);
    g.fillStyle = g.strokeStyle; g.fillRect(x - w / 2, ty, w, z * 6.6); g.fillStyle = "#0b3540"; g.fillText(txt, x - w / 2 + z * 1.5, ty + z * 5);
  });
  el("o2").textContent = t({ none: "Nu o văd aici.", maybe: "Poate… dar nu sunt sigur.", ambiguous: "Seamănă mai multe. Uite variantele, hotărăște tu.", good: "Cred că asta e!" }[r.level]) + (r.tooClose ? " " + t("(Culoarea umple poza: e fundalul sau e prea aproape.)") : "");
}
const busy = (o, f) => async (e) => { const file = e.target.files[0]; if (!file) return; try { await f(await readPhoto(file)); } catch (_) { el(o).textContent = t("Nu pot citi poza. Încearcă una JPG sau PNG."); } };
el("f1").onchange = busy("o1", (img) => { learnIt(img); searchIt(); });
el("f2").onchange = busy("o2", (img) => { T.b = img; searchIt(); });

function fillDemo() {
  const v = el("demo").value, o = (val, label) => { const x = document.createElement("option"); x.value = val; x.textContent = label; return x; };
  el("demo").replaceChildren(o("", "—"), ...Object.keys(FSSamples.SOCKS).map((n) => o(n, t(n)))); el("demo").value = v;
}
el("demo").onchange = () => {
  const n = el("demo").value; if (!n) return;
  const seed = Math.floor(Math.random() * 1e6), r = FSSamples.rng(seed), l = FSSamples.learnPhoto(n, seed, ["sheet", "wood", "bed", "carpet"][seed % 4]);
  learnIt(l.image, l.box);
  T.b = FSSamples.pilePhoto(n, Object.keys(FSSamples.SOCKS).filter((x) => x !== n).sort(() => r() - 0.5).slice(0, 9), seed + 1).image; searchIt();
  el("c1").scrollIntoView({ behavior: "smooth", block: "start" });
};

el("bench").onclick = async () => {
  el("bench").disabled = true; el("bench").style.opacity = 0.5; const rows = [];
  const cell = (tag, x) => { const c = document.createElement(tag); c.textContent = x; return c; };
  const draw = () => {
    const tb = document.createElement("table"), tr = (cs, tag = "td") => { const x = document.createElement("tr"); x.append(...cs.map((c) => cell(tag, c))); tb.append(x); };
    tr(["Șoseta", "Arătată prima", "Sigur și corect", "Sigur, dar greșit", "Pe jumătate acoperită", "Alarmă falsă fără pereche"].map((x) => t(x)), "th");
    rows.forEach((r) => tr([t(r.name), `${r.first}/${r.n}`, r.neutral ? "–" : `${r.sure}/${r.n}`, `${r.wrongSure}/${r.n}`, `${r.half}/${r.n}`, `${r.falseSure}/${r.n}`]));
    el("bt").hidden = false; el("bt").replaceChildren(tb);
  };
  window.benchRows = await FSSamples.benchmark(8, async (row, p) => { rows.push(row); draw(); el("bo").textContent = Math.round(p * 100) + "%"; await new Promise((r) => setTimeout(r)); });
  el("bo").textContent = t("Gata. La șosetele negre, albe și gri aplicația nu spune niciodată „sigur”: arată doar variante.");
  el("bench").disabled = false; el("bench").style.opacity = 1;
};

// podele desenate: 5 perechi și 3 văduve pe fiecare
el("bench2").onclick = async () => {
  el("bench2").disabled = true; const N = 20, sum = { good: 0, bad: 0, badSure: 0, found: 0, socks: 0 };
  for (let i = 0; i < N; i++) {
    const r = FSSamples.rng(900 + i), ns = Object.keys(FSSamples.SOCKS).sort(() => r() - 0.5), p = FSSamples.floorPhoto(ns.slice(0, 5), ns.slice(5, 8), 900 + i, { touch: i % 3 });
    const j = FSSamples.judge(FSPairs.analyze(p.image), p.truth); for (const k in sum) sum[k] += j[k];
    el("b2").textContent = t("Podele: {0}. Șosete văzute: {1} din {2}. Perechi corecte: {3} din {4}. Perechi greșite: {5}, din care spuse cu siguranță: {6}.", i + 1, sum.found, sum.socks, sum.good, (i + 1) * 5, sum.bad, sum.badSure);
    await new Promise((q) => setTimeout(q));
  }
  el("bench2").disabled = false;
};

langButtons(el("langs"), () => { fillDemo(); if (T.a) learnIt(T.a, T.box); searchIt(); });
fillDemo();
