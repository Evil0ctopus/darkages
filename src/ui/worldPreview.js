import {
  previewMap, previewPosition, movePreview, transitionPreview, advancePreviewAction,
  previewAction, previewTarget, previewFishingTarget, previewAssetUrl, previewWalkFrame, previewPaths, previewPondContour, previewWaterInset,
  previewResourceStatus, hitPreviewResource, pruneRegrownResources,
} from "../worldPreview.js";
import { advanceFishing, createFishingSession, selectFish } from "../fishing.js";
import { itemName } from "../items.js";
import {
  campObjects, campCandidate, campTarget, campPlacementError, placeCampObject, removeCampObject,
  renameChest, transferChestItem,
} from "../camp.js";
import { advanceRoamingSlime, createRoamingSlime, slimeContact } from "../worldEncounter.js";
import { advanceRealTimeCombat, createRealTimeCombat, toggleCombatPause } from "../realTimeCombat.js";

const movementKeys = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
const touchDirections = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

export function createWorldPreview({
  root, getPosition, getResources, getCamp, getInventory, getFishingAssist, getFishingRods, getFishingSkillLevel, getBaitCount,
  onPosition, onResourceEvent, onCampUpdate, onConsumeBait, onFishingAssist, onCheckpoint, isBlocked, onError, onRecover,
  getEnemyReadyAt, onEncounter,
}) {
  const stage = root.querySelector(".preview-stage");
  const status = root.querySelector(".preview-status");
  const mapLabel = root.querySelector(".preview-map");
  const targetHint = root.querySelector(".preview-target");
  const actionButton = root.querySelector(".preview-action");
  const assistToggle = root.querySelector(".preview-assist-toggle");
  const rodSelect = root.querySelector(".preview-rod");
  const rodLabel = root.querySelector(".preview-rod-label");
  const baitToggle = root.querySelector(".preview-bait");
  const baitLabel = root.querySelector(".preview-bait-label");
  const baitCount = root.querySelector(".preview-bait-count");
  const tensionMeter = root.querySelector(".preview-tension");
  const catchMeter = root.querySelector(".preview-catch");
  const buildLabels = [...root.querySelectorAll(".preview-build-label")];
  const buildKind = root.querySelector(".preview-build-kind");
  const buildMode = root.querySelector(".preview-build-mode");
  const chestPanel = root.querySelector(".preview-chest");
  const chestName = root.querySelector(".chest-name");
  const chestAmount = root.querySelector(".chest-amount");
  const chestBackpack = root.querySelector(".chest-backpack");
  const chestContents = root.querySelector(".chest-contents");
  const chestStatus = root.querySelector(".chest-status");
  const combatPause = root.querySelector(".preview-combat-pause");
  const combatAbility = root.querySelector(".preview-combat-ability");
  const combatDodge = root.querySelector(".preview-combat-dodge");
  const toolButtons = [...root.querySelectorAll("[data-preview-tool]")];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  // The walk and forage sheets draw the knight at a different height than the approved idle
  // sprite (~50px of 64); these factors keep his on-screen size constant across animations.
  const walkScale = [1.075, 1.1, 1.1, 1.05];
  const forageScale = 0.95;
  const keys = new Map();
  const pointers = new Map();
  let game = null;
  let session = 0;
  let opener = null;
  let focused = true;
  let actionRequested = false;
  let actionHeld = false;
  let selectedTool = "axe";
  let resources = {};
  let camp = [];
  let movingCampId = null;
  let openChestId = null;
  let combat = null;
  let combatAbilityRequested = false;
  let combatDodgeRequested = false;
  let fishing = null;
  let startFishingAction = () => {};
  let releaseFishingAction = () => {};
  let cancelAction = () => {};
  const cancelFishing = () => {
    fishing = null;
    actionHeld = false;
    tensionMeter.hidden = true;
    tensionMeter.value = 0;
    catchMeter.hidden = true;
    catchMeter.value = 0;
    stage.dataset.fishingPhase = "idle";
    stage.dataset.fishingTension = "";
    stage.dataset.fishingProgress = "";
    stage.dataset.fishingEffect = "";
  };
  const clearInput = () => {
    keys.clear();
    pointers.clear();
    actionRequested = false;
    combatDodgeRequested = false;
    combatAbilityRequested = false;
    cancelAction();
    cancelFishing();
  };
  const blocked = () => root.hidden || !chestPanel.hidden || document.hidden || !focused || isBlocked();
  const getFishingRod = () => getFishingRods().includes(rodSelect.value) ? rodSelect.value : null;
  const updateBaitCount = () => { baitCount.textContent = `(${getBaitCount()} owned)`; };
  const showCombatControls = (visible) => {
    for (const button of [combatPause, combatAbility, combatDodge]) button.hidden = !visible;
  };

  function refreshChest() {
    const chest = camp.find((object) => object.id === openChestId && object.kind === "chest");
    if (!chest) return;
    chestName.value = chest.name;
    for (const [select, items] of [[chestBackpack, getInventory()], [chestContents, chest.items]]) {
      const selected = select.value;
      const options = Object.entries(items).filter(([, count]) => Number.isSafeInteger(count) && count > 0)
        .sort(([a], [b]) => itemName(a).localeCompare(itemName(b)))
        .map(([id, count]) => new Option(`${itemName(id)} (${count})`, id));
      select.replaceChildren(...options);
      if (options.some((option) => option.value === selected)) select.value = selected;
    }
  }

  function closeChest() {
    chestPanel.hidden = true;
    openChestId = null;
    actionButton.focus();
  }

  function openChest(chest) {
    clearInput();
    openChestId = chest.id;
    chestAmount.value = "1";
    chestStatus.textContent = "";
    refreshChest();
    chestPanel.hidden = false;
    chestName.focus();
  }

  root.querySelector(".chest-close").addEventListener("click", closeChest);
  root.querySelector(".chest-rename").addEventListener("click", () => {
    if (root.hidden || isBlocked()) { chestStatus.textContent = "Finish the current event before using storage."; return; }
    const result = renameChest(camp, openChestId, chestName.value);
    if (result.error) { chestStatus.textContent = result.error; return; }
    if (!onCampUpdate(result.objects, getInventory())) { chestStatus.textContent = "Could not save; nothing was changed."; return; }
    camp = result.objects;
    refreshChest();
    chestStatus.textContent = "Chest renamed.";
  });
  for (const direction of ["deposit", "withdraw"]) {
    root.querySelector(`.chest-${direction}`).addEventListener("click", () => {
      if (root.hidden || isBlocked()) { chestStatus.textContent = "Finish the current event before using storage."; return; }
      const item = direction === "deposit" ? chestBackpack.value : chestContents.value;
      const result = transferChestItem(camp, getInventory(), openChestId, item, Number(chestAmount.value), direction);
      if (result.error) { chestStatus.textContent = result.error; refreshChest(); return; }
      if (!onCampUpdate(result.objects, result.inventory)) { chestStatus.textContent = "Could not save; nothing was changed."; return; }
      camp = result.objects;
      refreshChest();
      chestStatus.textContent = `${direction === "deposit" ? "Deposited" : "Withdrew"} ${chestAmount.value} ${itemName(item)}.`;
    });
  }

  function selectTool(tool) {
    if (blocked()) return;
    cancelAction();
    cancelFishing();
    actionRequested = false;
    combat = null;
    combatAbilityRequested = combatDodgeRequested = false;
    showCombatControls(false);
    selectedTool = tool;
    movingCampId = null;
    rodLabel.hidden = baitLabel.hidden = tool !== "rod";
    for (const label of buildLabels) label.hidden = tool !== "build";
    updateBaitCount();
    for (const button of toolButtons) button.setAttribute("aria-pressed", String(button.dataset.previewTool === tool));
    stage.dataset.tool = tool;
    status.textContent = tool === "build"
      ? "Build: choose an object and action, face the space or object, then use Action (E)."
      : tool === "combat"
      ? "Combat: use Action (E) to start a vertical-slice encounter. P pauses. Q uses Shield Bash."
      : tool === "rod"
      ? "Rod selected. Face the water, then hold Action (E) to cast. Release early for a shorter cast."
      : `${previewMap.tools[tool].label} selected. Move close to a matching target, then use Action (E).`;
  }

  assistToggle.checked = getFishingAssist();
  rodLabel.hidden = baitLabel.hidden = true;
  combatPause.addEventListener("click", () => {
    if (blocked() || !combat) return;
    toggleCombatPause(combat);
    combatPause.textContent = combat.paused ? "Resume" : "P Pause";
    status.textContent = combat.paused ? "Combat paused." : "Combat resumed.";
  });
  combatAbility.addEventListener("click", () => {
    if (!blocked() && combat?.phase === "active" && !combat.paused) combatAbilityRequested = true;
  });
  combatDodge.addEventListener("click", () => {
    if (!blocked() && combat?.phase === "active" && !combat.paused) combatDodgeRequested = true;
  });
  for (const control of [buildKind, buildMode]) {
    control.addEventListener("change", () => {
      movingCampId = null;
      status.textContent = "Building selection changed.";
    });
  }
  for (const control of [rodSelect, baitToggle]) {
    control.addEventListener("change", () => {
      cancelFishing();
      status.textContent = "Fishing setup changed.";
    });
  }
  assistToggle.addEventListener("change", () => {
    cancelFishing();
    onFishingAssist(assistToggle.checked);
    status.textContent = `Fishing assist ${assistToggle.checked ? "enabled" : "disabled"}.`;
  });

  function restoreResourceVisual(node, sprite, mapId) {
    const resource = previewMap.resources[node.kind];
    if (!resource) {
      sprite.setVisible(true).setRotation(0).clearTint();
      return;
    }
    const nodeStatus = previewResourceStatus(resources, mapId, node);
    if (nodeStatus.removed || (nodeStatus.depleted && node.kind === "herb")) sprite.setVisible(false).setRotation(0).clearTint();
    else if (nodeStatus.depleted) sprite.setVisible(true).setTexture("stump").setRotation(0).clearTint();
    else {
      const hits = resource.maxHits - nodeStatus.hitsRemaining;
      const texture = node.kind === "herb" ? "herb-world"
        : hits > 0 ? `${node.kind}-damaged-${hits}` : node.kind;
      sprite.setVisible(true).setTexture(texture).setRotation(0).clearTint();
    }
  }

  function close() {
    session++;
    clearInput();
    chestPanel.hidden = true;
    openChestId = null;
    combat = null;
    showCombatControls(false);
    game?.destroy(true);
    game = null;
    cancelAction = () => {};
    startFishingAction = () => {};
    releaseFishingAction = () => {};
    root.hidden = true;
    document.querySelector("main").inert = false;
    document.body.classList.remove("preview-open");
    onCheckpoint();
    opener?.focus();
  }

  root.querySelector(".preview-close").addEventListener("click", close);
  for (const button of toolButtons) {
    button.addEventListener("click", () => selectTool(button.dataset.previewTool));
  }
  actionButton.addEventListener("click", (event) => {
    if (blocked()) return;
    if (selectedTool === "rod") {
      if (event.detail === 0) {
        startFishingAction();
        releaseFishingAction();
      }
    } else actionRequested = true;
  });
  root.addEventListener("pointerdown", (event) => {
    if (event.target.closest(".preview-action") && selectedTool === "rod" && !blocked()) {
      event.preventDefault();
      actionButton.setPointerCapture(event.pointerId);
      startFishingAction();
      return;
    }
    const button = event.target.closest("[data-preview-dir]");
    if (!button || blocked()) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, touchDirections[button.dataset.previewDir]);
  });
  root.addEventListener("pointerup", (event) => {
    pointers.delete(event.pointerId);
    if (event.target.closest?.(".preview-action")) releaseFishingAction();
  });
  root.addEventListener("pointercancel", (event) => {
    pointers.delete(event.pointerId);
    if (event.target.closest?.(".preview-action")) {
      cancelFishing();
      status.textContent = "Fishing cancelled.";
    }
  });
  root.addEventListener("lostpointercapture", (event) => {
    pointers.delete(event.pointerId);
    if (event.target.closest?.(".preview-action")) {
      if (fishing?.phase === "casting") cancelFishing();
      else releaseFishingAction();
    }
  });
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
    if (root.hidden || isBlocked()) return;
    if (!chestPanel.hidden) {
      if (event.key === "Escape") { event.preventDefault(); closeChest(); return; }
      if (event.key === "Tab") {
        const controls = [...chestPanel.querySelectorAll("button, select, input")].filter((el) => !el.disabled);
        const current = controls.indexOf(document.activeElement);
        if (event.shiftKey && current <= 0) { event.preventDefault(); controls.at(-1).focus(); }
        if (!event.shiftKey && (current === controls.length - 1 || current === -1)) { event.preventDefault(); controls[0].focus(); }
      }
      return;
    }
    if (blocked()) return;
    if (event.key === "Escape") { event.preventDefault(); close(); return; }
    if (event.key === "Tab") {
      const buttons = [...root.querySelectorAll("button, select, input")]
        .filter((element) => !element.disabled && element.getClientRects().length);
      const current = buttons.indexOf(document.activeElement);
      if (event.shiftKey && current <= 0) { event.preventDefault(); buttons.at(-1).focus(); }
      if (!event.shiftKey && current === buttons.length - 1) { event.preventDefault(); buttons[0].focus(); }
      return;
    }
    if (document.activeElement === document.body) root.querySelector(".preview-close").focus();
    if (event.ctrlKey || event.metaKey || event.altKey || !root.contains(document.activeElement)) return;
    if ([rodSelect, buildKind, buildMode].includes(document.activeElement)) return;
    const key = event.key.toLowerCase();
    if (movementKeys[key]) { event.preventDefault(); keys.set(key, movementKeys[key]); }
    if (["1", "2", "3", "4", "5", "6"].includes(key) && !event.repeat) {
      event.preventDefault();
      selectTool({ "1": "axe", "2": "sword", "3": "forage", "4": "rod", "5": "build", "6": "combat" }[key]);
    }
    if (key === "p" && !event.repeat && combat) {
      event.preventDefault();
      toggleCombatPause(combat);
      combatPause.textContent = combat.paused ? "Resume" : "P Pause";
      status.textContent = combat.paused ? "Combat paused." : "Combat resumed.";
    }
    if (key === "q" && !event.repeat && combat && !combat.paused) {
      event.preventDefault();
      combatAbilityRequested = true;
    }
    if (key === "x" && !event.repeat && combat && !combat.paused) {
      event.preventDefault();
      combatDodgeRequested = true;
    }
    const actionKey = key === "e" || (selectedTool === "rod" && document.activeElement === actionButton &&
      (key === " " || key === "enter"));
    if (actionKey && !event.repeat) {
      event.preventDefault();
      if (selectedTool === "rod") startFishingAction();
      else actionRequested = true;
    } else if (actionKey) event.preventDefault();
  });
  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();
    keys.delete(key);
    if (key === "e" || (selectedTool === "rod" && document.activeElement === actionButton &&
        (key === " " || key === "enter"))) {
      event.preventDefault();
      releaseFishingAction();
    }
  });

  async function open() {
    if (!root.hidden) return;
    opener = document.activeElement;
    const token = ++session;
    root.hidden = false;
    focused = true;
    stage.dataset.ready = "false";
    targetHint.textContent = "";
    status.textContent = "Loading experimental world...";
    document.body.classList.add("preview-open");
    document.querySelector("main").inert = true;
    root.querySelector(".preview-close").focus();
    try {
      const { default: Phaser } = await import("phaser");
      if (token !== session) return;
      const rods = getFishingRods();
      rodSelect.replaceChildren(...rods.map((id) => new Option(itemName(id), id)));
      rodSelect.value = rods.at(-1) ?? "";
      buildKind.replaceChildren(...Object.entries(campObjects).map(([id, object]) => {
        const cost = Object.entries(object.cost).map(([item, count]) => `${count} ${itemName(item)}`).join(", ");
        return new Option(`${object.name} (${cost || "free for playtest"})`, id);
      }));
      rodLabel.hidden = baitLabel.hidden = selectedTool !== "rod";
      updateBaitCount();
      resources = getResources() ?? {};
      camp = getCamp() ?? [];
      movingCampId = null;
      const recovered = previewPosition(getPosition(), resources, camp);
      let position = recovered.position;
      if (recovered.recovered) onRecover();
      onPosition(position);
      const tile = previewMap.tileSize;
      let aimPosition = null;
      let aimTarget = null;
      const fishingAim = () => {
        if (position !== aimPosition) {
          aimPosition = position;
          aimTarget = previewFishingTarget(position);
        }
        return aimTarget;
      };
      const startFishing = () => {
        if (blocked()) return;
        if (!fishing) {
          const rodId = getFishingRod();
          if (!rodId) {
            status.textContent = "You need an Oak Rod. Buy one at Port Haven before fishing.";
            return;
          }
          const target = fishingAim();
          if (!target) {
            status.textContent = "Move to a pond edge and face the water before casting.";
            return;
          }
          if (baitToggle.checked && getBaitCount() < 1) {
            status.textContent = "No basic bait available. Uncheck bait or obtain more.";
            return;
          }
          fishing = { phase: "casting", elapsed: 0, target, rodId, baited: baitToggle.checked };
          actionHeld = true;
          stage.dataset.fishingPhase = "casting";
          status.textContent = "Casting: hold Action (E) for a full cast, or release early.";
          return;
        }
        if (fishing.phase === "bite") {
          fishing.hookRequested = true;
          actionHeld = true;
        } else if (fishing.phase === "fight") actionHeld = true;
      };
      const releaseFishing = () => {
        actionHeld = false;
        if (selectedTool !== "rod" || fishing?.phase !== "casting") return;
        const castPower = Math.max(0.2, Math.min(1, fishing.elapsed / previewMap.fishing.castChargeMs));
        const target = previewFishingTarget(position, previewMap.fishing.maxCastDistance, castPower);
        if (!target) {
          cancelFishing();
          status.textContent = "Move to a pond edge and face the water before casting.";
          return;
        }
        const skill = getFishingSkillLevel();
        const species = (previewMap.fishing.pondSpecies[position.map] ?? [])
          .map((id) => [id, previewMap.fishing.species[id]]);
        const selected = selectFish(species, skill, fishing.rodId, fishing.baited);
        if (!selected) {
          fishing = null;
          stage.dataset.fishingPhase = "idle";
          status.textContent = "No fish are available here at your Fishing level.";
          return;
        }
        if (fishing.baited && !onConsumeBait()) {
          cancelFishing();
          updateBaitCount();
          status.textContent = "Bait was not available or could not be saved; cast cancelled.";
          return;
        }
        updateBaitCount();
        const [fishId, fish] = selected;
        const { rodId, baited } = fishing;
        const [minBiteDelay, maxBiteDelay] = fish.biteDelayMs;
        const biteDelayMs = (minBiteDelay + Math.random() * (maxBiteDelay - minBiteDelay)) * (1.2 - castPower * 0.2);
        fishing = {
          ...createFishingSession({
            fishId, biteDelayMs, hookWindowMs: fish.hookWindowMs, castPower,
            rodControl: previewMap.fishing.rodControl[rodId] ?? 0,
            assist: getFishingAssist(),
          }),
          target, fish,
        };
        stage.dataset.fishingPhase = "waiting";
        stage.dataset.fishingSpecies = fishId;
        stage.dataset.fishingRod = rodId;
        stage.dataset.fishingBaited = String(baited);
        status.textContent = "The line is out. Wait for a bite.";
      };
      startFishingAction = startFishing;
      releaseFishingAction = releaseFishing;
      let assetError = false;
      class PreviewScene extends Phaser.Scene {
        preload() {
          const base = import.meta.env.BASE_URL;
          this.load.on("loaderror", (file) => {
            assetError = true;
            onError(`World preview could not load ${file.key}. Close and try again.`);
          });
          this.load.image("ground", previewAssetUrl("grass", base));
          this.load.image("path", previewAssetUrl("path-edges", base));
          this.load.image("water", previewAssetUrl("water", base));
          this.load.image("shore", previewAssetUrl("shore", base));
          this.load.image("herb-world", previewAssetUrl("herb-pickup", base));
          this.load.image("minnow", `${base}items/minnow.png`);
          this.load.image("trout", `${base}items/trout.png`);
          this.load.image("forest-slime", `${base}sprites/slime_enemy.png`);
          this.load.spritesheet("fishingEffects", previewAssetUrl("fishing-effects", base), { frameWidth: 64, frameHeight: 64 });
          this.load.image("oak", previewAssetUrl("oak", base));
          this.load.image("pine", previewAssetUrl("pine", base));
          this.load.image("stump", previewAssetUrl("stump", base));
          for (const kind of ["oak", "pine"]) {
            for (const state of ["damaged-1", "damaged-2", "fall-1", "fall-2"]) {
              const key = `${kind}-${state}`;
              this.load.image(key, previewAssetUrl(key, base));
            }
          }
          for (const prop of ["tent", "campfire", "signpost", "flowers", "dummy", "chest"]) {
            this.load.image(prop, previewAssetUrl(prop, base));
          }
          this.load.image("combat-knight", `${base}sprites/knight_front.png`);
          this.load.image("combat-healer", `${base}sprites/white_healer_front.png`);
          this.load.image("combat-slime", `${base}sprites/slime_enemy.png`);
          this.load.image("combat-wolf", `${base}sprites/wolf_enemy.png`);
          this.load.spritesheet("walk", previewAssetUrl("knight-walk", base), { frameWidth: 64, frameHeight: 64 });
          this.load.spritesheet("idle", previewAssetUrl("knight-idle", base), { frameWidth: 64, frameHeight: 64 });
          this.load.spritesheet("forage", previewAssetUrl("knight-forage", base), { frameWidth: 64, frameHeight: 64 });
          this.load.spritesheet("fishing", previewAssetUrl("knight-fishing", base), { frameWidth: 96, frameHeight: 96 });
          this.load.spritesheet("practice", previewAssetUrl("knight-practice", base), { frameWidth: 96, frameHeight: 96 });
        }

        create() {
          if (assetError) { status.textContent = "Artwork failed to load. Close and try again."; return; }
          const walkImage = this.textures.get("walk").getSourceImage();
          const idleImage = this.textures.get("idle").getSourceImage();
          const forageImage = this.textures.get("forage").getSourceImage();
          const fishingImage = this.textures.get("fishing").getSourceImage();
          const fishingEffectsImage = this.textures.get("fishingEffects").getSourceImage();
          const actionImage = this.textures.get("practice").getSourceImage();
          stage.dataset.walkColumns = String(walkImage.width / 64);
          if (walkImage.width !== previewMap.walk.frames * 64 || walkImage.height !== 4 * 64 ||
              idleImage.width !== 4 * 64 || idleImage.height !== 4 * 64 ||
              forageImage.width !== 4 * 64 || forageImage.height !== 4 * 64 ||
              fishingImage.width !== 4 * 96 || fishingImage.height !== 4 * 96 ||
              fishingEffectsImage.width !== 4 * 64 || fishingEffectsImage.height !== 4 * 64 ||
              actionImage.width !== 6 * 96 || actionImage.height !== 8 * 96) {
            status.textContent = "Artwork layout is outdated. Close the preview and reload.";
            onError("World animation artwork does not match this build. Reload before continuing.");
            return;
          }
          this.scenery = [];
          this.campSprites = [];
          this.buildMarker = this.add.graphics().setDepth(100000);
          this.buildCheckKey = "";
          this.combatSprites = new Map();
          this.combatHealth = this.add.graphics().setDepth(100000);
          this.player = this.add.sprite(position.x, position.y, "walk", 0).setOrigin(0.5, 0.875);
          this.slime = this.add.image(0, 0, "forest-slime").setDisplaySize(35, 35).setOrigin(0.5, 0.85);
          this.slimeState = createRoamingSlime();
          this.encounterRetryAt = 0;
          this.walkDistance = 0;
          this.idleElapsed = 0;
          this.showMap();
          this.cameras.main.startFollow(this.player, true, 1, 1);
          this.cameras.main.roundPixels = true;
          this.action = null;
          this.contacts = { chop: 0, attack: 0, forage: 0 };
          this.impactArt = this.add.graphics();
          this.fishingArt = this.add.graphics().setDepth(-6);
          this.fishingEffect = this.add.sprite(0, 0, "fishingEffects")
            .setOrigin(0.5).setDisplaySize(48, 48).setDepth(-6).setVisible(false);
          this.fishingCatch = null;
          this.targetMarker = this.add.ellipse(0, 0, 72, 32).setStrokeStyle(2, 0xe7be68).setDepth(-6);
          cancelAction = () => {
            if (this.action) status.textContent = "Animation cancelled. Start another test when ready.";
            this.action = null;
            this.impact = null;
            this.impactArt.clear();
            for (const [node, target] of this.targets) restoreResourceVisual(node, target, position.map);
            this.showWalker(0);
            this.player.setDepth(position.y);
            stage.dataset.action = "idle";
            actionButton.setAttribute("aria-busy", "false");
          };
          stage.dataset.ready = "true";
          stage.dataset.action = "idle";
          stage.dataset.chopContacts = "0";
          stage.dataset.attackContacts = "0";
          stage.dataset.forageContacts = "0";
          stage.dataset.resourceHitsRemaining = "";
          stage.dataset.resourceDepleted = "false";
          stage.dataset.resourceVisual = "intact";
          stage.dataset.resourceTexture = "";
          stage.dataset.fishingPhase = "idle";
          stage.dataset.fishingTension = "";
          stage.dataset.fishingProgress = "";
          stage.dataset.tool = selectedTool;
          assistToggle.checked = getFishingAssist();
          status.textContent = "Choose a tool, move within reach of a resource, then use Action (E).";
        }

        showWalker(distance) {
          const row = { down: 0, left: 1, right: 2, up: 3 }[position.facing];
          const frame = reducedMotion.matches ? 0 : previewWalkFrame(distance);
          const size = 64 * walkScale[row];
          this.player.setTexture("walk", row * previewMap.walk.frames + frame)
            .setOrigin(0.5, 0.875).setDisplaySize(size, size).setAngle(0);
          stage.dataset.frame = String(frame);
          stage.dataset.spriteFrame = String(this.player.frame.name);
          stage.dataset.facing = position.facing;
          stage.dataset.motion = "walk";
        }

        showIdle() {
          const row = { down: 0, left: 1, right: 2, up: 3 }[position.facing];
          const sequence = [0, 1, 2, 3, 2, 1];
          const frame = reducedMotion.matches ? 0 : sequence[Math.floor(this.idleElapsed / 300) % sequence.length];
          this.player.setTexture("idle", row * 4 + frame)
            .setOrigin(0.5, 0.875).setDisplaySize(64, 64).setAngle(0);
          stage.dataset.frame = String(frame);
          stage.dataset.spriteFrame = String(this.player.frame.name);
          stage.dataset.facing = position.facing;
          stage.dataset.motion = "idle";
        }

        showFishing() {
          const row = { down: 0, left: 1, right: 2, up: 3 }[position.facing];
          const pose = !fishing ? 0
            : fishing.phase === "casting"
              ? Number(fishing.elapsed >= previewMap.fishing.castChargeMs / 2)
              : fishing.phase === "fight" ? 3 : 2;
          this.player.setTexture("fishing", row * 4 + pose)
            .setOrigin(0.5, 88 / 96).setDisplaySize(96, 96).setAngle(0);
          stage.dataset.fishingPose = String(pose);
          stage.dataset.motion = "fish";
        }

        showReward(reward) {
          if (!reward) return;
          const text = [...Object.entries(reward.items).map(([id, count]) => `+${count} ${itemName(id)}`),
            `+${reward.xp} ${itemName(reward.skill)} XP`].join("\n");
          stage.dataset.reward = text;
          const popup = this.add.text(position.x, position.y - 62, text, {
            fontFamily: "monospace", fontSize: "16px", color: "#fff6b0", backgroundColor: "#14251d",
            padding: { x: 5, y: 3 }, align: "center",
          }).setOrigin(0.5, 1).setDepth(100000);
          if (reducedMotion.matches) this.time.delayedCall(1800, () => popup.destroy());
          else this.tweens.add({ targets: popup, y: popup.y - 24, alpha: 0, duration: 1800, onComplete: () => popup.destroy() });
        }

        showMap() {
          for (const object of this.scenery) object.destroy();
          for (const { mask, graphics } of this.pondMasks ?? []) { mask.destroy(); graphics.destroy(); }
          this.scenery = [];
          this.pondMasks = [];
          this.waterTiles = [];
          this.targets = new Map();
          this.resourceLabels = new Map();
          this.resourceNodes = [];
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
              const makePondMask = (inset) => {
                const graphics = this.make.graphics({ x: 0, y: 0, add: false });
                graphics.fillStyle(0xffffff).fillPoints(previewPondContour(obstacle, inset), true);
                const mask = graphics.createGeometryMask();
                this.pondMasks.push({ mask, graphics });
                return mask;
              };
              const shore = this.add.tileSprite(x * tile, y * tile, w * tile, h * tile, "shore")
                .setOrigin(0).setDepth(-8).setMask(makePondMask(0));
              const water = this.add.tileSprite(x * tile, y * tile, w * tile, h * tile, "water")
                .setOrigin(0).setDepth(-7.9).setMask(makePondMask(previewWaterInset));
              this.waterTiles.push(water);
              this.scenery.push(shore, water);
            } else {
              const sprite = this.add.image((x + w / 2) * tile, (y + h) * tile, kind)
                .setOrigin(0.5, 1).setDepth((y + h) * tile);
              restoreResourceVisual(obstacle, sprite, position.map);
              this.scenery.push(sprite);
              this.targets.set(obstacle, sprite);
              const nodeStatus = previewResourceStatus(resources, position.map, obstacle);
              if (nodeStatus) this.resourceNodes.push(obstacle);
              if (obstacle.id?.startsWith("practice-")) {
                const label = this.add.text((x + w + 0.3) * tile, y * tile,
                  kind === "dummy" ? "Practice dummy" : "Practice tree", {
                    fontFamily: "monospace", fontSize: "13px", color: "#fff6d5", backgroundColor: "#14251d",
                    padding: { x: 4, y: 3 },
                  }).setDepth(height + 1).setVisible(!nodeStatus?.removed);
                this.scenery.push(label);
                this.resourceLabels.set(obstacle, label);
              }
            }
          }
          for (const node of map.foraging ?? []) {
            const sprite = this.add.image((node.x + 0.5) * tile, (node.y + 0.75) * tile, "herb-world")
              .setOrigin(0.5, 0.75).setDisplaySize(28, 28).setDepth((node.y + 1) * tile);
            restoreResourceVisual(node, sprite, position.map);
            this.scenery.push(sprite);
            this.targets.set(node, sprite);
            this.resourceNodes.push(node);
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
          this.showCamp();
          this.cameras.main.setBounds(0, 0, width, height);
          this.player.setPosition(position.x, position.y);
          this.cameras.main.centerOn(position.x, position.y);
          mapLabel.textContent = map.name;
          stage.dataset.map = position.map;
        }

        showCamp() {
          for (const sprite of this.campSprites) sprite.destroy();
          this.campSprites = [];
          this.buildCheckKey = "";
          stage.dataset.campCount = String(position.map === "camp" ? camp.length : 0);
          if (position.map !== "camp") return;
          for (const object of camp) {
            const def = campObjects[object.kind];
            this.campSprites.push(this.add.image((object.x + def.width / 2) * tile,
              (object.y + def.height) * tile, object.kind).setOrigin(0.5, 1).setDepth((object.y + def.height) * tile));
          }
        }

        update(_time, delta) {
          if (!this.player) return;
          const clearCombatVisuals = () => {
            for (const sprite of this.combatSprites?.values() ?? []) sprite.setVisible(false);
            this.combatHealth?.clear();
            this.player.setPosition(position.x, position.y).setVisible(true);
            stage.dataset.combatVisible = "false";
          };
          if (selectedTool !== "combat" || !combat) clearCombatVisuals();
          if (blocked()) { clearInput(); this.wasBlocked = true; return; }
          const now = Date.now();
          const slimeVisible = !combat && position.map === "forest" && now >= getEnemyReadyAt();
          if (slimeVisible) this.slimeState = advanceRoamingSlime(this.slimeState, delta, resources);
          const slime = this.slimeState;
          this.slime.setVisible(slimeVisible).setPosition(slime.x, slime.y).setDepth(slime.y);
          stage.dataset.slimeVisible = String(slimeVisible);
          stage.dataset.slimeX = String(slime.x);
          stage.dataset.slimeY = String(slime.y);
          if (slimeVisible && now >= this.encounterRetryAt && slimeContact(position, slime, getEnemyReadyAt(), now)) {
            this.encounterRetryAt = now + 2000;
            if (onEncounter(position)) {
              close();
              return;
            }
          }
          const regrown = pruneRegrownResources(resources, position.map);
          if (regrown !== resources) {
            resources = regrown;
            onResourceEvent(resources, null);
            for (const node of this.resourceNodes) {
              const status = previewResourceStatus(resources, position.map, node);
              if (!status?.depleted) {
                restoreResourceVisual(node, this.targets.get(node), position.map);
              }
            }
          }
          if (this.wasBlocked) {
            this.wasBlocked = false;
            if (!root.contains(document.activeElement)) root.querySelector(".preview-close").focus();
          }
          if (actionRequested) {
            const action = selectedTool === "build" || selectedTool === "combat" ? null : previewAction(position, selectedTool, resources);
            if (selectedTool === "combat") {
              if (!combat) {
                const map = previewMap.maps[position.map];
                combat = createRealTimeCombat(position, 0, {
                  left: 32, right: map.columns * tile - 32, top: 64, bottom: map.rows * tile - 8,
                });
                showCombatControls(true);
                combatPause.textContent = "P Pause";
                status.textContent = "Combat started. Move with WASD, Action attacks, Q uses Shield Bash.";
              } else if (combat.phase === "active") {
                // Action is handled by the combat update below.
              } else {
                combat = null;
                showCombatControls(false);
                clearCombatVisuals();
                status.textContent = "Combat cleared.";
              }
            } else if (selectedTool === "build") {
              const mode = buildMode.value;
              const moving = camp.find((object) => object.id === movingCampId);
              const target = campTarget(position, camp);
              if (position.map !== "camp") {
                status.textContent = "Build in the camp clearing.";
              } else if (mode === "move" && !moving) {
                if (target) {
                  movingCampId = target.id;
                  status.textContent = `Moving ${campObjects[target.kind].name}. Face a new space and use Action (E).`;
                } else status.textContent = "Face a nearby placed object to move it.";
              } else if (mode === "remove") {
                if (!target) status.textContent = "Face a nearby placed object to dismantle it.";
                else {
                  const result = removeCampObject(target, camp, getInventory());
                  if (result.error) status.textContent = result.error;
                  else if (onCampUpdate(result.objects, result.inventory)) {
                    camp = result.objects;
                    this.showCamp();
                    status.textContent = `${campObjects[target.kind].name} dismantled.${target.kind === "chest" ? "" : " Materials returned."}`;
                  } else status.textContent = "Could not save; nothing was changed.";
                }
              } else if (mode === "open") {
                if (target?.kind === "chest") openChest(target);
                else status.textContent = "Face a nearby chest to open it.";
              } else {
                const kind = moving?.kind ?? buildKind.value;
                const candidate = campCandidate(position, kind);
                const result = placeCampObject(position, candidate, camp, getInventory(), moving?.id ?? null);
                if (result.error) status.textContent = result.error;
                else if (onCampUpdate(result.objects, result.inventory)) {
                  camp = result.objects;
                  movingCampId = null;
                  this.showCamp();
                  status.textContent = `${campObjects[kind].name} ${moving ? "moved" : "placed"}.`;
                } else status.textContent = "Could not save; nothing was changed.";
              }
            } else if (this.action) {
              status.textContent = "Finish this swing, or select a tool to cancel it.";
            } else if (action) {
              clearInput();
              position = { ...position, facing: action.facing };
              onPosition(position);
              this.walkDistance = 0;
              this.action = { ...action, elapsed: 0 };
              stage.dataset.action = action.kind;
              actionButton.setAttribute("aria-busy", "true");
              status.textContent = `${action.label}: wind-up, contact, recovery.`;
            } else {
              status.textContent = `No ${selectedTool === "axe" ? "tree" : "dummy"} in range. Move closer; no hit occurred.`;
            }
          }
          const combatAttackRequested = actionRequested;
          actionRequested = false;
          if (selectedTool === "combat" && combat) {
            const combatInput = [...keys.values(), ...pointers.values()].reduce(
              (sum, [x, y]) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 });
            advanceRealTimeCombat(combat, {
              x: combatInput.x,
              y: combatInput.y,
              attack: combatAttackRequested,
              ability: combatAbilityRequested,
              dodge: combatDodgeRequested,
            }, Math.min(delta, 100));
            combatAbilityRequested = false;
            combatDodgeRequested = false;
            if (!this.combatSprites) this.combatSprites = new Map();
            const renderUnit = (unit, texture, size = 64) => {
              let sprite = this.combatSprites.get(unit.id);
              if (!sprite) {
                sprite = this.add.image(unit.x, unit.y, texture).setOrigin(0.5, 0.875).setDepth(unit.y);
                this.combatSprites.set(unit.id, sprite);
              }
              sprite.setTexture(texture).setPosition(unit.x, unit.y).setDisplaySize(size, size)
                .setFlipX(unit.facing < 0).setDepth(unit.y).setVisible(unit.hp > 0);
              if (unit.action === "attack" || unit.action === "ability") sprite.setTint(0xffe39a);
              else if (unit.action === "heal") sprite.setTint(0x91dfff);
              else sprite.clearTint();
            };
            this.player.setPosition(combat.player.x, combat.player.y).setVisible(false);
            renderUnit(combat.player, "combat-knight", 64);
            renderUnit(combat.companion, "combat-healer", 64);
            renderUnit(combat.enemies[0], "combat-slime", 56);
            renderUnit(combat.enemies[1], "combat-wolf", 64);
            this.combatHealth.clear().setDepth(100001);
            for (const unit of [combat.player, combat.companion, ...combat.enemies]) {
              if (unit.hp <= 0) continue;
              const width = 50;
              this.combatHealth.fillStyle(0x20243b, 1).fillRect(unit.x - width / 2, unit.y - 62, width, 6);
              this.combatHealth.fillStyle(unit.id === "healer" ? 0x70b8ff : unit.hp === unit.maxHp ? 0x78d68b : 0xe4bd5d, 1)
                .fillRect(unit.x - width / 2, unit.y - 62, width * unit.hp / unit.maxHp, 6);
            }
            stage.dataset.combatPhase = combat.phase;
            stage.dataset.combatVisible = "true";
            stage.dataset.combatPlayerX = combat.player.x.toFixed(2);
            stage.dataset.combatPlayerY = combat.player.y.toFixed(2);
            stage.dataset.combatPlayerAction = combat.player.action;
            stage.dataset.cameraX = this.cameras.main.scrollX.toFixed(2);
            stage.dataset.cameraY = this.cameras.main.scrollY.toFixed(2);
            stage.dataset.combatPaused = String(combat.paused);
            stage.dataset.combatPlayerHp = `${combat.player.hp}/${combat.player.maxHp}`;
            stage.dataset.combatHealerHp = `${combat.companion.hp}/${combat.companion.maxHp}`;
            stage.dataset.combatEnemyHp = combat.enemies.map((enemy) => `${enemy.hp}/${enemy.maxHp}`).join(",");
            if (combat.phase === "victory") status.textContent = "Combat won. The camp is safe for now.";
            if (combat.phase === "defeat") status.textContent = "The party was defeated. Combat ended; no save penalty is applied.";
            if (combat.phase !== "active") combatPause.textContent = "Closed";
            return;
          }
          if (fishing?.phase === "casting") {
            if (actionHeld) fishing.elapsed = Math.min(previewMap.fishing.castChargeMs, fishing.elapsed + Math.min(delta, 100));
            stage.dataset.fishingCharge = String(fishing.elapsed / previewMap.fishing.castChargeMs);
            if (fishing.elapsed >= previewMap.fishing.castChargeMs) releaseFishing();
          } else if (fishing) {
            const result = advanceFishing(fishing, Math.min(delta, 100), {
              hook: fishing.hookRequested, reel: actionHeld,
            }, fishing.fish);
            fishing = { ...result.session, hookRequested: false };
            for (const event of result.events) {
              if (event === "bite") status.textContent = "A bite! Press Action (E) to hook the fish.";
              if (event === "hooked") status.textContent = `Hooked a ${fishing.fish.name}! Hold Action (E) to reel; release to ease tension.`;
              if (event === "lost") {
                status.textContent = "The fish got away. Cast again when ready.";
                stage.dataset.fishingPhase = "lost";
                fishing = null;
                actionHeld = false;
              }
              if (event === "caught") {
                const { fish } = fishing;
                this.fishingCatch = { target: fishing.target, elapsed: 0 };
                const reward = { items: { [fish.item]: 1 }, skill: "fishing", xp: fish.xp };
                onResourceEvent(resources, reward);
                this.showReward(reward);
                status.textContent = `Caught a ${fish.name}!`;
                stage.dataset.fishingPhase = "caught";
                fishing = null;
                actionHeld = false;
              }
            }
            if (fishing) {
              tensionMeter.hidden = fishing.phase !== "fight";
              catchMeter.hidden = fishing.phase !== "fight";
              tensionMeter.value = fishing.tension;
              tensionMeter.setAttribute("aria-valuetext", `${Math.round(fishing.tension * 100)} percent`);
              catchMeter.value = fishing.progress;
              stage.dataset.fishingPhase = fishing.phase;
              stage.dataset.fishingTension = fishing.tension.toFixed(3);
              stage.dataset.fishingProgress = fishing.progress.toFixed(3);
            } else {
              tensionMeter.hidden = true;
              catchMeter.hidden = true;
            }
          }
          const input = fishing ? { x: 0, y: 0 } : [...keys.values(), ...pointers.values()].reduce(
            (sum, [x, y]) => ({ x: sum.x + x, y: sum.y + y }), { x: 0, y: 0 });
          if (this.action === null) {
            let next = movePreview(position, input, delta, resources, camp);
            const distance = Math.hypot(next.x - position.x, next.y - position.y);
            const previousMap = position.map;
            next = transitionPreview(next, resources, camp);
            if (next !== position) { position = next; onPosition(position); }
            if (position.map !== previousMap) {
              this.showMap();
              onCheckpoint();
            }
            this.walkDistance = distance ? this.walkDistance + distance : 0;
            if (distance) {
              this.idleElapsed = 0;
              this.showWalker(this.walkDistance);
            } else {
              this.idleElapsed += Math.min(delta, 100);
              this.showIdle();
            }
            stage.dataset.action = "idle";
          } else {
            const { kind, label, target, clip, elapsed } = this.action;
            const step = advancePreviewAction(elapsed, Math.min(delta, 100), clip);
            const frame = reducedMotion.matches ? 0 : clip.sequence[step.frame];
            if (kind === "forage") {
              const row = { down: 0, left: 1, right: 2, up: 3 }[position.facing];
              this.player.setTexture("forage", row * clip.frames + frame)
                .setOrigin(0.5, 0.875).setDisplaySize(64 * forageScale, 64 * forageScale).setAngle(0);
            } else {
              this.player.setTexture("practice", clip.row * 6 + frame).setDisplaySize(96, 96);
              // Both atlases share the same world foot position despite different cell sizes.
              this.player.setOrigin(0.5, 80 / 96);
            }
            stage.dataset.frame = String(frame);
            stage.dataset.spriteFrame = String(this.player.frame.name);
            stage.dataset.facing = position.facing;
            stage.dataset.motion = kind;
            this.action.elapsed = step.elapsed;
            for (const event of step.events) {
              this.contacts[kind]++;
              stage.dataset[`${kind}Contacts`] = String(this.contacts[kind]);
              const resourceHit = hitPreviewResource(resources, position.map, target);
              if (resourceHit.accepted) {
                resources = resourceHit.resources;
                onResourceEvent(resources, resourceHit.reward);
                this.showReward(resourceHit.reward);
                updateBaitCount();
                const sprite = this.targets.get(target);
                if (!resourceHit.status.depleted || resourceHit.status.removed) restoreResourceVisual(target, sprite, position.map);
                if (resourceHit.status.removed) this.resourceLabels.get(target)?.setVisible(false);
                const felling = resourceHit.status.depleted && !resourceHit.status.removed &&
                  (target.kind === "oak" || target.kind === "pine");
                this.impact = { kind, target: sprite, node: target, elapsed: 0, felling };
                const remaining = resourceHit.status.hitsRemaining;
                stage.dataset.resourceHitsRemaining = String(remaining);
                stage.dataset.resourceDepleted = String(resourceHit.status.depleted);
                stage.dataset.resourceVisual = resourceHit.status.removed ? "removed" : target.kind === "herb" ? "picked"
                  : resourceHit.status.depleted ? "stump" : `damaged-${remaining}`;
                status.textContent = resourceHit.status.removed
                  ? `${label}: stump removed. This tree will not regrow.`
                  : target.kind === "herb"
                  ? `${label}: picked 1 herb. This patch regrows in 10 minutes.`
                  : remaining
                    ? `${label}: collected 1 log. ${remaining} chop${remaining === 1 ? "" : "s"} remain.`
                    : `${label}: collected 1 log. The tree regrows in 10 minutes; chop the stump to remove it.`;
              } else {
                this.impact = { kind, target: this.targets.get(target), elapsed: 0 };
                status.textContent = `${label} ${event} (${this.contacts[kind]}).`;
              }
            }
            if (step.done) {
              this.action = null;
              stage.dataset.action = "idle";
              actionButton.setAttribute("aria-busy", "false");
              this.showWalker(0);
            }
          }
          if (this.action === null && selectedTool === "rod" && getFishingRod() &&
              (fishing || stage.dataset.motion !== "walk")) {
            this.showFishing();
          } else if (selectedTool !== "rod") {
            stage.dataset.fishingPose = "";
          }
          if (this.impact) {
            const impact = this.impact;
            impact.elapsed += Math.min(delta, 100);
            if (impact.felling) {
              const texture = reducedMotion.matches ? "stump"
                : `${impact.node.kind}-fall-${impact.elapsed < 120 ? 1 : 2}`;
              impact.target.setTexture(texture).clearTint();
              if (stage.dataset.resourceTexture !== texture) stage.dataset.resourceTexture = texture;
            } else {
              impact.target.setTint(impact.kind === "forage" ? 0xa8e278 : impact.kind === "chop" ? 0xe6b671 : 0xffd5a5);
            }
            this.impactArt.clear().setDepth(Math.max(position.y, impact.target.depth) + 2);
            if (!reducedMotion.matches) {
              const progress = Math.min(1, impact.elapsed / 240);
              this.impactArt.fillStyle(impact.kind === "forage" ? 0x91cf65 : impact.kind === "chop" ? 0xc89252 : 0xf6d580, 1 - progress);
              for (let i = 0; i < 5; i++) {
                this.impactArt.fillRect(impact.target.x + (i - 2) * 12 * progress,
                  impact.target.y - 20 - (24 + i * 4) * Math.sin(progress * Math.PI), 3, 3);
              }
            }
            if (impact.elapsed >= 240) {
              if (impact.felling) impact.target.setTexture("stump").setRotation(0);
              else if (impact.node?.kind === "herb") impact.target.setVisible(false).clearTint();
              else if (impact.node) restoreResourceVisual(impact.node, impact.target, position.map);
              else impact.target.clearTint();
              stage.dataset.resourceTexture = impact.target.texture.key;
              this.impactArt.clear();
              this.impact = null;
            }
          }
          const target = this.action?.target ?? (selectedTool === "rod" || selectedTool === "build" || selectedTool === "combat" ? null : previewTarget(position, selectedTool, resources));
          const targetSprite = target ? this.targets.get(target) : null;
          this.targetMarker.setVisible(Boolean(targetSprite));
          if (targetSprite) this.targetMarker.setPosition(targetSprite.x, targetSprite.y - 12);
          const targetState = target && previewResourceStatus(resources, position.map, target);
          const targetName = targetState?.depleted ? "stump" : target?.kind === "herb" ? "herb patch" : target?.kind;
          const targetDescription = { axe: "a tree", sword: "the practice dummy", forage: "an herb patch", rod: "a pond shore" }[selectedTool];
          const moving = camp.find((object) => object.id === movingCampId);
          const buildTarget = selectedTool === "build" ? campTarget(position, camp) : null;
          let buildHint = "";
          this.buildMarker.clear();
          if (selectedTool === "build" && position.map === "camp") {
            const placing = buildMode.value === "place" || (buildMode.value === "move" && moving);
            if (placing) {
              const kind = moving?.kind ?? buildKind.value;
              const candidate = campCandidate(position, kind);
              const radius = previewMap.radius;
              const playerBounds = [position.x - radius, position.x + radius, position.y - radius, position.y + radius]
                .map((coordinate) => Math.floor(coordinate / tile)).join(",");
              const inventory = getInventory();
              const materials = Object.keys(campObjects[kind].cost).map((id) => inventory[id] ?? 0).join(",");
              const key = `${candidate.x},${candidate.y},${kind},${movingCampId},${playerBounds},${materials}`;
              if (key !== this.buildCheckKey) {
                this.buildCheckKey = key;
                this.buildError = campPlacementError(position, candidate, camp, inventory, moving?.id ?? null);
              }
              const def = campObjects[kind];
              this.buildMarker.lineStyle(3, this.buildError ? 0xf05a5a : 0x8feb87, 0.9)
                .strokeRect(candidate.x * tile, candidate.y * tile, def.width * tile, def.height * tile);
              buildHint = this.buildError ?? `Ready to ${moving ? "move" : "place"} ${def.name}. Use Action (E).`;
              stage.dataset.buildValid = String(!this.buildError);
            } else {
              buildHint = buildTarget
                ? `${campObjects[buildTarget.kind].name} in range. Use Action (E) to ${buildMode.value}.`
                : `Face a nearby placed object to ${buildMode.value}.`;
              stage.dataset.buildValid = "";
            }
          } else {
            stage.dataset.buildValid = "";
            if (selectedTool === "build") buildHint = "Build in the camp clearing.";
          }
          const hint = selectedTool === "combat"
            ? combat
              ? combat.paused ? "Combat paused. Press P or Resume." : "Combat active. WASD move, Action attacks, Q Shield Bash, X dodge."
              : "Combat vertical slice. Use Action (E) to start."
            : selectedTool === "build" ? buildHint : selectedTool === "rod"
            ? `Rod: ${fishingAim() ? "water ahead. Hold Action (E) to cast; release early for less distance." : "face toward water from a pond shore to cast."}`
            : target ? targetState?.depleted
              ? "Axe: stump in range. Use Action (E) to remove it permanently."
              : `${previewMap.tools[selectedTool].label}: ${targetName} in range. Use Action (E).`
              : `${previewMap.tools[selectedTool].label}: move close to ${targetDescription}.`;
          if (targetHint.textContent !== hint) targetHint.textContent = hint;
          this.fishingArt.clear();
          this.fishingEffect.setVisible(false);
          if (this.fishingCatch) {
            this.fishingCatch.elapsed += Math.min(delta, 100);
            if (this.fishingCatch.elapsed >= 600) this.fishingCatch = null;
          }
          if (fishing?.target && fishing.phase !== "casting") {
            this.fishingArt.lineStyle(2, 0xf2e5ad, 0.9).beginPath()
              .moveTo(position.x, position.y - 24).lineTo(fishing.target.x, fishing.target.y).strokePath();
            const effectRow = fishing.phase === "bite" ? 1 : fishing.phase === "fight" ? 2 : 0;
            const effectElapsed = fishing.phase === "fight" ? fishing.fightElapsed : fishing.elapsed;
            const effectFrame = effectRow * 4 + (reducedMotion.matches ? 0 : Math.floor(effectElapsed / 150) % 4);
            stage.dataset.fishingEffect = String(effectFrame);
            this.fishingEffect.setFrame(effectFrame)
              .setPosition(fishing.target.x, fishing.target.y).setVisible(true);
            stage.dataset.fishingTargetX = String(fishing.target.x);
            stage.dataset.fishingTargetY = String(fishing.target.y);
          } else if (this.fishingCatch) {
            const effectFrame = 12 + (reducedMotion.matches ? 0 : Math.floor(this.fishingCatch.elapsed / 150) % 4);
            stage.dataset.fishingEffect = String(effectFrame);
            this.fishingEffect.setFrame(effectFrame)
              .setPosition(this.fishingCatch.target.x, this.fishingCatch.target.y).setVisible(true);
          } else {
            stage.dataset.fishingEffect = "";
          }
          // Keep the accepted swing visible in front of its target, then restore normal world sorting.
          const depth = this.action ? Math.max(position.y, targetSprite.depth + 1) : position.y;
          this.player.setPosition(position.x, position.y).setDepth(depth);
          stage.dataset.playerDepth = String(this.player.depth);
          stage.dataset.targetDepth = targetSprite ? String(targetSprite.depth) : "";
          stage.dataset.target = target?.id ?? target?.kind ?? "";
          stage.dataset.targetTexture = targetSprite?.texture.key ?? "";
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
