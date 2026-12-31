// The aperture stays fixed as the player explores the room. Only the source
// rectangle moves. Store its centre in room coordinates so resize is lossless.
function roomView(width, height, pose = {}) {
  const fit = Math.min(width / 1440, height / 900);
  const zoom = Math.min(5, Math.max(1, pose.zoom ?? 1));
  const s = fit * zoom;
  const bound = (v, half) =>
    Math.max(half / zoom, Math.min(2 * half - half / zoom, v));
  const u = bound(pose.u ?? 720, 720),
    v = bound(pose.v ?? 450, 450);
  const x = width / 2 - u * s,
    y = height / 2 - v * s;
  const frame = [
    (width - 1440 * fit) / 2,
    (height - 900 * fit) / 2,
    1440 * fit,
    900 * fit,
  ];
  return {
    s,
    x,
    y,
    zoom,
    u,
    v,
    frame,
    eyeY: height / 2 - frame[3] * 0.034,
    rect: [x, y, 1440 * s, 900 * s],
    point: ([a, b]) => [x + a * s, y + b * s],
    local: ([a, b]) => [(a - x) / s, (b - y) / s],
    contains: ([a, b]) =>
      a >= frame[0] &&
      a < width - frame[0] &&
      b >= frame[1] &&
      b < height - frame[1],
    clip(ctx) {
      ctx.beginPath();
      ctx.rect(...frame);
      ctx.clip();
    },
  };
}

// A gesture belongs to one tool until the last pointer lifts. A second
// finger takes over a tentative stroke without submitting it for scoring.
function roomCamera(canvas, { enabled, update, release, pen, cursor }) {
  const panel = canvas.closest("dialog");
  const fingers = new Map();
  let view,
    w,
    h,
    base,
    anchor,
    span,
    tool = null;
  const center = () => [w / 2, h / 2];
  const point = (e) => {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  const length = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  // The camera can be locked while the pointer is still free to move.
  if (cursor) {
    const track = (e) => {
      if (!panel.open || !cursor.active() || !view) return;
      const p = point(e);
      cursor.update(e.pointerType !== "touch" && view.contains(p) ? p : null,
        e.type === "pointermove" && !e.buttons);
    };
    for (const name of ["pointerenter", "pointerdown", "pointermove", "pointerup"])
      canvas.addEventListener(name, track);
    const hide = () => {
      // Closing one chapter can send a late leave after the next canvas opens.
      if (panel.open && cursor.active()) cursor.update(null);
    };
    canvas.addEventListener("pointerleave", hide);
    canvas.addEventListener("pointercancel", hide);
    window.addEventListener("blur", hide);
  }
  function display() {
    canvas.style.cursor = tool === "pan" && view.zoom > 1 && !cursor?.active()
      ? "grabbing" : "";
  }
  function apply(pose) {
    view = roomView(w, h, pose);
    canvas.dataset.zoom = String(view.zoom);
    display();
    update(view);
  }
  function reset() {
    const drawing = tool === "ink";
    tool = null;
    const ids = [...fingers.keys()];
    fingers.clear();
    for (const id of ids)
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    if (drawing) pen.cancel();
    display();
  }
  function resize(width, height, pose = view) {
    w = width;
    h = height;
    reset();
    apply(pose);
  }
  // Keep the world point under the pointer (or pinch midpoint) stationary.
  function transform(start, from, to, factor) {
    const zoom =
      start.zoom * factor < 1.000001 ? 1 : Math.min(5, start.zoom * factor);
    const s = (start.s * zoom) / start.zoom;
    const [u, v] = start.local(from);
    apply({ zoom, u: u + (w / 2 - to[0]) / s, v: v + (h / 2 - to[1]) / s });
  }
  function scale(factor, pivot = center()) {
    reset();
    transform(view, pivot, pivot, factor);
    canvas.focus({ preventScroll: true });
  }
  function gesture() {
    const [a, b] = fingers.values();
    return b
      ? [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], Math.max(1, length(a, b))]
      : [a, 0];
  }
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("pointerdown", (e) => {
    const second =
      e.pointerType === "touch" && fingers.size === 1 && tool !== "pan";
    if (
      (!enabled() && !(second && tool === "ink")) ||
      (fingers.size && !second)
    )
      return;
    const p = point(e);
    if (!view.contains(p) || (e.button !== 0 && e.button !== 2)) return;
    const drawing = e.button === 0 && pen?.ready();
    if (
      !second &&
      !drawing &&
      e.button === 0 &&
      !release &&
      e.pointerType !== "touch"
    )
      return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId, p);
    base = view;
    [anchor, span] = gesture();
    if (second) {
      if (tool === "ink") pen.cancel();
      tool = "pinch";
    } else if (e.button === 2) {
      tool = "pan";
      e.preventDefault();
    } else if (drawing) {
      tool = "ink";
      pen.start(p, e);
    } else tool = "tap";
    display();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!fingers.has(e.pointerId)) return;
    const p = point(e);
    fingers.set(e.pointerId, p);
    if (tool === "ink") {
      const batch = e.getCoalescedEvents?.();
      if (batch?.length) for (const sample of batch) pen.move(point(sample));
      else pen.move(p);
    } else if (tool === "pan" && base.zoom > 1) {
      transform(base, anchor, p, 1);
    } else if (tool === "pinch" && fingers.size === 2) {
      const [to, currentSpan] = gesture();
      transform(base, anchor, to, currentSpan / span);
    } else if (tool === "tap" && length(p, anchor) > 8) tool = "ignore";
  });
  canvas.addEventListener("pointerup", (e) => {
    if (!fingers.delete(e.pointerId)) return;
    // Never turn the remaining finger of a pinch into a stroke or a tap.
    if (fingers.size) {
      tool = "ignore";
      return;
    }
    const done = tool,
      p = point(e);
    tool = null;
    display();
    if (done === "ink") pen.end(p, e);
    else if (done === "tap" && length(p, anchor) <= 8 && view.contains(p))
      release?.(p);
  });
  for (const event of ["pointercancel", "lostpointercapture"])
    canvas.addEventListener(event, (e) => {
      if (fingers.has(e.pointerId)) reset();
    });
  window.addEventListener("blur", reset);
  canvas.addEventListener(
    "wheel",
    (e) => {
      const p = point(e);
      if (!view.contains(p) || !e.deltaY) return;
      e.preventDefault();
      if (!enabled() || fingers.size) return;
      const dy =
        e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1);
      scale(1.2 ** (-dy / 100), p);
    },
    { passive: false },
  );
  panel.addEventListener("keydown", (e) => {
    // Native dialog cancellation can be non-cancelable on a repeated Escape.
    // Handle it while this canvas owns focus, before the browser closes it.
    if (e.key === "Escape" && panel.open && panel.oncancel) {
      e.preventDefault();
      if (!e.repeat) panel.oncancel(e);
      return;
    }
    if (fingers.size || !enabled() || e.ctrlKey || e.metaKey || e.altKey)
      return;
    const key = e.key;
    const arrows = {
      ArrowLeft: [1, 0],
      ArrowRight: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    if (Object.hasOwn(arrows, key)) {
      if (view.zoom <= 1.000001) return;
      reset();
      const c = center();
      transform(
        view,
        c,
        arrows[key].map((v, i) => c[i] + v * view.frame[3] * 0.09),
        1,
      );
    } else if (["+", "=", "-", "0", "Home"].includes(key))
      scale(key === "-" ? 1 / 1.2 : ["0", "Home"].includes(key) ? 0 : 1.2);
    else return;
    e.preventDefault();
  });
  return { resize, reset, display, busy: () => fingers.size > 0 };
}
