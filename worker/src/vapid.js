// VAPID (RFC 8292) request signing with WebCrypto only, so it runs in a Cloudflare Worker, Node 20+ and tests alike.
// Pushes carry no payload, so no message encryption (RFC 8291) is needed and the push service never sees any game data.

const enc = new TextEncoder();

export const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

// Uncompressed P-256 point (0x04 || x || y); this is the `applicationServerKey` browsers subscribe with.
export function publicKeyOf(jwk) {
  const point = new Uint8Array(65);
  point[0] = 4;
  point.set(fromB64url(jwk.x), 1);
  point.set(fromB64url(jwk.y), 33);
  return b64url(point);
}

export async function vapidHeaders(endpoint, jwk, subject, now = Date.now()) {
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const claims = { aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: subject };
  const input = `${b64url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })))}.${b64url(enc.encode(JSON.stringify(claims)))}`;
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(input));
  return { Authorization: `vapid t=${input}.${b64url(sig)}, k=${publicKeyOf(jwk)}`, TTL: "3600", Urgency: "high" };
}
