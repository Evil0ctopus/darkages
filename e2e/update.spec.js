import { test, expect } from "@playwright/test";

async function prepare(page, path = "/") {
  await page.addInitScript(() => {
    if (sessionStorage.getItem("update-test-seeded")) return;
    sessionStorage.setItem("update-test-seeded", "1");
    localStorage.setItem("darkages-save-v1", JSON.stringify({
      version: 9, location: "harbor", speed: 1, lastTick: Date.now(),
      nextEventAt: Date.now() + 3600000, gold: 321, inventory: { herb: 17, oak_log: 42 },
      skills: { fishing: 75 }, party: [{ id: "knight", name: "Veteran", xp: 120 }],
      worldResources: {}, worldFishingAssist: true,
    }));
    localStorage.setItem("darkages-muted", "1");
    localStorage.setItem("darkages-hints-off", "1");
  });
  await page.goto(path);
  await page.getByRole("tab", { name: /Settings/ }).click();
}

test("refresh game files keeps existing progress, preferences and unrelated caches", async ({ page, context }) => {
  await prepare(page, "/?v=bootstrap");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await (await caches.open("another-app")).put("/another-app-file", new Response("keep me"));
    await (await caches.open("darkages-v1")).put("/obsolete-game-file", new Response("stale"));
  });
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")));
  const navigation = page.waitForNavigation();
  await page.getByRole("button", { name: "Check for updates & reload" }).click();
  await navigation;
  await page.getByRole("tab", { name: /Settings/ }).click();
  await expect(page.locator("#update-status")).toContainText("Your save was kept");
  const after = await page.evaluate(async () => ({
    save: JSON.parse(localStorage.getItem("darkages-save-v1")),
    muted: localStorage.getItem("darkages-muted"),
    caches: await caches.keys(),
    unrelated: await (await (await caches.open("another-app")).match("/another-app-file")).text(),
  }));
  for (const key of ["gold", "inventory", "skills", "party", "worldResources", "worldFishingAssist"]) {
    expect(after.save[key]).toEqual(before[key]);
  }
  expect(after.muted).toBe("1");
  expect(after.caches).not.toContain("darkages-v1");
  expect(after.unrelated).toBe("keep me");
  expect(page.url()).not.toContain("_update");
  await context.setOffline(true);
  await page.goto("/");
  await page.getByRole("tab", { name: /Settings/ }).click();
  await expect(page.getByRole("button", { name: "Check for updates & reload" })).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")).inventory)).toEqual(before.inventory);
});

test("offline update reports failure without deleting progress or cached files", async ({ page, context }) => {
  await prepare(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    await (await caches.open("darkages-v3")).put("/offline-keepsake", new Response("keep offline"));
  });
  const url = page.url();
  await context.setOffline(true);
  await page.getByRole("button", { name: "Check for updates & reload" }).click();
  await expect(page.locator("#update-status")).toContainText("Update not completed");
  await expect(page.getByRole("button", { name: "Check for updates & reload" })).toBeEnabled();
  expect(page.url()).toBe(url);
  const after = await page.evaluate(async () => ({
    inventory: JSON.parse(localStorage.getItem("darkages-save-v1")).inventory,
    cached: await (await (await caches.open("darkages-v3")).match("/offline-keepsake")).text(),
  }));
  expect(after.inventory).toEqual({ herb: 17, oak_log: 42 });
  expect(after.cached).toBe("keep offline");
});

test("blocked save storage prevents refreshing and leaves the existing save intact", async ({ page }) => {
  await prepare(page);
  const before = await page.evaluate(() => localStorage.getItem("darkages-save-v1"));
  await page.evaluate(() => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "darkages-save-v1") throw new DOMException("Storage blocked", "QuotaExceededError");
      return setItem.call(this, key, value);
    };
  });
  const requests = [];
  page.on("request", (request) => { if (new URL(request.url()).searchParams.has("_update")) requests.push(request.url()); });
  await page.getByRole("button", { name: "Check for updates & reload" }).click();
  await expect(page.locator("#update-status")).toContainText("Export your save");
  await expect(page.getByRole("button", { name: "Check for updates & reload" })).toBeEnabled();
  expect(await page.evaluate(() => localStorage.getItem("darkages-save-v1"))).toBe(before);
  expect(requests).toEqual([]);
});
