// ---------- Styl: Zorza (autor, 26.11.2026: zamiast Koloru) ----------
// Kilka zasłon światła jedna za drugą, w kolorach pulsara. Kp i Bz (auroraLevel) to wysokość i jasność zasłon, wiatr to
// prędkość falowania, gęstość to liczba promieni, Bz na południe barwi górę na różowo jak czerwona zorza wysoko w atmosferze,
// bit pulsara przebiega jasnością po dolnej krawędzi, rozbłysk rozświetla niebo.
const AURORA_FRAG = `precision highp float;
uniform vec2 R; uniform float T, beat, level, rays, dark, flare; uniform vec3 c0, c1, c2, c3;
// Losowanie bez sin(): sin() z dużych liczb jest na części kart (i w Safari) niedokładne i rysuje pasy.
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.03 + 1.7; a *= .5; } return v; }
void main(){
  vec2 uv = gl_FragCoord.xy / R; float ar = R.x / R.y, x = uv.x * ar;
  // Niebo: ciemne u góry, odrobinę jaśniejsze przy horyzoncie, w barwie pulsara (gwiazdy autor usunął, 26.11.2026).
  vec3 col = mix(c1 * .1 + c0 * .8, c0 * .45, smoothstep(0., .9, uv.y));
  float hgt = .22 + .38 * level;                                   // jak wysoko sięgają zasłony
  for (int i = 0; i < 3; i++) {
    float fi = float(i), far = 1. - fi * .22;
    float sx = x * (.6 + fi * .3) + fi * 4.3;
    // Zasłona nie biegnie przez całe niebo: pojawia się i znika wzdłuż horyzontu.
    float there = smoothstep(.38, .62, fbm(vec2(sx * .3 + T * .025 + fi * 9.1, fi)));
    // Dolna krawędź zasłony: głębokie fałdy, które powoli płyną w bok.
    float fold = fbm(vec2(sx * .7 + T * .05 * (1. + fi * .3), fi * 2.7 + T * .02));
    float edge = .3 + fi * .13 + .3 * (fold - .5) + .045 * sin(sx * 2.4 + 3. * fold + T * .35);
    float d = uv.y - edge;
    // Promienie: ostre pionowe pasma, gęstsze przy większej gęstości wiatru, migoczą w czasie.
    float r = n(vec2(sx * rays * 2.2 + 3. * fold, T * .3 + fi * 5.)) * .6 + n(vec2(sx * rays * 6., T * .5 - fi)) * .4;
    r = pow(smoothstep(.3, .9, r), 2.);
    float up = exp(-max(d, 0.) / (hgt * far * (.45 + .55 * r)));      // gaśnie ku górze
    float low = smoothstep(-.012, .006, d);                           // ostra dolna krawędź
    float glow = exp(-abs(d) * 60.) * (.35 + .9 * beat);             // jasny brzeg pulsuje z bitem
    float k = clamp(d / (hgt * far), 0., 1.);
    vec3 cc = mix(c2 * 1.4, c3, smoothstep(.0, .6, k));
    cc = mix(cc, vec3(1., .25, .45), dark * smoothstep(.25, .9, k) * .8); // czerwień wysoko przy Bz na południe
    float a = (low * up * (.18 + 1.1 * r) + glow * low) * (.55 + .45 * level) * far * there;
    col += cc * a * .9;
  }
  col += c3 * flare * .35 * (1. - uv.y * .5);
  col *= 1. - .35 * dot(uv - .5, uv - .5);
  gl_FragColor = vec4(1. - exp(-max(col, 0.) * 1.3), 1.);           // miękkie nasycenie zamiast przepalenia
}`;
const AURORA = makeShader(AURORA_FRAG, ["beat", "level", "rays", "dark", "flare"]);
function drawAurora(L, dt, time) {
  if (!AURORA) return drawRidges(L, dt, time);
  runShader(AURORA, dt, map(cur.wind, 300, 800, 0.5, 1.6), (gl, U) => {
    gl.uniform1f(U.beat, Math.min(1, vis.pulseT * 0.8 + vis.beatT));
    gl.uniform1f(U.level, auroraLevel());
    gl.uniform1f(U.rays, map(cur.dens, 1, 20, 2.5, 7));
    gl.uniform1f(U.dark, southward());
    gl.uniform1f(U.flare, Math.min(1, vis.flareT * (vis.flareLevel >= 4 ? 1 : 0.6)));
  });
}
