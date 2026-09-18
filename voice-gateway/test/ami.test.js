import assert from "node:assert/strict";
import net from "node:net";
import { test } from "node:test";

import { amiCommand, isOvhRegistered, isRegistrationLineRegistered } from "../src/ami.js";

const LOGIN_OK = "Response: Success\r\nActionID: alloclient-login\r\nMessage: Authentication accepted\r\n\r\n";

const MODERN_CMD =
  "Response: Success\r\n" +
  "ActionID: alloclient-cmd\r\n" +
  "Message: Command output follows\r\n" +
  "Output: <Registration/ServerURI...........>  <Auth..........>  <Status.......>\r\n" +
  "Output: ovh-registration/sip:0033185099115@sip.ovh.fr  ovh-auth  Registered\r\n" +
  "Output: \r\n\r\n";

/**
 * Démarre un faux serveur AMI. `script(socket)` décide ce que le serveur
 * écrit, généralement en réaction aux données reçues du client.
 * Retourne { port, close }.
 */
function fakeAmi(script) {
  const sockets = new Set();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("error", err => { if (err.code !== "ECONNRESET") throw err; });
    socket.on("close", () => sockets.delete(socket));
    socket.write("Asterisk Call Manager/11.25.3\r\n");
    script(socket);
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      resolve({
        port: server.address().port,
        close: () =>
          new Promise((r) => {
            for (const s of sockets) s.destroy();
            server.close(r);
          }),
      });
    });
  });
}

/** Répond au login puis à la commande, en écrivant `response` selon `splitFn`. */
function scriptedAmi(response, splitFn = (s) => [s]) {
  return fakeAmi((socket) => {
    let received = "";
    socket.on("data", (chunk) => {
      received += chunk.toString();
      if (received.includes("Action: Login")) {
        received = "";
        socket.write(LOGIN_OK);
      } else if (received.includes("Action: Command")) {
        received = "";
        for (const part of splitFn(response)) socket.write(part);
      }
    });
  });
}

const PARAMS = (port) => ({ host: "127.0.0.1", port, user: "u", password: "p", command: "pjsip show registrations" });

test("réponse moderne : trame unique terminée par une ligne Output vide", async () => {
  const ami = await scriptedAmi(MODERN_CMD);
  const output = await amiCommand({ ...PARAMS(ami.port), timeoutMs: 2000 });
  assert.match(output, /ovh-registration/);
  await ami.close();
});

test("paquets TCP fragmentés octet par octet", async () => {
  const ami = await scriptedAmi(MODERN_CMD, (s) => s.split("").map((c) => c));
  const output = await amiCommand({ ...PARAMS(ami.port), timeoutMs: 5000 });
  assert.match(output, /Registered/);
  await ami.close();
});

test("paquets TCP regroupés : bannière + login + commande en un seul flux", async () => {
  // Le serveur envoie tout d'un coup après réception du login, sans attendre la commande.
  const server = net.createServer((socket) => {
    socket.on("error", err => { if (err.code !== "ECONNRESET") throw err; });
    socket.write("Asterisk Call Manager/11.25.3\r\n");
    socket.once("data", () => {
      socket.write(LOGIN_OK + MODERN_CMD);
    });
  });
  const port = await new Promise((r) => server.listen(0, "127.0.0.1", () => r(server.address().port)));
  const output = await amiCommand({ ...PARAMS(port), timeoutMs: 2000 });
  assert.match(output, /Registered/);
  await new Promise((r) => server.close(r));
});

test("ancien style : Response: Follows puis --END COMMAND--", async () => {
  const oldStyle =
    "Response: Follows\r\nActionID: alloclient-cmd\r\n\r\n" +
    "ovh-registration/sip:0033185099115@sip.ovh.fr  ovh-auth  Registered\r\n" +
    "--END COMMAND--\r\n\r\n";
  const ami = await scriptedAmi(oldStyle);
  const output = await amiCommand({ ...PARAMS(ami.port), timeoutMs: 2000 });
  assert.match(output, /Registered/);
  await ami.close();
});

