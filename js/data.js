// ---------- Dane NOAA: pobieranie, nagranie, stan Live ----------
// ---------- Dane ----------
const SWPC = "https://services.swpc.noaa.gov";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const map = (x, a, b, c, d) => c + (d - c) * clamp((x - a) / (b - a), 0, 1);
const lerp = (a, b, t) => a + (b - a) * t;
const $ = (id) => document.getElementById(id);

const target = { wind: 420, dens: 4, bz: 0, by: 0, kp: 2, xray: null };
const cur = { ...target };
let windTail = [], mode = "live", liveOK = false, lastLive = null, lastOkAt = 0, replayIdx = 0, xrayTag = null, modeRequest = 0;

function xrayClass(flux) {
  if (!(flux > 0)) return { letter: "–", level: 0 };
  const classes = [["A", 1e-8], ["B", 1e-7], ["C", 1e-6], ["M", 1e-5], ["X", 1e-4]];
  let c = classes[0];
  for (const k of classes) if (flux >= k[1]) c = k;
  const n = flux / c[1];
  return { letter: c[0] + (n >= 10 ? Math.round(n) : n.toFixed(1)), level: classes.indexOf(c) };
}

// Nowy rozbłysk: ostatni odczyt ma klasę od C wzwyż i wyższą niż wszystko z poprzednich 3 godzin.
// Okno, a nie maksimum z całej sesji, żeby po jednym M radio nie czekało na X; tło klasy C nie uderza.
const FLARE_WINDOW_MS = 3 * 3600 * 1000;
function newFlareLevel(rows) {
  const last = rows[rows.length - 1], level = xrayClass(last.flux).level;
  const from = Date.parse(last.time_tag) - FLARE_WINDOW_MS;
  const before = rows.slice(0, -1).filter((r) => Date.parse(r.time_tag) >= from);
  return level >= 2 && before.every((r) => xrayClass(r.flux).level < level) ? level : 0;
}

// Ostatnie 3 godziny z NOAA po 3 minuty: z nich powstają pierwsze fale.
function liveHistory(windRows, magRows, xrayRows, kp) {
  const minute = (r) => r.time_tag.slice(0, 16);
  const bz = new Map(magRows.filter((r) => r.active && r.bz_gsm != null).map((r) => [minute(r), Number(r.bz_gsm)]));
  const xr = new Map(xrayRows.map((r) => [minute(r), xrayClass(r.flux).level]));
  const rows = windRows.filter((r) => r.active && r.proton_speed != null).slice(0, 180).reverse(), out = [];
  for (let i = 0; i + 3 <= rows.length; i += 3) {
    const part = rows.slice(i, i + 3), peak = Math.max(...part.map((r) => xr.get(minute(r)) || 0));
    out.push({ wind: Number(part[0].proton_speed), dens: Number(part[0].proton_density ?? 4), bz: bz.get(minute(part[0])) ?? 0, kp: kp ?? 2, flare: peak >= 3 ? peak : 0 });
  }
  return out;
}

async function getJSON(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}
const newestActive = (rows, key) => rows.find((r) => r.active && r[key] != null) || rows.find((r) => r[key] != null);

