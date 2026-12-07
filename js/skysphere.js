// ---------- Mapa na telefonie: niebo od środka (autor, 3.12.2026: „super jest, lecimy”; szkic docs/research/mobile/szkic-niebo-od-srodka.html) ----------
// Płaska mapa całego nieba ściskała na telefonie 360° do 400 px (3× w poziomie). Tu stoimy w środku kuli i widzimy wycinek
// ok. 78° w rzucie stereograficznym (kształty bez zniekształceń). Droga Mleczna z data/sky.js jest teksturą na kuli (WebGL),
// gwiazdy, gwiazdozbiory i strzałki do pulsarów poza kadrem rysuje płótno #sky, a pulsary to te same znaczniki co na płaskiej
// mapie (miganie przez Web Animations). Rysowanie tylko w ruchu: w spoczynku nic nie liczy się co klatkę (Safari grzało komputer).
// Palec obraca niebo z bezwładnością, dwa palce przybliżają. Pulsar gra tylko po stuknięciu: dociąganie i granie tego ze środka
// autor odrzucił 3.12.2026 („nie wiadomo, co się dzieje”). Każda zmiana pulsara (stuknięcie, Next, Shuffle, Auto) to przelot kamery. Z włączonym Auto widać horyzont nad słuchaczem.
// Głębia z prawdziwych odległości (ATNF): bliższe pulsary mają większy znak i przy obracaniu lekko odstają od tła.
// Komputer zostaje przy płaskiej mapie (sizeSky w js/map.js woła sphereSize i wraca do płaskiej, gdy ta zwróci false).
const SPH = { on: false, ready: false, gl: null, U: null, glc: null, cam: { ra: 0, dec: 0, fov: 78, vra: 0, vdec: 0 }, fly: null, shown: null,
  hz: 0, ptrs: new Map(), pinch: null, moved: 0, downAt: 0, lastMove: 0, raf: 0, last: 0, cy: 0, top: 0, bot: 0, draws: 0, arrows: [] };
const sphV = (raH, dec) => { const a = raH * 15 * RAD, d = dec * RAD; return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)]; };
const sphDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sphCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const sphNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const sphEase = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const sphStill = matchMedia("(prefers-reduced-motion: reduce)");
// Komputer (autor, 7.12.2026: „dodaj koło, normalnie już”; od 3.12.2026 próba pod ?kula): niebo od środka także tu, szerszy kąt,
// kółko myszy przybliża. Płaska mapa zostaje pod ?plaska (na później przełącznik „spłaszcz niebo”).
const SPH_DESK = !new URLSearchParams(location.search).has("plaska");
const sphWide = () => innerWidth > 640;

