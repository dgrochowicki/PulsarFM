// ---------- Mapa pulsarów ----------
// Całe niebo jako prostokąt na cały ekran. Rektascensja rośnie w lewo, jak na mapach nieba; środek mapy to 12h.
const sky = $("sky"), sctx = sky.getContext("2d");
// Niebo rysowane raz, przy zmianie rozmiaru, wprost na płótno; pulsary to elementy nad nim (makeSkyMarks).
const skyBase = sky;
let sheetOpen = false, SW = 0, SH = 0, skyMid = 0, skyScale = 1;
const RAD = Math.PI / 180;
const DEFAULT_LOCATION = { lat: 53.4285, lon: 14.5528 };
let autoPulsar = false, autoLocation = null, autoLocationNote = "", locationRequest = 0;
function pulsarAltitude(p, location, date = new Date()) {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const days = jd - 2451545;
  const gmst = ((18.697374558 + 24.06570982441908 * days) % 24 + 24) % 24;
  const lst = (gmst + location.lon / 15 + 24) % 24;
  const hourAngle = (lst - p.ra) * 15 * RAD;
  const lat = location.lat * RAD, dec = p.dec * RAD;
  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(hourAngle);
  return Math.asin(clamp(sinAlt, -1, 1)) / RAD;
}
function highestPulsarAboveHorizon(location, date = new Date()) {
  let best = null, bestAltitude = 0;
  for (const p of PULSARS) {
    if (GENRES[p.genre].silent) continue; // Auto wybiera tylko pulsary, które grają
    const altitude = pulsarAltitude(p, location, date);
    if (altitude > bestAltitude) { best = { pulsar: p, altitude }; bestAltitude = altitude; }
  }
  return best;
}
function skyXY(raH, dec) {
  const lam = Math.atan2(Math.sin((12 - raH) * 15 * RAD), Math.cos((12 - raH) * 15 * RAD));
  return { x: SW / 2 + (lam / Math.PI) * (SW / 2), y: skyMid - dec * skyScale };
}
// Płaszczyzna Drogi Mlecznej (b = 0) we współrzędnych równikowych J2000.
const MILKY = (() => {
  const aG = 192.85948 * RAD, dG = 27.12825 * RAD, lN = 122.93192 * RAD, pts = [];
  for (let l = 0; l < 360; l += 2) {
    const dl = lN - l * RAD;
    const dec = Math.asin(Math.cos(dG) * Math.cos(dl));
    let ra = aG + Math.atan2(Math.sin(dl), -Math.sin(dG) * Math.cos(dl));
    ra = ((ra / RAD) % 360 + 360) % 360;
    pts.push({ ra: ra / 15, dec: dec / RAD, l });
  }
  return pts;
})();
const BGSTARS = Array.from({ length: 260 }, () => ({ ra: Math.random() * 24, dec: Math.asin(Math.random() * 2 - 1) / RAD, r: Math.random() * 0.9 + 0.2 }));

