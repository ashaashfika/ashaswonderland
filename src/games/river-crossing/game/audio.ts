// Real synthesized sound effects via Web Audio (no external files to fail loading).
type Ctx = AudioContext;

class SoundEngine {
  private ctx: Ctx | null = null;
  private sfx: GainNode | null = null;
  private amb: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private ambNodes: AudioNode[] = [];
  private ambSrc: AudioBufferSourceNode[] = [];
  private rowTimer: ReturnType<typeof setInterval> | null = null;
  private last: Record<string, number> = {};
  sfxOn = true;
  ambOn = true;
  private theme = "day";

  init() {
    if (typeof window === "undefined") return;
    try {
      if (!this.ctx) {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AC) return;
        const ctx = new AC();
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 6;
        const master = ctx.createGain();
        master.gain.value = 0.9;
        master.connect(comp).connect(ctx.destination);
        this.sfx = ctx.createGain();
        this.sfx.gain.value = this.sfxOn ? 1 : 0;
        this.sfx.connect(master);
        this.amb = ctx.createGain();
        this.amb.gain.value = 0;
        this.amb.connect(master);
        const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf;
        this.ctx = ctx;
      }
      if (this.ctx.state === "suspended") void this.ctx.resume();
    } catch {
      this.ctx = null;
    }
  }

  private ready() {
    return this.ctx && this.sfx && this.noise && this.sfxOn;
  }

  /** Avoid duplicate triggers of the same sound within a few ms. */
  private gate(name: string, ms = 60) {
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < ms) return false;
    this.last[name] = now;
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, glide?: number, delay = 0) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx!);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(dur: number, freq: number, q: number, vol: number, delay = 0, sweep?: number) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + dur);
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfx!);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private creak(vol = 0.05, delay = 0) {
    if (!this.ready()) return;
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = "sawtooth";
    o.frequency.setValueAtTime(210, t);
    o.frequency.linearRampToValueAtTime(140, t + 0.28);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 38;
    const lg = ctx.createGain();
    lg.gain.value = 25;
    lfo.connect(lg).connect(o.frequency);
    const f = ctx.createBiquadFilter();
    f.type = "lowpass";
    f.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(f).connect(g).connect(this.sfx!);
    o.start(t); lfo.start(t);
    o.stop(t + 0.35); lfo.stop(t + 0.35);
  }

  /** Hollow knock of a foot or object on wooden planks: several decaying wood-body partials. */
  private woodKnock(base: number, vol: number, delay = 0) {
    [1, 2.3, 4.1, 6.7].forEach((m, i) => this.tone(base * m, 0.09 + 0.12 / (i + 1), "sine", vol / (i + 1.2), base * m * 0.94, delay));
    this.burst(0.05, base * 6, 2, vol * 0.7, delay);
  }

  /** Water sloshing against the hull as the boat dips. */
  private slosh(vol: number, delay = 0) {
    this.burst(0.45, 500, 0.8, vol, delay, 220);
    this.burst(0.3, 1600, 1.2, vol * 0.4, delay + 0.08, 700);
    this.burst(0.25, 3000, 2, vol * 0.18, delay + 0.15);
  }

  /** Instant soft feedback the moment a character is touched. */
  touch() {
    if (!this.gate("touch", 40)) return;
    this.tone(660, 0.05, "sine", 0.06, 990);
  }

  load(heavy = false) {
    if (!this.gate("load")) return;
    if (heavy) {
      this.woodKnock(70, 0.4, 0.12);
      this.tone(55, 0.35, "sine", 0.35, 38, 0.12);
      this.slosh(0.22, 0.16);
    } else {
      this.woodKnock(150, 0.22, 0.06); // first foot on the rim
      this.woodKnock(120, 0.28, 0.22); // second step onto the bench
      this.slosh(0.13, 0.12);
    }
    this.creak(0.07, 0.2);
    this.creak(0.035, 0.45);
  }

  unload(heavy = false) {
    if (!this.gate("unload")) return;
    this.creak(0.05);
    if (heavy) {
      this.woodKnock(80, 0.3, 0.05);
      this.tone(70, 0.3, "sine", 0.4, 40, 0.28); // dropped on the bank
      this.burst(0.15, 250, 1, 0.15, 0.28);
    } else {
      this.woodKnock(140, 0.24, 0.04); // push off the plank
      this.tone(120, 0.12, "sine", 0.22, 70, 0.3); // soft landing on grass
      this.burst(0.12, 900, 0.6, 0.06, 0.3);
    }
    this.slosh(0.09, 0.1);
  }

  startRow(durationMs: number) {
    if (!this.gate("row", 300)) return;
    this.stopRow();
    this.burst(0.6, 700, 0.7, 0.22, 0, 300);
    this.creak(0.04, 0.1);
    let n = 0;
    const strokes = Math.floor(durationMs / 520) - 1;
    this.rowTimer = setInterval(() => {
      n++;
      const fade = 1 - n / (strokes + 2);
      this.burst(0.4, 550 + Math.random() * 200, 1.1, 0.14 * fade + 0.03, 0, 250);
      this.burst(0.2, 2200, 1, 0.03 * fade, 0.12);
      if (n % 2) this.creak(0.025);
      if (n >= strokes && this.rowTimer) {
        clearInterval(this.rowTimer);
        this.rowTimer = null;
      }
    }, 520);
  }

  stopRow() {
    if (this.rowTimer) clearInterval(this.rowTimer);
    this.rowTimer = null;
  }

  dock() {
    if (!this.gate("dock", 200)) return;
    this.stopRow();
    this.tone(95, 0.25, "sine", 0.35, 50);
    this.creak(0.05, 0.05);
    this.burst(0.5, 600, 0.8, 0.08, 0.05, 250);
  }

  warn() {
    if (!this.gate("warn", 150)) return;
    this.tone(520, 0.13, "triangle", 0.16);
    this.tone(370, 0.22, "triangle", 0.16, undefined, 0.14);
  }

  tap() {
    this.tone(880, 0.06, "sine", 0.05);
  }

  success() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.35, "triangle", 0.18, undefined, i * 0.12));
    this.tone(1568, 0.5, "sine", 0.06, undefined, 0.5);
  }

  unlock() {
    [1319, 1568, 2093, 2637].forEach((f, i) => this.tone(f, 0.25, "sine", 0.08, undefined, 0.9 + i * 0.07));
  }

  victory() {
    const seq = [392, 392, 523, 659, 784, 659, 784, 1047];
    seq.forEach((f, i) => {
      this.tone(f, 0.32, "square", 0.06, undefined, i * 0.16);
      this.tone(f / 2, 0.32, "triangle", 0.12, undefined, i * 0.16);
    });
    [1047, 1319, 1568].forEach((f) => this.tone(f, 1.4, "triangle", 0.1, undefined, 1.3));
    for (let i = 0; i < 10; i++) this.tone(2000 + Math.random() * 2000, 0.15, "sine", 0.04, undefined, 1.3 + i * 0.1);
  }

  startAmbience(theme: string) {
    this.theme = theme;
    if (!this.ctx || !this.amb || !this.noise) return;
    if (this.ambSrc.length) {
      this.fadeAmb(this.ambOn ? 1 : 0);
      return;
    }
    const ctx = this.ctx;
    const mk = (freq: number, q: number, vol: number, lfoRate: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      const f = ctx.createBiquadFilter();
      f.type = "bandpass";
      f.frequency.value = freq;
      f.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = vol;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = lfoRate;
      const lg = ctx.createGain();
      lg.gain.value = vol * 0.6;
      lfo.connect(lg).connect(g.gain);
      src.connect(f).connect(g).connect(this.amb!);
      src.start();
      lfo.start();
      this.ambSrc.push(src);
      this.ambNodes.push(f, g, lfo, lg);
    };
    mk(400, 0.6, 0.09, 0.13);
    mk(1200, 1.5, 0.03, 0.31);
    mk(2600, 3, 0.012, 0.7);
    this.fadeAmb(this.ambOn ? 1 : 0);
  }

  private fadeAmb(to: number) {
    if (!this.ctx || !this.amb) return;
    const t = this.ctx.currentTime;
    const target = this.theme === "night" ? to * 0.35 : to * 0.45;
    this.amb.gain.cancelScheduledValues(t);
    this.amb.gain.setTargetAtTime(target, t, 0.5);
  }

  stopAmbience() {
    this.fadeAmb(0);
    this.stopRow();
  }

  setSfx(on: boolean) {
    this.sfxOn = on;
    if (this.sfx && this.ctx) this.sfx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
    if (!on) this.stopRow();
  }

  setAmb(on: boolean) {
    this.ambOn = on;
    this.fadeAmb(on ? 1 : 0);
  }
}

export const sound = new SoundEngine();
