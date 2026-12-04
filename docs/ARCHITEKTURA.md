# Pulsar FM: architektura kodu

Stan na 30.11.2026. Tego dnia jeden `index.html` (3563 linie) został podzielony na pliki, a silnik oddzielony od interfejsu. Cel: przygotować kod pod trzy widoki (komputer, telefon, broadcast) bez kroku budowania. Wygląd i działanie aplikacji się nie zmieniły (sposób sprawdzenia niżej).

## Zasady

- **Bez budowania.** Pliki idą na GitHub Pages tak, jak leżą w repo. Żadnego npm w samej aplikacji (Playwright tylko do testów).
- **Wersja przy plikach.** Każdy CSS i JS w `index.html` ma dopisek `?v=`. Przy wypuszczeniu trzeba go podbić, inaczej przeglądarka może przez kilka minut łączyć nowy `index.html` ze starym kodem z pamięci podręcznej:
  ```bash
  sed -i '' -E "s/\?v=[0-9]+/?v=$(date +%y%m%d%H%M)/g" index.html
  ```
- **Zwykłe skrypty, po kolei.** Pliki JS to zwykłe `<script>` (nie moduły ES) ładowane w kolejności z `index.html`. Mają wspólny zasięg globalny, więc `psr`, `cur`, `G`, `vis` itd. widać we wszystkich plikach, tak jak wcześniej w jednym. Kod wykonywany od razu przy ładowaniu (nie w funkcji) może używać tylko tego, co jest w plikach wyżej; funkcje wołane później widzą wszystko.
- **Silnik nie dotyka strony.** Dane, dźwięk i obraz nie sięgają do elementów strony ani do kodu interfejsu. Gdy coś trzeba pokazać, silnik woła hak `UI.*` (niżej). Wyjątek: płótno obrazu `#c`, które jest częścią obrazu.
- **CSS w kolejności kaskady:** `tokens` → `app` → `desktop` → `map` → `mobile`. Późniejszy plik wygrywa przy tej samej wadze reguły. Nowe kolory, kroje i wymiary najpierw jako zmienne w `tokens.css`.

## Pliki

Kolejność jak w `index.html`.

### Style (`css/`)

| Plik | Co jest w środku |
|---|---|
| `tokens.css` | zmienne: kolory (`--text`, `--dim`, `--accent`…), powierzchnia kart (`--card`, `--card-line`, `--card-blur`), krój `--mono`, zaokrąglenie `--r`, szerokość odtwarzacza `--player-w` |
| `app.css` | podstawa i elementy wspólne dla komputera i telefonu: nagłówek, pasek Live, odtwarzacz, okienka, karta pulsara, kafelki danych, narzędzia `?dev` |
| `desktop.css` | komputer (szerzej niż 640 px): odtwarzacz 826 px, panel danych `#dpanel`, pigułka stylu, przełącznik mapa/obraz |
| `map.css` | mapa nieba i znaczniki pulsarów |
| `mobile.css` | telefon (do 640 px): odtwarzacz na całą szerokość z okładką, gradient, kafelki danych w rzędzie |

### Kod (`js/`, `data/`)

