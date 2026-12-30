const el = (id) => document.getElementById(id),
  dlg = el("boundary"),
  pad = el("boundaryView"),
  g = pad.getContext("2d"),
  image = el("scene");
const play = el("playBoundary"),
  blink = el("blink"),
  controls = el("boundaryControls"),
  leave = el("leaveBoundary"),
  retry = el("retryBoundary"),
  back = el("backBoundary");
const { cos, sin, PI, hypot, abs } = Math,
  T = PI * 2,
  clamp = (v) => Math.max(0, Math.min(1, v)),
  ease = (v) => clamp(v) ** 2 * (3 - 2 * clamp(v)),
  now = () => performance.now() / 1000;
const motion = matchMedia("(prefers-reduced-motion:reduce)"),
  reduced = () => motion.matches;
const nodes = Array.from({ length: 8 }, (_, i) => (i * T) / 8 - PI / 2);
let w,
  h,
  cx,
  cy,
  R,
  frame,
  phase,
  since,
  id = null,
  stroke = [],
  hover,
  match,
  miss,
  failedAt,
  view,
  grab,
  scene,
  lampStart;
/*BRUSH*/
/*STROKE*/
/*BLADES*/
/*ROUTE*/
/*EDGES*/
/*MORSE*/

// Store paths in source pixels so a resize never moves a turn relative to its lamp.
const screen = ([x, y], v = view) => [v.x + x * v.s, v.y + y * v.s];
const local = ([x, y]) => [(x - view.x) / view.s, (y - view.y) / view.s];
function camera(s, x, y, keepReachable = true) {
  const bound = (v, screen, size) =>
    size < screen
      ? (screen - size) / 2
      : Math.max(screen - size, Math.min(0, v));
  x = bound(x, w, 1440 * s);
  y = bound(y, h, 900 * s);
  // Manual panning stops at a drawable margin. Releasing the pointer never moves the view.
  if (keepReachable) {
    const padX = Math.min(32, w * 0.09),
      padY = Math.min(30, h * 0.075);
    const controlsH = Math.min(h * 0.225, h * 0.05 + 68);
    x = Math.max(
      padX - lamps[0][0] * s,
      Math.min(x, w - padX - lamps[3][0] * s),
    );
    y = Math.max(
      padY - lamps[0][1] * s,
      Math.min(y, h - controlsH - lamps[3][1] * s),
    );
  }
  return { s, x, y };
}
function wideView() {
  const s = Math.min(
    Math.max(w / 1440, h / 900) * 1.08,
    (w * 0.8) / 260,
    (h * 0.69) / 286,
  );
  return camera(
    s,
    Math.max(w * 0.41 - 548 * s, w * 0.09 - 350 * s),
    Math.max((h - 900 * s) * 0.38, h * 0.085 - 164 * s),
  );
}
const letter = el("lightLetter");
let holdTimer = null;
function cancelHold() {
  clearTimeout(holdTimer);
  holdTimer = null;
}
function holdLamp() {
  cancelHold();
  holdTimer = setTimeout(() => {
    resetInput();
    letter.showModal();
    letter.scrollTop = 0;
  }, 1200);
}
function atLamp(point) {
  return (
    phase === "edges" &&
    now() - since >= 2.5 &&
    distance(point, deskPosition()) <= 25
  );
}
function resetInput() {
  cancelHold();
  const pointer = id;
  id = null;
  if (pointer !== null && pad.hasPointerCapture(pointer))
    pad.releasePointerCapture(pointer);
  hover = null;
  clearTrail();
}
function resize() {
  if (!dlg.open) return;
  resetInput();
  if (phase === "draw") {
    stroke = [];
    seedStart = now();
    released = null;
  }
  w = pad.clientWidth;
  h = pad.clientHeight;
  cx = w / 2;
  cy = h * 0.466;
  R = Math.min(w * 0.315, h * 0.267);
  const d = Math.min(2, devicePixelRatio);
  pad.width = Math.round(w * d);
  pad.height = Math.round(h * d);
  g.setTransform(d, 0, 0, d, 0, 0);
  view = wideView();
}
function enter(next) {
  resetInput();
  phase = next;
  dlg.dataset.phase = next;
  since = now();

  controls.hidden = !["observe", "draw", "edges"].includes(next);
  blink.hidden = next === "edges";
  blink.querySelector("span").textContent = next === "draw" ? "睁眼" : "闭眼";
  retry.hidden = next !== "edges";
  back.hidden = (!play && !el("toBoundary")) || next !== "edges";

  if (next === "draw") {
    seedStart = since;
    released = null;
    stroke = [];
    failedAt = miss ? since : -100;
  }
  if (next === "observe") {
    stroke = [];
    lampStart = since;
  }
  pad.focus({ preventScroll: true });
}
function init() {
  cancelAnimationFrame(frame);
  if (!dlg.open) dlg.showModal();
  miss = 0;
  match = null;
  released = null;
  stroke = [];
  leave.hidden = !play;
  resize();
  if (!scene && image.naturalWidth) scene = roomLayers(image);
  enter("observe");
  tick();
}
function close() {
  cancelAnimationFrame(frame);
  resetInput();
  dlg.close();
}
function toggle() {
  if (phase === "observe") {
    enter("closing");
  } else if (phase === "draw") {
    if (id === null) releaseSeed(now());
    stroke = [];
    enter("reopening");
  }
}
if (play) play.onclick = init;
blink.onclick = toggle;
leave.onclick = back.onclick = close;
retry.onclick = init;
el("foldLetter").onclick = () => letter.close();
letter.onclose = () => pad.focus({ preventScroll: true });
letter.onkeydown = (e) => {
  if (e.key === "Enter" && e.repeat) e.preventDefault();
};
pad.oncontextmenu = (e) => {
  if (atLamp(position(e))) e.preventDefault();
};
pad.onkeydown = (e) => {
  if (
    e.key !== "Enter" ||
    id !== null ||
    phase !== "edges" ||
    now() - since < 2.5
  )
    return;
  e.preventDefault();
  if (!e.repeat) holdLamp();
};
pad.onkeyup = (e) => {
  if (e.key === "Enter" && id === null) cancelHold();
};
pad.onblur = cancelHold;
window.addEventListener("blur", cancelHold);
// Some touch browsers suppress the first native click following a drawing gesture.
for (const button of [
  blink,
  retry,
  leave,
  back,
  el("toBoundary"),
  el("foldLetter"),
]) {
  if (!button) continue;
  button.addEventListener(
    "touchend",
    (e) => {
      if (e.touches.length || !e.cancelable) return;
      e.preventDefault();
      const finger = e.changedTouches[0];
      if (
        button.contains(
          document.elementFromPoint(finger.clientX, finger.clientY),
        )
      )
        button.click();
    },
    { passive: false },
  );
}
dlg.oncancel = (e) => {
  e.preventDefault();
  if (play) close();
  else init();
};
dlg.addEventListener("keydown", (e) => {
  if (e.code !== "Space" || (e.target.closest("button") && e.target !== blink))
    return;
  e.preventDefault();
  if (!e.repeat) toggle();
});
window.addEventListener("resize", resize);
image.addEventListener("load", () => {
  if (dlg.open && !scene) {
    scene = roomLayers(image);
    enter("observe");
  }
});

