import { Link } from "@tanstack/react-router";
import { Menu, PhoneCall, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

const sections = [
  { href: "/demo", label: "Démo complète", route: true },
  { href: "/#capacites", label: "Capacités", route: false },
  { href: "/#secteurs", label: "Secteurs", route: false },
  { href: "/#roi", label: "Gains", route: false },
  { href: "/#tarifs", label: "Tarifs", route: false },
  { href: "/#faq", label: "Questions", route: false },
];


export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink/90 text-ink-foreground backdrop-blur">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-signal text-signal-foreground">
            <PhoneCall className="h-5 w-5" />
          </span>
          <span className="truncate font-display text-lg font-bold">AlloClient</span>
        </Link>

        <div className="flex items-center gap-2">
          <nav className="hidden items-center gap-1 lg:flex">
            {sections.map((section) => (
              <a
                key={section.href}
                href={section.href}
                className="rounded-md px-3 py-2 text-sm text-ink-foreground/75 transition-colors hover:bg-white/10 hover:text-ink-foreground"
              >
                {section.label}
              </a>
            ))}
          </nav>
          <Button asChild variant="ghost" className="hidden text-ink-foreground hover:bg-white/10 sm:inline-flex">
            <Link to="/dashboard">Espace client</Link>
          </Button>
          <Button asChild className="hidden bg-signal text-signal-foreground hover:bg-signal/90 sm:inline-flex">
            <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
              Créer mon agent
            </Link>
          </Button>

          <button
            type="button"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setOpen((v) => !v)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/15 lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-white/10 px-4 py-3 lg:hidden">
          <nav className="flex flex-col">
            {sections.map((section) => (
              <a
                key={section.href}
                href={section.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-ink-foreground/80 hover:bg-white/10"
              >
                {section.label}
              </a>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2.5 text-sm text-ink-foreground/80 hover:bg-white/10"
            >
              Espace client
            </Link>
            <Link
              to="/auth"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2.5 text-sm text-ink-foreground/80 hover:bg-white/10"
            >
              Connexion
            </Link>
            <Button asChild className="mt-2 bg-signal text-signal-foreground hover:bg-signal/90">
              <Link
                to="/auth"
                search={{ mode: "signup", next: "/onboarding" }}
                onClick={() => setOpen(false)}
              >
                Créer mon agent
              </Link>
            </Button>
          </nav>
        </div>
      ) : null}

    </header>
  );
}
