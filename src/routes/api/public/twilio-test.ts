import { createFileRoute } from "@tanstack/react-router";

import { say, twiml } from "@/lib/twilio-core";

/**
 * Webhook vocal minimal de diagnostic (aucune fonctionnalité avancée) :
 * pas de Gather, pas de transfert, pas d'enregistrement, pas de Media Streams.
 * URL à coller dans Twilio (POST) :
 *   https://allo-whisper.lovable.app/api/public/twilio-test
 */
const MESSAGE = "Bonjour, ceci est un test de votre assistant AlloClient.";

const handler = async () => twiml(say(MESSAGE));

export const Route = createFileRoute("/api/public/twilio-test")({
  server: {
    handlers: {
      POST: handler,
      GET: handler,
    },
  },
});
