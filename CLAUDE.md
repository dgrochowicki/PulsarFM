# Pulsar FM — kontekst projektu

Notatki dla Claude Code. Projekt powstał w rozmowie z autorem (Dom) 30.10–1.11.2026. Ten plik zbiera ustalenia, żeby nowa sesja nie zaczynała od zera.

## Czym to jest

Pulsar FM to muzyka generatywna i wizualizacja grane **na żywo z danych o pogodzie kosmicznej i z pulsarów**. Mapa nieba działa jak radio: wybierasz pulsar (stację), a on wyznacza gatunek, tempo albo tonację. Dane o Słońcu sterują nastrojem, gęstością, jasnością brzmienia i wydarzeniami.

Hasło robocze: „w kosmosie nie ma dźwięku, więc go robimy”.

Osobny projekt od Aurora Now (`dgrochowicki/Aurora`, prognoza zorzy). Ten sam autor ma też `dgrochowicki/Nightsky` („co dziś widać na niebie”), z którym Pulsar FM może się kiedyś łączyć (np. pulsar nad tobą).

## Technika

- `index.html` (sam układ strony) plus style w `css/`, kod w `js/` (zwykłe skrypty po kolei, wspólny zasięg globalny) i próbki w `audio/` (CC0, opis w `audio/README.md`), bez kroku budowania. Podział z jednego pliku 30.11.2026, mapa plików i następne kroki w `docs/ARCHITEKTURA.md`. **Silnik (dane, dźwięk, obraz) nie dotyka strony**: pokazuje rzeczy przez haki `UI.*` z `js/hooks.js`, które podpina `js/ui.js` (broadcast podepnie własne). **Przy wypuszczeniu podbić `?v=`** w `index.html`: `sed -i '' -E "s/\?v=[0-9]+/?v=$(date +%y%m%d%H%M)/g" index.html`. Język interfejsu: **angielski** (decyzja autora, 8.11.2026); rozmowa z autorem, komentarze w kodzie, narzędzia pod `?dev` i dokumenty zostają po polsku. W interfejsie Chorał to „Chorale”.
- Dźwięk: **Tone.js 14.8.49** z jsDelivr (`Tone.Transport`, `Tone.Draw`; nie przechodzić na v15 bez potrzeby, tam zmieniło się API).
- Obraz: Canvas 2D, własne rysowanie, bez bibliotek.
- Hosting: GitHub Pages z gałęzi `main` (plik `.nojekyll` jest w repo).
- Podgląd jako artefakt w Claude blokuje sieć, lokalizację i czujniki. Dlatego aplikacja ma wbudowany zapis prawdziwych pomiarów NOAA z 18.10.2026 (`const SNAP` w `index.html`) i tryb „Burza” z danymi umownymi (tylko pod `?dev`). **Prawdziwe testy z siecią robić lokalnie lub na GitHub Pages.**
- iPhone: przy włączonym przełączniku wyciszenia Safari wycisza Web Audio.
- Test dymny: `tests/smoke.mjs` (Playwright), opis niżej.

## Źródła danych (obecne)

| Dane | Endpoint | Rola |
|---|---|---|
| Wiatr słoneczny (prędkość, gęstość) | `services.swpc.noaa.gov/json/rtsw/rtsw_wind_1m.json` | wiersze od najnowszego, oficjalna sonda ma `active: true` |
| Bz | `.../json/rtsw/rtsw_mag_1m.json` | jak wyżej |
| Kp | `.../products/noaa-planetary-k-index.json` | ostatni wiersz |
| Rozbłyski | `.../json/goes/primary/xrays-6-hour.json` | pasmo `0.1-0.8nm`, klasa A/B/C/M/X z `flux` |

Odświeżanie co 60 s. Rozbłysk dźwiękowo tylko przy nowym (od klasy C): klasa wyższa niż wszystko z poprzednich 3 godzin, nie przy pierwszym odczycie. Przy chwilowej awarii sieci aplikacja trzyma ostatni pomiar; zapis z 18.10 gra, gdy nigdy nie było danych na żywo albo nie ma ich od 10 minut (`onRecording()`, minuta zapisu na minutę), i sam wraca do Live.

## Mapowanie danych

Wspólne dla wszystkich gatunków (obiekt `E` w kodzie, wartości 0–1):

| Dane | Dźwięk | Obraz |
|---|---|---|
| Prędkość wiatru | jasność brzmienia (filtry), wysokość motywów; w Ambiencie ostatnie 16 minut wyznacza wysokości melodii (`windDegrees`) i barwę pada (`windPartials`) | prędkość cząstek/kresek/fal, korona Słońca |
| Gęstość wiatru | ile się dzieje (gęstość motywów, dodatkowe warstwy) | liczba cząstek/kresek/fal |
| Prędkość × gęstość | – | odległość magnetopauzy (Chapman–Ferraro, kształt Shue) |
| Bz < −2 nT | mroczna skala; wspólny niski bas rośnie z −Bz; skręt na południe to drop (2 takty narastania, ćwierćnuta ciszy, wejście), powrót na północ to takt bez perkusji (19.11.2026, najwyżej raz na 3 min) | kolor (różowy/bursztynowy) |
| Gęstość wyraźnie poniżej mediany z 30 min | w gatunkach z bitem 8 taktów bez perkusji (puls pulsara zostaje, `pulseRole`) | – |
| By (GSM) | stereo: głos melodii w prawo/lewo (`byPan()`, gatunek przepina go przez `B.side()`); bas, stopa i puls na środku (16.11.2026) | – |
| Kp | wysoka poświata (shimmer) | zorza |
| Rozbłysk (C/M/X) | **trailerowe uderzenie**: zawsze prawdziwy bęben wielki (uderzenie, po 2 s pocieranie membrany) i niskie „buuum” z opadającą wysokością (C); M = + przesterowany akord „braam” z otwierającym się filtrem; X = pełny braam z tercją + szum | koła/drganie Słońca/znak f–fff |

