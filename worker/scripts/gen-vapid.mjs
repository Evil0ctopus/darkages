// Prints a VAPID key pair. Usage: node worker/scripts/gen-vapid.mjs
// Keep the private JWK secret (`wrangler secret put VAPID_PRIVATE_JWK`); the public key goes in the site build as VITE_VAPID_PUBLIC_KEY.
import { publicKeyOf } from "../src/vapid.js";

const { privateKey } = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const jwk = await crypto.subtle.exportKey("jwk", privateKey);
console.log(`VAPID_PRIVATE_JWK (secret):\n${JSON.stringify(jwk)}\n\nVITE_VAPID_PUBLIC_KEY (public):\n${publicKeyOf(jwk)}`);
