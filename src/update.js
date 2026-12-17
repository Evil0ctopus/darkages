function bounded(promise, message) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(message)), 15000);
    }),
  ]).finally(() => clearTimeout(timer));
}

async function updateWorker(registration) {
  await bounded(registration.update(), "The update check timed out. Try again when connected.");
  const worker = registration.installing ?? registration.waiting;
  if (!worker || worker.state === "activated") return;
  await new Promise((resolve, reject) => {
    const finish = (error) => {
      clearTimeout(timer);
      worker.removeEventListener("statechange", check);
      if (error) reject(error);
      else resolve();
    };
    const check = () => {
      if (worker.state === "activated") finish();
      else if (worker.state === "redundant") finish(new Error("The new game files could not activate. Please retry."));
      else if (worker.state === "installed") worker.postMessage({ type: "activate-update" });
    };
    const timer = setTimeout(() => finish(new Error("The game update timed out. Please retry.")), 15000);
    worker.addEventListener("statechange", check);
    check();
  });
}

// CacheStorage contains downloaded files; saved games and preferences stay in localStorage.
export async function refreshGame(save, onStatus) {
  if (!save()) throw new Error("Could not save your progress. Export your save before updating.");
  const url = new URL(location.href);
  url.searchParams.set("_update", Date.now().toString());
  onStatus("Checking for fresh game files...");
  const response = await fetch(url.href, {
    cache: "no-store",
    headers: { Accept: "text/html" },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !response.headers.get("content-type")?.includes("text/html")) {
    throw new Error("Fresh game files are unavailable. Please try again later.");
  }
  // Finish downloading before removing any offline fallback.
  await response.text();
  onStatus("Refreshing downloaded game files. Your save is kept.");
  const app = new URL(import.meta.env.BASE_URL, document.baseURI);
  const registration = await navigator.serviceWorker?.getRegistration(app.href);
  if (registration?.scope === app.href) await updateWorker(registration);
  if (typeof caches !== "undefined") {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => /^darkages-v\d+$/.test(name)).map((name) => caches.delete(name)));
  }
  // Idle progress may have advanced during the network check.
  if (!save()) throw new Error("Could not save your latest progress. Export your save before reloading.");
  onStatus("Reloading the latest game. Your save is kept.");
  location.replace(url.href);
}
