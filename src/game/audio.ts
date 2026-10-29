// All game audio is synthesized live with the Web Audio API: no files, no licences.

export type Sfx =
  | "jump"
  | "land"
  | "spring"
  | "egg"
  | "star"
  | "hurt"
  | "checkpoint"
  | "splash"
  | "stomp"
  | "transform"
  | "stone"
  | "victory"
  | "gameover"
  | "click"
  | "denied"
  | "pop"
  | "smash"
  | "switch"
  | "rumble"
  | "secret";

export interface AudioSettings {
  music: number;
  sfx: number;
  muted: boolean;
}

const NOTE = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

// Cheerful loop in C major pentatonic (MIDI notes, 0 = rest). 8th notes.
const MELODIES: Record<string, number[]> = {
  menu: [
    72, 0, 76, 79, 81, 79, 76, 0, 74, 76, 72, 0, 69, 72, 74, 0, 72, 0, 76, 79, 84, 81, 79, 76, 74,
    0, 72, 74, 76, 0, 72, 0,
  ],
  field: [
    76, 79, 81, 79, 76, 0, 72, 74, 76, 0, 74, 72, 69, 0, 72, 0, 76, 79, 84, 81, 79, 0, 76, 74, 72,
    74, 76, 79, 76, 0, 0, 0,
  ],
  forest: [
    69, 0, 72, 74, 76, 0, 74, 72, 69, 0, 67, 69, 72, 0, 0, 0, 69, 72, 76, 79, 76, 0, 74, 72, 74, 0,
    72, 69, 67, 0, 69, 0,
  ],
  hills: [
    79, 81, 84, 0, 81, 79, 76, 0, 79, 76, 74, 72, 74, 0, 76, 0, 79, 81, 84, 86, 84, 81, 79, 0, 76,
    79, 76, 74, 72, 0, 0, 0,
  ],
  river: [
    72, 0, 74, 76, 79, 0, 76, 74, 72, 74, 76, 0, 69, 0, 67, 0, 72, 74, 76, 79, 81, 0, 79, 76, 74, 0,
    76, 74, 72, 0, 0, 0,
  ],
  cave: [
    69, 0, 0, 72, 76, 0, 74, 0, 69, 0, 0, 67, 69, 0, 0, 0, 72, 0, 0, 76, 79, 0, 76, 0, 74, 0, 72, 0,
    69, 0, 0, 0,
  ],
  desert: [
    69, 0, 70, 73, 74, 0, 73, 70, 69, 0, 67, 69, 70, 0, 0, 0, 74, 76, 77, 0, 76, 74, 73, 0, 70, 73,
    70, 69, 67, 0, 69, 0,
  ],
  ruins: [
    74, 0, 76, 79, 0, 76, 74, 0, 72, 74, 76, 0, 69, 0, 72, 0, 74, 0, 79, 81, 79, 0, 76, 74, 72, 0,
    74, 76, 74, 0, 0, 0,
  ],
  castle: [
    72, 72, 79, 0, 77, 76, 74, 0, 72, 0, 74, 76, 74, 0, 67, 0, 72, 72, 79, 0, 81, 79, 77, 76, 74,
    76, 74, 72, 72, 0, 0, 0,
  ],
  mountain: [
    76, 0, 79, 84, 0, 83, 79, 0, 76, 79, 81, 0, 79, 0, 76, 0, 74, 0, 76, 79, 0, 81, 84, 0, 83, 81,
    79, 76, 74, 0, 0, 0,
  ],
  snow: [
    84, 0, 79, 0, 76, 0, 79, 81, 79, 0, 76, 0, 72, 0, 0, 0, 81, 0, 79, 0, 76, 0, 74, 76, 72, 0, 74,
    0, 76, 0, 0, 0,
  ],
  factory: [
    72, 72, 0, 75, 0, 72, 77, 0, 72, 72, 0, 75, 0, 79, 77, 0, 72, 72, 0, 75, 0, 72, 70, 0, 72, 0,
    67, 0, 70, 72, 0, 0,
  ],
  temple: [
    69, 0, 0, 72, 74, 0, 76, 0, 72, 0, 0, 69, 67, 0, 0, 0, 69, 0, 72, 0, 77, 0, 76, 74, 72, 0, 0,
    74, 69, 0, 0, 0,
  ],
};
const BASS = [48, 43, 45, 41]; // C G Am F, one per bar