// Niebo z danych (data/sky.js, z d3-celestial). Domyślnie wariant A: Droga Mleczna jako płaty i gwiazdy.
// Pozostałe warianty tylko pod ?dev&niebo=b|c|d, do późniejszego łączenia.
const SKY_VARIANTS = {
  a: { mw: "fill", lines: false, color: false },
  b: { mw: "fill", lines: true, color: false },
  c: { mw: "contour", lines: false, color: false },
  d: { mw: "none", lines: true, color: true },
};
const skyVariant = (() => { const v = (new URLSearchParams(location.search).get("niebo") || "").toLowerCase(); return devMode && SKY_VARIANTS[v] ? v : "a"; })();
// Ścieżka bez skoku na krawędzi 0h: x „rozwijamy”, a całość rysujemy trzy razy z przesunięciem o szerokość.
// Pierścień, który obiega całe niebo, domykamy przez biegun poza ekranem.
function traceSky(g, pts, dx, close, pole = close) {
  let px = null, x0 = 0;
  for (let i = 0; i < pts.length; i++) {
    let { x, y } = skyXY(pts[i][0], pts[i][1]);
    if (px !== null) { while (x - px > SW / 2) x -= SW; while (px - x > SW / 2) x += SW; } else x0 = x;
    px = x;
    i ? g.lineTo(x + dx, y) : g.moveTo(x + dx, y);
  }
  if (pole && Math.abs(px - x0) > SW / 2) { const yp = skyMid - 95 * skyScale; g.lineTo(px + dx, yp); g.lineTo(x0 + dx, yp); }
  if (close && (pole || Math.abs(px - x0) <= SW / 2)) g.closePath();
}
function starColor(bv) {
  // B−V → przybliżony kolor gwiazdy, od niebieskiej do pomarańczowej.
  const t = clamp((bv + 0.3) / 2, 0, 1), st = [[155,176,255],[202,215,255],[248,247,255],[255,244,234],[255,210,161],[255,180,120]];
  const f = t * (st.length - 1), i = Math.min(st.length - 2, Math.floor(f)), k = f - i;
  return st[i].map((v, j) => Math.round(v + (st[i + 1][j] - v) * k));
}
function drawSkyData(g, v) {
  const shifts = [-SW, 0, SW];
  if (v.mw !== "none") SKYDATA.mw.forEach((polys, li) => {
    g.beginPath();
    for (const dx of shifts) for (const rings of polys) for (const ring of rings) traceSky(g, ring, dx, true, v.mw === "fill");
    if (v.mw === "fill") { g.fillStyle = `rgba(150,170,255,${0.042 + li * 0.011})`; g.fill("evenodd"); }
    else { g.strokeStyle = `rgba(160,180,255,${0.16 + li * 0.08})`; g.lineWidth = 0.8; g.stroke(); }
  });
  if (v.lines) {
    g.strokeStyle = v.color ? "rgba(255,207,110,0.22)" : "rgba(200,215,255,0.16)"; g.lineWidth = 0.8;
    g.beginPath(); for (const dx of shifts) for (const l of SKYDATA.lines) traceSky(g, l, dx, false); g.stroke();
  }
  const k = clamp(SW / 1200, 0.7, 1.4) * (v.mw === "contour" ? 0.7 : 1);
  for (const [ra, dec, mag, bv] of SKYDATA.stars) {
    const { x, y } = skyXY(ra, dec);
    // Gwiazdy lekko przygaszone i chłodniejsze, żeby złote pulsary łatwiej było znaleźć
    // (autor, 19.11.2026: mocne przygaszenie było za ciemne, cofnięte w 75% do dawnych wartości).
    const [R, G, B] = v.color ? starColor(bv) : [226, 233, 251];
    g.fillStyle = `rgba(${R},${G},${B},${Math.min(0.85, 0.22 + (6 - mag) * 0.126)})`;
    g.beginPath(); g.arc(x, y, Math.max(0.34, (6.2 - mag) * 0.365) * k, 0, 6.283); g.fill();
  }
}

function sizeSky() {
  if (sphereSize()) return; // telefon: niebo od środka (js/skysphere.js)
  const wrap = sky.parentElement.getBoundingClientRect();
  SW = wrap.width; SH = wrap.height;
  // Pulsary leżą w pasie do ±55°: ±65° mieści się między nagłówkiem a kartą, reszta nieba idzie pod nie.
  const top = document.querySelector(".sheet-head").getBoundingClientRect().bottom + 12 - wrap.top;
  const low = document.querySelector(innerWidth <= 640 ? ".bar" : ".side");
  const bottom = low.getBoundingClientRect().top - 8 - wrap.top;
  skyMid = (top + bottom) / 2; skyScale = (bottom - top) / 130;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  sky.width = SW * dpr; sky.height = SH * dpr; sky.style.width = SW + "px"; sky.style.height = SH + "px";
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  renderSkyBase(dpr);
  placeSkyMarks();
}

