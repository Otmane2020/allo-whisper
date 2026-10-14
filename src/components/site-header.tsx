import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/logo-mark";

const sections = [
  { href: "/#capacites", label: "Produit", route: false },
  { href: "/#secteurs", label: "Cas d'usage", route: false },
  { href: "/#roi", label: "Gains", route: false },
  { href: "/#mission", label: "Notre mission", route: false },
  { href: "/#tarifs", label: "Tarifs", route: false },
  { href: "/#faq", label: "FAQ", route: false },
  { href: "/blog/", label: "Blog", route: false },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 bg-background/95 text-foreground backdrop-blur">
      <div className="mx-auto grid h-[88px] max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-6 sm:px-10 2xl:px-20">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <LogoMark />
          <span className="truncate font-display text-2xl font-bold tracking-tight">AlloClient</span>
        </Link>

        <div className="flex items-center gap-6">
          <nav className="hidden items-center gap-4 2xl:flex">
            {sections.map((section) => (
              <a key={section.href} href={section.href} className="inline-flex h-11 items-center text-base text-[#3E4B44] transition-colors hover:text-foreground">
                {section.label}
              </a>
            ))}
            <Link to="/choisir" className="inline-flex h-11 items-center text-base font-semibold text-foreground transition-colors hover:text-primary">Standard ou Prospection ?</Link>
          </nav>
          <Link to="/dashboard" className="hidden h-11 items-center text-base text-[#3E4B44] transition-colors hover:text-foreground sm:inline-flex">Espace client</Link>
          <Button asChild className="hidden sm:inline-flex"><Link to="/choisir">Créer mon agent</Link></Button>

          <Button variant="outline" size="icon" type="button" aria-label={open ? "Fermer le menu" : "Ouvrir le menu"} aria-expanded={open} onClick={() => setOpen((v) => !v)} className="h-10 w-10 shrink-0 rounded-full 2xl:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {open ? (
        <div className="border-t bg-background px-4 py-3 2xl:hidden">
          <nav className="flex flex-col">
            {sections.map((section) => (
              <a key={section.href} href={section.href} onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">{section.label}</a>
            ))}
            <Link to="/choisir" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-semibold text-foreground hover:bg-secondary">Standard ou Prospection ?</Link>
            <Link to="/dashboard" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">Espace client</Link>
            <Link to="/auth" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground">Connexion</Link>
            <Button asChild className="mt-2"><Link to="/choisir" onClick={() => setOpen(false)}>Créer mon agent</Link></Button>
          </nav>
        </div>
      ) : null}
    </header>
  );
}
