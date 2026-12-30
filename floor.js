// FindSocks – ecranul „Împerechează tot”: poză cu șosetele de pe jos → perechile numerotate → le iei pe rând.
"use strict";

const A = { photo: null, res: null, pick: -1, box: null };
const PAIR_COLORS = ["#ffc83d", "#4fd1ff", "#ff7ac8", "#8ce563", "#ff8a3d", "#b79bff", "#3df0c4", "#ff5a4e", "#fff06a", "#9db7ff"];

async function beginAll() {
  Fx.unlock();   // înainte de orice await (iPhone)
  if (S.step === "home") history.pushState({ cam: 1 }, "");
  show("cam"); await shootStep();
}
async function shootStep() {
  S.step = "shoot"; $("stage").classList.add("whole"); const run = ++S.run; clearTimeout(S.timer); clearMarks(); still(false); A.res = null;
  $("target").hidden = true; $("meter").hidden = true; $("frame").hidden = true; $("tools").hidden = false; $("btns").dataset.step = ""; setPaused(false);
  Cam.zoom = 1; say("Pornesc camera…"); buttons([]);
  const problem = await Cam.start(video);
  if (run !== S.run) { if (S.step === "home") Cam.stop(); return; }
  Cam.keepAwake(true); drawZoom(); $("torch").hidden = !Cam.caps().torch;
  const gallery = ["🖼 Din galerie", "soft", () => { Fx.unlock(); $("file").click(); }];
  if (problem) { $("tools").hidden = true; say("Camera face nazuri", problem); return buttons([gallery, ["Mai încearcă", "big", () => { Fx.unlock(); shootStep(); }]]); }
  say("Prinde toate șosetele în poză", "De sus, împrăștiate, pe o podea de altă culoare. Pot să se atingă, dar nu să se acopere.");
  buttons([gallery, ["📸 Fă poza", "big", () => { Fx.unlock(); Fx.beep(880, 60); Fx.buzz(30); const img = Cam.grab(video, work, 1280, true); if (img) sortPhoto(img); else say("Camera încă se trezește", "Mai încearcă o dată într-o secundă."); }]]);
}
$("file").onchange = async (e) => {
  const file = e.target.files[0]; e.target.value = ""; if (!file) return;
  const run = S.run, url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    if (run !== S.run) return;
    const k = Math.min(1, 1280 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
    const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(im, 0, 0, c.width, c.height);
    sortPhoto(g.getImageData(0, 0, c.width, c.height));
  } catch (_) { say("Hopa!", "Nu pot citi poza. Încearcă una JPG sau PNG."); } finally { URL.revokeObjectURL(url); }
};

function sortPhoto(img) {
  S.step = "sorting"; const run = ++S.run;
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; c.getContext("2d").putImageData(img, 0, 0);
  A.photo = c; A.res = null; A.pick = -1; drawFloor(); still(true); $("tools").hidden = true;
  const ai = !!FSAI.key(); let trouble = "";
  say(ai ? "Claude ia declarații de la fiecare șosetă…" : "Iau declarații de la fiecare șosetă…", ai ? "Durează cam 10 secunde." : "Durează o clipă."); buttons(ai ? [["Renunță", "soft", again]] : []);
  setTimeout(async () => {   // lăsăm întâi ecranul să se deseneze
    if (run !== S.run) return;
    let res = null;
    if (ai) { try { res = await FSAI.analyze(c, LANG_NAMES[LANG]); } catch (e) { trouble = e.text || "Claude e ocupat acum."; } if (run !== S.run) return; }
    A.res = res || FSPairs.analyze(img); A.res.pairs.sort((p, q) => q.sure - p.sure); A.trouble = trouble; S.step = "sorted";
    if (A.res.socks.length < 2) { Fx.hmm(); drawFloor(); say("Nu văd destule șosete", trouble || "Pune-le pe o podea de altă culoare, puțin depărtate, și fă poza de sus."); return buttons([["📸 Altă poză", "big", again]]); }
    overview(); drawFloor();
    if (A.res.pairs.some((p) => p.sure)) { Fx.fanfare(); Fx.buzz([80, 60, 200]); Fx.confetti($("confetti")); } else Fx.hmm();
    Fx.say($("say").textContent);
  }, 60);
}
const again = () => { Fx.unlock(); shootStep(); };