// Sonda, z której NOAA bierze dane (pole source przy active: true); NOAA sama przełącza się między sondami.
const CRAFT = { SOLAR1: "SOLAR-1", DSCOVR: "DSCOVR", ACE: "ACE", IMAP: "IMAP" };
const craftName = (s) => s ? CRAFT[s] || s : "";
let packetAt = 0, packetChanged = new Set();
async function fetchLive() {
  try {
    const [wind, mag, kp, xr] = await Promise.allSettled([
      getJSON(SWPC + "/json/rtsw/rtsw_wind_1m.json"),
      getJSON(SWPC + "/json/rtsw/rtsw_mag_1m.json"),
      getJSON(SWPC + "/products/noaa-planetary-k-index.json"),
      getJSON(SWPC + "/json/goes/primary/xrays-6-hour.json"),
    ]);
    if (wind.status !== "fulfilled" || mag.status !== "fulfilled") throw new Error("brak RTSW");
    const w = newestActive(wind.value, "proton_speed");
    const m = newestActive(mag.value, "bz_gsm");
    const out = { wind: Number(w.proton_speed), dens: Number(w.proton_density ?? 4), bz: Number(m.bz_gsm), by: Number(m.by_gsm) || 0, temp: Number(w.proton_temperature), bt: Number(m.bt), time: new Date(w.time_tag + "Z"), src: craftName(w.source) };
    if (kp.status === "fulfilled") { const last = kp.value[kp.value.length - 1]; out.kp = Number(last.Kp ?? last[1]); }
    if (xr.status === "fulfilled") {
      const long = xr.value.filter((r) => r.energy === "0.1-0.8nm" && r.flux > 0);
      if (long.length) {
        const last = long[long.length - 1];
        out.xray = Number(last.flux); out.xrayTag = last.time_tag; out.flareLevel = newFlareLevel(long);
      }
    }
    if (lastLive && out.time > lastLive.time) {
      packetAt = Date.now(); // nowa minuta pomiaru, nie pierwszy odczyt
      // Które pomiary się zmieniły: ich wartości w panelu danych zaświecą na żółto.
      const p = lastLive, ch = (a, b) => Number.isFinite(a) && a !== b;
      packetChanged = new Set([
        ch(out.wind, p.wind) && "wind", ch(out.dens, p.dens) && "dens", ch(out.temp, p.temp) && "temp",
        (ch(out.bz, p.bz) || ch(out.by, p.by) || ch(out.bt, p.bt)) && "mag", ch(out.kp, p.kp) && "kp",
        out.xray && p.xray && xrayClass(out.xray).letter !== xrayClass(p.xray).letter && "flare",
      ].filter(Boolean));
    }
    liveOK = true; lastLive = out; lastOkAt = Date.now();
    const tail = wind.value.filter((r) => r.active && r.proton_speed != null).slice(0, 17).reverse().map((r) => Number(r.proton_speed));
    if (tail.length === 17) windTail = tail;
    densTail = wind.value.filter((r) => r.active && r.proton_density != null).slice(0, 31).reverse().map((r) => Number(r.proton_density));
    if (!WAVES.seeded) {
      const long = xr.status === "fulfilled" ? xr.value.filter((r) => r.energy === "0.1-0.8nm" && r.flux > 0) : [];
      seedWaves(liveHistory(wind.value, mag.value, long, out.kp));
    }
    return out;
  } catch (e) { liveOK = false; return null; }
}

function applyLive(d) {
  target.wind = d.wind; target.dens = d.dens; target.bz = d.bz; target.by = d.by ?? 0;
  if (Number.isFinite(d.kp)) target.kp = d.kp;
  if (d.xray) {
    target.xray = d.xray;
    // Nie przy pierwszym odczycie i nie dwa razy z tego samego wiersza.
    if (xrayTag && d.xrayTag !== xrayTag && d.flareLevel) triggerFlare(d.flareLevel);
    xrayTag = d.xrayTag;
  }
}

