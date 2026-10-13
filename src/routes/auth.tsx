import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LogoMark } from "@/components/logo-mark";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";

function authErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const normalized = message.toLowerCase();
  if (normalized.includes("weak") || normalized.includes("easy to guess")) {
    return "Ce mot de passe est trop facile à deviner. Choisissez au moins 8 caractères et mélangez lettres, chiffres et symbole.";
  }
  if (normalized.includes("same password")) {
    return "Le nouveau mot de passe doit être différent de l'ancien.";
  }
  if (normalized.includes("password") && normalized.includes("short")) {
    return "Le mot de passe est trop court. Utilisez au moins 8 caractères.";
  }
  if (normalized.includes("invalid login credentials")) {
    return "E-mail ou mot de passe incorrect.";
  }
  if (normalized.includes("rate limit")) {
    return "Trop de tentatives. Attendez quelques minutes avant de réessayer.";
  }
  return message || "Une erreur est survenue. Réessayez dans quelques instants.";
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>) => {
    const result: { mode?: "signup" | "forgot" | "reset"; next?: "/onboarding" | "/prospection" } = {};
    if (["signup", "forgot", "reset"].includes(String(search["mode"]))) {
      result.mode = search["mode"] as "signup" | "forgot" | "reset";
    }
    if (search["next"] === "/onboarding" || search["next"] === "/prospection") {
      result.next = search["next"] as "/onboarding" | "/prospection";
    }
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
      {
        property: "og:description",
        content: "Accédez à votre espace AlloClient et connectez votre boutique.",
      },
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
  const [mode, setMode] = useState<"login" | "signup" | "forgot" | "reset">(
    requestedMode ?? "login",
  );
  const postAuthTarget = next === "/onboarding" || mode === "signup" ? "/onboarding" : "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(requestedMode ?? "login");
  }, [requestedMode]);

  useEffect(() => {
    if (!loading && session && mode !== "reset") {
      void navigate({ to: postAuthTarget });
    }
  }, [loading, session, navigate, postAuthTarget]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth?mode=reset`,
        });
        if (error) throw error;
        toast.success("E-mail envoyé. Consultez votre boîte de réception et vos courriers indésirables.");
      } else if (mode === "reset") {
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut();
        setPassword("");
        setMode("login");
        toast.success("Mot de passe modifié. Vous pouvez maintenant vous connecter.");
      } else if (mode === "signup") {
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
      toast.error("Action impossible", {
        description: authErrorMessage(error),
        duration: 8_000,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-ink text-ink-foreground lg:grid-cols-2">
      <div className="hidden flex-col justify-between p-10 lg:flex">
        <Link to="/" className="flex items-center gap-2">
          <LogoMark inverted className="h-9 w-9" />
          <span className="font-display text-lg font-bold">AlloClient</span>
        </Link>
        <div className="max-w-md">
          <h1 className="font-display text-3xl font-bold">
            Connectez votre boutique, l'agent répond.
          </h1>
          <p className="mt-4 text-ink-foreground/70">
            Shopify, WooCommerce ou PrestaShop : l'agent lit vos commandes, vos produits et vos
            pages d'information pour répondre à vos clients au téléphone.
          </p>
        </div>
        <p className="text-xs text-ink-foreground/50">Données hébergées en Europe · RGPD</p>
      </div>

      <div className="flex items-center justify-center bg-background p-6 text-foreground">
        <div className="w-full max-w-sm">
          <h2 className="font-display text-2xl font-bold">
            {mode === "login"
              ? "Connexion"
              : mode === "signup"
                ? "Créer un compte"
                : mode === "forgot"
                  ? "Mot de passe oublié"
                  : "Nouveau mot de passe"}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "login"
              ? "Accédez à votre espace client AlloClient."
              : mode === "signup"
                ? "Quelques secondes suffisent pour démarrer."
                : mode === "forgot"
                  ? "Saisissez votre e-mail pour recevoir un lien sécurisé."
                  : "Choisissez un nouveau mot de passe pour votre compte."}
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
            {mode !== "reset" ? (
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
            ) : null}
            {mode !== "forgot" ? (
              <div className="space-y-1.5">
              <Label htmlFor="password">Mot de passe</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={8}
                required
              />
              {mode !== "login" ? (
                <p className="text-xs leading-relaxed text-muted-foreground">
                  8 caractères minimum. Évitez les mots courants et utilisez des lettres, des
                  chiffres et un symbole.
                </p>
              ) : null}
              </div>
            ) : null}
            {mode === "login" ? (
              <button
                type="button"
                className="block text-sm font-medium text-primary hover:underline"
                onClick={() => setMode("forgot")}
              >
                Mot de passe oublié ?
              </button>
            ) : null}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy
                ? "Veuillez patienter…"
                : mode === "login"
                  ? "Se connecter"
                  : mode === "signup"
                    ? "Créer mon compte"
                    : mode === "forgot"
                      ? "Envoyer le lien sécurisé"
                      : "Enregistrer le nouveau mot de passe"}
            </Button>
          </form>

          {mode !== "reset" ? (
            <button
              type="button"
              className="mt-6 w-full text-sm text-muted-foreground hover:text-foreground"
              onClick={() => setMode(mode === "login" ? "signup" : "login")}
            >
              {mode === "login"
                ? "Pas encore de compte ? Créer un compte"
                : "Retour à la connexion"}
            </button>
          ) : null}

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
