// FindSocks – ecranele: acasă → arată șoseta → confirmă → caută → găsită.
"use strict";

const $ = (id) => document.getElementById(id);
const video = $("video"), work = document.createElement("canvas");
const S = { step: "home", model: null, name: "", timer: 0, run: 0, hist: [], seen: null, need: 900, quietUntil: 0, paused: false, last: null, lineAt: 0 };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

const TAGS = ["Mașina de spălat e suspectul principal. Noi strângem dovezi.", "Undeva, în grămada aceea, cineva o așteaptă.", "Agenția matrimonială pentru șosete singure."];
const NAMES = {
  stripes: ["Dungulescu", "Zebra de Serviciu", "Marinarul Pierdut"], pattern: ["Domnișoara Model", "Artista", "Fantezista"],
  blocks: ["Bicolora", "Vârf-de-Fală"], plain: ["Simpluța", "Modesta", "Clasica"],
  black: ["Umbra Nopții", "Agentul Negru"], white: ["Fulgușor", "Albă-ca-Rufa"], grey: ["Norișor", "Șoricel"],
};
const SEARCH = ["Plimbă încet telefonul peste grămadă…", "Caut… cineva de aici minte.", "Verific alibiul fiecărei șosete…", "Mașina de spălat neagă tot.", "Răbdare, dragostea cere timp."];
const WIN = ["Reuniți după atâtea spălări!", "Se cunosc de la fabrică!", "Pot să vă declar pereche!", "Dosar închis. Mașina de spălat e liberă… deocamdată.", "Nunta e în sertar, la ora opt!", "Știam eu că nu a plecat de tot!"];
const BLIND = { black: "Toate sunt negre, dragostea e oarbă. Uite cele mai bune variante:", white: "Alb pe alb… nici mama lor nu le deosebește. Uite cele mai bune variante:", grey: "Cincizeci de nuanțe de gri. Uite cele mai bune variante:" };

// ---------- ajutoare ----------
function say(text, hint = "") { $("say").textContent = t(text); $("hint").textContent = hint ? t(hint) : ""; }
function buttons(list) {
  $("btns").replaceChildren(...list.map(([label, cls, fn]) => { const b = document.createElement("button"); b.className = cls; b.textContent = t(label); b.onclick = fn; return b; }));
}
function show(id) { for (const s of ["home", "cam"]) $(s).hidden = s !== id; }
function clearMarks() { $("marks").replaceChildren(); $("arrow").hidden = true; }
function still(on) { $("still").hidden = !on; }

// ---------- acasă ----------
function home() {
  S.step = "home"; S.run++; clearTimeout(S.timer); Cam.stop(); Cam.keepAwake(false); clearMarks(); Fx.conf = null; $("confetti").hidden = true;
  if (window.speechSynthesis) speechSynthesis.cancel();
  show("home");
}
async function begin() {
  Fx.unlock();   // înainte de orice await (iPhone)
  if (S.step === "home") history.pushState({ cam: 1 }, "");
  show("cam"); await learnStep();
}

