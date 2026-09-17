import net from "node:net";

/**
 * Client AMI (Asterisk Manager Interface) minimal : connexion, une commande,
 * déconnexion. Utilisé uniquement pour vérifier périodiquement que la ligne
 * OVH SIP est bien enregistrée auprès de sip.ovh.fr.
 */
export function amiCommand({ host, port, user, password, command, timeoutMs = 5000 }) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let buffer = "";
    let stage = 0;
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error("AMI : délai dépassé"));
    }, timeoutMs);

    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      if (stage === 0 && buffer.includes("\r\n\r\n")) {
        stage = 1;
        buffer = "";
        socket.write(`Action: Login\r\nUsername: ${user}\r\nSecret: ${password}\r\nActionID: login\r\n\r\n`);
      } else if (stage === 1 && buffer.includes("ActionID: login")) {
        stage = 2;
        buffer = "";
        socket.write(`Action: Command\r\nCommand: ${command}\r\nActionID: cmd\r\n\r\n`);
      } else if (stage === 2 && (buffer.includes("--END COMMAND--") || buffer.includes("Response: Error"))) {
        clearTimeout(timer);
        socket.write("Action: Logoff\r\n\r\n");
        socket.end();
        resolve(buffer);
      }
    });

    socket.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export async function isOvhRegistered(ami) {
  try {
    const output = await amiCommand({ ...ami, command: "pjsip show registrations outbound" });
    return /Registered/i.test(output) && !/Not Registered|Failed/i.test(output);
  } catch {
    return false;
  }
}
