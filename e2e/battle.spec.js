import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

test.use({ hasTouch: true, serviceWorkers: "block", reducedMotion: "no-preference" });

const classes = JSON.parse(readFileSync(new URL("../data/classes.json", import.meta.url)));
const enemies = JSON.parse(readFileSync(new URL("../data/enemies.json", import.meta.url)));

function fixture(job = "knight", options = {}) {
  const cls = classes.find((c) => c.id === job);
  const hero = {
    ...cls.stats, ...cls, uid: `p:${job}`, side: "party", level: 1,
    x: 0, y: 1, hp: cls.stats.hp, maxHp: cls.stats.hp, statuses: [], facing: [1, 0],
  };
  if (options.wounded) hero.hp = 5;
  const foe = {
    ...enemies.slime, uid: "e0", id: "slime", side: "enemy", level: 1,
    x: options.near ? 1 : 3, y: 1, hp: options.lethal ? 1 : 200,
    maxHp: 200, statuses: [], facing: [-1, 0],
  };
  const battle = {
    encounterId: "slime_swarm", w: 8, h: 6, walls: [], heights: [], zones: [],
    units: [hero, foe], order: [hero.uid, foe.uid], turn: options.enemy ? 1 : 0, round: 1,
    turnState: { moved: false, acted: false }, log: ["Slime Swarm appears!"], result: null,
  };
  if (options.area) {
    battle.units.push({ ...foe, uid: "e1", y: 2 });
    battle.order.push("e1");
  }
  if (options.reflect) foe.fx = { thorns: 30 };
  return {
    version: 4, location: "harbor", speed: 1, lastTick: Date.now(),
    nextEventAt: Date.now() + 3600000, battle,
    party: [{ id: job, xp: 0, learned: cls.skills.map((s) => s.name) }],
  };
}

async function prepare(page, job, options, path = "/") {
  await page.goto(path);
  await page.addInitScript(() => {
    const save = sessionStorage.getItem("battle-fixture");
    if (save === null) return;
    sessionStorage.removeItem("battle-fixture");
    localStorage.setItem("darkages-save-v1", save);
  });
  await page.evaluate((save) => sessionStorage.setItem("battle-fixture", JSON.stringify(save)), fixture(job, options));
  await page.reload();
  await expect(page.locator("#battle .grid")).toBeVisible();
}

const savedBattle = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("darkages-save-v1")).battle);
const target = (page, x = 3) => page.locator(`#battle .cell[data-x="${x}"][data-y="1"]`);

