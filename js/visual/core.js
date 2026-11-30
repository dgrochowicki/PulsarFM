// ---------- Obraz: płótno, pętla klatek, odtwarzacz (fala, kropka) ----------
// ---------- Obraz: wspólne ----------
const canvas = $("c");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, DPR = 1;
const stars = [];
let particles = [];

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  stars.length = 0;
  for (let i = 0; i < Math.round((W * H) / 3500); i++)
    stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + 0.2, a: Math.random() * 0.6 + 0.2, f: 0, ph: Math.random() * 6.28 });
  particles = [];
  vis.clear = true;
  if (sheetOpen) sizeSky();
}

// Układ: poziomo Słońce z lewej, Ziemia z prawej; pionowo Słońce u góry, Ziemia niżej.
function layout() {
  const m = Math.min(W, H);
  if (H > W) return { sun: { x: W * 0.5, y: H * 0.27 }, earth: { x: W * 0.5, y: H * 0.52 }, sunR: m * 0.075, earthR: m * 0.035, pulsar: { x: W * 0.84, y: H * 0.2 } };
  return { sun: { x: W * 0.24, y: H * 0.42 }, earth: { x: W * 0.72, y: H * 0.42 }, sunR: m * 0.07, earthR: m * 0.032, pulsar: { x: W * 0.9, y: H * 0.16 } };
}

const vis = {
  style: "marble", pulses: 0, chordPc: null, beatT: 0, pulseT: 0, flareT: 0, flareLevel: 0, hue: 220, hueTarget: 220, fast: false, clear: true,
  beat() { this.beatT = 1; },
  pulse() { this.pulses++; this.pulseT = 1; this.pulseAt = performance.now() / 1000; skyBeat(); },
  note(n) {
    const s = stars[Math.floor(Math.random() * stars.length)]; if (s) s.f = 1;
  },
  chord(m, chord) { this.chordPc = ((Tone.Frequency(chord[0]).toMidi() % 12) + 12) % 12; this.hueTarget = m === "dark" ? 300 : 220; },
  flare(level) { this.flareT = 1; this.flareLevel = level; RIDGE.flare = Math.max(RIDGE.flare, level); WAVES.flare = Math.max(WAVES.flare, level); CY.kick = 0.03; },
};

// Dane wygładzane poza requestAnimationFrame: w ukrytej karcie klatek nie ma, a muzyka gra dalej.
let lastDataT = performance.now();
function stepData() {
  const now = performance.now(), k = 1 - Math.exp(-((now - lastDataT) / 1000) * 1.2);
  lastDataT = now;
  for (const key of ["wind", "dens", "bz", "by", "kp"]) cur[key] = lerp(cur[key], target[key], k);
}

const pressure = () => 1.6726e-6 * cur.dens * cur.wind * cur.wind;
const standoff = () => clamp(10 * Math.pow(pressure() / 2, -1 / 6), 5, 14);
const auroraLevel = () => clamp((cur.kp - 2) / 6 + Math.max(0, -cur.bz) / 25, 0, 1);
const southward = () => clamp(-cur.bz / 15, 0, 1);
// Kształt magnetopauzy z modelu Shue: r = r0 * (2 / (1 + cos θ))^0.5, θ od kierunku na Słońce.
const shueR = (r0, th) => r0 * Math.sqrt(2 / Math.max(0.08, 1 + Math.cos(th)));
const r0px = (L) => L.earthR * standoff() * 0.6;

function shuePath(r0, span = 2.3) {
  ctx.beginPath();
  for (let th = -span; th <= span + 1e-6; th += 0.04) {
    const r = shueR(r0, th);
    th === -span ? ctx.moveTo(r * Math.cos(th), r * Math.sin(th)) : ctx.lineTo(r * Math.cos(th), r * Math.sin(th));
  }
}

// Cząstki wiatru: wspólne dla stylów, które je rysują.
function stepParticles(L, dt) {
  const s = L.sun, e = L.earth;
  const dx = e.x - s.x, dy = e.y - s.y, dist = Math.hypot(dx, dy);
  const ux = dx / dist, uy = dy / dist, px = -uy, py = ux;
  const speed = (dist / 3) * (cur.wind / 400);
  let n = (12 + cur.dens * 10) * dt;
  while (n > 0) {
    if (Math.random() < n) {
      const off = (Math.random() - 0.5) * Math.max(L.sunR * 3, r0px(L) * 3);
      particles.push({ x: s.x + ux * L.sunR + px * off, y: s.y + uy * L.sunR + py * off, vx: ux, vy: uy, life: 1, sp: speed * (0.8 + Math.random() * 0.4) });
    }
    n -= 1;
  }
  const r0 = r0px(L);
  for (const p of particles) {
    p.x += p.vx * p.sp * dt; p.y += p.vy * p.sp * dt;
    const ex = p.x - e.x, ey = p.y - e.y, d = Math.hypot(ex, ey);
    if (d < r0 * 1.15) {
      p.vx = lerp(p.vx, ex / d, 0.12); p.vy = lerp(p.vy, ey / d, 0.12);
      const nrm = Math.hypot(p.vx, p.vy); p.vx /= nrm; p.vy /= nrm;
      p.life -= dt * 1.2;
    }
    if (p.x < -50 || p.x > W + 50 || p.y < -50 || p.y > H + 50) p.life = 0;
  }
  particles = particles.filter((p) => p.life > 0);
  if (particles.length > 2500) particles.splice(0, particles.length - 2500);
}

