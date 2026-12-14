# Push worker (closed-tab alerts)

A small Cloudflare Worker that sends a Web Push when a trip or craft finishes while the game tab is closed. It is optional: without it, local alerts still work while the browser is running.

## How it works

- The game subscribes via the browser push service and `POST`s `{endpoint, alerts:[{kind, at}]}` to `/schedule` (kinds: `travel`, `craft`).
- A per-subscription Durable Object schedules an alarm and sends a **payload-less**, VAPID-signed push for each due alert. The service worker shows a generic notification. Failed deliveries are retried every minute for up to a day.
- Gathering repeats forever, so it has no finish time and no alert.
- Only supported browser push-service endpoints are accepted; redirects are not followed. Alarm delivery can be delayed, and an interrupted delivery can occasionally be retried.

## Setup

1. `node scripts/gen-vapid.mjs` prints a private JWK and the public key. Never commit the private key.
2. `wrangler secret put VAPID_PRIVATE_JWK` and `wrangler secret put VAPID_SUBJECT` (e.g. `mailto:you@example.com`).
3. Set `ALLOWED_ORIGIN` in `wrangler.toml` to the site origin, then `wrangler deploy`.
4. Build the game with `VITE_PUSH_URL=<worker url>` and `VITE_VAPID_PUBLIC_KEY=<public key>`.

Existing KV-based deployments need players to reopen the game to register schedules with the new Durable Objects; old KV entries expire on their original TTL.

## Privacy

Stored per subscription: the push endpoint and the finish times only, keyed by a SHA-256 of the endpoint. No payload, save data or identity is sent or stored. Entries are deleted on delivery, after retries expire, on 404/410 from the push service, and when the player turns alerts off.
