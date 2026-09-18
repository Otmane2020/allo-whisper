import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageSquarePlus, Plug, RefreshCw, Store, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { syncStore } from "@/lib/store-sync.functions";
import {
  addOrderComment,
  deleteStore,
  listStores,
  readStoreResource,
  saveStore,
  SHOPIFY_API_VERSION,
  testStore,
  type StoreItem,
  type StorePlatform,
  type StoreResource,
  type StoreRow,
} from "@/lib/stores.functions";

const platforms: {
  id: StorePlatform;
  label: string;
  domain: string;
  keyLabel: string;
  secretLabel: string;
  help: string;
}[] = [
  {
    id: "shopify",
    label: "Shopify",
    domain: "maboutique.myshopify.com",
    keyLabel: "Client ID de l'app Shopify",
    secretLabel: "Client Secret de l'app Shopify",
    help: "Pour votre propre boutique : créez l'app dans le Dev Dashboard Shopify, configurez ses accès, publiez sa version puis installez-la sur votre boutique. Renseignez ici le Client ID et le Client Secret disponibles dans les paramètres de l'app. AlloClient gère le jeton temporaire côté serveur. L'app et la boutique doivent appartenir à la même organisation ; sinon une installation OAuth est nécessaire. Une ancienne app peut encore utiliser son jeton existant à la place du Client ID, sans Client Secret.",
  },
  {
    id: "woocommerce",
    label: "WooCommerce",
    domain: "maboutique.fr",
    keyLabel: "Consumer key",
    secretLabel: "Consumer secret",
    help: "WooCommerce → Réglages → Avancé → API REST → Ajouter une clé (lecture/écriture pour laisser l'agent commenter une commande).",
  },
  {
    id: "prestashop",
    label: "PrestaShop",
    domain: "maboutique.fr",
    keyLabel: "Clé webservice",
    secretLabel: "",
    help: "Paramètres avancés → Webservice → Ajouter une clé avec les permissions de lecture.",
  },
];

const resources: { id: StoreResource; label: string }[] = [
  { id: "orders", label: "Commandes" },
  { id: "products", label: "Produits" },
  { id: "pages", label: "Pages" },
];

const emptyForm = {
  id: null as string | null,
  platform: "shopify" as StorePlatform,
  name: "",
  domain: "",
  apiKey: "",
  apiSecret: "",
  accessOrders: true,
  accessProducts: true,
  accessPages: true,
  accessWrite: false,
  apiVersion: SHOPIFY_API_VERSION,
};

