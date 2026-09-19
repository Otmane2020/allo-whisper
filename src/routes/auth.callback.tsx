import { Link, createFileRoute } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [
      { title: "Connexion Google — AlloClient" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: GoogleOAuthCallback,
});

const ALLOWED_TARGETS = new Set(["/dashboard", "/onboarding"]);

function oauthTarget() {
  const stored = sessionStorage.getItem("alloclient:oauth-target");
  return stored && ALLOWED_TARGETS.has(stored) ? stored : "/dashboard";
}

function clearOAuthState() {
  sessionStorage.removeItem("alloclient:oauth-target");
}

function GoogleOAuthCallback() {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const finish = async () => {
      const url = new URL(window.location.href);
      const providerError =
        url.searchParams.get("error_description") || url.searchParams.get("error");

      if (providerError) {
        clearOAuthState();
        if (!cancelled) setErrorMessage(providerError);
        return;
      }

      try {
        // Supabase normally detects OAuth tokens in the callback URL itself.
        // Check that first so we never exchange the same authorization code twice.
        const {
          data: { session: existingSession },
        } = await supabase.auth.getSession();

        if (existingSession) {
          const target = oauthTarget();
          clearOAuthState();
          window.location.replace(target);
          return;
        }

        // PKCE callbacks return ?code=. Exchange it once, client-side, with the
        // verifier that Supabase stored when signInWithOAuth started.
        const code = url.searchParams.get("code");
        if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;

          const {
            data: { session },
          } = await supabase.auth.getSession();
          if (!session) throw new Error("La session Google n'a pas pu être créée.");

          const target = oauthTarget();
          clearOAuthState();
          window.location.replace(target);
          return;
        }

        // Implicit callbacks can expose tokens in the URL fragment. This fallback
        // is only used if automatic URL detection did not already create a session.
        const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");
        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;

          const target = oauthTarget();
          clearOAuthState();
          window.location.replace(target);
          return;
        }

        throw new Error("Retour Google incomplet. Relancez la connexion.");
      } catch (error) {
        clearOAuthState();
        if (!cancelled) {
          setErrorMessage(
            error instanceof Error ? error.message : "Connexion Google impossible.",
          );
        }
      }
    };

    void finish();
    return () => {
      cancelled = true;
    };
  }, []);

  if (errorMessage) {
    return (
      <main className="grid min-h-screen place-items-center bg-background px-6">
        <div className="w-full max-w-sm rounded-2xl border bg-card p-6 text-center">
          <h1 className="font-display text-xl font-semibold">Connexion Google interrompue</h1>
          <p className="mt-2 text-sm text-muted-foreground">{errorMessage}</p>
          <Button asChild className="mt-5 w-full">
            <Link to="/auth">Réessayer</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen place-items-center bg-background px-6">
      <div className="text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
        <p className="mt-3 text-sm text-muted-foreground">Connexion Google en cours…</p>
      </div>
    </main>
  );
}