// 30 klatek wystarcza do tych animacji, a zużywa o połowę mniej procesora. Bez grania 15: obraz tylko miga z pulsarem.
const frameMs = () => 1000 / (playing ? 30 : 15);
let lastT = performance.now();
// Kropka w pasku miga jak pulsar na mapie: wolny błyska i gaśnie w swoim okresie, szybki drga.
// Błysk liczony od ostatniego impulsu, więc przy grze zgadza się z dźwiękiem.
const dotEl = document.getElementById("psrDot"), coverDot = document.getElementById("coverDot");
function dotGlow(now) {
  const glow = psr.P < 0.2 ? 0.55 + 0.25 * Math.sin(now * 40) : Math.exp(-Math.max(0, now - (vis.pulseAt || 0)) / psr.P * 9);
  dotEl.style.opacity = (0.45 + 0.55 * glow).toFixed(2);
  dotEl.style.boxShadow = `0 0 ${(4 + glow * 10).toFixed(1)}px rgba(255,214,140,${(0.25 + glow * 0.6).toFixed(2)})`;
  if (coverDot && coverDot.offsetWidth) coverDot.style.opacity = (0.6 + 0.4 * glow).toFixed(2);
}
// Słupki w odtwarzaczu (komputer), jak analizator widma w radiu (autor, 19.11.2026): każdy słupek stoi w miejscu i ma swoje pasmo,
// basy z lewej, góra z prawej (pasma rozłożone jak słuch, logarytmicznie). Szybko rosną, wolno opadają. Bez grania płaska, szara linia.
const PW = { bars: new Float32Array(0), at: 0, el: null };
function drawPlayerWave(t) {
  const c = PW.el || (PW.el = $("pWave"));
  if (!c || !c.offsetWidth) return;
  const dt = Math.min(0.1, (t - PW.at) / 1000); PW.at = t;
  const W = c.offsetWidth, H = c.offsetHeight, want = Math.max(12, Math.floor(W / 4));
  if (PW.bars.length !== want) PW.bars = new Float32Array(want);
  const n = PW.bars.length, fft = A && playing ? A.fft.getValue() : null;
  for (let i = 0; i < n; i++) {
    const u = 0.1 + 0.76 * (i / (n - 1)); // od ok. 90 Hz do ok. 11 kHz; wyżej prawie nic nie gra
    // Wyższe pasma mają naturalnie mniej energii: podbicie rośnie ku górze (jak w analizatorach), żeby prawa strona też żyła.
    const v = fft ? Math.pow(map(fft[Math.min(fft.length - 1, Math.round(Math.pow(fft.length, u)) - 1)] + 26 * u, -80, -20, 0, 1), 1.3) : 0;
    PW.bars[i] = v > PW.bars[i] ? lerp(PW.bars[i], v, 1 - Math.exp(-dt * 30)) : PW.bars[i] * Math.exp(-dt * 5);
  }
  const dpr = devicePixelRatio || 1;
  if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  const step = W / n;
  ctx.fillStyle = playing ? "rgba(255,79,122,0.8)" : "rgba(255,255,255,0.18)";
  for (let i = 0; i < n; i++) {
    const h = Math.max(2, PW.bars[i] * (H - 2));
    ctx.fillRect(i * step + (step - 2) / 2, (H - h) / 2, 2, h);
  }
}
function frame(t) {
  if (t - lastT < frameMs() - 2) { nextFrame(t); return; }
  const dt = Math.min(0.05, (t - lastT) / 1000);
  lastT = t;
  stepData();
  vis.hue = lerp(vis.hue, vis.hueTarget, 1 - Math.exp(-dt * 0.6));
  vis.beatT *= Math.exp(-dt * 7);
  vis.pulseT *= Math.exp(-dt * 6);
  vis.flareT *= Math.exp(-dt * (vis.flareLevel >= 4 ? 0.7 : 1.4));
  // Bez dźwięku pulsar i tak miga w swoim rytmie.
  if (!playing && !vis.fast) {
    const ph = (t / 1000) % psr.P;
    if (ph < vis._lastPh) vis.pulse();
    vis._lastPh = ph;
  }
  dotGlow(t / 1000);
  drawPlayerWave(t);
  drawCover(dt);
  // Mapa zakrywa scenę, więc nie ma po co jej rysować.
  if (sheetOpen) syncSkyMarks();
  else {
    const L = layout();
    if (vis.style === "bauhaus") stepParticles(L, dt);
    STYLES[vis.style](L, dt, t / 1000);
  }
  nextFrame(t);
}
// Czekamy do następnej klatki zwykłym zegarem, zamiast budzić przeglądarkę 60 razy na sekundę.
function nextFrame(t) {
  const wait = lastT + frameMs() - t - 8;
  if (wait > 0) setTimeout(() => requestAnimationFrame(frame), wait);
  else requestAnimationFrame(frame);
}
