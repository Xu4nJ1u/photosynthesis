const el = (id) => document.getElementById(id),
  dlg = el("boundary"),
  pad = el("boundaryView"),
  g = pad.getContext("2d"),
  image = el("scene");
const play = el("playBoundary"),
  leave = el("leaveBoundary");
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
  scene,
  sunTime = 0,
  sunSpeed = 1,
  tapAt = -100,
  tapPoint,
  dragged = false,
  lastFrame,
  impact,
  wave;
const snapDuration = 1.45,
  waveDuration = 3.55;
// Only the environment slows. Ink, the cursor, and the signal clock stay live.
function advanceSun(t) {
  const age = t - since,
    dt = Math.max(0, t - lastFrame);
  const target =
    phase === "draw" || phase === "snap"
      ? 0.2
      : phase === "reveal"
        ? 0.2 + 0.8 * ease(age - waveDuration)
        : 1;
  // A quick retry should ease out of slow motion rather than jump to full speed.
  const blend = 1 - Math.exp(-dt / 0.105);
  sunTime += target * dt + (sunSpeed - target) * 0.105 * blend;
  sunSpeed += (target - sunSpeed) * blend;
  lastFrame = t;
}
/*BRUSH*/
/*STROKE*/
/*REFRACTION*/
/*ROUTE*/
/*GLASS*/
/*EDGES*/
/*MORSE*/