| Plik | Część | Co robi |
|---|---|---|
| `data/snap.js` | dane | zapis prawdziwych pomiarów NOAA z 18.10.2026 (`SNAP`), gra przy braku sieci |
| `js/icons.js` | wspólne | ikony autora (`ICONS`) |
| `js/hooks.js` | wspólne | **haki `UI`**: jedyne połączenie silnika z interfejsem |
| `js/pulsars.js` | silnik | katalog (`PULSARS`), tempo (`bpmFor`), tonacja (`musicFor`), opis (`psrFacts`), grający pulsar `psr` |
| `js/data.js` | silnik | narzędzia (`clamp`, `map`, `lerp`, `$`, `fmt`), pobieranie NOAA, nagranie, tryb Live, stan danych do `UI.status` |
| `js/audio/engine.js` | silnik | skale, `Motif`, melodia i akordy z wiatru, wspólne `E` dla gatunków |
| `js/audio/genres.js` | silnik | `GENRES`: jeden gatunek na pulsar (`make(B)` → `{ nodes, step, pulse… }`) |
| `js/audio/player.js` | silnik | start dźwięku, forma z danych (drop, oddech, przerzedzenie), warstwy, zmiana pulsara, rozbłyski, Stop |
| `js/visual/core.js` | silnik | płótno `#c`, `vis` (błysk, bit, rozbłysk), pętla klatek `frame()` |
| `js/visual/common.js` | silnik | `stage()`: miejsce na obraz, wspólne pomocnicze |
| `js/visual/{ridges,waves,cymatics,marble,strings,aurora}.js` | silnik | style obrazu, każdy w swoim pliku |
| `js/visual/styles.js` | silnik | lista stylów: `STYLES` (jak rysować) i `STYLE_LIST` (kolejność i nazwy w interfejsie) |
| `js/map.js` | interfejs | mapa nieba, znaczniki pulsarów (Web Animations), położenie nad horyzontem |
| `js/skysphere.js` | interfejs | telefon: mapa jako niebo od środka (`SPH`; `sizeSky`, `placeSkyMarks` i `syncSkyMarks` w `map.js` oddają mu pracę, gdy `SPH.on`) |
| `js/station.js` | interfejs | karta pulsara, wybór pulsara, Auto (geolokalizacja), Shuffle |
| `js/playerbar.js` | interfejs | odtwarzacz: migająca kropka, słupki widma (`makeSpectrum`/`drawSpectrum`, dowolne płótno), żywa okładka z marmurem (telefon) |
| `js/nowplaying.js` | interfejs | telefon: karta pulsara „teraz gra” na cały ekran (okładka, opis, fakty, sterowanie, słupki widma) |
| `js/ui.js` | interfejs | podpięcie haków `UI`, zdarzenia, panel danych, okienka, narzędzia `?dev`, start |

## Haki `UI` (`js/hooks.js`)

Silnik woła te funkcje, a interfejs aplikacji podpina je na początku `js/ui.js`. Domyślnie nic nie robią, więc strona bez przycisków działa bez nich.

| Hak | Kiedy silnik go woła | Co robi aplikacja |
|---|---|---|
| `UI.status(st)` | zmiana stanu danych; `st = { cls, text, more, pre, time, tip, sr }` | pasek Live, zdanie dla czytnika ekranu |
| `UI.mode(m)` | zmiana trybu danych (Live, Replay, Burza, ręczny) | przyciski trybu i suwaki pod `?dev` |
| `UI.layers()` | zmiana warstw dźwięku (nowy gatunek, wyciszenie) | włączniki warstw pod `?dev` |
| `UI.mel(i, name)` | zabrzmiał krok `i` melodii z wiatru, nuta `name` | podświetlenie w panelu danych |
| `UI.beat()` | błysk pulsara | błysk znacznika na mapie zgrany z dźwiękiem |
| `UI.resize()` | zmiana rozmiaru okna | przeliczenie mapy |
| `UI.frame(t, dt)` | co klatkę; zwraca `true`, gdy scena jest zakryta | kropka, słupki, okładka, mapa; `true` przy otwartej mapie |
| `UI.stage()` | styl obrazu pyta o miejsce; zwraca `{ top, bottom }` i opcjonalnie `mid` (środek obrazu w pionie) | obszar między nagłówkiem a przyciskami/odtwarzaczem; bez haka cały ekran |

Nowa rzecz w silniku, którą trzeba pokazać na stronie: dodać hak tutaj i opisać go w tej tabeli, zamiast sięgać ze silnika do strony.

## Broadcast: jak złożyć stronę

Strona do transmisji (`broadcast.html`, jeszcze nie ma) ładuje silnik bez plików interfejsu:

```html
<script src="https://cdn.jsdelivr.net/npm/tone@14.8.49/build/Tone.js"></script>
<script src="data/snap.js"></script>
<script src="js/icons.js"></script>
<script src="js/hooks.js"></script>
<script src="js/pulsars.js"></script>
<script src="js/data.js"></script>
<script src="js/audio/engine.js"></script>
<script src="js/audio/genres.js"></script>
<script src="js/audio/player.js"></script>
<script src="js/visual/core.js"></script>
<!-- style obrazu, które mają być dostępne, i js/visual/styles.js -->
<script src="js/broadcast.js"></script> <!-- własny wygląd: podpina UI.status, UI.stage itd., startuje dźwięk -->
```

