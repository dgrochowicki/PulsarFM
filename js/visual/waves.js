// ---------- Kierunek 2: Fale ----------
// Słońce w środku, fale rozchodzą się we wszystkie strony. Każdy takt rodzi jedną i dostaje dane z tej chwili;
// prędkość fali to prędkość wiatru, więc szybki strumień dogania wolniejszy. Rozbłysk biegnie szybciej od reszty.
const WAVE_CROSSING = 75; // sekundy na dojście do brzegu przy 450 km/s
const WAVES = { list: [], seeded: false, flare: 0, nextAt: 0, seq: 0 };
const waveSpeed = (wind) => wind / 450 / WAVE_CROSSING; // części drogi do brzegu na sekundę
function seedWaves(history) {
  if (WAVES.seeded) return;
  WAVES.seeded = true;
  // Na start ostatnie godziny pomiarów już w drodze: najstarsze przy brzegu, najnowsze przy Słońcu.
  const now = performance.now() / 1000;
  WAVES.list.unshift(...history.map((h, i) => {
    const speed = waveSpeed(h.wind);
    return { ...h, speed, id: WAVES.seq++, born: now - (1 - i / history.length) / speed };
  }));
}
function snapHistory() {
  const out = [];
  for (let i = 0; i < SNAP.wind.length; i += 3) out.push({ wind: SNAP.wind[i], dens: SNAP.dens[i], bz: SNAP.bz[Math.round(i / SNAP.wind.length * (SNAP.bz.length - 1))], kp: SNAP.kp, flare: 0 });
  return out;
}
// Poza klatkami animacji, żeby fale szły też w ukrytej karcie.
function emitWave() {
  const now = performance.now() / 1000;
  if (now < WAVES.nextAt) return;
  const def = GENRES[psr.genre];
  WAVES.nextAt = now + (def.barSteps || 16) / 4 * 60 / bpmFor(psr);
  const flare = WAVES.flare;
  WAVES.list.push({ wind: cur.wind, dens: cur.dens, bz: cur.bz, kp: cur.kp, flare, speed: waveSpeed(cur.wind) * (flare ? 3 : 1), id: WAVES.seq++, born: now });
  WAVES.flare = 0;
}
function waveColor(w, alpha) {
  const so = clamp(-w.bz / 15, 0, 1), glow = map(w.kp, 3, 8, 0, 1), light = map(w.wind, 300, 800, 0.55, 1);
  return mix(BONE.map((v, i) => lerp(v, [95, 211, 141][i], glow * 0.7) * light), ROSE, so, alpha);
}
// Wspólny, wolno zmieniający się kształt: sąsiednie fale są podobne, jak fronty jednego strumienia.
const waveShape = (a, born) => 0.5 * Math.sin(3 * a + 1.1 + born * 0.03) + 0.3 * Math.sin(5 * a + 2.7 - born * 0.05) + 0.2 * Math.sin(9 * a + 0.4 + born * 0.08);

