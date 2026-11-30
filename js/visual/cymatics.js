// ---------- Kierunek 3: Cymatyka ----------
// Piasek na drgającej płytce zsuwa się do linii węzłowych figury Chladniego. Figurę wyznacza akord.
const CY_MAX = 5200;
const CY = { x: new Float32Array(CY_MAX), y: new Float32Array(CY_MAX), n: 0, m: 0, kick: 0, ready: false };
const CY_MODES = [[2, 5], [3, 7], [2, 7], [3, 8], [4, 7], [1, 6], [3, 5], [5, 8], [2, 9], [4, 9], [5, 7], [1, 8]];
function drawCymatics(L, dt, time) {
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  if (!CY.ready) { for (let i = 0; i < CY_MAX; i++) { CY.x[i] = Math.random(); CY.y[i] = Math.random(); } CY.ready = true; }
  const S = stage(), side = Math.min(S.w * 0.94, S.h), x0 = S.cx - side / 2, y0 = S.cy - side / 2;
  const [n, m] = CY_MODES[((vis.chordPc ?? 0) + PULSARS.indexOf(psr) * 5) % 12];
  if (n !== CY.n || m !== CY.m) { CY.n = n; CY.m = m; CY.kick = Math.max(CY.kick, 0.012); }
  CY.kick *= Math.exp(-dt * 2.2);
  const count = Math.round(map(cur.dens, 1, 15, 2400, CY_MAX));
  const jitter = 0.0016 + E.bright() * 0.0036 + CY.kick + vis.pulseT * 0.0012, pull = 0.014 / (Math.PI * (n + m)), PI = Math.PI;
  ctx.fillStyle = mix(BONE, ROSE, southward(), 0.86);
  for (let i = 0; i < count; i++) {
    let x = CY.x[i], y = CY.y[i];
    const cnx = Math.cos(n * PI * x), cmx = Math.cos(m * PI * x), cny = Math.cos(n * PI * y), cmy = Math.cos(m * PI * y);
    const f = cnx * cmy - cmx * cny;
    const fx = PI * (-n * Math.sin(n * PI * x) * cmy + m * Math.sin(m * PI * x) * cny);
    const fy = PI * (-m * cnx * Math.sin(m * PI * y) + n * cmx * Math.sin(n * PI * y));
    x += -f * fx * pull + (Math.random() - 0.5) * jitter;
    y += -f * fy * pull + (Math.random() - 0.5) * jitter;
    if (x < 0 || x > 1) x = Math.random();
    if (y < 0 || y > 1) y = Math.random();
    CY.x[i] = x; CY.y[i] = y;
    ctx.fillRect(x0 + x * side, y0 + y * side, 1.5, 1.5);
  }
}
