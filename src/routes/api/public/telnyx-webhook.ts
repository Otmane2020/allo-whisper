import { createFileRoute } from '@tanstack/react-router'

/**
 * Webhook Telnyx Voice API.
 * URL à renseigner dans le portail Telnyx (Voice API application > Webhooks) :
 *   https://project--3ee1c689-5da2-44fd-aeb7-b07f786476db.lovable.app/api/public/telnyx-webhook
 *
 * Phase 1 : accusé de réception + journalisation des événements.
 * Phase 2 : vérifier la signature Telnyx (clé publique, en-têtes telnyx-signature-ed25519),
 * puis piloter l'appel (réponse, transcription, recherche de commande, transfert).
 */
export const Route = createFileRoute('/api/public/telnyx-webhook')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let payload: unknown = null
        try {
          payload = await request.json()
        } catch {
          return new Response('Invalid JSON', { status: 400 })
        }

        const eventType =
          typeof payload === 'object' && payload !== null
            ? (payload as { data?: { event_type?: string } }).data?.event_type
            : undefined

        console.log('[telnyx-webhook] event received:', eventType ?? 'unknown')

        // Telnyx attend un 200 rapide ; le traitement métier arrive en phase 2.
        return new Response('ok', { status: 200 })
      },
      GET: async () => new Response('Telnyx webhook endpoint', { status: 200 }),
    },
  },
})
