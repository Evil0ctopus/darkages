import { test, expect } from "@playwright/test";

async function reloadWithSave(page, state) {
  await page.addInitScript(() => {
    const fixture = sessionStorage.getItem("world-preview-fixture");
    if (fixture === null) return;
    sessionStorage.removeItem("world-preview-fixture");
    localStorage.setItem("darkages-save-v1", fixture);
  });
  await page.evaluate((fixture) => sessionStorage.setItem("world-preview-fixture", JSON.stringify(fixture)), state);
  await page.reload();
}

async function prepare(page, worldPreview = null, eventDelay = 3600000, extra = {}) {
  await page.goto("/");
  await reloadWithSave(page, {
    version: 4, location: "harbor", travel: null, speed: 1, lastTick: Date.now(),
    party: [{ id: "knight", xp: 120 }], inventory: { herb: 5 }, worldPreview,
    nextEventAt: Date.now() + eventDelay,
    ...extra,
  });
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-x", /^\d+(?:\.\d+)?$/);
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-y", /^\d+(?:\.\d+)?$/);
}

const position = (page) => page.locator(".preview-stage").evaluate((el) => ({
  x: Number(el.dataset.x), y: Number(el.dataset.y), cameraY: Number(el.dataset.cameraY),
}));
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")));

test("a free chest stores items safely across reload and cannot be dismantled while full", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" });
  await page.getByRole("button", { name: "5 Build" }).click();
  await page.getByLabel("Camp object").selectOption("chest");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Chest placed");
  expect((await saved(page)).inventory).toEqual({ herb: 5 });
  await page.getByLabel("Building action").selectOption("open");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  const chest = page.getByRole("dialog", { name: "Chest storage" });
  await expect(chest).toBeVisible();
  await chest.getByLabel("Chest name").fill("Herbs");
  await chest.getByRole("button", { name: "Rename" }).click();
  await chest.getByLabel("Amount").fill("3");
  await chest.getByRole("button", { name: "Deposit" }).click();
  await expect(chest.locator(".chest-status")).toContainText("Deposited 3");
  let state = await saved(page);
  expect(state.inventory.herb).toBe(2);
  expect(state.campObjects[0]).toMatchObject({ name: "Herbs", items: { herb: 3 } });
  await chest.getByRole("button", { name: "Close chest" }).click();
  await page.getByLabel("Building action").selectOption("remove");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Empty the chest");
  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "5 Build" }).click();
  await page.getByLabel("Building action").selectOption("open");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(chest.getByLabel("Chest name")).toHaveValue("Herbs");
  await chest.getByLabel("Amount").fill("3");
  await chest.getByRole("button", { name: "Withdraw" }).click();
  await expect(chest.locator(".chest-status")).toContainText("Withdrew 3");
  state = await saved(page);
  expect(state.inventory.herb).toBe(5);
  expect(state.campObjects[0].items).toEqual({});
});

test("a failed chest transfer leaves both backpack and chest unchanged", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" });
  await page.getByRole("button", { name: "5 Build" }).click();
  await page.getByLabel("Camp object").selectOption("chest");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Chest placed");
  await page.getByLabel("Building action").selectOption("open");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  const chest = page.getByRole("dialog", { name: "Chest storage" });
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("storage unavailable"); }; });
  await chest.getByRole("button", { name: "Deposit" }).click();
  await expect(chest.locator(".chest-status")).toContainText("Could not save");
  const state = await saved(page);
  expect(state.inventory.herb).toBe(5);
  expect(state.campObjects[0].items).toEqual({});
});

test("event choices remain keyboard accessible while a chest is open", async ({ page }) => {
  await page.clock.install();
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" }, 60000, { gold: 100 });
  await page.getByRole("button", { name: "5 Build" }).click();
  await page.getByLabel("Camp object").selectOption("chest");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Chest placed");
  await page.getByLabel("Building action").selectOption("open");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  const chest = page.getByRole("dialog", { name: "Chest storage" });
  const name = chest.getByLabel("Chest name");
  const close = chest.getByRole("button", { name: "Close chest" });
  await expect(name).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(name).toBeFocused();

  await page.clock.fastForward(60000);
  const event = page.locator("#event-modal");
  await expect(event).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(close).not.toBeFocused();
  const choices = event.locator('[data-act="event-choose"]:not(:disabled)');
  for (let i = 0; i < 30 && !(await choices.last().evaluate((el) => el === document.activeElement)); i++) {
    await page.keyboard.press("Shift+Tab");
  }
  await expect(choices.last()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(choices.first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(choices.last()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Enter");
  const continueButton = event.getByRole("button", { name: "Continue" });
  await continueButton.focus();
  await page.keyboard.press("Enter");
  await expect(event).toBeHidden();
  await name.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
});

test.describe("touch chest storage", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("places a chest and deposits an item on a phone", async ({ page }) => {
    await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" });
    await page.getByRole("button", { name: "5 Build" }).tap();
    await page.getByLabel("Camp object").selectOption("chest");
    await page.getByRole("button", { name: "Action (E)", exact: true }).tap();
    await expect(page.locator(".preview-status")).toContainText("Chest placed");
    await page.getByLabel("Building action").selectOption("open");
    await page.getByRole("button", { name: "Action (E)", exact: true }).tap();
    const chest = page.getByRole("dialog", { name: "Chest storage" });
    await chest.getByRole("button", { name: "Deposit" }).tap();
    await expect(chest.locator(".chest-status")).toContainText("Deposited 1");
    expect((await saved(page)).campObjects[0].items).toEqual({ herb: 1 });
  });
});

async function approachSlime(page, { touch = false, expectFailure = false } = {}) {
  const stage = page.locator(".preview-stage");
  const session = touch ? await page.context().newCDPSession(page) : null;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (expectFailure ? await page.locator("#toasts").getByText("Could not save the encounter", { exact: false }).isVisible()
      : await page.locator("#battle").isVisible()) return;
    const point = await stage.evaluate((el) => ({
      x: Number(el.dataset.x), y: Number(el.dataset.y),
      slimeX: Number(el.dataset.slimeX), slimeY: Number(el.dataset.slimeY),
    }));
    const dx = point.slimeX - point.x, dy = point.slimeY - point.y;
    const direction = Math.abs(dx) >= Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down");
    if (touch) {
      const box = await page.getByRole("button", { name: `Walk ${direction}` }).boundingBox();
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }],
      });
      await page.waitForTimeout(100);
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      const key = { left: "a", right: "d", up: "w", down: "s" }[direction];
      await page.keyboard.down(key);
      await page.waitForTimeout(100);
      await page.keyboard.up(key);
    }
  }
  throw new Error("Could not reach the roaming slime.");
}

