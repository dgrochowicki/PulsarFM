// ---------- Styl: Bauhaus ----------
// Płaskie koła i łuki w kilku kolorach. Słońce, Ziemia i magnetosfera rozpoznawalne po relacjach, nie po teksturze.
const BH = { cream: "#efe6d2", red: "#e4573d", ochre: "#e9b949", blue: "#3466c9", green: "#5fd38d", magenta: "#d5487f" };
function drawBauhaus(L, dt, time) {
  const so = southward();
  ctx.fillStyle = `hsl(${lerp(230, 320, so)}, ${lerp(12, 22, so)}%, ${lerp(7, 7.5, so)}%)`;
  ctx.fillRect(0, 0, W, H);

  // Zorza: pionowe pasy u góry, wysokość z aktywności.
  const al = auroraLevel();
  if (al > 0.04) {
    const n = 22, w = W / n;
    for (let i = 0; i < n; i++) {
      const h = H * 0.16 * al * (0.55 + 0.45 * Math.sin(time * 0.6 + i * 0.7));
      ctx.fillStyle = i % 5 === 0 && cur.kp > 6 ? BH.magenta : BH.green;
      ctx.globalAlpha = 0.1 + 0.16 * al;
      ctx.fillRect(i * w + w * 0.2, 0, w * 0.6, h);
    }
    ctx.globalAlpha = 1;
  }

  // Wiatr: krótkie równoległe kreski, długość z prędkości.
  ctx.lineCap = "round";
  ctx.lineWidth = 1.6;
  const len = map(cur.wind, 300, 800, 6, 22);
  ctx.strokeStyle = so > 0.3 ? BH.magenta : BH.cream;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  for (const p of particles) { ctx.moveTo(p.x - p.vx * len, p.y - p.vy * len); ctx.lineTo(p.x, p.y); }
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Słońce: pełne koło z mniejszym, przesuniętym kołem w środku.
  const { x: sx, y: sy } = L.sun, R = L.sunR;
  if (vis.flareT > 0.02) {
    for (let i = 3; i >= 1; i--) {
      ctx.fillStyle = i % 2 ? BH.cream : BH.ochre;
      ctx.globalAlpha = vis.flareT * 0.9;
      ctx.beginPath(); ctx.arc(sx, sy, R * (1 + i * 0.45 * (1.4 - vis.flareT)), 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = BH.red;
  ctx.beginPath(); ctx.arc(sx, sy, R * (1 + vis.pulseT * 0.04), 0, 6.283); ctx.fill();
  const ia = time * 0.25;
  ctx.fillStyle = BH.ochre;
  ctx.beginPath(); ctx.arc(sx + Math.cos(ia) * R * 0.32, sy + Math.sin(ia) * R * 0.32, R * map(cur.wind, 300, 800, 0.32, 0.55), 0, 6.283); ctx.fill();

  // Ziemia i magnetosfera w układzie, w którym oś x patrzy na Słońce.
  const { x: ex, y: ey } = L.earth, r = L.earthR;
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.atan2(sy - ey, sx - ex));
  const r0 = r0px(L);
  ctx.strokeStyle = BH.ochre; ctx.lineWidth = 5 + vis.beatT * 3; ctx.lineCap = "butt";
  shuePath(r0, 1.9); ctx.stroke();
  ctx.fillStyle = BH.blue; ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.fill();
  if (al > 0.03) {
    ctx.fillStyle = BH.green;
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.arc(-r * 0.1, side * r * 1.15, r * (0.18 + 0.32 * al), 0, 6.283); ctx.fill(); }
  }
  ctx.restore();

  // Pulsar: obracający się kwadrat z dwiema wiązkami.
  drawPulsarGeo(L, time, BH.cream);
}

function drawPulsarGeo(L, time, color) {
  const { x, y } = L.pulsar;
  const a = vis.fast ? time * 40 : (time / psr.P) * 6.283 * 0.08;
  ctx.save(); ctx.translate(x, y);
  ctx.globalAlpha = 0.35 + vis.pulseT * 0.65;
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.save(); ctx.rotate(a);
  ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(34, 0); ctx.stroke();
  ctx.restore();
  ctx.globalAlpha = 1;
  ctx.fillStyle = color;
  const s = 6 + vis.pulseT * 4 + (vis.fast ? Math.sin(time * 60) * 1.5 : 0);
  ctx.save(); ctx.rotate(a * 0.5); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
  ctx.globalAlpha = 0.55; ctx.font = "600 10.5px -apple-system, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(psr.short, 0, 26);
  ctx.restore(); ctx.globalAlpha = 1;
}