// ---------- 1. arată șoseta ----------
async function learnStep() {
  S.step = "learn"; $("stage").classList.remove("whole"); const run = ++S.run; clearTimeout(S.timer); clearMarks(); still(false);
  $("target").hidden = true; $("meter").hidden = true; $("tools").hidden = false; $("frame").hidden = false; setPaused(false); placeFrame();
  say("Pornesc camera…"); buttons([]);
  const problem = await Cam.start(video);
  if (run !== S.run) { if (S.step === "home") Cam.stop(); return; }
  Cam.keepAwake(true); drawZoom(); $("torch").hidden = !Cam.caps().torch;
  if (problem) return cameraProblem(problem);
  say("Pune o șosetă în cadru", "Întinsă, pe ceva de altă culoare. Să ocupe cât mai mult din cadru.");
  buttons([["📸 Ține-o minte", "big", capture]]);
}
function cameraProblem(problem) {
  $("frame").hidden = true; $("tools").hidden = true;
  say("Camera face nazuri", problem);
  buttons([["Pe poze", "soft", () => { location.href = "test.html"; }], ["Mai încearcă", "big", () => { Fx.unlock(); learnStep(); }]]);
}
function placeFrame() {
  const W = $("stage").clientWidth, H = $("stage").clientHeight; let h = Math.max(120, Math.min(H - 170, W * 1.05)), w = Math.min(W * 0.76, h * 0.95), y = 68 + (H - 170 - h) / 2;
  if (W > H && H < 560) { h = Math.max(120, H - 84); w = Math.min(W * 0.7, h * 1.3); y = 14; }   // telefonul culcat
  S.frame = { x: (W - w) / 2, y, w, h };
  Object.assign($("frame").style, { left: S.frame.x + "px", top: S.frame.y + "px", width: w + "px", height: h + "px" });
}
function capture() {
  Fx.unlock(); Fx.beep(880, 60); Fx.buzz(30);
  const img = Cam.grab(video, work, 640);
  if (!img) return say("Camera încă se trezește", "Mai încearcă o dată într-o secundă.");
  const k = img.width / $("stage").clientWidth, f = S.frame;
  const m = FSPairs.learn(img, { x: f.x * k, y: f.y * k, w: f.w * k, h: f.h * k });
  if (!m) return say("Nu văd nicio șosetă", "Mai adu-o puțin în cadru și încearcă iar.");
  if (m.many) { Fx.hmm(); return say("Văd mai multe șosete", "Arată-mi doar una, de aproape."); }
  if (m.small) { Fx.hmm(); return say("Vino mai aproape", "Șoseta trebuie să umple cadrul. Dacă îl umple deja, pune-o pe ceva de altă culoare."); }
  confirmStep(m);
}

// ---------- 2. am înțeles bine? ----------
function cutout(canvas, m, W, H) {   // șoseta decupată, pe fundal crem
  const p = m.preview, c = document.createElement("canvas"); c.width = p.width; c.height = p.height;
  const d = new Uint8ClampedArray(p.data); let x0 = p.width, x1 = 0, y0 = p.height, y1 = 0;
  for (let i = 0; i < p.mask.length; i++) if (p.mask[i]) { const x = i % p.width, y = (i / p.width) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } else d[i * 4 + 3] = 0;
  c.getContext("2d").putImageData(new ImageData(d, p.width, p.height), 0, 0);
  canvas.width = W; canvas.height = H; const g = canvas.getContext("2d"), w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min((W * 0.8) / w, (H * 0.68) / h);
  g.fillStyle = "#cfe8e8"; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = "high";
  g.drawImage(c, x0, y0, w, h, (W - w * s) / 2, (H - h * s) / 2, w * s, h * s);
}
function confirmStep(m) {
  S.step = "confirm"; S.model = m; S.name = pick(NAMES[m.tone || m.kind]);
  cutout($("still"), m, $("stage").clientWidth * 2, $("stage").clientHeight * 2); still(true);
  $("frame").hidden = true; $("tools").hidden = true;
  const again = ["📸 Mai fac o poză", m.separated ? "soft" : "big", () => { Fx.unlock(); learnStep(); }];
  const goOn = [m.separated ? "🔎 Caută perechea" : "Merge și așa", m.separated ? "big" : "soft", () => { Fx.unlock(); huntStep(); }];
  if (!m.separated) say("Nu văd unde se termină șoseta", "Pune-o pe ceva de altă culoare, ca să o învăț bine.");
  else {
    $("say").textContent = t("Ți-o prezint pe {0}", t(S.name));
    $("hint").textContent = t(m.neutral ? "E simplă și fără culoare, deci va fi greu: îți arăt variante, nu certitudini." : "Se vede bine toată șoseta? Pune-o deoparte, ca să nu o găsesc tot pe ea.");
  }
  buttons(m.separated ? [again, goOn] : [goOn, again]);
}

