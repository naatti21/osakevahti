// Web Push with WebCrypto only: VAPID (RFC 8292) and aes128gcm (RFC 8188, RFC 8291).
const utf8 = new TextEncoder();
const CURVE = { name: "ECDH", namedCurve: "P-256" };
const SIGNING = { name: "ECDSA", namedCurve: "P-256" };

export const toBase64Url = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const fromBase64Url = (text) =>
  Uint8Array.from(atob(String(text).replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

async function hkdf(salt, secret, info, length) {
  const key = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

export async function createVapidKeys() {
  const pair = await crypto.subtle.generateKey(SIGNING, true, ["sign", "verify"]);
  return {
    publicKey: toBase64Url(await crypto.subtle.exportKey("raw", pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey("jwk", pair.privateKey),
  };
}

// `test` pins the salt and sender key, so that the RFC 8291 example can be checked.
export async function encryptPayload(text, { p256dh, auth }, test = {}) {
  const receiver = fromBase64Url(p256dh), secret = fromBase64Url(auth);
  const sender = test.sender || await crypto.subtle.generateKey(CURVE, true, ["deriveBits"]);
  const senderPublic = new Uint8Array(await crypto.subtle.exportKey("raw", sender.publicKey));
  const receiverKey = await crypto.subtle.importKey("raw", receiver, CURVE, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: receiverKey }, sender.privateKey, 256));
  const input = await hkdf(secret, shared, concat(utf8.encode("WebPush: info\0"), receiver, senderPublic), 32);
  const salt = test.salt || crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey(
    "raw", await hkdf(salt, input, utf8.encode("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const iv = await hkdf(salt, input, utf8.encode("Content-Encoding: nonce\0"), 12);
  // One record; the trailing 2 marks it as the last one.
  const body = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, concat(utf8.encode(text), new Uint8Array([2])));
  return concat(salt, new Uint8Array([0, 0, 16, 0, senderPublic.length]), senderPublic, new Uint8Array(body));
}

export async function vapidHeader(endpoint, vapid, subject, now) {
  const part = (value) => toBase64Url(utf8.encode(JSON.stringify(value)));
  const token = part({ typ: "JWT", alg: "ES256" }) + "." +
    part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject });
  const key = await crypto.subtle.importKey("jwk", vapid.privateJwk, SIGNING, false, ["sign"]);
  const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, utf8.encode(token));
  return `vapid t=${token}.${toBase64Url(signature)}, k=${vapid.publicKey}`;
}

// "sent", "gone" (the browser dropped the subscription) or "failed" (worth a retry).
export async function sendPush(subscription, message, vapid, subject, now = Date.now()) {
  try {
    const response = await fetch(subscription.endpoint, {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        Authorization: await vapidHeader(subscription.endpoint, vapid, subject, now),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: "3600",
        Urgency: "high",
      },
      body: await encryptPayload(JSON.stringify(message), subscription.keys),
    });
    await response.body?.cancel();
    if (response.ok) return "sent";
    return response.status === 404 || response.status === 410 ? "gone" : "failed";
  } catch {
    return "failed";
  }
}
