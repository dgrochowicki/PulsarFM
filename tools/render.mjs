// Renderowanie filmu bez okna i bez głośników (pomysł autora, 4.12.2026: nagrania na kanał YouTube).
//
//   node tools/render.mjs --psr B0329 --min 1  → folder renders/B0329-marble-<data>/ z plikami:
//     B0329-marble.webm (film do wgrania), B0329-marble.wav (sam dźwięk), opis.txt (tytuł i opis na YouTube),
//     miniatura.jpg (klatka na miniaturkę)
//   opcje: --fps 30  --size 1920x1080  --style marble  --out renders  --thumb 20 (sekunda miniaturki)  --site adres
//
// Jak to działa:
// 1. Ta sama aplikacja w niewidocznej przeglądarce (Google Chrome bez okna; Chromium z Playwrighta nie dekoduje próbek m4a).
// 2. Dźwięk „bez pośpiechu”: silnik gra do Tone.OfflineContext, więc komputer liczy tyle, ile potrzebuje, i żadne
//    spóźnienie nie zamieni się w trzask. Wynik: WAV 48 kHz.
// 3. Obraz klatka po klatce w sztucznym czasie: zdarzenia, które silnik wysyła do obrazu (Tone.Draw: bit, błysk, nuta,
//    akord), są zapisane w czasie liczenia dźwięku i odtwarzane dokładnie w swoich chwilach, więc obraz idzie równo z muzyką.
// 4. ffmpeg z Playwrighta koduje obraz do VP9. Nie ma w nim kodera dźwięku, więc gotowy dźwięk przechodzi przez
//    MediaRecorder (Opus) w tej samej przeglądarce; samo odtwarzanie gotowego pliku nie obciąża komputera.
// 5. Sklejenie w WebM (VP9 + Opus), który YouTube przyjmuje.
// Dane: z NOAA na żywo w chwili startu (bez sieci: zapis z 18.10), zamrożone na czas nagrania.
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { spawn, spawnSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const PSR = arg("psr", "B0329"), MIN = parseFloat(arg("min", "1")), FPS = parseInt(arg("fps", "30"), 10), STYLE = arg("style", "marble");
const [VW, VH] = arg("size", "1920x1080").split("x").map(Number);
const OUT = path.resolve(arg("out", path.join(ROOT, "renders")));
const DUR = Math.round(MIN * 60);
const AUDIO_ONLY = process.argv.includes("--audio-only"), MUTE = arg("mute", "").split(",").filter(Boolean); // do szukania stuków: sam WAV, wybrane warstwy wyciszone
const LUFS = arg("lufs", "-14"); // głośność całego nagrania jak w YouTube (−14 LUFS); --lufs off = surowy wynik silnika
const KEEP = parseInt(arg("keep", "0"), 10); // co która klatka zapisać jako JPEG do podglądu (0 = żadna)
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const DIR = path.join(OUT, `${PSR}-${STYLE}-${stamp}`), base = path.join(DIR, `${PSR}-${STYLE}`);
fs.mkdirSync(DIR, { recursive: true });
const SITE = arg("site", "dgrochowicki.github.io/PulsarFM"); // po zakupie domeny: psrfm.com
const THUMB = parseFloat(arg("thumb", String(Math.min(20, DUR / 3)))); // od tej sekundy miniaturka czeka na bit albo błysk

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const dir = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const hit = fs.existsSync(dir) && fs.readdirSync(dir).filter((d) => d.startsWith("ffmpeg-")).sort().reverse()
    .map((d) => path.join(dir, d, "ffmpeg-mac")).find((f) => fs.existsSync(f));
  if (!hit) throw new Error("Brak ffmpeg (ustaw FFMPEG=ścieżka albo zainstaluj Playwright).");
  return hit;
}
const FF = findFfmpeg();
// ffmpeg z koderem Opus (systemowy, np. w chmurze GitHuba): dźwięk do filmu wprost z WAV. ffmpeg z Playwrighta go nie ma,
// wtedy Opus przez MediaRecorder w przeglądarce (trwa tyle, ile film).
const FF_OPUS = /libopus/.test(spawnSync(FF, ["-hide_banner", "-encoders"], { encoding: "utf8" }).stdout || "");
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// Serwer plików aplikacji.
const types = { js: "text/javascript", css: "text/css", html: "text/html", json: "application/json", svg: "image/svg+xml", m4a: "audio/mp4", png: "image/png" };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[u.split(".").pop()] || "application/octet-stream" }); r.end(d); });
}).listen(0);
const PORT = srv.address().port;

