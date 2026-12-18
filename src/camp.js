import definitions from "../data/camp.json";
import { previewMap } from "./worldPreview.js";

export const campObjects = definitions;
const map = previewMap.maps.camp;
const tile = previewMap.tileSize;
const overlaps = (a, b) => a.x < b.x + b.width && a.x + a.width > b.x &&
  a.y < b.y + b.height && a.y + a.height > b.y;
const footprint = (object) => ({ x: object.x, y: object.y, ...definitions[object.kind] });
const validItemId = (id) => typeof id === "string" && /^[a-z0-9_]+$/.test(id) &&
  !["__proto__", "constructor", "prototype"].includes(id);
const validChestName = (name) => typeof name === "string" && name.length <= 40 && name.trim() === name && name.length > 0;
const validChestItems = (items) => !!items && typeof items === "object" && !Array.isArray(items) &&
  Object.entries(items).every(([id, count]) => validItemId(id) && Number.isSafeInteger(count) && count > 0);

function accessible(objects, position) {
  const blocked = [...map.obstacles, ...objects.map(footprint)];
  const start = position?.map === "camp" ? position : map.spawn;
  const sx = Math.floor(start.x / tile), sy = Math.floor(start.y / tile);
  const free = (x, y) => x >= 0 && y >= 0 && x < map.columns && y < map.rows &&
    !blocked.some((box) => x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height);
  if (!free(sx, sy)) return false;
  const queue = [[sx, sy]];
  const seen = new Set([`${sx},${sy}`]);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i];
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (free(nx, ny) && !seen.has(key)) { seen.add(key); queue.push([nx, ny]); }
    }
  }
  const reachesPath = map.paths.some((path) => {
    for (let y = path.y; y < path.y + path.height; y++) {
      for (let x = path.x; x < path.x + path.width; x++) if (seen.has(`${x},${y}`)) return true;
    }
    return false;
  });
  const canReachSide = (box) => {
    for (let x = box.x; x < box.x + box.width; x++) {
      if (seen.has(`${x},${box.y - 1}`) || seen.has(`${x},${box.y + box.height}`)) return true;
    }
    for (let y = box.y; y < box.y + box.height; y++) {
      if (seen.has(`${box.x - 1},${y}`) || seen.has(`${box.x + box.width},${y}`)) return true;
    }
    return false;
  };
  return reachesPath && objects.every((object) => canReachSide(footprint(object))) &&
    map.obstacles.every(canReachSide) &&
    (map.foraging ?? []).every((node) => seen.has(`${node.x},${node.y}`));
}

function locationError(object, objects, position, excludeId) {
  if (!Object.hasOwn(definitions, object.kind) || !Number.isInteger(object.x) || !Number.isInteger(object.y)) return "Invalid object or position.";
  const box = footprint(object);
  if (box.x < 1 || box.y < 1 || box.x + box.width >= map.columns || box.y + box.height >= map.rows) return "Too close to the map edge.";
  const reserved = [
    ...map.obstacles, ...map.paths, ...map.exits,
    ...(map.foraging ?? []).map((node) => ({ ...node, width: 1, height: 1 })),
    ...(map.decorations ?? []).map((node) => ({ ...node, width: 1, height: 1 })),
    { x: Math.floor(map.spawn.x / tile), y: Math.floor(map.spawn.y / tile), width: 1, height: 1 },
  ];
  if (reserved.some((area) => overlaps(box, area))) return "That space is occupied or reserved.";
  if (map.obstacles.some((area) => overlaps(box, {
    x: area.x - 1, y: area.y - 1, width: area.width + 2, height: area.height + 2,
  }))) return "Leave space around existing objects.";
  if (objects.some((other) => other.id !== excludeId && overlaps(box, footprint(other)))) return "Another object occupies that space.";
  if (position?.map === "camp") {
    const r = previewMap.radius;
    const player = { x: (position.x - r) / tile, y: (position.y - r) / tile, width: 2 * r / tile, height: 2 * r / tile };
    if (overlaps(box, player)) return "The player is standing there.";
  }
  const next = [...objects.filter((other) => other.id !== excludeId), object];
  if (!accessible(next, position)) return "Placement would block access.";
  return null;
}

export function validCampObjects(objects) {
  if (!Array.isArray(objects) || objects.length > 100) return false;
  const previous = [];
  for (const object of objects) {
    if (!object || !Number.isSafeInteger(object.id) || object.id < 1 ||
        previous.some((item) => item.id === object.id) ||
        !Object.hasOwn(definitions, object.kind) || locationError(object, previous) ||
        (object.kind === "chest" && (!validChestName(object.name) || !validChestItems(object.items)))) return false;
    previous.push(object);
  }
  return true;
}