export function StoreConnections() {
  const load = useServerFn(listStores);
  const save = useServerFn(saveStore);
  const remove = useServerFn(deleteStore);
  const test = useServerFn(testStore);
  const read = useServerFn(readStoreResource);
  const comment_fn = useServerFn(addOrderComment);
  const sync = useServerFn(syncStore);

  const [comments, setComments] = useState<Record<string, string>>({});
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState<{
    storeId: string;
    resource: StoreResource;
    items: StoreItem[];
  } | null>(null);

  const refresh = useCallback(async () => {
    try {
      setStores(await load({}));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Chargement impossible.");
    } finally {
      setLoading(false);
    }
  }, [load]);

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    return () => clearInterval(timer);
  }, [refresh]);

  const platform = platforms.find((p) => p.id === form.platform)!;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = await save({ data: form });
      const connection = await test({ data: { id: saved.id } });
      if (connection.ok) toast.success("Boutique connectée. L'import automatique va démarrer.");
      else toast.error(connection.message);
      setForm(emptyForm);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Enregistrement impossible.");
    } finally {
      setBusy(false);
    }
  };

  const runTest = async (id: string) => {
    setBusy(true);
    try {
      const result = await test({ data: { id } });
      if (result.ok) toast.success(`Connexion réussie : ${result.count} ${result.resource} lues.`);
      else toast.error(result.message);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test impossible.");
    } finally {
      setBusy(false);
    }
  };

  const runSync = async (id: string) => {
    setBusy(true);
    try {
      await sync({ data: { id } });
      toast.success("Synchronisation démarrée. Les lots suivants sont importés automatiquement.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Synchronisation impossible.");
    } finally { setBusy(false); }
  };

  const runRead = async (id: string, resource: StoreResource) => {
    setBusy(true);
    try {
      const result = await read({ data: { id, resource } });
      if (!result.ok) {
        toast.error(result.message);
        setPreview(null);
      } else {
        setPreview({ storeId: id, resource, items: result.items });
        toast.success(`${result.items.length} élément(s) lus.`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Lecture impossible.");
    } finally {
      setBusy(false);
    }
  };

  const runComment = async (id: string, orderId: string) => {
    const comment = (comments[orderId] ?? "").trim();
    if (!comment) {
      toast.error("Écrivez d'abord le commentaire à ajouter.");
      return;
    }
    setBusy(true);
    try {
      const result = await comment_fn({ data: { id, orderId, comment } });
      if (result.ok) {
        toast.success(result.message);
        setComments((c) => ({ ...c, [orderId]: "" }));
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Écriture impossible.");
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async (id: string) => {
    setBusy(true);
    try {
      await remove({ data: { id } });
      if (preview?.storeId === id) setPreview(null);
      toast.success("Connexion supprimée.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="rounded-2xl border bg-card p-5">
        <div className="flex items-center gap-2">
          <Store className="h-4 w-4 text-primary" />
          <h2 className="font-display text-lg font-semibold">Connecter une boutique</h2>
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Connectez votre boutique et choisissez les informations accessibles à votre assistant :
          commandes, produits et pages. Les modifications restent désactivées par défaut.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            {platforms.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setForm((f) => ({ ...f, platform: item.id }))}
                className={cn(
                  "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
                  form.platform === item.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-secondary",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{platform.help}</p>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="store-name">Nom de la boutique</Label>
              <Input
                id="store-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Meubles Atelier"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="store-domain">Domaine</Label>
              <Input
                id="store-domain"
                value={form.domain}
                onChange={(e) => setForm((f) => ({ ...f, domain: e.target.value }))}
                placeholder={platform.domain}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="store-key">{platform.keyLabel}</Label>
              <Input
                id="store-key"
                type="password"
                autoComplete="new-password"
                value={form.apiKey}
                onChange={(e) => setForm((f) => ({ ...f, apiKey: e.target.value }))}
                placeholder="••••••••••••"
                required={!form.id}
              />
            </div>
            {platform.secretLabel ? (
              <div className="space-y-1.5">
                <Label htmlFor="store-secret">{platform.secretLabel}</Label>
                <Input
                  id="store-secret"
                  type="password"
                  autoComplete="new-password"
                  value={form.apiSecret}
                  onChange={(e) => setForm((f) => ({ ...f, apiSecret: e.target.value }))}
                  placeholder="••••••••••••"
                />
              </div>
            ) : null}
          </div>

          <div className="grid gap-3 rounded-xl border bg-secondary/40 p-4 sm:grid-cols-3">
            <AccessToggle
              label="Accès commandes"
              checked={form.accessOrders}
              onChange={(v) => setForm((f) => ({ ...f, accessOrders: v }))}
            />
            <AccessToggle
              label="Accès produits"
              checked={form.accessProducts}
              onChange={(v) => setForm((f) => ({ ...f, accessProducts: v }))}
            />
            <AccessToggle
              label="Accès pages"
              checked={form.accessPages}
              onChange={(v) => setForm((f) => ({ ...f, accessPages: v }))}
            />
          </div>

          <div className="grid gap-3 rounded-xl border bg-secondary/40 p-4 sm:grid-cols-2">
            <AccessToggle
              label="Écriture (commenter une commande)"
              checked={form.accessWrite}
              onChange={(v) => setForm((f) => ({ ...f, accessWrite: v }))}
            />
            {form.platform === "shopify" ? (
              <div className="space-y-1.5">
                <Label htmlFor="store-version">Version Shopify (réglage avancé)</Label>
                <Input
                  id="store-version"
                  value={form.apiVersion}
                  onChange={(e) => setForm((f) => ({ ...f, apiVersion: e.target.value }))}
                  placeholder={SHOPIFY_API_VERSION}
                />
              </div>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Sans écriture, l'agent lit seulement. Avec l'écriture, il peut ajouter un commentaire
            interne sur une commande (Shopify et WooCommerce ; PrestaShop reste en lecture).
          </p>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Plug className="mr-2 h-4 w-4" />
              )}
              {form.id ? "Mettre à jour" : "Enregistrer la boutique"}
            </Button>
            {form.id ? (
              <Button type="button" variant="ghost" onClick={() => setForm(emptyForm)}>
                Annuler la modification
              </Button>
            ) : null}
          </div>
        </form>
      </div>

      <div className="space-y-3">
        <h3 className="font-display text-base font-semibold">Boutiques connectées</h3>
        {loading ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : stores.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            Aucune boutique connectée pour l'instant. Renseignez le formulaire ci-dessus pour donner
            à l'agent l'accès à vos commandes.
          </p>
        ) : (
          stores.map((store) => (
            <div key={store.id} className="rounded-2xl border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display font-semibold">{store.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {platforms.find((p) => p.id === store.platform)?.label} · {store.domain}
                  </p>
                  {store.last_error ? (
                    <p className="mt-1 text-xs text-destructive">{store.last_error}</p>
                  ) : null}
                </div>
                <Badge
                  variant={
                    store.status === "connected"
                      ? "default"
                      : store.status === "error"
                        ? "destructive"
                        : "secondary"
                  }
                >
                  {store.status === "connected"
                    ? "Connectée"
                    : store.status === "error"
                      ? "Erreur"
                      : "À tester"}
                </Badge>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {store.platform === "shopify" && store.status === "connected" ? (
                  <Button size="sm" disabled={busy} onClick={() => void runSync(store.id)}>
                    <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Synchroniser maintenant
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void runTest(store.id)}
                  disabled={busy}
                >
                  <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Tester la connexion
                </Button>
                {resources
                  .filter((r) =>
                    r.id === "orders"
                      ? store.access_orders
                      : r.id === "products"
                        ? store.access_products
                        : store.access_pages,
                  )
                  .map((r) => (
                    <Button
                      key={r.id}
                      size="sm"
                      variant="secondary"
                      onClick={() => void runRead(store.id, r.id)}
                      disabled={busy}
                    >
                      Lire les {r.label.toLowerCase()}
                    </Button>
                  ))}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setForm({
                      id: store.id,
                      platform: store.platform,
                      name: store.name,
                      domain: store.domain,
                      apiKey: store.api_key ?? "",
                      apiSecret: store.api_secret ?? "",
                      accessOrders: store.access_orders,
                      accessProducts: store.access_products,
                      accessPages: store.access_pages,
                      accessWrite: store.access_write,
                      apiVersion: store.api_version || SHOPIFY_API_VERSION,
                    })
                  }
                >
                  Modifier
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => void runDelete(store.id)}
                  disabled={busy}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Supprimer
                </Button>
              </div>

              {store.platform === "shopify" && store.status === "connected" ? (
                <div className="mt-4 rounded-xl bg-secondary/40 p-3 text-sm" aria-live="polite">
                  <p className="font-medium">{store.sync?.status === "complete" ? "Données disponibles pour votre agent" : store.sync?.status === "error" ? "Import à vérifier" : "Import automatique par lots"}</p>
                  <p className="mt-1 text-muted-foreground">
                    {store.sync?.counts['products'] ?? 0} fiches produit / variantes · {store.sync?.counts['orders'] ?? 0} commandes vérifiables par e-mail · {store.sync?.counts['pages'] ?? 0} pages importées
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">{store.automatic_sync ? "Synchronisation automatique activée : lots de 100, mise à jour toutes les 15 minutes après la fin de l'import." : "La planification automatique n'est pas encore disponible. Vérifiez la configuration serveur."} Stock non vérifiable : indiqué comme inconnu.</p>
                  {store.sync?.last_synced_at ? <p className="mt-1 text-xs text-muted-foreground">Dernière synchronisation complète : {new Date(store.sync.last_synced_at).toLocaleString("fr-FR")}</p> : null}
                  {store.sync?.last_error ? <p className="mt-1 text-destructive">{store.sync.last_error}</p> : null}
                </div>
              ) : null}

              {preview && preview.storeId === store.id ? (
                <div className="mt-4 rounded-xl border bg-secondary/40 p-3">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {resources.find((r) => r.id === preview.resource)?.label} lues en direct
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {preview.items.length === 0 ? (
                      <li className="text-sm text-muted-foreground">
                        Aucun élément renvoyé par la boutique.
                      </li>
                    ) : (
                      preview.items.slice(0, 10).map((item) => (
                        <li key={item.id} className="rounded-lg bg-background px-3 py-2 text-sm">
                          <span className="font-medium">{item.title}</span>
                          <span className="text-muted-foreground"> · {item.subtitle}</span>
                          {preview.resource === "orders" && store.access_write ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              <Input
                                value={comments[item.id] ?? ""}
                                onChange={(e) =>
                                  setComments((c) => ({ ...c, [item.id]: e.target.value }))
                                }
                                placeholder="Commentaire à ajouter à la commande"
                                className="h-9 min-w-[200px] flex-1"
                              />
                              <Button
                                size="sm"
                                onClick={() => void runComment(store.id, item.id)}
                                disabled={busy}
                              >
                                <MessageSquarePlus className="mr-1.5 h-3.5 w-3.5" /> Commenter
                              </Button>
                            </div>
                          ) : null}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </section>
  );
}

function AccessToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}