// --cpu: WebGL liczony na procesorze (SwiftShader): wolniej, ale bez błędów karty graficznej.
const gpuArgs = process.argv.includes("--cpu") || process.platform === "linux" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [];
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", ...gpuArgs] });
const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("BŁĄD STRONY:", e.message));
// --seed N: powtarzalne losowanie (ten sam utwór przy tych samych danych), np. do porównań.
const SEED = parseInt(arg("seed", "0"), 10);
if (SEED) await page.addInitScript((seed) => { let x = seed >>> 0; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }, SEED);
await page.addInitScript(() => {
  localStorage.setItem("pfm.seen", "1");
  // Tone.Transport, Tone.Draw i Tone.Destination są w Tone 14 przypięte do pierwszego kontekstu. Pośrednik podaje te
  // z bieżącego kontekstu (offline), a Tone.Draw w czasie nagrania zapisuje zdarzenia obrazu zamiast je wykonywać.
  window.__events = []; window.__rec = false;
  const recDraw = { schedule(fn, t) { window.__events.push([t, fn]); return this; }, cancel() { return this; } };
  let real = null, proxy = null;
  Object.defineProperty(window, "Tone", {
    configurable: true,
    get: () => proxy,
    set(v) {
      real = v;
      proxy = new Proxy(v, { get(t, k) {
        if (k === "Transport") return t.getContext().transport;
        if (k === "Draw") return window.__rec ? recDraw : t.getContext().draw;
        if (k === "Destination") return t.getContext().destination;
        if (k === "context") return t.getContext();
        if (k === "start" && window.__rec) return async () => {};
        return Reflect.get(t, k);
      } });
    },
  });
});
await page.goto(`http://localhost:${PORT}/`);
// Czekamy na dane z NOAA (do 20 s), potem zamrażamy je na czas nagrania.
await page.waitForFunction(() => typeof mode !== "undefined" && (mode === "live" || onRecording()), null, { timeout: 20000 }).catch(() => {});
const info = await page.evaluate(([id, style]) => {
  window.applyLive = () => {}; // dane stoją: obraz i dźwięk liczone z tego samego pomiaru
  window.frame = () => {};     // pętla klatek aplikacji stoi, klatki rysuje render
  const p = PULSARS.find((x) => x.id === id);
  if (!p) throw new Error("Nie ma pulsara " + id);
  selectPulsar(p);
  vis.style = style;
  const live = mode === "live" && liveOK && lastLive, g = GENRES[p.genre], f = psrFacts(p);
  return {
    name: p.name, title: psrTitle(p), aka: p.name.includes(p.short) ? "" : p.name, desc: p.desc, genre: g.label,
    tempo: g.flashes ? `flashes ${fmt(1 / p.P, 1)} times a second` : `${f.bpm} BPM, one beat per flash`,
    per: f.per, dist: lightYears(p.dist), live: !!live, mode,
    time: live ? lastLive.time.toISOString() : null, craft: live ? lastLive.src : "",
    wind: target.wind, dens: target.dens, bz: target.bz, kp: target.kp, xray: live && target.xray ? xrayClass(target.xray).letter : "",
  };
}, [PSR, STYLE]);
log(`${info.name}, ${STYLE}, ${DUR} s, ${VW}×${VH} ${FPS} kl./s; dane: ${info.live ? "na żywo" : "zapis z 18.10"}, wiatr ${Math.round(info.wind)} km/s`);

// Opis na YouTube: tylko to, co naprawdę zmierzono w chwili nagrania (dane stoją przez całe nagranie).
function description(i) {
  const n = (v, d = 0) => v.toFixed(d).replace("-", "−");
  const when = i.live ? `${i.time.slice(0, 10)} ${i.time.slice(11, 16)} UTC` : "";
  const bz = i.bz < -2 ? "southward, the music turns darker" : i.bz > 0 ? "northward" : "near zero";
  const tags = ["#pulsar", "#spaceweather", "#" + i.genre.toLowerCase().replace(/[^a-z]/g, ""), "#generativemusic", "#spacemusic"];
  return [
    `${i.title} · ${i.genre} | music played by the Sun and a pulsar`,
    "",
    "----- opis -----",
    "",
    `${i.title}${i.aka ? ` (${i.aka})` : ""} plays ${i.genre}: ${i.tempo}. It turns once every ${i.per}, ${i.dist} from us.`,
    i.desc,
    "",
    i.live ? `Space weather during this recording (${when}, measured by ${i.craft || "the NOAA spacecraft"} at L1, 1.5 million km towards the Sun):`
      : "Space weather in this recording: NOAA measurements recorded on 18 October 2026.",
    `• Solar wind: ${n(i.wind)} km/s, ${n(i.dens, 1)} protons/cm³`,
    `• Magnetic field Bz: ${n(i.bz, 1)} nT (${bz})`,
    `• Kp index: ${n(i.kp, 1)}`,
    ...(i.xray ? [`• Solar X-rays: class ${i.xray}`] : []),
    "",
    "The solar wind writes the melody, its density sets how much is going on, and the magnetic field sets the mood. Nothing is pre-composed and nothing is AI-generated: the music follows rules, and the data is real, from NOAA and the ATNF Pulsar Catalogue.",
    "",
    `Pick your own pulsar and listen live: ${SITE}`,
    "",
    tags.join(" "),
    "",
  ].join("\n");
}
fs.writeFileSync(path.join(DIR, "opis.txt"), description(info));

