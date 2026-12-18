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

test("chooses a free specialization and pays the market respec cost", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: /^Knight/ }).click();
  await page.getByRole("button", { name: "Begin adventure" }).click();
  await page.addInitScript(() => {
    if (sessionStorage.getItem("specialization-fixture") !== "yes") return;
    sessionStorage.removeItem("specialization-fixture");
    const save = JSON.parse(localStorage.getItem("darkages-save-v1"));
    save.gold = 200;
    save.skills = { woodcutting: 200 };
    save.lastTick = Date.now();
    localStorage.setItem("darkages-save-v1", JSON.stringify(save));
  });
  await Promise.all([
    page.waitForNavigation(),
    page.evaluate(() => {
      sessionStorage.setItem("specialization-fixture", "yes");
      location.reload();
    }),
  ]);
  await page.getByRole("tab", { name: /Bag/ }).click();
  const woodcutting = page.locator(".skill").filter({ has: page.getByText("Woodcutting", { exact: true }) });
  await woodcutting.locator("summary", { hasText: "Skill specialization" }).click();
  await woodcutting.getByRole("button", { name: "Choose free" }).first().click();
  await expect(woodcutting).toContainText("Specialization: Swift Chopper");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")).specializations.woodcutting))
    .toBe("swift_chopper");
  await woodcutting.locator("summary", { hasText: "Specialization:" }).click();
  await woodcutting.getByRole("button", { name: "Change · 100g" }).click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")).gold)).toBe(100);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")).specializations.woodcutting))
    .toBe("lumberjack");
  await page.reload();
  await page.getByRole("tab", { name: /Bag/ }).click();
  await expect(page.locator(".skill").filter({ has: page.getByText("Woodcutting", { exact: true }) }))
    .toContainText("Specialization: Seasoned Lumberjack");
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
