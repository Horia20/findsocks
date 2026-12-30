// FindSocks – camera, sunet, vibrație, voce. Adaptat după Lupa din Inventar-M (inclusiv reparațiile pentru iPhone).
"use strict";

const Cam = {
  stream: null, zoom: 1, soft: 1, torch: false, wake: null,

  // întoarce null dacă merge sau textul problemei
  async start(video) {
    const live = Cam.stream && Cam.stream.getVideoTracks().some((x) => x.readyState === "live");
    if (!live) {
      Cam.stream = null; Cam.torch = false;
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        // pe iPhone, în Facebook, Gmail, WhatsApp etc. camera nu merge – doar în Safari sau din iconița de pe ecran
        return "Camera nu poate porni aici. Deschide pagina în Safari sau Chrome, nu din alt program.";
      }
      try {
        Cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
      } catch (err) {
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
        const denied = ios ? "Nu am voie la cameră. Pe iPhone: Setări → Safari → Cameră → Permite, apoi redeschide." : "Nu am voie la cameră. Dă-mi voie din setările telefonului, promit că mă uit doar la șosete.";
        if (err && (err.name === "NotAllowedError" || err.name === "SecurityError")) return denied;
        if (err && err.name === "NotFoundError") return "Nu găsesc nicio cameră aici. Poți încerca pe poze.";
        try { Cam.stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false }); }   // unele telefoane refuză cerințele de mai sus
        catch (_) { return "Camera nu pornește. Închide alte aplicații care o folosesc și mai încearcă."; }
      }
    }
    if (video.srcObject !== Cam.stream) video.srcObject = Cam.stream;
    video.setAttribute("playsinline", ""); video.muted = true;
    await video.play().catch(() => {});
    for (let i = 0; i < 40 && !video.videoWidth; i++) await new Promise((r) => setTimeout(r, 100));   // iPhone: imaginea vine după o clipă
    if (!video.videoWidth) return "Camera nu pornește. Închide alte aplicații care o folosesc și mai încearcă.";
    await Cam.setZoom(video, Cam.zoom);
    return null;
  },
  stop() {
    if (Cam.stream) Cam.stream.getTracks().forEach((x) => x.stop());
    Cam.stream = null; Cam.torch = false;
  },
  track() { return Cam.stream && Cam.stream.getVideoTracks()[0]; },
  caps() { const x = Cam.track(); try { return x && x.getCapabilities ? x.getCapabilities() : {}; } catch (_) { return {}; } },

  // întâi zoomul camerei (mai clar), altfel mărim imaginea pe ecran
  async setZoom(video, z) {
    Cam.zoom = Math.max(1, Math.min(5, z)); let hw = false;
    const cap = Cam.caps();
    if (cap.zoom) { try { await Cam.track().applyConstraints({ advanced: [{ zoom: Math.min(cap.zoom.max, Math.max(cap.zoom.min, Math.max(1, cap.zoom.min) * Cam.zoom)) }] }); hw = true; } catch (_) { /* fără zoom */ } }
    Cam.soft = hw ? 1 : Cam.zoom;
    video.style.transform = Cam.soft === 1 ? "" : `scale(${Cam.soft})`;
  },
  async setTorch(on) {
    if (!Cam.caps().torch) return false;
    try { await Cam.track().applyConstraints({ advanced: [{ torch: on }] }); Cam.torch = on; return true; } catch (_) { return false; }
  },
  // exact ce se vede pe ecran (video acoperă cadrul și poate fi mărit), desenat într-un canvas de latura dată
  // whole: toată imaginea camerei, chiar dacă ecranul arată mai puțin
  grab(video, canvas, side, whole) {
    const W = whole ? video.videoWidth : video.clientWidth, H = whole ? video.videoHeight : video.clientHeight, vw = video.videoWidth, vh = video.videoHeight;
    if (!W || !H || !vw) return null;
    const k = side / Math.max(W, H), s = Math.max(W / vw, H / vh) * Cam.soft, sw = W / s, sh = H / s;
    const w = Math.round(W * k), h = Math.round(H * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, w, h);
    return g.getImageData(0, 0, w, h);
  },
  async keepAwake(on) {
    try {
      if (on && "wakeLock" in navigator && (!Cam.wake || Cam.wake.released)) Cam.wake = await navigator.wakeLock.request("screen");
      if (!on && Cam.wake) { const w = Cam.wake; Cam.wake = null; await w.release(); }
    } catch (_) { /* telefonul nu știe */ }
  },
};