// ---------- Fale (dawniej Pierścienie/Rings; zastąpiły stare Fale, autor 8.11.2026) ----------
// Fale ze Słońca (jedna na takt, z pomiarem z chwili wyjścia), grube, a grubość wzdłuż linii to kształt dźwięku, jak linia w „Grzbietach”,
// tylko owinięty dookoła: basy na dole, wysokie tony u góry, lewa i prawa strona lustrzane.
// Fala przy Słońcu żyje z tym, co gra teraz; odpływając zastyga, więc dalej od środka widać zapis ostatnich taktów.
// Uderzenie lekko pogrubia wszystkie linie naraz.
const RING_PTS = 120, RING_LIVE_T = 0.1; // część drogi do brzegu, na której fala jeszcze żyje
const RINGS = { live: new Float32Array(RING_PTS), mean: new Float32Array(RING_PTS) };
function ringSound(dt) {
  const fft = A && playing ? A.fft.getValue() : null, live = RINGS.live, mean = RINGS.mean, hold = Math.exp(-dt * 2.5), slow = 1 - Math.exp(-dt * 0.4);
  for (let k = 0; k < RING_PTS; k++) {
    const a = k / RING_PTS * 6.2832, u = (1 - Math.sin(a)) / 2; // 0 na dole (basy), 1 u góry
    const v = fft ? Math.pow(map(fft[Math.min(fft.length - 1, Math.round(Math.pow(fft.length * 0.8, u)) - 1)], -96, -22, 0, 1), 1.7) : 0;
    // Stałe tło (np. ciągły bas) odejmujemy, żeby wypustki robiło to, co się zmienia: nuty i uderzenia.
    mean[k] += (v - mean[k]) * (RINGS.warm ? slow : 1); // pierwszy odczyt ustawia tło od razu, bez wielkiej wypustki na start
    const peak = Math.max(0, v - mean[k] * 0.85) * 2.2;
    live[k] = Math.max(peak, live[k] * hold); // szczyty trzymają się chwilę, jak echo
  }
  if (fft) RINGS.warm = true;
  for (let pass = 0; pass < 2; pass++) {
    const c = live.slice();
    for (let k = 0; k < RING_PTS; k++) live[k] = c[(k + RING_PTS - 1) % RING_PTS] * 0.25 + c[k] * 0.5 + c[(k + 1) % RING_PTS] * 0.25;
  }
}
function drawRings(L, dt, time) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  const S = stage(), now = performance.now() / 1000, sunR = Math.min(S.w, S.h) * 0.03; // małe Słońce (autor)
  const reach = Math.hypot(Math.max(S.cx, W - S.cx), Math.max(S.cy, H - S.cy));
  WAVES.list = WAVES.list.filter((w) => (now - w.born) * w.speed < 1);
  ringSound(dt);
  const beat = 1 + (vis.beatT * 0.3 + vis.pulseT * 0.15);
  const ox = new Float32Array(RING_PTS + 1), oy = new Float32Array(RING_PTS + 1), ix = new Float32Array(RING_PTS + 1), iy = new Float32Array(RING_PTS + 1);
  for (const w of WAVES.list) {
    const t = (now - w.born) * w.speed, r = sunR + t * (reach - sunR), wobble = 0.012 + 0.075 * map(w.wind, 300, 800, 0, 1);
    // Fala za strefą życia zastyga z kształtem z chwili wyjścia (fale z historii na starcie są gładkie).
    if (t >= RING_LIVE_T && !w.ring && t < RING_LIVE_T + 0.05) w.ring = RINGS.live.slice();
    const prof = t < RING_LIVE_T ? RINGS.live : w.ring;
    const base = map(w.dens, 1, 15, 2.4, 9), bump = 10 + 50 * t;
    for (let k = 0; k <= RING_PTS; k++) {
      const kk = k % RING_PTS, a = kk / RING_PTS * 6.2832, rr = r * (1 + wobble * t * waveShape(a, w.born));
      const half = (base + (prof ? prof[kk] * bump : 0)) * beat / 2, c = Math.cos(a), sn = Math.sin(a);
      ox[k] = S.cx + c * (rr + half); oy[k] = S.cy + sn * (rr + half);
      ix[k] = S.cx + c * Math.max(0, rr - half); iy[k] = S.cy + sn * Math.max(0, rr - half);
    }
    ctx.beginPath();
    ctx.moveTo(ox[0], oy[0]); for (let k = 1; k <= RING_PTS; k++) ctx.lineTo(ox[k], oy[k]);
    ctx.lineTo(ix[RING_PTS], iy[RING_PTS]); for (let k = RING_PTS - 1; k >= 0; k--) ctx.lineTo(ix[k], iy[k]);
    ctx.closePath();
    const fade = Math.pow(1 - t, 0.7) * Math.min(1, t * 25);
    ctx.fillStyle = w.flare ? `rgba(255,242,196,${fade})` : waveColor(w, 0.92 * fade);
    ctx.fill();
  }
  // Słońce: brzeg drga falą dźwięku, błyska z pulsarem i przy rozbłysku.
  const sound = A && playing ? A.wave.getValue() : null;
  ctx.beginPath();
  for (let k = 0; k <= 96; k++) {
    const a = k / 96 * 6.2832, v = sound ? sound[Math.floor(k / 96 * (sound.length - 1))] : 0;
    const rr = sunR * (1 + vis.pulseT * 0.06 + vis.flareT * 0.5) + v * sunR * 0.9;
    k ? ctx.lineTo(S.cx + Math.cos(a) * rr, S.cy + Math.sin(a) * rr) : ctx.moveTo(S.cx + Math.cos(a) * rr, S.cy + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = waveColor({ bz: cur.bz, kp: 0, wind: 800 }, 1); ctx.fill();
}
