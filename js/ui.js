// ---------- Interfejs: zdarzenia, panel danych, okienka, start pętli ----------
function skyPick(e, reach) {
  const r = sky.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  // Najpierw podpis: klik albo najechanie na napis wybiera jego pulsar.
  for (const p of PULSARS) { if (!p.mk) continue; const L = p.mk.el.querySelector("b").getBoundingClientRect(); if (e.clientX >= L.left - 4 && e.clientX <= L.right + 4 && e.clientY >= L.top - 2 && e.clientY <= L.bottom + 2) return p; }
  let best = null, bd = reach;
  for (const p of PULSARS) { const q = skyXY(p.ra, p.dec), d = Math.hypot(q.x - x, q.y - y); if (d < bd) { bd = d; best = p; } }
  return best;
}
sky.addEventListener("click", (e) => { if (SPH.on) return; const best = skyPick(e, 40); if (best) selectPulsar(best, true); });
let skyHover = null;
if (matchMedia("(hover: hover)").matches) {
  sky.addEventListener("pointermove", (e) => { skyHover = skyPick(e, 30); sky.style.cursor = skyHover ? "pointer" : "default"; setSkyHover(skyHover); });
  sky.addEventListener("pointerleave", () => { skyHover = null; setSkyHover(null); });
}
// Podpowiedzi: zamiast systemowego dymka z title pokazujemy własny, po krótkiej chwili. Tylko z myszką.
(() => {
  if (!matchMedia("(hover: hover)").matches) return;
  const tip = document.createElement("div"); tip.className = "tip"; tip.setAttribute("aria-hidden", "true"); document.body.appendChild(tip);
  let el = null, timer = 0;
  const hide = () => { clearTimeout(timer); tip.classList.remove("show"); if (el && el.dataset.tip !== undefined) { if (!el.title) el.title = el.dataset.tip; delete el.dataset.tip; } el = null; };
  const place = () => {
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight, m = 8;
    let x, y;
    if (el.matches(".stat") && innerWidth > 640) { x = r.right + m; y = r.top + (r.height - h) / 2; }
    else { const box = (el.closest(".station") || el).getBoundingClientRect(); x = r.left + (r.width - w) / 2; y = box.top - h - m; if (y < 8) y = box.bottom + m; }
    tip.style.left = Math.round(clamp(x, 8, innerWidth - w - 8)) + "px"; tip.style.top = Math.round(y) + "px";
  };
  document.addEventListener("pointerover", (e) => {
    const t = e.target.closest("[title]"); if (!t || t === el || e.pointerType !== "mouse") return;
    hide(); el = t; el.dataset.tip = el.title; el.removeAttribute("title");
    timer = setTimeout(() => {
      if (!el || el.getAttribute("aria-expanded") === "true" || el.closest(".panel.hidden")) return;
      tip.textContent = el.dataset.tip; place(); tip.classList.add("show");
    }, 350);
  });
  document.addEventListener("pointerout", (e) => { if (el && !el.contains(e.relatedTarget)) hide(); });
  document.addEventListener("pointerdown", hide, true);
  addEventListener("keydown", hide);
})();
// Klik w kafelek danych nie chowa panelu (kafelek tylko się wciska).
// Na telefonie klik w rząd pomiarów pokazuje podpisy (kafelki rosną w pionie), drugi je chowa.
$("stats").onclick = (e) => { e.stopPropagation(); if (innerWidth <= 640) $("stats").classList.toggle("open"); };
// Safari na iPhonie włącza :active (wciśnięcie) tylko, gdy strona słucha dotyku.
document.addEventListener("touchstart", () => {}, { passive: true });
function openSheet() { sheetOpen = true; document.body.classList.add("map"); $("sheet").classList.add("open"); for (const b of [$("psrBtn"), $("sideView")]) { b.innerHTML = ICONS.wave; b.title = b.ariaLabel = "Show the visuals"; } $("stylePop").classList.remove("open"); $("styleBtn").setAttribute("aria-expanded", false); renderCard(); sizeSky(); skyMarksRun(true); updateViewSeg(); }
function closeSheet() { sheetOpen = false; document.body.classList.remove("map"); $("sheet").classList.remove("open"); for (const b of [$("psrBtn"), $("sideView")]) { b.innerHTML = ICONS.sparkle; b.title = b.ariaLabel = "Choose a pulsar"; } toggleInfoPop(false); skyMarksRun(false); setSkyHover(null); updateViewSeg(); showDots(); }
$("psrBtn").innerHTML = $("sideView").innerHTML = ICONS.sparkle; $("lbIco").innerHTML = ICONS.live; $("sunBtn").innerHTML = ICONS.sun;
$("dataBtn").innerHTML = ICONS.data;
// Shuffle i Auto: dwie ikony on/off, wykluczają się; klik we włączoną wyłącza (autor, 26.11.2026). Ikony autora z docs/icons.
$("shuffleBtn").innerHTML = ICONS.shuffle; $("autoBtn").innerHTML = ICONS.gps;
$("shuffleBtn").onclick = (e) => { e.stopPropagation(); setPlayMode(shuffleOn ? null : "shuffle"); };
$("autoBtn").onclick = (e) => { e.stopPropagation(); setPlayMode(autoPulsar ? null : "auto"); };
updatePlayMode();
// Okienko leży na mapie, mapa pod nim ma stały rozmiar.
function toggleInfoPop(open) {
  $("infoPop").classList.toggle("open", open); document.body.classList.toggle("info-open", open); $("stMain").setAttribute("aria-expanded", open);
}
function updateViewSeg() { for (const b of document.querySelectorAll(".vseg [data-view]")) b.setAttribute("aria-pressed", String((b.dataset.view === "map") === sheetOpen)); }
for (const b of document.querySelectorAll(".vseg [data-view]")) {
  b.innerHTML = b.dataset.view === "map" ? ICONS.star : ICONS.waveform; // Star24 i Waveform24 autora (26.11.2026)
  b.onclick = (e) => { e.stopPropagation(); if ((b.dataset.view === "map") !== sheetOpen) sheetOpen ? closeSheet() : openSheet(); };
}
updateViewSeg();
// Telefon: Auto i dane ze Słońca w górnym pasku (projekt autora, 2.12.2026). Satelita miga na czerwono, gdy dane idą na żywo.
$("mAuto").innerHTML = ICONS.gps; $("mSun").innerHTML = $("sunIco").innerHTML = $("dwSat").innerHTML = ICONS.live; $("sunClose").innerHTML = ICONS.close;
$("mAuto").onclick = (e) => { e.stopPropagation(); setPlayMode(autoPulsar ? null : "auto"); };
let sunOpen = false;
function toggleSun(open) {
  sunOpen = open;
  document.body.classList.toggle("sun-open", open); $("mSun").setAttribute("aria-expanded", String(open));
  if (open) $("sun").scrollTop = 0;
}
$("mSun").onclick = (e) => { e.stopPropagation(); toggleSun(true); };
$("mShuffle").innerHTML = ICONS.shuffle; $("mShuffle").onclick = $("shuffleBtn").onclick;
// Następny przy Play na telefonie: losuje jak Shuffle (jak w karcie pulsara), Auto się wyłącza.
$("mNext").innerHTML = NP_ICON.next; $("mNext").onclick = (e) => { e.stopPropagation(); if (autoPulsar) disableAutoPulsar(); shuffleLeft = SHUFFLE_S(); shuffleNext(); };
$("sunClose").onclick = (e) => { e.stopPropagation(); toggleSun(false); };
$("sun").addEventListener("click", (e) => { if (innerWidth <= 640) e.stopPropagation(); });
// Telefon: karty „teraz gra” i „Sun data” zwija ruch palcem w dół (autor, 2.12.2026). Zaczyna się tylko z samej góry treści,
// niżej palec zwyczajnie przewija.
function swipeDown(el, scroller, close) {
  let s = null;
  el.addEventListener("touchstart", (e) => { s = innerWidth <= 640 && e.touches.length === 1 && scroller.scrollTop <= 0 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: performance.now(), drag: false } : null; }, { passive: true });
  el.addEventListener("touchmove", (e) => {
    if (!s) return;
    const dx = e.touches[0].clientX - s.x, dy = e.touches[0].clientY - s.y;
    if (!s.drag) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (dy < Math.abs(dx)) { s = null; return; } // w bok albo w górę: zwykłe przewijanie
      s.drag = true; s.y = e.touches[0].clientY; el.style.transition = "none";
    }
    e.preventDefault();
    el.style.transform = `translateY(${Math.max(0, e.touches[0].clientY - s.y)}px)`;
  }, { passive: false });
  const end = (e) => {
    if (!s || !s.drag) { s = null; return; }
    const dy = e.changedTouches[0].clientY - s.y, v = dy / (performance.now() - s.t); s = null;
    el.style.transition = el.style.transform = ""; // dalej prowadzi CSS: zamknięcie albo powrót
    if (e.type === "touchend" && (dy > 110 || (dy > 30 && v > 0.5))) close();
  };
  el.addEventListener("touchend", end); el.addEventListener("touchcancel", end);
}
swipeDown($("np"), $("np").querySelector(".np-scroll"), () => toggleNowPlaying(false));
swipeDown($("sun"), $("sun"), () => toggleSun(false));
const dataShown = () => document.body.classList.contains("data-on") || sunOpen;
$("psrBtn").onclick = $("sideView").onclick = (e) => { e.stopPropagation(); sheetOpen ? closeSheet() : openSheet(); };
$("sideAuto").onclick = (e) => { e.stopPropagation(); autoPulsar ? disableAutoPulsar() : enableAutoPulsar(); };
// Klik w panel odtwarzacza pokazuje informację o pulsarze, drugi klik (albo klik w samą informację) ją chowa.
// Na telefonie zamiast okienka wysuwa się karta „teraz gra” na cały ekran (js/nowplaying.js, projekt autora 30.11.2026).
$("stMain").onclick = (e) => { e.stopPropagation(); if (innerWidth <= 640) toggleNowPlaying(true); else toggleInfoPop(!$("infoPop").classList.contains("open")); };
$("infoPop").onclick = (e) => { e.stopPropagation(); toggleInfoPop(false); };
// Przycisk ze słoneczkiem wysuwa dane ze Słońca; wybór zapamiętany w przeglądarce.
function setDataOn(on) {
  document.body.classList.toggle("data-on", on); $("sunBtn").setAttribute("aria-pressed", on); $("dataBtn").setAttribute("aria-pressed", on);
  try { localStorage.setItem("pfm.data", on ? "1" : "0"); } catch (e) {}
  if (sheetOpen) sizeSky();
}
try { setDataOn(localStorage.getItem("pfm.data") === "1"); } catch (e) { setDataOn(false); }
$("sunBtn").onclick = $("dataBtn").onclick = (e) => { e.stopPropagation(); setDataOn(!document.body.classList.contains("data-on")); };
document.addEventListener("click", () => { if (!sheetOpen) toggleInfoPop(false); });
// Okienko „czym to jest” po kliknięciu nazwy (na ekranie głównym i na mapie).
function toggleAbout(open) {
  $("aboutPop").classList.toggle("open", open);
  if (!open) setTimeout(() => { if (!$("aboutPop").classList.contains("open")) $("aboutPop").classList.remove("center"); }, 200);
  document.querySelectorAll("[data-about]").forEach(b => b.setAttribute("aria-expanded", open));
}
$("aboutPop").querySelector("[data-close]").innerHTML = ICONS.close;
document.querySelectorAll("[data-about]").forEach(b => b.onclick = (e) => { e.stopPropagation(); toggleAbout(!$("aboutPop").classList.contains("open")); });
$("aboutPop").onclick = (e) => { e.stopPropagation(); if (e.target.closest("[data-close]")) toggleAbout(false); };
document.addEventListener("click", () => toggleAbout(false));
// Kto wchodzi pierwszy raz, widzi wyjaśnienie na środku ekranu.
try { if (!localStorage.getItem("pfm.seen")) { localStorage.setItem("pfm.seen", "1"); $("aboutPop").classList.add("center"); toggleAbout(true); } } catch (e) {}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (npOpen) toggleNowPlaying(false);
  else if (sunOpen) toggleSun(false);
  else if ($("aboutPop").classList.contains("open")) toggleAbout(false);
  else if ($("infoPop").classList.contains("open")) toggleInfoPop(false);
  else if (sheetOpen) closeSheet();
});
$("autoPulsar").onclick = () => autoPulsar ? disableAutoPulsar() : enableAutoPulsar();
setInterval(refreshAutoPulsar, 60000);