// Nagranie gra w trybie Replay (dev), gdy danych na żywo nigdy nie było albo nie ma ich od 10 minut.
const STALE_MS = 10 * 60 * 1000;
function onRecording() {
  return mode === "replay" || (mode === "live" && (!lastLive || (lastOkAt > 0 && !liveOK && Date.now() - lastOkAt > STALE_MS)));
}
function setStatus() {
  const s = $("status");
  const hh = (d) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (mode === "live" && liveOK && lastLive) s.textContent = `Live · NOAA, ${lastLive.src || "L1 spacecraft"} at L1 · measured ${hh(lastLive.time)}`;
  else if (mode === "live" && lastLive && !onRecording()) s.innerHTML = `<span class="err">No new NOAA data.</span> Holding the ${hh(lastLive.time)} reading.`;
  else if (mode === "live") s.innerHTML = `<span class="err">Can't reach NOAA.</span> Playing the 18 Oct 2026 recording.`;
  else if (mode === "replay") s.textContent = "Recording from 18 Oct 2026, 3 hours in 3 minutes";
  else if (mode === "storm") s.textContent = "Geomagnetic storm simulation (made-up data)";
  else s.textContent = "Manual control";
  // Stan danych widać w znaku obok nazwy; pełne zdanie zostaje dla czytnika ekranu i w podpowiedzi ikony trybu (dev).
  $("modeBtn").title = s.textContent;
  let cls = "", text, more = "", time = "", tip;
  if (mode === "live" && !onRecording() && liveOK && lastLive) {
    const craft = lastLive.src || "NOAA";
    cls = "on"; text = "Live · " + craft; more = " at L1"; time = hh(lastLive.time);
    tip = `Real-time NOAA data from ${lastLive.src ? "the " + craft + " spacecraft" : "the spacecraft"} at L1, 1.5 million km towards the Sun. New every minute; last measured at ${hh(lastLive.time)} (${lastLive.time.toISOString().slice(11, 16)} UTC).`;
  } else if (mode === "live" && !onRecording()) {
    text = "Live · waiting for NOAA"; time = hh(lastLive.time);
    tip = `No new NOAA data since ${hh(lastLive.time)}. Holding that reading and trying again every minute.`;
  } else if (onRecording()) {
    text = "Recording · 18 Oct 2026";
    tip = mode === "live" ? "No live NOAA data right now, so this is a real recording from 18 Oct 2026. Live data comes back on its own." : "A real recording from 18 Oct 2026.";
  } else if (mode === "storm") { text = "Simulation"; tip = "Made-up storm data (dev)."; }
  else { text = "Manual"; tip = "Manual control (dev)."; }
  const lb = $("livebar");
  lb.className = "livebar " + cls; $("lbText").textContent = text; $("lbMore").textContent = more;
  lb.dataset.pre = cls === "on" ? "measured" : time ? "last" : ""; lb.dataset.time = time;
  tickLive();
  if (lb.dataset.tip !== undefined) lb.dataset.tip = tip; else lb.title = tip;
}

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
}
setInterval(tickLive, 1000);

let liveTimer = null;
async function enterMode(m) {
  const request = ++modeRequest;
  mode = m;
  document.querySelectorAll("#modes button").forEach((b) => b.classList.toggle("on", b.dataset.mode === m));
  showMode();
  clearInterval(liveTimer);
  if (m === "live") {
    const d = await fetchLive();
    if (request !== modeRequest || mode !== m) return; // w czasie pobierania wybrano coś innego
    if (d || lastLive) applyLive(d || lastLive); else { replayIdx = SNAP.wind.length - 1; seedWaves(snapHistory()); }
    liveTimer = setInterval(async () => { const d = await fetchLive(); if (d && mode === "live") applyLive(d); setStatus(); }, 60000);
  }
  if (m === "storm") {
    Object.assign(target, { wind: 780, dens: 18, bz: -18, by: -9, kp: 7.67 });
    setTimeout(() => mode === "storm" && triggerFlare(4), 2500);
  }
  syncSliders(); setStatus();
}

let snapTick = 0;
setInterval(() => {
  if (onRecording()) {
    // Replay (dev): minuta nagrania na sekundę. Zastępstwo za Live: minuta na minutę, jak prawdziwe dane.
    if (mode === "replay" || ++snapTick % 60 === 0) replayIdx = (replayIdx + 1) % SNAP.wind.length;
    const i = replayIdx, j = Math.round((i / SNAP.wind.length) * (SNAP.bz.length - 1));
    target.wind = SNAP.wind[i]; target.dens = SNAP.dens[i]; target.bz = SNAP.bz[j]; target.by = 0; target.kp = SNAP.kp; // w nagraniu nie ma By: środek
  }
}, 1000);
