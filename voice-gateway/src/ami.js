import net from "node:net";

/**
 * Client AMI (Asterisk Manager Interface) minimal : connexion, une commande,
 * déconnexion. Utilisé uniquement pour vérifier périodiquement que la ligne
 * OVH SIP est bien enregistrée auprès de sip.ovh.fr.
 *
 * Protocole géré :
 * - bannière serveur terminée par un simple CRLF ;
 * - trames AMI complètes terminées par CRLF CRLF, y compris fragmentées ou
 *   regroupées dans les paquets TCP ;
 * - authentification validée (Response: Success + ActionID) avant la commande ;
 * - corrélation des ActionID (les trames étrangères sont ignorées) ;
 * - réponses Command modernes (Response: Success + "Command output follows",
 *   fin marquée par une ligne Output vide) et anciennes (Response: Follows,
 *   fin marquée par --END COMMAND--) ;
 * - Response: Error, délai dépassé et fermeture prématurée, avec nettoyage
 *   systématique du socket et du timer.
 */

const LOGIN_ACTION_ID = "alloclient-login";
const COMMAND_ACTION_ID = "alloclient-cmd";

/** Découpe une trame AMI brute (sans le CRLF CRLF final) en en-têtes et lignes Output. */
function parseFrame(raw) {
  const headers = {};
  const output = [];
  for (const line of raw.split("\r\n")) {
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "output") output.push(value);
    else headers[key] = value;
  }
  return { headers, output, raw };
}

export function amiCommand({ host, port, user, password, command, timeoutMs = 5000 }) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let buffer = "";
    let stage = "banner"; // banner -> login -> command
    let commandOutput = [];
    let followsMode = false; // ancien style : Response: Follows reçu
    let settled = false;

    const timer = setTimeout(() => {
      fail(new Error("AMI : délai dépassé"));
    }, timeoutMs);

    function cleanup() {
      clearTimeout(timer);
      socket.removeAllListeners();
      socket.destroy();
    }

    function fail(err) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    }

    function done(result) {
      if (settled) return;
      settled = true;
      try {
        socket.write("Action: Logoff\r\n\r\n");
      } catch {
        // socket déjà fermé : sans importance
      }
      cleanup();
      resolve(result);
    }

    function handleFrame(frame) {
      const actionId = frame.headers["actionid"];

      if (stage === "login") {
        if (actionId !== LOGIN_ACTION_ID) return;
        const response = (frame.headers.response || "").toLowerCase();
        if (response !== "success") {
          return fail(
            new Error(
              `AMI : authentification refusée (${frame.headers.message || frame.headers.response || "réponse invalide"})`
            )
          );
        }
        stage = "command";
        socket.write(`Action: Command\r\nCommand: ${command}\r\nActionID: ${COMMAND_ACTION_ID}\r\n\r\n`);
        return;
      }

      if (stage !== "command") return;

      const response = (frame.headers.response || "").toLowerCase();

      if (actionId === COMMAND_ACTION_ID) {
        if (response === "error") {
          return fail(new Error(`AMI : commande refusée (${frame.headers.message || "Response: Error"})`));
        }

        commandOutput.push(...frame.output);

        // Ancien style : Response: Follows, la sortie arrive ensuite dans des
        // trames sans ActionID et la fin est marquée par --END COMMAND--.
        if (response === "follows") followsMode = true;
        if (frame.raw.includes("--END COMMAND--")) {
          return done(commandOutput.join("\n"));
        }

        // Style moderne : Response: Success + "Command output follows", la fin
        // est marquée par une ligne Output vide en fin de trame.
        const message = (frame.headers.message || "").toLowerCase();
        if (response === "success" && message.includes("command output follows")) {
          if (/Output:[ \t]*$/.test(frame.raw)) {
            return done(commandOutput.join("\n"));
          }
        }
        return;
      }

      // Trames de sortie ancien style, sans ActionID : lignes brutes.
      if (followsMode) {
        const lines = frame.raw.split("\r\n").filter((l) => l !== "--END COMMAND--");
        commandOutput.push(...lines);
        if (frame.raw.includes("--END COMMAND--")) {
          return done(commandOutput.join("\n"));
        }
      }
    }

    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");

      if (stage === "banner") {
        const idx = buffer.indexOf("\r\n");
        if (idx === -1) return; // bannière pas encore complète
        buffer = buffer.slice(idx + 2);
        stage = "login";
        socket.write(
          `Action: Login\r\nUsername: ${user}\r\nSecret: ${password}\r\nActionID: ${LOGIN_ACTION_ID}\r\n\r\n`
        );
      }

      let idx;
      while ((idx = buffer.indexOf("\r\n\r\n")) !== -1) {
        const raw = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 4);
        handleFrame(parseFrame(raw));
        if (settled) return;
      }
    });

    socket.on("error", (err) => fail(err));
    socket.on("close", () => fail(new Error("AMI : connexion fermée prématurément")));
  });
}

/**
 * Analyse la sortie de `pjsip show registrations` : ne se fie qu'à la ligne de
 * l'enregistrement demandé, sans confondre Registered avec Not Registered,
 * NotRegistered ou Failed.
 */
export function isRegistrationLineRegistered(output, name = "ovh-registration") {
  const needle = name.toLowerCase();
  const line = output
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.toLowerCase().includes(needle));
  if (!line) return false;
  if (/not ?registered|unregistered|failed|rejected/i.test(line)) return false;
  return /\bregistered\b/i.test(line);
}

export async function isOvhRegistered(ami) {
  try {
    const output = await amiCommand({ ...ami, command: "pjsip show registrations" });
    return isRegistrationLineRegistered(output);
  } catch {
    return false;
  }
}
