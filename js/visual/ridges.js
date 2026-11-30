// ---------- Kierunek 1: Grzbiety impulsów ----------
// Jedna linia na obrót: kształt dźwięku w tej chwili. Stos przesuwa się w górę, przednia linia zasłania tylne.
const RIDGE_POINTS = 96;
const RIDGE = { lines: [], live: new Float32Array(RIDGE_POINTS), last: -9, pulses: 0, flare: 0, c: null, key: "", dirty: true };
function ridgeProfile(time, seed) {
  const out = new Float32Array(RIDGE_POINTS), fft = A && playing ? A.fft.getValue() : null;
  const shake = 0.012 + E.bright() * 0.09;
  for (let i = 0; i < RIDGE_POINTS; i++) {
    const x = (i + 0.5) / RIDGE_POINTS * 2 - 1, u = Math.abs(x);
    // Niskie tony w środku, wysokie na brzegach; idealną symetrię łamie wolna fala.
    const v = fft ? Math.pow(map(fft[Math.min(fft.length - 1, Math.round(Math.pow(fft.length, u)) - 1)], -96, -22, 0, 1), 1.7)
      : 0.16 + 0.1 * Math.sin(x * 11 + seed) + 0.06 * Math.sin(x * 23 + seed * 1.7);
    const envelope = Math.exp(-Math.pow(x / 0.56, 4));
    out[i] = Math.max(0, v * (1 + 0.28 * Math.sin(x * 8 + seed)) + (Math.random() - 0.5) * shake) * envelope;
  }
  // Wygładzenie: sąsiednie punkty często czytają ten sam przedział widma.
  for (let pass = 0; pass < 2; pass++) {
    let prev = out[0];
    for (let i = 1; i < RIDGE_POINTS - 1; i++) { const here = out[i]; out[i] = prev * 0.25 + here * 0.5 + out[i + 1] * 0.25; prev = here; }
  }
  return out;
}
function ridgeLine(time, seed) {
  const v = ridgeProfile(time, seed), so = southward();
  if (RIDGE.flare) {
    // Rozbłysk: jedna linia dostaje górę wyższą niż reszta stosu.
    const x0 = (Math.random() - 0.5) * 0.5, top = 0.5 + RIDGE.flare * 0.3;
    for (let i = 0; i < RIDGE_POINTS; i++) v[i] += top * Math.exp(-Math.pow(((i + 0.5) / RIDGE_POINTS * 2 - 1 - x0) / 0.07, 2));
    RIDGE.flare = 0;
  }
  return { v, color: so, blur: E.bright() };
}
function ridgePath(c, v, x0, w, y, amp) {
  c.beginPath(); c.moveTo(x0, y);
  for (let i = 0; i < RIDGE_POINTS; i++) c.lineTo(x0 + (i + 0.5) / RIDGE_POINTS * w, y - v[i] * amp);
  c.lineTo(x0 + w, y);
}
function strokeRidge(c, line, x0, w, y, amp, alpha) {
  ridgePath(c, line.v, x0, w, y, amp);
  c.fillStyle = INK; c.fill();
  if (line.blur > 0.2) { c.strokeStyle = mix(BONE, ROSE, line.color, alpha * 0.16 * line.blur); c.lineWidth = 4; c.stroke(); }
  c.strokeStyle = mix(BONE, ROSE, line.color, alpha); c.lineWidth = 1.3; c.stroke();
}
function drawRidges(L, dt, time) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  const S = stage(), N = clamp(Math.round(S.h / 10), 22, 54), w = Math.min(S.w * 0.86, Math.max(S.h * 1.25, 320));
  const amp = Math.min(S.h * 0.17, 90), gap = (S.h - amp - 4) / N, x0 = S.cx - w / 2, front = S.y + S.h - 4;
  while (RIDGE.lines.length < N) { RIDGE.lines.unshift({ v: ridgeProfile(time, RIDGE.lines.length * 2.3), color: southward(), blur: 0 }); RIDGE.dirty = true; }
  if (RIDGE.flare || rotationDue(RIDGE, time)) {
    RIDGE.lines.push(ridgeLine(time, time));
    RIDGE.dirty = true;
  }
  while (RIDGE.lines.length > N) RIDGE.lines.shift();
  const key = `${W}x${H}:${S.y}:${S.h}`;
  if (RIDGE.dirty || key !== RIDGE.key) {
    const { c, g } = offscreen(RIDGE.c, W, H);
    RIDGE.c = c; RIDGE.key = key; RIDGE.dirty = false;
    g.lineJoin = "round";
    g.save(); g.beginPath(); g.rect(0, S.y, W, H - S.y); g.clip();
    RIDGE.lines.forEach((line, i) => strokeRidge(g, line, x0, w, front - (N - i) * gap, amp, 0.16 + 0.84 * Math.pow((i + 1) / N, 1.4)));
    g.restore();
  }
  ctx.drawImage(RIDGE.c, 0, 0, W, H);
  // Linia na żywo, jeszcze niezapisana.
  const next = ridgeProfile(time, time * 0.3);
  for (let i = 0; i < RIDGE_POINTS; i++) RIDGE.live[i] = lerp(RIDGE.live[i], next[i], 0.45);
  ctx.lineJoin = "round";
  strokeRidge(ctx, { v: RIDGE.live, color: southward(), blur: E.bright() }, x0, w, front, amp, 0.75 + vis.pulseT * 0.25);
}
