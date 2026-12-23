/**
 * Motor de sonido de EDHUCO.
 * Todo se sintetiza en el navegador con Web Audio (sin archivos):
 *  - drone: un bordón grave con viento suave
 *  - drum:  tambor de tierra (latido a ritmo lento, pulso continuo a ritmo rápido)
 *  - flute: frases de flauta en pentatónica de re menor
 *  - bowl:  cuenco de piedra con parciales inarmónicos
 *
 * El módulo se evalúa una sola vez (Astro ClientRouter), así que el sonido
 * sigue sonando al cambiar de página.
 */

export type Layer = 'drone' | 'drum' | 'flute' | 'bowl';

const FLUTE_SCALE = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46];

class AudioEngine {
  private ctx: AudioContext | null = null;
  private bus!: GainNode;
  private master!: GainNode;
  private analyser!: AnalyserNode;
  private data!: Uint8Array<ArrayBuffer>;
  private droneStop: (() => void) | null = null;
  private timer: number | undefined;

  private drumBpm = 66;
  private drumTarget = 66;
  private nextDrum = 0;
  private nextFlute = 0;
  private nextBowl = 0;
  private smoothLevel = 0;
  private volume = 0.7;

  readonly layers: Record<Layer, boolean> = { drone: false, drum: false, flute: false, bowl: false };
  private listeners = new Set<() => void>();

  /** Crea el contexto (debe llamarse desde un gesto del usuario). */
  ensure(): AudioContext | null {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      const ctx = new Ctor();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 1024;
      this.data = new Uint8Array(new ArrayBuffer(this.analyser.fftSize));

      this.bus = ctx.createGain();
      const reverb = ctx.createConvolver();
      reverb.buffer = this.impulse(3.6, 2.6);
      const wet = ctx.createGain();
      wet.gain.value = 0.42;
      this.bus.connect(this.master);
      this.bus.connect(reverb).connect(wet).connect(this.master);
      this.master.connect(this.analyser).connect(ctx.destination);

      this.timer = window.setInterval(() => this.schedule(), 25);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  get running() {
    return !!this.ctx && Object.values(this.layers).some(Boolean);
  }

  onChange(fn: () => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  setVolume(v: number) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1);
  }
  getVolume() {
    return this.volume;
  }

  setLayer(layer: Layer, on: boolean) {
    const ctx = this.ensure();
    if (!ctx || this.layers[layer] === on) return;
    this.layers[layer] = on;
    const now = ctx.currentTime;
    if (layer === 'drone') {
      if (on) this.droneStop = this.startDrone();
      else {
        this.droneStop?.();
        this.droneStop = null;
      }
    }
    if (layer === 'drum' && on) this.nextDrum = now + 0.08;
    if (layer === 'flute' && on) this.nextFlute = now + 0.6;
    if (layer === 'bowl' && on) this.nextBowl = now + 0.2;
    this.emit();
  }

  toggle(layer: Layer) {
    this.setLayer(layer, !this.layers[layer]);
    return this.layers[layer];
  }

  allOff() {
    (Object.keys(this.layers) as Layer[]).forEach((l) => this.setLayer(l, false));
  }

  /** Cambia el ritmo del tambor de forma gradual. */
  setDrumBpm(bpm: number, immediate = false) {
    this.drumTarget = bpm;
    if (immediate) this.drumBpm = bpm;
  }

  /** Último nivel calculado por level(), sin volver a medir (level() suaviza y solo debe llamarse una vez por frame). */
  get lastLevel(): number {
    return this.smoothLevel;
  }

