import { previewMap, previewPosition, movePreview, transitionPreview, advancePreviewAction } from "../worldPreview.js";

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
  let actionRequested = false;
  let cancelAction = () => {};
  const clearInput = () => { keys.clear(); pointers.clear(); actionRequested = false; cancelAction(); };
  const blocked = () => root.hidden || document.hidden || !focused || isBlocked();

  function close() {
    session++;
    clearInput();
    game?.destroy(true);
    game = null;
    root.hidden = true;
    document.querySelector("main").inert = false;
    document.body.classList.remove("preview-open");
    onCheckpoint();
    opener?.focus();
  }

  root.querySelector(".preview-close").addEventListener("click", close);
  root.querySelector(".preview-action").addEventListener("click", () => { if (!blocked()) actionRequested = true; });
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
    if (key === "e" && !event.repeat) { event.preventDefault(); actionRequested = true; }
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
          this.load.image("path", `${base}world/path.png`);
          this.load.image("water", `${base}world/water.png`);
          this.load.image("oak", `${base}world/oak.png`);
          this.load.image("pine", `${base}world/pine.png`);
          for (const prop of ["tent", "campfire", "signpost", "flowers"]) {
            this.load.image(prop, `${base}world/${prop}.png`);
          }
          this.load.spritesheet("walk", `${base}world/knight-walk.png`, { frameWidth: 64, frameHeight: 64 });
          this.load.spritesheet("probe", `${base}sprites/knight_front_anim.png`, { frameWidth: 128, frameHeight: 128 });
        }

        create() {
          if (assetError) { status.textContent = "Artwork failed to load. Close and try again."; return; }
          this.scenery = [];
          this.player = this.add.sprite(position.x, position.y, "walk", 0).setOrigin(0.5, 0.875);
          this.walkElapsed = 0;
          this.showMap();
          this.cameras.main.startFollow(this.player, true, 1, 1);
          this.cameras.main.roundPixels = true;
          this.action = null;
          this.contacts = 0;
          cancelAction = () => { this.action = null; };
          stage.dataset.ready = "true";
          status.textContent = "Follow the path between camp and Whisperwood. E tests an animation event (no rewards).";
        }

        showMap() {
          for (const object of this.scenery) object.destroy();
          this.scenery = [];
          this.waterTiles = [];
          this.ground?.destroy();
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
          for (const path of map.paths) {
            this.scenery.push(this.add.tileSprite(path.x * tile, path.y * tile, path.width * tile, path.height * tile, "path")
              .setOrigin(0).setDepth(-9));
          }
          for (const obstacle of map.obstacles) {
            const { x, y, width: w, height: h, kind } = obstacle;
            if (kind === "pond") {
              const water = this.add.tileSprite(x * tile, y * tile, w * tile, h * tile, "water")
                .setOrigin(0).setDepth(-8);
              this.waterTiles.push(water);
              this.scenery.push(water);
            } else {
              this.scenery.push(this.add.image((x + w / 2) * tile, (y + h) * tile, kind)
                .setOrigin(0.5, 1).setDepth((y + h) * tile));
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
          if (actionRequested && this.action === null) this.action = 0;
          actionRequested = false;
          const input = [...keys.values(), ...pointers.values()].reduce(
            (sum, [x, y]) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 });
          if (this.action === null) {
            let next = movePreview(position, input, delta);
            const moving = next.x !== position.x || next.y !== position.y;
            const previousMap = position.map;
            next = transitionPreview(next);
            if (next !== position) { position = next; onPosition(position); }
            if (position.map !== previousMap) {
              this.showMap();
              onCheckpoint();
            }
            this.walkElapsed = moving ? this.walkElapsed + Math.min(delta, 100) : 0;
            const row = { down: 0, left: 1, right: 2, up: 3 }[position.facing];
            const frame = moving && !reducedMotion.matches ? Math.floor(this.walkElapsed / 100) % 6 : 0;
            this.player.setTexture("walk", row * 6 + frame).setFlipX(false);
            stage.dataset.frame = String(frame);
            stage.dataset.facing = position.facing;
          } else {
            const step = advancePreviewAction(this.action, Math.min(delta, 100));
            this.player.setTexture("probe", step.frame).setFlipX(false);
            this.action = step.done ? null : step.elapsed;
            for (const event of step.events) {
              this.contacts++;
              status.textContent = `Animation event: ${event} (${this.contacts}). No items or XP awarded.`;
            }
          }
          this.player.setPosition(position.x, position.y).setDepth(position.y).setDisplaySize(64, 64);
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
