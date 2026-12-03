"use strict";
const Sfx = (() => {
  let ctx = null, on = true, voice = true;
  function ac() {
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; ctx = new A(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  function tone(f, at, d, type = "square", v = 0.12, f2) {
    const a = ac(); if (!a || !on) return;
    const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.linearRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.02);
  }
  return {
    unlock() { ac(); },
    beep() { tone(880, 0, 0.12); },
    success() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.12)); },
    fail() { tone(220, 0, 0.35, "sawtooth", 0.14, 110); },
    gameOver() { [784, 659, 523, 392, 261].forEach((f, i) => tone(f, i * 0.18, 0.25, "triangle", 0.2)); },
    say(text) {
      if (!voice || !window.speechSynthesis) return;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text.toLowerCase().replace("180", "one eighty"));
        u.lang = "en-US"; u.rate = 1.1; speechSynthesis.speak(u);
      } catch (e) {}
    },
    stopSay() { if (window.speechSynthesis) speechSynthesis.cancel(); },
    toggle() { on = !on; return on; },
    toggleVoice() { voice = !voice; if (!voice) this.stopSay(); return voice; }
  };
})();