  /** Nivel de audio suavizado 0..1, para que los visuales respiren con el sonido. */
  level(): number {
    if (!this.ctx || !this.running) {
      this.smoothLevel *= 0.92;
      return this.smoothLevel;
    }
    this.analyser.getByteTimeDomainData(this.data);
    let sum = 0;
    for (let i = 0; i < this.data.length; i++) {
      const v = (this.data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.min(1, Math.sqrt(sum / this.data.length) * 4.5);
    const k = rms > this.smoothLevel ? 0.35 : 0.06;
    this.smoothLevel += (rms - this.smoothLevel) * k;
    return this.smoothLevel;
  }

  /** Un golpe suelto de cuenco (para marcar transiciones). */
  strikeBowl(freq = 196) {
    const ctx = this.ensure();
    if (ctx) this.bowl(ctx.currentTime + 0.02, freq);
  }

  // ───────────────────────── programación ─────────────────────────

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const horizon = ctx.currentTime + 0.15;

    if (this.layers.drum) {
      while (this.nextDrum < horizon) {
        this.drumBpm += (this.drumTarget - this.drumBpm) * 0.12;
        const beat = 60 / this.drumBpm;
        if (this.drumBpm < 110) {
          // latido: golpe fuerte + eco suave
          this.drum(this.nextDrum, 1);
          this.drum(this.nextDrum + beat * 0.3, 0.45);
        } else {
          this.drum(this.nextDrum, 0.78);
        }
        this.nextDrum += beat;
      }
    }

    if (this.layers.flute && this.nextFlute < horizon) {
      let t = this.nextFlute;
      let idx = 2 + Math.floor(Math.random() * 3);
      const notes = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < notes; i++) {
        const dur = 0.9 + Math.random() * 1.5;
        this.flute(t, FLUTE_SCALE[idx], dur);
        t += dur * 0.92;
        idx = Math.max(0, Math.min(FLUTE_SCALE.length - 1, idx + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.floor(Math.random() * 2))));
      }
      this.nextFlute = t + 3 + Math.random() * 4;
    }

    if (this.layers.bowl && this.nextBowl < horizon) {
      this.bowl(this.nextBowl, Math.random() < 0.7 ? 196 : 146.83);
      this.nextBowl += 9 + Math.random() * 5;
    }
  }

  // ───────────────────────── instrumentos ─────────────────────────

  private startDrone() {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, now);
    out.gain.linearRampToValueAtTime(0.32, now + 4);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.8;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.045;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 170;
    lfo.connect(lfoGain).connect(filter.frequency);
    filter.connect(out).connect(this.bus);

    const voices: [OscillatorType, number, number][] = [
      ['triangle', 55, 0.55],
      ['sine', 55.35, 0.4],
      ['sine', 82.41, 0.3],
      ['triangle', 110.2, 0.12],
    ];
    const oscs = voices.map(([type, f, g]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const gn = ctx.createGain();
      gn.gain.value = g;
      o.connect(gn).connect(filter);
      o.start(now);
      return o;
    });

    // viento
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(4);
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 520;
    band.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.05;
    const windLfo = ctx.createOscillator();
    windLfo.frequency.value = 0.07;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 0.035;
    windLfo.connect(windLfoGain).connect(windGain.gain);
    noise.connect(band).connect(windGain).connect(out);
    noise.start(now);
    lfo.start(now);
    windLfo.start(now);

    return () => {
      const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 2.5);
      [...oscs, noise, lfo, windLfo].forEach((n) => n.stop(t + 2.6));
    };
  }

  private drum(t: number, accent: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(118, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.85 * accent, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.95);
    o.connect(g).connect(this.bus);
    o.start(t);
    o.stop(t + 1);

    // piel
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer(0.2);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22 * accent, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    n.connect(lp).connect(ng).connect(this.bus);
    n.start(t);
    n.stop(t + 0.15);
  }

  private flute(t: number, freq: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.28);
    g.gain.setValueAtTime(0.1, t + dur);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.7);
    g.connect(this.bus);

    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq * 0.985, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.12);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.2;
    const vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0, t);
    vibGain.gain.linearRampToValueAtTime(freq * 0.007, t + 0.6);
    vib.connect(vibGain).connect(o.frequency);
    o.connect(g);

    const h = ctx.createOscillator();
    h.type = 'triangle';
    h.frequency.value = freq * 2;
    const hg = ctx.createGain();
    hg.gain.value = 0.12;
    h.connect(hg).connect(g);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer(dur + 1);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq * 2;
    bp.Q.value = 1.8;
    const ng = ctx.createGain();
    ng.gain.value = 0.35;
    n.connect(bp).connect(ng).connect(g);

    const end = t + dur + 0.8;
    [o, vib, h, n].forEach((s) => {
      s.start(t);
      s.stop(end);
    });
  }

  private bowl(t: number, f: number) {
    const ctx = this.ctx!;
    const partials = [
      [1, 0.5, 10],
      [1.0035, 0.35, 9],
      [2.71, 0.22, 6.5],
      [5.15, 0.1, 4],
      [8.3, 0.05, 2.4],
    ];
    partials.forEach(([ratio, gain, decay]) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain * 0.55, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(this.bus);
      o.start(t);
      o.stop(t + decay + 0.1);
    });
  }

  // ───────────────────────── utilidades ─────────────────────────

  private noiseBuffer(seconds: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  private impulse(seconds: number, decay: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }
}

export const audio = new AudioEngine();
