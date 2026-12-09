// ---------- Telefon: karta pulsara „teraz gra” ----------
// Projekt autora (Figma, 30.11.2026, docs/research/mobile/Pulsar _mobile pulsar info.svg): klik w odtwarzacz wysuwa kartę
// na cały ekran od dołu. Na górze okładka (ten sam marmur co w odtwarzaczu) i zamknięcie, niżej nazwa, opis, fakty o gwieździe,
// „How it plays” i muzyka; na dole stałe sterowanie i słupki widma. Treść przewija się pod sterowaniem, gdy się nie mieści
// (długie opisy szybkich pulsarów i mały ekran Safari).
// Poprzedni/następny jak w odtwarzaczach: poprzedni cofa się po historii słuchanych (psrBack), następny losuje jak Shuffle.
const NP_ICON = {
  // Ikony poprzedni/następny wprost z projektu autora (18 px w miejscu, w którym leżą w SVG).
  prev: `<svg viewBox="108.5 687 18 18" aria-hidden="true"><path fill="currentColor" d="M123.75 689.741V702.259C123.748 702.481 123.686 702.698 123.573 702.888C123.459 703.078 123.296 703.235 123.102 703.342C122.908 703.448 122.689 703.502 122.467 703.496C122.246 703.49 122.03 703.425 121.841 703.309L112.5 697.466V702.875C112.5 703.041 112.434 703.2 112.317 703.317C112.2 703.434 112.041 703.5 111.875 703.5C111.709 703.5 111.55 703.434 111.433 703.317C111.316 703.2 111.25 703.041 111.25 702.875V689.125C111.25 688.959 111.316 688.8 111.433 688.683C111.55 688.566 111.709 688.5 111.875 688.5C112.041 688.5 112.2 688.566 112.317 688.683C112.434 688.8 112.5 688.959 112.5 689.125V694.534L121.841 688.691C122.03 688.573 122.246 688.508 122.468 688.501C122.69 688.495 122.91 688.548 123.104 688.655C123.299 688.762 123.461 688.919 123.575 689.11C123.688 689.301 123.749 689.519 123.75 689.741Z"/></svg>`,
  next: `<svg viewBox="275.5 687 18 18" aria-hidden="true"><path fill="currentColor" d="M290.75 689.125V702.875C290.75 703.041 290.684 703.2 290.567 703.317C290.45 703.434 290.291 703.5 290.125 703.5C289.959 703.5 289.8 703.434 289.683 703.317C289.566 703.2 289.5 703.041 289.5 702.875V697.466L280.159 703.309C279.97 703.427 279.754 703.492 279.532 703.499C279.31 703.505 279.09 703.452 278.896 703.345C278.701 703.238 278.539 703.081 278.425 702.89C278.312 702.699 278.251 702.481 278.25 702.259V689.741C278.251 689.519 278.312 689.301 278.425 689.11C278.539 688.919 278.701 688.762 278.896 688.655C279.09 688.548 279.31 688.495 279.532 688.501C279.754 688.508 279.97 688.573 280.159 688.691L289.5 694.534V689.125C289.5 688.959 289.566 688.8 289.683 688.683C289.8 688.566 289.959 688.5 290.125 688.5C290.291 688.5 290.45 688.566 290.567 688.683C290.684 688.8 290.75 688.959 290.75 689.125Z"/></svg>`,
};
let npOpen = false, npColor = "#fc3661";
const npEl = $("np");
function renderNowPlaying() {
  if (!npEl) return;
  // Kolejność z projektu autora (2.12.2026): najpierw jak gra, potem „About” z opisem i faktami o gwieździe (cardHTML w js/station.js).
  $("npBody").innerHTML = cardHTML();
  // Poświata i słupki w kolorach pulsara (ta sama paleta co marmur na okładce).
  const pal = (MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient).map(hexRGB).map((c) => c.map((v) => Math.round(v * 255)));
  npColor = mix(pal[2], pal[3], 0.35); npEl.style.setProperty("--glow", mix(pal[2], pal[3], 0.15, 0.3));
  $("infoPop").style.setProperty("--glow", mix(pal[2], pal[3], 0.15, 0.3)); // ta sama poświata w okienku na komputerze
  syncNowPlaying();
}
function syncNowPlaying() {
  if (!npEl) return;
  $("npPlay").innerHTML = playing ? ICONS.stop : ICONS.play;
  $("npPlay").ariaLabel = $("npPlay").title = playing ? "Pause" : "Play";
  $("npShuffle").setAttribute("aria-pressed", String(shuffleOn));
  $("npAuto").setAttribute("aria-pressed", String(autoPulsar));
  $("npPrev").disabled = !psrBack.length;
}
function toggleNowPlaying(open) {
  if (!npEl || open === npOpen) return;
  npOpen = open;
  npEl.classList.toggle("open", open); npEl.inert = !open; npEl.setAttribute("aria-hidden", String(!open));
  document.body.classList.toggle("np-open", open); $("stMain").setAttribute("aria-expanded", open);
  if (open) { npEl.querySelector(".np-scroll").scrollTop = 0; syncNowPlaying(); }
}
// Okładka karty: kopia okładki z odtwarzacza (jeden kontekst WebGL na oba), punkt błyska tak samo.
const npCover = $("npCover"), npDot = $("npDot");
const NPS = makeSpectrum("npSpec", (ctx, W, H, bars) => {
  // Projekt autora: słupki 1 px co 4 px, rosną od dołu, w kolorze pulsara; bez grania niskie i przygaszone.
  ctx.fillStyle = npColor; ctx.globalAlpha = playing ? 1 : 0.35;
  for (let i = 0; i < bars.length; i++) {
    const h = Math.max(2, bars[i] * H);
    ctx.fillRect(i * 4 + 0.5, H - h, 1, h);
  }
  ctx.globalAlpha = 1;
});
function drawNowPlaying(t) {
  if (!npOpen) return;
  if (COVER && COVER.c.width) { const x = npCover.getContext("2d"); x.clearRect(0, 0, 84, 84); x.drawImage(COVER.c, 0, 0, 84, 84); }
  if (coverDot) npDot.style.opacity = coverDot.style.opacity;
  drawSpectrum(NPS, t);
  if ($("npPlay").classList.contains("on") !== playing) { $("npPlay").classList.toggle("on", playing); syncNowPlaying(); }
}
if (npEl) {
  $("npClose").innerHTML = ICONS.close; $("npShuffle").innerHTML = ICONS.shuffle; $("npAuto").innerHTML = ICONS.gps;
  $("npPrev").innerHTML = NP_ICON.prev; $("npNext").innerHTML = NP_ICON.next;
  npEl.onclick = (e) => e.stopPropagation();
  $("npClose").onclick = () => toggleNowPlaying(false);
  $("npPlay").onclick = async () => { await $("play").onclick(); syncNowPlaying(); };
  $("npShuffle").onclick = () => { setPlayMode(shuffleOn ? null : "shuffle"); syncNowPlaying(); };
  $("npAuto").onclick = () => { setPlayMode(autoPulsar ? null : "auto"); syncNowPlaying(); };
  // Następny: losowy jak w Shuffle; Shuffle zostaje włączony (liczy od nowa), Auto się wyłącza, bo zaraz wybrałoby swój.
  $("npNext").onclick = () => { if (autoPulsar) disableAutoPulsar(); shuffleLeft = SHUFFLE_S(); shuffleNext(); };
  $("npPrev").onclick = () => {
    const p = psrBack.pop(); if (!p) return;
    if (autoPulsar) disableAutoPulsar(); shuffleLeft = SHUFFLE_S();
    selectPulsar(p, false, true);
  };
}
// Komputer: okładka w okienku z informacją o pulsarze, kopia okładki z odtwarzacza (jak na telefonie).
function drawInfoCover() {
  if (!$("infoPop").classList.contains("open") || !COVER || !COVER.c.width) return;
  const c = $("ipCover"); if (!c) return;
  const x = c.getContext("2d"); x.clearRect(0, 0, 84, 84); x.drawImage(COVER.c, 0, 0, 84, 84);
  if (coverDot) $("ipDot").style.opacity = coverDot.style.opacity;
}
