# Pulsar FM: architektura kodu

Stan na 30.11.2026, po podziale jednego `index.html` (3563 linie) na pliki. Cel: przygotować kod pod trzy widoki (komputer, telefon, broadcast) bez kroku budowania.

## Zasady

- **Bez budowania.** Pliki idą na GitHub Pages tak, jak leżą w repo. Żadnego npm w aplikacji (Playwright tylko do testów).
- **Wersja przy plikach.** Każdy CSS i JS w `index.html` ma `?v=`; przy wypuszczeniu podbić (polecenie w CLAUDE.md), inaczej przeglądarka może przez kilka minut łączyć nowy `index.html` ze starym JS.
- **Kolejność ma znaczenie.** Skrypty to zwykłe `<script>` (nie moduły), ładowane po kolei. Mają wspólny zasięg globalny, więc `psr`, `cur`, `G` itd. widać we wszystkich plikach, jak wcześniej w jednym. Kod wykonywany od razu (nie w funkcji) może używać tylko tego, co jest w plikach wyżej.
- **CSS w kolejności kaskady:** `tokens` → `app` → `desktop` → `map` → `mobile`. Nowe kolory, kroje i wymiary najpierw jako zmienne w `tokens.css`.

## Pliki

| Plik | Co robi | Zależy od strony (DOM) |
|---|---|---|
| `css/tokens.css` | zmienne: kolory, karta, krój `--mono`, szerokość odtwarzacza | – |
| `css/app.css` | podstawa i elementy wspólne | – |
| `css/desktop.css` | komputer (> 640 px) | – |
| `css/map.css` | mapa nieba i znaczniki pulsarów | – |
| `css/mobile.css` | telefon (≤ 640 px) | – |
| `data/snap.js` | zapis pomiarów NOAA z 18.10.2026 (`SNAP`) | – |
| `js/icons.js` | ikony autora (`ICONS`) | – |
| `js/pulsars.js` | katalog, tempo, tonacja (`PULSARS`, `musicFor`, `bpmFor`) | nie |
| `js/data.js` | pobieranie NOAA, nagranie, stan Live | **tak**: pasek Live |
| `js/audio/engine.js` | skale, `Motif`, melodia z wiatru, `E` | nie |
| `js/audio/genres.js` | `GENRES`, jeden gatunek na pulsar | nie |
| `js/audio/player.js` | start dźwięku, forma z danych, warstwy, zmiana pulsara, rozbłyski | **tak**: włączniki warstw pod `?dev` |
| `js/visual/core.js` | płótno, pętla `frame()`, fala i kropka w odtwarzaczu | **tak**: odtwarzacz |
| `js/visual/*.js` | style obrazu, każdy w swoim pliku; lista w `styles.js` | `common.js` (miejsce na obraz), `marble.js` (okładka) |
| `js/map.js` | mapa nieba, znaczniki, położenie pulsarów nad horyzontem | tak |
| `js/station.js` | karta pulsara, wybór, Auto, Shuffle | tak |
| `js/ui.js` | zdarzenia, panel danych, okienka, start pętli | tak |

Silnik muzyki (`pulsars`, `audio/engine`, `audio/genres`) i style obrazu nie dotykają strony. To dobra podstawa pod broadcast.

## Następne kroki (do decyzji autora)

1. **Oddzielić silnik od interfejsu** tam, gdzie w tabeli jest „tak” po stronie silnika: `data.js` (pasek Live), `audio/player.js` (włączniki warstw), `visual/core.js` (odtwarzacz w pętli klatek). Silnik wysyła zdarzenia (`pfm:data`, `pfm:beat`, `pfm:pulsar`), a interfejs ich słucha. Wtedy `broadcast.html` ładuje silnik i własny wygląd, bez przycisków.
2. **Telefon i komputer jako osobne pliki interfejsu** (`js/ui/desktop.js`, `js/ui/mobile.js`) przy przebudowie telefonu według Figmy; wspólne elementy (odtwarzacz, karta danych, karta pulsara) w `js/ui/` raz.
3. **Moduły ES** (`import`/`export`) dopiero po kroku 1, gdy granice między plikami są czyste. Teraz dałyby głównie pracę bez zmiany działania.
4. **Komponenty CSS:** przy nowym telefonie zebrać powtarzające się przyciski (`.pico`, `.play`, `.vseg`) i karty w jednym miejscu z wariantami, zamiast nadpisywać je osobno dla komputera i telefonu.