// ---------- Haki silnika (js/hooks.js): tu interfejs aplikacji podpina strony ----------
UI.status = (st) => {
  $("status").innerHTML = st.sr; $("modeBtn").title = $("status").textContent;
  const lb = $("livebar");
  lb.className = "livebar " + st.cls; $("lbText").textContent = st.text; $("lbMore").textContent = st.more;
  lb.dataset.pre = st.pre; lb.dataset.time = st.time;
  $("mSun").classList.toggle("live", st.cls === "on"); $("sunLive").classList.toggle("on", st.cls === "on"); $("sunText").textContent = st.text + st.more;
  tickLive();
  if (lb.dataset.tip !== undefined) lb.dataset.tip = st.tip; else lb.title = st.tip;
};
UI.mode = (m) => { document.querySelectorAll("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m)); showMode(); syncSliders(); };
UI.layers = () => renderLayers();
UI.mel = (i, name) => melLight(i, name);
UI.beat = () => skyBeat();
UI.resize = () => { if (sheetOpen) sizeSky(); if (sunOpen && innerWidth > 640) toggleSun(false); if (npOpen && innerWidth > 640) toggleNowPlaying(false); };
UI.frame = (t, dt) => {
  dotGlow(t / 1000);
  drawPlayerWave(t);
  drawCover(dt);
  drawNowPlaying(t);
  if (sheetOpen) syncSkyMarks();
  return sheetOpen;
};
// Miejsce na obraz: między nazwą i paskiem Live a rzędem przycisków (komputer) albo odtwarzaczem (telefon).
UI.stage = () => {
  const top = Math.max(document.querySelector(".top").getBoundingClientRect().bottom, $("livebar").getBoundingClientRect().bottom) + 10;
  // Na telefonie dane leżą nad paskiem, na komputerze po lewej, więc dół obrazu wyznacza wyższy z nich.
  // Na telefonie obraz wchodzi pod półprzezroczysty odtwarzacz, jak marmur (autor, 2.12.2026).
  // Środek obrazu liczy się jednak tylko z części nad odtwarzaczem, inaczej piasek i Słońce leżą za nisko.
  if (innerWidth <= 640) return { top, bottom: H, mid: (top + document.querySelector(".bar").getBoundingClientRect().top) / 2 };
  const low = document.querySelector(".side").getBoundingClientRect().top;
  const bottom = $("panel").classList.contains("hidden") ? H - 14 : low - 14;
  return { top, bottom };
};
// Prawa strona paska: godzina ostatniego pomiaru (ta sama na każdym urządzeniu), a tuż po nowym pomiarze przez 3 s „new data”.
// Bez odliczania: nie wymyślamy danych, pokazujemy tylko to, co przyszło z NOAA (autor, 10.11.2026).
function tickLive() {
  const lb = $("livebar"), r = lb.querySelector(".lb-r");
  const fresh = lb.classList.contains("on") && Date.now() - packetAt < 3000;
  r.classList.toggle("fresh", fresh); lb.classList.toggle("fresh", fresh); document.body.classList.toggle("fresh-data", fresh);
  // Panel danych (autor, 26.11.2026): zamiast żółtej ramki karty świeci na żółto sama wartość, która się zmieniła.
  for (const [k, id] of [["wind", "dWind"], ["dens", "dDens"], ["dens", "dDensH"], ["temp", "dTemp"], ["mag", "dBz"], ["kp", "dKp"], ["flare", "dX"]])
    $(id).closest(".dv").classList.toggle("lit", fresh && packetChanged.has(k));
  lb.querySelector(".lb-pre").textContent = fresh ? "" : lb.dataset.pre || "";
  $("lbTime").textContent = fresh ? "new data" : lb.dataset.time || "";
  $("sunTime").textContent = fresh ? "new data" : lb.dataset.time ? `${lb.dataset.pre || ""} ${lb.dataset.time}`.trim() : "";
  $("sunLive").classList.toggle("fresh", fresh);
  if (sunOpen) drawWay();
}
setInterval(tickLive, 1000);
// Droga wiatru od sondy (L1, 1,5 mln km) do Ziemi, z bieżącej prędkości, licząc od chwili pomiaru. Tylko dla danych na żywo.
function drawWay() {
  const live = mode === "live" && !onRecording() && lastLive, left = live ? 1.5e6 / lastLive.wind / 60 - (Date.now() - lastLive.time) / 60000 : NaN;
  setText("dwAt", live ? `measured ${lastLive.time.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : "");
  setText("dwIn", !Number.isFinite(left) ? "" : left > 0.5 ? `arrives in ~${Math.round(left)} min` : "arriving now");
}

// Włączniki warstw dźwięku pod ?dev, z nazwami ról.
function renderLayers() {
  if (!devMode) return;
  const box = $("layers"), rows = layerEntries();
  box.innerHTML = "";
  for (const [key, name, node] of rows) {
    const b = document.createElement("button");
    b.className = "ghost"; b.textContent = name; b.dataset.layer = key;
    b.style.opacity = mutedLayers.has(key) ? 0.35 : 1;
    if (mutedLayers.has(key)) b.style.textDecoration = "line-through";
    b.onclick = () => toggleLayer(key, node);
    box.appendChild(b);
  }
}

// ---------- Interfejs ----------
// Panel danych na komputerze (projekt autora, 26.11.2026). Akordeon: jedna karta rozwinięta, klik w nagłówek rozwija albo zwija.
for (const c of document.querySelectorAll(".dcard[data-k]")) c.querySelector(".dh").onclick = (e) => {
  e.stopPropagation();
  const open = !c.classList.contains("open");
  if (innerWidth <= 640) { c.classList.toggle("open", open); c.querySelector(".dh").setAttribute("aria-expanded", String(open)); return; } // telefon: każda karta osobno
  for (const o of document.querySelectorAll(".dcard[data-k]")) { o.classList.toggle("open", o === c && open); o.querySelector(".dh").setAttribute("aria-expanded", String(o === c && open)); }
};
// Nazwa nuty melodii dla grającego pulsara: ta sama skala i tonacja, co w muzyce (gatunek, nastrój z Bz, transpozycja pulsara).
// Nazwa nuty przed zagraniem: stopień przesunięty tak jak w gatunku (melShift). Gatunki eksperymentalne mają własne wysokości
// (wielokrotności częstotliwości pulsara) i podają je przez melHz; gdyby nazwa się nie zgodziła (np. dryf w J0437),
// poprawia się sama, gdy nuta naprawdę zabrzmi (melSeen).
let melSeen = {};
function melNoteName(deg) {
  // Gatunek eksperymentalny, który właśnie gra, sam podaje wysokość nuty (melHz): nazwa od razu taka, jak zabrzmi.
  if (G && G.inst && G.inst.melHz && G.make === GENRES[psr.genre].make) {
    const midi = Math.round(Tone.Frequency(G.inst.melHz(deg)).toMidi());
    return FLAT_NAMES[((midi % 12) + 12) % 12];
  }
  const g = GENRES[psr.genre], sc = g.scales || ["major", "minor"], scale = SCALES[sc[mood === "dark" ? 1 : 0]] || Object.values(SCALES)[0];
  return FLAT_NAMES[((midiOf(62 + M.tr, scale, deg + (g.melShift || 0)) % 12) + 12) % 12];
}
if (innerWidth <= 640) { const m = document.querySelector('.dcard[data-k="mag"]'); m.classList.add("open"); m.querySelector(".dh").setAttribute("aria-expanded", "true"); } // telefon: wiatr i pole rozwinięte (projekt autora)
let dpKey = "";
function drawMelodyPanel() {
  const w = windValues(), mel = windMelody(), key = JSON.stringify([w, mel, psr.genre, mood, M.tr, !!(G && G.inst && G.make === GENRES[psr.genre].make)]);
  if (key === dpKey) return;
  dpKey = key; melSeen = {};
  if (!w || !mel) { $("dChart").innerHTML = ""; $("dNotes").textContent = "–"; $("dSteps").innerHTML = "<i></i>".repeat(16); $("dCount").textContent = "–"; return; }
  // Wykres: 16 ostatnich minut wiatru, kółka tam, gdzie gra nuta; duże kółko to najnowszy pomiar. Pod spodem 16 kroków frazy.
  const v = w.slice(1), lo = Math.min(...v), hi = Math.max(...v), rng = Math.max(hi - lo, 6), W = 252, x = (i) => 4 + (i * (W - 8)) / 15, y = (val) => 44 - ((val - (lo + hi) / 2) / rng + 0.5) * 36;
  let svg = `<polyline points="${v.map((val, i) => `${x(i).toFixed(1)},${y(val).toFixed(1)}`).join(" ")}" fill="none" stroke="rgba(255,255,255,0.35)" stroke-width="1.5" stroke-linejoin="round"/>`;
  v.forEach((val, i) => { if (mel[i] != null) svg += `<circle data-i="${i}" cx="${x(i).toFixed(1)}" cy="${y(val).toFixed(1)}" r="3" fill="#0c0d12" stroke="rgba(255,255,255,0.75)" stroke-width="1.5"/>`; });
  svg += `<circle cx="${x(15).toFixed(1)}" cy="${y(v[15]).toFixed(1)}" r="5" fill="#0c0d12" stroke="#fff" stroke-width="1.8"/>`;
  for (let i = 0; i < 16; i++) svg += `<circle cx="${x(i).toFixed(1)}" cy="66" r="1" fill="rgba(255,255,255,0.3)"/>`;
  $("dChart").innerHTML = svg;
  const names = mel.map((d) => (d == null ? null : melNoteName(d)));
  $("dNotes").innerHTML = names.map((n, i) => (n ? `<span data-i="${i}">${n}</span>` : "")).join("");
  $("dSteps").innerHTML = names.map((n) => (n ? `<i class="on">${n}</i>` : "<i></i>")).join("");
  $("dCount").textContent = `${names.filter(Boolean).length} / 16 steps`;
}
let tempUnit = "K";
try { if (localStorage.getItem("pfm.temp") === "C") tempUnit = "C"; } catch (e) {}
for (const b of document.querySelectorAll(".dunit button")) {
  b.setAttribute("aria-pressed", String(b.dataset.u === tempUnit));
  b.onclick = () => {
    tempUnit = b.dataset.u;
    try { localStorage.setItem("pfm.temp", tempUnit); } catch (e) {}
    for (const o of document.querySelectorAll(".dunit button")) o.setAttribute("aria-pressed", String(o === b));
  };
}
// Zapalenie kroku melodii: komórka rytmu, nazwa nuty i kółko na wykresie na chwilę żółkną, potem gasną.
function melLight(i, name) {
  if (name && melSeen[i] !== name) {
    melSeen[i] = name;
    const sp = document.querySelector(`#dNotes [data-i="${i}"]`), cell = $("dSteps").children[i];
    if (sp) sp.textContent = name;
    if (cell && cell.classList.contains("on")) cell.textContent = name;
  }
  if (!dataShown()) return;
  const els = [$("dSteps").children[i], ...document.querySelectorAll(`#dChart [data-i="${i}"], #dNotes [data-i="${i}"]`)];
  for (const el of els) {
    if (!el) continue;
    clearTimeout(el._lit); el.classList.add("lit");
    el._lit = setTimeout(() => el.classList.remove("lit"), 260);
  }
}
function updateDataPanel(xc) {
  if (!dataShown()) return; // schowany: nie liczymy
  setText("dWind", fmt(cur.wind, 1)); setText("dDens", fmt(cur.dens, 1)); setText("dDensH", fmt(cur.dens, 1));
  const live = mode === "live" && !onRecording() && lastLive;
  const t = live ? lastLive.temp : NaN;
  // Zaokrąglone do setek, żeby K i °C (różnica 273) dało się odróżnić; spacja jako separator tysięcy.
  const tv = tempUnit === "C" ? t - 273.15 : t;
  setText("dTemp", Number.isFinite(t) ? (Math.round(tv / 100) * 100).toLocaleString("en-US").replace(/,/g, " ") : "–");
  setText("dTempU", tempUnit === "C" ? "°C" : "K");
  setText("dBz", fmt(cur.bz, 1)); setText("dBz2", fmt(cur.bz, 1));
  setText("dBy", fmt(cur.by, 1));
  setText("dKp", fmt(cur.kp, 1)); setText("dX", xc.letter);
  $("dBz").style.setProperty("--c", southward() > 0.05 ? mix([238, 240, 246], ROSE, southward()) : "#fff");
  $("dKp").style.setProperty("--c", cur.kp >= 4 ? mix([238, 240, 246], [95, 211, 141], map(cur.kp, 3, 8, 0.3, 1)) : "#fff");
  // Telefon: By jako położenie w stereo (byPan), Bz jako słupek od środka (w lewo = południe).
  const sgn = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), 1) + " nT";
  setText("mBy", sgn(cur.by)); setText("mBz", sgn(cur.bz));
  $("mByBar").style.left = (50 + 50 * byPan()).toFixed(1) + "%";
  const bw = clamp(Math.abs(cur.bz) / 15, 0.03, 1) * 50, bz = $("mBzBar").style;
  bz.width = bw.toFixed(1) + "%"; bz.left = (cur.bz < 0 ? 50 - bw : 50).toFixed(1) + "%"; bz.background = $("mBz").style.color = cur.bz < -2 ? "#e33158" : "";
  drawMelodyPanel();
  $("dSteps").classList.toggle("live", playing);
}
// Co 100 ms: zapis tylko przy zmianie, bo każdy zapis do strony to nowe liczenie układu i rozmycia kart (Safari).
function setText(id, v) { const el = $(id); if (el.textContent !== v) el.textContent = v; }
setInterval(() => {
  stepData();
  emitWave();
  setText("vWind", fmt(cur.wind));
  $("vWind").closest(".stat").classList.toggle("wide", cur.wind >= 999.5); // czterocyfrowy wiatr na telefonie bez jednostki
  setText("vDens", fmt(cur.dens, 1));
  setText("vBz", fmt(cur.bz, 1));
  setText("vKp", fmt(cur.kp, 1));
  const bzWord = cur.bz < -2 || (cur.bz <= 0 && mood === "dark") ? "Dark" : "Bright";
  if ($("rBz").dataset.w !== bzWord) { $("rBz").dataset.w = bzWord; $("rBz").innerHTML = `<span class="long">${bzWord} scale</span><span class="short">Scale</span>`; } // na telefonie samo „Scale”, stan mówi kolor
  $("rKp").classList.toggle("off", !(cur.kp >= 4));
  // Kolory podpisów takie jak w wizualizacji: Bz na południe różowieje, Kp zielenieje jak zorza, rozbłysk to jasny błysk.
  $("rBz").style.color = mix(BONE, ROSE, southward());
  $("rKp").style.color = mix(BONE, [95, 211, 141], map(cur.kp, 3, 8, 0, 1) * 0.7);
  $("rX").style.color = mix([239, 230, 210], [255, 242, 196], vis.flareT);
  const xc = mode === "storm" ? { letter: "X2.1", level: 4 } : mode === "live" && target.xray ? xrayClass(target.xray) : { letter: "–", level: 0 };
  setText("vX", xc.letter);
  updateDataPanel(xc);
  // Telefon: kolor pomiaru rośnie z siłą (spokojnie = biały).
  const heat = (t) => t <= 0 ? null : t < 0.5 ? mix([238, 240, 246], [255, 207, 110], t * 2) : mix([255, 207, 110], [255, 90, 78], t * 2 - 1);
  const tint = (id, c) => { const el = $(id).closest(".stat"); if (c) el.style.setProperty("--c", c); else el.style.removeProperty("--c"); };
  tint("vWind", heat(map(cur.wind, 420, 800, 0, 1)));
  tint("vDens", heat(map(cur.dens, 8, 30, 0, 1)));
  tint("vBz", southward() > 0.05 ? mix([238, 240, 246], ROSE, southward()) : null);
  tint("vKp", cur.kp >= 4 ? mix([238, 240, 246], [95, 211, 141], map(cur.kp, 3, 8, 0.3, 1)) : null);
  tint("vX", xc.level >= 2 ? heat((xc.level - 1) / 3) : null);
  updateAudioParams();
}, 100);

