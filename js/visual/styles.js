// ---------- Lista stylów obrazu ----------
const STYLE_NOTES = {
  marble: "Paint marbling in the pulsar's colours. Flow: wind speed, fineness: density, darker and pinker: Bz south, bright veins: the pulsar's beat, a flash: solar flare.",
  ridges: "One line per pulsar turn: the shape of the sound right now. Colour: Bz, tremble: wind, tall peak: flare.",
  waves: "Waves that carry the sound: the newest wave swells with the music (bass at the bottom, highs at the top) and keeps that shape as it travels out. Shape: wind, thickness: density, colour: Bz and Kp.",
  cymatics: "Sand settles into the figure of the current chord. Amount: wind density, shaking: speed, colour: Bz.",
  aurora: "Curtains of light in the pulsar's colours. Height and brightness: Kp and Bz, sway: wind speed, rays: density, red on top: Bz south, the lower edge glows with the beat, a flash: solar flare.",
  strings: "Strings printed like ink in the pulsar's colours, a new shape on every beat. Shape: the last 16 minutes of wind, motion: wind speed, number of strings: density, twist: Bz south, side: By, a melody note flips a part, a burst: solar flare.",
}
const STYLES = { marble: drawMarble, ridges: drawRidges, waves: drawRings, cymatics: drawCymatics, aurora: drawAurora, strings: drawStrings, scope: drawScope };
