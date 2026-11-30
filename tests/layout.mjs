// Porównanie wyglądu przed i po przebudowie kodu (bez dźwięku). Zapisuje obliczone style i położenie każdego elementu
// na komputerze (1440×900) i telefonie (402×874), na mapie, na obrazie i z otwartymi danymi; NOAA odcięte, losowanie stałe.
//   node tests/layout.mjs zapisz przed.json       (przed zmianą)
//   node tests/layout.mjs porownaj przed.json     (po zmianie: wypisuje różnice)
// Ruchome rzeczy (animacje, kropka pulsara) są zatrzymane albo pominięte. Zostaje ok. 1 jednostki RGB różnicy w kolorze wiatru
// na telefonie (płynne przejście koloru), to nie jest zmiana.
import { chromium } from "playwright";
import http from "node:http"; import { readFile } from "node:fs/promises"; import { join, extname } from "node:path";
import { fileURLToPath } from "node:url"; import { dirname } from "node:path"; import fs from "node:fs";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const [cmd, file] = process.argv.slice(2);
if (!["zapisz", "porownaj"].includes(cmd) || !file) { console.log("node tests/layout.mjs zapisz|porownaj plik.json"); process.exit(1); }
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".m4a": "audio/mp4" };
const srv = http.createServer(async (q, r) => { const u = decodeURIComponent(q.url.split("?")[0]); try { const b = await readFile(join(root, u === "/" ? "index.html" : u)); r.writeHead(200, { "content-type": types[extname(u)] || "text/html" }); r.end(b); } catch { r.writeHead(404); r.end(); } }).listen(0);
const port = srv.address().port;
const b = await chromium.launch({ args: ["--mute-audio"] });
const res = {};
const PROPS = ["display","position","left","top","width","height","color","background-color","background-image","font-family","font-size","font-weight","line-height","letter-spacing","border-radius","border-top-color","border-top-width","box-shadow","opacity","visibility","transform","padding-left","padding-top","margin-left","margin-top","gap","z-index","backdrop-filter","order","flex-grow","flex-basis","text-shadow"];
for (const [name, vw, vh] of [["desk", 1440, 900], ["mob", 402, 874]]) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh } });
  await ctx.addInitScript(() => { try { localStorage.setItem("pfm.seen", "1"); } catch (e) {} Math.random = (() => { let s = 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); });
  await ctx.route(/swpc\.noaa\.gov/, (r) => r.abort());
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(1500);
  for (const view of ["map", "visual", "data"]) {
    if (view === "visual") await p.evaluate(() => closeSheet());
    if (view === "data") await p.evaluate(() => { setDataOn(true); toggleInfoPop(true); });
    await p.waitForTimeout(700);
    await p.evaluate(() => document.getAnimations().forEach((a) => { a.pause(); a.currentTime = 0; }));
    res[`${name}-${view}`] = await p.evaluate((PROPS) => [...document.querySelectorAll("body *:not(script)")].map((el, i) => {
      const cs = getComputedStyle(el), r = el.getBoundingClientRect();
      const o = { k: `${i}:${el.tagName}#${el.id}.${el.className?.baseVal ?? el.className}`, r: [r.x, r.y, r.width, r.height].map(Math.round).join(",") };
      for (const k of PROPS) o[k] = cs.getPropertyValue(k);
      for (const ps of ["::before", "::after"]) { const c = getComputedStyle(el, ps); if (c.content !== "none") o[ps] = PROPS.map((k) => c.getPropertyValue(k)).join("|"); }
      return o;
    }), PROPS);
  }
  res[`${name}-errs`] = errs;
  // Wczytane pliki i odcisk narysowanego nieba: zgubiony skrypt (np. data/sky.js) nie zmienia stylów, ale zmienia obraz na płótnie.
  res[`${name}-pliki`] = await p.evaluate(async () => {
    await new Promise((r) => setTimeout(r, 300)); openSheet(); await new Promise((r) => setTimeout(r, 500));
    const sky = document.getElementById("sky").toDataURL(), h = [...sky].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 0);
    return [...document.querySelectorAll("script[src], link[rel=stylesheet]")].map((e) => ({ k: (e.src || e.href).split("?")[0].replace(location.origin, "") }))
      .concat([{ k: "niebo", hash: String(h) }]);
  });
  await ctx.close();
}
await b.close(); srv.close();
if (cmd === "zapisz") { fs.writeFileSync(file, JSON.stringify(res)); console.log("zapisane:", Object.keys(res).map((k) => k + " " + res[k].length).join(", ")); }
else {
  const a = JSON.parse(fs.readFileSync(file)), b = res;
  let n = 0;
  for (const k of Object.keys(a)) {
    if (k.endsWith("errs")) { if (b[k].length) console.log(k, b[k]); continue; }
    if (k.endsWith("pliki")) { // pliki: tylko brakujące (po podziale może ich być więcej); niebo: ten sam obraz
      const has = new Set(b[k].map((x) => x.k));
      for (const x of a[k]) if (x.k !== "niebo" && !has.has(x.k)) { n++; console.log(k, "brak pliku", x.k); }
      const ha = a[k].find((x) => x.k === "niebo")?.hash, hb = b[k].find((x) => x.k === "niebo")?.hash;
      if (ha !== hb) { n++; console.log(k, "niebo na mapie narysowane inaczej"); }
      continue;
    }
    if (a[k].length !== b[k].length) { console.log(k, "liczba elementów", a[k].length, b[k].length); }
    a[k].forEach((x, i) => { if (/psrDot|coverDot/.test(x.k)) return; const y = b[k][i] || {}; for (const p in x) if (x[p] !== y[p] && n++ < 40) console.log(k, x.k, p, String(JSON.stringify(x[p])).slice(0, 90), "→", String(JSON.stringify(y[p])).slice(0, 90)); });
  }
  console.log("różnic:", n);
}

