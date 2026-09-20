import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { PhoneCall } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => {
    const result: { mode?: "signup"; next?: "/onboarding" } = {};
    if (search["mode"] === "signup") result.mode = "signup";
    if (search["next"] === "/onboarding") result.next = "/onboarding";
    return result;
  },
  head: () => ({
    meta: [
      { title: "Connexion — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Créez votre compte AlloClient ou connectez-vous pour relier votre boutique Shopify, WooCommerce ou PrestaShop.",
      },
      { property: "og:title", content: "Connexion — Espace client AlloClient" },
      { property: "og:description", content: "Accédez à votre espace AlloClient et connectez votre boutique." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { mode: requestedMode, next } = Route.useSearch();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(requestedMode ?? "login");
  const postAuthTarget = next === "/onboarding" || mode === "signup" ? "/onboarding" : "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(requestedMode ?? "login");
  }, [requestedMode]);

  useEffect(() => {
    if (!loading && session) {
      void navigate({ to: postAuthTarget });
    }
  }, [loading, session, navigate, postAuthTarget]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/onboarding`,
            data: { full_name: company },
          },
        });
        if (error) throw error;
        if (data.session) {
          toast.success("Compte créé, bienvenue !");
          void navigate({ to: postAuthTarget });
        } else {
          toast.success("Compte créé. Vérifiez votre boîte mail pour confirmer votre adresse.");
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        toast.success("Connexion réussie.");
        void navigate({ to: postAuthTarget });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Connexion impossible.");
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setBusy(true);
    try {
      // Keep the final app destination outside the OAuth redirect URI. Google/Supabase
      // must receive a stable callback URL; query-string variants can break the
      // authorization-code exchange or redirect allow-list matching.
      sessionStorage.setItem("alloclient:oauth-target", postAuthTarget);

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          skipBrowserRedirect: true,
        },
      });

      if (error) throw error;
      if (!data.url) throw new Error("Google n'a pas renvoyé d'URL de connexion.");

      window.location.assign(data.url);
    } catch (error) {
      sessionStorage.removeItem("alloclient:oauth-target");
      setBusy(false);
      toast.error(
        error instanceof Error ? error.message : "Connexion Google indisponible pour le moment.",
      );
    }
  };

  return (
    <div className="grid min-h-screen bg-ink text-ink-foreground lg:grid-cols-2">
      <div className="hidden flex-col justify-between p-10 lg:flex">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-signal text-signal-foreground">
            <PhoneCall className="h-5 w-5" />
          </span>
          <span className="font-display text-lg font-bold">AlloClient</span>
        </Link>
        <div className="max-w-md">
          <h1 className="font-display text-3xl font-bold">Connectez votre boutique, l'agent répond.</h1>
          <p className="mt-4 text-ink-foreground/70">
            Shopify, WooCommerce ou PrestaShop : l'agent lit vos commandes, vos produits et vos pages d'information pour
            répondre à vos clients au téléphone.
          </p>
        </div>
        <p className="text-xs text-ink-foreground/50">Données hébergées en Europe · RGPD</p>
      </div>

      <div className="flex items-center justify-center bg-background p-6 text-foreground">
        <div className="w-full max-w-sm">
          <h2 className="font-display text-2xl font-bold">
            {mode === "login" ? "Connexion" : "Créer un compte"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "login"
              ? "Accédez à votre espace client AlloClient."
              : "Quelques secondes suffisent pour démarrer."}
          </p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === "signup" ? (
              <div className="space-y-1.5">
                <Label htmlFor="company">Nom de la boutique</Label>
                <Input
                  id="company"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Meubles Atelier"
                  required
                />
              </div>
            ) : null}
            <div className="space-y-1.5">
              <Label htmlFor="email">E-mail</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@boutique.fr"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {mode === "login" ? "Se connecter" : "Créer mon compte"}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>

          <Button type="button" variant="outline" className="w-full" onClick={google} disabled={busy}>
            Continuer avec Google
          </Button>

          <button
            type="button"
            className="mt-6 w-full text-sm text-muted-foreground hover:text-foreground"
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
          >
            {mode === "login" ? "Pas encore de compte ? Créer un compte" : "Déjà inscrit ? Se connecter"}
          </button>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            <Link to="/mentions-legales" className="hover:text-foreground">
              Mentions légales
            </Link>
            {" · "}
            <Link to="/confidentialite" className="hover:text-foreground">
              Confidentialité
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