// Tło mapy się nie zmienia: rysowane raz, przy zmianie rozmiaru.
function renderSkyBase(dpr) {
  skyBase.width = sky.width; skyBase.height = sky.height;
  const sctx = skyBase.getContext("2d");
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // Kontur i siatka.
  sctx.save();
  sctx.strokeStyle = "rgba(255,255,255,0.06)"; sctx.lineWidth = 1;
  for (let dec = -60; dec <= 60; dec += 30) { sctx.beginPath(); for (let ra = 0; ra <= 24.01; ra += 0.25) { const p = skyXY(ra === 24 ? 23.999 : ra, dec); ra === 0 ? sctx.moveTo(p.x, p.y) : sctx.lineTo(p.x, p.y); } sctx.stroke(); }
  for (let ra = 0; ra < 24; ra += 3) { sctx.beginPath(); for (let dec = -90; dec <= 90; dec += 3) { const p = skyXY(ra + 0.0001, dec); dec === -90 ? sctx.moveTo(p.x, p.y) : sctx.lineTo(p.x, p.y); } sctx.stroke(); }
  // Podziałka (autor, 26.11.2026): godziny rektascensji u góry pasa, deklinacja przy lewej krawędzi.
  sctx.font = "400 10px 'JetBrains Mono', ui-monospace, Menlo, monospace"; sctx.fillStyle = "rgba(255,255,255,0.35)";
  sctx.textBaseline = "top"; sctx.textAlign = "left";
  const yTop = skyMid - 65 * skyScale;
  for (let ra = 0; ra < 24; ra += 3) { const x = skyXY(ra + 0.0001, 0).x; if (x > 24 && x < SW - 40) sctx.fillText(ra + "h", x + 4, yTop); }
  sctx.textBaseline = "bottom";
  for (let dec = -60; dec <= 60; dec += 30) sctx.fillText((dec > 0 ? "+" : dec < 0 ? "\u2212" : "") + Math.abs(dec) + "\u00b0", 8, skyXY(0.0001, dec).y - 3);
  sctx.textBaseline = "alphabetic";
  if (typeof SKYDATA !== "undefined") drawSkyData(sctx, SKY_VARIANTS[skyVariant]);
  else {
    // Zapas, gdyby data/sky.js się nie wczytał: rozmyte pasmo i losowe gwiazdy.
    const MW = Math.min(SW, 900) * 0.035;
    for (const m of MILKY) {
      const p = skyXY(m.ra, m.dec);
      const core = Math.cos(((m.l > 180 ? m.l - 360 : m.l) * RAD) / 2);
      const g = sctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, MW);
      g.addColorStop(0, `rgba(170,190,255,${0.05 + 0.08 * core * core})`); g.addColorStop(1, "rgba(170,190,255,0)");
      sctx.fillStyle = g; sctx.beginPath(); sctx.arc(p.x, p.y, MW, 0, 6.283); sctx.fill();
    }
    for (const s of BGSTARS) { const p = skyXY(s.ra, s.dec); sctx.fillStyle = "rgba(255,255,255,0.35)"; sctx.fillRect(p.x, p.y, s.r, s.r); }
  }
  sctx.restore();
}

// Podziałka jest w JetBrains Mono: po wczytaniu kroju narysować tło jeszcze raz.
if (document.fonts) document.fonts.ready.then(() => { if (typeof SPH !== "undefined" && SPH.on) sphereDraw(); else if (SW) renderSkyBase(Math.min(window.devicePixelRatio || 1, 2)); });

