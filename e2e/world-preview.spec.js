import { test, expect } from "@playwright/test";

async function prepare(page, worldPreview = null, eventDelay = 3600000) {
  await page.goto("/");
  await page.evaluate(({ position, delay }) => {
    localStorage.setItem("darkages-save-v1", JSON.stringify({
      version: 4, location: "harbor", travel: null, speed: 1, lastTick: Date.now(),
      party: [{ id: "knight", xp: 120 }], inventory: { herb: 5 }, worldPreview: position,
      nextEventAt: Date.now() + delay,
    }));
  }, { position: worldPreview, delay: eventDelay });
  await page.reload();
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
}

const position = (page) => page.locator(".preview-stage").evaluate((el) => ({
  x: Number(el.dataset.x), y: Number(el.dataset.y), cameraY: Number(el.dataset.cameraY),
}));
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")));

test("world camera scrolls, collision blocks, exit/reload preserve position and legacy progress", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await prepare(page);
  await expect(page.locator(".preview-stage canvas")).toHaveCount(1);
  const beforeAction = await position(page);
  await page.getByRole("button", { name: "Action (E)", exact: true }).click();
  await expect(page.locator(".preview-status")).toContainText("No tree in range");
  expect(await position(page)).toEqual(beforeAction);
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
  for (let i = 0; i < 5; i++) {
    frames.add(await stage.getAttribute("data-sprite-frame"));
    await page.waitForTimeout(300);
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

test("hotbar tools act in range without teleporting, stay in front, and never award loot", async ({ page }) => {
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
      await page.keyboard.down("s");
      await expect.poll(async () => (await position(page)).y).toBeGreaterThan(480);
      await page.keyboard.up("s");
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
    expect(await position(page)).toEqual(before);
    const depths = await stage.evaluate((el) => ({ player: Number(el.dataset.playerDepth), target: Number(el.dataset.targetDepth) }));
    expect(depths.player).toBeGreaterThan(depths.target);
    const frames = new Set();
    for (let i = 0; i < 6; i++) {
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
  expect(state.inventory).toEqual({ herb: 5 });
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
        if (performance.now() - start < 800) requestAnimationFrame(sample);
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
