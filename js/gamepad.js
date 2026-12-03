"use strict";
// Đọc tay cầm bằng polling (ổn định cả Safari). Vòng lặp duy nhất nằm ở main.js.
const Pad = (() => {
  function radial(x, y, d) {
    const m = Math.hypot(x, y);
    if (m < d) return [0, 0];
    const s = Math.min(1, (m - d) / (1 - d)) / m;
    return [x * s, y * s];
  }
  function find() {
    const list = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    return list.find(g => g && g.connected) || null;
  }
  return {
    read(dz = CONFIG.deadzone) {
      const g = find();
      if (!g) return { connected: false, l: [0, 0], r: [0, 0], a: false, b: false, x: false, y: false, up: false, down: false, id: "" };
      const ax = g.axes;
      return {
        connected: true, id: g.id, standard: g.mapping === "standard",
        l: radial(ax[0] || 0, ax[1] || 0, dz), r: radial(ax[2] || 0, ax[3] || 0, dz),
        a: !!(g.buttons[0] && g.buttons[0].pressed), b: !!(g.buttons[1] && g.buttons[1].pressed), x: !!(g.buttons[2] && g.buttons[2].pressed),
        up: !!(g.buttons[12] && g.buttons[12].pressed), down: !!(g.buttons[13] && g.buttons[13].pressed), y: !!(g.buttons[3] && g.buttons[3].pressed)
      };
    }
  };
})();