// ---------- 1. Dźwięk offline ----------
log("dźwięk: liczenie…");
const audio = await page.evaluate(async ([dur, mute, lufs]) => {
  window.__rec = true;
  const ctx = new Tone.OfflineContext(2, dur, 48000);
  Tone.setContext(ctx);
  await initAudio();
  await Tone.loaded();
  stepCount = 0; schedulePulse(); A.master.volume.value = 0; playing = true;
  for (const [key, name, node] of layerEntries()) if (mute.includes(name)) node.output.volume.value = -Infinity;
  Tone.Transport.start(0);
  const t0 = performance.now();
  const buf = (await ctx.render()).get();
  window.__rec = false;
  window.__events.sort((a, b) => a[0] - b[0]);
  // Przeplecione próbki 16-bit do pobrania kawałkami (WAV) i do odtworzenia przez MediaRecorder (Opus).
  window.__buf = buf;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = new Int16Array(L.length * 2);
  const loud = { before: loudness(L, R) };
  if (lufs !== "off" && Number.isFinite(loud.before)) { gainLimit(L, R, Math.pow(10, (parseFloat(lufs) - loud.before) / 20)); loud.after = loudness(L, R); }
  let peak = 0;
  for (let i = 0; i < L.length; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    pcm[2 * i] = l * 32767; pcm[2 * i + 1] = r * 32767;
  }
  window.__pcm = new Uint8Array(pcm.buffer);
  return { bytes: window.__pcm.length, secs: (performance.now() - t0) / 1000, events: window.__events.length, peak, loud };

  // Głośność wg ITU-R BS.1770 (LUFS): filtr K (półka + górnoprzepustowy, współczynniki dla 48 kHz), bloki 400 ms co 100 ms, bramki −70 i −10 LU.
  function loudness(L, R) {
    const ms = [L, R].map((x) => {
      const y = new Float32Array(x.length); let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0;
      for (let i = 0; i < x.length; i++) {
        const v = 1.53512485958697 * x[i] - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2;
        a2 = a1; a1 = x[i]; b2 = b1; b1 = v;
        const w = v - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2;
        c2 = c1; c1 = v; d2 = d1; d1 = w; y[i] = w * w;
      }
      return y;
    });
    const blk = 19200, hop = 4800, z = [];
    for (let s = 0; s + blk <= L.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += ms[0][i] + ms[1][i]; z.push(e / blk); }
    const lk = (e) => -0.691 + 10 * Math.log10(e), mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    const g1 = z.filter((e) => lk(e) > -70); if (!g1.length) return -Infinity;
    const g2 = g1.filter((e) => lk(e) > lk(mean(g1)) - 10);
    return lk(mean(g2));
  }
  // Wzmocnienie i ogranicznik z wyprzedzeniem 5 ms (szczyt −1 dBFS), wspólny dla obu kanałów, powrót 150 ms.
  function gainLimit(L, R, gain) {
    const n = L.length, W = 240, ceil = Math.pow(10, -1 / 20), need = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * gain; need[i] = p > ceil ? ceil / p : 1; }
    const mn = new Float32Array(n), q = []; // minimum z okna [i, i+W) (kolejka monotoniczna)
    for (let i = n - 1; i >= 0; i--) {
      while (q.length && need[q[q.length - 1]] >= need[i]) q.pop();
      q.push(i); if (q[0] >= i + W) q.shift();
      mn[i] = need[q[0]];
    }
    const rel = Math.exp(-1 / (0.15 * 48000)); let sum = 0, g = 1;
    for (let i = 0; i < n; i++) {
      sum += mn[i] - (i >= W ? mn[i - W] : 1); // średnia krocząca minimum: obwiednia schodzi płynnie przed szczytem
      const target = Math.min(mn[i], (sum + W) / W);
      g = target < g ? target : target + (g - target) * rel;
      L[i] *= gain * g; R[i] *= gain * g;
    }
  }
}, [DUR, MUTE, LUFS]);
log(`dźwięk: ${audio.secs.toFixed(1)} s liczenia, szczyt ${(20 * Math.log10(audio.peak || 1e-9)).toFixed(1)} dBFS, głośność ${audio.loud.before.toFixed(1)}${audio.loud.after != null ? " → " + audio.loud.after.toFixed(1) : ""} LUFS, ${audio.events} zdarzeń obrazu`);

