// Tiny Web Audio synth for SFX + looping chiptune music.
let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let vols = { sfx: 0.7, music: 0.4 };

function ac() {
  if (!ctx) {
    const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new C();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();
    sfxGain.connect(ctx.destination);
    musicGain.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function applyVolumes() {
  if (sfxGain) sfxGain.gain.value = vols.sfx * 0.5;
  if (musicGain) musicGain.gain.value = vols.music * 0.18;
}
export function setVolumes(sfx: number, music: number) {
  vols = { sfx, music };
  applyVolumes();
}
export function unlockAudio() { try { ac(); } catch { /* no audio */ } }

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function tone(freq: number, dur: number, type: OscillatorType = "square", vol = 0.3, slide = 0, delay = 0, dest?: GainNode | null) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g);
  g.connect(dest ?? sfxGain!);
  o.start(t);
  o.stop(t + dur + 0.02);
}
function noise(dur: number, vol = 0.3, hp = 800) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ctx.createBufferSource();
  s.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(sfxGain!);
  s.start();
}

let lastAt: Record<string, number> = {};
export type Sfx =
  | "paddle" | "wall" | "brick" | "tough" | "metal" | "glass" | "explode" | "good" | "bad"
  | "laser" | "zap" | "throw" | "gnomeFall" | "gnomeBounce" | "santa" | "gift" | "life"
  | "lose" | "win" | "boss" | "bossHit" | "coin" | "launch";

export function sfx(name: Sfx) {
  if (!ctx || vols.sfx <= 0) return;
  const now = performance.now();
  if (now - (lastAt[name] ?? 0) < 35) return; // de-noise bursts
  lastAt[name] = now;
  switch (name) {
    case "paddle": tone(330, 0.08, "square", 0.25, 120); break;
    case "wall": tone(220, 0.04, "triangle", 0.15); break;
    case "brick": tone(520 + Math.random() * 200, 0.07, "square", 0.2, 200); break;
    case "tough": tone(260, 0.07, "sawtooth", 0.18, -60); break;
    case "metal": tone(900, 0.12, "triangle", 0.2, -300); tone(1350, 0.1, "sine", 0.1); break;
    case "glass": tone(1800, 0.15, "sine", 0.15, 400); noise(0.12, 0.15, 3000); break;
    case "explode": noise(0.45, 0.5, 200); tone(90, 0.35, "sawtooth", 0.3, -60); break;
    case "good": [0, 4, 7, 12].forEach((n, i) => tone(mtof(72 + n), 0.09, "square", 0.18, 0, i * 0.05)); break;
    case "bad": [0, -3, -6].forEach((n, i) => tone(mtof(60 + n), 0.12, "sawtooth", 0.18, 0, i * 0.07)); break;
    case "laser": tone(1400, 0.08, "square", 0.12, -900); break;
    case "zap": noise(0.1, 0.2, 2000); tone(600, 0.1, "sawtooth", 0.12, 600); break;
    case "throw": tone(500, 0.15, "triangle", 0.15, -250); break;
    case "gnomeFall": tone(900, 0.4, "sine", 0.18, -700); break;
    case "gnomeBounce": tone(400, 0.12, "sine", 0.25, 500); break;
    case "santa": [0, 4, 7, 4, 0].forEach((n, i) => tone(mtof(67 + n), 0.12, "triangle", 0.2, 0, i * 0.09)); break;
    case "gift": tone(mtof(84), 0.2, "sine", 0.2); tone(mtof(88), 0.2, "sine", 0.15, 0, 0.06); break;
    case "life": [0, 4, 7, 12, 16].forEach((n, i) => tone(mtof(72 + n), 0.12, "square", 0.18, 0, i * 0.07)); break;
    case "lose": [0, -2, -4, -7].forEach((n, i) => tone(mtof(64 + n), 0.2, "triangle", 0.25, 0, i * 0.15)); break;
    case "win": [0, 4, 7, 12, 7, 12, 16].forEach((n, i) => tone(mtof(72 + n), 0.14, "square", 0.2, 0, i * 0.09)); break;
    case "boss": tone(80, 0.8, "sawtooth", 0.3, 40); break;
    case "bossHit": tone(160, 0.15, "square", 0.3, -80); noise(0.1, 0.2, 500); break;
    case "coin": tone(mtof(88), 0.06, "square", 0.12); tone(mtof(95), 0.12, "square", 0.12, 0, 0.05); break;
    case "launch": tone(440, 0.1, "triangle", 0.2, 300); break;
  }
}

export function startMusic(notes: number[], tempo = 0.16) {
  stopMusic();
  if (!ctx) return;
  let i = 0;
  const nt = (j: number) => notes[j % notes.length] ?? 60;
  const bass = [nt(0) - 24, nt(0) - 24, nt(2) - 24, nt(1) - 24];
  musicTimer = window.setInterval(() => {
    if (!ctx || vols.music <= 0) { i++; return; }
    const n = nt(i) + (Math.floor(i / 24) % 2 ? 2 : 0);
    tone(mtof(n), tempo * 0.9, "square", 0.25, 0, 0, musicGain);
    if (i % 4 === 0) tone(mtof(bass[(i / 4) % 4] ?? 36), tempo * 3.5, "triangle", 0.5, 0, 0, musicGain);
    i++;
  }, tempo * 1000);
}
export function stopMusic() {
  if (musicTimer) clearInterval(musicTimer);
  musicTimer = null;
}
