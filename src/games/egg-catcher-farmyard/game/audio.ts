// Synthesized game audio (no external files). Created only after a user gesture.
type Settings = { sfx: number; music: number; muted: boolean };
export type HenCallKind = "bok" | "lay" | "alarm" | "cackle";
type VoiceOpts = { vol?: number; rasp?: number; rough?: number; f1?: [number, number] };

// each hen has her own voice pitch
const HEN_PITCH = [1.0, 0.9, 0.84, 0.95, 1.12];

class GameAudio {
  ctx: AudioContext | null = null;
  sfxGain: GainNode | null = null;
  musicGain: GainNode | null = null;
  henGain: GainNode | null = null;
  settings: Settings = { sfx: 0.7, music: 0.4, muted: false };
  private last: Record<string, number> = {};
  private musicTimer: number | null = null;
  private nextNote = 0;
  private step = 0;
  private armed = false;
  private noiseBuf: AudioBuffer | null = null;
  private lastPhrase = 0;
  private henBusyUntil = 0;

  unlock() {
    if (typeof window === "undefined") return;
    // iOS: let web audio play even when the ringer/silent switch is on
    try {
      const s = (navigator as any).audioSession;
      if (s && s.type !== "playback") s.type = "playback";
    } catch {}
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      this.ctx = new Ctx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      // dedicated, compressed hen channel so clucks cut through the music
      this.henGain = this.ctx.createGain();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -22;
      comp.knee.value = 8;
      comp.ratio.value = 5;
      comp.attack.value = 0.003;
      comp.release.value = 0.15;
      this.henGain.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.apply();
      this.startMusic();
    }
    // "suspended" (autoplay) or "interrupted" (iOS app switch / call)
    if (this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
  }

