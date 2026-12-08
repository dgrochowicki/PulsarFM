// ---------- Lot („Flight”, autor 8.12.2026; dla wszystkich od tego samego dnia) ----------
// Powolny, ambientowy dryf przez gwiazdy (wzór: nagranie autora z YouTube, 8.12.2026; autor: „bardziej naturalne,
// powolne”, nie skok w nadprzestrzeń, bez pulsara na środku i bez mgławicy). Wszystko porusza się razem, jak z jednej
// kamery: lecimy wolno do przodu, a kamera przy tym powoli skręca i się obraca, więc gwiazdy płyną w jedną stronę,
// bliższe szybciej, dalsze wolniej (autor: stojące gwiazdy obok lecących wyglądały nienaturalnie).
// Każda gwiazda to malutka kreska (kierunek i długość z jej ruchu na ekranie, najwyżej kilka pikseli);
// część dalekich jest większa, niebieska albo ciepła, z własną poświatą.
// Prędkość wiatru = prędkość lotu (w wąskim zakresie), gęstość = ile pyłu tuż przy nas, błysk pulsara = kilka gwiazd
// na chwilę rozbłyska, nuta melodii rozpala gwiazdę w kolorze pulsara, Bz na południe = róż, rozbłysk = rozjaśnienie.
const FLT = { on: true, /* dla wszystkich od 8.12.2026 (autor: „dodajemy na proda”) */ lit: 0, speed: 0.05, t: 0, pulse: 0, spr: new Map() };
// Warstwy: [od, ile, głębokość min, max]; gwiazdy, pył przy nas, dalekie (z nich część świeci).
const FLT_L = { star: [0, 1700, 0.06, 1], dust: [1700, 1400, 0.03, 0.3], far: [3100, 250, 1, 3] }; // dalekich mniej i bliżej (autor: za dużo świecących i stojących w tle)
const FLT_N = 3350;

// Nuta melodii zapala gwiazdę (obok tego, co robi ze starym tłem).
{
  const note = vis.note;
  vis.note = function (n) { note.call(this, n); FLT.lit++; };
}