test.describe("roaming slime", () => {
  test.use({ reducedMotion: "reduce" });

  test("moves through the forest in two dimensions even with reduced motion", async ({ page }) => {
    await prepare(page, { map: "forest", x: 700, y: 360, facing: "right" });
    const stage = page.locator(".preview-stage");
    await expect(stage).toHaveAttribute("data-slime-visible", "true");
    const start = await stage.evaluate((el) => ({ x: Number(el.dataset.slimeX), y: Number(el.dataset.slimeY) }));
    await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-slime-x")) - start.x)).toBeGreaterThan(0.03);
    await expect.poll(async () => Math.abs(Number(await stage.getAttribute("data-slime-y")) - start.y)).toBeGreaterThan(0.03);
  });
});

test("a wandering forest slime starts a resumable tactical battle and fleeing returns safely", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1200, y: 360, facing: "right" });
  const stage = page.locator(".preview-stage");
  await expect(stage).toHaveAttribute("data-slime-visible", "false");
  await page.getByRole("button", { name: "Return to game" }).click();
  const forestState = await saved(page);
  forestState.worldPreview = { map: "forest", x: 1120, y: 360, facing: "right" };
  await reloadWithSave(page, forestState);
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect(stage).toHaveAttribute("data-slime-visible", "true");
  await approachSlime(page);
  await expect(page.locator("#world-preview")).toBeHidden();
  await expect(page.locator("#battle")).toContainText("Wandering Slime");
  expect((await saved(page)).battle.worldEncounter.returnPosition.map).toBe("forest");
  await page.reload();
  await expect(page.locator("#battle")).toBeVisible();
  await page.getByRole("button", { name: "Flee" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect(stage).toHaveAttribute("data-map", "forest");
  await expect(stage).toHaveAttribute("data-slime-visible", "false");
  expect((await saved(page)).battle).toBeNull();
});

for (const outcome of ["win", "lose"]) {
  test(`forest encounter ${outcome} is applied once and returns to the right map`, async ({ page }) => {
    await prepare(page, { map: "forest", x: 1120, y: 360, facing: "right" });
    await approachSlime(page);
    const fixture = await saved(page);
    fixture.battle.result = outcome;
    await reloadWithSave(page, fixture);
    await expect(page.locator("#battle")).toBeVisible();
    const before = await saved(page);
    await page.getByRole("button", { name: "Continue" }).click();
    const stage = page.locator(".preview-stage");
    await expect(stage).toHaveAttribute("data-ready", "true");
    await expect(stage).toHaveAttribute("data-map", outcome === "win" ? "forest" : "camp");
    const after = await saved(page);
    expect(after.battle).toBeNull();
    expect(after.stats?.battles ?? 0).toBe((before.stats?.battles ?? 0) + (outcome === "win" ? 1 : 0));
    await page.reload();
    expect((await saved(page)).stats?.battles ?? 0).toBe(after.stats?.battles ?? 0);
  });
}

test("the forest battle can be won with an actual attack", async ({ page }) => {
  await prepare(page, { map: "forest", x: 1120, y: 360, facing: "right" });
  await approachSlime(page);
  const fixture = await saved(page);
  const hero = fixture.battle.units.find((unit) => unit.side === "party");
  const slime = fixture.battle.units.find((unit) => unit.side === "enemy");
  Object.assign(hero, { x: 0, y: 1 });
  Object.assign(slime, { x: 1, y: 1, hp: 1 });
  fixture.battle.order = [hero.uid, slime.uid];
  fixture.battle.turn = 0;
  await reloadWithSave(page, fixture);
  await page.getByRole("button", { name: /^Slash/ }).click();
  await page.locator('#battle .cell[data-x="1"][data-y="1"]').click();
  await expect(page.locator("#battle")).toContainText("Victory!");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-map", "forest");
  expect((await saved(page)).stats.battles).toBe(1);
});

test("storage failure prevents encounter entry and preserves the save", async ({ page }) => {
  await prepare(page, { map: "forest", x: 1120, y: 360, facing: "right" });
  const before = await saved(page);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error("storage unavailable"); }; });
  await approachSlime(page, { expectFailure: true });
  await expect(page.locator("#battle")).toBeHidden();
  expect((await saved(page)).battle).toEqual(before.battle);
});

test("encounter entry returns the inputs reserved for an interrupted craft", async ({ page }) => {
  await prepare(page, { map: "forest", x: 1120, y: 360, facing: "right" }, 3600000, {
    craft: { id: "smelt_copper", elapsed: 0 }, inventory: { copper_ore: 3 },
  });
  await approachSlime(page);
  const state = await saved(page);
  expect(state.craft).toBeNull();
  expect(state.inventory.copper_ore).toBe(5);
  await expect(page.locator("#toasts")).toContainText("reserved ingredients were returned");
});

test("a failed result save leaves victory claimable without granting rewards twice", async ({ page }) => {
  await prepare(page, { map: "forest", x: 1120, y: 360, facing: "right" });
  await approachSlime(page);
  const fixture = await saved(page);
  fixture.battle.result = "win";
  await reloadWithSave(page, fixture);
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await page.evaluate(() => {
    window.originalSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error("storage unavailable"); };
  });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator("#toasts")).toContainText("Could not save the battle result");
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  expect((await saved(page)).stats?.battles ?? 0).toBe(0);
  await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem; });
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-map", "forest");
  expect((await saved(page)).stats.battles).toBe(1);
});

test.describe("touch forest encounter", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("touch movement can start and flee the forest battle", async ({ page }) => {
    await prepare(page, { map: "forest", x: 1120, y: 360, facing: "right" });
    await approachSlime(page, { touch: true });
    await page.getByRole("button", { name: "Flee" }).tap();
    await page.getByRole("button", { name: "Continue" }).tap();
    await expect(page.locator(".preview-stage")).toHaveAttribute("data-map", "forest");
  });
});

