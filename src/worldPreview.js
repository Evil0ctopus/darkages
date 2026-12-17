import definition from "../data/world-preview.json";

export const previewMap = definition;
export const previewSpawn = () => ({ map: definition.id, ...definition.spawn });
const directions = ["down", "left", "right", "up"];

export function canStand(x, y, map = definition) {
  const { tileSize: tile, radius } = map;
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < radius || y < radius ||
      x > map.columns * tile - radius || y > map.rows * tile - radius) return false;
  return !map.obstacles.some((o) => x + radius > o.x * tile && x - radius < (o.x + o.width) * tile &&
    y + radius > o.y * tile && y - radius < (o.y + o.height) * tile);
}

export function previewPosition(saved) {
  const valid = saved?.map === definition.id && directions.includes(saved.facing) && canStand(saved.x, saved.y);
  return {
    position: valid ? { map: saved.map, x: saved.x, y: saved.y, facing: saved.facing } : previewSpawn(),
    recovered: saved != null && !valid,
  };
}

export function movePreview(position, input, deltaMs, map = definition) {
  const length = Math.hypot(input.x, input.y);
  if (!length || !Number.isFinite(deltaMs) || deltaMs <= 0) return position;
  // Substeps prevent crossing thin colliders; long background gaps never fast-forward movement.
  const distance = map.speed * Math.min(deltaMs, 100) / 1000;
  const steps = Math.ceil(distance / (map.radius / 2));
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