for (const path of ["/", "/darkages/"]) {
  test(`living battle sprites load throughout turns at ${path}`, async ({ page }) => {
    // Serve the unchanged production build beneath the same prefix as the live game.
    if (path !== "/") {
      await page.route("**/darkages/**", async (route) => {
        const url = new URL(route.request().url());
        url.pathname = url.pathname.replace(/^\/darkages\//, "/");
        await route.fulfill({ response: await route.fetch({ url: url.href }) });
      });
    }
    await prepare(page, "knight", {}, path);
    const verifyArt = async () => {
      const artwork = await page.locator("#battle .sprite").evaluateAll(async (sprites) =>
        Promise.all(sprites.map(async (sprite) => {
          const background = getComputedStyle(sprite).backgroundImage;
          const url = background.match(/^url\("(.*)"\)$/)?.[1];
          const image = new Image();
          image.src = url;
          await image.decode();
          return { path: new URL(url).pathname, width: image.naturalWidth, height: image.naturalHeight };
        })));
      expect(artwork).toEqual(["knight_front", "slime_enemy"].map((stem) => ({
        path: `${path}sprites/${stem}_anim.png`, width: 1024, height: 128,
      })));
    };
    await verifyArt();
    await page.getByRole("button", { name: "Move", exact: true }).click();
    await target(page, 2).click();
    await expect(page.locator("#battle")).toHaveAttribute("aria-busy", "false");
    await verifyArt();
    await page.getByRole("button", { name: /^Slash/ }).click();
    await target(page).click();
    await expect(page.locator("#battle")).toHaveAttribute("data-phase", "impact");
    await verifyArt();
    await expect(page.locator("#battle")).toHaveAttribute("aria-busy", "false");
    await page.getByRole("button", { name: "End turn", exact: true }).click();
    await expect(page.getByRole("button", { name: "End turn", exact: true })).toBeVisible();
    await verifyArt();
  });
}

test("battle artwork loads for every class and enemy, and selection preserves idle playback", async ({ page }) => {
  await prepare(page, "knight");
  const files = [...classes.map((c) => `${c.id}_front_anim`), ...Object.keys(enemies).map((id) => `${id}_enemy_anim`)];
  const failures = await page.evaluate(async (stems) => {
    return (await Promise.all(stems.map(async (stem) => {
      const image = new Image();
      image.src = `sprites/${stem}.png`;
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(image, 0, 0);
      return image.width !== 1024 || image.height !== 128
        || Array.from({ length: 8 }, (_, i) =>
          ctx.getImageData(i * 128, 0, 128, 128).data.some((v, j) => j % 4 === 3 && v > 0)).includes(false)
        ? stem : null;
    }))).filter(Boolean);
  }, files);
  expect(failures).toEqual([]);
  await page.evaluate(() => {
    window.idleStrip = document.querySelector('#battle [data-uid="e0"] .sprite');
    window.idleAnimation = window.idleStrip.getAnimations()[0];
  });
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await page.getByRole("button", { name: /^Slash/ }).click();
  expect(await page.evaluate(() => window.idleStrip === document.querySelector('#battle [data-uid="e0"] .sprite')
    && window.idleAnimation === window.idleStrip.getAnimations()[0]
    && window.idleAnimation.playState === "running")).toBe(true);
});

for (const [job, skill, family, options] of [
  ["knight", "Slash", "slash", { near: true }],
  ["archer", "Aimed Shot", "arrow", {}],
  ["black_mage", "Fire Burst", "fire", {}],
  ["white_healer", "Mend", "heal", { wounded: true }],
]) {
  test(`${skill} shows the chosen effect and only updates visible HP at impact`, async ({ page }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await prepare(page, job, options);
    const isHeal = family === "heal";
    const cell = target(page, isHeal ? 0 : options.near ? 1 : 3);
    const initialLabel = await cell.getAttribute("aria-label");
    if (family === "arrow" || family === "fire") {
      await page.evaluate(() => {
        window.projectileDistance = null;
        const observer = new MutationObserver((changes) => {
          for (const change of changes) {
            for (const el of change.addedNodes) {
              if (!el.matches?.(".battle-effect:not(.impact)")) continue;
              // Sample both endpoints directly: busy CI may skip intermediate frames.
              const animation = el.getAnimations()[0];
              animation.pause();
              animation.currentTime = 0;
              const start = el.getBoundingClientRect().left;
              animation.currentTime = animation.effect.getTiming().duration;
              window.projectileDistance = el.getBoundingClientRect().left - start;
              animation.currentTime = 0;
              animation.play();
            }
          }
        });
        observer.observe(document.querySelector(".battle-effects"), { childList: true });
      });
    }
    await page.getByRole("button", { name: new RegExp(`^${skill} \\(`) }).click();
    await cell.click();
    await expect(page.locator("#battle")).toHaveAttribute("data-phase", "windup");
    await expect(cell).toHaveAttribute("aria-label", initialLabel);
    // Resolution is already durable while the old HP is still being presented.
    const resolved = await savedBattle(page);
    expect(resolved.turnState.acted).toBe(true);
    await page.keyboard.press("e");
    expect((await savedBattle(page)).turn).toBe(resolved.turn);
    if (family === "arrow" || family === "fire") {
      await page.waitForFunction(() => document.getElementById("battle").dataset.phase === "travel");
      const projectile = page.locator(`.battle-effect.effect-${family}:not(.impact)`);
      await expect(projectile).toBeVisible();
      expect(await projectile.evaluate((el) => el.getAnimations().some((a) => a.playState === "running"))).toBe(true);
      await expect(cell).toHaveAttribute("aria-label", initialLabel);
    }
    await expect(page.locator(`.battle-effect.effect-${family}.impact`)).toBeVisible();
    await expect(cell).not.toHaveAttribute("aria-label", initialLabel);
    if (family === "arrow" || family === "fire") {
      expect(await page.evaluate(() => window.projectileDistance)).toBeCloseTo(192, 0);
    }
    await expect(page.locator("#battle")).toHaveAttribute("aria-busy", "false");
    expect(errors).toEqual([]);
  });
}

test("enemy movement finishes before its attack, and reload cannot apply the attack twice", async ({ page }) => {
  await page.addInitScript(() => {
    window.battlePhases = [];
    new MutationObserver((changes) => {
      for (const change of changes) {
        const battle = change.target;
        if (battle.id !== "battle") continue;
        const cell = battle.querySelector('[data-uid="e0"]')?.closest(".cell");
        window.battlePhases.push({ phase: battle.dataset.phase, foeX: cell?.dataset.x });
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ["data-phase"] });
  });
  await prepare(page, "knight", { enemy: true });
  await expect.poll(() => page.evaluate(() => window.battlePhases.map((entry) => entry.phase)))
    .toContain("impact");
  const resolved = await savedBattle(page);
  const foe = resolved.units.find((u) => u.uid === "e0");
  const phases = await page.evaluate(() => window.battlePhases);
  const move = phases.findIndex((entry) => entry.phase === "move");
  const windup = phases.findIndex((entry) => entry.phase === "windup");
  const impact = phases.findIndex((entry) => entry.phase === "impact");
  expect(move).toBeGreaterThanOrEqual(0);
  expect(windup).toBeGreaterThan(move);
  expect(impact).toBeGreaterThan(windup);
  expect(Number(phases[windup].foeX)).toBe(foe.x);
  await page.reload();
  await expect(page.getByRole("button", { name: "End turn", exact: true })).toBeVisible();
  expect((await savedBattle(page)).units.map((u) => u.hp)).toEqual(resolved.units.map((u) => u.hp));
});

test("a moving hero stays visible above intervening tiles without changing size", async ({ page }) => {
  await prepare(page, "knight");
  await page.getByRole("button", { name: "Move", exact: true }).click();
  await target(page, 2).click();
  await page.waitForFunction(() => document.getElementById("battle").dataset.phase === "move");
  const result = await page.evaluate(() => {
    const token = document.querySelector('#battle [data-uid="p:knight"]');
    const motion = token.getAnimations().find((a) => !(a instanceof CSSAnimation));
    motion.pause();
    motion.currentTime = 0;
    const start = token.getBoundingClientRect();
    motion.currentTime = motion.effect.getTiming().duration / 2;
    const middle = token.getBoundingClientRect();
    const top = document.elementFromPoint(middle.x + middle.width / 2, middle.y + middle.height / 2);
    motion.play();
    return {
      visible: top.closest(".token") === token,
      moved: middle.x - start.x, widthChange: middle.width - start.width, heightChange: middle.height - start.height,
    };
  });
  expect(result).toEqual({ visible: true, moved: 64, widthChange: 0, heightChange: 0 });
  await expect(page.locator("#battle")).toHaveAttribute("aria-busy", "false");
});

test("area magic hits all affected tiles, while support and counter reactions stay distinct", async ({ page }) => {
  await prepare(page, "black_mage", { area: true });
  await page.getByRole("button", { name: /^Fire Burst \(/ }).click();
  await target(page).click();
  await expect(page.locator(".battle-effect.effect-fire.impact")).toHaveCount(2);
  const resolved = await savedBattle(page);
  expect(resolved.units.filter((u) => u.side === "enemy").every((u) => u.hp < 200)).toBe(true);

  await prepare(page, "knight", { near: true, reflect: true });
  await page.getByRole("button", { name: /^Slash \(/ }).click();
  await target(page, 1).click();
  await expect(page.locator(".battle-effect.effect-strike.impact")).toHaveCount(1);
  await expect(page.locator(".battle-effect.effect-slash.impact")).toHaveCount(1);
  await expect(page.locator("#battle")).toHaveAttribute("aria-busy", "false");
  await page.getByRole("button", { name: "End turn", exact: true }).click();
  await expect(page.getByRole("button", { name: /^Guard Up/ })).toBeVisible();
  await page.getByRole("button", { name: /^Guard Up/ }).click();
  await target(page, 0).click();
  await expect(page.locator(".battle-effect.effect-buff.impact")).toBeVisible();
});

test("a lethal blow finishes its impact before showing victory", async ({ page }) => {
  await prepare(page, "knight", { near: true, lethal: true });
  await page.getByRole("button", { name: /^Slash/ }).click();
  await target(page, 1).click();
  await expect(page.locator("#battle")).toHaveAttribute("data-phase", "impact");
  await expect(page.locator(".token.dying")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Continue", exact: true })).toBeVisible();
});

test("a non-damaging debuff still casts and shows its impact", async ({ page }) => {
  await prepare(page, "black_mage");
  await page.getByRole("button", { name: /^Hex \(/ }).click();
  await target(page).click();
  await expect(page.locator(".battle-effect.effect-curse.impact")).toBeVisible();
  const foe = (await savedBattle(page)).units.find((u) => u.uid === "e0");
  expect(foe.hp).toBe(200);
  expect(foe.statuses).toContainEqual({ kind: "def_down", turns: 3, amount: 3 });
});

test("touch and reduced motion keep effects readable without travelling animations", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await prepare(page, "black_mage");
  await page.getByRole("button", { name: /^Fire Burst \(/ }).tap();
  await target(page).tap();
  await expect(page.locator(".battle-effect.effect-fire.impact")).toBeVisible();
  expect(await page.locator(".battle-effects").evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
  await expect(page.locator("#battle")).toHaveAttribute("aria-busy", "false");
  await expect(page.locator("#battle")).toBeInViewport();
});

test("failed animation art is reported and uses the static sprite instead", async ({ page }) => {
  await page.route("**/sprites/knight_front_anim.png", (route) => route.abort());
  await prepare(page, "knight");
  await expect(page.locator("#battle .art-warning")).toContainText("knight_front_anim.png");
  const sprite = page.locator('#battle img[data-uid="p:knight"]');
  await expect(sprite).toBeVisible();
  expect(await sprite.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
});

test("a cached image with an obsolete atlas layout is reported instead of drawing blank frames", async ({ page }) => {
  await page.route("**/sprites/knight_front_anim.png", (route) =>
    route.fulfill({ path: new URL("../public/sprites/knight_front.png", import.meta.url).pathname, contentType: "image/png" }));
  await prepare(page, "knight");
  await expect(page.locator("#battle .art-warning")).toContainText("knight_front_anim.png");
  await expect(page.locator('#battle img[data-uid="p:knight"]')).toBeVisible();
});
