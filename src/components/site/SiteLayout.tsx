import { Link } from "@tanstack/react-router";
import { Gamepad2, Home, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className="site-bg flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b-2 border-card/70 bg-card/75 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2" aria-label="Asha's Wonderland home">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-candy text-candy-foreground shadow-[0_4px_0_var(--candy-shade)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="font-display text-xl font-bold leading-none sm:text-2xl">
              <span className="wonder-text">Asha's Wonderland</span>
            </span>
          </Link>
          <nav className="flex items-center gap-1" aria-label="Main">
            <Link to="/" className="nav-pill" activeOptions={{ exact: true }}>
              <Home className="h-4 w-4" />
              <span className="max-[360px]:sr-only">Home</span>
            </Link>
            <Link to="/games" className="nav-pill" activeOptions={{ exact: true }}>
              <Gamepad2 className="h-4 w-4" />
              <span className="max-[360px]:sr-only">Games</span>
            </Link>
          </nav>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-16 border-t-2 border-card/70 bg-card/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:px-6">
          <p className="font-display font-semibold text-foreground">Asha's Wonderland</p>
          <p>Free games for everyone · Play right in your browser</p>
        </div>
      </footer>
    </div>
  );
}
