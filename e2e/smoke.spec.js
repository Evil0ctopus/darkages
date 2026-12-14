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