Decyzje autora: **żadnych dzwonków przy rozbłysku** (ma być jak w zwiastunie filmu); **bas w techno głęboki**, nie „sztuczny” piłokształtny.

## Pulsary i gatunki

Każdy pulsar ma **tempo z błysków**, tylko przez mnożenie lub dzielenie przez 2, w zakresie 80–160 BPM (`bpmFor()`; Liquid `tempoFloor: 100`). Karta pulsara opisuje to jednakowo (`psrFacts()`).

Wolny pulsar (okres ≥ 0,2 s) ma też błysk słyszalny wprost. Szybki pulsar **gra sam siebie** ciągiem impulsów o prawdziwej częstotliwości i ustala **tonację**: cały utwór transponowany do najbliższej nuty i dostrojony w centach (`musicFor()`).

Automatyczny wybór pulsara używa geolokalizacji i czasu UTC, aby co minutę wybrać najwyżej położony nad horyzontem pulsar z katalogu. Gdy geolokalizacja jest niedostępna lub odmówiona, używa Szczecina; ręczny wybór z mapy wyłącza tryb automatyczny.

| Pulsar | Okres | Gatunek | Uwagi |
|---|---|---|---|
| PSR J2144−3933 | 8,51 s | Drone | głęboki, długi bit co 8,5 s (zamiast gongu, 16.11.2026); ciche szepty w dołkach tła (17.11.2026) |
| PSR B1919+21 | 1,337 s | Chorał | pierwszy odkryty pulsar |
| PSR B0329+54 | 0,7145 s | Ambient | domyślny |
| Geminga | 0,2371 s | Minimal techno | 30/P = 126,5 BPM; błyski = hi-hat na ósemkach. **Autor: „mega”** |
| PSR B0950+08 | 0,2531 s | Deep | 30/P = 118,6 BPM; pomysł autora: akordy z przodu, melodia tym samym brzmieniem jako uzupełnienie |
| Vela | 89,3 ms | Experimental | od 18.11.2026, kierunek Ryoji Ikeda (data.matrix): bez BPM i perkusji, krok = błysk (11,19/s); iskra-spięcie na każdy błysk w stereo, długi niski bas, sonar jako melodia, piknięcie jak monitor, ciche pady |
| Krab | 33,7 ms | Experimental | od 18.11.2026 (gatunek `crab`, wzór Jon Hassell): bez perkusji; trąbka z tłumikiem Harmon z próbek gra melodię z wiatru, miękkie rozstrojone tło w pogłosie, wysoka iskra co 4. obrót krążąca w stereo; wysokości to wielokrotności 29,6 Hz |
| PSR B2255+58 | 0,3682 s | Liquid drum and bass | od 17.11.2026 (wcześniej J0437); 162,9 błysku/min, każdy błysk = uderzenie; z ATNF |
| PSR J0437−4715 | 5,757 ms | Experimental | od 18.11.2026 (gatunek `orbit`): czysty ton 173,69 Hz jako oś, pad z melodią z wiatru, iskra jak w Krabie, miękki bas w dłuższych przerwach; forma z prawdziwej orbity 5,74 dnia (`orbitPhase()`, dane z ATNF) |
| PSR B1706−16 | 0,6531 s | Hip-hop | od 19.11.2026, 91,9 błysku/min, każdy błysk to ćwierćnuta (hi-hat na błysku); boom bap lo-fi z próbek VCSL: stopa, rimshot z klaśnięciem, swing, bas 808, pianino z falowaniem taśmy, wibrafon z melodią z wiatru, trzaski płyty; autor: „śliczne”. Dane z ATNF 2.6.0 |
| PSR B1508+55 | 0,7397 s | Trip-hop | od 19.11.2026, kierunek Massive Attack i Tricky (cechy stylu): 81,1 błysku/min, każdy błysk to ćwierćnuta (tamburyn na błysku); stopa z syntezy w D1 (próbka koncertowego bębna odrzucona: „luźny naciąg”), stary werbel obniżony, perkusja przybrudzona; dubowy bas; smyczki (autor: „piękne”) i klawesyn z melodią z wiatru. Dane z ATNF 2.6.0 |
| PSR B0031−07 | 0,9430 s | Downtempo | od 19.11.2026, 63,6 błysku/min, każdy błysk to ćwierćnuta (niski cajón jak bicie serca; `tempoFloor: 60`, bez mnożenia); kongi, bongosy i shaker dochodzą z gęstością, kalimba (strój wyrównany do nut) w pętli, flet z melodią z wiatru (autor: „cudowny flet”), okrągły bas; przy Bz na południe tylko kalimba, bas i bicie. **Do sprawdzenia w ATNF** (był niedostępny): okres z dokładnością 4 cyfr, położenie z nazwy J0034−0721, opis gaśnięcia na karcie z pamięci |
| PSR J1748−2446ad (Terzan 5) | 1,396 ms | Experimental | od 18.11.2026 (gatunek `terzan`, kierunek Aphex Twin #3): akord co 4096 obrotów (5,7 s) narasta i rozpływa się w następny, bas idzie dalej, gdy melodia stoi, jedna nuta melodii z wiatru na takt, iskra co 128 obrotów, ton 716 Hz cicho wewnątrz akordu |

Okresy i położenia są z pamięci modelu (literatura/ATNF). **Do zweryfikowania z katalogiem** przy etapie 2.

Pełny opis syntezy i instrumentów: `docs/DZWIEK.md` (aktualizować przy zmianach w `GENRES`). Muzyka to reguły, nie model AI: każdy gatunek w `GENRES` ma `make(B)` zwracające `{ nodes, tun, step(t, s, bar), pulse?(t) }`. Melodie to klasa `Motif` (fraza, która się powtarza i co kilka taktów mutuje), żeby było słychać melodię, a nie losowe nuty.

**Zasada autora (3.11.2026): jedne dane, jedna melodia.** Nuty i pauzy melodii są wspólne dla wszystkich gatunków (`windMelody()`) i zmieniają się przy nowym pomiarze; styl należy do gatunku.

**Zasada autora (3.11.2026): każdy pulsar to inna muzyka.** Gatunki mogą być podobne, ale zawsze coś musi być inne, poza tempem przede wszystkim instrumenty.

**Podział autora (17.11.2026): wolne pulsary to zwykłe gatunki, szybkie to muzyka eksperymentalna.** Wolny pulsar (okres ≥ 0,2 s) gra rytm, więc dostaje zwykły gatunek. Szybki (< 0,2 s) gra ton, więc dostaje mroczną muzykę eksperymentalną w duchu Aphex Twina (kierunek, nie kopiowanie utworów); drgający pierścień na mapie to znak „tu jest dziwnie”. Wspólny pomysł dla szybkich: skala budowana od dokładnej częstotliwości pulsara (dźwięki między naszymi nutami) zamiast strojenia całego utworu do najbliższej nuty. Każdy szybki inaczej:
- Vela (11 Hz, poniżej słyszalności): zrobiona 18.11.2026 (gatunek `vela`, flaga `flashes`: zamiast BPM „11.2 flashes/s”), Glitch usunięty;
- Krab (30 Hz): zrobiony 18.11.2026 (gatunek `crab`); terkot 30 razy na sekundę autor odrzucił („pierdzenie”), gra iskra co 4. obrót; kod Dubu został nieużywany, czeka na wolny pulsar;
- J0437 (174 Hz): zrobiony 18.11.2026 (gatunek `orbit`), ton pulsara jako oś utworu; gatunek `soon` (cisza) został w kodzie tylko dla testu dymnego;
- Terzan 5 (716 Hz): zrobiony 18.11.2026 (gatunek `terzan`), kierunek #3 zamiast zepsutej pozytywki; autor: „podobny do J0437, ale jednak nieco inny”.
Liquid (wzór: LTJ Bukem, Calibre) przeniesiony 17.11.2026 na B2255+58 (162,9 BPM, prawie jak wcześniej 162,8). Zasada autora: tempo z samych błysków, bez mnożenia, jeśli się da; pulsar z 81 błyskami na minutę to tempo hip-hopu, R&B, trip-hopu, nie liquidu (B1508+55, 0,7397 s, 81,1/min, kandydat na trip-hop). Dub do decyzji: też może dostać wolny pulsar.

**Kolejne gatunki (autor, 19.11.2026): dub, hip-hop, trip-hop.** Kandydaci z ATNF 2.6.0, tempo z samych błysków: hip-hop B1706−16 (91,9/min, zrobiony 19.11.2026); trip-hop B1508+55 (81,1/min, zrobiony 19.11.2026); downtempo B0031−07 (63,6/min, zrobiony 19.11.2026); dub B0820+02 (69,4/min, okrąża białego karła raz na około 3,4 roku, okres orbity do sprawdzenia w ATNF). **Autor (19.11.2026): nic nie mnożymy ani nie dzielimy w nowych gatunkach**; pulsar poniżej 80/min dostaje `tempoFloor` (np. 60), żeby grał w tempie błysków. Mnożą i dzielą tylko starsze: J2144 ×16, B1919 ×2, Geminga i B0950 ÷2 (do ewentualnej zmiany, jeśli autor zechce). Stary kod Dubu w `GENRES` można wziąć na start. Lista gatunków jest otwarta (autor, 19.11.2026: dodajemy w wolnej chwili); kandydaci z pulsarami w `docs/POMYSLY.md`, „Pomysły na gatunki”.

## Style graficzne

Pierwszy i domyślny od 26.11.2026 jest **Marmur** („Marble”, autor: „główna wizualizacja”): marmurkowanie WebGL ze szkicu dashboardu, paleta na pulsar (`MARBLE_PAL` wg gatunku, przejście 2 s), wiatr = prędkość płynięcia, gęstość = drobność wzoru, Bz na południe ściemnia i różowi, błysk/bit rozjaśnia żyłki, rozbłysk rozświetla; liczony w ok. 960 px szerokości; bez WebGL rysuje Grzbiety. Dalej szkice nowych kierunków z `docs/WIZUALIZACJE.md`: **Grzbiety** (wcześniej domyślny), **Fale** (Słońce w środku, fale we wszystkie strony; od 8.11.2026 to dawne Rings: grube linie, których grubość wzdłuż obwodu to widmo dźwięku jak w Grzbietach, basy na dole; fala przy Słońcu żyje z muzyką, odpływając zastyga; stare cienkie Fale usunięte), **Cymatyka**, **Zorza** („Aurora”, od 26.11.2026 zamiast Koloru: shader jak Marmur, zasłony światła w kolorach pulsara; Kp i Bz = wysokość i jasność, wiatr = falowanie, gęstość = promienie, Bz na południe = czerwień u góry, bit = jasny dolny brzeg; wspólne `makeShader()`/`runShader()`) (kod w sekcjach „Kierunek” w `index.html`, numeracja jak w `docs/WIZUALIZACJE.md`). **Struny** („Strings”, od 2.12.2026 w miejsce Bauhausu; autor: „zajebiste”, „jest super”): na każde uderzenie twarde cięcie na zupełnie nowy kształt ze strun (9 rodzajów kadrów), odbitych jak farba w kolorach pulsara (`js/visual/strings.js`; maska 2D i shader; cięcia z `vis.cut()` w `onStep`, poniżej 3 na sekundę; nuta melodii podmienia płat, rozbłysk rozsadza struny, od M odwraca kolory; bez dźwięku kadr stoi). **Zasada autora (2.12.2026): nowe efekty mają być „mega zarąbiste, a nie zwykłe”**, nie za czyste i nie za idealne, ze zmianami na bit jak w klipie. Potem stary styl **Oscyloskop** (jedna świecąca linia; Słońce to kształt fali dźwięku z `Tone.Waveform`). Autor: Słońce i Ziemia w wersji dosłownej były „zbyt dosłowne”; szuka abstrakcji, z której nadal wiadomo, o co chodzi. Kierunek graficzny **niezdecydowany**; obecne style autor uznał za „dość łopatologiczne”. Nowe propozycje z opisem i rekomendacją: `docs/WIZUALIZACJE.md`. Linie pola, Partytura i Kosmos usunięte na prośbę autora (2.11.2026).

Wybór pulsara: mapa całego nieba na cały ekran, prostokątna (RA 12h w środku, rośnie w lewo). Tło z danych, nie ze zdjęcia: `data/sky.js` (z d3-celestial, źródła i licencja w `data/README.md`). Autor wybrał wariant „Płaty” (7.11.2026): Droga Mleczna jako płaty w 5 odcieniach i gwiazdy do 5,8 mag. Pozostałe warianty zostają na później, do łączenia: `?dev&niebo=b` (płaty i gwiazdozbiory), `c` (kontury Drogi Mlecznej), `d` (gwiazdy w kolorach z B−V i gwiazdozbiory). Każdy pulsar miga w swoim prawdziwym rytmie (złote światło); szybkie mają drgający pierścień. Od 28.11.2026 (Safari grzało komputer) niebo rysuje się na płótnie raz, a pulsary to elementy strony nad nim (`makeSkyMarks()`), migające przez Web Animations (liczone przez przeglądarkę, bez rysowania co klatkę; grający zgrywa błysk z uderzeniem w `skyBeat()`, po wyjściu z mapy animacje stoją). Od 19.11.2026: gwiazdy lekko przygaszone i chłodniejsze (mocniejsze przygaszenie autor uznał za za ciemne), Podziałka (26.11.2026): godziny RA co 3h u góry pasa i deklinacja co 30° przy lewej krawędzi, JetBrains Mono 10 px, 35% bieli; napis „galactic centre” usunięty. Od 26.11.2026 (projekt autora): każdy pulsar to kropka 4 px i okrąg 14 px z kreską 2 px, szybkie zamiast okręgu mają drgającą gwiazdkę tego samego rozmiaru; błysk bez zmian. Podpis po prawej (przy prawej krawędzi po lewej), JetBrains Mono 12/16, biały; wybrany ma podpis w białej pigułce (90%, wysokość 20, zaokrąglenie 10) z ikoną Play 8 px i czarnym napisem (celownik usunięty). Po najechaniu myszką pod podpisem gatunek i tempo tym samym krojem. **Autor nie chce listy, tylko wybór z grafiki.**

## Interfejs (projekt autora z Figmy, 8.11.2026, druga wersja wieczorem)

Ekrany wzorcowe: `docs/research/Pulsar 1600_00.png` (mapa) i `Pulsar 1600_01.png` (mapa z danymi i informacją o pulsarze); ikony z `docs/icons/*24.svg` (rysowane 18 px, biały 70%). Te pliki to materiały autora, nie commitować.
- Komputer: „Pulsar.fm” w lewym górnym rogu (klik = okienko „czym to jest”; przy pierwszym wejściu, `localStorage` `pfm.seen`, to okienko pokazuje się samo na środku ekranu, autor 9.11.2026). U góry na środku pasek `#livebar` na szerokość odtwarzacza (420 px): czerwona ikona satelity z sygnałem (`docs/icons/Stalite_24.svg`, autor 9.11.2026) + „Live · SOLAR-1 at L1” po lewej (nazwa aktywnej sondy z pola `source` w danych NOAA RTSW, `craftName()`; 10.11.2026 aktywna była SOLAR-1, dawniej DSCOVR/ACE), po prawej „measured 21:19”, godzina ostatniego pomiaru. Odliczanie do następnego pomiaru autor odrzucił (10.11.2026): różne na każdym urządzeniu, bo liczyło do naszego pobrania, a nie do pomiaru; zasada: nie wymyślamy danych, pokazujemy to, co przyszło. Przy nowej minucie pomiaru przez 3 s „new data” na żółto; w panelu danych na komputerze świecą na żółto same wartości, które się zmieniły (`packetChanged`, autor 26.11.2026: ramka nie mówiła, o co chodzi), na telefonie zostały żółte obwódki kafelków (`tickLive()`, `packetAt`).
- Nad odtwarzaczem, na komputerze i telefonie tak samo (autor, 9.11.2026), rząd trzech przycisków na szerokość odtwarzacza (`.side`): satelita (dane ze Słońca, żółty gdy włączony, `localStorage` `pfm.data`, domyślnie schowane) | **na środku przejście mapa/obraz** (`#sideView`: na mapie fala, na obrazie iskierki) | na obrazie oko (styl), na mapie Auto (`#sideAuto`). Włączone Auto wygląda jak włączone dane. Przycisk w odtwarzaczu (`#psrBtn`) i Auto w rogu mapy są schowane. Dane na komputerze (projekt autora, 26.11.2026): panel `#dpanel` 300 px w prawym dolnym rogu nad odtwarzaczem, karty jedna pod drugą jak akordeon (jedna rozwinięta, klik w nagłówek rozwija albo zwija): Solar wind (rozwinięta na start: wykres 16 minut wiatru z kółkami na krokach z nutą, „Melody” z nazwami nut, pod kreską Density z siatką 16 kroków, żółte kroki z nazwą nuty, „Rhythm N / 16 steps”; przy graniu krok, który zabrzmiał, zapala się na żółto w siatce, w Melody i na wykresie (`E.mel(i, t)` w każdym gatunku, `melLight()`); wszystko z `windMelody()` i skali grającego gatunku), Temperature (proton_temperature, jeszcze nie w muzyce; przełącznik K / °C, `localStorage` `pfm.temp`, wartość do setek), Magnetic field (Bz, By, Bt), Kp, Solar flare; w rozwinięciu krótki opis roli w muzyce. Autor dośle szczegółowe wizualizacje kart. Stare kafelki `.stats` zostają na telefonie. Pasek Live na komputerze w prawym górnym rogu. Styl obrazu na komputerze: pigułka `#spill` nad odtwarzaczem (nazwa = następny styl, kropki = wybór), tylko na obrazie.
- **Komputer od 19.11.2026 (projekt autora `Pulsar 1600_main.png`)**: odtwarzacz 826×70: kropka, nazwa, linia „AMBIENT · 84 BPM” (mono; Rotation usunięte, autor 19.11.2026: zabierało miejsce, jest na karcie), panel nie zmniejsza się po kliku, słupki zaczynają się w stałej odległości od nazwy i wypełniają miejsce do Play, słupki jak analizator widma w radiu (`drawPlayerWave()`, autor 19.11.2026: stoją w miejscu, każdy ma swoje pasmo, basy z lewej, wyższe pasma podbite), Play | przełącznik mapa/obraz (`.vseg`, od 26.11.2026: ramka wokół całego przełącznika, wybrana ikona ma tło i 80% bieli, wysokość 42 z przyciskami 36 i 2 px od ramki, pozostałe przyciski w panelu 42 px, Star24 = mapa, Waveform24 = obraz; `#sideView` nad odtwarzaczem na komputerze schowany) | Shuffle (`#shuffleBtn`) i Auto (`#autoBtn`, ikona GpsFix): od 26.11.2026 dwie ikony on/off, wykluczają się, klik we włączoną wyłącza, ręczny wybór pulsara wyłącza obie, opisy w podpowiedziach („changes every 3 min”, „highest pulsar in your sky”; menu z opisami autor zamienił na ikony tego samego dnia); Shuffle co 3 min grania losuje pulsar spoza 4 ostatnich (włączony przed Play: Play zaczyna od losowego, jak w Spotify, 30.11.2026), przejście jak przy zmianie stacji, pod `?dev` co 30 s; Auto nad odtwarzaczem na komputerze schowane, na telefonie zostaje; pomysł na później: Shuffle + Auto razem = losowanie tylko spośród pulsarów nad horyzontem, dane (`#dataBtn`, zastępuje słoneczko w rzędzie nad odtwarzaczem). Przycisk Live usunięty (autor, 26.11.2026); Replay 3 h pod `?dev` w przełączniku trybu. Zasada ikon autora: domyślnie 40% bieli, włączona ma ramkę i 80% bieli. Ikony losowania i danych z `docs/icons` (Shuffle24, Data_24); czekają też Dasboard24 i Waveform24 (menu z lewej w dashboardzie). Rząd nad odtwarzaczem na komputerze: mapa/obraz i styl/Auto. Telefon na razie po staremu (autor: zrobimy go inaczej później). Kierunek na przyszłość: dashboard (pas mapy na górze, pod nim pulsary na niebie z żywymi miniaturami, niżej dane z panelem szczegółów z boku); szkic w `docs/research/szkic-dashboard.html`.
- Odtwarzacz na dole na środku (telefon; wcześniej też komputer, 420×70, jak w odtwarzaczach: najpierw co gra, Play na końcu): kropka migająca z pulsarem, nazwa, „gatunek  BPM”, jasny przycisk Play (przejście mapa/obraz jest w rzędzie nad nim). Klik w panel pokazuje informację o pulsarze nad nim (uchwyt u góry, litery 13 px); klik w panel albo w informację ją chowa, też Esc.
- **Telefon, nowy wygląd (projekt autora w Figmie, 29.11.2026, wdrażany kawałkami; makiety i SVG w `docs/research/mobile/`).** Zrobione: odtwarzacz na całą szerokość przy dolnej krawędzi, #121212, wysokość 66 px + bezpieczny margines, górne rogi 18; żywa okładka 42×42 (zaokrąglenie 12, marmur pulsara w osobnym małym kontekście WebGL 84×84, `drawCover()`, punkt pulsara błyska z pulsarem), nazwa JetBrains Mono 15/500, linia „AMBIENT • 84 BPM • 0.71 s” mono 12 (70%, kropki i okres 40%), Shuffle i Play 42×42 (Play biel 30%); nad odtwarzaczem gradient 68 px do #121212 przy 50%. Krój bezszeryfowy w Figmie to Geist (aplikacja ma systemowy). Kartę pulsara autor zaprojektuje jak ekran albumu w odtwarzaczu (wzór: wavs.com, pełny ekran od dołu, 300 ms, przesuwanie w bok i poprzedni/następny przy Play). Kierunek nawigacji (rozmowa 29.11.2026, autor: „brzmi mega rozsądnie”): bez przełącznika mapa/obraz; mapa to „przeglądanie” (ekran startowy), a stuknięcie w odtwarzacz otwiera pełny ekran „teraz gra”: na górze wizualizacja zamiast okładki albumu (przesunięcie w bok zmienia styl albo pulsar), niżej dane pulsara z karty, strzałka w dół wraca na mapę. Autor projektuje ten ekran razem z kartą pulsara. Uściślenie (szkic `docs/research/mobile/szkic-teraz-gra.html`, 30.11.2026, autor: „wygląda nieźle”, poprawki robi w Figmie): start to mapa z hero bez odtwarzacza (nic nie wybrano; jeden przycisk „Play the pulsar above you” = Auto, albo stuknięcie w pulsar); karta pulsara wysuwa się nad żywy obraz (pas obrazu widać nad nią), ma pełne sterowanie (Shuffle, poprzedni, Play, następny, Auto) i słupki w kolorze pulsara; ściągnięta w dół zostaje niskim odtwarzaczem (ten sam co na mapie), obraz na cały ekran, przesunięcie w bok zmienia styl; „˅ Map” w lewym górnym rogu (albo przeciągnięcie w dół) wraca na mapę. Okładka to zawsze marmur w kolorach pulsara, niezależnie od stylu obrazu (okładka = co gra, styl = jak oglądam). **Karta pulsara zrobiona 30.11.2026** wg `Pulsar _mobile pulsar info.svg` (`js/nowplaying.js`, `#np`): klik w odtwarzacz wysuwa ją od dołu na cały ekran (300 ms), zamknięcie X albo Esc; okładka to kopia okładki z odtwarzacza, treść z `cardFacts()` (wspólna z okienkiem na komputerze); treść przewija się, sterowanie stoi na dole: Shuffle, poprzedni (historia słuchanych `psrBack`, przygaszony bez historii), Play 56 px, następny (losowy jak Shuffle; Shuffle zostaje, Auto się wyłącza), Auto; słupki 1 px co 4 px w #FC3661. W Safari (ok. 680 px wysokości) wolne pulsary mieszczą się bez przewijania, szybkie (dłuższe „How it plays”) przewijają się o kilkadziesiąt px. Jeszcze bez: obrazu pod kartą, niskiego odtwarzacza po ściągnięciu, hero, „From the Sun”. **2.12.2026, nowy układ telefonu wg makiet w `docs/research/mobile/nowe/` (zastępuje kierunek „teraz gra” z 29–30.11 i szkice; autor: „to, co mamy na desktopie”):** mapa i obraz równorzędne. Górny pasek `.mtop`: przełącznik mapa | obraz po lewej, nazwa na środku, Auto (`#mAuto`) i dane ze Słońca (`#mSun`, satelita miga na czerwono, gdy dane idą na żywo) po prawej. Pasek Live tylko, gdy dane nie idą na żywo. Na obrazie kreski stylów `#sDots` (7) i przesuwanie w bok zmieniają styl. Odtwarzacz 70 px, półprzezroczysty. Karta pulsara: najpierw jak gra, potem „About” i fakty, poświata i słupki w kolorach pulsara. Karta „Sun data” (`#sun`, na komputerze `display: contents` wokół tego samego `#dpanel`; style kart w `app.css`): droga Słońce–L1–Ziemia z czasem dotarcia z bieżącej prędkości (`drawWay()`), By i Bz jako słupki; Bt schowane także na komputerze, bo nie gra. Poprawki autora z 2.12: obie karty zwija ruch palcem w dół (`swipeDown()`, tylko z góry treści); zmiana stylu to krótkie przenikanie (`fadeStyle()`, `#cFade`), a ramka na kreskach płynnie przejeżdża; kreski (co 6 px) znikają 3 s po wejściu na obraz albo dotknięciu go (`showDots()`); każdy styl wchodzi pod półprzezroczysty odtwarzacz (`UI.stage`); pasek `.edge` #121212 przy dolnej krawędzi ma dać kolor dolnemu paskowi Safari (do sprawdzenia na iPhonie); jeden wzór przycisków w `mobile.css` (górny pasek: tło 10% czerni). Do decyzji autora: miejsce przełącznika (może na dole), które style zostają, czy pod kartą danych ma być odtwarzacz. Stary opis telefonu:
- Telefon (≤640 px), projekt autora 9.11.2026 (`docs/research/Pulsar _visual_mobile.png`, `Pulsar _map_mobile.png`): nazwa 16 px jak na komputerze, pasek Live 4 px pod nią; pomiary, ich podpisy i linia „Ambient 84 BPM” 11 px; pod nazwą pasek Live na całą szerokość; marginesy po bokach min. 24 px. Rząd przycisków jak wyżej, niższy (30 px); obraz sięga pod niego do odtwarzacza. Nad nim same pomiary z jednostką, kolor rośnie z siłą (wiatr, gęstość, rozbłysk: biały → żółty → czerwony; Bz różowy, Kp zielony); klik w rząd pokazuje podpisy (kafelki rosną w pionie). W odtwarzaczu dodatkowo „Rotation: 0,71 s”. Obraz sięga do odtwarzacza, przyciski leżą na nim.
- Kafelki: tło #C4DDFF 10% (na lekko przyciemnionej podkładce, bez rozmycia ze względu na koszt), zaokrąglenie 18 px, wartość z jednostką jednym krojem. Podpis roli w kolorze z obrazu (Bz różowy, Kp zielony).
- Informacja o pulsarze (`infoHTML()`, projekt autora 18.11.2026): nazwa, opis (`desc`, 2–3 zdania z faktami), tabelka Rotation/Flashes/Distance/Genre/Tempo/Key, „How it plays” z `psrFacts()`. Odległość z katalogu ATNF (`dist` w kpc, na karcie w latach świetlnych). **Aplikacja startuje od mapy** (autor, 8.11.2026), po Play zostaje na mapie; wybór stylu obrazu z mapy od razu przechodzi do wizualizacji. Na mapie u góry po prawej zostaje Auto.

## Tylko prawdziwe dane

Decyzja autora (2.11.2026): słuchacz niczego nie wywołuje sam. Słuchacz ma tylko Live (decyzja autora, 8.11.2026: przełącznik Live/Replay usunięty, nagranie włącza się samo przy braku danych). U góry na środku jest pasek `#livebar`: „Live · SOLAR-1 at L1 … measured 13:52”, przy kłopotach „Live · waiting for NOAA … last 13:52” albo „Recording · 18 Oct 2026”. Przycisk trybu z Replay 3 h zostaje pod `?dev`. Przycisk Burza, „Wywołaj rozbłysk” i suwaki działają wyłącznie pod adresem z `?dev`, do dopracowywania obrazu. Pod `?dev` są też włączniki każdej warstwy dźwięku z nazwą (pole `mix` w `make()` gatunku): używać tych nazw w rozmowie z autorem. Nazwy to role, takie same we wszystkich gatunkach (autor, 17.11.2026): Melodia, Akordy, Tło, Bas, Stopa, Werbel, Hi-hat itd., a nie instrumenty (np. nie „Piknięcia”, tylko „Melodia”). Włączniki pokazują się dopiero po Play.

## Plan (zatwierdzony przez autora 1.11.2026)

Zasada: każde nowe źródło danych dostaje **jedną wyraźną rolę**, żeby nie zrobił się szum.

**Etap 1**
- [x] GitHub Pages działa, sprawdzone na żywo 1.11.2026: NOAA (CORS) i SDO.
- [x] **Pulsar nad tobą**: z lokalizacji (geolokalizacja, fallback Szczecin) i czasu wybrać pulsar najwyżej nad horyzontem; muzyka zmienia się w ciągu nocy. Ręczny wybór z mapy zostaje i wyłącza tryb „auto”.

**Etap 2**
- [ ] Kilkaset pulsarów z katalogu ATNF na mapie; gatunek automatycznie wg okresu, 8 obecnych jako wyróżnione z ręcznymi gatunkami.
- [ ] Pobranie katalogu: `pip install psrqpy`, potem `QueryATNF(params=['JNAME','BNAME','RAJD','DECJD','P0','S1400','DIST','PB','ASSOC','TYPE'])` i zapis do `data/pulsars.csv` (lub JSON). Odfiltrować jasne/znane, żeby mapa była czytelna.
- [ ] Zweryfikować okresy i położenia 8 obecnych pulsarów.
- [ ] Pulsary podwójne (`PB`): lekkie falowanie rytmu (swing/vibrato) z orbity.
- [ ] Na telefonie mapa jest mała: przybliżanie palcem.

**Etap 3: nowe głosy**
- [ ] Promienie kosmiczne: monitor neutronów (np. Oulu, NMDB), liczba cząstek co minutę → ciągła faktura/szum.
- [ ] Przelot ISS (CelesTrak + satellite.js) → krótki motyw melodyczny, gdy stacja jest nad słuchaczem.
- [ ] Fale grawitacyjne: publiczne alerty LIGO/Virgo/KAGRA → rzadkie wielkie wydarzenie. **Odłożone (autor, 19.11.2026)**: ostatni prawdziwy alarm w GraceDB z 18.11.2025, od roku tylko zdarzenia testowe (MDC). GraceDB i GCN nie mają CORS, więc potrzebny automat GitHub Actions zapisujący `data/gw.json`. Wrócić, gdy detektory ruszą.
- [ ] Ruch telefonu (DeviceOrientation, na iOS wymaga zgody) → filtr i przestrzeń.

**Muzyka najpierw (decyzja autora, 2.11.2026)**
Na razie muzyka ważniejsza od obrazu. Autorowi podoba się brzmienie gatunków z aplikacji: nie budować nowych od zera, tylko podmieniać w nich źródło nut.
- [x] Ambient: wiatr pisze wysokości melodii, głębszy i dłuższy bit.
- [x] Pad w Ambiencie: barwa z wiatru (`windPartials`), wybrana przez autora po porównaniu.
- [ ] Pomysł do sprawdzenia: chór magnetosfery (University of Iowa, space-audio.org, licencja do potwierdzenia: strona główna CC BY 4.0, stopka podstrony „All rights reserved”). Jako ciągły pad nie zadziałał, „prawie nie gra”, ale same dźwięki autorowi się podobały; może rzadkie wydarzenie zamiast tła.
- [x] Ambient: nuta melodii tylko przy wyraźnej zmianie wiatru (`windChange`), jeden pomiar na ósemkę; gęstsze tło, akord co około 11 s.
- [x] Ambient, wnioski z porównania z Brain.fm (nagranie autora): prawdziwe próbki zamiast syntezy, melodia na harfie, niska warstwa rytmiczna na kontrabasie pizzicato (marimba była za wysoka i za głośna). Autor: syntetyczne brzmienia są słabe, syntezowana niska warstwa brzmiała „jak żaba”.
- [ ] Do sprawdzenia dalej: cichy wysoki akcent, próba drżenia 18 Hz. Werbel na 2 i 4 autor odrzucił („za głośno, nie pasuje”); gra najcichszy `snare1_pppp` raz na takt, „żeby było wolno”.
- [ ] Testy słuchowe: autor słucha w Safari, więc sprawdzać też w WebKit.
- [x] Melodia z wiatru we wszystkich gatunkach. Deep i Techno zrobione: akordy z przodu, plama w tle, powtarzalna fraza z wiatru; Acid i Bas górny usunięte (autor, 3.11.2026), melodia techno na syntezatorze, nie z próbek.
- [ ] Techno, pomysły od producentów z Instagrama: trzy pasma (ciało 250 Hz–1 kHz, ugryzienie 1–4 kHz, powietrze 4 kHz+) i warstwy o różnych długościach pętli (bas 0,25 taktu, shaker 0,5, hi-hat 1, syntezator 8). Wykres orbit z tych pętli to też pomysł na obraz.
- [ ] Pomysły: strojenie zamiast przełączania pulsarów, bez odlotu z Ziemi; nazwa „wiatr dotrze za N minut”; docelowo stream.

**Następne kroki (pomysły autora, 3.11.2026)**
- [ ] Nowe style pod tempo pulsara, około 90 BPM. Hip-hop na B1706−16 zrobiony 19.11.2026. Potem R&B na B1859+03 (91,5 błysku/min wg ATNF), wyraźnie innymi instrumentami, najlepiej z prawdziwym pianinem elektrycznym (w VCSL jest „FM Piano” z TX81Z; pianino i wibrafon zajęte przez hip-hop). Inni kandydaci: B0834+06, B1237+25.
- [ ] Rock i pop przy około 90 BPM: odłożone. Rock tylko, jeśli w bibliotekach CC0 są dobre gitary; pop stoi na wokalu i refrenie, których nie mamy.
- [ ] Akordy z wiatru wszędzie, ta sama zasada co melodia: wspólne akordy i ich kolejność, tempo zmian przy stylu. Autor jeszcze się zastanawia. Najpierw próba na Ambiencie, porównanie ze słuchu; ostrożnie z Ambientem i Chorałem.
- [ ] Forma utworu z danych zamiast zegara: zrobione 19.11.2026 (drop z Bz, oddech, przerzedzenie z gęstości; opis w `docs/DZWIEK.md`), czeka na odsłuch autora. Ewentualnie dalej: dłuższy łuk (wyciszenie, wejście, kulminacja w skali kilku minut).
- [ ] Deep i Geminga: klaps i hi-haty są cicho; inna perkusja i bas w każdym z nich. Szepty to imitacja, ewentualnie prawdziwe nagranie CC0.
- [ ] Dopracować Chorał i Dub (przy 111 BPM i z melodią w basie): wciąż stare brzmienia z syntezy.
- [x] Szybkie pulsary po kolei na muzykę eksperymentalną (podział wyżej, 17.11.2026). Liquid na B2255+58; Vela, Krab, J0437 i Terzan 5 zrobione 18.11.2026.
- [ ] Szybkie pulsary (Vela, Krab, J0437, Terzan 5): animacja pierścienia zostaje (autor, 16.11.2026: „w sumie fajnie”; prawdziwych 11–716 Hz oko nie zobaczy, a szybkie miganie byłoby niebezpieczne), ale muzykę „z nich” trzeba dopracować. Pomysł: skoro słychać je jako ton, zrobić z tonu pulsara oś utworu (dron, wokół którego wszystko się buduje), a nie tylko tło.
- [ ] J0437, pad: autor (18.11.2026): zostaje na razie, ale „organowy charakter mi nie siedzi”; „czasem jak dźwięk się zaczyna, jest fajnie”, więc przy powrocie zacząć od tego, co dzieje się w pierwszych sekundach nuty, i utrzymać to dłużej. Wzór: Aphex Twin, #3 (nagranie autora `docs/research/AT#3.m4a`, nie commitować). Z pomiaru: prawie czyste tony 150–300 Hz, każdy pływa o 5–14 centów, szum wokół dźwięków, cichy ogon alikwotów do kilku kHz. Odrzucone: piła, PWM z taśmą, ciemniejszy filtr.
- [ ] Vela, bas: autor (18.11.2026): „to jeszcze nie to”, wrócić do niego później. Teraz: sinus 45 Hz (4 × F) z 2. harmoniczną, szybkie wejście, trwa około 3 s, co 64 błyski i przy nowym pomiarze (`bassBus` −7 dB). Odrzucone wcześniej: drżenie („bububu”), buczenie piły, opadająca wysokość („jak bęben”), wolne wejście („jak pad”), za cichy („ginie w tle”).
- [ ] Liquid: autor chce porównać z ulubionymi utworami LTJ Bukema i Calibre (nagranie telefonem do `docs/`).

**Charakter techniczny i ekran „Signal” (autor, 10.11.2026)**
- [ ] Pomysły zebrane w `docs/POMYSLY.md`: typografia danych, nazwa sondy i licznik pakietów w pasku Live, czas przelotu wiatru, osobny ekran „Signal” (dane → dźwięk), pięciolinia z wykresu wiatru, nazwa i domeny. Autor najpierw projektuje w Figmie, potem wdrażamy.
- [ ] Wyrównać głośność gatunków i dodać limiter (suwak głośności niepotrzebny). Gatunek ma pole `level` (dB na całej szynie gatunku, 18.11.2026): Vela −4, Krab −7,5; cel to około −36 dB z A-ważeniem, jak większość pulsarów. Trąbka w Krabie −18 dB (autor, 18.11.2026): przy −14 dominowała na głośnikach laptopa, przy −21 ginęła. Kiedyś sprawdzić wszystkie gatunki na lepszych głośnikach.
- [x] Pomysł autora (18.11.2026): przycisk „losowo” jak w Spotify, co około 3 minuty płynnie na inny pulsar. Zrobione 26.11.2026 (Shuffle w odtwarzaczu na komputerze).

**Później / do rozważenia**
- [ ] Porównanie z Lyria RealTime (Google, Gemini API): model AI sterowany opisem gatunku + `bpm`, `density`, `brightness`. Możliwa hybryda: Lyria gra tło w gatunku pulsara, a pulsar i rozbłyski zostają w Tone.js. Wymaga klucza API i małego serwera.
- [ ] Wybór kierunku graficznego: szkice z `docs/WIZUALIZACJE.md` (bez usuniętych Linii pola) są w przełączniku. Autor po obejrzeniu Fal: „to jeszcze nie to”, sam jeszcze nie wie, co dalej. Autor wybiera; niewybrane style usunąć.

## Test dymny

```bash
npm i -D playwright && npx playwright install chromium
node tests/smoke.mjs
```

Przy przebudowie kodu bez zmiany wyglądu: `node tests/layout.mjs zapisz przed.json` przed zmianą i `node tests/layout.mjs porownaj przed.json` po niej (opis w `docs/ARCHITEKTURA.md`).

Sprawdza: brak błędów strony, start dźwięku, wszystkie gatunki grają (RMS > 0), rytm po zmianie stacji i po Stop/Play, ciszę po Stop, echo i strojenie, rozbłyski, awarię sieci, wznowienie dźwięku, dane bez klatek animacji, stereo z By; screenshoty stylów w `tests/out/`.