test.describe("forest encounter on the deployed base path", () => {
  test.use({ serviceWorkers: "block" });

  test("loads its artwork and starts the battle", async ({ page }) => {
    await page.route("**/darkages/**", async (route) => {
      const url = new URL(route.request().url());
      url.pathname = url.pathname.replace(/^\/darkages\//, "/");
      await route.fulfill({ response: await route.fetch({ url: url.href }) });
    });
    await page.addInitScript(() => {
      localStorage.setItem("darkages-save-v1", JSON.stringify({
        version: 4, location: "harbor", speed: 1, lastTick: Date.now(),
        party: [{ id: "knight", xp: 120 }], nextEventAt: Date.now() + 3600000,
        worldPreview: { map: "forest", x: 1120, y: 360, facing: "right" },
      }));
    });
    await page.goto("/darkages/");
    await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
    await expect(page.locator(".preview-stage")).toHaveAttribute("data-slime-visible", "true");
    await approachSlime(page);
    await expect(page.locator("#battle")).toContainText("Wandering Slime");
    await expect(page.locator("#battle .sprite")).toHaveCount(2);
    const paths = await page.locator("#battle .sprite").evaluateAll((sprites) =>
      Promise.all(sprites.map(async (sprite) => {
        const url = getComputedStyle(sprite).backgroundImage.match(/^url\("(.*)"\)$/)[1];
        const image = new Image();
        image.src = url;
        await image.decode();
        return new URL(url).pathname;
      })));
    expect(paths).toEqual(["/darkages/sprites/knight_front_anim.png", "/darkages/sprites/slime_enemy_anim.png"]);
    await page.waitForLoadState("networkidle");
  });
});

test("camp objects can be placed, moved and dismantled without losing materials across reloads", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" }, 3600000, { inventory: { oak_log: 8, herb: 5 } });
  const stage = page.locator(".preview-stage");
  await page.getByRole("button", { name: "5 Build" }).click();
  await expect(stage).toHaveAttribute("data-build-valid", "true");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Tent placed");
  await expect(stage).toHaveAttribute("data-camp-count", "1");
  let state = await saved(page);
  expect(state.campObjects).toEqual([{ id: 1, kind: "tent", x: 37, y: 19 }]);
  expect(state.inventory.oak_log).toBe(3);

  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect(stage).toHaveAttribute("data-camp-count", "1");
  await page.getByRole("button", { name: "5 Build" }).click();
  await page.getByLabel("Building action").selectOption("move");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Moving Tent");
  await page.keyboard.down("d");
  await expect.poll(async () => (await position(page)).x).toBeGreaterThan(1940);
  await page.keyboard.up("d");
  await page.keyboard.down("ArrowUp");
  await expect(stage).toHaveAttribute("data-facing", "up");
  await page.keyboard.up("ArrowUp");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Tent moved");
  state = await saved(page);
  expect(state.campObjects[0].x).toBeGreaterThan(37);
  expect(state.inventory.oak_log).toBe(3);

  await page.getByLabel("Building action").selectOption("remove");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Tent dismantled");
  state = await saved(page);
  expect(state.campObjects).toEqual([]);
  expect(state.inventory).toEqual({ oak_log: 8, herb: 5 });
});

test("camp placement failure leaves materials and objects unchanged", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" }, 3600000, { inventory: { oak_log: 8 } });
  await page.getByRole("button", { name: "5 Build" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-build-valid", "true");
  await page.evaluate(() => {
    Storage.prototype.setItem = () => { throw new Error("storage unavailable"); };
  });
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Could not save");
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-camp-count", "0");
  const state = await saved(page);
  expect(state.campObjects).toEqual([]);
  expect(state.inventory.oak_log).toBe(8);
});

test("invalid saved camp data stops the game without overwriting progress", async ({ page }) => {
  const state = {
    version: 10, location: "harbor", speed: 1, lastTick: 100,
    inventory: { oak_log: 8 }, campObjects: [{ id: 1, kind: "tent", x: 8, y: 7 }],
  };
  await page.addInitScript((fixture) => localStorage.setItem("darkages-save-v1", JSON.stringify(fixture)), state);
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Saved camp data is invalid");
  await expect(page.locator("main")).toHaveAttribute("inert", "");
  expect(await saved(page)).toEqual(state);
});

test("real-time combat starts, attacks, pauses and restores", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "right" });
  const stage = page.locator(".preview-stage");
  await page.getByRole("button", { name: "6 Combat" }).click();
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("Combat");
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
  await expect(stage).toHaveAttribute("data-combat-phase", "active");
  await expect(stage).toHaveAttribute("data-combat-player-hp", "40/40");
  await page.keyboard.down("d");
  await page.waitForTimeout(300);
  await page.keyboard.up("d");
  await page.keyboard.press("e");
  await page.keyboard.press("p");
  await expect(stage).toHaveAttribute("data-combat-paused", "true");
  const paused = await stage.getAttribute("data-combat-player-hp");
  await page.waitForTimeout(500);
  await expect(stage).toHaveAttribute("data-combat-player-hp", paused);
  await page.keyboard.press("p");
  await expect(stage).toHaveAttribute("data-combat-paused", "false");
  await page.keyboard.press("q");
  await expect(stage).toHaveAttribute("data-combat-player-hp", "40/40");
  await page.keyboard.press("Escape");
  await expect(page.locator("#world-preview")).toBeHidden();
  expect(errors).toEqual([]);
});

test("real-time combat temporarily suspends the roaming forest encounter", async ({ page }) => {
  await prepare(page, { map: "forest", x: 1000, y: 360, facing: "right" });
  const stage = page.locator(".preview-stage");
  await expect(stage).toHaveAttribute("data-slime-visible", "true");
  await page.getByRole("button", { name: "6 Combat" }).click();
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-combat-visible", "true");
  await expect(stage).toHaveAttribute("data-slime-visible", "false");
  const slime = await stage.evaluate((el) => ({ x: el.dataset.slimeX, y: el.dataset.slimeY }));
  await page.waitForTimeout(500);
  expect(await stage.evaluate((el) => ({ x: el.dataset.slimeX, y: el.dataset.slimeY }))).toEqual(slime);
  await expect(page.locator("#battle")).toBeHidden();
  await page.getByRole("button", { name: "6 Combat" }).click();
  await expect(stage).toHaveAttribute("data-combat-visible", "false");
  await expect(stage).toHaveAttribute("data-slime-visible", "true");
});

test("clearing a finished encounter restores world visuals", async ({ page }) => {
  test.setTimeout(60000);
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "right" });
  const stage = page.locator(".preview-stage");
  await page.getByRole("button", { name: "6 Combat" }).click();
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-combat-phase", "defeat", { timeout: 50000 });
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-combat-visible", "false");
  await expect(page.getByRole("button", { name: "P Pause" })).toBeHidden();
  await expect(page.locator(".preview-status")).toContainText("Combat cleared");
});

