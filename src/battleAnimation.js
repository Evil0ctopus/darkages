// Presentation only: skill values, turn order and rewards stay in battle.js.
export function skillVisual(skill) {
  if (skill.type === "heal") return "heal";
  if (skill.type === "buff") return "buff";
  if (skill.type === "debuff") return "curse";
  if (skill.magic) {
    if (/fire|flame|ember|burn|breath|inferno|cinder|magma/i.test(skill.name)
      && !/frost/i.test(skill.name)) return "fire";
    if (/frost|rime|ice|glaci/i.test(skill.name)) return "ice";
    return "magic";
  }
  if (/bow|arrow|shot|volley/i.test(skill.name)) return "arrow";
  if (/slash|cut|cleave|blade|sword|rend/i.test(skill.name)) return "slash";
  if (skill.range > 1) return "bolt";
  return "strike";
}

// Static SVG geometry authored here, not interpolated from save data.
const shapes = {
  arrow: '<path d="M5 32h50m-12-9 12 9-12 9M6 24l9 8-9 8" fill="none" stroke="#ffe0a0" stroke-width="5"/>',
  slash: '<path d="M50 5Q-6 28 16 58Q10 30 50 5Z" fill="#fff3ac" stroke="#ffb655" stroke-width="3"/>',
  strike: '<path d="m32 3 6 19 18-9-9 18 14 8-20 1-3 20-9-17-19 10 10-19L3 25l21 1Z" fill="#fff2b0" stroke="#e6a14a" stroke-width="3"/>',
  fire: '<path d="M35 3C25 22 5 17 10 42c4 23 43 23 45-2 1-12-10-19-9-27-4 5-6 11-5 15C30 24 33 12 35 3Z" fill="#ff702a" stroke="#ffd26b" stroke-width="3"/><path d="M30 33c-12 17 3 29 12 18 5-7-2-10-2-17l-5 9Z" fill="#fff2ae"/>',
  ice: '<path d="m32 3 17 27-17 31-17-31Z" fill="#b3f3ff" stroke="#4aa3ff" stroke-width="4"/><path d="M32 6v52M17 30h30" stroke="#fff" stroke-width="2"/>',
  magic: '<path d="m32 4 9 18 19 10-19 9-9 19-9-19L4 32l19-10Z" fill="#e0b0ff" stroke="#9876ff" stroke-width="4"/>',
  bolt: '<path d="m40 4-25 31h17l-9 25 27-34H33Z" fill="#ffdf91" stroke="#fff4d1" stroke-width="3"/>',
  heal: '<path d="M25 10h14v15h15v14H39v15H25V39H10V25h15Z" fill="#b5ffbd" stroke="#4fbf88" stroke-width="3"/>',
  buff: '<path d="m32 5 22 9v20c0 12-14 22-22 26-8-4-22-14-22-26V14Z" fill="#79caff" stroke="#fff0a0" stroke-width="3"/><path d="M32 46V21m-10 9 10-10 10 10" fill="none" stroke="#fff" stroke-width="4"/>',
  curse: '<circle cx="32" cy="32" r="22" fill="none" stroke="#c897ff" stroke-width="6"/><path d="m17 17 30 30m0-30L17 47" stroke="#e1c0ff" stroke-width="5"/>',
};

export function effectSvg(family) {
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${shapes[family]}</svg>`;
}
