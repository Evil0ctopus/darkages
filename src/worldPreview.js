import definition from "../data/world-preview.json";

export const previewMap = definition;
export const previewSpawn = () => ({ map: definition.start, ...definition.maps[definition.start].spawn });
const directions = ["down", "left", "right", "up"];
const mapFor = (id) => Object.hasOwn(definition.maps, id) ? definition.maps[id] : null;

export function canStand(x, y, map = definition.maps[definition.start]) {
  const { tileSize: tile, radius } = definition;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < radius || y < radius ||
      x > map.columns * tile - radius || y > map.rows * tile - radius) return false;
  return !map.obstacles.some((o) => x + radius > o.x * tile && x - radius < (o.x + o.width) * tile &&
    y + radius > o.y * tile && y - radius < (o.y + o.height) * tile);
}

export function previewPosition(saved) {
  const map = mapFor(saved?.map);
  const valid = map && directions.includes(saved.facing) && canStand(saved.x, saved.y, map);
  return {
    position: valid ? { map: saved.map, x: saved.x, y: saved.y, facing: saved.facing } : previewSpawn(),
    recovered: saved != null && !valid,
  };
}

export function movePreview(position, input, deltaMs) {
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
    if (canStand(x + dx, y, map)) x += dx;
    if (canStand(x, y + dy, map)) y += dy;
  }
  const facing = Math.abs(input.x) > Math.abs(input.y)
    ? input.x < 0 ? "left" : "right"
    : input.y < 0 ? "up" : "down";
  return { ...position, x, y, facing };
}

export function transitionPreview(position) {
  const map = mapFor(position.map);
  if (!map) throw new Error(`Unknown world map: ${position.map}`);
  const tile = definition.tileSize;
  const exit = map.exits.find((e) => position.x >= e.x * tile && position.x < (e.x + e.width) * tile &&
    position.y >= e.y * tile && position.y < (e.y + e.height) * tile);
  if (!exit) return position;
  const destination = mapFor(exit.to);
  if (!destination || !directions.includes(exit.arrival.facing) || !canStand(exit.arrival.x, exit.arrival.y, destination)) {
    throw new Error(`Invalid world exit from ${position.map} to ${exit.to}`);
  }
  return { map: exit.to, ...exit.arrival };
}

export function previewPractice(kind) {
  if (!Object.hasOwn(definition.practice, kind)) throw new Error(`Unknown practice test: ${kind}`);
  const test = definition.practice[kind];
  const map = mapFor(test.position.map);
  const target = test.target ? map.obstacles.find((obstacle) => obstacle.id === test.target) : null;
  if (previewPosition(test.position).recovered || (test.target && !target)) {
    throw new Error(`Invalid practice station: ${kind}`);
  }
  return { ...test, position: { ...test.position }, target };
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
