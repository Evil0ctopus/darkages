// Shared view context: main.js refreshes `state` before each render so view modules can read it without owning it.
export const ctx = { state: null, ui: null, busy: () => false };