// Numărăm drept perechi doar ce e sigur sau confirmat de om; restul sunt bănuieli („?”) și se întreabă pe rând.
function overview() {
  A.pick = -1; const { socks, pairs, singles } = A.res, sure = pairs.filter((p) => p.sure).length, maybe = pairs.length - sure;
  $("say").textContent = [sure === 1 ? t("O pereche!") : sure ? t("Perechi: {0}", sure) : maybe ? "" : t("Nicio pereche. Ce tragedie!"), maybe ? t("De verificat: {0}", maybe) : "", singles.length ? t("Văduve: {0} 💔", singles.length) : ""].filter(Boolean).join(" · ");
  $("hint").textContent = A.trouble ? t(A.trouble) + " " + t("Am ghicit singur, fără Claude.") : maybe ? t(A.res.ai ? "La cele cu „?” nu sunt sigur. Ia-le pe rând și spune-mi tu." : "La cele cu „?” doar bănuiesc. Cu Claude pornit, pe prima pagină, nimeresc mai bine.")
    : A.res.ai ? t("Claude a văzut {0} șosete. Atinge una ca să-i vezi perechea.", socks.length) : t("Am văzut {0} șosete. Lipsește vreuna? Mut-o pe ceva de altă culoare.", socks.length);
  buttons([["📸 Altă poză", "soft", again], ...(pairs.length ? [["Ia-le pe rând", "big", () => { Fx.unlock(); choose(0); }]] : [])]);
}
function choose(i) {
  const { pairs, singles } = A.res; if (i < 0 || i >= pairs.length) { overview(); return drawFloor(); }
  A.pick = i; const p = pairs[i]; Fx.beep(p.sure ? 780 : 420, 90, 0.1);
  $("say").textContent = p.sure ? t("Perechea {0} din {1}", i + 1, pairs.length) + (A.res.ai || p.neutral || p.asked ? "" : " · " + FSMatch.percent(p.score) + "%") : t("Sunt pereche?") + ` (${i + 1}/${pairs.length})`;
  $("hint").textContent = p.why || t(p.sure ? "Astea două sunt făcute una pentru alta." : p.neutral ? "Simple și fără culoare: compară-le tu la lumină." : p.alike ? "Mai e una care seamănă la fel de bine. Verifică-le." : "Seamănă, dar nu bag mâna în foc.");
  if (p.sure) buttons([["Toate", "soft", () => { overview(); drawFloor(); }], [i + 1 < pairs.length ? "Următoarea →" : "Gata!", "big", () => { Fx.unlock(); choose(i + 1); }]]);
  else buttons([["Nu", "soft", () => { Fx.unlock(); pairs.splice(i, 1); singles.push(p.a, p.b); choose(i); }], ["Da, pereche!", "big", () => { Fx.unlock(); p.sure = p.asked = true; choose(i + 1); }]]);
  drawFloor();
}