// Pulsary na mapie (28.11.2026): małe elementy strony nad nieruchomym niebem. Miganie to Web Animations, które przeglądarka
// liczy sama na karcie graficznej, więc na otwartej mapie nic nie jest rysowane co klatkę (wcześniej Safari grzało komputer).
// Wygląd jak wcześniej na płótnie: poświata w prawdziwym rytmie, kropka 4 px z okręgiem 14 px, szybkie mają drgającą gwiazdkę.
const skyMarks = $("skyMarks");
let skySel = null, skyHoverEl = null;
// Jasność błysku jak wcześniej: g = e^(−9·faza); poświata ma przezroczystość 0,25 + 0,6·g i promień (3 + 6·g)·3,2 px.
const glowFrame = (g, offset) => ({ offset, opacity: (0.25 + 0.6 * g) / 0.85, transform: `scale(${((3 + 6 * g) / 9).toFixed(3)})` });
const SLOW_GLOW = [0, 0.03, 0.07, 0.12, 0.18, 0.26, 0.36, 0.5, 1].map((ph) => glowFrame(Math.exp(-ph * 9), ph));
function makeSkyMarks() {
  for (const p of PULSARS) {
    const el = document.createElement("div"); el.className = "pm";
    const g = GENRES[p.genre], tempo = g.flashes ? `${fmt(1 / p.P, 1)} flashes/s` : `${psrFacts(p).bpm} BPM`;
    let icon;
    if (p.P < 0.2) {
      // Gwiazdka: im szybszy pulsar, tym więcej ramion (6–12); fala biegnie wokół, więc to po prostu obrót.
      const n = Math.round(clamp(Math.log2(1 / p.P) * 1.2, 6, 12));
      let d = ""; for (let i = 0; i <= 96; i++) { const a = (i / 96) * 6.283, r = 5.4 + 0.9 * Math.sin(a * n); d += (i ? "L" : "M") + (Math.cos(a) * r).toFixed(2) + " " + (Math.sin(a) * r).toFixed(2); }
      icon = `<svg class="pi" viewBox="-8 -8 16 16"><circle r="2"/><g class="star"><path d="${d}"/></g></svg>`;
      p.spin = n;
    } else icon = `<svg class="pi" viewBox="-8 -8 16 16"><circle r="2"/><circle class="ring" r="6"/></svg>`;
    el.innerHTML = `<i class="pg"></i>${icon}<span class="pl"><b>${p.short}</b><small>${g.label}<br>${tempo}</small></span>`;
    skyMarks.appendChild(el);
    const glow = el.firstChild, anims = [];
    if (p.P >= 0.2) anims.push(glow.animate(SLOW_GLOW, { duration: p.P * 1000, iterations: Infinity }));
    else {
      // Szybki: poświata drży jak wcześniej 0,55 ± 0,25 (sin 40t), gwiazdka obraca się o jedno ramię co 2π/25 s.
      anims.push(glow.animate([glowFrame(0.8, 0), glowFrame(0.3, 1)], { duration: 1000 * Math.PI / 40, iterations: Infinity, direction: "alternate", easing: "ease-in-out" }));
      anims.push(el.querySelector(".star").animate([{ transform: "rotate(0deg)" }, { transform: `rotate(${-360 / p.spin}deg)` }], { duration: 1000 * 2 * Math.PI / 25, iterations: Infinity }));
    }
    // Wszystkie w fazie z zegarem strony, jak wcześniej (czas modulo okres).
    for (const a of anims) a.currentTime = performance.now() % (a.effect.getTiming().duration);
    p.mk = { el, anims };
  }
  skyMarksRun(sheetOpen);
}
function skyMarksRun(on) { for (const p of PULSARS) for (const a of p.mk?.anims || []) on ? a.play() : a.pause(); }
// Grający wolny pulsar miga razem z uderzeniem w muzyce (vis.pulse z Tone.Draw), a nie z własnego zegara.
function skyBeat() { const a = psr.P >= 0.2 && sheetOpen && psr.mk && psr.mk.anims[0]; if (a) a.currentTime = 0; }
// Położenie po zmianie rozmiaru; podpis przy prawej krawędzi przechodzi na lewo, żeby się nie uciął.
function placeSkyMarks() {
  if (SPH.on) return sphereDraw();
  if (!PULSARS[0].mk) makeSkyMarks();
  for (const p of PULSARS) {
    const q = skyXY(p.ra, p.dec), el = p.mk.el;
    el.style.transform = `translate(${q.x}px, ${q.y}px)`;
    el.classList.toggle("sel", p === psr);
    el.classList.toggle("left", q.x + 15 + el.querySelector("b").offsetWidth > SW - 6);
  }
  skySel = psr;
}
// Co klatkę na mapie tylko porównanie: zmiana stacji (klik, Auto, Shuffle) przestawia podpisy.
function syncSkyMarks() { if (SPH.on) return sphereSync(); if (skySel !== psr && PULSARS[0].mk) placeSkyMarks(); }
function setSkyHover(p) {
  const el = p && p.mk ? p.mk.el : null;
  if (el === skyHoverEl) return;
  if (skyHoverEl) skyHoverEl.classList.remove("hover");
  if (el) el.classList.add("hover");
  skyHoverEl = el;
}
