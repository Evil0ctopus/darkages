import definition from "../data/world-preview.json";
import artVersions from "../data/world-art.json";
import campDefinitions from "../data/camp.json";

export const previewMap = definition;
export const previewSpawn = () => ({ map: definition.start, ...definition.maps[definition.start].spawn });
const directions = ["down", "left", "right", "up"];
const mapFor = (id) => Object.hasOwn(definition.maps, id) ? definition.maps[id] : null;
const pondContours = new WeakMap();
export const previewWaterInset = 12;

export function previewPondContour(pond, inset = 0) {
  const tile = definition.tileSize;
  const { x, y, width, height } = pond;
  return Array.from({ length: 96 }, (_, index) => {
    const angle = index * Math.PI * 2 / 96;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const contour = 0.95 + 0.025 * Math.sin(3 * angle + 0.7) + 0.02 * Math.sin(7 * angle);
    return {
      x: (x + width / 2) * tile + (width * tile / 2 - inset) * Math.sign(cos) * Math.abs(cos) ** 0.65 * contour,
      y: (y + height / 2) * tile + (height * tile / 2 - inset) * Math.sign(sin) * Math.abs(sin) ** 0.65 * contour,
    };
  });
}

function touchesPond(x, y, radius, pond, inset = 0) {
  if (!pondContours.has(pond)) pondContours.set(pond, new Map());
  const contours = pondContours.get(pond);
  if (!contours.has(inset)) contours.set(inset, previewPondContour(pond, inset));
  const points = contours.get(inset);
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[j], b = points[i];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    const dx = b.x - a.x, dy = b.y - a.y;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy)));
    if (Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)) < radius) return true;
  }
  return inside;
}

export function canStand(x, y, map = definition.maps[definition.start], resources, mapId = definition.start, camp = []) {
  const { tileSize: tile, radius } = definition;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < radius || y < radius ||
      x > map.columns * tile - radius || y > map.rows * tile - radius) return false;
  const obstacles = mapId === "camp"
    ? [...map.obstacles, ...camp.map((object) => ({ ...object, ...campDefinitions[object.kind] }))]
    : map.obstacles;
  return !obstacles.some((o) => !previewResourceStatus(resources, mapId, o)?.removed &&
    x + radius > o.x * tile && x - radius < (o.x + o.width) * tile &&
    y + radius > o.y * tile && y - radius < (o.y + o.height) * tile &&
    (o.kind !== "pond" || touchesPond(x, y, radius, o)));
}

export function previewPosition(saved, resources, camp) {
  const map = mapFor(saved?.map);
  const valid = map && directions.includes(saved.facing) && canStand(saved.x, saved.y, map, resources, saved.map, camp);
  return {
    position: valid ? { map: saved.map, x: saved.x, y: saved.y, facing: saved.facing } : previewSpawn(),
    recovered: saved != null && !valid,
  };
}

export function validPreviewResources(resources) {
  if (resources == null) return true;
  if (typeof resources !== "object" || Array.isArray(resources)) return false;
  return Object.entries(resources).every(([mapId, nodes]) => {
    const map = mapFor(mapId);
    if (!map || !nodes || typeof nodes !== "object" || Array.isArray(nodes)) return false;
    const nodeKinds = new Map([...map.obstacles, ...(map.foraging ?? [])].filter((node) => previewMap.resources[node.kind])
      .map((node) => [resourceId(node), node.kind]));
    return Object.entries(nodes).every(([id, node]) => {
      const kind = nodeKinds.get(id);
      const maxHits = previewMap.resources[kind]?.maxHits;
      return maxHits && node && typeof node === "object" && Number.isInteger(node.hitsRemaining) &&
        node.hitsRemaining >= 0 && node.hitsRemaining <= maxHits &&
        Number.isFinite(node.regrowsAt) && node.regrowsAt >= 0 &&
        (node.removed === true
          ? previewMap.resources[kind]?.removableStump && node.hitsRemaining === 0 && node.regrowsAt === 0
          : node.removed === undefined &&
            (node.hitsRemaining === 0 ? node.regrowsAt > 0 : node.regrowsAt === 0));
    });
  });
}

function resourceId(node) {
  return node.id ?? `${node.kind}:${node.x}:${node.y}`;
}

