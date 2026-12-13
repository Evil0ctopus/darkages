/* global TimestampTrigger */
// Arrival alerts via the Notifications API. Only shown while the tab is hidden; opt-in via a user gesture.
const KEY = "darkages-notify";

export const notifySupported = () => typeof Notification !== "undefined";
export const notifyEnabled = () => notifySupported() && Notification.permission === "granted" && localStorage.getItem(KEY) !== "0";

export async function setNotify(on) {
  if (!notifySupported()) return false;
  if (on && Notification.permission === "default") await Notification.requestPermission();
  const enabled = on && Notification.permission === "granted";
  localStorage.setItem(KEY, enabled ? "1" : "0");
  return enabled;
}

// Detects a completed trip between two states; returns the destination id or null.
export function arrivedAt(prev, next) {
  return prev.travel && !next.travel ? next.location : null;
}

const arrivalBody = (name) => `Your party arrived at ${name}.`;
const worker = () => (typeof navigator !== "undefined" ? navigator.serviceWorker : undefined);

// Prefers the service worker (the only way to notify on Android), falling back to a page notification.
async function show(body) {
  try {
    const reg = await worker()?.getRegistration();
    if (reg) return void (await reg.showNotification("Darkages", { body, tag: "arrival", icon: "icon-192.png" }));
    new Notification("Darkages", { body });
  } catch {}
}

export function notifyArrival(name, hidden = typeof document !== "undefined" && document.hidden) {
  if (!hidden || !notifyEnabled()) return false;
  show(arrivalBody(name));
  return true;
}

// Time left on a trip in real milliseconds at 1x, which is how a closed tab progresses.
export const arrivalDelay = (travel) => Math.max(0, travel.duration - travel.elapsed);

// Asks for an alert while the tab is closed. Uses scheduled notifications where the browser has them (Chrome behind a flag),
// and otherwise a timer in the service worker, which only fires while the browser keeps that worker alive.
export async function armArrival(travel, name, now = Date.now()) {
  if (!notifyEnabled() || !travel) return false;
  try {
    const reg = await worker()?.getRegistration();
    if (!reg) return false;
    const delay = arrivalDelay(travel);
    if (typeof TimestampTrigger === "function" && "showTrigger" in Notification.prototype) {
      await reg.showNotification("Darkages", { body: arrivalBody(name), tag: "arrival", icon: "icon-192.png", showTrigger: new TimestampTrigger(now + delay) });
    }
    reg.active?.postMessage({ type: "arrival", delay, body: arrivalBody(name) });
    return true;
  } catch {
    return false;
  }
}

export async function disarmArrival() {
  try {
    const reg = await worker()?.getRegistration();
    reg?.active?.postMessage({ type: "cancel" });
    for (const n of (await reg?.getNotifications({ tag: "arrival", includeTriggered: true })) ?? []) n.close();
  } catch {}
}