// ---------- 3. căutarea ----------
async function huntStep() {
  S.step = "hunt"; $("stage").classList.remove("whole"); const run = ++S.run; clearTimeout(S.timer);
  S.hist = []; S.seen = null; S.last = null; S.lineAt = 0;
  still(false); clearMarks(); setPaused(false);
  cutout($("thumb"), S.model, 96, 96); $("targetName").textContent = t(S.name); $("target").hidden = false;
  $("frame").hidden = true; $("tools").hidden = false; $("meter").hidden = false; meter(0, false);
  say(SEARCH[0], "Ține telefonul la două palme deasupra șosetelor.");
  huntButtons(false);
  const problem = await Cam.start(video);
  if (run !== S.run) { if (S.step === "home") Cam.stop(); return; }
  if (problem) { $("meter").hidden = true; return cameraProblem(problem); }
  tick(run);
}
function huntButtons(has) {
  if (S.hasBtn === has && $("btns").children.length === 2 && $("btns").dataset.step === "hunt") return;
  S.hasBtn = has;
  buttons([["Altă șosetă", "soft", () => { Fx.unlock(); learnStep(); }], ["Asta e!", "big ok", () => { Fx.unlock(); if (S.last) resultStep(S.last, "user"); }]]);
  $("btns").dataset.step = "hunt"; $("btns").lastChild.disabled = !has; $("btns").lastChild.style.opacity = has ? 1 : 0.35;
}
function meter(score, good) { $("bar").style.width = Math.round(score * 100) + "%"; $("meter").classList.toggle("good", good); }

function tick(run) {
  if (run !== S.run || S.step !== "hunt") return;
  const t0 = performance.now(); let img = null;
  if (!S.paused && !document.hidden) img = Cam.grab(video, work, FSMatch.SIDE * 2);
  if (img) look(FSPairs.search(img, S.model), t0);
  const dt = performance.now() - t0;
  if (run === S.run && S.step === "hunt") S.timer = setTimeout(() => tick(run), Math.max(40, dt * 0.5));   // lăsăm telefonul să respire
}

function look(r, now) {
  const c = r.level === "none" ? null : r.candidates[0];
  drawMarks(c ? r.candidates.filter((x) => x.raw >= FSMatch.MAYBE) : [], r.level);
  huntButtons(!!c); S.last = c ? r : null;
  meter(c ? FSMatch.percent(c.score) / 100 : 0, r.level === "good");
  S.hist.push({ now, level: r.level, x: c ? c.x : 0, y: c ? c.y : 0 }); S.hist = S.hist.filter((h) => now - h.now < 3500);

  if (c) {
    S.seen = { now, x: c.x, y: c.y }; $("arrow").hidden = true;
    if (r.tooClose) say("Prea aproape!", "Ridică puțin telefonul, ca să văd șosete, nu ață.");
    else if (r.level === "good") say("Stai așa! Cred că ea e…", "Ține telefonul nemișcat o clipă.");
    else if (r.level === "ambiguous") say("Hmm, seamănă. Dar și celelalte seamănă…", "Ține telefonul nemișcat o clipă.");
    else say("Poate… apropie-te puțin", "Dacă tu ești sigur, apasă „Asta e!”.");
    if (!S.beepAt || now - S.beepAt > 1300 - 900 * c.score) { S.beepAt = now; Fx.beep(380 + 520 * c.score, 50, 0.05); }   // tot mai des și mai ascuțit
    const need = r.level === "ambiguous" ? S.need + 700 : S.need;
    if (!r.tooClose && now > S.quietUntil && r.level !== "maybe" && steady(now, need, r.level)) resultStep(r, "auto");
    return;
  }
  const s = S.seen, gone = s ? now - s.now : 1e9, dx = s ? s.x - 0.5 : 0, dy = s ? s.y - 0.5 : 0;
  if (gone > 250 && gone < 3500 && Math.max(Math.abs(dx), Math.abs(dy)) > 0.22) {   // a ieșit din imagine: săgeata arată încotro
    $("arrow").hidden = false; $("arrow").style.transform = `rotate(${Math.atan2(dy * $("stage").clientHeight, dx * $("stage").clientWidth)}rad)`;
    say("A fugit într-acolo!", "Mută telefonul după săgeată.");
  } else if (gone > 1200) {
    $("arrow").hidden = true;
    if (now - S.lineAt > 5000) { S.lineAt = now; say(pick(SEARCH), "Ține telefonul la două palme deasupra șosetelor."); }
  }
}
// aceeași potrivire, cam în același loc, destul timp (iertăm câte o imagine mișcată)
function steady(now, need, level) {
  const n = S.hist.length;   // pe un telefon lent vin puține imagini pe secundă: atunci așteptăm mai mult, nu renunțăm
  if (n > 1) need = Math.min(2400, Math.max(need, (4.5 * (now - S.hist[0].now)) / (n - 1)));
  const h = S.hist.filter((x) => now - x.now <= need);
  if (h.length < 4 || now - S.hist[0].now < need) return false;
  if (h.filter((x) => x.level === level).length < h.length * 0.8) return false;
  const p = h.filter((x) => x.level === level), q = p[p.length - 1];
  return p.filter((x) => Math.hypot(x.x - q.x, x.y - q.y) < 0.2).length >= p.length * 0.8;
}
function drawMarks(list, level) {
  const W = $("stage").clientWidth, H = $("stage").clientHeight, host = $("marks");
  while (host.children.length > list.length) host.lastChild.remove();
  list.forEach((c, i) => {
    let m = host.children[i]; if (!m) { m = document.createElement("div"); m.append(document.createElement("span")); host.append(m); }
    const good = level === "good" && c.score >= FSMatch.GOOD, d = Math.max(74, Math.min(W * 0.62, Math.max(c.box.w * W, c.box.h * H) * 1.2));
    const y = (c.box.y + c.box.h / 2) * H;
    m.className = "mark" + (good ? " good" : i || level === "maybe" ? " weak" : "") + (y - d / 2 < 95 ? " low" : "");
    Object.assign(m.style, { left: (c.box.x + c.box.w / 2) * W + "px", top: y + "px", width: d + "px", height: d + "px" });
    m.firstChild.textContent = (level === "ambiguous" ? i + 1 + " · " : "") + FSMatch.percent(c.score) + "%";
  });
}

