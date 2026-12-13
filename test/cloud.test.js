import { describe, it, expect, beforeEach } from "vitest";
import { cloudUpload, cloudDownload, setToken, getGistId } from "../src/cloud.js";
import { newState } from "../src/save.js";

const memory = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
};

// Fake Gist API that remembers the one file it was given.
function fakeGithub() {
  const calls = [];
  let content = null;
  const fn = async (url, init) => {
    calls.push([init.method, url]);
    if (init.method !== "GET") content = JSON.parse(init.body).files["darkages-save.txt"].content;
    return { ok: true, status: 200, json: async () => ({ id: "g1", files: { "darkages-save.txt": { content } } }) };
  };
  return { fn, calls };
}

describe("cloud save", () => {
  beforeEach(() => { globalThis.localStorage = memory(); });

  it("creates a private gist, then updates it and reads it back", async () => {
    setToken("tok");
    const gh = fakeGithub();
    const state = { ...newState("harbor"), gold: 77 };
    await cloudUpload(state, gh.fn);
    await cloudUpload(state, gh.fn);
    expect(gh.calls).toEqual([["POST", "https://api.github.com/gists"], ["PATCH", "https://api.github.com/gists/g1"]]);
    expect(getGistId()).toBe("g1");
    expect(await cloudDownload(() => true, gh.fn)).toMatchObject({ gold: 77 });
  });

  it("needs a token and reports GitHub errors", async () => {
    await expect(cloudUpload(newState("harbor"), fakeGithub().fn)).rejects.toThrow("token");
    setToken("bad");
    const denied = async () => ({ ok: false, status: 401, json: async () => ({}) });
    await expect(cloudUpload(newState("harbor"), denied)).rejects.toThrow("rejected");
  });
});
