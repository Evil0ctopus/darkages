import { previewMap, previewPosition, movePreview, advancePreviewAction } from "../worldPreview.js";

const movementKeys = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
const touchDirections = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function createWorldPreview({ root, getPosition, onPosition, onCheckpoint, isBlocked, onError, onRecover }) {
  const stage = root.querySelector(".preview-stage");
  const status = root.querySelector(".preview-status");
  const keys = new Map();
  const pointers = new Map();
  let game = null;
  let session = 0;
  let opener = null;
  let focused = true;
  let actionRequested = false;
  let eventFocus = null;
  let eventDialog = null;
  let cancelAction = () => {};
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clearInput = () => { keys.clear(); pointers.clear(); actionRequested = false; cancelAction(); };
  const blocked = () => root.hidden || document.hidden || !focused || isBlocked();

  function syncEvent(dialog) {
    if (!root.hidden && !dialog.hidden) {
      if (!eventDialog) {
        eventFocus = root.contains(document.activeElement) ? document.activeElement : root.querySelector(".preview-close");
        eventDialog = dialog;
        clearInput();
        root.inert = true;
        root.removeAttribute("aria-modal");
        dialog.setAttribute("role", "dialog");
        dialog.setAttribute("aria-modal", "true");
      }
      dialog.setAttribute("aria-label", dialog.querySelector("h2")?.textContent || "Event");
      if (!dialog.contains(document.activeElement)) dialog.querySelector("button:not(:disabled)")?.focus();
    } else if (eventDialog) {
      eventDialog.removeAttribute("role");
      eventDialog.removeAttribute("aria-modal");
      eventDialog.removeAttribute("aria-label");
      eventDialog = null;
      root.inert = false;
      root.setAttribute("aria-modal", "true");
      if (!root.hidden) eventFocus?.focus();
      eventFocus = null;
    }
  }

  function close() {
    session++;
    clearInput();
    game?.destroy(true);
    game = null;
    root.hidden = true;
    if (eventDialog) syncEvent(eventDialog);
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
    if (eventDialog && event.key === "Tab") {
      const buttons = [...eventDialog.querySelectorAll("button:not(:disabled)")];
      const current = buttons.indexOf(document.activeElement);
      if (buttons.length && event.shiftKey && current <= 0) { event.preventDefault(); buttons.at(-1).focus(); }
      if (buttons.length && !event.shiftKey && (current === -1 || current === buttons.length - 1)) {
        event.preventDefault(); buttons[0].focus();
      }
      return;
    }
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
    if (movementKeys[key]) { event.preventDefault(); if (!event.repeat) keys.set(key, movementKeys[key]); }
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
      const width = previewMap.columns * tile;
      const height = previewMap.rows * tile;
      let assetError = false;
      class PreviewScene extends Phaser.Scene {
        preload() {
          const base = import.meta.env.BASE_URL;
          this.load.on("loaderror", (file) => {
            assetError = true;
            onError(`World preview could not load ${file.key}. Close and try again.`);
          });
          this.load.image("ground", `${base}tiles/forest_a.png`);
          this.load.image("grove", `${base}tiles/forest_wall.png`);
          this.load.image("front", `${base}sprites/knight_front.png`);
          this.load.image("back", `${base}sprites/knight_back.png`);
          this.load.spritesheet("probe", `${base}sprites/knight_front_anim.png`, { frameWidth: 128, frameHeight: 128 });
        }

        create() {
          if (assetError) { status.textContent = "Artwork failed to load. Close and try again."; return; }
          const ground = this.make.tilemap({
            tileWidth: 128, tileHeight: 128, width: previewMap.columns, height: previewMap.rows,
          });
          const tiles = ground.addTilesetImage("ground", "ground", 128, 128);
          ground.createBlankLayer("Ground", tiles).fill(0).setScale(tile / 128);
          const paths = this.add.graphics();
          paths.fillStyle(0x9b8654, 0.8);
          paths.fillRect(0, 12 * tile, width, 2 * tile);
          paths.fillRect(32 * tile, 0, 2 * tile, height);
          for (const obstacle of previewMap.obstacles) {
            const { x, y, width: w, height: h, kind } = obstacle;
            if (kind === "pond") {
              this.add.rectangle(x * tile, y * tile, w * tile, h * tile, 0x32758a).setOrigin(0);
            } else {
              this.add.tileSprite(x * tile, y * tile, w * tile, h * tile, "grove")
                .setOrigin(0).setTileScale(tile / 128);
            }
          }
          for (const mark of previewMap.landmarks) {
            this.add.text(mark.x * tile, mark.y * tile, mark.label, {
              fontFamily: "monospace", fontSize: "16px", color: "#fff6d5", backgroundColor: "#14251d",
              padding: { x: 8, y: 6 },
            });
          }
          this.player = this.add.sprite(position.x, position.y, "front").setOrigin(0.5, 0.875).setDisplaySize(64, 64);
          this.cameras.main.setBounds(0, 0, width, height);
          this.cameras.main.startFollow(this.player, true, 1, 1);
          this.cameras.main.roundPixels = true;
          this.action = null;
          this.contacts = 0;
          cancelAction = () => { this.action = null; };
          stage.dataset.ready = "true";
          status.textContent = "Walk to explore. E tests an animation event (no rewards).";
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
            const next = movePreview(position, input, delta);
            if (next !== position) { position = next; onPosition(position); }
            this.player.setTexture(position.facing === "up" ? "back" : "front")
              .setFlipX(position.facing === "left");
          } else {
            const step = advancePreviewAction(this.action, Math.min(delta, 100));
            this.player.setTexture("probe", reducedMotion.matches ? 0 : step.frame).setFlipX(false);
            this.action = step.done ? null : step.elapsed;
            for (const event of step.events) {
              this.contacts++;
              status.textContent = `Animation event: ${event} (${this.contacts}). No items or XP awarded.`;
            }
          }
          this.player.setPosition(position.x, position.y).setDepth(position.y).setDisplaySize(64, 64);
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
          instance.canvas.setAttribute("aria-label", "Experimental scrolling world, temporary Knight and forest artwork");
        } },
      });
    } catch (error) {
      if (token !== session) return;
      close();
      onError(`Could not open the experimental world: ${error.message}`);
    }
  }

  return { open, close, syncEvent };
}