test.describe("touch combat", () => {
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("controls, camera follow and cleanup preserve the world position", async ({ page }) => {
  test.setTimeout(30000);
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "right" });
  const stage = page.locator(".preview-stage");
  const original = await position(page);
  await page.getByRole("button", { name: "6 Combat" }).click();
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-combat-visible", "true");
  const ability = page.getByRole("button", { name: "Q Shield Bash" });
  const dodge = page.getByRole("button", { name: "X Dodge" });
  await page.waitForTimeout(750);
  await ability.tap();
  await expect(stage).toHaveAttribute("data-combat-player-action", "ability");
  await page.waitForTimeout(2600);
  await dodge.tap();
  await expect(stage).toHaveAttribute("data-combat-player-action", "dodge");
  await page.waitForTimeout(400);
  const before = await stage.evaluate((el) => ({ x: Number(el.dataset.combatPlayerX), camera: Number(el.dataset.cameraX) }));
  await page.keyboard.down("d");
  await expect.poll(async () => Number(await stage.getAttribute("data-combat-player-x"))).toBeGreaterThan(before.x + 100);
  await page.keyboard.up("d");
  await expect.poll(async () => Number(await stage.getAttribute("data-camera-x"))).toBeGreaterThan(before.camera + 50);
  await page.getByRole("button", { name: "6 Combat" }).click();
  await expect(stage).toHaveAttribute("data-combat-visible", "false");
  await expect(ability).toBeHidden();
  await expect(dodge).toBeHidden();
  expect((await position(page)).x).toBe(original.x);
  expect((await position(page)).y).toBe(original.y);
  expect((await saved(page)).worldPreview).toMatchObject({ x: original.x, y: original.y });
});
});

test.describe("touch camp building", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("camp building controls and placement work on a phone", async ({ page }) => {
    await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" }, 3600000, { inventory: { oak_log: 3 } });
    await page.getByRole("button", { name: "5 Build" }).tap();
    await page.getByLabel("Camp object").selectOption("campfire");
    await expect(page.getByRole("button", { name: "Action (E)", exact: true })).toBeInViewport();
    await page.getByRole("button", { name: "Action (E)", exact: true }).tap();
    await expect(page.locator(".preview-status")).toContainText("Campfire placed");
    const state = await saved(page);
    expect(state.campObjects).toMatchObject([{ kind: "campfire" }]);
    expect(state.inventory.oak_log).toBe(0);
  });
});

test.describe("camp building on the deployed base path", () => {
  test.use({ serviceWorkers: "block" });

  test("loads camp artwork and saves a placed object under /darkages/", async ({ page }) => {
    await page.route("**/darkages/**", async (route) => {
      const url = new URL(route.request().url());
      url.pathname = url.pathname.replace(/^\/darkages\//, "/");
      await route.fulfill({ response: await route.fetch({ url: url.href }) });
    });
    await page.addInitScript(() => {
      if (sessionStorage.getItem("camp-fixture-loaded")) return;
      sessionStorage.setItem("camp-fixture-loaded", "yes");
      localStorage.setItem("darkages-save-v1", JSON.stringify({
        version: 9, location: "harbor", speed: 1, lastTick: Date.now(),
        nextEventAt: Date.now() + 3600000, party: [{ id: "knight", xp: 120 }],
        inventory: { oak_log: 3 }, worldPreview: { map: "camp", x: 1800, y: 1000, facing: "up" },
      }));
    });
    await page.goto("/darkages/");
    const chestImage = page.waitForResponse((response) =>
      new URL(response.url()).pathname === "/darkages/world/chest.png");
    await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
    await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
    const artwork = await chestImage;
    expect(artwork.status()).toBe(200);
    expect(new URL(artwork.url()).searchParams.get("v")).toMatch(/^[a-f0-9]{16}$/);
    const bounds = await page.evaluate(async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let left = canvas.width, right = -1, top = canvas.height, bottom = -1;
      for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
        if (pixels[(y * canvas.width + x) * 4 + 3]) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
      return { width: canvas.width, height: canvas.height, left, right, top, bottom };
    }, artwork.url());
    expect(bounds).toEqual({ width: 48, height: 48, left: 5, right: 42, top: 15, bottom: 47 });
    await page.getByRole("button", { name: "5 Build" }).click();
    await page.getByLabel("Camp object").selectOption("campfire");
    await page.getByRole("button", { name: "Action (E)", exact: true }).click();
    await expect(page.locator(".preview-status")).toContainText("Campfire placed");
    expect((await saved(page)).campObjects).toMatchObject([{ kind: "campfire" }]);
  });
});

test("world camera scrolls, collision blocks, exit/reload preserve position and legacy progress", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await prepare(page);
  await expect(page.locator(".preview-stage canvas")).toHaveCount(1);
  const beforeAction = await position(page);
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("No tree in range");
  expect(await position(page)).toMatchObject({ x: beforeAction.x, y: beforeAction.y });
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-chop-contacts", "0");
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await position(page)).x).toBeGreaterThan(460);
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowRight");
  expect((await position(page)).x).toBeLessThanOrEqual(470);

  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).cameraY, { timeout: 10000 }).toBeGreaterThan(100);
  await page.keyboard.up("s");
  const before = await position(page);
  await page.keyboard.press("Escape");
  await expect(page.locator("#world-preview")).toBeHidden();
  const state = await saved(page);
  expect(state.worldPreview.y).toBeCloseTo(before.y, 1);
  expect(state.inventory).toEqual({ herb: 5 });
  expect(state.location).toBe("harbor");
  expect(state.party).toEqual([{ id: "knight", xp: 120 }]);
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
  await expect(page.locator(".preview-stage canvas")).toHaveCount(1);
  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
  await expect.poll(async () => (await position(page)).y).toBeCloseTo(before.y, 1);
  await expect(page.locator(".preview-stage canvas")).toHaveCount(1);
  expect(errors).toEqual([]);
});

test("held touch controls stop on cancellation, blur and event modal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page, null, 4000);
  const down = page.getByRole("button", { name: "Walk down", exact: true });
  const box = await down.boundingBox();
  const touch = await page.context().newCDPSession(page);
  await touch.send("Input.dispatchTouchEvent", {
    type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
  });
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(390);
  await touch.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  const stopped = await position(page);
  await page.waitForTimeout(200);
  expect((await position(page)).y).toBeCloseTo(stopped.y, 1);

  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(stopped.y + 20);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  const blurred = await position(page);
  await page.waitForTimeout(200);
  expect((await position(page)).y).toBeCloseTo(blurred.y, 1);
  await page.keyboard.up("s");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.keyboard.down("s");
  await expect(page.locator("#event-modal")).toBeVisible({ timeout: 10000 });
  const modalPosition = await position(page);
  await page.waitForTimeout(200);
  expect((await position(page)).y).toBeCloseTo(modalPosition.y, 1);
  await page.keyboard.up("s");
  await page.locator('#event-modal [data-act="event-choose"]:not(:disabled)').first().click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.locator("#event-modal")).toBeHidden();
  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(modalPosition.y + 20);
  await page.keyboard.up("s");
});