async function pull(name, total) {
  const parts = [];
  for (let off = 0; off < total; off += 4 << 20) {
    const b64 = await page.evaluate(([n, o]) => {
      const a = window[n].subarray(o, o + (4 << 20)); let s = "";
      for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
      return btoa(s);
    }, [name, off]);
    parts.push(Buffer.from(b64, "base64"));
  }
  return Buffer.concat(parts);
}
const pcm = await pull("__pcm", audio.bytes);
const hdr = Buffer.alloc(44);
hdr.write("RIFF", 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write("WAVEfmt ", 8); hdr.writeUInt32LE(16, 16);
hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(48000, 24); hdr.writeUInt32LE(48000 * 4, 28);
hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write("data", 36); hdr.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(base + ".wav", Buffer.concat([hdr, pcm]));
log("dźwięk: zapisany", path.basename(base + ".wav"));
if (AUDIO_ONLY) { await browser.close(); srv.close(); process.exit(0); }

// ---------- 2. Opus przez MediaRecorder (w tle, równolegle z obrazem), gdy ffmpeg nie ma kodera Opus ----------
if (!FF_OPUS) await page.evaluate(() => {
  const buf = window.__buf, ac = new AudioContext({ sampleRate: 48000 });
  const b = ac.createBuffer(2, buf.length, 48000);
  b.copyToChannel(buf.getChannelData(0), 0); b.copyToChannel(buf.getChannelData(1), 1);
  const src = ac.createBufferSource(); src.buffer = b;
  const dest = ac.createMediaStreamDestination(); src.connect(dest);
  const rec = new MediaRecorder(dest.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 256000 });
  const chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  window.__opusDone = new Promise((res) => { rec.onstop = async () => { window.__opus = new Uint8Array(await new Blob(chunks).arrayBuffer()); res(window.__opus.length); }; });
  src.onended = () => setTimeout(() => rec.stop(), 300);
  ac.resume().then(() => { rec.start(1000); src.start(); });
});

log(FF_OPUS ? "opus: ffmpeg przy sklejaniu" : "opus: nagrywanie w tle");
// ---------- 3. Obraz klatka po klatce ----------
const vidPath = base + ".video.webm";
const ff = spawn(FF, ["-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "pipe:0",
  "-c:v", "libvpx-vp9", "-crf", "20", "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", "-pix_fmt", "yuv420p", vidPath], { stdio: ["pipe", "inherit", "inherit"] });