class GameAudio {
  ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private rollGain: GainNode | null = null;
  private rollFilter: BiquadFilterNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private nextNoteTime = 0;
  private melody: number[] = MELODIES["menu"]!;
  private tempo = 112;
  private last: Partial<Record<Sfx, number>> = {};
  settings: AudioSettings = { music: 0.5, sfx: 0.8, muted: false };

  /** Must be called from a user gesture (tap/click/key) to satisfy autoplay rules. */
  unlock() {
    if (typeof window === "undefined") return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.connect(ctx.destination);
      this.musicGain = ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain = ctx.createGain();
      this.sfxGain.connect(this.master);
      const len = ctx.sampleRate;
      this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // Continuous soft rolling rumble, volume driven by ball speed.
      const roll = ctx.createBufferSource();
      roll.buffer = this.noiseBuf;
      roll.loop = true;
      this.rollFilter = ctx.createBiquadFilter();
      this.rollFilter.type = "lowpass";
      this.rollFilter.frequency.value = 260;
      this.rollGain = ctx.createGain();
      this.rollGain.gain.value = 0;
      roll.connect(this.rollFilter).connect(this.rollGain).connect(this.sfxGain);
      roll.start();
      this.apply();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setSettings(s: AudioSettings) {
    this.settings = s;
    this.apply();
  }

  private apply() {
    if (!this.ctx || !this.master || !this.musicGain || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted ? 0 : 1, t, 0.02);
    this.musicGain.gain.setTargetAtTime(this.settings.music * 0.35, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx * 0.9, t, 0.02);
  }

  private tone(
    freq: number,
    dur: number,
    opts: {
      type?: OscillatorType;
      vol?: number;
      to?: number;
      delay?: number;
      out?: GainNode | null;
    } = {},
  ) {
    const ctx = this.ctx;
    const out = opts.out ?? this.sfxGain;
    if (!ctx || !out) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = opts.type ?? "sine";
    o.frequency.setValueAtTime(freq, t);
    if (opts.to) o.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const v = opts.vol ?? 0.3;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private noise(
    dur: number,
    opts: {
      vol?: number;
      freq?: number;
      type?: BiquadFilterType;
      delay?: number;
      to?: number;
    } = {},
  ) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxGain || !this.noiseBuf) return;
    const t = ctx.currentTime + (opts.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = opts.type ?? "bandpass";
    f.frequency.setValueAtTime(opts.freq ?? 1000, t);
    if (opts.to) f.frequency.exponentialRampToValueAtTime(opts.to, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(opts.vol ?? 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.sfxGain);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
  }

  play(name: Sfx) {
    if (!this.ctx) return;
    // Avoid machine-gun repeats of the same sound.
    const now = this.ctx.currentTime;
    const minGap = name === "land" ? 0.12 : name === "splash" ? 0.25 : 0.04;
    if ((this.last[name] ?? -1) > now - minGap) return;
    this.last[name] = now;

    switch (name) {
      case "jump":
        this.tone(320, 0.16, { type: "triangle", to: 640, vol: 0.22 });
        break;
      case "land":
        this.tone(140, 0.1, { type: "sine", to: 70, vol: 0.25 });
        break;
      case "spring":
        this.tone(180, 0.35, { type: "triangle", to: 900, vol: 0.28 });
        this.tone(260, 0.3, { type: "sine", to: 520, vol: 0.12, delay: 0.05 });
        break;
      case "egg":
        this.tone(NOTE(84), 0.14, { type: "sine", vol: 0.25 });
        this.tone(NOTE(88), 0.22, { type: "sine", vol: 0.22, delay: 0.07 });
        break;
      case "star":
        [84, 88, 91, 96].forEach((n, i) =>
          this.tone(NOTE(n), 0.2, { type: "triangle", vol: 0.18, delay: i * 0.06 }),
        );
        break;
      case "hurt":
        this.tone(440, 0.4, { type: "sawtooth", to: 90, vol: 0.18 });
        this.noise(0.25, { vol: 0.25, freq: 600 });
        break;
      case "checkpoint":
        this.tone(NOTE(76), 0.15, { type: "triangle", vol: 0.2 });
        this.tone(NOTE(83), 0.3, { type: "triangle", vol: 0.2, delay: 0.12 });
        break;
      case "splash":
        this.noise(0.45, { vol: 0.3, freq: 1800, to: 300 });
        break;
      case "stomp":
        this.tone(260, 0.12, { type: "square", to: 120, vol: 0.12 });
        this.noise(0.1, { vol: 0.2, freq: 400 });
        break;
      case "transform":
        this.tone(300, 0.5, { type: "sine", to: 1200, vol: 0.18 });
        this.tone(450, 0.5, { type: "triangle", to: 1800, vol: 0.1, delay: 0.08 });
        break;
      case "stone":
        this.noise(0.3, { vol: 0.35, freq: 160, type: "lowpass" });
        this.tone(70, 0.3, { type: "sine", vol: 0.3 });
        break;
      case "pop":
        this.noise(0.12, { vol: 0.35, freq: 2500 });
        break;
      case "victory":
        [72, 76, 79, 84, 79, 84, 88].forEach((n, i) =>
          this.tone(NOTE(n), i === 6 ? 0.6 : 0.18, {
            type: "triangle",
            vol: 0.22,
            delay: i * 0.12,
          }),
        );
        break;
      case "gameover":
        [72, 67, 64, 60].forEach((n, i) =>
          this.tone(NOTE(n), 0.35, { type: "triangle", vol: 0.22, delay: i * 0.25 }),
        );
        break;
      case "click":
        this.tone(660, 0.06, { type: "triangle", vol: 0.15 });
        break;
      case "denied":
        this.tone(200, 0.15, { type: "square", vol: 0.08 });
        this.tone(170, 0.2, { type: "square", vol: 0.08, delay: 0.12 });
        break;
      case "smash":
        this.noise(0.35, { vol: 0.4, freq: 900, to: 150 });
        this.tone(110, 0.25, { type: "triangle", to: 55, vol: 0.25 });
        break;
      case "switch":
        this.tone(NOTE(79), 0.08, { type: "square", vol: 0.1 });
        this.tone(NOTE(86), 0.18, { type: "triangle", vol: 0.18, delay: 0.08 });
        this.noise(0.5, { vol: 0.12, freq: 220, type: "lowpass", delay: 0.15 });
        break;
      case "rumble":
        this.noise(0.5, { vol: 0.18, freq: 140, type: "lowpass" });
        break;
      case "secret":
        [79, 83, 86, 91, 95].forEach((n, i) =>
          this.tone(NOTE(n), 0.25, { type: "sine", vol: 0.15, delay: i * 0.07 }),
        );
        break;
    }
  }

  /** 0..1 rolling intensity; 0 when airborne. */
  setRoll(v: number) {
    if (!this.ctx || !this.rollGain || !this.rollFilter) return;
    const t = this.ctx.currentTime;
    this.rollGain.gain.setTargetAtTime(Math.min(1, v) * 0.12, t, 0.05);
    this.rollFilter.frequency.setTargetAtTime(180 + v * 260, t, 0.05);
  }

  startMusic(theme: string) {
    if (!this.ctx) return;
    const melody = MELODIES[theme] ?? MELODIES["field"]!;
    if (this.musicTimer !== null && this.melody === melody) return;
    this.stopMusic();
    this.melody = melody;
    this.tempo =
      theme === "cave" || theme === "temple" ? 100 : theme === "factory" ? 126 : theme === "castle" ? 108 : 116;
    this.musicStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 60);
  }

  stopMusic() {
    if (this.musicTimer !== null) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx) return;
    const step = 60 / this.tempo / 2;
    while (this.nextNoteTime < ctx.currentTime + 0.25) {
      const i = this.musicStep % this.melody.length;
      const delay = Math.max(0, this.nextNoteTime - ctx.currentTime);
      const n = this.melody[i] ?? 0;
      if (n)
        this.tone(NOTE(n), step * 1.6, { type: "triangle", vol: 0.22, delay, out: this.musicGain });
      if (i % 8 === 0) {
        const bass = BASS[Math.floor(i / 8) % BASS.length] ?? 48;
        this.tone(NOTE(bass), step * 3.5, { type: "sine", vol: 0.3, delay, out: this.musicGain });
        this.tone(NOTE(bass + 12), step * 3, {
          type: "sine",
          vol: 0.08,
          delay,
          out: this.musicGain,
        });
      }
      if (i % 2 === 0)
        this.tone(NOTE(bassChord(i)), step * 0.8, {
          type: "sine",
          vol: 0.06,
          delay,
          out: this.musicGain,
        });
      this.nextNoteTime += step;
      this.musicStep++;
    }
  }
}

function bassChord(i: number) {
  const root = (BASS[Math.floor(i / 8) % BASS.length] ?? 48) + 24;
  return root + ([0, 7, 12, 7][(i / 2) % 4] ?? 0);
}

export const audio = new GameAudio();