test("invalid preview data recovers only the sandbox position", async ({ page }) => {
  await prepare(page, { map: "unknown", x: -10, y: 0, facing: "down" });
  await expect(page.locator("#toasts")).toContainText("preview position was invalid");
  await page.getByRole("button", { name: "Return to game" }).click();
  const state = await saved(page);
  expect(state.worldPreview).toMatchObject({ map: "camp", x: 360, y: 360 });
  expect(state.inventory).toEqual({ herb: 5 });
});

test("walks between connected areas, animates, and restores the destination after reload", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await prepare(page, { map: "camp", x: 2740, y: 360, facing: "right" });
  const stage = page.locator(".preview-stage");
  await page.keyboard.down("d");
  await expect(stage).toHaveAttribute("data-map", "forest");
  await expect(stage).toHaveAttribute("data-facing", "right");
  const frames = new Set();
  for (let i = 0; i < 6; i++) {
    frames.add(await stage.getAttribute("data-frame"));
    await page.waitForTimeout(110);
  }
  expect(frames.size).toBeGreaterThan(1);
  await page.keyboard.up("d");
  await page.getByRole("button", { name: "Return to game" }).click();
  const savedState = await saved(page);
  expect(savedState.worldPreview.map).toBe("forest");
  expect(savedState.inventory).toEqual({ herb: 5 });
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-map", "forest");
  await page.keyboard.down("a");
  await expect(stage).toHaveAttribute("data-map", "camp");
  await page.keyboard.up("a");
  await expect(page.locator(".preview-map")).toHaveText("Camp clearing");
  expect(errors).toEqual([]);
});

test("reduced motion keeps the character still while movement remains functional", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepare(page, { map: "camp", x: 470, y: 450, facing: "down" });
  const stage = page.locator(".preview-stage");
  const start = await position(page);
  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(start.y + 40);
  await expect(stage).toHaveAttribute("data-frame", "0");
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "2 Sword", exact: true }).click();
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-action", "attack");
  await page.waitForTimeout(200);
  await expect(stage).toHaveAttribute("data-frame", "0");
  await expect(stage).toHaveAttribute("data-attack-contacts", "1");
});

test("idle animates without moving, walking resumes, and reduced motion freezes idle", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "up" });
  const stage = page.locator(".preview-stage");
  const start = await position(page);
  await expect(stage).toHaveAttribute("data-motion", "idle");
  const frames = new Set();
  for (let i = 0; i < 15; i++) {
    frames.add(await stage.getAttribute("data-sprite-frame"));
    await page.waitForTimeout(100);
  }
  expect(frames.size).toBeGreaterThan(1);
  for (const frame of frames) expect(Number(frame)).toBeGreaterThanOrEqual(12);
  for (const frame of frames) expect(Number(frame)).toBeLessThan(16);
  expect(await position(page)).toMatchObject({ x: start.x, y: start.y });
  await page.keyboard.down("d");
  await expect(stage).toHaveAttribute("data-motion", "walk");
  await page.keyboard.up("d");
  await expect(stage).toHaveAttribute("data-motion", "idle");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(400);
  await expect(stage).toHaveAttribute("data-frame", "0");
});

test("hotbar tools act in range without teleporting and strikes render in front of targets", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("response", (response) => {
    if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page, { map: "camp", x: 470, y: 360, facing: "down" });
  const stage = page.locator(".preview-stage");
  for (const [kind, button] of [["chop", "1 Axe"], ["attack", "2 Sword"]]) {
    if (kind === "attack") {
      await page.getByRole("button", { name: "Return to game" }).click();
      const fixture = await saved(page);
      fixture.worldPreview = { map: "camp", x: 470, y: 504, facing: "right" };
      await reloadWithSave(page, fixture);
      await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
      await expect(stage).toHaveAttribute("data-ready", "true");
      await page.getByRole("button", { name: "Action (E)", exact: true }).click();
      await expect(page.locator(".preview-status")).toContainText("No tree in range");
      await expect(stage).toHaveAttribute("data-attack-contacts", "0");
    }
    const before = await position(page);
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByRole("button", { name: button, exact: true })).toHaveAttribute("aria-pressed", "true");
    const action = page.getByRole("button", { name: "Action (E)", exact: true });
    await expect(action).toBeInViewport();
    await action.click();
    await expect(stage).toHaveAttribute("data-map", "camp");
    await expect(stage).toHaveAttribute("data-action", kind);
    await expect(stage).toHaveAttribute("data-facing", "right");
    expect(await position(page)).toMatchObject({ x: before.x, y: before.y });
    const depths = await stage.evaluate((el) => ({ player: Number(el.dataset.playerDepth), target: Number(el.dataset.targetDepth) }));
    expect(depths.player).toBeGreaterThan(depths.target);
    const frames = new Set();
    for (let i = 0; i < 12; i++) {
      frames.add(await stage.getAttribute("data-frame"));
      await page.waitForTimeout(100);
    }
    expect(frames.size).toBeGreaterThan(3);
    await expect(stage).toHaveAttribute(`data-${kind}-contacts`, "1");
    await expect(stage).toHaveAttribute("data-action", "idle");
    await expect.poll(async () => Number(await stage.getAttribute("data-player-depth")))
      .toBeCloseTo((await position(page)).y, 1);
    await page.waitForTimeout(250);
    await expect(stage).toHaveAttribute(`data-${kind}-contacts`, "1");
  }
  await page.getByRole("button", { name: "Return to game" }).click();
  const state = await saved(page);
  expect(state.inventory).toEqual({ herb: 5, oak_log: 1 });
  expect(state.skills.woodcutting).toBe(1);
  expect(state.party).toEqual([{ id: "knight", xp: 120 }]);
  expect(state.location).toBe("harbor");
  expect(state).not.toHaveProperty("practice");
  expect(errors).toEqual([]);
});

test("tool changes, blur and closing cancel pending contacts rather than resuming them", async ({ page }) => {
  await prepare(page, { map: "camp", x: 470, y: 360, facing: "right" });
  const stage = page.locator(".preview-stage");
  await page.keyboard.press("e");
  await expect(stage).toHaveAttribute("data-action", "chop");
  await page.keyboard.press("2");
  await expect(stage).toHaveAttribute("data-tool", "sword");
  await expect(stage).toHaveAttribute("data-action", "idle");
  await page.waitForTimeout(500);
  await expect(stage).toHaveAttribute("data-attack-contacts", "0");
  await expect(stage).toHaveAttribute("data-chop-contacts", "0");
  await expect(stage).toHaveAttribute("data-action", "idle");
  await page.keyboard.press("1");
  await page.keyboard.press("e");
  await expect(stage).toHaveAttribute("data-action", "chop");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await expect(stage).toHaveAttribute("data-action", "idle");
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(500);
  await expect(stage).toHaveAttribute("data-chop-contacts", "0");
  await page.keyboard.press("e");
  await expect(stage).toHaveAttribute("data-action", "chop");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await page.waitForTimeout(500);
  await expect(stage).toHaveAttribute("data-attack-contacts", "0");
  await expect(stage).toHaveAttribute("data-action", "idle");
});

