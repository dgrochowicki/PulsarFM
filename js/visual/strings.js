// ---------- Styl: Struny („Strings”, od 2.12.2026 w miejsce Bauhausu, szkic docs/research/sygal _tests/szkic-struny-2.html) ----------
// Na każde uderzenie (STR.due z vis.cut) twarde cięcie na zupełnie nowy kształt ze strun rozpiętych między dwiema krzywymi.
// Struny rysuje płótno 2D (biała maska), a shader odbija je jak farbą w kolorach pulsara: w gęstych miejscach sklejają się
// w plamy, w rzadkich rwą. Dane: kolejna minuta wiatru = kadr, prędkość = ruch po cięciu, gęstość = liczba strun,
// Bz na południe = skręt i ciemniej, By = strona, błysk = grubość farby, nuta melodii podmienia jeden płat, rozbłysk rozsadza struny (od M odwraca kolory).
// Pełne cięcia poniżej 3 na sekundę (bezpieczeństwo migania): liczy je onStep w audio/player.js.
const STR = { t: 0, beat: 0, due: false, note: false, hit: 0, kick: 0, inv: 0, ghost: 0, psr: null };
const drawStrings = (() => {
const smooth = (t) => t * t * (3 - 2 * t);
function RNG(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// Gładki szum 1D
const N = new Float32Array(1024).map(() => 0); { const r = RNG(7); for (let i = 0; i < 1024; i++) N[i] = r() * 2 - 1; }
const noise = (x) => { const i = Math.floor(x), f = smooth(x - i); return lerp(N[i & 1023], N[(i + 1) & 1023], f); };
const rough = (x) => noise(x) + noise(x * 2.7 + 31) * 0.45 + noise(x * 7.1 + 77) * 0.22;

// Krzywa przez punkty (Catmull–Rom)
function curve(P, u) {
  const n = P.length - 1, x = clamp(u, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), t = x - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)];
  const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
  return [f(0), f(1)];
}
// ---- Kadry: każdy zwraca płaty { A, B } (krzywe, między którymi idą struny) we współrzędnych ok. −1…1, y w dół
const rr = (r, a, b) => a + (b - a) * r();
const arc = (r, n, cx, cy, rx, ry, a0, a1, j) => Array.from({ length: n }, (_, i) => { const t = lerp(a0, a1, i / (n - 1)); return [cx + Math.cos(t) * rx * (1 + j * (r() - 0.5)), cy + Math.sin(t) * ry * (1 + j * (r() - 0.5))]; });
const line = (r, n, x0, y0, x1, y1, j) => Array.from({ length: n }, (_, i) => [lerp(x0, x1, i / (n - 1)) + j * (r() - 0.5), lerp(y0, y1, i / (n - 1)) + j * (r() - 0.5)]);
const dot = (x, y, s = 0.02) => [[x - s, y], [x, y + s], [x + s, y]];
const SCENES = [
  // skrzydło: łuk u góry zbiega się daleko w dole, z boku wstęga
  (r) => { const f = [rr(r, -0.2, 0.7), rr(r, 1.2, 2)], A = arc(r, 7, 0, 0.1, 1, 1.1, Math.PI * 1.02, Math.PI * 1.75, 0.35), e = A[6];
    return [{ A, B: dot(...f, 0.05) }, { A: [e, [e[0] + 0.5, e[1] + rr(r, 0, 0.3)], [e[0] + 1.4, e[1] + 0.1]], B: [[e[0] - 0.1, e[1] + 0.5], [e[0] + 0.6, e[1] + 0.6], [e[0] + 1.4, e[1] + 0.45]] }]; },
  // kaskada: trzy wstęgi jedna pod drugą, każda w inną stronę
  (r) => [0, 1, 2].map((i) => { const y = -0.9 + i * 0.7, s = rr(r, 0.25, 0.6); return { A: line(r, 6, -1.5, y, 1.5, y + rr(r, -0.5, 0.5), 0.35), B: line(r, 6, -1.5 + rr(r, -0.6, 0.6), y + s, 1.5, y + s + rr(r, -0.2, 0.3), 0.3) }; }),
  // klepsydra: góra i dół odwrócone, struny krzyżują się w środku
  (r) => { const x = rr(r, -0.3, 0.3); return [{ A: arc(r, 6, x, -0.6, 1.1, 0.6, Math.PI, Math.PI * 2, 0.4), B: arc(r, 6, -x, 0.8, rr(r, 0.4, 1.2), 0.5, 0, Math.PI, 0.4) }]; },
  // dwa ogniska z jednej skośnej krawędzi
  (r) => { const A = line(r, 7, -1.3, rr(r, -1.2, -0.3), 1.3, rr(r, -1, 0.1), 0.45); return [{ A: A.slice(0, 4), B: dot(rr(r, 0.4, 1.3), rr(r, 0.9, 1.6), 0.04) }, { A: A.slice(3), B: dot(rr(r, -1.2, -0.2), rr(r, 0.8, 1.5), 0.04) }]; },
  // kłąb: zamknięty obrys ściągnięty do punktu poza środkiem
  (r) => { const c = [rr(r, -0.4, 0.4), rr(r, -0.3, 0.4)]; return [{ A: arc(r, 11, 0, 0, 1.05, 1.15, 0, rr(r, 4.6, 6.1), 0.55), B: arc(r, 6, c[0], c[1], 0.12, 0.1, 1, 8, 0.8) }]; },
  // koperta: dwie proste i parabola ze strun
  (r) => { const k = r() < 0.5 ? 1 : -1, p = [rr(r, -0.3, 0.2) * k, 1.1], A = line(r, 4, -1.1 * k, -1.2, p[0], p[1], 0.12); return [{ A, B: line(r, 4, p[0], p[1], 1.3 * k, rr(r, -0.9, 0.1), 0.12) }, { A: line(r, 4, -1.1 * k, -1.2, 1.3 * k, -0.7, 0.4), B: dot(p[0] - 0.6 * k, 0.4, 0.2) }]; },
  // zbliżenie: ogromny wachlarz spoza kadru
  (r) => { const s = r() < 0.5 ? 1 : -1; return [{ A: line(r, 6, -1.6 * s, -1.4, 1.3 * s, -0.2, 0.5), B: dot(1.6 * s, rr(r, 1.2, 2), 0.1) }, { A: line(r, 6, -1.4 * s, rr(r, 0.1, 0.5), 0.2 * s, 1.3, 0.4), B: dot(1.8 * s, 1.4, 0.15) }]; },
  // kolumna: pionowy poszarpany obrys, struny w bok
  (r) => { const A = line(r, 9, rr(r, -0.3, 0.2), -1.5, rr(r, -0.1, 0.3), 1.5, 0.65); return [{ A, B: line(r, 5, -1.7, -0.9, -1.5, 1.2, 0.2) }, { A: A.slice(1, 6), B: A.slice(2, 7).map(([x, y]) => [x + rr(r, 0.15, 0.6), y + rr(r, -0.1, 0.25)]) }]; },
  // wir: spirala z krótką wstęgą
  (r) => { const a = rr(r, 0, 6), sp = (k, o) => Array.from({ length: 12 }, (_, i) => { const t = a + i * 0.62, R = (0.2 + i * 0.095) * k; return [Math.cos(t + o) * R * (1 + 0.15 * (r() - 0.5)), Math.sin(t + o) * R * 1.15]; }); return [{ A: sp(1.15, 0), B: sp(0.72, rr(r, 0.05, 0.5)) }]; },
];
let lastKind = -1;
// Nowy kadr: kształt i wysokość z kolejnej minuty wiatru (beat % 16), liczba strun z gęstości, skręt z Bz, strona z By.
function build(beat) {
  const deg = windDegrees(0, 100), p = deg ? deg[beat % 16] / 100 : 0.5, south = clamp(-cur.bz / 12, 0, 1), dn = clamp((cur.dens - 1) / 14, 0, 1), by = Math.tanh(cur.by / 6);
  const r = RNG(beat * 7919 + Math.round(p * 100) * 31 + Math.round(cur.wind * 10));
  let kind; do kind = Math.floor(r() * SCENES.length); while (kind === lastKind); lastKind = kind;
  const zoom = lerp(0.85, 1.5, r() * r()) * lerp(0.95, 1.15, p), rot = (r() - 0.5) * lerp(0.5, 1.2, south), flip = by > 0 === r() < 0.75 ? 1 : -1, ca = Math.cos(rot) * zoom, sa = Math.sin(rot) * zoom, ox = by * 0.2 + (r() - 0.5) * 0.3, oy = (0.5 - p) * 0.35;
  const tr = (P) => P.map(([x, y]) => [(x * ca - y * sa) * flip + ox, x * sa + y * ca + oy]);
  const sheets = SCENES[kind](r).map((s) => {
    const A = tr(s.A), B = tr(s.B), len = A.reduce((l, x, i) => (i ? l + Math.hypot(x[0] - A[i - 1][0], x[1] - A[i - 1][1]) : 0), 0), n = Math.round(Math.min(420, lerp(30, 74, dn) * rr(r, 0.8, 1.2) * Math.max(0.8, len)));
    const gaps = Array.from({ length: 2 + Math.floor(r() * 3) }, () => [r(), rr(r, 0.008, 0.03), rr(r, -0.06, 0.06)]);
    const th = []; // struny: nierówne odstępy, kliny, zerwane końce, różna grubość
    for (let i = 0; i <= n; i++) {
      const u = clamp(i / n + (r() - 0.5) * 0.7 / n, 0, 1), g = gaps.find((x) => Math.abs(u - x[0]) < x[1]); if (g && r() > 0.04) continue;
      let w = u; for (const x of gaps) if (u > x[0]) w += x[2]; // klin: po przerwie druga krawędź przeskakuje
      if (south > 0.1) w += south * 0.35 * Math.sin(u * 9 + beat); // Bz na południe skręca
      const torn = r() < 0.05; th.push({ u, w: clamp(w, 0, 1), wd: r() < 0.1 ? rr(r, 2, 3.6) : rr(r, 0.9, 1.9), bend: (r() - 0.5) * (r() < 0.12 ? 0.07 : 0.012), a: r() < 0.06 ? -rr(r, 0.01, 0.06) : 0, b: torn ? rr(r, 0.35, 0.95) : 1, d: r() });
    }
    return { A, B, th, seed: r() * 900, edge: r() < 0.8, spin: (r() - 0.5) * 2, mv: [(r() - 0.5), (r() - 0.5)] };
  });
  // strzępy: grube, poszarpane odnogi od krawędzi; dziury; samotna nić przez kadr
  const s0 = sheets[0], shreds = Array.from({ length: 2 + Math.floor(r() * 4) }, () => { const [x, y] = curve(s0.A, r()), dir = r() * 6.28; let a = dir; const pts = [[x, y]]; for (let k = 0; k < 5; k++) { a += (r() - 0.5) * 1.6; const q0 = pts[k]; pts.push([q0[0] + Math.cos(a) * rr(r, 0.02, 0.06), q0[1] + Math.sin(a) * rr(r, 0.02, 0.06)]); } return { pts, w: rr(r, 0.012, 0.035) }; });
  const holes = r() < 0.45 ? [{ p: curve(s0.A, rr(r, 0.2, 0.8)).map((v, i) => lerp(v, curve(s0.B, 0.5)[i], 0.25)), a: r() * 3, l: rr(r, 0.15, 0.4), h: rr(r, 0.03, 0.09) }] : [];
  const lone = r() < 0.5 ? [[-2, rr(r, -1, 1)], [2, rr(r, -1, 1)]] : null;
  return { sheets, shreds, holes, lone, born: STR.t, noted: false, zs: r() < 0.5 ? 1 : -1 };
}


// Maska: biała farba na czarnym. Druga płachta trzyma kadr sprzed cięcia (gasnący ślad).
const mask = document.createElement("canvas"), mg = mask.getContext("2d"), ghost = document.createElement("canvas"), gg = ghost.getContext("2d");
let scene = null, ghostDirty = true;
function drawMask(cy) {
  const W = mask.width, H = mask.height, S = Math.max(Math.min(W, H) * 0.5, Math.max(W, H) * 0.36), px = Math.min(W, H) / 560 + 0.25, time = STR.t, age = time - scene.born, drift = Math.min(age, 2.5) + (vis.fast ? 0.9 * Math.sin(Math.max(0, age - 2.5) * 0.5) : 0), wind = map(cur.wind, 300, 800, 0, 1), { hit, kick } = STR, pulse = vis.fast ? 0.3 : vis.pulseT;
  const sp = lerp(0.5, 1.6, wind), pop = Math.exp(-age * 9), grow = 1 - Math.exp(-age * 26);
  mg.setTransform(1, 0, 0, 1, 0, 0); mg.globalCompositeOperation = "source-over"; mg.fillStyle = "#000"; mg.fillRect(0, 0, W, H);
  // najazd kamery: mocny tuż po cięciu, potem ciągły
  const z = S * (1 + scene.zs * (0.05 * drift * sp) + 0.16 * pop) * (1 + kick * 0.15), jx = hit * noise(time * 31) * 0.03, jy = hit * noise(time * 37 + 9) * 0.03;
  mg.setTransform(z, 0, 0, z, W / 2 + jx * S, cy * H + jy * S); mg.strokeStyle = mg.fillStyle = "#fff"; mg.lineJoin = "round"; mg.lineCap = "round";
  const U = 1 / z, boil = Math.floor(time * 12) * 5.3;
  for (const s of scene.sheets) {
    const at = (P, u, k, am) => { const [x, y] = curve(P, u); return [x + rough(u * 14 + s.seed + k) * am + noise(u * 5 + time * 2.2 * sp + k) * 0.03, y + rough(u * 14 + s.seed + 400 + k) * am + noise(u * 5 + 70 + time * 2.2 * sp + k) * 0.03]; };
    const cB = curve(s.B, 0.5), rot = s.spin * (drift * 0.35 * sp + pop * 0.8), cs = Math.cos(rot), sn = Math.sin(rot), ex = 1 + pop * 0.5 + kick * 1.2;
    const end = (w) => { const [x, y] = at(s.B, w, 200, 0.012), dx = x - cB[0], dy = y - cB[1]; return [cB[0] + (dx * cs - dy * sn) * ex + s.mv[0] * drift * 0.3 * sp, cB[1] + (dx * sn + dy * cs) * ex + s.mv[1] * drift * 0.3 * sp]; };
    const shake = 0.006 + hit * 0.03 + kick * 0.12 + (vis.fast ? 0.01 : 0); // szybki pulsar to ton: struny lekko drżą
    for (const t of s.th) {
      const a = at(s.A, t.u, 0, 0.022), b = end(t.w), dx = b[0] - a[0], dy = b[1] - a[1], g = t.b * Math.min(1, grow * (1.2 + t.d)), x1 = a[0] + dx * g, y1 = a[1] + dy * g;
      const k = t.bend + shake * noise(t.u * 60 + boil) * (t.d > 0.6 ? 1 : 0.25);
      mg.lineWidth = t.wd * px * U * (1 + 0.3 * pulse); mg.beginPath(); mg.moveTo(a[0] + dx * t.a, a[1] + dy * t.a);
      mg.quadraticCurveTo((a[0] + x1) / 2 - dy * k, (a[1] + y1) / 2 + dx * k, x1, y1); mg.stroke();
    }
    if (s.edge) { mg.beginPath(); for (let i = 0; i <= 60; i++) { const p = at(s.A, i / 60, 0, 0.022); i ? mg.lineTo(...p) : mg.moveTo(...p); } mg.lineWidth = 1.6 * px * U; mg.stroke();
      const v = Math.floor(s.seed) % 50; mg.lineWidth = 6 * px * U; mg.beginPath(); for (let i = v; i < v + 8; i++) { const p = at(s.A, i / 60, 0, 0.026); i > v ? mg.lineTo(...p) : mg.moveTo(...p); } mg.stroke(); }
  }
  for (const s of scene.shreds) s.pts.forEach((p, i) => { if (!i) return; const a = s.pts[i - 1]; mg.lineWidth = s.w * (1 - i / 7) * (0.8 + 0.5 * Math.abs(noise(i * 3 + boil))); mg.beginPath(); mg.moveTo(...a); mg.lineTo(...p); mg.stroke(); });
  if (scene.lone) { mg.lineWidth = 1.3 * px * U; mg.beginPath(); mg.moveTo(...scene.lone[0]); mg.lineTo(...scene.lone[1]); mg.stroke(); }
  mg.fillStyle = "#000"; for (const h of scene.holes) { mg.save(); mg.translate(...h.p); mg.rotate(h.a); mg.beginPath(); for (let i = 0; i <= 30; i++) { const t = (i / 30) * Math.PI * 2, rx = h.l * (1 + 0.1 * rough(i * 0.6)), y = Math.sin(t) * h.h * (1 + 0.35 * noise(i * 0.7 + h.l * 90)); i ? mg.lineTo(Math.cos(t) * rx, y) : mg.moveTo(Math.cos(t) * rx, y); } mg.fill(); mg.restore(); }
}
// Farba: rozlewa się w gęstych miejscach, rwie w rzadkich; papier, ziarno, ślad poprzedniego kadru.
const FRAG = `precision highp float; uniform sampler2D M, G; uniform vec2 R; uniform float T, ga, hit, inv, south, pulse, lift; uniform vec3 c0, c1, c2, c3;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float m(vec2 p){ return texture2D(M,p/R).r; }
float ink2(vec2 p,float k){ float s=min(R.x,R.y)/560.; vec2 q=p+(vec2(n(p/(7.*s)+k),n(p/(7.*s)+k+40.))-.5)*1.7*s;
  float a=m(q)*.34; a+=(m(q+vec2(1,0)*s)+m(q-vec2(1,0)*s)+m(q+vec2(0,1)*s)+m(q-vec2(0,1)*s))*.165;
  float b=0.; for(int i=0;i<8;i++){ float t=float(i)*.785+.3; b+=m(q+vec2(cos(t),sin(t))*s*(3.+3.*mod(float(i),2.))); } b/=8.;
  float dry=n(p/(90.*s)+3.1*floor(k*.02)), grain=h(floor(p/s)+k), fib=n(vec2(p.x/(2.2*s),p.y/(26.*s))+k*.1);
  float v=a*.9+smoothstep(.34,.72,b)*.85-(dry-.35)*.34-(grain-.5)*.34-(fib-.5)*.22-south*.1;
  return smoothstep(.34,.5,v); }
void main(){ vec2 p=gl_FragCoord.xy; float s=min(R.x,R.y)/560., k=mod(floor(T*12.),97.)*7.3; vec2 uv=p/R; vec3 bg=mix(c1,c0,.2+.5*south), ink=mix(c2,c3,lift), hot=c3;
  p.x+=(h(vec2(floor(p.y/(9.*s)),floor(T*20.)))-.5)*hit*9.*s*step(.82,h(vec2(floor(p.y/(34.*s)),floor(T*20.))));
  float i=ink2(p,k), o=hit<.03?0.:smoothstep(.3,.6,m(p+vec2(3.,-2.)*s*(1.+3.*hit)))*min(1.,hit*3.), g=smoothstep(.25,.6,texture2D(G,uv).r+(n(p/(3.*s)+k)-.5)*.6)*ga;
  vec3 paper=bg*(.93+.1*n(p/(140.*s)+1.)+.06*(h(p+k)-.5)); paper*=1.-.28*smoothstep(.45,0.,uv.y);
  vec3 c=mix(paper,mix(bg,ink,.45),g); c=mix(c,mix(ink,hot,.75)*.8,o*(1.-i)*.5);
  vec3 f=ink*(.93+.12*n(p/(60.*s))); f=mix(f,hot,clamp(hit*.55+pulse*.12,0.,.8)); f*=.95+.1*h(p*1.3+k);
  c=mix(c,f,i); c=mix(c,mix(f,paper*.5,i),inv); gl_FragColor=vec4(c,1.); }`;
const LIFT = { drone: 0.45, deep: 0.35, deepwarm: 0.35 }; // ciemne farby rozjaśnione własnym jasnym kolorem
for (const g of Object.keys(GENRES)) { const base = g.replace(/\d+$/, ""); if (LIFT[g] == null && LIFT[base] != null) LIFT[g] = LIFT[base]; } // nowe wersje jak stare
const S = makeShader(FRAG, ["ga", "hit", "inv", "south", "pulse", "lift", "M", "G"]);
if (S) {
  const { gl, U } = S;
  for (const u of [0, 1]) {
    gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  }
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.uniform1i(U.M, 0); gl.uniform1i(U.G, 1);
}
const upload = (gl, u, c) => { gl.activeTexture(gl.TEXTURE0 + u); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); };
return function drawStrings(dt, time) {
  if (!S) return drawRidges(dt, time); // bez WebGL zostają Grzbiety
  const k = Math.min(1.5, DPR) * Math.min(1, 1500 / W), w = Math.round(W * k), h = Math.round(H * k);
  if (mask.width !== w || mask.height !== h) { for (const c of [mask, ghost]) { c.width = w; c.height = h; } ghostDirty = true; }
  STR.t += dt;
  if (!scene || STR.due || STR.psr !== psr) {
    if (scene) { gg.drawImage(mask, 0, 0); STR.ghost = 0.6; ghostDirty = true; }
    scene = build(STR.beat++); STR.hit = 1; STR.psr = psr;
  } else if (STR.note && !scene.noted && STR.t - scene.born > 0.12) { // nuta w środku uderzenia: ostatni płat zamienia krawędzie
    const s = scene.sheets[scene.sheets.length - 1];
    [s.A, s.B] = [s.B.length > 3 ? s.B : s.A, s.A]; s.spin *= -2.5; s.seed += 77; scene.noted = true; STR.hit = Math.max(STR.hit, 0.6);
  }
  STR.due = STR.note = false;
  STR.hit *= Math.exp(-dt * 11); STR.kick *= Math.exp(-dt * 2.2); STR.inv *= Math.exp(-dt * 1.3); STR.ghost *= Math.exp(-dt * 7);
  drawMask(stage().cy / H);
  shaderFrame(S, w, h, dt, 1, (gl, U) => {
    upload(gl, 0, mask); if (ghostDirty) { upload(gl, 1, ghost); ghostDirty = false; }
    gl.uniform1f(U.T, S.t % 600); gl.uniform1f(U.ga, STR.ghost); gl.uniform1f(U.hit, STR.hit); gl.uniform1f(U.inv, Math.min(1, STR.inv * 1.3));
    gl.uniform1f(U.south, southward()); gl.uniform1f(U.pulse, vis.fast ? 0.3 : vis.pulseT); gl.uniform1f(U.lift, LIFT[psr.genre] || 0);
  });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high"; ctx.drawImage(S.c, 0, 0, W, H);
};
})();
