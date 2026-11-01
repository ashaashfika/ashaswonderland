import { ArrowLeft, Play } from "lucide-react";
import { ScreenShell } from "./ScreenShell";

interface Props {
  onBack: () => void;
  onPlay: () => void;
}

const TIPS: { title: string; text: string }[] = [
  {
    title: "Move & jump",
    text: "Phone: tap the big arrow buttons and the jump button. Computer: arrow keys or A / D to roll, Space or Up to jump.",
  },
  {
    title: "Collect eggs",
    text: "Gather the eggs shown at the top, then reach the red flag. Stars give bonus points and unlock ball trails.",
  },
  {
    title: "Three lives",
    text: "Thorns, deep water, crushing stones and enemies cost a life. You restart from the last green checkpoint flag.",
  },
  {
    title: "Defeat bugs",
    text: "Land on bugs and jelly bouncers from above. Never touch the purple spiky ones!",
  },
  {
    title: "Change form",
    text: "Stand next to a glowing station and press the ✦ button (or E). Stone Ball sinks safely through deep water. Balloon floats up while you hold jump.",
  },
  {
    title: "Smash cracks",
    text: "Roll fast into cracked blocks, land hard on cracked floors or bump them from below. Eggs hide inside! Iron-cornered blocks need the Stone Ball.",
  },
  {
    title: "Secrets & buttons",
    text: "Some walls and floors are fake – roll into them to find secret rooms. Roll over a button to open its gate.",
  },
  {
    title: "Rocks & belts",
    text: "Wobbling rocks drop when you pass underneath – keep rolling! Conveyor belts push you along.",
  },
  { title: "Pause", text: "Tap the pause button, or press Esc / P on a keyboard." },
];

export function HowToPlay({ onBack, onPlay }: Props) {
  return (
    <ScreenShell>
      <div className="game-panel w-full max-w-2xl animate-pop-in p-5 sm:p-7">
        <div className="mb-4 flex items-center gap-3">
          <button
            className="candy-btn candy-sun h-11 w-11 shrink-0"
            onClick={onBack}
            aria-label="Back"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h2 className="text-3xl font-bold">How to Play</h2>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TIPS.map((t) => (
            <li key={t.title} className="rounded-2xl bg-muted p-3">
              <h3 className="text-lg font-semibold text-primary-shade">{t.title}</h3>
              <p className="text-sm leading-snug text-foreground">{t.text}</p>
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-center">
          <button className="candy-btn candy-accent h-14 px-10 text-xl" onClick={onPlay}>
            <Play className="h-6 w-6 fill-current" /> Start Level 1
          </button>
        </div>
      </div>
    </ScreenShell>
  );
}