  // Wake audio on the first tap/key anywhere, and again when returning to the tab.
  arm() {
    if (typeof window === "undefined" || this.armed) return;
    this.armed = true;
    const wake = () => this.unlock();
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("touchend", wake, { passive: true });
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && this.ctx && this.ctx.state !== "running") void this.ctx.resume().catch(() => {});
    });
  }

  set(s: Partial<Settings>) {
    this.settings = { ...this.settings, ...s };
    this.apply();
  }

  private musicLevel() {
    return this.settings.muted ? 0 : this.settings.music * 0.18;
  }

  private apply() {
    if (!this.ctx) return;
    const m = this.settings.muted ? 0 : 1;
    const now = this.ctx.currentTime;
    this.sfxGain?.gain.cancelScheduledValues(now);
    this.henGain?.gain.cancelScheduledValues(now);
    this.musicGain?.gain.cancelScheduledValues(now);
    if (this.settings.muted) {
      this.sfxGain?.gain.setValueAtTime(0, now);
      this.henGain?.gain.setValueAtTime(0, now);
      this.musicGain?.gain.setValueAtTime(0, now);
    }
    this.sfxGain?.gain.setTargetAtTime(this.settings.sfx * 0.5 * m, now, 0.02);
    this.henGain?.gain.setTargetAtTime(this.settings.sfx * 0.85 * m, now, 0.02);
    this.musicGain?.gain.setTargetAtTime(this.musicLevel(), now, 0.05);
  }

  // briefly lower the music so a hen call is clearly heard
  private duck(dur: number) {
    if (!this.ctx) return;
    const g = this.musicGain!.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(this.musicLevel() * 0.4, now, 0.03);
    g.setTargetAtTime(this.musicLevel(), now + dur, 0.18);
  }

  // Formant-synthesized hen voice: buzzy source shaped by throat resonances + breathy rasp.
  private voice(at: number, dur: number, f0: number[], o: VoiceOpts = {}) {
    const c = this.ctx;
    if (!c || !this.henGain) return;
    const vol = o.vol ?? 0.5;
    const rough = o.rough ?? 0.6;
    const t = c.currentTime + at;
    const end = t + dur;

    const src = c.createOscillator();
    src.type = "sawtooth";
    src.frequency.setValueAtTime(f0[0]!, t);
    for (let i = 1; i < f0.length; i++) src.frequency.linearRampToValueAtTime(f0[i]!, t + (dur * i) / (f0.length - 1));
    // pitch jitter -> gritty, throaty voice
    const jit = c.createOscillator();
    jit.frequency.value = 34 + Math.random() * 18;
    const jitG = c.createGain();
    jitG.gain.value = f0[0]! * 0.07 * rough;
    jit.connect(jitG).connect(src.frequency);
    // amplitude flutter -> rasp
    const am = c.createGain();
    am.gain.value = 1;
    const flut = c.createOscillator();
    flut.frequency.value = 65 + Math.random() * 30;
    const flutG = c.createGain();
    flutG.gain.value = 0.4 * rough;
    flut.connect(flutG).connect(am.gain);
    src.connect(am);

    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    env.gain.setValueAtTime(vol, t + dur * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.connect(this.henGain);

    const [f1a, f1b] = o.f1 ?? [850, 750];
    const formants: [number, number, number][] = [
      [f1a, 6, 3.2],
      [f1a * 2.1, 8, 2.0],
      [3100, 10, 1.1],
    ];
    formants.forEach(([f, q, g], i) => {
      const bp = c.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = q;
      bp.frequency.setValueAtTime(f, t);
      if (i < 2) bp.frequency.linearRampToValueAtTime(i === 0 ? f1b : f1b * 2.1, end);
      const gn = c.createGain();
      gn.gain.value = g;
      am.connect(bp).connect(gn).connect(env);
    });

    // breathy rasp
    const rasp = o.rasp ?? 0.3;
    if (rasp > 0 && this.noiseBuf) {
      const n = c.createBufferSource();
      n.buffer = this.noiseBuf;
      const nf = c.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 2400;
      nf.Q.value = 1.4;
      const ng = c.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.exponentialRampToValueAtTime(vol * rasp, t + 0.01);
      ng.gain.exponentialRampToValueAtTime(0.0001, end);
      n.connect(nf).connect(ng).connect(this.henGain);
      n.start(t, Math.random() * 0.5);
      n.stop(end + 0.02);
    }
    for (const osc of [src, jit, flut]) {
      osc.start(t);
      osc.stop(end + 0.03);
    }
  }

  private bok(at: number, p: number, hi = 1) {
    const f = (380 + Math.random() * 60) * p * hi;
    this.voice(at, 0.075 + Math.random() * 0.03, [f, f * 0.78], { vol: 0.55, rasp: 0.25, rough: 0.5, f1: [720, 520] });
  }
  private bagawk(at: number, p: number) {
    this.voice(at, 0.06, [470 * p, 520 * p], { vol: 0.5, rasp: 0.2, rough: 0.4, f1: [780, 900] });
    this.voice(at + 0.08, 0.38, [600 * p, 900 * p, 870 * p, 540 * p], { vol: 0.65, rasp: 0.35, rough: 0.8, f1: [800, 1250] });
  }

  // Hen vocalisations with spacing rules so they never play constantly.
  henCall(kind: HenCallKind, hen = Math.floor(Math.random() * 5)) {
    if (!this.ctx || !this.henGain) return;
    const p = (HEN_PITCH[hen] ?? 1) * (0.97 + Math.random() * 0.06);
    const now = performance.now();
    if (now < this.henBusyUntil) return;
    if (kind === "alarm") {
      if (!this.throttle("alarm", 700)) return;
      this.henBusyUntil = now + 600;
      this.last["hen"] = now;
      this.voice(0, 0.3, [720 * p, 1180 * p, 1020 * p, 700 * p], { vol: 0.7, rasp: 0.55, rough: 1.2, f1: [1000, 1350] });
      this.bok(0.36, p, 1.2);
      this.bok(0.48, p, 1.1);
      this.duck(0.7);
      return;
    }
    if (kind === "cackle") {
      if (!this.throttle("cackle", 800)) return;
      this.henBusyUntil = now + 900;
      this.last["hen"] = now;
      for (let i = 0; i < 4; i++) this.bok(i * 0.1, p, 1.12);
      this.bagawk(0.42, p * 1.05);
      this.duck(1);
      return;
    }
    if (!this.throttle("hen", 350)) return;
    if (kind === "lay" && now - this.lastPhrase > 1200) {
      this.henBusyUntil = now + 950;
      // full "bok-bok-bok-BAGAWK"
      this.lastPhrase = now;
      this.bok(0, p);
      this.bok(0.14 + Math.random() * 0.03, p, 0.96);
      this.bok(0.29 + Math.random() * 0.03, p, 1.03);
      this.bagawk(0.48, p);
      this.duck(0.95);
    } else {
      this.henBusyUntil = now + 260;
      this.bok(0, p);
      if (Math.random() < 0.5) this.bok(0.13, p, 0.95);
    }
  }

  private throttle(key: string, ms: number) {
    const now = performance.now();
    if (now - (this.last[key] ?? 0) < ms) return false;
    this.last[key] = now;
    return true;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol = 0.5, delay = 0, endFreq?: number, dest?: AudioNode) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest ?? this.sfxGain!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // short burst of filtered noise (rasp / snap texture)
  private noise(dur: number, vol: number, delay: number, freq: number, q = 1, type: BiquadFilterType = "bandpass") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxGain!);
    src.start(t);
  }

  // kept for compatibility: a laying hen's call
  cluck(hen?: number) {
    this.henCall("lay", hen);
  }

  // egg shell breaking on the ground: sharp snap + crumble + soft thud
  crack() {
    if (!this.ctx || !this.throttle("crack", 90)) return;
    this.noise(0.05, 0.5, 0, 3400, 1.5, "highpass");
    this.noise(0.12, 0.28, 0.02, 950, 1);
    this.tone(140, 0.1, "sine", 0.32, 0, 60);
  }
  catchNormal() {
    if (!this.ctx || !this.throttle("c", 50)) return;
    this.tone(620, 0.12, "sine", 0.5, 0, 940);
  }
  catchSilver() {
    if (!this.ctx) return;
    this.tone(880, 0.25, "triangle", 0.4);
    this.tone(1320, 0.3, "sine", 0.3, 0.07);
  }
  catchGolden() {
    if (!this.ctx) return;
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.35, i * 0.07));
    this.tone(2093, 0.5, "sine", 0.2, 0.3);
  }
  poop() {
    if (!this.ctx) return;
    this.tone(220, 0.35, "sawtooth", 0.25, 0, 70);
    this.tone(160, 0.2, "square", 0.12, 0.12, 90);
  }
  miss() {
    if (!this.ctx || !this.throttle("miss", 120)) return;
    this.tone(300, 0.15, "triangle", 0.3, 0, 120);
  }
  tick() {
    if (!this.ctx || !this.throttle("tick", 60)) return;
    this.noise(0.045, 0.08, 0, 1200, 0.7);
  }
  impact() {
    if (!this.ctx || !this.throttle("impact", 80)) return;
    this.noise(0.09, 0.18, 0, 460, 0.8, "lowpass");
    this.tone(110, 0.07, "sine", 0.14, 0, 55);
  }
  button() {
    this.unlock();
    this.tone(500, 0.08, "triangle", 0.35, 0, 750);
  }
  gameOver() {
    if (!this.ctx) return;
    [523, 440, 349, 262].forEach((f, i) => this.tone(f, 0.3, "triangle", 0.35, i * 0.16));
  }

  // cheerful pentatonic loop
  private startMusic() {
    const mel = [0, 2, 4, 7, 4, 2, 4, -1, 2, 4, 7, 9, 7, 4, 2, -1, 0, 4, 2, 0, -3, 0, 2, -1, 4, 7, 9, 7, 4, 2, 0, -1];
    const bass = [0, -5, -3, -5];
    const spb = 0.22;
    const sched = () => {
      if (!this.ctx) return;
      while (this.nextNote < this.ctx.currentTime + 0.3) {
        if (this.nextNote < this.ctx.currentTime) this.nextNote = this.ctx.currentTime + 0.05;
        const d = this.nextNote - this.ctx.currentTime;
        const n = mel[this.step % mel.length] ?? -1;
        if (n >= 0) this.tone(523.25 * Math.pow(2, n / 12), spb * 0.9, "triangle", 0.5, d, undefined, this.musicGain!);
        if (this.step % 4 === 0) {
          const b = bass[Math.floor(this.step / 8) % bass.length] ?? 0;
          this.tone(130.8 * Math.pow(2, b / 12), spb * 3.5, "sine", 0.7, d, undefined, this.musicGain!);
        }
        this.step++;
        this.nextNote += spb;
      }
    };
    this.musicTimer = window.setInterval(sched, 100);
  }
}

export const audio = new GameAudio();
