import { test, expect } from "@playwright/test";

test("loads, picks a hero, shows the guide, switches tabs and survives a reload", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Choose your first hero" })).toBeVisible();
  await page.getByRole("button", { name: /^Knight/ }).click();
  await page.getByRole("button", { name: "Begin adventure" }).click();

  await expect(page.locator("#guide")).toContainText("A Hungry Harbor");
  await expect(page.locator("#map .node").first()).toBeVisible();
  for (const tab of ["Party", "Quests", "Bag", "Settings"]) {
    await page.getByRole("tab", { name: new RegExp(tab) }).click();
    await expect(page.getByRole("tab", { name: new RegExp(tab) })).toHaveAttribute("aria-selected", "true");
  }

  await page.reload();
  await expect(page.getByRole("heading", { name: "Choose your first hero" })).toHaveCount(0);
  await expect(page.locator("#guide")).toContainText("A Hungry Harbor");
  expect(errors).toEqual([]);
});

test("explores Whisperwood and gathers with keyboard and touch controls", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.setItem("darkages-save-v1", JSON.stringify({
      version: 4, location: "forest", travel: null, speed: 10, lastTick: Date.now(),
      party: [{ id: "knight", xp: 0 }], nextEventAt: Date.now() + 3600000,
    }));
  });
  await page.reload();
  await page.getByRole("tab", { name: /Whisperwood/ }).click();
  await page.getByRole("button", { name: /Explore/ }).click();
  const clearing = page.getByRole("img", { name: /Whisperwood clearing/ });
  await expect(clearing).toHaveAttribute("aria-label", /column 2, row 3/);
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText("Oak tree: Chop oak")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(clearing).toHaveAttribute("aria-label", /column 2, row 2/);
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.locator(".explore-hero")).toHaveClass(/working/);
  await expect.poll(async () => page.evaluate(() =>
    JSON.parse(localStorage.getItem("darkages-save-v1")).inventory?.oak_log ?? 0)).toBeGreaterThan(0);

  await Promise.all([
    page.waitForNavigation(),
    page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem("darkages-save-v1"));
      save.lastTick = Date.now() - 9000;
      localStorage.setItem("darkages-save-v1", JSON.stringify(save));
      location.reload();
    }),
  ]);
  await expect.poll(async () => page.evaluate(() =>
    JSON.parse(localStorage.getItem("darkages-save-v1")).inventory?.oak_log ?? 0)).toBeGreaterThan(1);
  await page.getByRole("tab", { name: /Whisperwood/ }).click();
  await page.getByRole("button", { name: /Explore/ }).click();
  await page.getByRole("button", { name: "Move down" }).click();
  await expect(page.getByText("Forest pond: Fish minnows")).toBeVisible();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.locator("#status")).toContainText("Fish minnows");
  await page.getByRole("button", { name: "Return to world map" }).click();
  await expect(page.locator("#map .node").first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("service worker serves fresh sprites instead of a stale cached copy", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  const result = await page.evaluate(async () => {
    const url = new URL("sprites/knight_front_anim.png", location.href).href;
    const real = await (await fetch(url)).blob();
    for (const name of await caches.keys()) {
      await (await caches.open(name)).put(url, new Response(new Blob(["stale"]), { headers: { "content-type": "image/png" } }));
    }
    return { size: real.size, served: (await (await fetch(url)).blob()).size };
  });
  expect(result.served).toBe(result.size);
});

test("explains recipe ingredients and their sources on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /^Knight/ }).click();
  await page.getByRole("button", { name: "Begin adventure" }).click();
  await page.getByRole("tab", { name: /Port Haven/ }).click();
  await page.getByRole("button", { name: /Craft/ }).click();
  const recipe = page.locator(".row").filter({ has: page.locator('[data-act="craft"][data-id="cook_minnow"]') });
  await expect(recipe).toContainText("Missing: 2 Minnow.");
  await expect(recipe.getByRole("button", { name: "Craft" })).toBeDisabled();
  await recipe.getByText("Where to find ingredients").click();
  await expect(recipe).toContainText("Fish minnows (Fishing Lv 1): Port Haven, Whisperwood");
  await expect(recipe).toContainText("Buy for 5g");
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem("darkages-save-v1"));
    save.inventory = { ...save.inventory, minnow: 4, herb: 3, iron_bar: 2 };
    save.lastTick = Date.now();
    localStorage.setItem("darkages-save-v1", JSON.stringify(save));
  });
  await page.reload();
  await page.getByRole("tab", { name: /Port Haven/ }).click();
  await page.getByRole("button", { name: /Craft/ }).click();
  await recipe.getByRole("button", { name: "Craft" }).click();
  await expect(recipe).toContainText("Materials for this cycle have already been used.");
  await expect(recipe).not.toContainText("Missing:");
  await expect(recipe.getByRole("button", { name: "Stop" })).toBeEnabled();
  await page.getByRole("tab", { name: /Bag/ }).click();
  const herb = page.locator(".bag-item").filter({ hasText: "Herb" });
  await herb.getByText("Sources & uses").click();
  await expect(herb).toContainText("Forage herbs");
  await expect(herb).toContainText("Brew healing potion");
  const minnow = page.locator(".bag-item").filter({ has: page.getByText("Minnow", { exact: true }) });
  await minnow.getByText("Sources & uses").click();
  await expect(minnow).toContainText("Deliver 5 Minnow for A Hungry Harbor");
  const ironBar = page.locator(".bag-item").filter({ hasText: "Iron bar" });
  await ironBar.getByText("Sources & uses").click();
  await expect(ironBar).toContainText("Iron axe (40% faster Woodcutting)");
});

test("quest guidance shows missing items, their source, route and reward", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /^Knight/ }).click();
  await page.getByRole("button", { name: "Begin adventure" }).click();
  await page.getByRole("tab", { name: /Quests/ }).click();
  const quest = page.locator(".quest").filter({ hasText: "A Hungry Harbor" });
  await expect(quest).toContainText("Deliver Minnow 0/5");
  await expect(quest).toContainText("Gather 5 Minnow.");
  await expect(quest).toContainText("Fish minnows (Fishing Lv 1): Port Haven");
  await expect(quest).toContainText("Turn in at Port Haven");
  await expect(quest).toContainText("Port Haven (you are here)");
  await expect(quest).toContainText("Reward: 30g, 1 Healing potion");
});
