import { describe, it, expect, vi } from "vitest";
import { audio } from "@/games/egg-catcher-farmyard/game/audio";

describe("sound controls", () => {
  it("mute cancels scheduled music duck recovery and silences every channel", () => {
    const parameter = () => ({ cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn(), setValueAtTime: vi.fn() });
    const sfx = parameter();
    const hens = parameter();
    const music = parameter();
    const previous = { ctx: audio.ctx, sfx: audio.sfxGain, hens: audio.henGain, music: audio.musicGain, settings: audio.settings };
    try {
      audio.ctx = { currentTime: 12 } as AudioContext;
      audio.sfxGain = { gain: sfx } as unknown as GainNode;
      audio.henGain = { gain: hens } as unknown as GainNode;
      audio.musicGain = { gain: music } as unknown as GainNode;
      audio.set({ muted: true });
      for (const gain of [sfx, hens, music]) {
        expect(gain.cancelScheduledValues).toHaveBeenCalledWith(12);
        expect(gain.setValueAtTime).toHaveBeenCalledWith(0, 12);
        expect(gain.setTargetAtTime.mock.calls[0]?.[0]).toBe(0);
      }
    } finally {
      audio.ctx = previous.ctx;
      audio.sfxGain = previous.sfx;
      audio.henGain = previous.hens;
      audio.musicGain = previous.music;
      audio.settings = previous.settings;
    }
  });
});