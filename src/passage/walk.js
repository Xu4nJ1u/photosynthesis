// No auto-walk or scripted turn towards the exit. Pointer lock is optional:
// drag and the arrow keys also work when a browser blocks it on file://.
export function controls(canvas, world, active, quiet, openLetter, inspect) {
  const { cam, state, glass } = world;
  const held = new Set(),
    ids = new Map();
  let stride = 0,
    stick = null,
    look = null,
    wipe = null,
    zoom = false,
    gateTime = 0,
    letterTimer;
  const clamp = (x, max) => Math.max(-max, Math.min(max, x));
  const turn = (dx, dy) => {
    cam.rotation.y -= dx;
    cam.rotation.x = clamp(cam.rotation.x - dy, 1.35);
  };
  const locked = () => document.pointerLockElement === canvas;
  const cancel = () => {
    clearTimeout(letterTimer);
    ids.clear();
    held.clear();
    stick = look = wipe = null;
    zoom = false;
    glass.lift();
  };
  function interact() {
    const near = world.nearby();
    if (near === "note") {
      openLetter();
      return true;
    }
    if (near === "generator") {
      inspect();
      return true;
    }
    if (near !== "door") return false;
    if (world.power.live) state.opening = true;
    else world.power.deny();
    return true;
  }
  function point(e) {
    return [e.clientX, e.clientY];
  }
  function screen(p) {
    return [(2 * p[0]) / innerWidth - 1, 1 - (2 * p[1]) / innerHeight];
  }
  const rub = (p) => glass.wipe(...screen(p));
  addEventListener("blur", cancel);
  document.addEventListener("pointerlockchange", cancel);
  document.addEventListener("visibilitychange", cancel);
  addEventListener("keydown", (e) => {
    if (!active() || e.altKey || e.metaKey || e.ctrlKey) return;
    held.add(e.code);
    if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    if (e.repeat) return;
    if (e.code === "KeyE" || e.code === "Space") interact();
    if (e.code === "Enter" && world.nearby() === "mirror")
      letterTimer = setTimeout(() => {
        if (world.nearby() === "mirror" && active()) openLetter();
      }, 1200);
  });
  addEventListener("keyup", (e) => {
    held.delete(e.code);
    if (e.code === "Enter") clearTimeout(letterTimer);
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!active()) return;
    const id = e.pointerId,
      touch = e.pointerType === "touch";
    if (!locked()) canvas.setPointerCapture(id);
    const p = locked() ? [innerWidth / 2, innerHeight / 2] : point(e);
    const data = { start: p, p, touch, drag: 0, button: e.button };
    ids.set(id, data);
    if (e.button === 0 && world.onNote(...screen(p))) {
      data.note = true;
      return;
    }
    if (e.button === 0 && world.onLamp(...screen(p))) {
      data.lamp = true;
      data.timer = setTimeout(() => {
        if (
          active() &&
          ids.get(id) === data &&
          data.drag <= 8 &&
          world.onLamp(...screen(p))
        )
          openLetter();
      }, 1200);
      return;
    }
    if (e.button === 0 && world.nearby() === "mirror" && rub(p)) {
      wipe = id;
      return;
    }
    if (touch && p[0] < innerWidth * 0.42 && stick === null) {
      stick = id;
      return;
    }
    if (look === null) look = id;
    if (e.button === 2) zoom = true;
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!active()) return;
    const id = e.pointerId,
      item = ids.get(id);
    if (locked() && !item) {
      turn(e.movementX * 0.0021, e.movementY * 0.0021);
      return;
    }
    if (!item) return;
    const dx = locked() ? e.movementX : e.clientX - item.p[0],
      dy = locked() ? e.movementY : e.clientY - item.p[1];
    item.p = locked()
      ? [
          Math.max(0, Math.min(innerWidth, item.p[0] + dx)),
          Math.max(0, Math.min(innerHeight, item.p[1] + dy)),
        ]
      : point(e);
    item.drag += Math.hypot(dx, dy);
    if (id === wipe) {
      rub(item.p);
      return;
    }
    if (id === look) {
      const k = locked()
        ? 0.0021
        : 3.7 / Math.max(480, Math.min(innerWidth, innerHeight));
      turn(k * dx, k * dy);
    }
  });
  function release(e) {
    const id = e.pointerId,
      item = ids.get(id);
    if (!item) return;
    ids.delete(id);
    if (item.note) {
      if (
        e.type === "pointerup" &&
        item.drag <= 8 &&
        active() &&
        world.onNote(...screen(item.p))
      )
        openLetter();
      return;
    }
    if (item.lamp) {
      clearTimeout(item.timer);
      return;
    }
    if (id === stick) stick = null;
    if (id === look) {
      look = null;
      zoom = false;
    }
    if (id === wipe) {
      wipe = null;
      glass.lift();
      return;
    }
    if (
      e.type !== "pointerup" ||
      !active() ||
      item.drag > 7 ||
      item.button !== 0 ||
      interact() ||
      locked() ||
      item.touch
    )
      return;
    if (world.nearby() !== "mirror")
      canvas.requestPointerLock?.()?.catch?.(() => {});
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    canvas.addEventListener(name, release);
  const key = (code) => Number(held.has(code));
  function move(dt) {
    const ctl = ids.get(stick);
    let right = key("KeyD") - key("KeyA"),
      forward = key("KeyW") - key("KeyS");
    if (ctl) {
      right += clamp((ctl.p[0] - ctl.start[0]) / 45, 1);
      forward += clamp((ctl.start[1] - ctl.p[1]) / 45, 1);
    }
    turn(
      (key("ArrowRight") - key("ArrowLeft")) * dt * 1.85,
      (key("ArrowDown") - key("ArrowUp")) * dt * 1.28,
    );
    const f = cam.rotation.y,
      speed =
        (dt * (world.organic ? 2.52 : 3.85)) /
        Math.max(1, Math.hypot(right, forward));
    const dx = speed * (right * Math.cos(f) - forward * Math.sin(f)),
      dz = speed * (-right * Math.sin(f) - forward * Math.cos(f));
    const pos = cam.position,
      x = pos.x,
      z = pos.z,
      n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.09));
    for (let i = 0; i < n; i++) {
      if (world.free(pos.x + dx / n, pos.z)) pos.x += dx / n;
      if (world.free(pos.x, pos.z + dz / n)) pos.z += dz / n;
    }
    const distance = Math.hypot(pos.x - x, pos.z - z);
    state.walking = distance > 0.00001;
    // Use displacement after collisions, not elapsed time or key state. One
    // half-cycle covers one 0.88-unit step, including when walking diagonally.
    const gait = state.gait;
    const blend = 1 - Math.exp(-dt * 14);
    if (state.walking) {
      const u = (pos.x - x) / distance,
        v = (pos.z - z) / distance;
      const response = gait.strength < 0.03 ? 1 : blend;
      gait.side += (-u * Math.cos(f) + v * Math.sin(f) - gait.side) * response;
      gait.forward +=
        (-u * Math.sin(f) - v * Math.cos(f) - gait.forward) * response;
      stride = (stride + (distance * Math.PI) / 0.88) % (Math.PI * 2);
    }
    gait.phase = stride;
    gait.strength += (Number(state.walking) - gait.strength) * blend;
    pos.y = 3.27 + (quiet() ? 0 : 0.025 * Math.cos(2 * stride) * gait.strength);
    if (state.opening) gateTime = Math.min(1, gateTime + dt / 2.1);
    else gateTime = 0;
    state.open = gateTime * gateTime * (3 - 2 * gateTime);
    cam.fov += ((zoom ? 44 : 68) - cam.fov) * (1 - Math.exp(-8 * dt));
    cam.updateProjectionMatrix();
    const near = world.nearby();
    // A close inspection of the leaf shouldn't retain the far wall's focus.
    const leafDistance = Math.hypot(pos.x + 0.65, pos.y - 1.9, pos.z + 0.16);
    const lookingAtLeaf =
      leafDistance < 3.5 &&
      ((pos.x + 0.65) * Math.sin(f) + (pos.z + 0.16) * Math.cos(f)) *
        Math.cos(cam.rotation.x) -
        (pos.y - 1.9) * Math.sin(cam.rotation.x) >
        0.88 * leafDistance;
    const focus = lookingAtLeaf
      ? leafDistance
      : near === "note"
        ? Math.hypot(pos.x + 0.66, pos.z - 22.98)
        : near === "generator"
          ? Math.hypot(world.power.distance(), 1.43)
          : near === "mirror"
            ? 22.35 - pos.z
            : near === "door"
              ? 23 - pos.z
              : zoom
                ? 2.1
                : 5.5;
    state.focus +=
      (Math.max(0.6, focus) - state.focus) * (1 - Math.exp(-dt * 8));
    return world.power.live && state.opening && pos.z > 25.1;
  }
  function hud(g) {
    const point = ids.get(wipe)?.p ?? [innerWidth / 2, innerHeight / 2];
    const near = world.nearby();
    // Once the glass is clear the reticle would sit on the reflected face.
    if (
      near === "mirror" &&
      glass.progress > 0.55 &&
      wipe === null &&
      stick === null
    )
      return;
    g.save();
    g.strokeStyle = "#071d1d9c";
    g.lineWidth = 1;
    g.fillStyle = near ? "#ffe6a3ee" : "#c1fafbbe";
    g.beginPath();
    g.arc(...point, near ? 3.1 : 2, 0, 7);
    g.fill();
    g.stroke();
    if (near) {
      g.strokeStyle = "#fff2be9c";
      g.beginPath();
      g.arc(...point, 9, 0, 7);
      g.stroke();
    }
    const pad = ids.get(stick);
    if (pad) {
      g.strokeStyle = "#defbf773";
      g.beginPath();
      g.arc(...pad.start, 45, 0, 7);
      g.stroke();
      g.beginPath();
      g.arc(...pad.p, 7, 0, 7);
      g.fill();
    }
    g.restore();
  }
  return { cancel, move, hud };
}
