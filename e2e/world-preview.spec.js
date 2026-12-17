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
  await page.keyboard.down("ArrowRight");
  await expect.poll(async () => (await position(page)).x).toBeGreaterThan(460);
  await page.waitForTimeout(300);
  await page.keyboard.up("ArrowRight");
  expect((await position(page)).x).toBeLessThanOrEqual(470);

  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).cameraY, { timeout: 10000 }).toBeGreaterThan(100);
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "Test animation (E)" }).click();
  await expect(page.locator(".preview-status")).toContainText("contact (1)");
  await page.waitForTimeout(700);
  await expect(page.locator(".preview-status")).toContainText("contact (1)");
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
  await page.getByRole("button", { name: "Test animation (E)" }).focus();
  await page.keyboard.down("s");
  await expect(page.locator("#event-modal")).toBeVisible({ timeout: 10000 });
  const event = page.locator("#event-modal");
  await expect(event).toHaveAttribute("role", "dialog");
  await expect(event).toHaveAttribute("aria-modal", "true");
  await expect(page.locator("#world-preview")).not.toHaveAttribute("aria-modal", "true");
  await expect(page.locator("#world-preview")).toHaveJSProperty("inert", true);
  await expect(event.locator("button:not(:disabled)").first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(event.locator("button:not(:disabled)").last()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(event.locator("button:not(:disabled)").first()).toBeFocused();
  const modalPosition = await position(page);
  await page.waitForTimeout(200);
  expect((await position(page)).y).toBeCloseTo(modalPosition.y, 1);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#event-modal")).toBeHidden();
  await expect(page.locator("#world-preview")).toHaveAttribute("aria-modal", "true");
  await expect(page.locator("#world-preview")).toHaveJSProperty("inert", false);
  await expect(page.getByRole("button", { name: "Test animation (E)" })).toBeFocused();
  await page.keyboard.down("s");
  await page.waitForTimeout(200);
  expect((await position(page)).y).toBeCloseTo(modalPosition.y, 1);
  await page.keyboard.up("s");
  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(modalPosition.y + 20);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Try scrolling world (experimental)" }).click();
  await expect(page.locator(".preview-stage")).toHaveAttribute("data-ready", "true");
  const reopened = await position(page);
  await page.keyboard.down("s");
  await page.waitForTimeout(200);
  expect((await position(page)).y).toBeCloseTo(reopened.y, 1);
  await page.keyboard.up("s");
  await page.keyboard.down("s");
  await expect.poll(async () => (await position(page)).y).toBeGreaterThan(reopened.y + 20);
  await page.keyboard.up("s");
});

test("reduced motion freezes the probe frame without suppressing its contact event", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepare(page);
  const canvas = page.locator(".preview-stage canvas");
  const frames = async () => {
    const images = [];
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(100);
      images.push(await canvas.evaluate((el) => el.toDataURL()));
    }
    return new Set(images).size;
  };
  await page.getByRole("button", { name: "Test animation (E)" }).click();
  expect(await frames()).toBe(1);
  await expect(page.locator(".preview-status")).toContainText("contact (1)");
  await page.waitForTimeout(300);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("button", { name: "Test animation (E)" }).click();
  expect(await frames()).toBeGreaterThan(1);
  await expect(page.locator(".preview-status")).toContainText("contact (2)");
});

test("invalid preview data recovers only the sandbox position", async ({ page }) => {
  await prepare(page, { map: "unknown", x: -10, y: 0, facing: "down" });
  await expect(page.locator("#toasts")).toContainText("preview position was invalid");
  await page.getByRole("button", { name: "Return to game" }).click();
  const state = await saved(page);
  expect(state.worldPreview).toMatchObject({ map: "proving-ground", x: 360, y: 360 });
  expect(state.inventory).toEqual({ herb: 5 });
});
