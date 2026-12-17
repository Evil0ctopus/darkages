export const FOREST_WIDTH = 7;
export const FOREST_HEIGHT = 6;

export const forestSpots = [
  { x: 2, y: 1, icon: "🌳", label: "Oak tree", activity: "chop_oak" },
  { x: 5, y: 1, icon: "🌳", label: "Oak tree", activity: "chop_oak" },
  { x: 6, y: 3, icon: "🌲", label: "Ironbark tree", activity: "chop_ironbark" },
  { x: 3, y: 4, icon: "🌿", label: "Herb patch", activity: "forage_herbs" },
  { x: 1, y: 4, icon: "🎣", label: "Forest pond", activity: "fish_minnow" },
];

export const forestEntrance = () => ({ x: 1, y: 2 });
export const nearbyForestSpots = (pos) => forestSpots.filter((spot) =>
  Math.abs(spot.x - pos.x) + Math.abs(spot.y - pos.y) === 1);

export function moveInForest(pos, direction) {
  const steps = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const step = steps[direction];
  if (!step) return pos;
  const next = { x: pos.x + step[0], y: pos.y + step[1] };
  if (next.x < 0 || next.x >= FOREST_WIDTH || next.y < 0 || next.y >= FOREST_HEIGHT ||
      forestSpots.some((spot) => spot.x === next.x && spot.y === next.y)) return pos;
  return next;
}
