import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plug,
  RefreshCw,
  ShieldCheck,
  Store,
  Trash2,
} from "lucide-react";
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

type PlatformGuide = {
  id: StorePlatform;
  label: string;
  logo: string;
  domain: string;
  keyLabel: string;
  secretLabel: string;
  steps: string[];
  docs: string;
};

const platforms: PlatformGuide[] = [
  {
    id: "shopify",
    label: "Shopify",
    logo: "https://cdn.simpleicons.org/shopify/7AB55C",
    domain: "maboutique.myshopify.com",
    keyLabel: "Client ID",
    secretLabel: "Client Secret",
    steps: [
      "Ouvrez le Dev Dashboard Shopify et créez une application.",
      "Autorisez la lecture des commandes, produits et contenu, puis installez l'application.",
      "Copiez le Client ID et le Client Secret ci-dessous.",
    ],
    docs: "https://shopify.dev/docs/apps/build/authentication-authorization/access-tokens/client-credentials-grant",
  },
  {
    id: "woocommerce",
    label: "WooCommerce",
    logo: "https://cdn.simpleicons.org/woocommerce/96588A",
    domain: "maboutique.fr",
    keyLabel: "Clé client",
    secretLabel: "Secret client",
    steps: [
      "Dans WordPress, ouvrez WooCommerce → Réglages → Avancé → API REST.",
      "Ajoutez une clé avec l'autorisation Lecture.",
      "Copiez la clé client et le secret client ci-dessous.",
    ],
    docs: "https://woocommerce.com/document/woocommerce-rest-api/",
  },
  {
    id: "prestashop",
    label: "PrestaShop",
    logo: "https://cdn.simpleicons.org/prestashop/DF0067",
    domain: "maboutique.fr",
    keyLabel: "Clé webservice",
    secretLabel: "",
    steps: [
      "Activez le webservice dans Paramètres avancés → Webservice.",
      "Ajoutez une clé et cochez uniquement les permissions GET nécessaires.",
      "Copiez la clé webservice ci-dessous.",
    ],
    docs: "https://devdocs.prestashop-project.org/8/webservice/tutorials/creating-access/",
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
  const sync = useServerFn(syncStore);
  const [stores, setStores] = useState<StoreRow[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showConnectionForm, setShowConnectionForm] = useState(false);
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
  const platform = platforms.find((item) => item.id === form.platform)!;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const saved = await save({ data: form });
      const result = await test({ data: { id: saved.id } });
      if (result.ok) toast.success("Boutique connectée. L'import automatique va démarrer.");
      else toast.error(result.message);
      setForm(emptyForm);
      setShowConnectionForm(false);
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
      if (result.ok) toast.success(`Connexion réussie : ${result.count} élément(s) lus.`);
      else toast.error(result.message);
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Test impossible.");
    } finally {
      setBusy(false);
    }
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

  const runSync = async (id: string) => {
    setBusy(true);
    try {
      await sync({ data: { id } });
      toast.success("Synchronisation démarrée. Les lots suivants sont importés automatiquement.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Synchronisation impossible.");
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async (id: string) => {
    setBusy(true);
    try {
      await remove({ data: { id } });
      if (preview?.storeId === id) setPreview(null);
      if (stores.length === 1) setShowConnectionForm(true);
      toast.success("Connexion supprimée.");
      await refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Suppression impossible.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-5">
      {!loading && stores.length > 0 && !showConnectionForm && !form.id ? (
        <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Store className="h-5 w-5 text-primary" />
            </span>
            <div>
              <h2 className="font-display font-semibold">Boutiques connectées</h2>
              <p className="text-sm text-muted-foreground">
                {stores.length} {stores.length > 1 ? "boutiques actives" : "boutique active"} pour votre agent.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setForm(emptyForm);
              setShowConnectionForm(true);
            }}
          >
            <Plug className="mr-1.5 h-4 w-4" />
            Ajouter une boutique
          </Button>
        </div>
      ) : null}

      {!loading && (stores.length === 0 || showConnectionForm || Boolean(form.id)) ? (
        <div className="rounded-2xl border bg-card p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Store className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg font-semibold">
              {form.id ? "Modifier la boutique" : "Connecter une boutique"}
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {form.id
              ? "Modifiez uniquement les informations nécessaires."
              : "Choisissez la plateforme puis renseignez vos accès."}
          </p>

          <form onSubmit={submit} className="mt-5 space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            {platforms.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setForm((current) => ({ ...current, platform: item.id }))}
                className={cn(
                  "flex items-center gap-3 rounded-xl border p-3 text-left transition-colors",
                  form.platform === item.id
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "hover:bg-secondary",
                )}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white p-2 shadow-sm">
                  <img
                    src={item.logo}
                    alt={`Logo ${item.label}`}
                    className="h-full w-full object-contain"
                  />
                </span>
                <span className="font-medium">{item.label}</span>
              </button>
            ))}
          </div>

          <div className="rounded-xl border bg-secondary/35 p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold">Guide de connexion {platform.label}</p>
              <a
                href={platform.docs}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                Guide officiel <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <ol className="mt-3 grid gap-2 sm:grid-cols-3">
              {platform.steps.map((step, index) => (
                <li key={step} className="flex gap-2 text-xs text-muted-foreground">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                    {index + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Nom de la boutique"
              id="store-name"
              value={form.name}
              placeholder="Sweet Deco"
              onChange={(name) => setForm((f) => ({ ...f, name }))}
              required
            />
            <Field
              label="Adresse de la boutique"
              id="store-domain"
              value={form.domain}
              placeholder={platform.domain}
              onChange={(domain) => setForm((f) => ({ ...f, domain }))}
              required
            />
            <Field
              label={platform.keyLabel}
              id="store-key"
              type="password"
              value={form.apiKey}
              placeholder={form.id ? "Laisser vide pour conserver la clé" : "••••••••••••"}
              onChange={(apiKey) => setForm((f) => ({ ...f, apiKey }))}
              required={!form.id}
            />
            {platform.secretLabel ? (
              <Field
                label={platform.secretLabel}
                id="store-secret"
                type="password"
                value={form.apiSecret}
                placeholder={form.id ? "Laisser vide pour conserver le secret" : "••••••••••••"}
                onChange={(apiSecret) => setForm((f) => ({ ...f, apiSecret }))}
                required={!form.id}
              />
            ) : null}
          </div>

          <div className="grid gap-3 rounded-xl border bg-secondary/40 p-4 sm:grid-cols-3">
            <AccessToggle
              label="Commandes"
              checked={form.accessOrders}
              onChange={(accessOrders) => setForm((f) => ({ ...f, accessOrders }))}
            />
            <AccessToggle
              label="Produits"
              checked={form.accessProducts}
              onChange={(accessProducts) => setForm((f) => ({ ...f, accessProducts }))}
            />
            <AccessToggle
              label="Pages et informations"
              checked={form.accessPages}
              onChange={(accessPages) => setForm((f) => ({ ...f, accessPages }))}
            />
          </div>

          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Vos identifiants sont enregistrés côté serveur. Ils ne sont jamais réaffichés dans
              votre espace client. AlloClient utilise uniquement les accès en lecture sélectionnés.
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              {busy ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Plug className="mr-2 h-4 w-4" />
              )}
              {form.id ? "Enregistrer les modifications" : "Connecter ma boutique"}
            </Button>
            {form.id || stores.length > 0 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setForm(emptyForm);
                  setShowConnectionForm(false);
                }}
              >
                Annuler
              </Button>
            ) : null}
          </div>
        </form>
      </div>
      ) : null}

      <div className="space-y-3">
        <h3 className="font-display text-base font-semibold">Mes boutiques</h3>
        {loading ? (
          <p className="text-sm text-muted-foreground">Chargement…</p>
        ) : stores.length === 0 ? (
          <p className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
            Aucune boutique connectée. Le guide ci-dessus vous accompagne étape par étape.
          </p>
        ) : (
          stores.map((store) => {
            const storePlatform = platforms.find((item) => item.id === store.platform)!;
            return (
              <div key={store.id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white p-2 shadow-sm">
                      <img
                        src={storePlatform.logo}
                        alt=""
                        className="h-full w-full object-contain"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="font-display font-semibold">{store.name}</p>
                      <p className="truncate text-sm text-muted-foreground">
                        {storePlatform.label} · {store.domain}
                      </p>
                    </div>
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
                        ? "À corriger"
                        : "À tester"}
                  </Badge>
                </div>
                {store.last_error ? (
                  <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-xs text-destructive">
                    {store.last_error}
                  </p>
                ) : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  {store.platform === "shopify" && store.status === "connected" ? (
                    <Button size="sm" disabled={busy} onClick={() => void runSync(store.id)}>
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Synchroniser maintenant
                    </Button>
                  ) : null}
                  {store.status !== "connected" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void runTest(store.id)}
                      disabled={busy}
                    >
                      <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Tester
                    </Button>
                  ) : null}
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
                        Voir {r.label.toLowerCase()}
                      </Button>
                    ))}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setForm({
                        id: store.id,
                        platform: store.platform,
                        name: store.name,
                        domain: store.domain,
                        apiKey: "",
                        apiSecret: "",
                        accessOrders: store.access_orders,
                        accessProducts: store.access_products,
                        accessPages: store.access_pages,
                        accessWrite: false,
                        apiVersion: SHOPIFY_API_VERSION,
                      });
                      setShowConnectionForm(true);
                    }}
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
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-secondary/35 px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
                    <span>
                      <strong className="font-semibold text-foreground">
                        {store.sync?.counts["products"] ?? 0}
                      </strong>{" "}
                      produits
                    </span>
                    <span>
                      <strong className="font-semibold text-foreground">
                        {store.sync?.counts["orders"] ?? 0}
                      </strong>{" "}
                      commandes
                    </span>
                    <span>
                      <strong className="font-semibold text-foreground">
                        {store.sync?.counts["pages"] ?? 0}
                      </strong>{" "}
                      pages
                    </span>
                    {store.sync?.last_synced_at ? (
                      <span className="sm:ml-auto">
                        Mis à jour le {new Date(store.sync.last_synced_at).toLocaleString("fr-FR")}
                      </span>
                    ) : null}
                    {store.sync?.last_error ? (
                      <span className="w-full text-destructive">{store.sync.last_error}</span>
                    ) : null}
                  </div>
                ) : null}
                {preview?.storeId === store.id ? (
                  <div className="mt-4 rounded-xl border bg-secondary/40 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      <CheckCircle2 className="h-3.5 w-3.5 text-primary" />{" "}
                      {resources.find((r) => r.id === preview.resource)?.label} lues en direct
                    </p>
                    <ul className="mt-2 space-y-1.5">
                      {preview.items.length === 0 ? (
                        <li className="text-sm text-muted-foreground">Aucun élément renvoyé.</li>
                      ) : (
                        preview.items.slice(0, 10).map((item) => (
                          <li key={item.id} className="rounded-lg bg-background px-3 py-2 text-sm">
                            <span className="font-medium">{item.title}</span>
                            <span className="text-muted-foreground"> · {item.subtitle}</span>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}

function Field({
  label,
  id,
  value,
  placeholder,
  onChange,
  type = "text",
  required = false,
}: {
  label: string;
  id: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        autoComplete={type === "password" ? "new-password" : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
      />
    </div>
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
