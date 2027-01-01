import { buildWorld } from "./world.js";
import { rollCredits } from "./credits.js";
import { loadNaiwa } from "./naiwa.js";
import { lap } from "./lap.js";
import { alight } from "./alight.js";
import { controls } from "./walk.js";
const canvas = document.querySelector("#eye"),
  g = canvas.getContext("2d", { alpha: false });
const panel = document.querySelector("#play"),
  letter = document.querySelector("#lightLetter");
const wait = document.querySelector("#wait"),
  image = document.querySelector("#scene");
const space = document.createElement("canvas");
const { sin, cos, hypot, abs, PI } = Math,
  T = 2 * PI,
  clamp = (x) => Math.min(1, Math.max(0, x)),
  ease = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const now = () => performance.now() / 1000;
let safe = matchMedia("(prefers-reduced-motion: reduce)").matches;
const reduced = () => safe;
const R = 1,
  stage = 5;
let leafTime = 0;
const props = { 3: [377.5, 527.5, (115 * 120) / 264], 5: [929, 397, 208] };
/*ROOM_ART*/
let w,
  h,
  dpr,
  roomFrame,
  world,
  walk,
  vision,
  refraction,
  releasePoint,
  frameTime = 0;
let phase = "loading",
  since,
  clock = 0,
  previous = 0,
  penDown = false,
  path = [],
  match,
  impact,
  cursor,
  miss = -99,
  failures = 0,
  launchTime = 0,
  lastTip,
  speed = 1;
const drawing = () => phase === "observe";
const seated = () =>
  ["observe", "draw", "snap", "reveal", "done"].includes(phase);