let ffDead = false;
const ffDone = new Promise((res) => ff.on("close", (c) => { ffDead = true; res(c); }));
await page.evaluate(([full, th]) => { window.__full = full; window.__thumbAt = th; }, [process.argv.includes("--full"), THUMB]);
await page.evaluate(() => {
  // Karta graficzna w Chrome bez okna rysuje czasem w losowym miejscu kropkę ok. 4×2 px prawie czarną (nie NaN z shadera:
  // strażnik w shaderze jej nie łapie), także przy samym odczycie płótna. Dlatego klatka idzie przez płótno liczone na procesorze
  // (willReadFrequently). Usterka to ciemny obrys prostokąta ok. 6×4 px: piksel dużo ciemniejszy od sąsiadów 9 px w bok
  // i 6 px w pionie (wszystkich czterech) dostaje ich średnią.
  const c2d = document.getElementById("c").getContext("2d");
  const oc = document.createElement("canvas"), o2d = oc.getContext("2d", { willReadFrequently: true });
  window.patchDots = () => {
    const cv = c2d.canvas, w = cv.width, h = cv.height, img = c2d.getImageData(0, 0, w, h), d = img.data, DX = 9, DY = 6;
    if (oc.width !== w || oc.height !== h) { oc.width = w; oc.height = h; }
    const lum = (i) => d[i] + d[i + 1] + d[i + 2];
    let fixed = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = lum(i);
      if (v > 90) continue;
      const l = x >= DX ? x - DX : x + DX, r = x < w - DX ? x + DX : x - DX, u = y >= DY ? y - DY : y + DY, b = y < h - DY ? y + DY : y - DY; // przy brzegu sąsiad z drugiej strony
      const nb = [(y * w + l) * 4, (y * w + r) * 4, (u * w + x) * 4, (b * w + x) * 4];
      if (nb.some((j) => lum(j) < v * 2.5 + 60)) continue;
      for (let k = 0; k < 3; k++) d[i + k] = (d[nb[0] + k] + d[nb[1] + k] + d[nb[2] + k] + d[nb[3] + k]) >> 2;
      fixed++;
    }
    o2d.putImageData(img, 0, 0);
    return oc;
  };
  window.__fake = 0; window.__thumb = null;
  performance.now = () => window.__fake;
  window.__frames = (from, n, fps) => {
    const out = [], dt = 1 / fps, ev = window.__events;
    for (let i = from; i < from + n; i++) {
      const t = i / fps;
      window.__fake = t * 1000;
      while (ev.length && ev[0][0] <= t) { try { ev.shift()[1](); } catch (e) {} }
      stepData();
      vis.hue = lerp(vis.hue, vis.hueTarget, 1 - Math.exp(-dt * 0.6));
      vis.beatT *= Math.exp(-dt * 7);
      vis.pulseT *= Math.exp(-dt * 6);
      vis.flareT *= Math.exp(-dt * (vis.flareLevel >= 4 ? 0.7 : 1.4));
      STYLES[vis.style](dt, t);
      const jpg = patchDots().toDataURL("image/jpeg", 0.95);
      // Miniaturka: pierwsza klatka po sekundzie THUMB tuż po bicie albo błysku (żyłki rozjaśnione), najpóźniej 4 s później.
      if (!window.__thumb && t >= window.__thumbAt && (vis.beatT > 0.5 || vis.pulseT > 0.5 || t >= window.__thumbAt + 4)) window.__thumb = jpg.slice(23);
      out.push(jpg.slice(23));
    }
    return out;
  };
  // --full: pełna rozdzielczość shadera (w aplikacji ok. 960 px dla oszczędności, obraz miękki).
  if (window.__full) window.runShader = (S, dt, speed, set) => { shaderFrame(S, W, H, dt, speed, set); ctx.drawImage(S.c, 0, 0, W, H); };
});
log("obraz: start");
const total = DUR * FPS, BATCH = 8;
let t0 = Date.now();
for (let i = 0; i < total; i += BATCH) {
  const frames = await page.evaluate(([a, n, f]) => window.__frames(a, n, f), [i, Math.min(BATCH, total - i), FPS]);
  if (ffDead) throw new Error("ffmpeg przerwał kodowanie obrazu");
  if (KEEP) frames.forEach((f, j) => { if ((i + j) % KEEP === 0) fs.writeFileSync(`${base}-k${String(i + j).padStart(5, "0")}.jpg`, Buffer.from(f, "base64")); });
  for (const f of frames) if (!ff.stdin.write(Buffer.from(f, "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
  if ((i / BATCH) % 60 === 0) { const done = i + frames.length, rate = done / ((Date.now() - t0) / 1000); log(`obraz: ${done}/${total} klatek, ${rate.toFixed(1)} kl./s, zostało ok. ${Math.round((total - done) / rate)} s`); }
}
ff.stdin.end();
await ffDone;
log("obraz: gotowy");
const thumb = await page.evaluate(() => window.__thumb);
if (thumb) fs.writeFileSync(path.join(DIR, "miniatura.jpg"), Buffer.from(thumb, "base64"));

// ---------- 4. Sklejenie ----------
const mux = (args) => new Promise((res) => spawn(FF, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" }).on("close", res));
if (FF_OPUS) {
  await mux(["-i", vidPath, "-i", base + ".wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "libopus", "-b:a", "256k", "-shortest", base + ".webm"]);
  fs.rmSync(vidPath);
} else {
  const opusLen = await page.evaluate(() => window.__opusDone);
  const opus = await pull("__opus", opusLen);
  const audPath = base + ".audio.webm";
  fs.writeFileSync(audPath, opus);
  await mux(["-i", vidPath, "-i", audPath, "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", base + ".webm"]);
  fs.rmSync(vidPath); fs.rmSync(audPath);
}
log("gotowe:", DIR);
await browser.close(); srv.close();