// Poświata gwiazdy jako gotowy obrazek w danym kolorze (gradient liczony raz, potem tylko drawImage).
function fltSprite(c) {
  const key = c.join(",");
  let im = FLT.spr.get(key);
  if (im) return im;
  if (FLT.spr.size > 40) FLT.spr.clear();
  im = document.createElement("canvas"); im.width = im.height = 64;
  const g = im.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},1)`); gr.addColorStop(0.12, `rgba(${c[0]},${c[1]},${c[2]},0.45)`);
  gr.addColorStop(0.4, `rgba(${c[0]},${c[1]},${c[2]},0.08)`); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  FLT.spr.set(key, im);
  return im;
}

function fltLayer(i) { return i >= FLT_L.far[0] ? FLT_L.far : i >= FLT_L.dust[0] ? FLT_L.dust : FLT_L.star; }

// Nowa gwiazda w losowym miejscu kadru i na losowej głębokości swojej warstwy; pojawia się łagodnie (wiek od zera).
function fltPut(i, cx, cy, f, z) {
  const L = fltLayer(i), M = 60;
  z = z || L[2] + Math.random() * (L[3] - L[2]);
  FLT.x[i] = ((-M + Math.random() * (W + 2 * M)) - cx) * z / f;
  FLT.y[i] = ((-M + Math.random() * (H + 2 * M)) - cy) * z / f;
  FLT.z[i] = z; FLT.age[i] = 0; FLT.glow[i] = 0; FLT.k[i] = 0;
}

function fltInit(cx, cy, f) {
  const A = () => new Float32Array(FLT_N);
  Object.assign(FLT, { x: A(), y: A(), z: A(), age: A(), glow: A(), k: A(), m: A(), psx: A(), psy: A(), c: new Array(FLT_N) });
  const warm = [[255, 214, 170], [255, 236, 210]], cold = [[150, 200, 255], [190, 225, 255]], white = [[245, 245, 255]];
  for (let i = 0; i < FLT_N; i++) {
    fltPut(i, cx, cy, f); FLT.age[i] = 9;
    FLT.m[i] = Math.pow(Math.random(), 2.2);
    const r = Math.random(), c = r < 0.3 ? cold : r < 0.55 ? warm : white;
    FLT.c[i] = c[Math.floor(Math.random() * c.length)];
    FLT.psx[i] = NaN;
  }
}

function drawFlight(dt, time) {
  const S = stage(), cx = S.cx, cy = S.cy, f = Math.min(S.w, S.h) * 0.6;
  if (!FLT.x) fltInit(cx, cy, f);
  FLT.t += dt;
  const T = FLT.t;
  const pal = (MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient).map(hexRGB).map((c) => c.map((v) => Math.round(v * 255)));
  const south = southward();
  // Prędkość lotu: wiatr 300 → bardzo wolno, 800 → trochę szybciej (nadal dryf); rozbłysk lekko popycha.
  const want = map(cur.wind, 300, 800, 0.07, 0.14) + vis.flareT * Math.min(1, vis.flareLevel / 3) * 0.06;
  FLT.speed = lerp(FLT.speed, want, 1 - Math.exp(-dt * 0.8));
  const v = FLT.speed;
  // Kamera powoli skręca (w bok, trochę w pionie) i obraca się; prędkości w radianach na sekundę, wolno się zmieniają.
  // Autor: obrót wolniej, a lot w naszą stronę szybciej.
  const wy = 0.006 * Math.sin(T * 0.031) + 0.003, wx = 0.003 * Math.sin(T * 0.023 + 1), wz = 0.004 * Math.sin(T * 0.017 + 2) + 0.0015;
  const ay = wy * dt, ax = wx * dt, az = wz * dt;
  const cyw = Math.cos(ay), syw = Math.sin(ay), cxp = Math.cos(ax), sxp = Math.sin(ax), czr = Math.cos(az), szr = Math.sin(az);

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  const sky = 1 + vis.pulseT * 0.1 + vis.flareT * Math.min(1, vis.flareLevel / 4) * 0.6;
  const tint = mix([235, 238, 255], ROSE, south * 0.7).match(/\d+/g).slice(0, 3).map(Number).map((x) => x & ~7);
  const dustCol = mix(tint, pal[2], 0.3).match(/\d+/g).slice(0, 3).map(Number).map((x) => x & ~7);

  // Błysk pulsara (u szybkich: uderzenie): w głębi pojawia się jedna nowa gwiazda, rozbłyska i zostaje zwykłą gwiazdą
  // (autor: „1 gwiazda na bit, jakby się pojawiała”); rozbłysk gaśnie w ok. 1 s.
  const kick = vis.fast ? vis.beatT : vis.pulseT;
  if (kick > FLT.pulse + 0.3) {
    const i = FLT_L.far[0] + Math.floor(Math.random() * FLT_L.far[1]);
    fltPut(i, cx, cy, f, 1.2 + Math.random() * 0.8); FLT.psx[i] = NaN;
    FLT.age[i] = 1.1; FLT.k[i] = 1; FLT.m[i] = 0.3 + Math.random() * 0.35; // potem zwykła, bez poświaty (autor: przy gęstym bicie za dużo świecących)
  }
  FLT.pulse = kick;
  // Nuty: każda zapala jedną gwiazdę średnio daleko (widać, jak płynie i gaśnie).
  while (FLT.lit > 0) {
    FLT.lit--;
    for (let k = 0; k < 20; k++) { const i = Math.floor(Math.random() * FLT_L.star[1]); if (FLT.z[i] > 0.3 && FLT.z[i] < 0.8) { FLT.glow[i] = 1; break; } }
  }

  const dustN = Math.round(map(cur.dens, 0.5, 15, 400, FLT_L.dust[1]));
  for (let i = 0; i < FLT_N; i++) {
    const L = fltLayer(i);
    if (L === FLT_L.dust && i - L[0] >= dustN) { FLT.psx[i] = NaN; continue; }
    // Ruch kamery: obrót (skręt w bok, w pionie, obrót wokół osi) i lot do przodu.
    let x = FLT.x[i], y = FLT.y[i], z = FLT.z[i];
    const x1 = x * cyw - z * syw;
    let z1 = x * syw + z * cyw;
    const y1 = y * cxp - z1 * sxp; z1 = y * sxp + z1 * cxp;
    x = x1 * czr - y1 * szr; y = x1 * szr + y1 * czr; z = z1 - v * dt;
    const sx = cx + (x / z) * f, sy = cy + (y / z) * f;
    if (z < L[2] * 0.5 || z > L[3] * 1.3 || sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) {
      // Wyleciała z kadru: nowa w losowym miejscu (pojawi się łagodnie); gwiazdy i dalekie raczej z głębi.
      fltPut(i, cx, cy, f, L === FLT_L.dust ? 0 : L[3] * (0.6 + Math.random() * 0.4)); FLT.psx[i] = NaN; continue;
    }
    FLT.x[i] = x; FLT.y[i] = y; FLT.z[i] = z;
    const px0 = FLT.psx[i], py0 = FLT.psy[i];
    FLT.psx[i] = sx; FLT.psy[i] = sy;
    FLT.age[i] += dt;
    const age = FLT.age[i], m = FLT.m[i];
    const near = clamp(1 - (z - L[2]) / (L[3] - L[2]), 0, 1);
    // Łagodnie się pojawia (wiek) i gaśnie tuż przy nas (żadnych wielkich plam przed kamerą).
    const fade = Math.min(1, age / 1.5) * clamp((z / L[2] - 0.5) * 2, 0, 1);
    const g = FLT.glow[i]; if (g > 0.01) FLT.glow[i] = g * Math.exp(-dt * 1.1); // nuta gaśnie w ok. 2–3 s
    const kk = FLT.k[i]; if (kk > 0.01) FLT.k[i] = kk * Math.exp(-dt * 2.2);
    let col = tint, a, w;
    if (L === FLT_L.dust) { col = dustCol; a = 0.1 + near * 0.35; w = 0.6 + near * 0.5; }
    else if (L === FLT_L.far) { col = m > 0.2 ? FLT.c[i] : tint; a = 0.25 + m * 0.7 + kk * 0.5; w = 0.6 + m * 1.4 + kk * 0.8; }
    else { a = 0.15 + near * near * 0.7; w = 0.6 + near * 0.6; }
    if (g > 0.02) { col = pal[3]; a += g * 0.8; w += g; }
    a = clamp(a * fade * sky, 0, 1);
    if (a < 0.02) continue;
    // Malutka kreska: kierunek i długość z ruchu na ekranie (ok. 0,4 s ruchu), najwyżej kilka pikseli.
    let ex = sx, ey = sy;
    if (px0 === px0) {
      const dx = (sx - px0) / Math.max(dt, 1e-3) * 0.4, dy = (sy - py0) / Math.max(dt, 1e-3) * 0.4, len = Math.hypot(dx, dy);
      const cap = L === FLT_L.dust ? 1 + near * 2 : 0.5 + near * 1.6;
      const s = len > cap ? cap / len : 1;
      ex = sx - dx * s; ey = sy - dy * s;
    }
    ctx.lineWidth = w;
    ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(sx + 0.01, sy); ctx.stroke();
    // Poświata: świecące dalekie (te większe), co któraś bliższa gwiazda i każda zapalona nutą.
    const glowFar = L === FLT_L.far && (m > 0.72 || kk > 0.05), glowStar = L === FLT_L.star && ((i % 71 === 0 && near > 0.4) || g > 0.05);
    if (glowFar || glowStar) {
      const q = glowFar ? w * (5 + m * 6 + kk * 6) : 4 + near * 9 + g * 14;
      ctx.globalAlpha = clamp(a * 0.7 + g * 0.4, 0, 1);
      ctx.drawImage(fltSprite(col), sx - q, sy - q, q * 2, q * 2);
      ctx.globalAlpha = 1;
    }
  }
  ctx.globalCompositeOperation = "source-over";
}