export function previewResourceStatus(resources, mapId, node, now = Date.now()) {
  const definition = previewMap.resources[node.kind];
  if (!definition) return null;
  const saved = resources?.[mapId]?.[resourceId(node)];
  if (!saved) return { hitsRemaining: definition.maxHits, regrowsAt: 0, depleted: false };
  if (!saved.removed && saved.hitsRemaining === 0 && saved.regrowsAt <= now) {
    return { hitsRemaining: definition.maxHits, regrowsAt: 0, depleted: false };
  }
  return { ...saved, depleted: saved.hitsRemaining === 0 };
}

export function hitPreviewResource(resources, mapId, node, now = Date.now(), random = Math.random) {
  const definition = previewMap.resources[node.kind];
  const status = previewResourceStatus(resources, mapId, node, now);
  if (!definition || !status || status.removed) return { accepted: false, resources };
  if (status.depleted) {
    if (!definition.removableStump) return { accepted: false, resources };
    const updated = { hitsRemaining: 0, regrowsAt: 0, removed: true };
    return {
      accepted: true,
      resources: { ...(resources ?? {}), [mapId]: { ...(resources?.[mapId] ?? {}), [resourceId(node)]: updated } },
      status: { ...updated, depleted: true },
      reward: null,
    };
  }
  const hitsRemaining = status.hitsRemaining - 1;
  const nodeResources = { ...(resources?.[mapId] ?? {}) };
  const updated = { hitsRemaining, regrowsAt: hitsRemaining === 0 ? now + definition.regrowMs : 0 };
  nodeResources[resourceId(node)] = updated;
  const items = { ...definition.drops };
  if (definition.bonusDrop && random() < definition.bonusDrop.chance) {
    const item = definition.bonusDrop.item;
    items[item] = (items[item] ?? 0) + 1;
  }
  return {
    accepted: true,
    resources: { ...(resources ?? {}), [mapId]: nodeResources },
    status: { ...updated, depleted: hitsRemaining === 0 },
    reward: { items, skill: definition.skill, xp: definition.xp },
  };
}

export function pruneRegrownResources(resources, mapId, now = Date.now()) {
  const nodes = resources?.[mapId];
  if (!nodes) return resources ?? {};
  const nextNodes = Object.fromEntries(Object.entries(nodes).filter(([, node]) =>
    node.removed || node.hitsRemaining > 0 || node.regrowsAt > now));
  if (Object.keys(nextNodes).length === Object.keys(nodes).length) return resources;
  const next = { ...(resources ?? {}) };
  if (Object.keys(nextNodes).length) next[mapId] = nextNodes;
  else delete next[mapId];
  return next;
}

export function movePreview(position, input, deltaMs, resources, camp) {
  const map = mapFor(position.map);
  if (!map) throw new Error(`Unknown world map: ${position.map}`);
  const length = Math.hypot(input.x, input.y);
  if (!length || !Number.isFinite(deltaMs) || deltaMs <= 0) return position;
  // Substeps prevent crossing thin colliders; long background gaps never fast-forward movement.
  const distance = definition.speed * Math.min(deltaMs, 100) / 1000;
  const steps = Math.ceil(distance / (definition.radius / 2));
  const dx = input.x / length * distance / steps;
  const dy = input.y / length * distance / steps;
  let { x, y } = position;
  for (let i = 0; i < steps; i++) {
    if (canStand(x + dx, y, map, resources, position.map, camp)) x += dx;
    if (canStand(x, y + dy, map, resources, position.map, camp)) y += dy;
  }
  const facing = Math.abs(input.x) > Math.abs(input.y)
    ? input.x < 0 ? "left" : "right"
    : input.y < 0 ? "up" : "down";
  return { ...position, x, y, facing };
}

export function transitionPreview(position, resources, camp) {
  const map = mapFor(position.map);
  if (!map) throw new Error(`Unknown world map: ${position.map}`);
  const tile = definition.tileSize;
  const exit = map.exits.find((e) => position.x >= e.x * tile && position.x < (e.x + e.width) * tile &&
    position.y >= e.y * tile && position.y < (e.y + e.height) * tile);
  if (!exit) return position;
  const destination = mapFor(exit.to);
  if (!destination || !directions.includes(exit.arrival.facing) ||
      !canStand(exit.arrival.x, exit.arrival.y, destination, resources, exit.to, camp)) {
    throw new Error(`Invalid world exit from ${position.map} to ${exit.to}`);
  }
  return { map: exit.to, ...exit.arrival };
}