test("tree contacts award once, persist damage and return as a stump until regrowth", async ({ page }) => {
  await prepare(page, { map: "camp", x: 448, y: 360, facing: "right" });
  const stage = page.locator(".preview-stage");
  const action = page.getByRole("button", { name: "Action (E)", exact: true });
  await action.click();
  await expect(stage).toHaveAttribute("data-chop-contacts", "1");
  await expect(stage).toHaveAttribute("data-reward", /\+1 Oak log.*\+1 Woodcutting XP/s);
  await expect(stage).toHaveAttribute("data-resource-hits-remaining", "2");
  await action.click();
  await expect(stage).toHaveAttribute("data-action", "idle");
  await expect(stage).toHaveAttribute("data-resource-texture", "oak-damaged-1");
  await expect(stage).toHaveAttribute("data-chop-contacts", "1");
  expect((await saved(page)).inventory).toEqual({ herb: 5, oak_log: 1 });
  expect((await saved(page)).skills.woodcutting).toBe(1);

  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect(stage).toHaveAttribute("data-target", "practice-tree");
  await expect(stage).toHaveAttribute("data-target-texture", "oak-damaged-1");
  await stage.evaluate((element) => {
    window.treeTextures = [];
    new MutationObserver(() => window.treeTextures.push(element.dataset.resourceTexture))
      .observe(element, { attributes: true, attributeFilter: ["data-resource-texture"] });
  });
  for (const remaining of ["1", "0"]) {
    await action.click();
    await expect(stage).toHaveAttribute("data-resource-hits-remaining", remaining);
    await expect(stage).toHaveAttribute("data-action", "idle");
    await expect(stage).toHaveAttribute("data-resource-texture", remaining === "0" ? "stump" : "oak-damaged-2");
  }
  await expect(stage).toHaveAttribute("data-resource-depleted", "true");
  await expect(stage).toHaveAttribute("data-resource-visual", "stump");
  const treeTextures = await page.evaluate(() => window.treeTextures);
  expect(treeTextures).toContain("oak-fall-1");
  expect(treeTextures).toContain("oak-fall-2");
  const bounds = await page.evaluate(async () => {
    const measure = async (name) => {
      const image = new Image();
      image.src = `/world/${name}.png`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let left = image.width, top = image.height, right = -1, bottom = -1;
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) {
          if (pixels[(y * image.width + x) * 4 + 3] === 0) continue;
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y);
        }
      }
      return { width: right - left + 1, height: bottom - top + 1, bottom, canvasHeight: image.height };
    };
    return {
      stump: await measure("stump"),
      oak: await measure("oak"), oak1: await measure("oak-damaged-1"), oak2: await measure("oak-damaged-2"),
      pine: await measure("pine"), pine1: await measure("pine-damaged-1"), pine2: await measure("pine-damaged-2"),
    };
  });
  for (const [tree, damaged] of [[bounds.oak, [bounds.oak1, bounds.oak2]], [bounds.pine, [bounds.pine1, bounds.pine2]]]) {
    expect(bounds.stump.width / tree.width).toBeLessThanOrEqual(0.5);
    expect(bounds.stump.height / tree.height).toBeLessThanOrEqual(0.4);
    expect(bounds.stump.width / tree.width).toBeGreaterThan(0.2);
    for (const frame of damaged) {
      expect(frame.width / tree.width).toBeGreaterThanOrEqual(0.8);
      expect(frame.width / tree.width).toBeLessThanOrEqual(1.05);
      expect(frame.height / tree.height).toBeGreaterThanOrEqual(0.8);
      expect(frame.height / tree.height).toBeLessThanOrEqual(1.05);
      expect(frame.bottom).toBe(frame.canvasHeight - 1);
    }
  }
  expect(bounds.stump.bottom).toBe(bounds.stump.canvasHeight - 1);
  const harvested = await saved(page);
  expect(harvested.inventory).toEqual({ herb: 5, oak_log: 3 });
  expect(harvested.skills.woodcutting).toBe(3);
  expect(harvested.worldResources.camp["practice-tree"]).toMatchObject({ hitsRemaining: 0 });
  expect(harvested.worldResources.camp["practice-tree"].regrowsAt).toBeGreaterThan(Date.now());
});

test("pine damage survives reload and reduced motion skips falling animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepare(page, { map: "camp", x: 560, y: 216, facing: "right" }, 3600000, {
    worldResources: { camp: { "pine:12:4": { hitsRemaining: 1, regrowsAt: 0 } } },
  });
  const stage = page.locator(".preview-stage");
  await expect(stage).toHaveAttribute("data-target", "pine");
  await expect(stage).toHaveAttribute("data-target-texture", "pine-damaged-2");
  await stage.evaluate((element) => {
    window.treeTextures = [];
    new MutationObserver(() => window.treeTextures.push(element.dataset.resourceTexture))
      .observe(element, { attributes: true, attributeFilter: ["data-resource-texture"] });
  });
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-resource-depleted", "true");
  await expect(stage).toHaveAttribute("data-action", "idle");
  await expect(stage).toHaveAttribute("data-resource-texture", "stump");
  expect(await page.evaluate(() => window.treeTextures)).not.toContain("pine-fall-1");
  expect(await page.evaluate(() => window.treeTextures)).not.toContain("pine-fall-2");
  expect((await saved(page)).inventory).toEqual({ herb: 5, oak_log: 1 });
});