test("les trames avec un ActionID étranger sont ignorées", async () => {
  const noise = "Event: PeerStatus\r\nActionID: autre-123\r\nResponse: Success\r\n\r\n";
  const ami = await fakeAmi((socket) => {
    let received = "";
    socket.on("data", (chunk) => {
      received += chunk.toString();
      if (received.includes("Action: Login")) {
        received = "";
        socket.write(noise + LOGIN_OK);
      } else if (received.includes("Action: Command")) {
        received = "";
        socket.write(noise + MODERN_CMD);
      }
    });
  });
  const output = await amiCommand({ ...PARAMS(ami.port), timeoutMs: 2000 });
  assert.match(output, /Registered/);
  await ami.close();
});

test("authentification refusée : rejet avant toute commande", async () => {
  let commandReceived = false;
  const ami = await fakeAmi((socket) => {
    socket.on("data", (chunk) => {
      const s = chunk.toString();
      if (s.includes("Action: Command")) commandReceived = true;
      if (s.includes("Action: Login")) {
        socket.write("Response: Error\r\nActionID: alloclient-login\r\nMessage: Authentication failed\r\n\r\n");
      }
    });
  });
  await assert.rejects(amiCommand({ ...PARAMS(ami.port), timeoutMs: 2000 }), /authentification refusée/);
  assert.equal(commandReceived, false);
  await ami.close();
});

test("Response: Error sur la commande : rejet explicite", async () => {
  const ami = await fakeAmi((socket) => {
    let received = "";
    socket.on("data", (chunk) => {
      received += chunk.toString();
      if (received.includes("Action: Login")) {
        received = "";
        socket.write(LOGIN_OK);
      } else if (received.includes("Action: Command")) {
        received = "";
        socket.write("Response: Error\r\nActionID: alloclient-cmd\r\nMessage: No such command\r\n\r\n");
      }
    });
  });
  await assert.rejects(amiCommand({ ...PARAMS(ami.port), timeoutMs: 2000 }), /commande refusée/);
  await ami.close();
});

test("délai dépassé : rejet et nettoyage quand le serveur ne répond pas", async () => {
  const ami = await fakeAmi(() => {});
  await assert.rejects(amiCommand({ ...PARAMS(ami.port), timeoutMs: 200 }), /délai dépassé/);
  await ami.close();
});

test("fermeture prématurée du socket : rejet propre", async () => {
  const ami = await fakeAmi((socket) => {
    socket.on("data", () => socket.destroy());
  });
  await assert.rejects(amiCommand({ ...PARAMS(ami.port), timeoutMs: 2000 }), /fermée prématurément/);
  await ami.close();
});

test("isOvhRegistered : true quand ovh-registration est Registered", async () => {
  const ami = await scriptedAmi(MODERN_CMD);
  assert.equal(await isOvhRegistered(PARAMS(ami.port)), true);
  await ami.close();
});

test("isOvhRegistered : false en cas d'erreur AMI", async () => {
  const ami = await fakeAmi((socket) => socket.destroy());
  assert.equal(await isOvhRegistered(PARAMS(ami.port)), false);
  await ami.close();
});

test("isRegistrationLineRegistered : Registered sur la ligne ovh-registration", () => {
  const output = "Registration/ServerURI  Auth  Status\novh-registration/sip:x@sip.ovh.fr  ovh-auth  Registered";
  assert.equal(isRegistrationLineRegistered(output), true);
});

test("isRegistrationLineRegistered : Not Registered n'est pas confondu avec Registered", () => {
  assert.equal(isRegistrationLineRegistered("ovh-registration/sip:x  ovh-auth  Not Registered"), false);
  assert.equal(isRegistrationLineRegistered("ovh-registration/sip:x  ovh-auth  NotRegistered"), false);
  assert.equal(isRegistrationLineRegistered("ovh-registration/sip:x  ovh-auth  Failed"), false);
  assert.equal(isRegistrationLineRegistered("ovh-registration/sip:x  ovh-auth  Rejected"), false);
  assert.equal(isRegistrationLineRegistered("ovh-registration/sip:x  ovh-auth  Unregistered"), false);
});

test("isRegistrationLineRegistered : seule la ligne ovh-registration compte", () => {
  // Un autre enregistrement Registered ne suffit pas.
  assert.equal(isRegistrationLineRegistered("autre-registration/sip:x  auth  Registered"), false);
  // ovh-registration en échec même si une autre ligne est Registered.
  const mixed = "autre/sip:x  auth  Registered\novh-registration/sip:y  auth  Failed";
  assert.equal(isRegistrationLineRegistered(mixed), false);
});

test("isRegistrationLineRegistered : ligne absente", () => {
  assert.equal(isRegistrationLineRegistered("No objects found."), false);
});
