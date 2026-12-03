"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const TOTAL = 20, RESULT_MS = 900, PRACTICE_MS = 4000;
  const HINT = {
    "ollie": "Dưới → Trên", "pop-shuv": "Dưới → cung trái → Trên", "front-shuv": "Dưới → cung phải → Trên",
    "kickflip": "Dưới → chéo trên trái", "heelflip": "Dưới → chéo trên phải",
    "frontside-180": "Ollie + Left Stick trái", "backside-180": "Ollie + Left Stick phải"
  };
  const S = { mode: "menu", practice: false, paused: false, pauseBy: "", deck: [], round: 0, score: 0, fail: 0, tries: 0,
              trick: null, sel: 0, judge: null, t0: 0, limit: CONFIG.roundMs, phase: "idle", nextAt: 0, resultAt: 0,
              wasConn: false, prevX: false, prevY: false, prevB: false, prevUp: false, prevDown: false };
  const trails = { l: [], r: [] };
  const pad2 = n => String(n).padStart(2, "0");

  function show(id) { document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === id)); }
  function setState(txt, cls) { const e = $("state"); e.textContent = txt; e.className = cls; }
  function toMenu() { S.mode = "menu"; S.paused = false; S.phase = "idle"; S.judge = null; Sfx.stopSay(); $("overlay").hidden = true; show("menu"); }

  function makeDeck() { // 20 lượt, phân bố đều giữa 7 trick, không trùng liên tiếp
    for (;;) {
      let d = [];
      while (d.length < TOTAL) d = d.concat(TRICKS.slice().sort(() => Math.random() - .5));
      d = d.slice(0, TOTAL);
      if (d.every((t, i) => i === 0 || t.id !== d[i - 1].id)) return d;
    }
  }

  function enterGame(practice) {
    Sfx.unlock();
    Object.assign(S, { mode: "game", practice, paused: false, round: 0, score: 0, fail: 0, tries: 0 });
    trails.l = []; trails.r = [];
    $("overlay").hidden = true;
    $("game").classList.toggle("practice", practice);
    $("back").hidden = !practice;
    show("game");
  }
  function startGame() { enterGame(false); S.deck = makeDeck(); startRound(true); }
  function startPractice(t) { enterGame(true); S.trick = t; startRound(true); }

  // ---- Chọn trick tập luyện ----
  function buildPicker() {
    const g = $("grid"); g.innerHTML = "";
    TRICKS.forEach((t, i) => {
      const b = document.createElement("button");
      b.className = "pick"; b.innerHTML = `<span>${t.name}</span><small>${HINT[t.id]}</small>`;
      b.onclick = () => { S.sel = i; renderSel(); startPractice(t); };
      g.appendChild(b);
    });
  }
  function renderSel() {
    [...$("grid").children].forEach((b, i) => b.classList.toggle("sel", i === S.sel));
    $("grid").children[S.sel].scrollIntoView({ block: "nearest" });
  }
  function openPicker() {
    Sfx.unlock(); S.mode = "picker"; S.phase = "idle"; S.judge = null;
    if (!$("grid").children.length) buildPicker();
    renderSel(); show("picker");
  }
  function moveSel(d) {
    S.sel = (S.sel + d + TRICKS.length) % TRICKS.length;
    renderSel(); Sfx.say(TRICKS[S.sel].name);   // phát âm tên trick khi di chuyển
  }

  function startRound(say) {
    const t = S.practice ? S.trick : S.deck[S.round];
    S.limit = S.practice ? PRACTICE_MS : CONFIG.roundMs;
    S.judge = new RoundJudge(t, CONFIG);
    S.t0 = performance.now(); S.phase = "play";
    $("trickName").textContent = t.name;
    $("hint").textContent = HINT[t.id];
    const img = $("trickImg"); img.onerror = () => { img.onerror = null; img.src = fallbackSrc(t); }; img.src = t.img;
    $("round").textContent = S.practice ? "PRACTICE" : `ROUND ${pad2(S.round + 1)} / ${TOTAL}`;
    updateScore(); setState("WAITING FOR INPUT", "");
    Sfx.beep();
    if (say) Sfx.say(t.name);
  }
  function updateScore() { $("score").textContent = S.practice ? `SUCCESS: ${S.score} / ${S.tries}` : `SCORE: ${pad2(S.score)}`; }

  function endRound(ok) {
    if (S.phase !== "play") return; // mỗi lượt chỉ tính một lần
    S.phase = "result"; S.judge = null; S.tries++;
    if (ok) { S.score++; Sfx.success(); setState("SUCCESS", "success"); } else { S.fail++; Sfx.fail(); setState("FAILED", "failed"); }
    updateScore();
    S.nextAt = performance.now() + RESULT_MS;
  }

  function finish() {
    S.mode = "result"; S.resultAt = performance.now(); Sfx.gameOver();
    $("rTotal").textContent = `TOTAL SCORE: ${S.score}/${TOTAL}`;
    $("rOk").textContent = `SUCCESS: ${S.score}`;
    $("rBad").textContent = `FAILED: ${S.fail}`;
    $("rAcc").textContent = `ACCURACY: ${Math.round(S.score / TOTAL * 100)}%`;
    show("result");
  }

  // ---- Tạm dừng (nút Y khi chơi thật) ----
  function pause(by) {
    if (S.mode !== "game") return;
    S.paused = true; S.pauseBy = by; Sfx.stopSay();
    const pad = by === "pad";
    $("ovTitle").textContent = pad ? "CONTROLLER DISCONNECTED" : "PAUSED";
    $("ovMsg").textContent = pad ? "Kết nối lại tay cầm để chơi tiếp. Lượt hiện tại sẽ được chơi lại."
                                 : "Nhấn Y để tiếp tục, nhấn X để thoát. Lượt hiện tại sẽ được chơi lại.";
    $("resume").hidden = pad;
    $("overlay").hidden = false;
  }
  function resume(now) {
    if (!S.paused) return;
    S.paused = false; $("overlay").hidden = true;
    if (S.phase === "play") startRound(true);   // lượt bị gián đoạn không tính, chơi lại từ đầu
    else S.nextAt = now + 500;
  }

  function drawPad(cv, x, y, trail) {
    const g = cv.getContext("2d"), w = cv.width, c = w / 2, r = c - 8;
    g.clearRect(0, 0, w, w);
    g.strokeStyle = "#444"; g.lineWidth = 2; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke();
    trail.push([x, y]); if (trail.length > 24) trail.shift();
    g.strokeStyle = "rgba(198,255,0,.45)"; g.beginPath();
    trail.forEach((p, i) => { const px = c + p[0] * r, py = c + p[1] * r; i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke();
    g.fillStyle = "#c6ff00"; g.beginPath(); g.arc(c + x * r, c + y * r, 7, 0, 7); g.fill();
  }

  function onConnection(p, now) {
    const st = $("status");
    st.textContent = p.connected ? "CONTROLLER CONNECTED" : "PLEASE CONNECT YOUR XBOX CONTROLLER";
    st.className = "status " + (p.connected ? "on" : "off");
    if (S.mode === "picker" && !p.connected) { toMenu(); return; }
    if (S.mode !== "game") return;
    if (!p.connected) pause("pad");
    else if (S.paused && S.pauseBy === "pad") resume(now);
  }

  function frame(now) {
    const p = Pad.read();
    if (p.connected !== S.wasConn) onConnection(p, now);
    S.wasConn = p.connected;
    const yE = p.y && !S.prevY, xE = p.x && !S.prevX, bE = p.b && !S.prevB;
    const up = p.up || p.l[1] < -0.6, dn = p.down || p.l[1] > 0.6;
    const upE = up && !S.prevUp, dnE = dn && !S.prevDown;

    if (S.mode === "menu") {
      $("start").disabled = $("practice").disabled = !p.connected;
      if (p.connected) { if (yE) startGame(); else if (bE) openPicker(); }      // Y = chơi, B = tập luyện
    } else if (S.mode === "picker") {
      if (upE) moveSel(-1); else if (dnE) moveSel(1);
      if (bE) startPractice(TRICKS[S.sel]);                                     // B = vào tập
      else if (yE) toMenu();                                                    // Y = về menu
    } else if (S.mode === "result") {
      if (now - S.resultAt > 1000) {                                            // tránh bấm nhầm ngay sau lượt cuối
        if (yE && p.connected) startGame(); else if (xE) toMenu();
      }
    } else if (S.mode === "game") {
      drawPad($("padL"), p.l[0], p.l[1], trails.l); drawPad($("padR"), p.r[0], p.r[1], trails.r);
      if (yE && p.connected) {
        if (S.practice) toMenu();                                               // luyện tập: Y = ra menu
        else S.paused && S.pauseBy === "manual" ? resume(now) : pause("manual");
      }
      if (S.paused && xE) toMenu();
      if (S.mode === "game" && !S.paused) {
        if (S.phase === "play") {
          const rem = Math.max(0, S.limit - (now - S.t0));
          $("timer").textContent = (rem / 1000).toFixed(1) + "s";
          $("bar").style.width = (rem / S.limit * 100) + "%";
          const res = S.judge.update(p.r[0], p.r[1], p.l[0], p.l[1], now);
          if (res) endRound(res === "success"); else if (rem <= 0) endRound(false);
        } else if (S.phase === "result" && now >= S.nextAt) {
          if (S.practice) startRound(false);
          else { S.round++; S.round >= TOTAL ? finish() : startRound(true); }
        }
      }
    }
    S.prevX = p.x; S.prevY = p.y; S.prevB = p.b; S.prevUp = up; S.prevDown = dn;
    requestAnimationFrame(frame);
  }

  const padOk = () => Pad.read().connected;
  $("start").onclick = () => { if (padOk()) startGame(); };
  $("practice").onclick = () => { if (padOk()) openPicker(); };
  $("pBack").onclick = toMenu;
  $("back").onclick = toMenu;
  $("resume").onclick = () => { if (padOk()) resume(performance.now()); };
  $("quit").onclick = toMenu;
  $("again").onclick = () => { if (padOk()) startGame(); else toMenu(); };
  $("toMenu").onclick = toMenu;
  $("sound").onclick = () => { $("sound").textContent = "SOUND: " + (Sfx.toggle() ? "ON" : "OFF"); };
  $("voice").onclick = () => { $("voice").textContent = "VOICE: " + (Sfx.toggleVoice() ? "ON" : "OFF"); };
  window.addEventListener("gamepadconnected", () => {});
  window.addEventListener("gamepaddisconnected", () => {});
  requestAnimationFrame(frame);
})();
