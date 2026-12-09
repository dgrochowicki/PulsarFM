// ---------- Stacja: karta pulsara, wybór, Auto (geolokalizacja), Shuffle ----------
// Karta pulsara wg projektu autora (18.11.2026): nazwa, opis, tabelka (obrót, błyski, odległość, gatunek, tempo, tonacja), jak gra.
function lightYears(kpc) { const ly = kpc * 3261.56; return "about " + (Math.round(ly / (ly < 1000 ? 10 : 100)) * (ly < 1000 ? 10 : 100)).toLocaleString("en-US") + " light-years"; }
function flashesTxt(p) {
  const r = 1 / p.P;
  if (p.P >= 0.5) return `${fmt(60 * r, 1)} a minute`;
  return `${fmt(r, r >= 100 ? 0 : 1)} a second · ${fmt(r, r >= 100 ? 0 : 1)} Hz`;
}
// Treść karty, wspólna dla okienka na komputerze i karty „teraz gra” na telefonie: fakty o gwieździe, jak gra, muzyka.
function cardFacts(p = psr) {
  const f = psrFacts(p), g = GENRES[p.genre];
  const star = [["Rotation", f.per], ["Flashes", flashesTxt(p)], ["Distance", lightYears(p.dist)]], music = [["Genre", g.label]];
  let how = f.why;
  if (g.flashes) {
    music.push(["Tempo", "no beat"], ["Tuning", g.tuning ? g.tuning(p) : `multiples of ${fmt(1 / p.P, 2)} Hz`]);
    how = g.how(p);
  } else if (g.silent) {
    how = "Silent for now. The fastest pulsars are getting their own dark, experimental music, built on their own tone.";
  } else music.push(["Tempo", `${f.bpm} BPM · ${f.beat}`], ["Key", `${f.key} · ${f.keySub}`]);
  return { star, music, how };
}
// Nazwa po wyborze (autor, 4.12.2026): pełna, z „PSR”, bo mówi, że to pulsar, ale musi zawierać podpis z mapy, żeby po kliknięciu
// nie pojawiła się inna nazwa. Gdy go nie zawiera (Terzan 5 to gromada, pulsar to J1748−2446ad), podpis z mapy, a pełna pod nim jako „or …”.
const psrTitle = (p = psr) => (p.name.includes(p.short) ? p.name : p.short);
const akaHTML = (p = psr) => (p.name.includes(p.short) ? "" : `<div class="aka">or ${p.name}</div>`);
const dlHTML = (rows) => `<dl>${rows.map(([t, d]) => `<dt>${t}</dt><dd>${d}</dd>`).join("")}</dl>`;
// Treść karty pulsara jak na telefonie (projekt autora, 2.12.2026): nazwa, linia „AMBIENT • 84 BPM • 0.71 s”, jak gra, „About” i fakty.
// Wspólna dla karty „teraz gra” na telefonie i okienka nad odtwarzaczem na komputerze (autor, 9.12.2026: tam był stary układ).
function cardHTML() {
  const { star, music, how } = cardFacts();
  const line = music.map(([k, v]) => (k === "Genre" ? v.toUpperCase() : k === "Tempo" || k === "Key" ? v.split(" · ")[0] : v));
  return `<h2>${psrTitle()}</h2>${akaHTML()}<p class="np-line">${line.join("<i>•</i>")}</p><p class="np-how">${how}</p>
    <h3>About</h3><p class="np-desc">${psr.desc}</p>${dlHTML(star)}`;
}
function infoHTML() {
  return `<div class="pc"><span class="np-cover" aria-hidden="true"><canvas id="ipCover" width="84" height="84"></canvas><i id="ipDot"></i></span>${cardHTML()}</div>`;
}
function renderCard() {
  const f = psrFacts(psr);
  $("infoPop").innerHTML = infoHTML();
  if (typeof renderNowPlaying === "function") renderNowPlaying();
  $("psrName").textContent = psrTitle();
  const g = GENRES[psr.genre];
  const tempo = g.flashes ? `${fmt(1 / psr.P, 1)} flashes/s` : `${f.bpm} BPM`;
  const dTempo = g.flashes ? `${fmt(1 / psr.P, 1)} FLASHES/s` : `${f.bpm} BPM`;
  // Telefon (projekt autora, 29.11.2026): „AMBIENT • 84 BPM • 0.71 s”, okres przygaszony.
  $("psrLine").innerHTML = `<span class="m-only">${g.label.toUpperCase()}${g.silent ? "" : `<i>•</i>${tempo}`}<i>•</i><span class="per">${f.per}</span></span>`
    + `<span class="d-only">${g.label.toUpperCase()}${g.silent ? "" : ` · ${dTempo}`} · ${f.per}</span>`; // z okresem jak na makiecie autora (6.12.2026)
}