export function previewTarget(position, toolId, resources, now = Date.now()) {
  if (!Object.hasOwn(definition.tools, toolId)) throw new Error(`Unknown preview tool: ${toolId}`);
  const map = mapFor(position.map);
  if (!map) throw new Error(`Unknown world map: ${position.map}`);
  const tool = definition.tools[toolId];
  const tile = definition.tileSize;
  let nearest = null;
  let nearestDistance = Infinity;
  for (const obstacle of [...map.obstacles, ...(map.foraging ?? [])]) {
    if (!tool.targets.includes(obstacle.kind)) continue;
    if (previewMap.resources[obstacle.kind]) {
      const state = previewResourceStatus(resources, position.map, obstacle, now);
      if (state.removed || (state.depleted && (toolId !== "axe" || !previewMap.resources[obstacle.kind].removableStump))) continue;
    }
    const width = obstacle.width ?? 1;
    const height = obstacle.height ?? 1;
    const dx = Math.max(obstacle.x * tile - position.x, 0, position.x - (obstacle.x + width) * tile);
    const dy = Math.max(obstacle.y * tile - position.y, 0, position.y - (obstacle.y + height) * tile);
    const distance = Math.hypot(dx, dy);
    if (distance <= tool.range && distance < nearestDistance) {
      nearest = obstacle;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function previewFishingTarget(position, maxDistance = definition.fishing.maxCastDistance, castPower = 0.5) {
  const map = mapFor(position.map);
  if (!map) throw new Error(`Unknown world map: ${position.map}`);
  const direction = {
    down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1],
  }[position.facing];
  if (!direction) return null;
  const ponds = map.obstacles.filter((obstacle) => obstacle.kind === "pond");
  const candidates = [];
  for (let distance = definition.radius; distance <= maxDistance; distance += 4) {
    const x = position.x + direction[0] * distance;
    const y = position.y + direction[1] * distance;
    const pond = ponds.find((candidate) => touchesPond(x, y, 0, candidate, previewWaterInset + 20));
    if (pond) candidates.push({ pond, x, y, distance });
    else if (candidates.length) break;
  }
  if (!candidates.length) return null;
  const power = Math.max(0, Math.min(1, castPower));
  return candidates[Math.round((candidates.length - 1) * (0.25 + power * 0.5))];
}

export function previewAction(position, toolId, resources, now = Date.now()) {
  const target = previewTarget(position, toolId, resources, now);
  if (!target) return null;
  const tool = definition.tools[toolId];
  const dx = (target.x + target.width / 2) * definition.tileSize - position.x;
  const dy = (target.y + target.height / 2) * definition.tileSize - position.y;
  const facing = Math.abs(dx) > Math.abs(dy) ? dx < 0 ? "left" : "right" : dy < 0 ? "up" : "down";
  return {
    kind: tool.action, label: tool.label, target, facing,
    clip: { ...tool.clip, row: tool.clip.row + directions.indexOf(facing), sequence: tool.clip.sequences[facing] },
  };
}

export function previewAssetUrl(name, base) {
  if (!Object.hasOwn(artVersions, name)) throw new Error(`Unknown world artwork: ${name}`);
  return `${base}world/${name}.png?v=${artVersions[name]}`;
}

export function previewWalkFrame(distance) {
  return Math.floor(distance / (definition.walk.stride / definition.walk.frames)) % definition.walk.frames;
}

export function previewPaths(map) {
  const occupied = (x, y) => map.paths.some((path) =>
    x >= path.x && x < path.x + path.width && y >= path.y && y < path.y + path.height);
  return Array.from({ length: map.rows }, (_, y) =>
    Array.from({ length: map.columns }, (_, x) => {
      if (!occupied(x, y)) return -1;
      return [[0, -1], [1, 0], [0, 1], [-1, 0]].reduce(
        (mask, [dx, dy], index) => mask | (occupied(x + dx, y + dy) ? 0 : 1 << index), 0);
    }));
}

// Each action owns its elapsed time. Discarding it cancels all remaining events.
export function advancePreviewAction(elapsed, deltaMs, clip = definition.actionProbe) {
  const next = Math.min(clip.frames * clip.frameMs, elapsed + Math.max(0, deltaMs));
  return {
    elapsed: next,
    frame: Math.min(clip.frames - 1, Math.floor(next / clip.frameMs)),
    done: next >= clip.frames * clip.frameMs,
    events: clip.events.filter((event) => elapsed < event.frame * clip.frameMs && next >= event.frame * clip.frameMs)
      .map((event) => event.name),
  };
}