$("play").onclick = async () => {
  try {
    if (!window.Tone) throw new Error("The sound library (Tone.js) didn't load.");
    if (!A) await initAudio();
    if (!playing) {
      clearTimeout(suspendTimer);
      if (shuffleOn && shufflePending) { shufflePending = false; shuffleLeft = SHUFFLE_S(); shuffleNext(); }
      if (Tone.getContext().rawContext.state !== "running") await Tone.getContext().rawContext.resume();
      if (flushTail) { // pulsar zmieniony w czasie Stop: pogłos starego wygasa za zamkniętą bramką
        flushTail = false;
        const now = Tone.now(), g = A.revGate.gain;
        g.cancelScheduledValues(now); g.setValueAtTime(0, now); g.setValueAtTime(0, now + 1); g.linearRampToValueAtTime(1, now + 3);
      }
      stepCount = 0; schedulePulse(); A.master.volume.rampTo(G?.silent ? -80 : 0, 0.1); Tone.Transport.start("+0.1"); playing = true;
      if (M.kind === "tone") if (!G?.pulseBurst) A.starVol.volume.rampTo(M.f < 20 ? -28 : M.f < 100 ? -33 : M.f < 400 ? -32 : -40, 1.5);
    } else { stopAudio(); playing = false; }
    $("play").innerHTML = playing ? ICONS.stop : ICONS.play;
    $("play").title = $("play").ariaLabel = playing ? "Pause" : "Play";
    $("play").classList.toggle("on", playing);
  } catch (e) {
    $("status").innerHTML = `<span class="err">${e.message}</span>`; $("status").classList.add("show");
  }
};
// iOS przerywa dźwięk (telefon, blokada) i sam go nie wznawia. Wznowienie po powrocie lub po dotknięciu ekranu.
function resumeAudio() { if (playing && Tone.context.state !== "running") Tone.context.resume(); }
document.addEventListener("visibilitychange", () => { if (!document.hidden) resumeAudio(); });
addEventListener("pointerdown", resumeAudio);
// Ikony trybów: nadawanie na żywo, zapis (zegar wstecz), burza.
const MODE_ICONS = {
  live: '<circle cx="12" cy="12" r="2.5" fill="currentColor" stroke="none"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
  replay: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6L3.5 8.5"/><path d="M3.5 4v4.5H8"/><path d="M12 7.5V12l3 2"/>',
  storm: '<path d="M13 2 5 13.5h6L10 22l9-12h-6z"/>',
};
const modeIcon = (m) => m === "live" || !MODE_ICONS[m] ? ICONS.live : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${MODE_ICONS[m] || MODE_ICONS.live}</svg>`;
function showMode() {
  const b = document.querySelector(`#modes button[data-mode="${mode}"]`);
  $("modeBtn").innerHTML = modeIcon(b ? mode : "live");
  $("modeBtn").ariaLabel = "Data: " + (b ? b.textContent.trim() : "manual");
}
const toggleModePop = (open) => { $("modePop").classList.toggle("open", open); $("modeBtn").setAttribute("aria-expanded", open); };
document.querySelectorAll("#modes button").forEach((b) => {
  b.insertAdjacentHTML("afterbegin", modeIcon(b.dataset.mode));
  b.onclick = () => { enterMode(b.dataset.mode); showMode(); toggleModePop(false); };
});
$("modeBtn").onclick = (e) => { e.stopPropagation(); toggleModePop(!$("modePop").classList.contains("open")); };
document.addEventListener("click", (e) => { if (!$("modePop").contains(e.target)) toggleModePop(false); });
showMode();
// Ikony wizualizacji: mały obrazek tego, co rysuje dany styl.
const STYLE_ICONS = {
  marble: '<path d="M3 8c3-3 6 2 9-1s5-3 9 0M3 13c4-2 5 3 9 0s6-2 9 1M3 18c3-2 6 2 9-1s5-2 9 0"/>',
  ridges: '<path d="M2 8c3 0 4-4 7-4s4 4 7 4 4-2 6-2M2 13c3 0 4-4 7-4s4 4 7 4 4-2 6-2M2 18c3 0 4-4 7-4s4 4 7 4 4-2 6-2"/>',
  waves: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="10"/>',
  cymatics: '<circle cx="12" cy="12" r="10"/><path d="M12 2c4 5 4 15 0 20c-4-5-4-15 0-20M2 12c5-4 15-4 20 0c-5 4-15 4-20 0"/>',
  aurora: '<path d="M3 20c1-6 2-12 4-14M8 20c1-5 2-10 4-12M13 20c1-5 2-9 4-11M18 20c.6-4 1.5-7 3-9"/>',
  strings: '<path d="M12 21L3 8M12 21L6.5 5M12 21L11 3.5M12 21l3.5-17M12 21l8-14M3 8c3-3 6-5 9-4.5S18 5 20 7"/>',
};
const icon = (st) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${STYLE_ICONS[st]}</svg>`;
function showStyle() {
  const b = document.querySelector(`#styles button[data-style="${vis.style}"]`);
  $("styleBtn").innerHTML = ICONS.style;
  $("styleBtn").title = $("styleBtn").ariaLabel = "Visual style: " + b.textContent.trim();
  $("styleNote").textContent = STYLE_NOTES[vis.style] || "";
  document.querySelectorAll("#styles button").forEach((x) => x.classList.toggle("on", x === b));
  $("spName").textContent = b.textContent.trim();
  $("sdMark").style.transform = `translateX(${12 * [...document.querySelectorAll("#styles button")].indexOf(b)}px)`;
  document.querySelectorAll("#spDots [data-style], #sDots [data-style]").forEach((x) => x.setAttribute("aria-current", String(x.dataset.style === vis.style)));
}
const toggleStylePop = (open) => { $("stylePop").classList.toggle("open", open); $("styleBtn").setAttribute("aria-expanded", open); };
document.querySelectorAll("#styles button").forEach((b) => {
  b.insertAdjacentHTML("afterbegin", icon(b.dataset.style));
  b.onclick = () => { vis.style = b.dataset.style; showStyle(); toggleStylePop(false); if (sheetOpen) closeSheet(); }; // wybór obrazu z mapy od razu go pokazuje
});
$("styleBtn").onclick = (e) => { e.stopPropagation(); toggleStylePop(!$("stylePop").classList.contains("open")); };
// Pigułka stylu (komputer): nazwa i kropki, po jednej na styl.
const STYLE_LIST = [...document.querySelectorAll("#styles button")].map((b) => [b.dataset.style, b.textContent.trim()]);
$("sDots").innerHTML = `<i id="sdMark"></i>` + ($("spDots").innerHTML = STYLE_LIST.map(([k, n]) => `<button type="button" data-style="${k}" title="${n}" aria-label="${n}"></button>`).join(""));
// Zmiana stylu: ostatnia klatka starego obrazu leży chwilę na nowym i gaśnie (autor, 2.12.2026).
function fadeStyle() {
  const f = $("cFade");
  if (sheetOpen || !canvas.width) return;
  f.width = canvas.width; f.height = canvas.height; f.getContext("2d").drawImage(canvas, 0, 0);
  f.getAnimations().forEach((a) => a.cancel());
  f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: "ease-out" }).onfinish = () => { f.width = f.height = 0; };
}
$("sDots").style.setProperty("--n", STYLE_LIST.length);
// Kreski stylów pokazują się po wejściu na obraz, dotknięciu go i zmianie stylu, po 3 s znikają.
let dotsTimer = 0;
function showDots() { $("sDots").classList.add("show"); clearTimeout(dotsTimer); dotsTimer = setTimeout(() => $("sDots").classList.remove("show"), 3000); }
canvas.addEventListener("pointerdown", showDots);
const pickStyle = (k) => { showDots(); if (k === vis.style) return; fadeStyle(); vis.style = k; showStyle(); };
$("sDots").onclick = $("spDots").onclick = (e) => { const b = e.target.closest("[data-style]"); if (b) { e.stopPropagation(); pickStyle(b.dataset.style); } };
$("spName").onclick = (e) => { e.stopPropagation(); const i = STYLE_LIST.findIndex(([k]) => k === vis.style); pickStyle(STYLE_LIST[(i + 1) % STYLE_LIST.length][0]); };
// Telefon: przesunięcie obrazu w bok zmienia styl (kropki nad odtwarzaczem).
let swipe = null, swiped = 0;
canvas.addEventListener("touchstart", (e) => { swipe = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
canvas.addEventListener("touchend", (e) => {
  if (!swipe || innerWidth > 640) return;
  const dx = e.changedTouches[0].clientX - swipe.x, dy = e.changedTouches[0].clientY - swipe.y; swipe = null;
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  swiped = performance.now();
  const n = STYLE_LIST.length, i = STYLE_LIST.findIndex(([k]) => k === vis.style);
  pickStyle(STYLE_LIST[(i + (dx < 0 ? 1 : n - 1)) % n][0]);
}, { passive: true });
document.addEventListener("click", (e) => { if (!$("stylePop").contains(e.target)) toggleStylePop(false); });
showStyle();
$("flare").onclick = () => triggerFlare(mode === "storm" ? 4 : 3);
$("thinBtn").onclick = () => { FORM.force = !FORM.force; FORM.thinNext = 0; $("thinBtn").classList.toggle("on", FORM.force); };
setInterval(() => { if (devMode) $("formInfo").textContent = `Forma: ${formState()} · gęstość ${Math.round(densRatio() * 100)}% mediany`; }, 1000);
$("toggleSliders").onclick = () => { $("sliders").classList.toggle("open"); syncSliders(); };
canvas.addEventListener("click", (e) => {
  if (performance.now() - swiped < 500) return; // to było przesunięcie
  if (document.querySelector(".pop.open")) return; // pierwszy klik obok tylko zamyka okienko
  $("panel").classList.toggle("hidden");
});

const SL = [["sWind", "wind", "oWind", 0], ["sDens", "dens", "oDens", 1], ["sBz", "bz", "oBz", 1], ["sBy", "by", "oBy", 1], ["sKp", "kp", "oKp", 1]];
function syncSliders() { for (const [id, key, out, d] of SL) { $(id).value = target[key]; $(out).textContent = fmt(Number(target[key]), d); } }
for (const [id, key, out, d] of SL) {
  $(id).addEventListener("input", (e) => {
    if (mode !== "manual") {
      mode = "manual"; clearInterval(liveTimer);
      document.querySelectorAll("#modes button").forEach((b) => b.classList.remove("on"));
      showMode(); setStatus();
    }
    target[key] = Number(e.target.value);
    $(out).textContent = fmt(target[key], d);
  });
}

addEventListener("resize", resize);
// Słuchacz dostaje tylko prawdziwe dane. Burza, rozbłysk i suwaki zostają pod ?dev, do dopracowywania obrazu.
document.body.classList.toggle("dev", new URLSearchParams(location.search).has("dev"));
resize();
renderCard();
enterMode("live");
openSheet(); // start od mapy: najpierw wybierasz stację, Play jest w pasku
requestAnimationFrame(frame);