// Historia słuchanych pulsarów: przycisk „poprzedni” w karcie na telefonie cofa się po niej (jak w odtwarzaczach).
const psrBack = [];
function selectPulsar(p, manual = false, back = false) {
  if (p !== psr && !back) { psrBack.push(psr); if (psrBack.length > 30) psrBack.shift(); }
  if (manual && autoPulsar) disableAutoPulsar();
  if (manual && shuffleOn) { shuffleOn = false; updatePlayMode(); } // ręczna zmiana stacji wyłącza Shuffle i Auto (autor, 26.11.2026)
  psr = p;
  renderCard();
  applyPulsarAudio();
  syncPsrUrl();
  if (typeof mediaSync === "function") mediaSync();
}
// Link do stacji (autor, 7.12.2026): ?psr=B2106 (albo B2106+44, Vela, Terzan 5) wybiera stację przy wejściu. Adres w pasku
// zmienia się razem ze stacją, bez przeładowania i bez wpisów w historii, żeby dało się go po prostu skopiować i wysłać.
const psrKey = (s) => String(s).toLowerCase().replace(/[\s+\-−]/g, "").replace(/^psr/, "");
function psrFromUrl() {
  const q = psrKey(new URLSearchParams(location.search).get("psr") || "");
  return q ? PULSARS.find((p) => [p.id, p.short, p.name].some((x) => psrKey(x) === q)) || null : null;
}
function syncPsrUrl() {
  try {
    const u = new URL(location.href);
    if (u.searchParams.get("psr") === psr.id) return;
    u.searchParams.set("psr", psr.id);
    history.replaceState(history.state, "", u);
  } catch (e) {}
}
function refreshAutoPulsar() {
  if (!autoPulsar || !autoLocation) return;
  const best = highestPulsarAboveHorizon(autoLocation);
  if (!best) {
    $("autoStatus").textContent = `${autoLocationNote} None of the pulsars is above the horizon right now; keeping your choice.`; updateAutoButton();
    return;
  }
  if (best.pulsar !== psr) selectPulsar(best.pulsar);
  $("autoStatus").textContent = `${autoLocationNote} Highest above the horizon: ${best.pulsar.short} (${fmt(best.altitude, 0)}°).`; updateAutoButton();
}
function updateAutoButton() {
  for (const button of [$("mAuto")]) {
    button.classList.toggle("on", autoPulsar);
    button.setAttribute("aria-pressed", String(autoPulsar));
    button.title = autoPulsar ? $("autoStatus").textContent : "Pick the pulsar highest above you";
  }
  updatePlayMode();
}
// Shuffle (pomysł autora 18.11.2026, menu 26.11.2026): co 3 minuty grania inny pulsar, przejście jak przy zmianie stacji (3 s).
// Wyklucza się z Auto; ręczny wybór pulsara wyłącza oba. Pod ?dev co 30 s, żeby dało się sprawdzić.
const SHUFFLE_S = () => (devMode ? 30 : 180);
let shuffleOn = false, shuffleLeft = 180, shufflePending = false; // pending: Shuffle włączony w czasie Stop, Play zacznie od losowego (jak w Spotify, autor 30.11.2026)
const shuffleRecent = [];
function shuffleNext() {
  shuffleRecent.push(psr); if (shuffleRecent.length > 4) shuffleRecent.shift();
  let pool = PULSARS.filter((p) => p !== psr && !GENRES[p.genre].silent && !shuffleRecent.includes(p));
  if (!pool.length) pool = PULSARS.filter((p) => p !== psr && !GENRES[p.genre].silent);
  selectPulsar(pool[Math.floor(Math.random() * pool.length)]);
}
function setPlayMode(m) { // "shuffle" | "auto" | null
  shuffleOn = m === "shuffle"; shuffleLeft = SHUFFLE_S(); shufflePending = shuffleOn && !playing;
  if (m === "auto") { if (!autoPulsar) enableAutoPulsar(); } else if (autoPulsar) disableAutoPulsar();
  updatePlayMode();
}
function updatePlayMode() {
  const sb = $("shuffleBtn"), ab = $("autoBtn");
  if (!sb || !ab) return;
  sb.setAttribute("aria-pressed", String(shuffleOn)); $("mShuffle").setAttribute("aria-pressed", String(shuffleOn));
  ab.setAttribute("aria-pressed", String(autoPulsar));
  ab.title = autoPulsar ? "Auto · " + $("autoStatus").textContent : "Auto · highest pulsar in your sky";
  if (typeof syncNowPlaying === "function") syncNowPlaying(); // karta na telefonie (js/nowplaying.js, ładowany później)
}
setInterval(() => { if (shuffleOn && playing && --shuffleLeft <= 0) { shuffleLeft = SHUFFLE_S(); shuffleNext(); } }, 1000);
function disableAutoPulsar() {
  autoPulsar = false;
  locationRequest++;
  autoLocation = null;
  autoLocationNote = "";
  updateAutoButton();
  $("autoStatus").textContent = "Auto choice off.";
}
function enableAutoPulsar() {
  autoPulsar = true;
  autoLocation = DEFAULT_LOCATION;
  autoLocationNote = "Using Szczecin as a fallback location.";
  updateAutoButton();
  refreshAutoPulsar();
  const request = ++locationRequest;
  if (!navigator.geolocation) {
    autoLocationNote = "Geolocation is unavailable. Using Szczecin.";
    refreshAutoPulsar();
    return;
  }
  $("autoStatus").textContent = "Asking for your location; using Szczecin for now.";
  navigator.geolocation.getCurrentPosition((position) => {
    if (!autoPulsar || request !== locationRequest) return;
    const { latitude, longitude } = position.coords;
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      autoLocationNote = "The location received is invalid; using Szczecin.";
    } else {
      autoLocation = { lat: latitude, lon: longitude };
      autoLocationNote = "Using your location.";
    }
    refreshAutoPulsar();
  }, (error) => {
    if (!autoPulsar || request !== locationRequest) return;
    const reason = error.code === error.PERMISSION_DENIED
      ? "Location permission denied."
      : error.code === error.TIMEOUT
        ? "Location request timed out."
        : "Location is unavailable.";
    autoLocation = DEFAULT_LOCATION;
    autoLocationNote = `${reason} Using Szczecin.`;
    refreshAutoPulsar();
  }, { enableHighAccuracy: false, maximumAge: 600000, timeout: 10000 });
}
