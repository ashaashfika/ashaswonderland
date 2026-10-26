import { GameApp } from "@/components/game/GameApp";
import type { GameHostProps } from "../types";

/** Website adapter for Bouncy Ball. The game itself is unchanged. */
export default function BouncyBall({ onExit }: GameHostProps) {
  return <GameApp onExit={onExit} />;
}
