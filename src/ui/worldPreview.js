import {
  previewMap, previewPosition, movePreview, transitionPreview, advancePreviewAction,
  previewPractice, previewWalkFrame, previewPaths,
} from "../worldPreview.js";

const movementKeys = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
const touchDirections = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function createWorldPreview({ root, getPosition, onPosition, onCheckpoint, isBlocked, onError, onRecover }) {
  const stage = root.querySelector(".preview-stage");
  const status = root.querySelector(".preview-status");
  const mapLabel = root.querySelector(".preview-map");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const keys = new Map();
  const pointers = new Map();
  let game = null;
  let session = 0;
  let opener = null;
  let focused = true;
  let actionRequested = null;
  let cancelAction = () => {};
  const clearInput = () => { keys.clear(); pointers.clear(); actionRequested = null; cancelAction(); };
  const blocked = () => root.hidden || document.hidden || !focused || isBlocked();

  function close() {
    session++;
    clearInput();
    game?.destroy(true);
    game = null;
    cancelAction = () => {};
    root.hidden = true;
    document.querySelector("main").inert = false;
    document.body.classList.remove("preview-open");
    onCheckpoint();
    opener?.focus();
  }

  root.querySelector(".preview-close").addEventListener("click", close);
  for (const button of root.querySelectorAll("[data-preview-test]")) {
    button.addEventListener("click", () => { if (!blocked()) actionRequested = button.dataset.previewTest; });
  }
  root.addEventListener("pointerdown", (event) => {
    const button = event.target.closest("[data-preview-dir]");
    if (!button || blocked()) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, touchDirections[button.dataset.previewDir]);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    root.addEventListener(type, (event) => pointers.delete(event.pointerId));
  }
  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget)) clearInput();
  });
  window.addEventListener("blur", () => { focused = false; clearInput(); if (!root.hidden) onCheckpoint(); });
  window.addEventListener("focus", () => { focused = true; });
  document.addEventListener("visibilitychange", () => {
    clearInput();
    if (!root.hidden && document.hidden) onCheckpoint();
  });
  window.addEventListener("pagehide", () => { clearInput(); if (!root.hidden) onCheckpoint(); });
  window.addEventListener("keydown", (event) => {
    if (root.hidden) return;
    if (blocked()) return;
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key === "Tab") {
      const buttons = [...root.querySelectorAll("button")];
      const current = buttons.indexOf(document.activeElement);
      if (event.shiftKey && current <= 0) { event.preventDefault(); buttons.at(-1).focus(); }
      if (!event.shiftKey && current === buttons.length - 1) { event.preventDefault(); buttons[0].focus(); }
      return;
    }
    if (document.activeElement === document.body) root.querySelector(".preview-close").focus();
    if (event.ctrlKey || event.metaKey || event.altKey || !root.contains(document.activeElement)) return;
    const key = event.key.toLowerCase();
    if (movementKeys[key]) { event.preventDefault(); keys.set(key, movementKeys[key]); }
    if ((key === "e" || key === "f") && !event.repeat) {
      event.preventDefault();
      actionRequested = key === "e" ? "chop" : "attack";
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

  async function open() {
    if (!root.hidden) return;
    opener = document.activeElement;
    const token = ++session;
    root.hidden = false;
    focused = true;
    stage.dataset.ready = "false";
    status.textContent = "Loading experimental world...";
    document.body.classList.add("preview-open");
    document.querySelector("main").inert = true;
    root.querySelector(".preview-close").focus();
    try {
      const { default: Phaser } = await import("phaser");
      if (token !== session) return;
      const recovered = previewPosition(getPosition());
      let position = recovered.position;
      if (recovered.recovered) onRecover();
      onPosition(position);
      const tile = previewMap.tileSize;
      let assetError = false;
      class PreviewScene extends Phaser.Scene {
        preload() {
          const base = import.meta.env.BASE_URL;
          this.load.on("loaderror", (file) => {
            assetError = true;
            onError(`World preview could not load ${file.key}. Close and try again.`);
          });
          this.load.image("ground", `${base}world/grass.png`);
          this.load.image("path", `${base}world/path-edges.png`);
          this.load.image("water", `${base}world/water.png`);
          this.load.image("oak", `${base}world/oak.png`);
          this.load.image("pine", `${base}world/pine.png`);
          for (const prop of ["tent", "campfire", "signpost", "flowers", "dummy"]) {
            this.load.image(prop, `${base}world/${prop}.png`);
          }
          this.load.spritesheet("walk", `${base}world/knight-walk.png`, { frameWidth: 64, frameHeight: 64 });
          this.load.spritesheet("practice", `${base}world/knight-practice.png`, { frameWidth: 96, frameHeight: 96 });
        }

        create() {
          if (assetError) { status.textContent = "Artwork failed to load. Close and try again."; return; }
          this.scenery = [];
          this.player = this.add.sprite(position.x, position.y, "walk", 0).setOrigin(0.5, 0.875);
          this.walkDistance = 0;
          this.showMap();
          this.cameras.main.startFollow(this.player, true, 1, 1);
          this.cameras.main.roundPixels = true;
          this.action = null;
          this.contacts = { chop: 0, attack: 0 };
          this.impactArt = this.add.graphics();
          cancelAction = () => {
            if (this.action) status.textContent = "Animation cancelled. Start another test when ready.";
            this.action = null;
            this.impact = null;
            this.impactArt.clear();
            for (const target of this.targets.values()) target.clearTint();
            this.showWalker(0);
            stage.dataset.action = "idle";
          };
          stage.dataset.ready = "true";
          stage.dataset.action = "idle";
          stage.dataset.chopContacts = "0";
          stage.dataset.attackContacts = "0";
          status.textContent = "Try Walk, Chop or Attack below. Each test stages you in the camp animation yard.";
        }

        showWalker(distance) {
          const row = { down: 0, left: 1, right: 2, up: 3 }[position.facing];
          const frame = reducedMotion.matches ? 0 : previewWalkFrame(distance);
          this.player.setTexture("walk", row * previewMap.walk.frames + frame)
            .setOrigin(0.5, 0.875).setDisplaySize(64, 64);
          stage.dataset.frame = String(frame);
          stage.dataset.facing = position.facing;
        }

        showMap() {
          for (const object of this.scenery) object.destroy();
          this.scenery = [];
          this.waterTiles = [];
          this.targets = new Map();
          this.ground?.destroy();
          this.paths?.destroy();
          const map = previewMap.maps[position.map];
          const width = map.columns * tile;
          const height = map.rows * tile;
          const ground = this.make.tilemap({
            tileWidth: tile, tileHeight: tile, width: map.columns, height: map.rows,
          });
          const tiles = ground.addTilesetImage("ground", "ground", tile, tile);
          const groundLayer = ground.createBlankLayer("Ground", tiles).setDepth(-10);
          const groundPattern = Array.from({ length: map.rows }, (_, y) =>
            Array.from({ length: map.columns }, (_, x) => (y % 4) * 4 + x % 4));
          groundLayer.putTilesAt(groundPattern, 0, 0);
          this.ground = ground;
          this.paths = this.make.tilemap({
            tileWidth: tile, tileHeight: tile, width: map.columns, height: map.rows,
          });
          const pathTiles = this.paths.addTilesetImage("path", "path", tile, tile);
          this.paths.createBlankLayer("Paths", pathTiles).setDepth(-9).putTilesAt(previewPaths(map), 0, 0);
          for (const obstacle of map.obstacles) {
            const { x, y, width: w, height: h, kind } = obstacle;
            if (kind === "pond") {
              const water = this.add.tileSprite(x * tile, y * tile, w * tile, h * tile, "water")
                .setOrigin(0).setDepth(-8);
              this.waterTiles.push(water);
              this.scenery.push(water);
            } else {
              const sprite = this.add.image((x + w / 2) * tile, (y + h) * tile, kind)
                .setOrigin(0.5, 1).setDepth((y + h) * tile);
              this.scenery.push(sprite);
              if (obstacle.id?.startsWith("practice-")) {
                this.targets.set(obstacle.id, sprite);
                this.scenery.push(this.add.ellipse((x + w / 2) * tile, (y + h) * tile - 12, 72, 32)
                  .setStrokeStyle(2, 0xe7be68).setDepth(-6));
                this.scenery.push(this.add.text((x + w + 0.3) * tile, y * tile,
                  kind === "dummy" ? "Practice dummy" : "Practice tree", {
                    fontFamily: "monospace", fontSize: "13px", color: "#fff6d5", backgroundColor: "#14251d",
                    padding: { x: 4, y: 3 },
                  }).setDepth(height + 1));
              }
            }
          }
          for (const decoration of map.decorations ?? []) {
            this.scenery.push(this.add.image((decoration.x + 0.5) * tile, (decoration.y + 1) * tile, decoration.kind)
              .setOrigin(0.5, 1).setDepth(-7));
          }
          for (const mark of map.landmarks) {
            this.scenery.push(this.add.text(mark.x * tile, mark.y * tile, mark.label, {
              fontFamily: "monospace", fontSize: "16px", color: "#fff6d5", backgroundColor: "#14251d",
              padding: { x: 8, y: 6 },
            }).setDepth(height + 1));
          }
          this.cameras.main.setBounds(0, 0, width, height);
          this.player.setPosition(position.x, position.y);
          this.cameras.main.centerOn(position.x, position.y);
          mapLabel.textContent = map.name;
          stage.dataset.map = position.map;
        }

        update(_time, delta) {
          if (!this.player) return;
          if (blocked()) { clearInput(); this.wasBlocked = true; return; }
          if (this.wasBlocked) {
            this.wasBlocked = false;
            if (!root.contains(document.activeElement)) root.querySelector(".preview-close").focus();
          }
          if (actionRequested) {
            const kind = actionRequested;
            clearInput();
            const test = previewPractice(kind);
            position = test.position;
            onPosition(position);
            this.showMap();
            this.walkDistance = 0;
            this.showWalker(0);
            onCheckpoint();
            stage.dataset.action = test.clip ? kind : "idle";
            if (test.clip) {
              this.action = { kind, test, elapsed: 0 };
              status.textContent = `${test.label} test: wind-up, contact, recovery. Animation only; no rewards or damage.`;
            } else {
              status.textContent = "Walk test: use WASD / arrows or hold the direction buttons. Explore freely from here.";
            }
          }
          actionRequested = null;
          const input = [...keys.values(), ...pointers.values()].reduce(
            (sum, [x, y]) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 });
          if (this.action === null) {
            let next = movePreview(position, input, delta);
            const distance = Math.hypot(next.x - position.x, next.y - position.y);
            const previousMap = position.map;
            next = transitionPreview(next);
            if (next !== position) { position = next; onPosition(position); }
            if (position.map !== previousMap) {
              this.showMap();
              onCheckpoint();
            }
            this.walkDistance = distance ? this.walkDistance + distance : 0;
            this.showWalker(this.walkDistance);
            stage.dataset.action = "idle";
          } else {
            const { kind, test, elapsed } = this.action;
            const step = advancePreviewAction(elapsed, Math.min(delta, 100), test.clip);
            const frame = reducedMotion.matches ? 0 : test.clip.sequence[step.frame];
            this.player.setTexture("practice", test.clip.row * 6 + frame).setDisplaySize(96, 96);
            // Both atlases share the same world foot position despite different cell sizes.
            this.player.setOrigin(0.5, 80 / 96);
            stage.dataset.frame = String(frame);
            stage.dataset.facing = "right";
            this.action.elapsed = step.elapsed;
            for (const event of step.events) {
              this.contacts[kind]++;
              stage.dataset[`${kind}Contacts`] = String(this.contacts[kind]);
              this.impact = { kind, target: this.targets.get(test.target.id), elapsed: 0 };
              status.textContent = `${test.label} ${event} (${this.contacts[kind]}). No items, XP or damage awarded.`;
            }
            if (step.done) {
              this.action = null;
              stage.dataset.action = "idle";
              this.showWalker(0);
            }
          }
          if (this.impact) {
            const impact = this.impact;
            impact.elapsed += Math.min(delta, 100);
            impact.target.setTint(impact.kind === "chop" ? 0xe6b671 : 0xffd5a5);
            this.impactArt.clear().setDepth(position.y + 1);
            if (!reducedMotion.matches) {
              const progress = Math.min(1, impact.elapsed / 240);
              this.impactArt.fillStyle(impact.kind === "chop" ? 0xc89252 : 0xf6d580, 1 - progress);
              for (let i = 0; i < 5; i++) {
                this.impactArt.fillRect(position.x + 34 + (i - 2) * 12 * progress,
                  position.y - 16 - (24 + i * 4) * Math.sin(progress * Math.PI), 3, 3);
              }
            }
            if (impact.elapsed >= 240) {
              impact.target.clearTint();
              this.impactArt.clear();
              this.impact = null;
            }
          }
          this.player.setPosition(position.x, position.y).setDepth(position.y);
          if (!reducedMotion.matches) {
            for (const water of this.waterTiles) water.tilePositionX += Math.min(delta, 100) * 0.006;
          }
          stage.dataset.x = position.x.toFixed(2);
          stage.dataset.y = position.y.toFixed(2);
          stage.dataset.cameraX = this.cameras.main.scrollX.toFixed(2);
          stage.dataset.cameraY = this.cameras.main.scrollY.toFixed(2);
        }
      }

      game = new Phaser.Game({
        type: Phaser.CANVAS, parent: stage, backgroundColor: "#203f2b", pixelArt: true,
        scale: { mode: Phaser.Scale.RESIZE, width: stage.clientWidth, height: stage.clientHeight },
        input: { keyboard: false, mouse: false, touch: false, gamepad: false },
        audio: { noAudio: true }, scene: PreviewScene,
        callbacks: { postBoot: (instance) => {
          instance.canvas.setAttribute("role", "img");
          instance.canvas.setAttribute("aria-label", "Experimental scrolling camp and Whisperwood");
        } },
      });
    } catch (error) {
      if (token !== session) return;
      close();
      onError(`Could not open the experimental world: ${error.message}`);
    }
  }

  return { open, close };
}
