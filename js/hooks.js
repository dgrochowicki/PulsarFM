// ---------- Połączenie silnika z interfejsem ----------
// Silnik (dane, dźwięk, obraz) nie dotyka strony. W kilku miejscach woła UI.*, a interfejs (js/ui.js, js/playerbar.js, mapa)
// podpina tu swoje funkcje. Strona bez przycisków (np. broadcast) zostawia je puste albo podpina własne. Opis: docs/ARCHITEKTURA.md.
const UI = {
  status(st) {},                 // stan danych: { cls, text, more, pre, time, tip, sr } (pasek Live, czytnik ekranu)
  mode(m) {},                    // zmiana trybu danych (pod ?dev: przyciski trybu i suwaki)
  layers() {},                   // zmiana warstw dźwięku (pod ?dev: włączniki)
  mel(i, name) {},               // zabrzmiał krok melodii z wiatru (panel danych)
  beat() {},                     // błysk pulsara (mapa)
  resize() {},                   // zmiana rozmiaru okna
  frame(t, dt) { return false; }, // co klatkę; true = scena zakryta (mapa), obrazu nie rysujemy
  stage: null,                   // () => ({ top, bottom, mid? }): miejsce na obraz między elementami strony; bez tego cały ekran
};