const locationOf = () => props[5];
function enter(name) {
  phase = name;
  since = now();
  panel.dataset.phase = name;
  path = [];
  penDown = false;
  miss = -99;
  clearTrail();
}
function local(p) {
  const [x, y, r] = locationOf(),
    [u, v] = roomFrame.local(p);
  return [(u - x) / r, (v - y) / r];
}
function screen([a, b]) {
  const [x, y, r] = locationOf();
  return roomFrame.point([x + r * a, y + r * b]);
}
function ink(list, alpha = 1) {
  g.save();
  g.lineJoin = g.lineCap = "round";
  line(list.map(screen), 0, alpha);
  g.restore();
}
const optics = roomCamera(canvas, {
  enabled: () => seated() && !letter.open,
  update: (q) => {
    roomFrame = q;
    tracker?.reset();
    clearTrail();
  },
  cursor: {
    active: seated,
    update(p, trail) {
      cursor = p;
      if (p && trail) emit(...p, now());
      else if (!p) clearTrail();
    },
  },
  pen: {
    ready: drawing,
    start(p) {
      enter("draw");
      penDown = true;
      path = [local(p)];
    },
    move(p) {
      const q = local(p);
      if (path.length < 5000 && distance(path.at(-1), q) > 0.003) path.push(q);
    },
    cancel() {
      enter("observe");
    },
    end(p) {
      penDown = false;
      impact = local(p);
      path.push(impact);
      match = fitShape(stage, path);
      if (match) enter("snap");
      else {
        phase = panel.dataset.phase = "observe";
        miss = now();
        if (path.length > 4) failures++;
      }
    },
  },
});
function resize() {
  w = innerWidth;
  h = innerHeight;
  dpr = Math.min(2, devicePixelRatio, 2300 / w, 1700 / h);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  optics.resize(w, h);
}
function setFrame(width, height, aspect = width / height) {
  const { renderer, cam } = world;
  const ratio = Math.min(
    devicePixelRatio,
    1480 / width,
    960 / height,
    Math.sqrt(1280000 / (width * height)),
  );
  const widthPx = Math.round(width * ratio),
    heightPx = Math.round(height * ratio);
  if (space.width !== widthPx || space.height !== heightPx)
    renderer.setSize(widthPx, heightPx, false);
  cam.aspect = aspect;
  cam.updateProjectionMatrix();
}
function seatedCamera() {
  const { cam } = world;
  cam.position.set(0, 2.55, 7);
  cam.rotation.set(0.014, 0, 0, "YXZ");
  cam.fov = 51;
  setFrame(1440, 900);
}
// Called by the same motion renderer as the published chapter. Blend from
// photo to live geometry while the near wings have pulled the eye out of focus.
function encounter(age) {
  // Both views share the same seated projection of the basin. Blend the
  // close objects under the butterfly's near-focus blur before standing.
  const reveal = ease((age - 2.74) / 0.61);
  if (reveal > 0) {
    world.state.focus = 2.1;
    world.render(clock);
    g.save();
    g.globalAlpha = reveal;
    const rect = roomFrame.rect.map(
      (n, i) => n + (roomFrame.frame[i] - n) * reveal,
    );
    g.drawImage(space, ...rect);
    g.restore();
  }
  approach(age, launchTime);
}
function showSeated(age) {
  if (phase === "reveal") {
    restoreMotion(clamp(age / (safe ? 1.5 : 3.55)));
    if (age >= (safe ? 1.5 : 3.55)) {
      refraction = null;
      launchTime = clock;
      enter("done");
    }
  } else if (phase === "done") {
    movingRoom(motionClear, Math.min(age, 3.38));
    if (safe) {
      world.render(clock);
      g.save();
      g.globalAlpha = ease(age / 0.65);
      g.drawImage(space, ...roomFrame.frame);
      g.restore();
    }
    if (age >= (safe ? 0.65 : 3.38)) {
      optics.reset();
      enter("rise");
    }
  } else {
    movingRoom();
    if (phase === "snap") {
      repair(age, g, light, match, impact, screen, ink);
      if (age >= 1.45) {
        releasePoint = flightAt(impact);
        enter("reveal");
      }
    } else ink(path, penDown ? 1 : 1 - ease((now() - miss) / 0.65));
  }
  brush(now(), penDown ? screen(path.at(-1)) : cursor, penDown, 1);
}
// The first voluntary movement comes from the fingertip, not a new stroke.
// Shoulder pressure precedes each lift; on the first attempt the seat catches us.
function stand(elapsed) {
  const age = safe ? elapsed * 1.65 : elapsed;
  const { cam } = world;
  const look = ease(age / 2.03),
    release = ease((age - 5.46) / 0.93);
  const effort = ease((age - 6.35) / 0.79) - ease((age - 7.14) / 0.46);
  const k = ease((age - 7.49) / 1.68);
  const open = ease((age - 6.33) / 2.97);
  const frame = roomFrame.frame.map((n, i) => n + ([0, 0, w, h][i] - n) * open);
  const [left, top, width, height] = frame;
  const aspect = width / height;
  const dip = safe ? 0 : effort;
  cam.position.set(
    0,
    2.55 + 0.72 * k + 0.153 * dip,
    7 - 1.5 * k - 0.16 * dip - 0.1 * look * (1 - k),
  );
  cam.fov = 51 + 17 * open;
  const pitch = safe ? 0 : 0.76 * look - 0.155 * release + 0.068 * dip;
  cam.rotation.set(
    0.014 - pitch * (1 - k),
    -0.036 * Math.sin(PI * look),
    safe ? 0 : 0.012 * dip,
    "YXZ",
  );
  world.state.focus = 2.1 + 3.9 * k;
  g.save();
  g.beginPath();
  g.rect(...frame);
  g.clip();
  setFrame(1440, 1440 / aspect, aspect);
  world.render(clock);
  g.drawImage(space, ...frame);
  if (!safe) focusNear(1 - ease(age / 0.84));
  // The hands remain in body space while the room changes perspective.
  const s = Math.min(width / 1440, height / 900);
  g.translate(left + width * 0.5 - 720 * s, top + height - 900 * s);
  g.scale(s, s);
  const tip = lap(g, age, safe, world.organic);
  // Once airborne, the butterfly must not follow the fingers as they curl.
  if (age <= 4.05 || !lastTip) lastTip = tip;
  alight(g, age, lastTip, launchTime, safe, drawButterfly);
  g.restore();
  if (age >= 9.3) {
    enter("walk");
    canvas.focus({ preventScroll: true });
  }
}
function preview(key) {
  walk.cancel();
  optics.reset();
  refraction = null;
  const { cam, state } = world;
  state.age = -1;
  state.focus = 6;
  state.walking = false;
  state.gait.strength = 0;
  state.opening = false;
  state.open = 0;
  const [x, z] =
    key === "KeyM"
      ? [2.35, 18.9]
      : key === "KeyO"
        ? [-4.5, 19.72]
        : key === "KeyV"
          ? [2.2, -2.38]
          : [0, 5.5];
  cam.position.set(x, 3.27, z);
  cam.rotation.set(
    key === "KeyM" ? -0.11 : 0,
    key === "KeyV" ? 0 : Math.PI,
    0,
    "YXZ",
  );
  cam.fov = 68;
  if (key === "KeyG") {
    cam.position.set(0.25, 3.27, 12.86);
    cam.lookAt(-2.45, 1.84, 12.86);
    state.focus = 3;
  }
  if (key === "KeyN") {
    cam.position.set(-0.66, 3.27, 21.48);
    cam.lookAt(-0.66, 3.18, 22.96);
    state.focus = 1.48;
  }
  if (key === "KeyL") {
    cam.position.set(-0.15, 3.27, 1.42);
    cam.lookAt(-0.65, 1.86, -0.15);
    state.focus = 2.14;
  }
  enter("walk");
}
function releaseLock() {
  if (document.pointerLockElement === canvas) document.exitPointerLock();
}
// Enter the instrument only on deliberate interaction. Esc or tapping beside
// the housing returns to the exact same view without losing dial positions.
function inspectGenerator() {
  if (phase !== "walk" || world.power.solved) return;
  walk.cancel();
  releaseLock();
  world.state.walking = false;
  world.state.gait.strength = 0;
  world.state.inspecting = true;
  canvas.style.cursor = "default";
  enter("tune");
}
function leaveGenerator() {
  world.state.inspecting = false;
  world.power.select(-1);
  canvas.style.cursor = "";
  walk.cancel();
  enter("walk");
}
addEventListener(
  "keydown",
  (e) => {
    if (phase !== "tune" || e.altKey || e.metaKey || e.ctrlKey) return;
    if (
      ![
        "Escape",
        "KeyE",
        "Digit1",
        "Digit2",
        "Digit3",
        "Numpad1",
        "Numpad2",
        "Numpad3",
      ].includes(e.code)
    )
      return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === "Escape" || e.code === "KeyE") leaveGenerator();
    else world.power.rotate(Number(e.code.at(-1)) - 1, e.shiftKey ? -1 : 1);
  },
  true,
);
canvas.addEventListener("pointermove", (e) => {
  if (phase !== "tune") return;
  const hit = world.power.hit(e.clientX, e.clientY);
  world.power.select(hit);
  canvas.style.cursor = hit >= 0 ? "pointer" : "default";
});
canvas.addEventListener(
  "pointerdown",
  (e) => {
    if (phase !== "tune" || !e.isPrimary) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const hit = world.power.hit(e.clientX, e.clientY);
    if (hit === -2) leaveGenerator();
    else if (hit >= 0) world.power.rotate(hit, e.button === 2 ? -1 : 1);
  },
  true,
);
function openLetter() {
  releaseLock();
  walk.cancel();
  letter.showModal();
  letter.scrollTop = 0;
}
document.querySelector("#foldLetter").onclick = () => letter.close();
letter.onclose = () => canvas.focus();
addEventListener("keydown", (e) => {
  if (e.repeat || letter.open || e.ctrlKey || e.altKey || e.metaKey || !walk)
    return;
  if (e.code === "KeyR") {
    releaseLock();
    location.reload();
    return;
  }
  if (e.code === "KeyF") {
    safe = !safe;
    world.state.quiet = safe;
    return;
  }
  if (["credits", "end", "failure"].includes(phase)) return;
  if (phase === "tune") return;
  if (__PREVIEW__) {
    if (
      ["KeyP", "KeyM", "KeyO", "KeyV", "KeyL", "KeyG", "KeyN"].includes(e.code)
    )
      preview(e.code);
    if (e.code === "Enter" && drawing()) {
      const pts = shape(stage);
      match = { out: pts, snap: pts };
      impact = pts.at(-1);
      optics.reset();
      enter("snap");
    }
  }
});
function explore(age, dt) {
  const { state } = world;
  if (phase === "walk" && walk.move(dt)) {
    enter("failure");
    walk.cancel();
    releaseLock();
    age = 0;
  }
  if (phase === "failure") {
    // One last uninterrupted glimpse outside, then the channels disconnect.
    state.age = age - 1.35;
    if (state.age >= 6.05) {
      enter("credits");
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      rollCredits(document.getElementById("credits"), () => enter("end"));
      return;
    }
  }
  state.firstPerson = true;
  setFrame(w, h);
  world.render(clock);
  g.drawImage(space, 0, 0, w, h);
  const power = world.power;
  panel.dataset.power = power.live ? "live" : power.solved ? "starting" : "off";
  panel.dataset.door =
    state.open === 1 ? "open" : state.opening ? "opening" : "closed";
  if (phase === "tune") {
    panel.dataset.dials = power.settings;
    power.draw(g, w, h, age, safe);
    if (power.powerAge > 0.78) leaveGenerator();
  } else if (phase === "walk") walk.hud(g);
  else if (state.age > 4.6) {
    g.fillStyle = `rgba(0,0,0,${ease((state.age - 4.6) / 1.42)})`;
    g.fillRect(0, 0, w, h);
  }
}
function tick() {
  const t = now(),
    dt = Math.min(0.12, t - previous),
    age = t - since;
  previous = t;
  if (!letter.open && !document.hidden) {
    frameTime = t;
    const rate =
      phase === "reveal"
        ? 0.2 + 0.8 * ease((age - 1.4) / 1.4)
        : penDown || phase === "snap"
          ? 0.2
          : 1;
    speed += (rate - speed) * (1 - Math.exp(-dt / 0.105));
    clock += dt * speed;
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.save();
    if (seated()) {
      roomFrame.clip(g);
      showSeated(age);
    } else if (phase === "rise") stand(age);
    else if (phase === "walk" || phase === "tune" || phase === "failure")
      explore(age, dt);
    g.restore();
  } else since += dt;
  if (phase !== "credits" && phase !== "end") requestAnimationFrame(tick);
}
async function prepareWorld() {
  await image.decode();
  const actor = await loadNaiwa(document.getElementById("naiwa"));
  world = buildWorld(space, {
    shape,
    fractureLine,
    dewRim,
    dewFlex,
    fallPoint,
    dropPeriod,
    reduced,
    morsePower,
    deskCode,
    paragraphs: [...letter.querySelectorAll("p")].map((p) => p.textContent),
    actor,
  });
  world.state.quiet = safe;
  seatedCamera();
  world.render(0);
}
let ready;
function prepare() {
  // Warm the GLB and shaders during Sprout, without stealing its focus.
  ready ??= prepareWorld().then(
    () => null,
    (err) => err,
  );
  return ready;
}
async function start(detail = {}) {
  if (!panel.open) panel.showModal();
  panel.oncancel = (e) => e.preventDefault();
  const problem = await prepare();
  if (problem) throw problem;
  clock = detail.clock ?? 0;
  leafTime = detail.leafTime ?? 0;
  cursor = detail.cursor;
  resize();
  vision = detail.vision ?? createVision(image);
  tracker = createTracker();
  walk = controls(
    canvas,
    world,
    () => phase === "walk" && !letter.open,
    reduced,
    openLetter,
    inspectGenerator,
  );
  wait.hidden = true;
  canvas.focus();
  enter("observe");
  previous = now();
  tick();
  addEventListener("resize", resize);
}
function begin(detail) {
  start(detail).catch((err) => {
    console.error(err);
    wait.hidden = false;
    wait.textContent =
      "请用支持 WebGL 2 的 Edge 或 Chrome 打开，并启用图形加速。";
  });
}
if (__PREVIEW__) begin();
else {
  document.addEventListener("prepare-flow", prepare, { once: true });
  document.addEventListener("enter-flow", (e) => begin(e.detail), {
    once: true,
  });
}