/*VIEWPORT*/
const camera = roomCamera(pad, {
  enabled: () => dlg.open && (phase === "observe" || phase === "edges"),
  update: (next) => {
    view = next;
    hover = null;
    clearTrail();
  },
  pen: {
    ready: () => phase === "observe" && !!scene,
    start: startInk,
    move: moveInk,
    end: endInk,
    cancel: cancelInk,
  },
});
const screen = (p) => view.point(p);
const local = (p) => view.local(p);
const letter = el("lightLetter");
function resetInput() {
  id = null;
  hover = null;
  clearTrail();
}
function resize(pose) {
  if (!dlg.open) return;
  resetInput();
  w = pad.clientWidth;
  h = pad.clientHeight;
  wave = null;
  R = Math.min(w * 0.315, h * 0.267);
  const d = Math.min(2, devicePixelRatio);
  pad.width = Math.round(w * d);
  pad.height = Math.round(h * d);
  g.setTransform(d, 0, 0, d, 0, 0);
  camera.resize(w, h, pose);

  // Resizing the backing store clears it, even when the next frame is paused.
  if (phase === "observe" && scene) {
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.save();
    view.clip(g);
    room(scene.soft);
    sunOnGlass(view, sunTime);
    g.restore();
  }
}
function enter(next) {
  resetInput();
  phase = next;
  dlg.dataset.phase = next;
  since = now();
  if (next === "edges") wave = null;
  pad.focus({ preventScroll: true });
}
function init(pose = {}, sunStart) {
  cancelAnimationFrame(frame);
  if (!dlg.open) dlg.showModal();
  camera.reset();
  phase = null;
  tapAt = failedAt = -100;
  sunSpeed = 1;
  miss = 0;
  match = null;
  released = null;
  stroke = [];
  leave.hidden = !play;
  resize(pose);
  if (!scene && image.naturalWidth)
    scene = image.roomLayers ?? roomLayers(image);
  lastFrame = now();
  sunTime = sunStart === undefined ? 0 : lastFrame - sunStart;
  enter("observe");
  seedStart = since;
  tick();
}
function close() {
  cancelAnimationFrame(frame);
  resetInput();
  camera.reset();
  wave = null;
  dlg.close();
}
if (play) play.onclick = () => init();
leave.onclick = close;
el("foldLetter").onclick = () => letter.close();
letter.onclose = () => {
  const open = [...document.querySelectorAll("dialog[open]")].at(-1);
  open?.querySelector("canvas")?.focus({ preventScroll: true });
};
letter.onkeydown = (e) => {
  if (e.key === "Enter" && e.repeat) e.preventDefault();
};
window.addEventListener("blur", () => {
  clearTimeout(letterHold);
  letterHold = null;
});
let letterHold = null;
function openLetter() {
  letter.showModal();
  letter.scrollTop = 0;
}
// Some touch browsers suppress the first native click following a drawing gesture.
for (const button of [leave, el("foldLetter")]) {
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
window.addEventListener("resize", () => resize());
image.addEventListener("load", () => {
  if (dlg.open && !scene) {
    scene = roomLayers(image);
    enter("observe");
  }
});

function startInk(p, e) {
  enter("draw");
  id = e.pointerId;
  dragged = false;
  stroke = [local(p)];
  tapAt = failedAt = -100;
}
function moveInk(p) {
  const q = local(p);
  if (!dragged && distance(q, stroke[0]) * view.s > 4) {
    dragged = true;
    releaseSeed(now());
  }
  if (distance(q, stroke.at(-1)) * view.s > 0.35 && stroke.length < 5000)
    stroke.push(q);
}
function cancelInk() {
  stroke = [];
  if (dragged) seedStart = now();
  enter("observe");
}
function endInk(p, e) {
  moveInk(p);
  const end = local(p);
  if (!dragged) {
    // A stationary click gives a glimmer, never a failed attempt.
    tapPoint = end;
    tapAt = now();
    stroke = [];
  } else {
    if (distance(end, stroke.at(-1)) > 0) stroke.push(end);
    match = fitRoute(stroke);
    if (match) {
      impact = end;
      enter("snap");
      return;
    }
    miss++;
    failedAt = seedStart = now();
  }
  enter("observe");
  if (e.pointerType !== "touch" && view.contains(p)) hover = p;
}
pad.onpointermove = (e) => {
  if (
    phase !== "observe" ||
    e.pointerType === "touch" ||
    camera.busy() ||
    e.buttons
  )
    return;
  const rect = pad.getBoundingClientRect();
  const p = [e.clientX - rect.left, e.clientY - rect.top];
  hover = view.contains(p) ? p : null;
  if (hover) emit(...p, now());
  else clearTrail();
};
pad.onpointerleave = pad.onblur = () => {
  hover = null;
  clearTrail();
};

function room(layer) {
  g.drawImage(layer, ...view.rect);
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
function drawFocus(t, age) {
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

  const echoTime = sweepTime(elapsed / 1.32);
  const focus = down
    ? reduced()
      ? 1
      : ease(age / 0.24)
    : slow
      ? 0.58 * (1 - ease((elapsed - 2.5) / 3))
      : 0;
  for (const [i, p] of lamps.entries()) {
    const [x, y] = screen(p),
      endpoint = i === 0 || i === 3;
    const near = cursor ? ease(1 - distance(cursor, [x, y]) / 78) : 0;
    const held = down && stroke.some((q) => distance(q, p) < 38);
    const echo = slow ? sunlight(echoTime, i) : 0;
    const fade = ease((age - 2.6) / 2.3);
    let power =
      (endpoint ? 0.55 : 0.5 - 0.34 * fade) + near * 0.56 + (held ? 0.4 : 0);
    if (!down) power += echo * 0.63;
    if (reached && i === start) power = 0.09;
    if (reached && i === end) power = 1.65;
    power = power * focus + (down ? 0 : near * 0.24);
    if (t - tapAt < 0.52 && distance(tapPoint, p) * view.s < 30)
      power += 0.65 * (1 - ease((t - tapAt) / 0.52));
    light(
      "gold",
      x,
      y,
      Math.min(1, view.s * 2) * (26 + 15 * power),
      0.58 * power,
    );
    light("hot", x, y, 7 + 6 * power, power);
    if (!down && miss >= 2 && elapsed < 5 && !endpoint) {
      const hint = reduced() ? 0.78 : 0.62 + 0.26 * cos(t * 2.8);
      fragments(p, lamps[i - 1], reduced() ? 0 : t, hint);
      fragments(p, lamps[i + 1], reduced() ? 0 : t, hint);
    }
  }
  g.restore();

  if (!down && t - tapAt < 0.4)
    light(
      "core",
      ...screen(tapPoint),
      12,
      0.48 * (1 - ease((t - tapAt) / 0.4)),
    );
  if (!camera.busy() || down) brush(t, cursor && cursor.map((n) => n / R));
  if (down) ink(stroke);
  else if (elapsed < 0.82) {
    const f = ease(elapsed / 0.82);
    ink(stroke, (1 - f) ** 2);
    if (!reduced()) {
      for (
        let i = 0;
        i < stroke.length;
        i += Math.max(1, Math.ceil(stroke.length / 42))
      ) {
        const [x, y] = screen(stroke[i]);
        light(
          "core",
          x + sin(3 * i) * 8 * f,
          y - (5 + 8 * abs(cos(i))) * f,
          3.5,
          0.6 * (1 - f),
        );
      }
    }
  }
}
// This is the next puzzle's small ripple on the floor, not the repair wave.
function ripple(age) {
  const [x, y] = screen([636, 790]);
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
// Absorb the stroke in drawing order, then carry its last glint from the
// snapped vertex to the precise point where the finger or mouse lifted.
function repair(age) {
  const warp = reduced() ? 1 : ease(age / 0.77);
  const flow = ease((age - 0.77) / 0.53);
  const points = match.snap;
  const head = flow * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(head));
  const moving = mix(points[i], points[i + 1], head - i);
  if (age < 0.77) ink(match.out.map((p, i) => mix(p, points[i], warp)));
  else if (flow < 1) ink([moving, ...points.slice(i + 1)], 1 - 0.4 * flow);
  g.save();
  g.globalCompositeOperation = "lighter";
  const reverse = distance(points[0], lamps[3]) < 1;
  for (let j = 0; j < 4; j++) {
    const [x, y] = screen(lamps[reverse ? 3 - j : j]);
    const v =
      (0.35 + 0.6 * ease((warp - j * 0.16) / 0.42)) *
      (1 - ease((flow - j / 3 + 0.12) / 0.2));
    light("gold", x, y, 22, v * 0.62);
    light("hot", x, y, 8, v);
  }
  if (age >= 0.77) {
    const [x, y] = screen(mix(moving, impact, ease((flow - 0.86) / 0.14)));
    const pinch = ease((age - 1.3) / 0.15);
    light("mist", x, y, 44 - 29 * pinch, 0.39);
    light("core", x, y, 21 - 14 * pinch, 0.92);
    light("gray", x, y, 7 - 4 * pinch, 1);
  }
  g.restore();
}
function unfocusedRoom() {
  room(scene.soft);
  sunOnGlass(view, sunTime);
}
function restoredRoom() {
  room(scene.edges);
  sunOnGlass(view, sunTime, true);
}
function tick() {
  if (!dlg.open) return;
  const t = now(),
    age = t - since;
  advanceSun(t);
  g.fillStyle = "#000";
  g.fillRect(0, 0, w, h);
  g.save();
  view.clip(g);
  if (scene)
    switch (phase) {
      case "observe":
      case "draw":
        unfocusedRoom();
        drawFocus(t, age);
        break;
      case "snap":
        unfocusedRoom();
        repair(age);
        if (age >= snapDuration) enter("reveal");
        break;
      case "reveal":
        if (age < waveDuration) {
          wave ??= createRefraction(scene, view, impact);
          wave.draw(age / waveDuration, sunTime);
          const k = 1 - ease(age / 0.36);
          light("core", ...screen(impact), 8 + 16 * (1 - k), k);
        } else {
          restoredRoom();
          if (age >= waveDuration + 1) enter("edges");
        }
        break;
      case "edges": {
        restoredRoom();
        ripple(age);
        if (age >= 9.5 && !camera.busy() && playerJourney) {
          g.restore();
          close();
          playerJourney.start(2);
          return;
        }
        break;
      }
    }
  if (phase === "observe" || phase === "draw" || released) seedLight(t);
  g.restore();
  frame = requestAnimationFrame(tick);
}
/*JOURNEY_JS*/
const playerJourney = mountJourney();
if (!play && !document.body.dataset.chapter) {
  const iris = el("iris");
  if (iris)
    iris.addEventListener("enter-boundary", () =>
      init(iris.roomPose, iris.sunStart),
    );
  else init();
}
