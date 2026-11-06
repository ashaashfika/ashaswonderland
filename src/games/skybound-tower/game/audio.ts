// Original synthesized sound effects and per-tower music (no external assets).
let ctx: AudioContext | null = null;
let sfxG: GainNode | null = null;
let musG: GainNode | null = null;
let vol = { music: 0.5, sfx: 0.8 };
let musTimer: ReturnType<typeof setInterval> | null = null;

export function initAudio() {
  if (ctx) { if (ctx.state === "suspended") void ctx.resume(); return; }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  sfxG = ctx.createGain(); musG = ctx.createGain();
  sfxG.connect(ctx.destination); musG.connect(ctx.destination);
  setVolumes(vol.music, vol.sfx);
}
export function setVolumes(m: number, s: number) {
  vol = { music: m, sfx: s };
  if (musG) musG.gain.value = m * 0.18;
  if (sfxG) sfxG.gain.value = s * 0.5;
}
function tone(f: number, d: number, type: OscillatorType, v = 0.3, f2?: number, delay = 0, out = sfxG) {
  if (!ctx || !out) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(); const g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
}
function noise(d: number, v: number, freq: number) {
  if (!ctx || !sfxG) return;
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * d), ctx.sampleRate);
  const ch = buf.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = v;
  src.connect(f).connect(g).connect(sfxG); src.start();
}
export const sfx = {
  jump: () => tone(330, 0.14, "square", 0.1, 660),
  hijump: () => { tone(280, 0.3, "square", 0.1, 1200); tone(560, 0.3, "triangle", 0.08, 1800); },
  wall: () => tone(520, 0.1, "triangle", 0.2, 980),
  land: () => noise(0.08, 0.3, 700),
  coin: () => { tone(988, 0.07, "square", 0.08); tone(1319, 0.14, "square", 0.08, undefined, 0.06); },
  power: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, "triangle", 0.15, undefined, i * 0.06)),
  brk: () => noise(0.3, 0.4, 500),
  spring: () => tone(200, 0.35, "sine", 0.25, 900),
  combo: (n: number) => [0, 4, 7, 12].slice(0, 2 + Math.min(2, Math.floor(n / 15))).forEach((s, i) => tone(523 * 2 ** (s / 12), 0.18, "square", 0.1, undefined, i * 0.08)),
  hurt: () => tone(240, 0.3, "sawtooth", 0.15, 70),
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, "sawtooth", 0.1, undefined, i * 0.18)),
  high: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.2, "square", 0.1, undefined, i * 0.12)),
  click: () => tone(700, 0.05, "triangle", 0.12),
};

const PATTERN = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 5, 4, 3, 1];
export function playMusic(m: { scale: number[]; base: number; bpm: number; wave: OscillatorType }) {
  stopMusic();
  if (!ctx) return;
  const c = ctx;
  let stepI = 0; const beat = 60 / m.bpm / 2; let next = c.currentTime + 0.1;
  const note = (deg: number, oct: number) => m.base * 2 ** ((m.scale[((deg % m.scale.length) + m.scale.length) % m.scale.length] ?? 0) / 12 + oct + Math.floor(deg / m.scale.length));
  musTimer = setInterval(() => {
    while (next < c.currentTime + 0.25) {
      const delay = next - c.currentTime;
      const deg = PATTERN[stepI % 16]! + (Math.floor(stepI / 32) % 2 ? 2 : 0);
      if (stepI % 2 === 0 || stepI % 8 === 3) tone(note(deg, 0), beat * 1.6, m.wave, 0.25, undefined, delay, musG);
      if (stepI % 4 === 0) tone(note(Math.floor(stepI / 16) % 2 ? 3 : 0, -2), beat * 3.5, "triangle", 0.4, undefined, delay, musG);
      next += beat; stepI++;
    }
  }, 60);
}
export function stopMusic() { if (musTimer) clearInterval(musTimer); musTimer = null; }