const Fx = {
  ac: null, muted: (() => { try { return localStorage.getItem("fs_mute") === "1"; } catch (_) { return false; } })(),
  // se cheamă direct din apăsarea butonului: altfel iPhone-ul nu lasă nici sunetul, nici vocea
  unlock() {
    try { Fx.ac = Fx.ac || new (window.AudioContext || window.webkitAudioContext)(); if (Fx.ac.state !== "running") Fx.ac.resume(); } catch (_) { /* fără sunet */ }
    if (window.speechSynthesis && !Fx.muted && !Fx.primed) { try { speechSynthesis.speak(new SpeechSynthesisUtterance(" ")); Fx.primed = true; } catch (_) { /* */ } }
  },
  beep(freq, ms = 80, vol = 0.08, at = 0) {
    if (Fx.muted || !Fx.ac) return;
    try {
      const o = Fx.ac.createOscillator(), g = Fx.ac.createGain(), t0 = Fx.ac.currentTime + at;
      o.type = "triangle"; o.frequency.value = freq; g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
      o.connect(g); g.connect(Fx.ac.destination); o.start(t0); o.stop(t0 + ms / 1000);
    } catch (_) { /* fără sunet */ }
  },
  fanfare() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => Fx.beep(f, i === 5 ? 500 : 150, 0.16, i * 0.12)); },
  hmm() { Fx.beep(330, 160, 0.12); Fx.beep(294, 260, 0.12, 0.17); },
  buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (_) { /* iPhone: nu există */ } },
  say(text) {
    if (Fx.muted || !window.speechSynthesis) return;
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[„”“"«»*]|\p{Extended_Pictographic}/gu, "")), v = speechSynthesis.getVoices().find((x) => x.lang.toLowerCase().startsWith(LANG));
      u.lang = LANGS[LANG].locale; if (v) u.voice = v; speechSynthesis.speak(u);
    } catch (_) { /* fără voce */ }
  },
  mute(m) { Fx.muted = m; try { localStorage.setItem("fs_mute", m ? "1" : "0"); } catch (_) { /* */ } if (m && window.speechSynthesis) speechSynthesis.cancel(); },
  confetti(canvas) {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    canvas.hidden = false;
    const W = (canvas.width = canvas.clientWidth), H = (canvas.height = canvas.clientHeight), g = canvas.getContext("2d");
    const col = ["#ff5a4e", "#ffc83d", "#35c26b", "#2d9bb0", "#fff8e8", "#e58fae"], sock = new Path2D("M40 6 h30 a6 6 0 0 1 6 6 v62 c0 12 -4 20 -14 27 l-26 20 c-12 9 -27 6 -33 -5 c-6 -11 -2 -23 9 -30 l16 -11 c5 -4 6 -7 6 -13 v-50 a6 6 0 0 1 6 -6 z");
    const ps = Array.from({ length: 90 }, (_, i) => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.3, y: H * 0.55, vx: (Math.random() - 0.5) * 11, vy: -7 - Math.random() * 11, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: col[i % 6], s: i % 4 === 0 }));
    const t0 = performance.now(), id = (Fx.conf = {});
    const step = (t) => {   // se oprește singur după 3 secunde
      g.clearRect(0, 0, W, H);
      if (t - t0 > 3000 || Fx.conf !== id) { if (Fx.conf === id) canvas.hidden = true; return; }
      for (const p of ps) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.35; p.vx *= 0.99; p.r += p.vr;
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        if (p.s) { g.scale(0.26, 0.26); g.translate(-38, -65); g.fill(sock); } else g.fillRect(-5, -3, 10, 6);
        g.restore();
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
};