function position(e) {
  const rect = pad.getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top];
}
pad.onpointerdown = (e) => {
  if (
    e.button !== 0 ||
    id !== null ||
    !["observe", "draw", "edges"].includes(phase)
  )
    return;
  pad.focus({ preventScroll: true });
  id = e.pointerId;
  pad.setPointerCapture(id);
  clearTrail();
  hover = null;
  const point = position(e);
  if (phase === "draw") {
    releaseSeed(now());
    stroke = [local(point)];
    failedAt = -100;
    return;
  }
  grab = { point, view };
  cancelHold();
  if (atLamp(point)) holdLamp();
};
pad.onpointermove = (e) => {
  if (id !== null && id !== e.pointerId) return;
  const point = position(e);
  if (phase === "draw") {
    const samples = e.getCoalescedEvents?.(),
      batch = samples?.length ? samples : [e],
      t = now();
    for (const sample of batch) {
      const p = position(sample);
      if (id !== null) stroke.push(local(p));
      else if (e.pointerType !== "touch") {
        hover = p;
        emit(...p, t - clamp((e.timeStamp - sample.timeStamp) / 1000));
      }
    }
  } else if (id !== null) {
    if (holdTimer !== null) {
      if (distance(grab.point, point) <= 8) return;
      cancelHold();
    }
    view = camera(
      grab.view.s,
      grab.view.x + point[0] - grab.point[0],
      grab.view.y + point[1] - grab.point[1],
      phase === "observe",
    );
  }
};
pad.onpointerleave = () => {
  hover = null;
  clearTrail();
};
pad.onpointercancel = pad.onlostpointercapture = (e) => {
  if (e.pointerId === id) {
    resetInput();
    seedStart = now();
    stroke = [];
  }
};
pad.onpointerup = (e) => {
  if (id !== e.pointerId) return;
  const point = position(e);
  id = null;
  cancelHold();
  if (phase !== "draw") return;
  stroke.push(local(point));
  match = fitRoute(stroke);
  if (!match) {
    miss++;
    failedAt = seedStart = now();
    hover = e.pointerType === "touch" ? null : point;
    return;
  }
  enter("snap");
};