Na stronie musi być `<canvas id="c">`. Reszta (ramka z danymi, nazwa pulsara) to własny wygląd broadcastu, sterowany hakami. Plan transmisji: `docs/BROADCAST.md`.

## Renderowanie filmów (`tools/render.mjs`, od 4.12.2026)

Film na YouTube bez okna i bez głośników: `node tools/render.mjs --psr B0329 --min 10` zapisuje do `renders/` (w `.gitignore`) folder na każdy film: WebM do wgrania (VP9 + Opus, YouTube go przyjmuje), WAV 48 kHz, `opis.txt` (propozycja tytułu i opis po angielsku: pulsar, gatunek, tempo i to, co naprawdę zmierzono w chwili nagrania, z godziną UTC i nazwą sondy) i `miniatura.jpg` (pierwsza klatka po bicie albo błysku od 20. sekundy, `--thumb N` inna sekunda). Adres w opisie: `--site` (na razie GitHub Pages, po zakupie domeny psrfm.com).
- Czarne punkty: karta graficzna w Chrome bez okna rysuje czasem, w losowym miejscu, ciemny obrys prostokąta ok. 6×4 px, także przy samym odczycie płótna. Nie jest to NaN z shadera (strażnik go nie łapie). Każda klatka idzie więc przez płótno na procesorze, a `patchDots()` wypełnia takie punkty średnią sąsiadów; w teście 0 punktów na 61 klatkach (wcześniej ok. 2 na klatkę).

- Dźwięk liczy się offline: silnik gra do `Tone.OfflineContext`, więc nic nie może się spóźnić ani zatrzeszczeć. `Tone.Transport`, `Tone.Draw` i `Tone.Destination` są w Tone 14 przypięte do pierwszego kontekstu, dlatego skrypt podmienia globalne `Tone` na pośrednika, który podaje je z bieżącego kontekstu.
- Zdarzenia obrazu (`Tone.Draw.schedule`: bit, błysk, nuta, akord) są w czasie liczenia dźwięku zapisywane, a potem odtwarzane przy klatkach w sztucznym czasie (`performance.now` podmienione), więc obraz idzie równo z muzyką.
- Dane: z NOAA w chwili startu (bez sieci zapis z 18.10), zamrożone na czas nagrania (`applyLive` wyłączone).
- Przeglądarka: Google Chrome bez okna (`channel: "chrome"`), bo Chromium z Playwrighta nie dekoduje próbek m4a.
- ffmpeg: ten z Playwrighta (tylko VP9, bez kodera dźwięku). Dźwięk do Opus przechodzi przez `MediaRecorder` (odtwarzanie gotowego pliku, bez liczenia). Inny ffmpeg: zmienna `FFMPEG`.
- Opcje: `--fps 30`, `--size 1920x1080`, `--style marble` (na razie sprawdzony tylko Marmur), `--full` (shader w pełnej rozdzielczości; na karcie graficznej zdarzają się pojedyncze czarne piksele), `--cpu` (WebGL na procesorze: czysto i ostro, ale ok. 1 kl./s), `--keep N` (co N-ta klatka jako JPEG do podglądu).
- Głośność: całość jest wzmacniana do −14 LUFS (poziom, do którego YouTube ścisza głośniejsze nagrania; mierzone wg ITU-R BS.1770) z ogranicznikiem z wyprzedzeniem 5 ms na −1 dBFS. Silnik sam gra ok. −20 do −25 LUFS. `--lufs off` zostawia surowy wynik, `--lufs -16` inny cel.
- Do szukania stuków: `--audio-only` (sam WAV), `--mute "Stopa,Bas"` (warstwy z nazw jak pod `?dev`), `--seed 7` (powtarzalne losowanie, ten sam utwór przy tych samych danych). Tak znaleziony 4.12.2026 trzask Stopy w Ambiencie: `"4n"` kończyło się 0,2 ms przed następnym błyskiem i zderzenie obwiedni dawało skok sygnału; teraz sam atak bez puszczania. Trzaski w Veli, Krabie, J0437 i Terzanie to Impuls (iskra), tak ma być.
- Szybkość (komputer autora, test 4.12.2026): dźwięk liczy się ok. 0,6 czasu nagrania, obraz domyślnie ok. 3,8 kl./s, czyli 10 min filmu w 30 kl./s to ok. 1,5 h; plik ok. 100 MB na minutę (VP9, crf 20).