test("chopping a stump removes it permanently without an extra reward or collider", async ({ page }) => {
  await prepare(page, { map: "camp", x: 448, y: 360, facing: "right" }, 3600000, {
    worldResources: { camp: { "practice-tree": { hitsRemaining: 0, regrowsAt: Date.now() + 600000 } } },
  });
  const stage = page.locator(".preview-stage");
  await expect(stage).toHaveAttribute("data-target", "practice-tree");
  await expect(stage).toHaveAttribute("data-target-texture", "stump");
  await expect(page.locator(".preview-target")).toContainText("remove it permanently");
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-action", "chop");
  await page.getByRole("button", { name: "2 Sword", exact: true }).click();
  expect((await saved(page)).worldResources.camp["practice-tree"].regrowsAt).toBeGreaterThan(Date.now());
  await page.getByRole("button", { name: "1 Axe", exact: true }).click();
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(stage).toHaveAttribute("data-resource-visual", "removed");
  await expect(stage).toHaveAttribute("data-action", "idle");
  await expect(stage).toHaveAttribute("data-target", "");
  const state = await saved(page);
  expect(state.worldResources.camp["practice-tree"]).toEqual({ hitsRemaining: 0, regrowsAt: 0, removed: true });
  expect(state.inventory).toEqual({ herb: 5 });
  expect(state.skills?.woodcutting ?? 0).toBe(0);
  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect(stage).toHaveAttribute("data-target", "");
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await position(page)).x, { timeout: 10000 }).toBeGreaterThan(490);
  await page.keyboard.up("ArrowRight");
  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect.poll(async () => (await position(page)).x).toBeGreaterThan(490);
});

test("foraging picks a reachable herb once and persists its regrowth timer", async ({ page }) => {
  await prepare(page, { map: "camp", x: 800, y: 648, facing: "right" });
  const stage = page.locator(".preview-stage");
  await page.getByRole("button", { name: "3 Forage", exact: true }).click();
  await expect(stage).toHaveAttribute("data-target", "herb-camp-1");
  await expect(stage).toHaveAttribute("data-target-texture", "herb-world");
  const action = page.getByRole("button", { name: "Action (E)", exact: true });
  await action.click();
  await expect(stage).toHaveAttribute("data-action", "forage");
  await expect(stage).toHaveAttribute("data-motion", "forage");
  await expect(stage).toHaveAttribute("data-forage-contacts", "1");
  await expect(stage).toHaveAttribute("data-reward", /\+1 Herb.*\+9 Foraging XP/s);
  await expect(stage).toHaveAttribute("data-resource-visual", "picked");
  await action.click();
  await expect(stage).toHaveAttribute("data-action", "idle");

  const collected = await saved(page);
  expect(collected.inventory.herb).toBe(6);
  expect(collected.inventory.basic_bait ?? 0).toBeLessThanOrEqual(1);
  expect(collected.skills.foraging).toBe(9);
  expect(collected.worldResources.camp["herb-camp-1"]).toMatchObject({ hitsRemaining: 0 });
  expect(collected.worldResources.camp["herb-camp-1"].regrowsAt).toBeGreaterThan(Date.now());

  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await page.getByRole("button", { name: "3 Forage", exact: true }).click();
  await expect(stage).toHaveAttribute("data-target", "");
  expect((await saved(page)).inventory).toEqual(collected.inventory);
});

test("fishing poses keep the approved knight's scale and planted feet", async ({ page }) => {
  await page.goto("/");
  const bounds = await page.evaluate(async () => {
    const inspect = async (name, cellSize) => {
      const image = new Image();
      image.src = `/world/${name}.png`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext("2d");
      context.drawImage(image, 0, 0);
      return Array.from({ length: 4 }, (_, row) => Array.from({ length: 4 }, (_, col) => {
        const pixels = context.getImageData(col * cellSize, row * cellSize, cellSize, cellSize).data;
        let blueTop = cellSize, blueBottom = -1, left = cellSize, right = -1, bottom = -1, top = cellSize;
        for (let y = 0; y < cellSize; y++) {
          for (let x = 0; x < cellSize; x++) {
            const i = (y * cellSize + x) * 4;
            const [r, g, b, a] = pixels.slice(i, i + 4);
            if (!a) continue;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
            if (b > 80 && b > r * 1.4 && b > g * 1.15) {
              blueTop = Math.min(blueTop, y); blueBottom = Math.max(blueBottom, y);
            }
          }
        }
        return { blueHeight: blueBottom - blueTop + 1, left, right, top, bottom };
      }));
    };
    return { idle: await inspect("knight-idle", 64), fishing: await inspect("knight-fishing", 96) };
  });
  for (let row = 0; row < 4; row++) {
    for (const pose of bounds.fishing[row]) {
      expect(pose.blueHeight / bounds.idle[row][0].blueHeight).toBeGreaterThan(0.85);
      expect(pose.blueHeight / bounds.idle[row][0].blueHeight).toBeLessThan(1.15);
      expect(pose.bottom).toBeGreaterThanOrEqual(86);
      expect(pose.bottom).toBeLessThanOrEqual(87);
      expect(pose.left).toBeGreaterThan(0);
      expect(pose.right).toBeLessThan(95);
      expect(pose.top).toBeGreaterThan(0);
    }
  }
});

test("fishing cancellation gives no reward; assist auto-hooks and lands one fish", async ({ page }) => {
  test.setTimeout(60000);
  await prepare(page, { map: "camp", x: 1128, y: 930, facing: "down" }, 3600000, { tools: ["oak_rod"] });
  let stage = page.locator(".preview-stage");
  await page.keyboard.press("4");
  const actionButton = page.getByRole("button", { name: "Action (E)" });
  await actionButton.hover();
  await page.mouse.down();
  await expect(stage).toHaveAttribute("data-fishing-phase", "casting");
  await actionButton.dispatchEvent("pointercancel");
  await page.mouse.up();
  await expect(stage).toHaveAttribute("data-fishing-phase", "idle");
  await actionButton.focus();
  await page.keyboard.down("Space");
  await expect(stage).toHaveAttribute("data-fishing-phase", "casting");
  await page.waitForTimeout(350);
  await page.keyboard.up("Space");
  await expect(stage).toHaveAttribute("data-fishing-phase", "waiting");
  await page.getByRole("button", { name: "Return to game" }).click();
  expect((await saved(page)).inventory).toEqual({ herb: 5 });

  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  stage = page.locator(".preview-stage");
  await expect(stage).toHaveAttribute("data-ready", "true");
  expect(await page.getByLabel("Fishing assist (auto-hook; safe tension)").isChecked()).toBe(false);
  await page.getByLabel("Fishing assist (auto-hook; safe tension)").check();
  expect((await saved(page)).worldFishingAssist).toBe(true);
  await page.keyboard.press("4");
  await page.keyboard.down("e");
  await page.waitForTimeout(350);
  await page.keyboard.up("e");
  await expect(stage).toHaveAttribute("data-fishing-phase", "waiting");
  await expect(stage).toHaveAttribute("data-fishing-phase", "fight", { timeout: 30000 });
  await page.keyboard.down("e");
  await expect(stage).toHaveAttribute("data-fishing-phase", "caught", { timeout: 30000 });
  await page.keyboard.up("e");
  const caught = await saved(page);
  await expect(stage).toHaveAttribute("data-reward", /\+1 Minnow.*\+10 Fishing XP/s);
  expect(caught.inventory).toEqual({ herb: 5, minnow: 1 });
  expect(caught.skills.fishing).toBe(10);
  expect(caught.worldFishingAssist).toBe(true);

  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.getByLabel("Fishing assist (auto-hook; safe tension)")).toBeChecked();
  expect((await saved(page)).inventory).toEqual({ herb: 5, minnow: 1 });
});

