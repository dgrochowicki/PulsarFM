// ---------- Lista stylów obrazu ----------
const STYLES = { marble: drawMarble, ridges: drawRidges, waves: drawRings, cymatics: drawCymatics, aurora: drawAurora, strings: drawStrings, tracks: drawTracks, flight: drawFlight };
// Kolejność i nazwy stylów w interfejsie (pigułka na komputerze, kreski na telefonie).
const STYLE_LIST = [["marble", "Marble"], ["ridges", "Ridges"], ["waves", "Waves"], ["cymatics", "Cymatics"], ["aurora", "Aurora"], ["strings", "Strings"]];
// Ścieżki (szkic, 7.12.2026) tylko pod ?dev.
if (TRK.on) STYLE_LIST.push(["tracks", "Tracks"]);
// Lot (szkic, 8.12.2026) tylko pod ?dev.
if (FLT.on) STYLE_LIST.push(["flight", "Flight"]);
