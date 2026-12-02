// ---------- Obraz: płótno i pętla klatek ----------
const canvas = $("c");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, DPR = 1;
const stars = [];

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  stars.length = 0;
  for (let i = 0; i < Math.round((W * H) / 3500); i++)
    stars.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.2 + 0.2, a: Math.random() * 0.6 + 0.2, f: 0, ph: Math.random() * 6.28 });
  vis.clear = true;
  UI.resize();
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
  cut() { STR.due = true; }, // uderzenie: nowy kadr w Strunach
  mel() { STR.note = true; }, // zabrzmiała nuta melodii z wiatru
  pulse() { this.pulses++; this.pulseT = 1; this.pulseAt = performance.now() / 1000; UI.beat(); },
  note(n) {
    const s = stars[Math.floor(Math.random() * stars.length)]; if (s) s.f = 1;
  },
  chord(m, chord) { this.chordPc = ((Tone.Frequency(chord[0]).toMidi() % 12) + 12) % 12; this.hueTarget = m === "dark" ? 300 : 220; },
  flare(level) { this.flareT = 1; this.flareLevel = level; RIDGE.flare = Math.max(RIDGE.flare, level); WAVES.flare = Math.max(WAVES.flare, level); CY.kick = 0.03; STR.kick = Math.min(1, level / 4); STR.inv = level >= 3 ? 1 : 0; STR.hit = 1; },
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

// 30 klatek wystarcza do tych animacji, a zużywa o połowę mniej procesora. Bez grania 15: obraz tylko miga z pulsarem.
const frameMs = () => 1000 / (playing ? 30 : 15);
let lastT = performance.now();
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
  // Interfejs (odtwarzacz, mapa) dostaje klatkę; gdy mapa zakrywa scenę, nie ma po co jej rysować.
  if (!UI.frame(t, dt)) {
    const L = layout();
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