test("bait is optional, uses the selected rod and is consumed only on a released cast", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1128, y: 930, facing: "down" }, 3600000, {
    tools: ["oak_rod", "ironbark_rod"], inventory: { herb: 5, basic_bait: 2 },
  });
  const stage = page.locator(".preview-stage");
  await page.keyboard.press("4");
  await page.getByLabel("Fishing rod").selectOption("oak_rod");
  await page.getByLabel(/Use basic bait/).check();
  await page.keyboard.down("e");
  await expect(stage).toHaveAttribute("data-fishing-phase", "casting");
  await page.keyboard.press("Escape");
  await page.keyboard.up("e");
  expect((await saved(page)).inventory.basic_bait).toBe(2);
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await page.getByLabel("Fishing rod").selectOption("oak_rod");
  await page.keyboard.down("e");
  await expect(stage).toHaveAttribute("data-fishing-phase", "casting");
  await page.keyboard.up("e");
  await expect(stage).toHaveAttribute("data-fishing-phase", "waiting");
  await expect(stage).toHaveAttribute("data-fishing-rod", "oak_rod");
  await expect(stage).toHaveAttribute("data-fishing-baited", "true");
  expect((await saved(page)).inventory.basic_bait).toBe(1);
  await page.getByRole("button", { name: "Return to game" }).click();
  await page.reload();
  expect((await saved(page)).inventory.basic_bait).toBe(1);
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(stage).toHaveAttribute("data-ready", "true");
  await page.keyboard.press("4");
  await page.getByLabel(/Use basic bait/).check();
  await page.keyboard.down("e");
  await expect(stage).toHaveAttribute("data-fishing-phase", "waiting", { timeout: 15000 });
  expect((await saved(page)).inventory.basic_bait).toBe(0);
  await page.keyboard.up("e");
});

test("fishing casts and reels with held touch input on a phone viewport", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 390, height: 844 });
  await prepare(page, { map: "camp", x: 1128, y: 930, facing: "down" }, 3600000, { tools: ["oak_rod"] });
  const stage = page.locator(".preview-stage");
  await page.getByLabel("Fishing assist (auto-hook; safe tension)").check();
  await page.keyboard.press("4");
  await expect(stage).toHaveAttribute("data-motion", "fish");
  await expect(stage).toHaveAttribute("data-fishing-pose", "0");

  const actionButton = page.getByRole("button", { name: "Action (E)" });
  const touch = await page.context().newCDPSession(page);
  await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  const dispatchTouch = async (type) => {
    const box = type === "touchStart" ? await actionButton.boundingBox() : null;
    if (type === "touchStart") expect(box).not.toBeNull();
    await touch.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: box ? [{ x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 }] : [],
    });
  };

  await dispatchTouch("touchStart");
  await expect(stage).toHaveAttribute("data-fishing-phase", "waiting", { timeout: 15000 });
  await dispatchTouch("touchEnd");
  await expect(stage).toHaveAttribute("data-fishing-pose", "2");
  expect(Number(await stage.getAttribute("data-fishing-target-y"))).toBeGreaterThan(1000);
  await expect(stage).toHaveAttribute("data-fishing-effect", /^[0-3]$/);
  await expect(stage).toHaveAttribute("data-fishing-phase", "fight", { timeout: 30000 });
  await expect(stage).toHaveAttribute("data-fishing-pose", "3");
  await expect(stage).toHaveAttribute("data-fishing-effect", /^(?:[89]|1[01])$/);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(stage).toHaveAttribute("data-fishing-effect", "8");
  await page.waitForTimeout(500);
  await expect(stage).toHaveAttribute("data-fishing-effect", "8");
  await dispatchTouch("touchStart");
  await expect(stage).toHaveAttribute("data-fishing-phase", "caught", { timeout: 30000 });
  await expect(stage).toHaveAttribute("data-fishing-effect", /^1[2-5]$/);
  await expect(stage).toHaveAttribute("data-fishing-effect", "12");
  await dispatchTouch("touchEnd");
  expect((await saved(page)).inventory).toEqual({ herb: 5, minnow: 1 });
});

test("old service-worker artwork cannot turn walking frames into another direction", async ({ page }) => {
  await prepare(page, { map: "camp", x: 1800, y: 1000, facing: "down" });
  await page.getByRole("button", { name: "Return to game" }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => navigator.serviceWorker.addEventListener("controllerchange", resolve, { once: true }));
    }
    const response = await fetch("/world/knight-walk.png");
    const image = await createImageBitmap(await response.blob());
    const canvas = document.createElement("canvas");
    canvas.width = 6 * 64;
    canvas.height = 4 * 64;
    canvas.getContext("2d").drawImage(image, 0, 0);
    const oldSheet = await new Promise((resolve) => canvas.toBlob(resolve));
    const cache = await caches.open("darkages-v1");
    await cache.put("/world/knight-walk.png", new Response(oldSheet, { headers: { "Content-Type": "image/png" } }));
  });
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  const stage = page.locator(".preview-stage");
  await expect(stage).toHaveAttribute("data-ready", "true");
  await expect(stage).toHaveAttribute("data-walk-columns", "8");
  for (const [key, facing, row] of [["s", "down", 0], ["a", "left", 1], ["d", "right", 2], ["w", "up", 3]]) {
    await page.keyboard.down(key);
    const samples = await stage.evaluate((el) => new Promise((resolve) => {
      const start = performance.now();
      const frames = [];
      function sample() {
        frames.push({ facing: el.dataset.facing, frame: Number(el.dataset.spriteFrame) });
        if (performance.now() - start < 2200) requestAnimationFrame(sample);
        else resolve(frames);
      }
      requestAnimationFrame(() => requestAnimationFrame(sample));
    }));
    await page.keyboard.up(key);
    expect(new Set(samples.map((sample) => sample.frame)).size).toBeGreaterThanOrEqual(7);
    for (const sample of samples) {
      expect(sample.facing).toBe(facing);
      expect(Math.floor(sample.frame / 8)).toBe(row);
    }
  }
});
