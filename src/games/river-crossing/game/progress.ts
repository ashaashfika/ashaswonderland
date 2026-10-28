const KEY = "asha-river-progress-v1";
const SND = "asha-river-sound-v1";

export function loadCompleted(): number[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v.filter((n) => typeof n === "number") : [];
  } catch {
    return [];
  }
}

export function markCompleted(id: number) {
  const c = new Set(loadCompleted());
  c.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...c])); } catch { /* ignore */ }
}

export const isUnlocked = (id: number, completed: number[]) => id === 1 || completed.includes(id - 1) || completed.includes(id);

export function nextLevel(completed: number[], total = 10) {
  for (let i = 1; i <= total; i++) if (!completed.includes(i)) return i;
  return total;
}

export function loadSoundPrefs(): { sfx: boolean; amb: boolean } {
  try {
    return { sfx: true, amb: true, ...JSON.parse(localStorage.getItem(SND) || "{}") };
  } catch {
    return { sfx: true, amb: true };
  }
}

export function saveSoundPrefs(p: { sfx: boolean; amb: boolean }) {
  try { localStorage.setItem(SND, JSON.stringify(p)); } catch { /* ignore */ }
}