## Sprawdzanie zmian w kodzie

- **Wygląd:** `tests/layout.mjs` zapisuje obliczone style i położenie każdego elementu na komputerze i telefonie (mapa, obraz, otwarte dane), bez dźwięku i bez sieci NOAA:
  ```bash
  node tests/layout.mjs zapisz /tmp/przed.json   # przed zmianą
  node tests/layout.mjs porownaj /tmp/przed.json # po zmianie
  ```
  Sprawdza też, czy nie brakuje żadnego pliku CSS/JS i czy niebo na mapie jest narysowane tak samo. Przy przebudowie bez zmiany wyglądu wynik to „różnic: 0”, ewentualnie ok. 12 różnic o 1 w RGB koloru wiatru na telefonie (płynne przejście koloru, zależne od chwili zrzutu).
- **Działanie:** `node tests/smoke.mjs` (opis w CLAUDE.md). Kroki z czasem („impuls po zmianie stacji”, „stereo z By”) bywają niestabilne na obciążonym komputerze albo gdy w trakcie przyjdzie pomiar NOAA; przy pojedynczym błędzie puścić drugi raz.
- **Safari:** autor słucha w Safari, więc przy zmianach w dźwięku i obrazie sprawdzić też WebKit (Playwright `webkit`, z `Tone.Destination.mute = true`).

## Historia

- **30.11.2026, krok 1: podział na pliki.** Mechaniczny, w tej samej kolejności co w jednym pliku. Zmienna `--mono` zamiast powtarzanego kroju. Porównanie wyglądu: identyczny.
- **30.11.2026, poprawka:** przy podziale zgubiła się linia wczytująca `data/sky.js`, więc mapa rysowała zapasowe tło (gładki pas zamiast gwiazd i płatów Drogi Mlecznej). Porównanie stylów tego nie widziało, bo niebo jest na płótnie; od tej pory `tests/layout.mjs` sprawdza też listę wczytanych plików i odcisk narysowanego nieba.
- **30.11.2026, krok 2: silnik oddzielony od interfejsu.** Haki `UI`; z silnika wyjechały do interfejsu: pasek Live (`tickLive`, wypisanie stanu), włączniki warstw (`renderLayers`), kropka, słupki i okładka odtwarzacza (`js/playerbar.js`), miejsce na obraz (`UI.stage`), mapa w pętli klatek. Do silnika przeszły `fmt` i `FLAT_NAMES`, których używał. Porównanie wyglądu: identyczny.
- **2.12.2026, nowy układ telefonu:** górny pasek, kreski stylów i karta „Sun data”. Karta danych jest wspólna: `#dpanel` raz w HTML, style kart w `app.css`, rama na komputerze w `desktop.css`, na telefonie w `mobile.css`. Kafelki `.stats` są ukryte na obu, do usunięcia, gdy układ się ustali.

## Następne kroki

1. **Telefon i komputer jako osobne pliki interfejsu** (`js/ui/desktop.js`, `js/ui/mobile.js`) przy przebudowie telefonu według Figmy; wspólne elementy (odtwarzacz, karta danych, karta pulsara) raz, w `js/ui/`.
2. **Komponenty CSS:** zebrać powtarzające się przyciski (`.pico`, `.play`, `.vseg`) i karty w jednym miejscu z wariantami, zamiast nadpisywać je osobno w `desktop.css` i `mobile.css`. Przy tym `tests/layout.mjs` pokaże, czy coś się przesunęło.
3. **`broadcast.html`** według przepisu wyżej, gdy przyjdzie czas na etap 1 z `docs/BROADCAST.md`.
4. **Moduły ES** (`import`/`export`) dopiero, gdy granice między plikami się ustalą. Teraz dałyby głównie pracę bez zmiany działania.
