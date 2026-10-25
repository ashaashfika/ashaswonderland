import type { ReactNode } from "react";
import menuBg from "@/assets/menu-bg.jpg";

/** Scenic backdrop shared by all menu screens. */
export function ScreenShell({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-y-auto overflow-x-hidden">
      <img
        src={menuBg}
        alt=""
        width={1600}
        height={907}
        className="pointer-events-none fixed inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none fixed inset-0 bg-gradient-to-b from-background/10 via-transparent to-foreground/25" />
      <div className="relative flex min-h-full items-center justify-center p-4 py-6">
        {children}
      </div>
    </div>
  );
}

export function BallMascot({ size = 88 }: { size?: number }) {
  return (
    <div className="relative" style={{ width: size, height: size * 2 }} aria-hidden>
      <div
        className="absolute left-1/2 bottom-0 h-3 -translate-x-1/2 animate-shadow-pulse rounded-full bg-foreground/40"
        style={{ width: size * 0.9 }}
      />
      <div
        className="ball-css absolute bottom-1 left-0 animate-bounce-ball"
        style={{ width: size, height: size }}
      >
        <div className="absolute left-[22%] top-[16%] h-[18%] w-[26%] rotate-[-25deg] rounded-full bg-card/70" />
      </div>
    </div>
  );
}
