// Ogranicznik z wyprzedzeniem na samym wyjściu (mastering, 6.12.2026). Wbudowany kompresor przeglądarki (Tone.Limiter)
// przepuszczał krótkie iskry (Krab) nawet 5 dB ponad 0 dBFS; ten nie przepuści nic ponad sufit.
// Dźwięk idzie z opóźnieniem W (5 ms). Dla każdej próbki: potrzebne ściszenie (sufit / szczyt), minimum z okna W+1
// (widzi szczyt z wyprzedzeniem), średnia krocząca z W, więc ściszenie schodzi płynnie przez 5 ms i jest pełne
// dokładnie przy szczycie. Powrót wykładniczy (150 ms). Oba kanały razem, żeby nie przesuwać stereo.
class PfmLimiter extends AudioWorkletProcessor {
  constructor(o) {
    super();
    const p = (o && o.processorOptions) || {};
    this.ceil = Math.pow(10, (p.ceiling ?? -1) / 20);
    const W = (this.W = Math.max(8, Math.round((p.lookahead ?? 0.005) * sampleRate)));
    this.H = W + 1;
    this.rel = Math.exp(-1 / ((p.release ?? 0.15) * sampleRate));
    this.dl = [new Float32Array(W), new Float32Array(W)]; this.dp = 0;  // opóźnienie sygnału
    this.box = new Float32Array(W).fill(1); this.bp = 0; this.sum = W;    // średnia krocząca
    const S = (this.S = this.H + 2);                                      // kolejka monotoniczna (minimum z okna)
    this.qv = new Float32Array(S); this.qi = new Float64Array(S); this.qh = 0; this.qt = 0;
    this.n = 0; this.g = 1;
  }
  process(inputs, outputs) {
    const inp = inputs[0], out = outputs[0];
    const xL = inp[0], xR = inp[1] || inp[0], oL = out[0], oR = out[1];
    const len = oL.length, { W, H, S, ceil, rel, dl, box, qv, qi } = this;
    let { dp, bp, sum, qh, qt, n, g } = this;
    for (let i = 0; i < len; i++, n++) {
      const l = xL ? xL[i] : 0, r = xR ? xR[i] : 0;
      const pk = Math.max(Math.abs(l), Math.abs(r)), need = pk > ceil ? ceil / pk : 1;
      while (qt > qh && qv[(qt - 1) % S] >= need) qt--;
      qv[qt % S] = need; qi[qt % S] = n; qt++;
      if (qi[qh % S] <= n - H) qh++;
      const hold = qv[qh % S];
      sum += hold - box[bp]; box[bp] = hold; bp = (bp + 1) % W;
      const target = Math.min(1, sum / W);
      g = target < g ? target : target + (g - target) * rel;
      const yl = dl[0][dp], yr = dl[1][dp];
      dl[0][dp] = l; dl[1][dp] = r; dp = (dp + 1) % W;
      oL[i] = yl * g; if (oR) oR[i] = yr * g;
    }
    if (qh > 1e6) { const k = qh - (qh % S); qh -= k; qt -= k; } // liczniki nie rosną bez końca
    Object.assign(this, { dp, bp, sum, qh, qt, n, g });
    return true;
  }
}
registerProcessor("pfm-limiter", PfmLimiter);
