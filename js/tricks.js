"use strict";
// Góc: 0° = lên, +90° = phải, -90° = trái, ±180° = xuống. Tất cả ngưỡng chỉnh được tại CONFIG.
const CONFIG = {
  deadzone: 0.12,      // loại nhiễu analog (radial)
  rim: 0.6,            // độ lớn tối thiểu để tính là "gạt thật"
  center: 0.35,        // dưới mức này = đã về tâm
  downAngle: 150,      // |góc| >= giá trị này = hướng xuống
  upAngle: 25,         // |góc| <= giá trị này = thẳng lên
  diagMin: 25, diagMax: 70,   // vùng chéo trên trái/phải
  rimMin: 75, rimMax: 125,    // vùng bên hông (để nhận diện vòng cung)
  stepTimeout: 1500,   // ms tối đa từ lúc chạm hướng xuống đến bước kế tiếp
  comboWindow: 900,    // ms cho phép lệch giữa Ollie (phải) và gạt trái/phải (stick trái)
  leftThreshold: 0.6,
  roundMs: 3000
};

const TRICKS = [
  { id: "ollie",         name: "OLLIE",         img: "assets/tricks/ollie.png" },
  { id: "pop-shuv",      name: "POP SHUV",      img: "assets/tricks/pop-shuv.png" },
  { id: "front-shuv",    name: "FRONT SHUV",    img: "assets/tricks/front-pop-shuv.png" },
  { id: "kickflip",      name: "KICKFLIP",      img: "assets/tricks/kickflip.png" },
  { id: "heelflip",      name: "HEELFLIP",      img: "assets/tricks/heelflip.png" },
  { id: "frontside-180", name: "FRONTSIDE 180", img: "assets/tricks/frontside-180.png", left: "L" },
  { id: "backside-180",  name: "BACKSIDE 180",  img: "assets/tricks/backside-180.png",  left: "R" }
];

// Hình dự phòng (chỉ dùng khi thiếu file PNG)
function fallbackSrc(t) {
  const P = {
    "ollie": "M50 88 L50 16", "frontside-180": "M50 88 L50 16", "backside-180": "M50 88 L50 16",
    "pop-shuv": "M50 88 C6 88 6 16 50 16", "front-shuv": "M50 88 C94 88 94 16 50 16",
    "kickflip": "M50 88 L50 54 L20 20", "heelflip": "M50 88 L50 54 L80 20"
  };
  const lbl = t.left ? `<text x='50' y='99' fill='#fff' font-size='9' text-anchor='middle'>+ LEFT STICK ${t.left === "L" ? "←" : "→"}</text>` : "";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 104'><rect width='100' height='104' fill='#151515'/><circle cx='50' cy='52' r='44' fill='none' stroke='#555' stroke-width='2'/><defs><marker id='a' markerWidth='4' markerHeight='4' refX='2' refY='2' orient='auto'><path d='M0 0L4 2L0 4z' fill='#c6ff00'/></marker></defs><path d='${P[t.id]}' fill='none' stroke='#c6ff00' stroke-width='5' stroke-linecap='round' stroke-linejoin='round' marker-end='url(#a)'/><circle cx='50' cy='88' r='4' fill='#fff'/>${lbl}</svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

// Nhận diện quỹ đạo Right Stick theo từng frame (state machine): xuống -> (qua tâm | vòng cung) -> hướng đích
class RightStickRecognizer {
  constructor(c) { this.c = c; this.reset(); }
  reset() { this.stage = 0; this.tDown = 0; this.center = false; this.rim = null; this.armed = false; }
  update(x, y, t) {
    const c = this.c, mag = Math.hypot(x, y);
    if (!this.armed) { if (mag < c.center) this.armed = true; return null; } // chống input cũ: phải về tâm trước
    const a = Math.atan2(x, -y) * 180 / Math.PI;
    if (mag > c.rim && Math.abs(a) >= c.downAngle) { // đang ở hướng xuống: (re)start chuỗi
      this.stage = 1; this.tDown = t; this.center = false; this.rim = null; return null;
    }
    if (this.stage !== 1) return null;
    if (t - this.tDown > c.stepTimeout) { this.stage = 0; return null; }
    if (mag < c.center) { this.center = true; return null; }
    if (mag < c.rim) return null;
    if (!this.center) { // vẫn ở rìa => đang đi vòng cung
      if (a >= c.rimMin && a <= c.rimMax) this.rim = "R";
      else if (a <= -c.rimMin && a >= -c.rimMax) this.rim = "L";
    }
    let term = null;
    if (Math.abs(a) <= c.upAngle) term = "UP";
    else if (a < 0 && -a >= c.diagMin && -a <= c.diagMax) term = "UL";
    else if (a > 0 && a >= c.diagMin && a <= c.diagMax) term = "UR";
    if (!term) return null;
    let name;
    if (this.rim && !this.center) name = this.rim === "L" ? "pop-shuv" : "front-shuv";
    else name = term === "UP" ? "ollie" : term === "UL" ? "kickflip" : "heelflip";
    this.stage = 0; this.rim = null;
    return { name, t };
  }
}

class LeftStickTracker {
  constructor(c) { this.c = c; this.armed = false; this.last = null; }
  update(x, y, t) {
    const mag = Math.hypot(x, y);
    if (!this.armed) { if (mag < this.c.center) this.armed = true; return; }
    if (Math.abs(x) >= this.c.leftThreshold && Math.abs(x) > 1.2 * Math.abs(y)) this.last = { dir: x < 0 ? "L" : "R", t };
  }
}

// Chấm một lượt: trả về "success" | "fail" | null (chưa xong). Mỗi judge chỉ dùng cho 1 lượt.
class RoundJudge {
  constructor(trick, cfg) {
    this.trick = trick; this.c = cfg || CONFIG;
    this.r = new RightStickRecognizer(this.c); this.l = new LeftStickTracker(this.c);
    this.ollieT = null; this.done = false;
  }
  update(rx, ry, lx, ly, t) {
    if (this.done) return null;
    this.l.update(lx, ly, t);
    const res = this.r.update(rx, ry, t);
    if (res) {
      if (res.name !== "ollie") return this.finish(res.name === this.trick.id);
      this.ollieT = res.t;
      if (this.trick.id === "ollie") {
        const L = this.l.last;
        return this.finish(!(L && Math.abs(L.t - this.ollieT) <= this.c.comboWindow));
      }
      if (!this.trick.left) return this.finish(false); // Ollie nhưng trick yêu cầu quỹ đạo khác
    }
    if (this.ollieT !== null && this.trick.left) {
      const L = this.l.last;
      if (L && Math.abs(L.t - this.ollieT) <= this.c.comboWindow) return this.finish(L.dir === this.trick.left);
    }
    return null;
  }
  finish(ok) { this.done = true; return ok ? "success" : "fail"; }
}

if (typeof module !== "undefined") module.exports = { CONFIG, TRICKS, RoundJudge, RightStickRecognizer };