export function campCandidate(position, kind) {
  const [dx, dy] = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] }[position.facing];
  const definition = definitions[kind];
  return {
    kind,
    x: Math.floor(position.x / tile) + (dx < 0 ? -definition.width : dx),
    y: Math.floor(position.y / tile) + (dy < 0 ? -definition.height : dy),
  };
}

export function campTarget(position, objects) {
  if (position.map !== "camp") return null;
  const facing = { down: [0, 1], left: [-1, 0], right: [1, 0], up: [0, -1] }[position.facing];
  let nearest = null, nearestDistance = Infinity;
  for (const object of objects) {
    const box = footprint(object);
    const dx = Math.max(box.x * tile - position.x, 0, position.x - (box.x + box.width) * tile);
    const dy = Math.max(box.y * tile - position.y, 0, position.y - (box.y + box.height) * tile);
    const direction = [(box.x + box.width / 2) * tile - position.x, (box.y + box.height / 2) * tile - position.y];
    const distance = Math.hypot(dx, dy);
    if (direction[0] * facing[0] + direction[1] * facing[1] > 0 && distance <= tile && distance < nearestDistance) {
      nearest = object;
      nearestDistance = distance;
    }
  }
  return nearest;
}

export function campPlacementError(position, object, objects, inventory, movingId = null) {
  if (position.map !== "camp") return "Build in the camp clearing.";
  if (movingId == null && objects.length >= 100) return "The camp has reached its object limit.";
  const error = locationError(object, objects, position, movingId);
  if (error) return error;
  if (movingId == null && Object.entries(definitions[object.kind].cost).some(([id, count]) => (inventory?.[id] ?? 0) < count)) {
    return "Not enough materials.";
  }
  return null;
}

export function placeCampObject(position, object, objects, inventory, movingId = null) {
  if (movingId != null && !objects.some((item) => item.id === movingId && item.kind === object.kind)) {
    return { error: "That object is no longer available." };
  }
  const error = campPlacementError(position, object, objects, inventory, movingId);
  if (error) return { error };
  const id = movingId ?? Math.max(0, ...objects.map((item) => item.id)) + 1;
  if (!Number.isSafeInteger(id)) return { error: "No object IDs are available." };
  const existing = objects.find((item) => item.id === movingId);
  const placed = {
    ...(existing ?? (object.kind === "chest" ? { name: "Chest", items: {} } : {})),
    id, kind: object.kind, x: object.x, y: object.y,
  };
  const nextInventory = { ...inventory };
  if (movingId == null) {
    for (const [item, count] of Object.entries(definitions[object.kind].cost)) nextInventory[item] -= count;
  }
  return { objects: [...objects.filter((item) => item.id !== movingId), placed], inventory: nextInventory };
}

export function removeCampObject(object, objects, inventory) {
  const existing = objects.find((item) => item.id === object.id);
  if (!existing) return { error: "That object is no longer available." };
  if (existing.kind === "chest" && Object.keys(existing.items).length) return { error: "Empty the chest before dismantling it." };
  const nextInventory = { ...inventory };
  for (const [item, count] of Object.entries(definitions[existing.kind].cost)) {
    nextInventory[item] = (nextInventory[item] ?? 0) + count;
  }
  return { objects: objects.filter((item) => item.id !== existing.id), inventory: nextInventory };
}

export function renameChest(objects, chestId, name) {
  const chest = objects.find((object) => object.id === chestId && object.kind === "chest");
  if (!chest) return { error: "That chest is no longer available." };
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!validChestName(trimmed)) return { error: "Enter a chest name of 1 to 40 characters." };
  return { objects: objects.map((object) => object.id === chestId ? { ...object, name: trimmed } : object) };
}

export function transferChestItem(objects, inventory, chestId, item, count, direction) {
  const chest = objects.find((object) => object.id === chestId && object.kind === "chest");
  if (!chest) return { error: "That chest is no longer available." };
  if (!validItemId(item) || !Number.isSafeInteger(count) || count < 1 ||
      !["deposit", "withdraw"].includes(direction)) return { error: "Choose an item and a whole amount greater than zero." };
  const source = direction === "deposit" ? inventory : chest.items;
  const destination = direction === "deposit" ? chest.items : inventory;
  const available = source[item] ?? 0;
  const stored = destination[item] ?? 0;
  if (!Number.isSafeInteger(available) || available < count) return { error: "Not enough items available." };
  if (!Number.isSafeInteger(stored) || stored < 0 || !Number.isSafeInteger(stored + count)) {
    return { error: "That item cannot hold more." };
  }
  const nextSource = { ...source, [item]: available - count };
  if (!nextSource[item]) delete nextSource[item];
  const nextDestination = { ...destination, [item]: stored + count };
  const nextItems = direction === "deposit" ? nextDestination : nextSource;
  const nextInventory = direction === "deposit" ? nextSource : nextDestination;
  return {
    objects: objects.map((object) => object.id === chestId ? { ...object, items: nextItems } : object),
    inventory: nextInventory,
  };
}
