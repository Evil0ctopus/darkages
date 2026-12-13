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

export function notifyArrival(name, hidden = typeof document !== "undefined" && document.hidden) {
  if (!hidden || !notifyEnabled()) return false;
  try {
    new Notification("Darkages", { body: `Your party arrived at ${name}.` });
    return true;
  } catch {
    return false;
  }
}
