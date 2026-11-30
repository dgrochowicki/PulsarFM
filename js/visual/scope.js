// ---------- Styl: Oscyloskop ----------
// Jedna świecąca linia na czarnym ekranie, z poświatą luminoforu. Słońce drga w kształcie prawdziwej fali dźwięku.
function drawScope(L, dt, time) {
  if (vis.clear) { ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H); vis.clear = false; }
  ctx.fillStyle = "rgba(0,5,3,0.24)";
  ctx.fillRect(0, 0, W, H);
  const so = southward();
  const col = `rgb(${Math.round(lerp(124, 255, so))},${Math.round(lerp(255, 176, so))},${Math.round(lerp(178, 90, so))})`;
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.shadowColor = col; ctx.shadowBlur = 8;
  ctx.lineWidth = 1.4;

  // Siatka ekranu.
  ctx.save(); ctx.shadowBlur = 0; ctx.globalAlpha = 0.07; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.restore();

  const { x: sx, y: sy } = L.sun, R = L.sunR;
  const wave = A && playing ? A.wave.getValue() : null;
  ctx.beginPath();
  for (let i = 0; i <= 128; i++) {
    const a = (i / 128) * 6.283;
    const w = wave ? wave[Math.floor((i / 128) * (wave.length - 1))] : Math.sin(a * 6 + time * 2) * 0.03;
    const rr = R * (1 + w * 0.9 + vis.flareT * 0.5 * Math.sin(a * 13 + time * 20));
    i === 0 ? ctx.moveTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr) : ctx.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
  }
  ctx.stroke();

  // Wiatr: sinusoidy płynące od Słońca, opływające magnetosferę.
  const { x: ex, y: ey } = L.earth, r = L.earthR, r0 = r0px(L);
  const D = Math.hypot(sx - ex, sy - ey);
  ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.atan2(sy - ey, sx - ex));
  const lines = Math.round(map(cur.dens, 1, 20, 4, 13));
  const spread = Math.max(r0 * 1.8, R * 1.6);
  const k = 0.045, w = (cur.wind / 400) * 4, amp = map(cur.dens, 1, 20, 2, 7);
  ctx.globalAlpha = 0.75;
  for (let l = 0; l < lines; l++) {
    const y0 = lines === 1 ? 0 : -spread + (2 * spread * l) / (lines - 1);
    ctx.beginPath();
    let first = true;
    for (let x = D - R * 1.3; x > -D * 0.9; x -= 5) {
      let y = y0 + amp * Math.sin(k * x + time * w + l);
      let px = x, py = y;
      const th = Math.atan2(py, px), d = Math.hypot(px, py), lim = shueR(r0, th) * 1.06;
      if (d < lim && Math.cos(th) > -0.95) { px = Math.cos(th) * lim; py = Math.sin(th) * lim; }
      if (Math.abs(py) > H) continue;
      first ? ctx.moveTo(px, py) : ctx.lineTo(px, py); first = false;
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.setLineDash([4, 5]); shuePath(r0, 2.2); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, 6.283); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, 6.283); ctx.fill();
  const al = auroraLevel();
  for (let i = 0; i < Math.round(al * 4); i++)
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.ellipse(-r * 0.1, side * r * 0.95, r * (0.45 + i * 0.2), r * (0.15 + i * 0.07), 0, 0, 6.283); ctx.stroke(); }
  ctx.restore();

  // Pulsar: przebieg impulsów przewijany po ekranie, jak w radioteleskopie.
  const { x: px, y: py } = L.pulsar, pw = Math.min(160, W * 0.32);
  ctx.save(); ctx.translate(px - pw, py);
  ctx.beginPath();
  for (let i = 0; i <= pw; i += 1) {
    const tt = time - ((pw - i) / pw) * 4; // 4 s historii
    let v;
    if (!vis.fast) { const ph = ((tt % psr.P) + psr.P) % psr.P / psr.P; v = Math.exp(-Math.pow((ph - 0.02) / 0.012, 2)) + 0.5 * Math.exp(-Math.pow((ph - 0.035) / 0.01, 2)); }
    else v = 0.5 + 0.5 * Math.sin(i * 0.9 + time * 30);
    v += (Math.random() - 0.5) * 0.06;
    i === 0 ? ctx.moveTo(i, -v * 18) : ctx.lineTo(i, -v * 18);
  }
  ctx.stroke();
  ctx.shadowBlur = 0; ctx.globalAlpha = 0.6; ctx.font = "10.5px 'JetBrains Mono', ui-monospace, Menlo, monospace"; ctx.textAlign = "right";
  ctx.fillText(psr.short, pw, 16);
  ctx.restore();
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}
