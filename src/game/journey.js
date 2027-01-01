// Shares the same room, math, eye, brush and pointer conventions as Boundary.
function mountJourney() {
  const panel = el("journey"),
    canvas = el("field"),
    g = canvas.getContext("2d"),
    exit = el("jExit"),
    modes = el("jModes"),
    whisper = el("jWhisper");
  const titles = [
    "苏醒",
    "边界",
    "明暗",
    "杂音",
    "萌芽",
    "流动",
    "重构",
    "新生",
  ];
  const trial = +document.body.dataset.chapter;
  const book = el("playMore");
  let w,
    h,
    cx,
    cy,
    R,
    id = null,
    frame,
    stage,
    phase,
    since,
    clock = 0,
    leafTime = 0,
    frameTime = 0,
    vision,
    mirror;
  let holdTimer = null,
    holdOrigin = null,
    origin,
    roomFrame,
    path = [],
    hover,
    paired,
    failures,
    lastFail,
    mode,
    stored,
    modeAt,
    foundAt,
    endingAt;
  // Only chapters 6–7 still require discovery before drawing an afterimage.
  const ready = () => (stage === 6 ? stored === 7 : foundAt !== null);
  const attention = () =>
    foundAt === null ? 0 : reduced() ? 1 : ease((now() - foundAt) / 0.65);
  // Positions and radii in the original room photograph. The same transform
  // is used to paint the prop, reconstruct its afterimage and score the pen.
  const props = [
    null,
    null,
    shardPose,
    [377.5, 527.5, (115 * 120) / 264],
    dewPose,
    [929, 397, 208],
    null,
    [1146, 750, 94],
  ];
  const sites = [
    null,
    null,
    null,
    null,
    null,
    null,
    null,
    [1146, 705, 130, 170],
  ];
  const fragmentSites = [
    [1375, 432, 65, 100],
    [715, 302, 75, 117],
    [94, 445, 84, 82],
  ];
  function interested(p) {
    if (!roomFrame.contains(p)) return false;
    const [x, y] = roomFrame.local(p);
    if (x < 0 || y < 0 || x > 1440 || y > 900) return false;
    const hit = ([u, v, a, b]) =>
      hypot(
        (x - u) / Math.max(a, 22 / roomFrame.s),
        (y - v) / Math.max(b, 22 / roomFrame.s),
      ) <= 1;
    return hit(stage === 6 ? fragmentSites[mode] : sites[stage]);
  }
  function remember(t, point) {
    if (phase !== "observe" || !interested(point)) return;
    if (stage === 6 && !(stored & (1 << mode))) {
      stored |= 1 << mode;
      panel.dataset.stored = stored;
    }
    foundAt = t;
    panel.dataset.found = "true";
    transition("closing");
  }
  function notice(t) {
    if (phase !== "observe") return;
    let text = "";
    if (stage === 6 && stored && stored !== 7 && t - modeAt > 0.8)
      text = `残影　${[1, 2, 4].filter((v) => stored & v).length} / 3　·　切换视野`;
    else if (foundAt === null && t - modeAt > 6 && t - modeAt < 13)
      text =
        stage === 6
          ? "切换视野，点击正确的位置"
          : "滚轮或双指放大，点击正确的位置";
    if (text !== whisper.textContent) whisper.textContent = text;
  }
  const px = ([x, y]) => [origin[0] + x * R, origin[1] + y * R];
  const unit = ([x, y]) => [(x - origin[0]) / R, (y - origin[1]) / R];
  const at = (e) => {
    const b = canvas.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  };

  /*BRUSH*/
  /*BLADES*/
  /*STROKE*/
  /*SHAPES*/
  /*VISION*/
  /*BOTANY*/
  /*HAND*/
  /*MIRROR*/
  /*MONITOR*/
  /*FRAGMENTS*/
  /*OBSERVE*/
  /*MOTION*/
  /*ENCOUNTER*/
  /*REFLECTION*/
  function align() {
    const prop = stage === 6 ? fragmentPose(mode) : props[stage];
    origin = roomFrame.point(prop);
    R = roomFrame.s * prop[2];
  }
  const explore = roomCamera(canvas, {
    enabled: () =>
      panel.open &&
      (phase === "observe" ||
        phase === "snap" ||
        phase === "reveal" ||
        (phase === "done" && stage !== 7)),
    update: (view) => {
      if (stage === 3 && phase === "observe") receiver?.move(view);
      roomFrame = view;
      align();
      if (directInk()) {
        hover = null;
        clearTrail();
      }
      if (stage === 5) {
        tracker ??= createTracker();
        tracker.reset();
      }
    },
    cursor: roomCursor(directInk, emit, clearTrail),
    pen: roomPen,
    release: (p) => {
      if (!directInk() && phase === "observe") remember(now(), p);
    },
  });
  function cancelHold() {
    clearTimeout(holdTimer);
    holdTimer = null;
    holdOrigin = null;
  }
  function startHold(p) {
    cancelHold();
    holdOrigin = p;
    holdTimer = setTimeout(() => {
      holdTimer = null;
      holdOrigin = null;
      openLetter();
    }, 1200);
  }
  function nearSignalLamp(p) {
    if (stage !== 7 || phase !== "done" || !mirror?.lampAt) return false;
    return distance(p, mirror.lampAt) <= Math.max(24, Math.min(w, h) * 0.032);
  }
  function resetPointer() {
    cancelHold();
    const old = id;
    id = null;
    if (old !== null && canvas.hasPointerCapture(old))
      canvas.releasePointerCapture(old);
    hover = null;
    clearTrail();
    mirror?.lift();
  }
  function resize() {
    if (!panel.open) return;
    resetPointer();
    path = [];
    lastFail = -50;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    cx = w / 2;
    const d = Math.min(2, devicePixelRatio);
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    explore.resize(w, h, phase === null ? {} : undefined);
    cy = roomFrame.eyeY;
    if (mirror) mirror = createMirror(mirror.mask());
    if (phase === "observe" && vision) {
      g.fillStyle = "#000";
      g.fillRect(0, 0, w, h);
      observe(now());
    }
  }
  let incompleteView;
  function transition(name) {
    resetPointer();
    phase = name;
    since = now();
    panel.dataset.phase = phase;
    // Keep a pinch or a pan alive across the two parts of a repair.
    if (name !== "reveal" && name !== "done") explore.reset();
    whisper.textContent = "";
    whisper.style.opacity = "1";
    const idle = name === "observe",
      draw = name === "draw";
    modes.hidden = stage !== 6 || !idle;
    exit.hidden = !book;
    canvas.focus({ preventScroll: true });
    if (draw) {
      incompleteView = shape(stage).some((p) => !roomFrame.contains(px(p)));
      path = [];
      lastFail = -20;
    }
    if (name === "done" && stage === 5) departureTime = clock;
    if (name === "mirror" && !mirror) mirror = createMirror();
  }
  function select(i) {
    mode = i;
    explore.reset();
    align();
    modeAt = now();
    foundAt = stored & (1 << mode) ? modeAt - 3 : null;
    panel.dataset.found = String(foundAt !== null);
    whisper.textContent = "";
    for (const [j, b] of [...modes.children].entries()) {
      b.setAttribute("aria-pressed", String(mode === j));
      b.classList.toggle("stored", !!(stored & (1 << j)));
    }
  }
  function start(n, elapsed = n === 2 ? 2.4 : 0) {
    cancelAnimationFrame(frame);
    explore.reset();
    phase = null;
    mode = 0;
    stage = n;
    if (n <= 4) leafTime = 0;
    stored = 0;
    failures = 0;
    mirror = null;
    paired = null;
    clock = elapsed;
    resetRoomInk();
    lastFail = -99;
    panel.dataset.stage = stage;
    panel.setAttribute("aria-label", titles[stage]);
    if (!panel.open) panel.showModal();
    if (book) choose(stage);
    resize();
    select(0);
    resetClues();
    transition("observe");
    if (!image.naturalWidth) {
      image.addEventListener(
        "load",
        () => {
          if (panel.open) start(stage);
        },
        { once: true },
      );
      return;
    }
    if (!scene) scene = roomLayers(image);
    if (!vision) vision = createVision(image);
    frameTime = modeAt = since = now();
    tick();
    if (n === 4) document.dispatchEvent(new Event("prepare-flow"));
  }
  function stop() {
    cancelAnimationFrame(frame);
    resetPointer();
    explore.reset();
    panel.close();
    mirror = null;
  }
  function action(b, fn) {
    b.onclick = fn;
    b.addEventListener(
      "touchend",
      (e) => {
        if (e.touches.length || !e.cancelable) return;
        const f = e.changedTouches[0];
        e.preventDefault();
        if (b.contains(document.elementFromPoint(f.clientX, f.clientY))) fn();
      },
      { passive: false },
    );
  }
  action(exit, stop);
  for (const [i, b] of [...modes.children].entries())
    action(b, () => {
      select(i);
      canvas.focus({ preventScroll: true });
    });
  if (book) book.onclick = () => start(+book.dataset.stage);
  panel.oncancel = (e) => {
    e.preventDefault();
    if (book) stop();
    else if (stage === 7 && phase === "done" && el("iris")) {
      stop();
      el("iris").dispatchEvent(new Event("restart-story"));
    } else start(stage);
  };
  panel.onkeydown = (e) => {
    if (e.key === "Enter" && !e.repeat && stage === 7 && phase === "done") {
      e.preventDefault();
      startHold(null);
      return;
    }
    if (stage === 6 && phase === "observe" && ["1", "2", "3"].includes(e.key))
      select(+e.key - 1);
  };
  panel.addEventListener("keyup", (e) => {
    if (e.key === "Enter" && holdTimer !== null) cancelHold();
  });
  window.addEventListener("resize", resize);
  canvas.onpointerdown = (e) => {
    if (directInk()) return;
    if (
      e.button !== 0 ||
      id !== null ||
      (!["draw", "mirror"].includes(phase) &&
        !(phase === "done" && stage === 7))
    )
      return;
    if (phase === "draw" && !roomFrame.contains(at(e))) return;
    canvas.focus({ preventScroll: true });
    id = e.pointerId;
    canvas.setPointerCapture(id);
    clearTrail();
    hover = null;
    const p = at(e);
    if (phase === "done") {
      if (nearSignalLamp(p)) startHold(p);
      return;
    }
    if (phase === "mirror") mirror.wipe(...p);
    else if (phase === "draw") {
      path = [unit(p)];
      lastFail = -99;
    }
  };
  canvas.onpointermove = (e) => {
    if (directInk()) return;
    if (id !== null && id !== e.pointerId) return;
    const p = at(e);
    if (holdTimer !== null) {
      if (!holdOrigin || distance(holdOrigin, p) > 8) cancelHold();
      return;
    }
    if (phase === "draw") {
      if (id === null) {
        if (e.pointerType !== "touch") {
          hover = unit(p);
          emit(p[0] - origin[0], p[1] - origin[1], now());
        }
      } else if (distance(unit(p), path.at(-1)) > 0.004 && path.length < 5000)
        path.push(unit(p));
    } else if (id !== null && phase === "mirror") mirror.wipe(...p);
  };
  window.addEventListener("blur", () => {
    cancelHold();
    if (panel.open && id !== null) {
      resetPointer();
      path = [];
    }
  });
  canvas.onpointerleave = () => {
    cancelHold();
    hover = null;
    clearTrail();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = (e) => {
    if (e.pointerId === id) {
      resetPointer();
      path = [];
    }
  };
  canvas.onpointerup = (e) => {
    if (id !== e.pointerId) return;
    const phaseAtRelease = phase;
    resetPointer();
    if (phaseAtRelease !== "draw") return;
    if (!ready()) {
      path = [];
      return;
    }
    path.push(unit(at(e)));
    paired = fitShape(stage, path);
    if (paired) transition("snap");
    else {
      lastFail = now();
      failures++;
    }
  };
  function aperture(k, paint) {
    if (k >= 1) {
      paint();
      return;
    }
    if (k <= 0) return;
    g.save();
    g.translate(cx, cy);
    g.globalAlpha = ease(k / 0.15);
    const hole = blades(k);
    g.globalAlpha = 1;
    g.clip(hole);
    g.translate(-cx, -cy);
    paint();
    g.restore();
  }
  function trace(start, end, power, offset = 0) {
    const list = shape(stage);
    const size = Math.min(1, Math.max(0.3, R / 75));
    g.save();
    g.globalCompositeOperation = "lighter";
    for (let i = start; i <= end; i++) {
      const [x, y] = list[i],
        f =
          power *
          (0.38 + 0.62 * sin((PI * (i - start)) / (end - start))) *
          (0.8 + 0.2 * cos(i * 3.2 + offset));
      light("gold", x * R, y * R, 10 * size, f * 0.21);
      light(
        "hot",
        x * R + 1.4 * size * cos(i * 8),
        y * R + 1.4 * size * sin(i * 19),
        3.4 * size,
        f * 0.62,
      );
    }
    g.restore();
  }
  function inner(t, age) {
    if (!ready() && !(stage === 6 && stored)) {
      whisper.textContent = age > 0.55 ? "还没有残影，请点击正确的位置" : "";
      return;
    }
    const more = failures > 0,
      help = failures > 1;
    const f = reduced() ? 0 : t;
    const pts = shape(stage);
    g.save();
    g.translate(...origin);
    const anchors = [null, null, [], [], [], [], [], [0, 120]][stage].slice();
    if (stage === 6) {
      // Retain each source in place, including when switching vision modes.
      // Once complete, register copies on the current fragment for the stroke.
      for (const [i, [a, b]] of fragments6.entries()) {
        if (!(stored & (1 << i))) continue;
        if (i !== mode) {
          const prop = fragmentPose(i);
          const [x, y] = roomFrame.point(prop);
          g.save();
          g.translate(x - origin[0], y - origin[1]);
          const scale = (prop[2] * roomFrame.s) / R;
          g.scale(scale, scale);
          trace(a, b, ready() ? 0.28 : 0.88, f);
          g.restore();
        }
        if (i === mode || ready()) {
          trace(a, b, i === mode ? 0.88 : 0.56, f);
          anchors.push(a, b);
        }
      }
    }
    if (id === null) {
      if (stage === 7 && more) anchors.push(32, 98, 142, 208);
      if (help && ready()) {
        const at = reduced() ? 0 : Math.floor(((age % 5) / 5) * 212);
        if (reduced())
          for (let i = 0; i <= 200; i += 40) trace(i, i + 19, 0.54);
        else trace(at, at + 28, 0.9, f);
      }
    }
    for (const i of anchors) {
      const [a, b] = pts[i],
        x = a * R,
        y = b * R;
      const near = hover ? ease(1 - distance(hover, [a, b]) / 0.36) : 0;
      const intensity = 0.68 + 0.15 * sin(f * 2.7 + i) + near * 0.27;
      const size = Math.min(1, Math.max(0.28, R / 90));
      light("gold", x, y, 32 * size, intensity * 0.58);
      light("hot", x, y, 10 * size, intensity);
    }
    if (id !== null) line(path, 0, 1);
    else line(path, 0, 1 - ease((t - lastFail) / 0.64));
    brush(t, id !== null ? path.at(-1) : hover);
    g.restore();
    const prompts = [
      "",
      "",
      "",
      "",
      "",
      "",
      "从外向内，让三段相接。",
      "这一次，记住它的轮廓。",
    ];
    if (ready() && id === null && incompleteView) {
      whisper.textContent = "残影超出了视野，即将睁眼，请拉远视角";
      return;
    }
    whisper.textContent = !ready()
      ? `残影　${[1, 2, 4].filter((v) => stored & v).length} / 3`
      : id === null &&
          more &&
          age > 1 &&
          t - lastFail > 0.45 &&
          t - lastFail < 3.8
        ? prompts[stage]
        : "";
  }
  function snap(age) {
    const k = reduced() ? 1 : ease(age / 0.77),
      alpha = 1 - ease((age - 1.03) / 0.32);
    g.save();
    g.translate(...origin);
    line(
      paired.out.map((p, i) => mix(p, paired.snap[i], k)),
      0,
      alpha,
    );
    g.restore();
    if (age > 0.77 && !reduced())
      light(
        "core",
        ...px(paired.snap[Math.floor(128 * clamp((age - 0.77) / 0.47))]),
        29,
        alpha,
      );
  }
  const durations = [
    0,
    0,
    waveDuration,
    waveDuration,
    7.8,
    waveDuration,
    4.8,
    7.6,
  ];
  // The repaired room rests briefly, then the next organ comes online without
  // asking the player to select a chapter.
  const rests = [0, 0, 3, 3, 2.4, 6, 2.4, 0];
  function tick() {
    if (!panel.open) return;
    const t = now(),
      age = t - since,
      dt = Math.min(stage === 3 ? 3.6 : 0.12, t - frameTime);
    frameTime = t;
    if (directInk()) advanceWorld(dt);
    else if (phase === "observe") clock += dt;
    g.fillStyle = "#000";
    g.fillRect(0, 0, w, h);
    g.save();
    if (
      !["mirror", "ending"].includes(phase) &&
      !(stage === 7 && ["reveal", "done"].includes(phase))
    )
      roomFrame.clip(g);
    switch (phase) {
      case "observe":
        observe(t);
        if (directInk()) drawRoomInk(t);
        else notice(t);
        break;
      case "closing":
        aperture(1 - ease(age / (reduced() ? 0.1 : 0.57)), () => observe(t));
        if (age >= (reduced() ? 0.11 : 0.6)) transition("draw");
        break;
      case "opening":
        aperture(ease(age / (reduced() ? 0.1 : 0.55)), () => observe(t));
        if (age >= (reduced() ? 0.11 : 0.56)) transition("observe");
        break;
      case "draw":
        if (directInk()) {
          observe(t);
          drawRoomInk(t);
          break;
        }
        inner(t, age);
        // Between fragments, or when the memory extends past the enlarged
        // frame, the eye reopens by itself so the view can be readjusted.
        if (
          id === null &&
          ((stage === 6 && stored !== 7 && age > (reduced() ? 0.8 : 1.8)) ||
            (ready() && incompleteView && age > (reduced() ? 0.9 : 1.5)))
        )
          transition("opening");
        break;
      case "snap":
        if (directInk()) {
          observe(t);
          roomSnap(age);
        } else snap(age);
        if (age >= (directInk() ? snapDuration : 1.36)) transition("reveal");
        break;
      case "reveal": {
        const end = durations[stage];
        const a = reduced() ? (age * end) / (stage === 4 ? 3 : 1.5) : age;
        if (stage === 4) {
          restoreLeaf(a);
        } else if (directInk()) {
          if (stage === 5) restoreMotion(clamp(a / end));
          else restoreVision(clamp(a / end));
          if (a >= end) refraction = null;
        } else aperture(ease(age / (reduced() ? 0.14 : 1.08)), () => reward(a));
        if (a >= end) transition(stage === 7 ? "mirror" : "done");
        break;
      }
      case "done":
        if (stage !== 7) {
          reward(durations[stage] + age);
          const rest = stage === 5 && reduced() ? 2.8 : rests[stage];
          if (age >= rest && !explore.busy()) {
            g.restore();
            // Preserve full time: the breeze (5.6 s) and dew (4.7 s) have
            // different periods. Only the butterfly resets at the crossing.
            const elapsed = stage === 4 ? age : stage < 4 ? clock : 0;
            if (stage >= 4) leafTime += clock - elapsed;
            if (
              stage === 4 &&
              document.getElementById("play")?.hasAttribute("data-story")
            ) {
              // Keep the two independent clocks: the butterfly already flew a
              // fraction of a loop while the water was on its own drip cycle.
              const detail = {
                clock: elapsed,
                leafTime,
                cursor: roomPointer,
                vision,
              };
              stop();
              document.dispatchEvent(new CustomEvent("enter-flow", { detail }));
              return;
            }
            start(stage + 1, elapsed);
            return;
          }
        } else ending(8 + age, age);
        break;
      case "mirror":
        mirror.draw(age, -1);
        if (age > 3 && mirror.progress() < 0.035)
          whisper.textContent = "按住，拂去灰尘";
        else whisper.textContent = "";
        if (mirror.progress() >= 0.32) {
          endingAt = age;
          transition("ending");
        }
        break;
      case "ending":
        ending(age);
        if (age > 7.5) transition("done");
        break;
    }
    if (directInk() && phase !== "draw") brush(t, roomPointer, false, 1);
    g.restore();
    frame = requestAnimationFrame(tick);
  }
  function ending(age, signalAge = null) {
    mirror.draw(endingAt + age, age, 1, signalAge);
    if (age > 5) {
      g.fillStyle = `rgba(0,0,0,${0.72 * ease((age - 5) / 2.6)})`;
      g.fillRect(0, 0, w, h);
      whisper.textContent = "我看见了。";
      whisper.style.opacity = ease((age - 5.3) / 1.75);
    }
  }
  if (trial >= 2 && trial <= 7) start(trial);
  return { start, stop };
}