function room(layer) {
  g.drawImage(layer, view.x, view.y, 1440 * view.s, 900 * view.s);
}
function sequence(t, i, slow = false) {
  const step = slow ? 0.79 : 0.53;
  const duration = 4 * step + 1.18;
  const playhead = (t % duration) - 0.16 - i * step;
  const linger = slow && i > 0 && i < 3 ? 0.5 : 0;
  return ease(playhead / 0.22) * (1 - ease((playhead - 0.32 - linger) / 0.61));
}
function contacts(t) {
  const r = Math.max(22, Math.min(55, view.s * 30));
  for (const [i, p] of lamps.entries()) {
    const [x, y] = screen(p),
      v = sequence(t, i, miss > 0);
    light("gray", x, y, r * 1.65, 0.18 + 0.36 * v);
    light("gray", x, y, r * 0.82, 0.28 + 0.65 * v);
    light("gray", x, y, r * 0.38, 0.07 + 0.76 * v);
  }
}
function ink(path, alpha = 1) {
  g.save();
  g.lineCap = g.lineJoin = "round";
  line(
    path.map((p) => screen(p).map((u) => u / R)),
    0,
    alpha,
  );
  g.restore();
}
function fragments(a, b, t, strength) {
  // Briefly reveal only the beginning of a leg, never a complete template.
  for (let j = 0; j < 36; j++) {
    const u = j / 36,
      [x, y] = screen(mix(a, b, u * 0.34));
    const f = strength * (1 - u) ** 1.4;
    const jitter = sin(j * 34.29 + t * 1.6) * 1.6;
    light("gold", x + jitter, y - jitter, 10, 0.079 * f);
    light(
      "hot",
      x + jitter,
      y - jitter,
      2.7,
      f * (0.21 + 0.17 * cos(13 * j + t * 2)),
    );
  }
}
function memory(t, age, success = false) {
  const elapsed = t - failedAt,
    down = id !== null,
    slow = miss > 0;
  const cursor = down ? screen(stroke.at(-1)) : hover;
  const reverse =
    down && distance(stroke[0], lamps[3]) < distance(stroke[0], lamps[0]);
  const start = reverse ? 3 : 0,
    end = 3 - start;
  const reached =
    down &&
    distance(stroke[0], lamps[start]) < 50 &&
    distance(stroke.at(-1), lamps[end]) < 40;
  g.save();
  g.globalCompositeOperation = "lighter";

  for (const [i, p] of lamps.entries()) {
    const [x, y] = screen(p),
      endpoint = i === 0 || i === 3;
    const near = cursor ? ease(1 - distance(cursor, [x, y]) / 78) : 0;
    const held = down && stroke.some((q) => distance(q, p) < 38);
    const echo = slow ? sequence(elapsed, i, true) : sequence(age, i);
    const fade = ease((age - 2.6) / 2.3);
    let power =
      (endpoint ? 0.55 : 0.5 - 0.34 * fade) + near * 0.56 + (held ? 0.4 : 0);
    if (!down && !success)
      power += echo * (slow ? 0.79 : 0.55 * (1 - ease((age - 2.8) / 0.5)));
    if (reached && i === start) power = 0.09;
    if (reached && i === end) power = 1.65;
    if (success) power = 1.2;
    light("gold", x, y, 26 + 15 * power, 0.58 * power);
    light("hot", x, y, 7 + 6 * power, power);
    if (!success && !down && (miss >= 2 || age > 15) && !endpoint) {
      const hint = reduced() ? 0.78 : 0.62 + 0.26 * cos(t * 2.8);
      fragments(p, lamps[i - 1], reduced() ? 0 : t, hint);
      fragments(p, lamps[i + 1], reduced() ? 0 : t, hint);
    }
  }
  g.restore();
  if (success) return;

  brush(t, cursor && cursor.map((n) => n / R));
  if (down) ink(stroke);
  else if (elapsed < 0.82) ink(stroke, 1 - ease(elapsed / 0.82));
}
function shutter(k, draw) {
  if (k >= 1) {
    draw();
    return;
  }
  if (k <= 0) return;
  g.save();
  g.translate(cx, cy);
  // Fade the seams at full closure. Light reappears only through the aperture.
  g.globalAlpha = ease(k / 0.15);
  const gap = blades(k);
  g.globalAlpha = 1;
  g.clip(gap);
  g.translate(-cx, -cy);
  draw();
  g.restore();
}
function ripple(age) {
  const [x, y] = screen([670, 792]);
  const u = reduced() ? 0.34 : (age % 4.4) / 4.4;
  g.save();
  g.translate(x, y);
  g.scale(view.s, view.s * 0.25);
  g.lineWidth = 2.5;
  g.shadowColor = "#c3e6e8";
  g.shadowBlur = 4;
  for (let i = 0; i < 3; i++) {
    const f = u - i * 0.072;
    if (f <= 0) continue;
    g.strokeStyle = `rgba(238,244,239,${0.86 * (1 - ease(f)) * ease(f / 0.09)})`;
    g.beginPath();
    g.ellipse(0, 0, 200 * f, 162 * f, 0, 0.1 + i * 0.5, T - 0.3 + i * 0.5);
    g.stroke();
  }
  g.restore();
}
// All of the repair happens with the eyes closed, including the last light pulse.
function repair(t, age) {
  const warp = reduced() ? 1 : ease(age / 0.77);
  const fade = 1 - ease((age - 0.96) / 0.32);
  g.save();
  g.globalAlpha = fade;
  memory(t, age, true);
  g.restore();
  ink(
    match.out.map((p, i) => mix(p, match.snap[i], warp)),
    fade,
  );
  if (!reduced() && age > 0.77) {
    const index = ease((age - 0.77) / 0.4) * (match.snap.length - 1);
    const i = Math.min(match.snap.length - 2, Math.floor(index));
    const p = screen(mix(match.snap[i], match.snap[i + 1], index - i));
    light("core", ...p, 28, fade * ease((age - 0.77) / 0.06));
  }
}
function tick() {
  if (!dlg.open) return;
  const t = now(),
    age = t - since;
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  if (scene)
    switch (phase) {
      case "observe":
        room(scene.soft);
        contacts(t - lampStart);
        break;
      case "closing": {
        const open = reduced() ? 0 : 1 - ease(age / 0.63);
        shutter(open, () => {
          room(scene.soft);
          contacts(t - lampStart);
        });
        // Retain the four lights where the blades just passed them.
        if (!reduced() && age < 0.67) {
          const radius = (hypot(cx, h - cy) + R * 0.05 + 2) * open;
          for (const p of lamps) {
            const [x, y] = screen(p),
              v = ease((hypot(x - cx, y - cy) - radius) / 32);
            light("gold", x, y, 34, 0.31 * v);
            light("hot", x, y, 10, 0.53 * v);
          }
        }
        if (age >= (reduced() ? 0.1 : 0.67)) {
          enter("draw");
          memory(t, 0);
        }
        break;
      }
      case "reopening":
        shutter(reduced() ? 1 : ease(age / 0.46), () => {
          room(scene.soft);
          contacts(age);
        });
        if (age >= (reduced() ? 0.1 : 0.46)) enter("observe");
        break;
      case "draw":
        memory(t, age);
        break;
      case "snap":
        repair(t, age);
        if (age >= 1.31) enter("reveal");
        break;
      case "reveal":
        shutter(reduced() ? 1 : ease(age / 1.15), () => room(scene.edges));
        if (age >= (reduced() ? 0.12 : 1.15)) enter("edges");
        break;
      case "edges":
        room(scene.edges);
        ripple(age);
        deskSignal(age);
        break;
    }
  if (phase === "draw" || released) seedLight(t);
  frame = requestAnimationFrame(tick);
}
if (!play) {
  const forward = el("toBoundary");
  if (forward) {
    forward.onclick = () => {
      el("eyeReturn").click();
      init();
    };
    back.onclick = () => {
      close();
      el("eyeAgain").click();
    };
  } else init();
}
