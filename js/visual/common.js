// ---------- Wspólne dla nowych kierunków (docs/WIZUALIZACJE.md) ----------
// Miejsce na obraz: między elementami strony (UI.stage), bez nich całe widoczne okno (płótno bywa wyższe, pod paskami Safari).
function stage() {
  const { top, bottom } = UI.stage ? UI.stage() : { top: 10, bottom: innerHeight - 14 };
  const h = Math.max(80, bottom - top);
  return { y: top, w: W, h, cx: W / 2, cy: top + h / 2 };
}
const BONE = [239, 230, 210], ROSE = [255, 88, 130], INK = "#0a0b12";
const mix = (a, b, t, alpha = 1) => `rgba(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(",")},${alpha})`;
function offscreen(old, w, h) {
  const c = old || document.createElement("canvas");
  c.width = w * DPR; c.height = h * DPR;
  const g = c.getContext("2d");
  g.setTransform(DPR, 0, 0, DPR, 0, 0);
  return { c, g };
}
// Prawda raz na obrót wolnego pulsara albo raz na uderzenie szybkiego, nie częściej niż 5 razy na sekundę.
function rotationDue(st, time) {
  if (!vis.fast) {
    if (vis.pulses === st.pulses) return false;
    st.pulses = vis.pulses;
    if (time - st.last < 0.2) return false;
  } else if (time - st.last < 60 / bpmFor(psr)) return false;
  st.last = time;
  return true;
}
