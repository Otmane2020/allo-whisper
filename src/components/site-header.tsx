import { Link } from "@tanstack/react-router";
import { Menu, PhoneCall, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";

const sections = [
  { href: "/#capacites", label: "Produit", route: false },
  { href: "/#secteurs", label: "Cas d'usage", route: false },
  { href: "/#roi", label: "Gains", route: false },
  { href: "/#tarifs", label: "Tarifs", route: false },
  { href: "/#faq", label: "FAQ", route: false },
];


export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b bg-background/90 text-foreground backdrop-blur">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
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
                className="rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {section.label}
              </a>
            ))}
          </nav>
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link to="/dashboard">Espace client</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link to="/auth" search={{ mode: "signup", next: "/onboarding" }}>
              Créer mon agent
            </Link>
          </Button>

          <button
            type="button"
            aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
            onClick={() => setOpen((v) => !v)}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border lg:hidden"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t bg-background px-4 py-3 lg:hidden">
          <nav className="flex flex-col">
            {sections.map((section) => (
              <a
                key={section.href}
                href={section.href}
                onClick={() => setOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                {section.label}
              </a>
            ))}
            <Link
              to="/dashboard"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              Espace client
            </Link>
            <Link
              to="/auth"
              onClick={() => setOpen(false)}
              className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              Connexion
            </Link>
            <Button asChild className="mt-2">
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