// ---------- 4. găsită (sau „poate”) ----------
function resultStep(r, who) {
  S.step = "result"; S.run++; clearTimeout(S.timer); $("arrow").hidden = true; $("tools").hidden = true; setPaused(false);
  const g = $("still").getContext("2d"); $("still").width = work.width; $("still").height = work.height; g.drawImage(work, 0, 0); still(true);   // înghețăm exact imaginea analizată
  drawMarks(r.candidates.filter((x) => x.raw >= FSMatch.MAYBE), r.level);
  $("btns").dataset.step = "";
  const no = ["Nu e ea", "soft", () => { Fx.unlock(); S.need = 1700; S.quietUntil = performance.now() + 2500; huntStep(); }];
  if (who === "user") return party();
  if (r.level === "ambiguous") {
    Fx.hmm(); Fx.buzz([60, 60, 60]);
    say(r.candidates.length > 1 ? BLIND[S.model.tone] : "Seamănă, dar nu bag mâna în foc.", "Pune-le una lângă alta la lumină și hotărăște tu.");
    if (r.candidates.length > 1) no[0] = "Niciuna";
    Fx.say($("say").textContent); buttons([no, ["Am găsit-o!", "big ok", () => { Fx.unlock(); party(); }]]);
    return;
  }
  party(no, r.twins);
}
function party(no, twins) {
  $("tools").hidden = true; meter(1, true);
  Fx.fanfare(); Fx.buzz([80, 60, 80, 60, 260]); Fx.confetti($("confetti"));
  say(pick(WIN), no ? (twins ? "Am văzut două la fel de potrivite. Verifică-le pe amândouă." : "Verifică și tu, eu sunt doar un telefon.") : "");
  const line = $("say").textContent; setTimeout(() => { if (S.step === "result") Fx.say(line); }, 900);
  buttons([...(no ? [no] : []), ["🧦 Încă o șosetă", "big", () => { Fx.unlock(); S.need = 900; learnStep(); }]]);
}

// ---------- butoanele camerei ----------
function drawZoom() { $("zoomVal").textContent = Cam.zoom + "×"; }
function setPaused(p) { S.paused = p; $("freeze").classList.toggle("on", p); $("freeze").textContent = p ? "▶" : "⏸"; if (Cam.stream) p ? video.pause() : video.play().catch(() => {}); }
$("minus").onclick = async () => { await Cam.setZoom(video, Cam.zoom - 1); drawZoom(); };
$("plus").onclick = async () => { await Cam.setZoom(video, Cam.zoom + 1); drawZoom(); };
$("torch").onclick = async () => { await Cam.setTorch(!Cam.torch); $("torch").classList.toggle("on", Cam.torch); };
$("freeze").onclick = () => setPaused(!S.paused);
$("sound").onclick = () => { Fx.mute(!Fx.muted); Fx.unlock(); drawSound(); };
function drawSound() { $("sound").textContent = Fx.muted ? "🔇" : "🔊"; }
$("back").onclick = () => history.back();
window.addEventListener("popstate", () => { if (S.step !== "home") home(); });
$("go").onclick = begin;

