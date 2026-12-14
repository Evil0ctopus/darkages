import { shareCode, importCode } from "./save.js";

// Cloud save stores a share code in a private GitHub Gist owned by the player. The token (gist scope only) stays in this browser.
const API = "https://api.github.com/gists";
const FILE = "darkages-save.txt";
const TOKEN_KEY = "darkages-gist-token";
const ID_KEY = "darkages-gist-id";
const SYNC_KEY = "darkages-gist-synced"; // updated_at of the cloud copy this browser last uploaded or downloaded

const store = () => globalThis.localStorage;
export const getToken = () => store()?.getItem(TOKEN_KEY) ?? "";
export const setToken = (t) => (t ? store()?.setItem(TOKEN_KEY, t.trim()) : store()?.removeItem(TOKEN_KEY));
export const getGistId = () => store()?.getItem(ID_KEY) ?? "";

export class ConflictError extends Error {
  constructor() {
    super("The cloud save changed since this browser last synced (another device uploaded).");
    this.name = "ConflictError";
  }
}

async function call(url, init, fetchFn) {
  const token = getToken();
  if (!token) throw new Error("Add a GitHub token first.");
  const res = await fetchFn(url, {
    ...init,
    headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(res.status === 401 ? "GitHub rejected that token." : res.status === 404 ? "Cloud save not found." : `GitHub error ${res.status}.`);
  return res.json();
}

// Refuses to overwrite a cloud copy newer than the one this browser last synced unless `force` is set.
export async function cloudUpload(state, fetchFn = fetch, force = false) {
  const files = { [FILE]: { content: await shareCode(state) } };
  const id = getGistId();
  if (id && !force) {
    const remote = await call(`${API}/${id}`, { method: "GET" }, fetchFn);
    const synced = store()?.getItem(SYNC_KEY);
    if (remote.updated_at && synced && remote.updated_at !== synced) throw new ConflictError();
  }
  const gist = id
    ? await call(`${API}/${id}`, { method: "PATCH", body: JSON.stringify({ files }) }, fetchFn)
    : await call(API, { method: "POST", body: JSON.stringify({ description: "Darkages save", public: false, files }) }, fetchFn);
  store()?.setItem(ID_KEY, gist.id);
  if (gist.updated_at) store()?.setItem(SYNC_KEY, gist.updated_at);
  return gist.id;
}

// Returns a migrated state, or null if the stored save is unreadable.
export async function cloudDownload(valid, fetchFn = fetch) {
  const id = getGistId();
  if (!id) throw new Error("Nothing uploaded from this browser yet.");
  const gist = await call(`${API}/${id}`, { method: "GET" }, fetchFn);
  const text = gist.files?.[FILE]?.content;
  if (text && gist.updated_at) store()?.setItem(SYNC_KEY, gist.updated_at);
  return text ? importCode(text, valid) : null;
}
