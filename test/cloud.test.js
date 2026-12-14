import { describe, it, expect, beforeEach } from "vitest";
import { cloudUpload, cloudDownload, setToken, getGistId, ConflictError } from "../src/cloud.js";
import { newState } from "../src/save.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

// Fake Gist API that remembers the one file it was given.
function fakeGithub() {
  const calls = [];
  let content = null;
  let version = 0;
  const fn = async (url, init) => {
    calls.push([init.method, url]);
    if (init.method !== "GET") content = JSON.parse(init.body).files["darkages-save.txt"].content;
    if (init.method !== "GET") version++;
    return { ok: true, status: 200, json: async () => ({ id: "g1", updated_at: `v${version}`, files: { "darkages-save.txt": { content } } }) };
  };
  return { fn, calls, bump: () => version++ };
}

describe("cloud save", () => {
  beforeEach(() => { globalThis.localStorage = memory(); });

  it("creates a private gist, then updates it and reads it back", async () => {
    setToken("tok");
    const gh = fakeGithub();
    const state = { ...newState("harbor"), gold: 77 };
    await cloudUpload(state, gh.fn);
    await cloudUpload(state, gh.fn);
    expect(gh.calls.map((c) => c[0])).toEqual(["POST", "GET", "PATCH"]);
    expect(getGistId()).toBe("g1");
    expect(await cloudDownload(() => true, gh.fn)).toMatchObject({ gold: 77 });
  });

  it("refuses to overwrite a cloud save another device changed, unless forced", async () => {
    setToken("tok");
    const gh = fakeGithub();
    await cloudUpload(newState("harbor"), gh.fn);
    gh.bump();
    await expect(cloudUpload(newState("harbor"), gh.fn)).rejects.toBeInstanceOf(ConflictError);
    await cloudUpload(newState("harbor"), gh.fn, true);
    await cloudUpload(newState("harbor"), gh.fn);
  });

  it("downloading marks the cloud copy as synced", async () => {
    setToken("tok");
    const gh = fakeGithub();
    await cloudUpload(newState("harbor"), gh.fn);
    gh.bump();
    await cloudDownload(() => true, gh.fn);
    await cloudUpload(newState("harbor"), gh.fn);
  });

  it("needs a token and reports GitHub errors", async () => {
    await expect(cloudUpload(newState("harbor"), fakeGithub().fn)).rejects.toThrow("token");
    setToken("bad");
    const denied = async () => ({ ok: false, status: 401, json: async () => ({}) });
    await expect(cloudUpload(newState("harbor"), denied)).rejects.toThrow("rejected");
  });
});