// Raz, przy pierwszym otwarciu mapy na telefonie: shader, tekstura Drogi Mlecznej, gwiazdy jako wektory.
function sphereInit() {
  if (SPH.ready) return !!SPH.gl;
  SPH.ready = true;
  if (typeof SKYDATA === "undefined") return false;
  const glc = document.createElement("canvas"); glc.id = "skyGl";
  const gl = glc.getContext("webgl", { antialias: false });
  if (!gl) return false;
  const FS = `precision highp float; uniform vec2 R, C; uniform float K, hz; uniform vec3 F, Rt, U, Z; uniform sampler2D M;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 p=(gl_FragCoord.xy-C)/K; float t2=dot(p,p);
  vec3 d=normalize(F*(1.-t2)+2.*(p.x*Rt+p.y*U));
  float dec=asin(clamp(d.z,-1.,1.)), ra=atan(d.y,d.x), mw=texture2D(M,vec2(fract(-ra/6.2831853), dec/3.1415927+.5)).r;
  vec3 c=vec3(.018,.019,.026)+vec3(.62,.64,.74)*mw*.4+vec3(.3,.28,.36)*mw*mw*.45; // mało niebieskiego (autor, 3.12.2026)
  c+=(h(gl_FragCoord.xy)-.5)*.012;
  float alt=dot(d,Z);
  if(hz>0.){ c=mix(c,vec3(.02,.018,.02)+vec3(.05,.03,.02)*smoothstep(-.3,0.,alt),smoothstep(0.,-.02,alt)*hz); c+=vec3(.18,.12,.08)*exp(-abs(alt)*90.)*hz*.6; }
  gl_FragColor=vec4(c,1.); }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(pr, 0, "a"); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  // Droga Mleczna na mapie prostokątnej 2048×1024 (5 poziomów jasności jak na płaskiej mapie), lekko rozmyta.
  const TW = 2048, TH = 1024, tex = document.createElement("canvas"); tex.width = TW; tex.height = TH;
  const g = tex.getContext("2d"), X = (ra) => ((24 - ra) / 24) * TW, Y = (dec) => ((90 - dec) / 180) * TH;
  g.fillStyle = "#000"; g.fillRect(0, 0, TW, TH);
  for (const polys of SKYDATA.mw) {
    g.beginPath();
    for (const dx of [-TW, 0, TW]) for (const rings of polys) for (const ring of rings) {
      let px = null, x0 = 0;
      ring.forEach(([ra, dec], i) => { let x = X(ra); if (px !== null) { while (x - px > TW / 2) x -= TW; while (px - x > TW / 2) x += TW; } else x0 = x; px = x; i ? g.lineTo(x + dx, Y(dec)) : g.moveTo(x + dx, Y(dec)); });
      if (Math.abs(px - x0) > TW / 2) { g.lineTo(px + dx, -4); g.lineTo(x0 + dx, -4); } // pierścień dookoła nieba domykamy przez biegun, jak na płaskiej mapie
      g.closePath();
    }
    g.fillStyle = "rgba(255,255,255,0.2)"; g.fill("evenodd");
  }
  g.filter = "blur(2px)"; g.drawImage(tex, 0, 0); g.filter = "none";
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  SPH.U = Object.fromEntries(["R", "C", "K", "hz", "F", "Rt", "U", "Z"].map((n) => [n, gl.getUniformLocation(pr, n)]));
  SPH.stars = SKYDATA.stars.map(([ra, dec, mag]) => ({ v: sphV(ra, dec), mag }));
  SPH.lines = SKYDATA.lines.map((l) => l.map(([ra, dec]) => sphV(ra, dec)));
  for (const p of PULSARS) { p.sv = sphV(p.ra, p.dec); p.depth = clamp(1 - Math.log10(p.dist / 0.15) / 1.7, 0, 1); } // 1 = najbliżej (J0437), 0 = Terzan 5
  sky.before(glc);
  SPH.gl = gl; SPH.glc = glc;
  sphereEvents();
  return true;
}

// Wołane z sizeSky (js/map.js). false = zostaje płaska mapa (komputer, brak WebGL).
function sphereSize() {
  const want = (innerWidth <= 640 || SPH_DESK) && sphereInit();
  if (!want) {
    if (SPH.on) { // powrót do płaskiej po poszerzeniu okna
      SPH.on = false; SPH.glc.style.display = "none"; sky.style.touchAction = "";
      for (const p of PULSARS) if (p.mk) { p.mk.el.style.visibility = ""; p.mk.el.style.removeProperty("--dz"); }
    }
    return false;
  }
  const wrap = sky.parentElement.getBoundingClientRect();
  SW = wrap.width; SH = wrap.height;
  const dpr = Math.min(devicePixelRatio || 1, 2), k = Math.min(dpr, 1.5);
  sky.width = SW * dpr; sky.height = SH * dpr; sky.style.width = SW + "px"; sky.style.height = SH + "px"; sky.style.touchAction = "none";
  sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  SPH.glc.width = Math.round(SW * k); SPH.glc.height = Math.round(SH * k); SPH.glc.style.display = "block";
  // Środek widoku między nazwą u góry a przyciskami na dole.
  SPH.top = document.querySelector(".top").getBoundingClientRect().bottom + 6 - wrap.top;
  // Dół widoku: górna krawędź odtwarzacza, a bez niego dolna krawędź ekranu (autor, 3.12.2026: znaczniki nad przyciskami wyglądały źle, mapę i tak się przesuwa).
  const bar = document.querySelector(".bar"), br = bar && getComputedStyle(bar).display !== "none" ? bar.getBoundingClientRect() : null;
  SPH.bot = (br && br.height ? br.top : wrap.bottom) - 8 - wrap.top;
  SPH.cy = (SPH.top + SPH.bot) / 2;
  if (!PULSARS[0].mk) makeSkyMarks();
  if (!SPH.on && sphWide()) SPH.cam.fov = 110;
  if (!SPH.on || !SPH.shown) { SPH.cam.ra = psr.ra; SPH.cam.dec = clamp(psr.dec, -80, 80); SPH.shown = psr; SPH.fly = null; }
  SPH.on = true;
  sphereDraw();
  return true;
}

const sphWrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180; // deklinacja kamery w (−180, 180]: powyżej 90 to „za biegunem”
function sphereBasis() {
  // Góra kadru to kierunek rosnącej deklinacji, więc obrót w pionie przechodzi przez biegun bez skoku (autor, 3.12.2026: pełne 360°); za biegunem niebo jest do góry nogami.
  const ra = SPH.cam.ra * 15 * RAD, d = SPH.cam.dec * RAD, f = sphV(SPH.cam.ra, SPH.cam.dec), u = [-Math.sin(d) * Math.cos(ra), -Math.sin(d) * Math.sin(ra), Math.cos(d)];
  return { f, r: sphCross(f, u), u };
}
const sphereLoc = () => autoLocation || DEFAULT_LOCATION;
function sphereZenith() {
  const loc = sphereLoc(), d = Date.now() / 864e5 + 2440587.5 - 2451545;
  return sphV((((18.697374558 + 24.06570982441908 * d + loc.lon / 15) % 24) + 24) % 24, loc.lat);
}

function sphereDraw() {
  SPH.draws++;
  const { gl, U, cam } = SPH, B = sphereBasis(), W = SW, H = SH, K = W / 2 / Math.tan((cam.fov * RAD) / 4), cy = SPH.cy;
  const P = (v) => { const z = 1 + sphDot(v, B.f); return z < 0.08 ? null : [W / 2 + (sphDot(v, B.r) / z) * K, cy - (sphDot(v, B.u) / z) * K]; };
  // Tło (Droga Mleczna, horyzont) na karcie graficznej.
  const s = SPH.glc.width / W, Z = sphereZenith();
  gl.viewport(0, 0, SPH.glc.width, SPH.glc.height);
  gl.uniform2f(U.R, SPH.glc.width, SPH.glc.height); gl.uniform2f(U.C, SPH.glc.width / 2, (H - cy) * s); gl.uniform1f(U.K, K * s); gl.uniform1f(U.hz, SPH.hz);
  gl.uniform3fv(U.F, B.f); gl.uniform3fv(U.Rt, B.r); gl.uniform3fv(U.U, B.u); gl.uniform3fv(U.Z, Z);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // Gwiazdozbiory i gwiazdy (pod horyzontem gasną).
  const g = sctx; g.clearRect(0, 0, W, H);
  // Na komputerze (szeroki kąt, duży ekran) gwiazdy większe i najsłabsze nie znikają (autor, 7.12.2026: na telefonie niebo
  // wyglądało na gęstsze; przy 110° kropki malały o 25% i ginęły na dużym ekranie).
  const wide = sphWide(), zk = wide ? clamp(100 / cam.fov, 1, 2) : clamp(75 / cam.fov, 0.75, 2), rMin = wide ? 0.55 : 0.35 * zk, hide = SPH.hz > 0.5, far = Math.cos(Math.min(170, cam.fov) * RAD);
  g.strokeStyle = "rgba(215,220,235,0.13)"; g.lineWidth = 0.8; g.beginPath();
  for (const l of SPH.lines) { let prev = null; for (const v of l) { const p = P(v); if (p && prev) { g.moveTo(prev[0], prev[1]); g.lineTo(p[0], p[1]); } prev = p; } }
  g.stroke();
  for (let b = 0; b < 6; b++) {
    const m0 = b - 1.5, m1 = b === 5 ? 9 : b - 0.5; g.beginPath();
    for (const st of SPH.stars) {
      if (st.mag < m0 || st.mag >= m1 || sphDot(st.v, B.f) < far || (hide && sphDot(st.v, Z) < -0.01)) continue;
      const p = P(st.v); if (!p || p[0] < -4 || p[0] > W + 4 || p[1] < -4 || p[1] > H + 4) continue;
      const r = Math.max(rMin, (6.2 - st.mag) * 0.36 * zk); g.moveTo(p[0] + r, p[1]); g.arc(p[0], p[1], r, 0, 6.283);
    }
    g.fillStyle = `rgba(232,236,246,${Math.min(0.9, 0.22 + (6.5 - b + 1.5) * 0.126)})`; g.fill();
  }
  // Pulsary: znaczniki strony w rzucie; poza kadrem strzałka przy krawędzi.
  const off = [], lag = [clamp(cam.vra * 15, -90, 90) / 90 * 9, clamp(cam.vdec, -90, 90) / 90 * 9]; // paralaksa na niby przy obracaniu
  for (const p of PULSARS) {
    const q = P(p.sv), el = p.mk.el;
    el.classList.toggle("sel", p === psr);
    if (!q || q[0] < 8 || q[0] > W - 8 || q[1] < SPH.top + 6 || q[1] > SPH.bot - 4) { el.style.visibility = "hidden"; p.sx = null; off.push(p); continue; }
    const x = q[0] - lag[0] * p.depth * zk, y = q[1] + lag[1] * p.depth * zk;
    el.style.visibility = ""; el.style.transform = `translate(${x}px, ${y}px)`; el.style.setProperty("--dz", (0.6 + 0.5 * p.depth).toFixed(2));
    el.classList.toggle("left", x + 15 + el.querySelector("b").offsetWidth > W - 6);
    p.sx = x; p.sy = y;
  }
  sphereArrows(g, B, off, W, H);
  if (SPH.hz > 0.5) {
    const hp = P(sphNorm(sphCross(sphCross(Z, B.f), Z)));
    if (hp && hp[1] > SPH.top + 20 && hp[1] < SPH.bot - 20) { g.font = "400 10px 'JetBrains Mono', ui-monospace, monospace"; g.fillStyle = "rgba(255,220,180,0.5)"; g.textAlign = "left"; g.textBaseline = "bottom"; g.fillText("your horizon · now", 24, hp[1] - 6); }
  }
  skySel = psr;
}
// Strzałki do pulsarów poza kadrem; podpis tylko przy 4 najbliższych kadru. Grający poza kadrem: biała pigułka i wyraźna strzałka (autor, 3.12.2026).
function sphereArrows(g, B, off, W, H) {
  const top = SPH.top + 6, bot = SPH.bot - 6, hw = W / 2 - 14, hh = (bot - top) / 2, my = (top + bot) / 2;
  off.sort((a, b) => (b === psr) - (a === psr) || sphDot(b.sv, B.f) - sphDot(a.sv, B.f));
  const placed = []; SPH.arrows = [];
  g.font = "400 10px 'JetBrains Mono', ui-monospace, monospace";
  off.forEach((p, n) => {
    let dx = sphDot(p.sv, B.r), dy = -sphDot(p.sv, B.u); const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const sc = Math.min(hw / Math.abs(dx || 1e-6), hh / Math.abs(dy || 1e-6)), x = W / 2 + dx * sc, y = my + dy * sc, behind = sphDot(p.sv, B.f) < -0.3;
    SPH.arrows.push({ p, x, y });
    g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx));
    if (p === psr) { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -6); g.lineTo(-4, 6); g.fill(); g.restore();
      g.font = "400 12px 'JetBrains Mono', ui-monospace, monospace"; const w = g.measureText(p.short).width + 16;
      const bx = clamp(x - dx * 22 - w / 2 - (dx * w) / 2, 6, W - w - 6), by = clamp(y - dy * 22 - 10, top, bot - 20);
      g.fillStyle = "rgba(255,255,255,0.9)"; g.beginPath(); g.roundRect ? g.roundRect(bx, by, w, 20, 10) : g.rect(bx, by, w, 20); g.fill();
      g.fillStyle = "#000"; g.textAlign = "left"; g.textBaseline = "middle"; g.fillText(p.short, bx + 8, by + 10.5);
      placed.push([bx + w / 2, by + 10]); SPH.arrows.push({ p, x: bx + w / 2, y: by + 10 });
      g.font = "400 10px 'JetBrains Mono', ui-monospace, monospace"; return; }
    g.fillStyle = `rgba(255,255,255,${behind ? 0.25 : 0.5})`; g.beginPath(); g.moveTo(4, 0); g.lineTo(-3, -3.5); g.lineTo(-3, 3.5); g.fill(); g.restore();
    if (n > 3 || placed.some(([px, py]) => Math.abs(px - x) < 70 && Math.abs(py - y) < 16)) return;
    placed.push([x, y]);
    g.fillStyle = `rgba(255,255,255,${behind ? 0.3 : 0.5})`; g.textAlign = dx > 0.3 ? "right" : dx < -0.3 ? "left" : "center"; g.textBaseline = dy > 0.3 ? "bottom" : dy < -0.3 ? "top" : "middle";
    g.fillText(p.short, x - dx * 10, y - dy * 10);
  });
}

// Pętla tylko w ruchu: przelot, bezwładność, palec, przejście horyzontu. Potem stoi.
function sphereKick() { if (!SPH.raf && SPH.on && sheetOpen) { SPH.last = performance.now(); SPH.raf = requestAnimationFrame(sphereStep); } }
function sphereStep(now) {
  SPH.raf = 0;
  if (!SPH.on || !sheetOpen) return;
  const dt = Math.min(0.05, (now - SPH.last) / 1000), cam = SPH.cam; SPH.last = now;
  let busy = false;
  const hzWant = autoPulsar ? 1 : 0;
  if (Math.abs(SPH.hz - hzWant) > 0.01) { SPH.hz += (hzWant - SPH.hz) * Math.min(1, dt * 6); busy = true; } else SPH.hz = hzWant;
  if (SPH.fly) {
    const f = SPH.fly; f.t += dt / f.d; const e = sphEase(Math.min(1, f.t));
    cam.ra = (f.ra0 + f.dra * e + 24) % 24; cam.dec = lerp(f.dec0, f.dec1, e); cam.fov = lerp(f.fov0, f.fov1, e) + f.up * Math.sin(Math.PI * e);
    if (f.t >= 1) SPH.fly = null; busy = true;
  } else if (!SPH.ptrs.size && (cam.vra || cam.vdec)) {
    cam.ra = (cam.ra + cam.vra * dt + 24) % 24; cam.dec = sphWrap(cam.dec + cam.vdec * dt);
    cam.vra *= Math.exp(-dt * 4); cam.vdec *= Math.exp(-dt * 4); busy = true;
    if (Math.abs(cam.vra * 15) + Math.abs(cam.vdec) < 1.5) { cam.vra = cam.vdec = 0; }
  }
  sphereDraw();
  if (busy || SPH.ptrs.size) SPH.raf = requestAnimationFrame(sphereStep);
}
function sphereFly(p) {
  const cam = SPH.cam; SPH.shown = p;
  let dra = p.ra - cam.ra; while (dra > 12) dra -= 24; while (dra < -12) dra += 24;
  const ang = Math.acos(clamp(sphDot(sphV(cam.ra, cam.dec), p.sv), -1, 1)) / RAD;
  cam.vra = cam.vdec = 0;
  SPH.fly = { t: sphStill.matches ? 1 : 0, d: clamp(0.6 + ang / 120, 0.6, 1.8), ra0: cam.ra, dra, dec0: cam.dec, dec1: clamp(p.dec, -80, 80), fov0: cam.fov, fov1: sphWide() ? clamp(cam.fov, 80, 130) : clamp(cam.fov, 60, 95), up: ang > 40 ? Math.min(50, ang * 0.35) : 0 };
  sphereKick();
}
// Co klatkę z UI.frame (przez syncSkyMarks): zmiana pulsara z dowolnego miejsca to przelot; włączenie Auto to horyzont.
function sphereSync() {
  if (SPH.shown !== psr) sphereFly(psr);
  else if (SPH.hz !== (autoPulsar ? 1 : 0)) sphereKick();
}

function sphereEvents() {
  const S = SPH;
  sky.addEventListener("pointerdown", (e) => {
    if (!S.on) return;
    try { sky.setPointerCapture(e.pointerId); } catch (err) {} S.ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    S.fly = null; S.moved = 0; S.downAt = performance.now(); S.cam.vra = S.cam.vdec = 0;
    if (S.ptrs.size === 2) { const [a, b] = [...S.ptrs.values()]; S.pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), fov: S.cam.fov }; }
    sphereKick();
  });
  sky.addEventListener("pointermove", (e) => {
    const prev = S.ptrs.get(e.pointerId); if (!S.on || !prev) return;
    const cur = [e.clientX, e.clientY]; S.ptrs.set(e.pointerId, cur);
    if (S.ptrs.size === 2 && S.pinch) { const [a, b] = [...S.ptrs.values()]; S.cam.fov = clamp((S.pinch.fov * S.pinch.d) / Math.max(10, Math.hypot(a[0] - b[0], a[1] - b[1])), 35, 150); return; }
    const dx = cur[0] - prev[0], dy = cur[1] - prev[1], degPx = S.cam.fov / SW; S.moved += Math.abs(dx) + Math.abs(dy);
    const c = Math.cos(S.cam.dec * RAD), dra = (dx * degPx) / 15 / (Math.sign(c || 1) * Math.max(0.25, Math.abs(c))), ddec = dy * degPx; // za biegunem w poziomie na odwrót
    S.cam.ra = (S.cam.ra + dra + 24) % 24; S.cam.dec = sphWrap(S.cam.dec + ddec);
    const now = performance.now(), dts = Math.max(0.008, (now - S.lastMove) / 1000); S.lastMove = now; // prędkość w godzinach i stopniach na sekundę
    S.cam.vra = clamp(lerp(S.cam.vra, dra / dts, 0.4), -6, 6); S.cam.vdec = clamp(lerp(S.cam.vdec, ddec / dts, 0.4), -90, 90);
  });
  const up = (e) => {
    if (!S.ptrs.delete(e.pointerId)) return;
    if (S.ptrs.size < 2) S.pinch = null;
    if (performance.now() - S.lastMove > 80) S.cam.vra = S.cam.vdec = 0; // palec stał przed puszczeniem: bez rzutu
    if (S.moved < 6 && performance.now() - S.downAt < 400) { const p = spherePick(e); if (p) { selectPulsar(p, true); sphereFly(p); } return; }
    sphereKick();
  };
  sky.addEventListener("pointerup", up); sky.addEventListener("pointercancel", up);
  sky.addEventListener("wheel", (e) => { if (!S.on) return; e.preventDefault(); S.fly = null; S.cam.fov = clamp(S.cam.fov * Math.exp(e.deltaY * 0.0015), 35, 150); sphereKick(); }, { passive: false });
}
// Stuknięcie: znak razem z podpisem i 44 px wokół; pulsary w kadrze przed strzałkami (autor, 3.12.2026: ciężko było trafić).
function spherePick(e) {
  const r = sky.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
  let best = null, bd = 44;
  for (const p of PULSARS) {
    if (p.sx == null) continue;
    const L = p.mk.el.querySelector("b").getBoundingClientRect();
    const inLabel = e.clientX >= L.left - 6 && e.clientX <= L.right + 6 && e.clientY >= L.top - 8 && e.clientY <= L.bottom + 8;
    const d = inLabel ? 0 : Math.hypot(p.sx - x, p.sy - y);
    if (d < bd) { bd = d; best = p; }
  }
  for (const a of SPH.arrows) { const d = Math.hypot(a.x - x, a.y - y) * 1.4; if (d < bd) { bd = d; best = a.p; } }
  return best;
}
