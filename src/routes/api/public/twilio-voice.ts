import { createFileRoute } from '@tanstack/react-router'
import { createHmac, timingSafeEqual } from 'crypto'

/**
 * Webhook vocal Twilio.
 * URL à renseigner dans Twilio (Phone Numbers > Voice > A call comes in, méthode POST) :
 *   https://allo-whisper.lovable.app/api/public/twilio-voice
 *
 * Phase 1 : accueil vocal en français + journalisation de l'appel.
 * Phase 2 : transcription Deepgram, recherche de commande, ticket SAV, transfert humain.
 */

function twiml(body: string) {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`, {
    status: 200,
    headers: { 'Content-Type': 'text/xml; charset=utf-8' },
  })
}

function isValidTwilioSignature(
  authToken: string,
  signature: string | null,
  url: string,
  params: Record<string, string>,
) {
  if (!signature) return false
  const data =
    url +
    Object.keys(params)
      .sort()
      .map((key) => key + params[key])
      .join('')
  const expected = createHmac('sha1', authToken).update(Buffer.from(data, 'utf-8')).digest('base64')
  const a = Buffer.from(signature)
  const b = Buffer.from(expected)
  return a.length === b.length && timingSafeEqual(a, b)
}

export const Route = createFileRoute('/api/public/twilio-voice')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const authToken = process.env['TWILIO_AUTH_TOKEN']
        const raw = await request.text()
        const params = Object.fromEntries(new URLSearchParams(raw)) as Record<string, string>

        if (authToken) {
          const signature = request.headers.get('x-twilio-signature')
          const url = request.headers.get('x-forwarded-proto')
            ? `${request.headers.get('x-forwarded-proto')}://${request.headers.get('host')}${new URL(request.url).pathname}`
            : request.url
          if (!isValidTwilioSignature(authToken, signature, url, params)) {
            console.warn('[twilio-voice] signature invalide pour', params['CallSid'] ?? 'inconnu')
            return new Response('Invalid signature', { status: 403 })
          }
        }

        console.log('[twilio-voice] appel entrant', {
          callSid: params['CallSid'],
          from: params['From'],
          to: params['To'],
          status: params['CallStatus'],
        })

        return twiml(
          `<Say language="fr-FR" voice="Polly.Lea">Bonjour, vous êtes bien chez Meubles Atelier. Je suis Léa, l'assistante du service client. Merci de patienter, un conseiller va vous répondre.</Say><Pause length="1"/>`,
        )
      },
      GET: async () => new Response('Twilio voice webhook endpoint', { status: 200 }),
    },
  },
})