function drawFloor() {
  const st = $("stage"), dpr = Math.min(2, window.devicePixelRatio || 1), W = Math.round(st.clientWidth * dpr), H = Math.round(st.clientHeight * dpr), cv = $("still"), g = (cv.width = W, cv.height = H, cv.getContext("2d")), p = A.photo;
  // toată poza trebuie să se vadă, între butoanele de sus și panou
  const flat = W > H, top = (flat ? 4 : 66) * dpr, room = H - top - (flat ? 4 : 26) * dpr, k = Math.min(W / p.width, room / p.height), w = p.width * k, h = p.height * k, x0 = (W - w) / 2, y0 = top + (room - h) / 2;
  A.box = { x0: x0 / dpr, y0: y0 / dpr, w: w / dpr, h: h / dpr };
  g.fillStyle = "#06262e"; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high"; g.drawImage(p, x0, y0, w, h);
  if (!A.res) return;
  const { socks, pairs, singles } = A.res;
  if (A.pick >= 0) {   // întunecăm tot în afară de perechea aleasă
    g.fillStyle = "rgba(6,38,46,.72)"; g.fillRect(x0, y0, w, h);
    for (const i of [pairs[A.pick].a, pairs[A.pick].b]) { const s = socks[i], m = 0.02; g.save(); g.beginPath(); g.ellipse(x0 + (s.x + s.w / 2) * w, y0 + (s.y + s.h / 2) * h, (s.w * 0.62 + m) * w, (s.h * 0.62 + m) * h, 0, 0, 7); g.clip(); g.drawImage(p, x0, y0, w, h); g.restore(); }
  }
  const edge = (s, c, z) => { g.fillStyle = c; for (let i = 0; i < s.outline.length; i += 2) { g.beginPath(); g.arc(x0 + s.outline[i] * w, y0 + s.outline[i + 1] * h, z * dpr, 0, 7); g.fill(); } };
  const badge = (s, txt, c, R) => { const x = x0 + s.cx * w, y = y0 + s.cy * h; g.beginPath(); g.arc(x, y, R * dpr, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 2 * dpr; g.strokeStyle = "#0b3540"; g.stroke(); g.fillStyle = "#0b3540"; g.font = `800 ${R * 1.15 * dpr}px system-ui, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, x, y + dpr); };
  const side = socks.reduce((q, s) => q + Math.sqrt(s.w * A.box.w * s.h * A.box.h), 0) / socks.length, R = Math.max(9, Math.min(17, side * 0.27));   // numărul nu trebuie să acopere șoseta
  pairs.forEach((q, i) => { if (A.pick >= 0 && A.pick !== i) return; const c = PAIR_COLORS[i % PAIR_COLORS.length], a = socks[q.a], b = socks[q.b];
    if (A.pick === i) { g.strokeStyle = c; g.lineWidth = 4 * dpr; g.setLineDash([10 * dpr, 7 * dpr]); g.beginPath(); g.moveTo(x0 + a.cx * w, y0 + a.cy * h); g.lineTo(x0 + b.cx * w, y0 + b.cy * h); g.stroke(); g.setLineDash([]); }
    for (const s of [a, b]) { edge(s, "#0b3540", 2.6); edge(s, c, 1.7); if (A.pick < 0) badge(s, i + 1 + (q.sure ? "" : "?"), c, q.sure ? R : R * 1.15); } });
  if (A.pick < 0) singles.forEach((i) => { if (!A.res.ai) edge(socks[i], "rgba(255,255,255,.8)", 1.2); badge(socks[i], "💔", "#fff", R); });
}
// atingi o șosetă → îi vezi perechea
$("stage").addEventListener("click", (e) => {
  if (S.step !== "sorted" || !A.res || e.target.closest("button")) return;
  const r = $("stage").getBoundingClientRect(), x = (e.clientX - r.left - A.box.x0) / A.box.w, y = (e.clientY - r.top - A.box.y0) / A.box.h, asp = A.box.h / A.box.w;
  let best = -1, bd = 0.09; A.res.socks.forEach((s, i) => { const d = Math.hypot(x - s.cx, (y - s.cy) * asp); if (d < bd) { bd = d; best = i; } });
  if (best < 0) return; Fx.unlock();
  const i = A.res.pairs.findIndex((p) => p.a === best || p.b === best);
  if (i >= 0) choose(i); else { overview(); drawFloor(); say("Asta e văduvă 💔", "Perechea ei nu e în poză. Mașina de spălat refuză să comenteze."); }
});
window.addEventListener("resize", () => { if (S.step === "sorted" || S.step === "sorting") drawFloor(); });
$("goall").onclick = beginAll;

// ---------- cheia Claude ----------
const LANG_NAMES = { ro: "Romanian", en: "English", uk: "Ukrainian" };
function drawAI() {
  const on = !!FSAI.key();
  $("aiopen").textContent = t(on ? "✨ Claude: pornit" : "✨ Claude: oprit");
  $("privacy").textContent = t(on ? "„Împerechează tot” trimite poza la Claude. Restul rămâne pe telefon." : "Pozele rămân pe telefonul tău. Fără cont.");
  $("aioff").textContent = t(on ? "Oprește" : "Nu acum");
}
function closeAI() { $("aibox").hidden = true; $("aikey").value = ""; $("aimsg").textContent = ""; drawAI(); $("aiopen").focus(); }
$("aiopen").onclick = () => { drawAI(); $("aimsg").textContent = FSAI.key() ? t("Cheia e salvată. Lipește alta doar dacă vrei s-o schimbi.") : ""; $("aibox").hidden = false; $("aikey").focus(); };
$("aioff").onclick = () => { FSAI.save(""); closeAI(); };   // „Oprește” șterge cheia de pe telefon
$("aibox").addEventListener("click", (e) => { if (e.target === $("aibox")) closeAI(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("aibox").hidden) closeAI(); });
$("aiform").onsubmit = async (e) => {
  e.preventDefault(); const k = $("aikey").value.trim() || FSAI.key();
  if (!k.startsWith("sk-ant-")) { $("aimsg").textContent = t("Cheia începe cu „sk-ant-”. Mai copiaz-o o dată, întreagă."); return; }
  $("aisave").disabled = true; $("aimsg").textContent = t("Verific cheia…");
  try { await FSAI.check(k); if (FSAI.save(k)) closeAI(); else $("aimsg").textContent = t("Telefonul nu mă lasă să păstrez cheia. Ieși din modul privat."); }
  catch (err) { $("aimsg").textContent = t(err.text === "Claude nu recunoaște cheia. Verific-o pe prima pagină." ? "Claude nu recunoaște cheia. Mai copiaz-o o dată, întreagă." : err.text); }
  $("aisave").disabled = false;
};
drawAI();