window.addEventListener("resize", () => { if (S.step === "learn") placeFrame(); });
document.addEventListener("visibilitychange", async () => {
  if (S.step === "home") return;
  if (document.hidden) { Cam.stop(); $("torch").classList.remove("on"); }
  else { Cam.keepAwake(true); if (S.step === "learn" || S.step === "hunt" || S.step === "shoot") { const run = S.run, p = await Cam.start(video); if (p && run === S.run) cameraProblem(p); else if (run !== S.run && S.step === "home") Cam.stop(); } }
});

// ---------- limbă, instalare ----------
langButtons($("langs"), () => { $("tag").textContent = t(S.tag); drawAI(); drawInstall(); });
S.tag = pick(TAGS); $("tag").textContent = t(S.tag); drawSound();

// Android: Chrome ne dă fereastra lui de instalare (installEvent). iPhone: nu există așa ceva, deci arătăm pașii.
// Linkul cu ?instaleaza deschide direct fereastra de instalare (bun de trimis prietenilor).
let installEvent = null, installed = matchMedia("(display-mode:standalone)").matches || !!navigator.standalone;
const UA = navigator.userAgent, isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), isAndroid = /Android/.test(UA);
const inApp = /FBAN|FBAV|Instagram|WhatsApp|GSA\/|; wv\)/.test(UA);   // pagina deschisă în alt program: de acolo nu se poate instala
function drawInstall() {
  $("install").hidden = installed || !(installEvent || isIOS || isAndroid);
  const steps = installEvent ? [] : inApp ? ["Apasă pe „…” sau „⋮”, sus sau jos pe ecran.", isIOS ? "Alege „Deschide în Safari”." : "Alege „Deschide în Chrome”.", "Apasă din nou „Instalează pe telefon”."]
    : isIOS ? ["Apasă Partajează: pătratul cu săgeată în sus. Dacă nu îl vezi, caută-l sub „…”.", "Alege „Adaugă pe ecranul principal”.", "Apasă „Adaugă”."]
    : isAndroid ? ["Apasă „⋮”, sus în dreapta.", "Alege „Adaugă pe ecranul principal” sau „Instalează aplicația”.", "Confirmă cu „Instalează”."] : ["Deschide linkul acesta pe telefon."];
  $("intext").textContent = t(installed ? "Gata! Caută șoseta printre aplicațiile tale." : inApp && !installEvent ? "De aici nu se poate instala. Deschide pagina în browserul telefonului:" : "O deschizi ca pe orice aplicație și merge și fără internet. E gratuită.");
  $("insteps").replaceChildren(...(installed ? [] : steps).map((x) => { const li = document.createElement("li"); li.textContent = t(x); return li; }));
  $("inok").textContent = t(installEvent && !installed ? "Instalează" : "Am înțeles"); $("inlater").hidden = installed || !installEvent;
}
function openInstall() { drawInstall(); $("inbox").hidden = false; $("inok").focus(); }
function closeInstall() { $("inbox").hidden = true; }
async function askInstall() {   // fereastra telefonului; se poate folosi o singură dată
  const e = installEvent; if (!e) return closeInstall();
  installEvent = null; e.prompt(); await e.userChoice; closeInstall(); drawInstall();
}
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvent = e; drawInstall(); });
window.addEventListener("appinstalled", () => { installed = true; installEvent = null; openInstall(); });
$("install").onclick = () => installEvent ? askInstall() : openInstall();
$("inok").onclick = askInstall; $("inlater").onclick = closeInstall;
$("inbox").addEventListener("click", (e) => { if (e.target === $("inbox")) closeInstall(); });
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeInstall(); });
drawInstall(); if (!installed && new URLSearchParams(location.search).has("instaleaza")) openInstall();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
