# Push worker (closed-tab alerts)

A small Cloudflare Worker that sends a Web Push when a trip or craft finishes while the game tab is closed. It is optional: without it, local alerts still work while the browser is running.

## How it works

- The game subscribes via the browser push service and `POST`s `{endpoint, alerts:[{kind, at}]}` to `/schedule` (kinds: `travel`, `craft`).
- A cron trigger runs every minute and sends a **payload-less**, VAPID-signed push for each due alert. The service worker shows a generic notification.
- Gathering repeats forever, so it has no finish time and no alert.
- KV listing is eventually consistent and cron runs per minute, so alerts can be a minute or so late. Durable Objects would scale better if this grows.

## Setup

1. `node scripts/gen-vapid.mjs` prints a private JWK and the public key. Never commit the private key.
2. `wrangler kv namespace create SUBS`, then put the id in `wrangler.toml`.
3. `wrangler secret put VAPID_PRIVATE_JWK` and `wrangler secret put VAPID_SUBJECT` (e.g. `mailto:you@example.com`).
4. Set `ALLOWED_ORIGIN` in `wrangler.toml` to the site origin, then `wrangler deploy`.
5. Build the game with `VITE_PUSH_URL=<worker url>` and `VITE_VAPID_PUBLIC_KEY=<public key>`.

## Privacy

Stored per subscription: the push endpoint and the finish times only, keyed by a SHA-256 of the endpoint, with a TTL. No payload, save data or identity is sent or stored. Entries are deleted on delivery, on 404/410 from the push service, and when the player turns alerts off.
