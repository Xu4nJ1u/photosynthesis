// The room camera owns pointer capture, including a second finger taking
// over the gesture. Do not reset it while the pen is down or being cancelled.
const directInk = () => stage >= 2 && stage <= 5;
let worldSpeed, refraction, releasePoint, moved, tap, tapTime;
const normalLabel = canvas.getAttribute("aria-label");
function resetRoomInk() {
  worldSpeed = 1;
  refraction = releasePoint = tap = null;
  tapTime = -100;
  canvas.setAttribute(
    "aria-label",
    stage === 2
      ? "左键或单指沿着碎玻璃和倒影一笔画回起点。滚轮或双指缩放，放大后按住右键或双指平移，按 0 恢复全景。"
      : stage === 3
        ? "把电视留在画面中，停稳视野等待雪花退去。沿双峰波形从任一端用左键或单指画一笔。滚轮或双指缩放，右键或双指平移。"
        : stage === 4
          ? "观察滴水的叶子，等前方的叶片随风移开。左键或单指一笔补全整片叶缘。滚轮或双指缩放，按 0 恢复全景。"
          : stage === 5
            ? "观察蝴蝶两次飞过的交点，用左键或单指一笔画出它绕回原处的路线。滚轮或双指缩放，按 0 恢复全景。"
            : normalLabel,
  );
}
function advanceWorld(dt) {
  const target =
    phase === "reveal" && (stage === 4 || stage === 5)
      ? 0.2 + 0.8 * ease((frameTime - since - 1.4) / 1.4)
      : ["draw", "snap", "reveal"].includes(phase)
        ? 0.2
        : 1;
  const blend = 1 - Math.exp(-dt / 0.105);
  clock += target * dt + (worldSpeed - target) * 0.105 * blend;
  worldSpeed += (target - worldSpeed) * blend;
}
function penPhase(next) {
  phase = panel.dataset.phase = next;
  since = now();
  hover = null;
  clearTrail();
}
const roomPen = {
  ready: () => directInk() && phase === "observe" && !!vision,
  start(p) {
    penPhase("draw");
    path = [unit(p)];
    tapTime = lastFail = -100;
    moved = false;
  },
  move(p) {
    const q = unit(p);
    if (distance(path[0], q) * R > 4) moved = true;
    if (path.length < 5000 && distance(path.at(-1), q) * R > 0.35) path.push(q);
  },
  cancel() {
    path = [];
    if (phase === "draw") penPhase("observe");
  },
  end(p) {
    roomPen.move(p);
    const stop = unit(p);
    if (!moved) {
      tap = stop;
      tapTime = now();
      path = [];
    } else {
      if (distance(stop, path.at(-1)) > 0) path.push(stop);
      // Distortion and snow never alter the target or gate a valid stroke.
      paired =
        stage === 4
          ? fitDewLeaf(path, dewFlex(clock % dropPeriod))
          : fitShape(stage, path);
      if (paired) {
        releasePoint = roomFrame.local(p);
        transition("snap");
        return;
      }
      failures++;
      lastFail = now();
    }
    penPhase("observe");
  },
};
// Sweep only the real glass, leaving the fourth corner for the player to infer.
function breatheOnGlass(t) {
  const fade = phase === "snap" ? 1 - ease((t - since) / 0.6) : 1;
  if (fade <= 0) return;
  const cycle = (clock - 2.4 + dropPeriod) % dropPeriod;
  const size = Math.max(0.58, Math.min(1.6, roomFrame.s));
  g.save();
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 3; i++) {
    const [x, y] = px(shape(2)[i * 60]);
    const dt = cycle - (0.86 + i * 1.05);
    const breath = reduced() ? 0.55 : ease(1 - abs(dt) / (dt < 0 ? 0.84 : 1.1));
    const power = fade * breath;
    light("gray", x, y, size * (20 + 19 * breath), 0.4 * power, 0.85);
    light("gray", x, y, size * (7 + 7 * breath), 0.92 * power);
    light("gray", x, y, size * 19, 0.6 * power, 0.17);
  }
  g.restore();
}
function drawRoomInk(t) {
  const down = phase === "draw";
  const elapsed = t - lastFail;
  g.save();
  g.translate(...origin);
  g.lineJoin = g.lineCap = "round";
  if (tap && t - tapTime < 0.4)
    light(
      "core",
      tap[0] * R,
      tap[1] * R,
      13,
      0.52 * (1 - ease((t - tapTime) / 0.4)),
    );
  if (stage === 2 && !down && failures > 1 && elapsed < 4 && !reduced()) {
    // A missed loop gets a fleeting glimmer along the reflected edge only.
    const i = 120 + Math.floor(98 * ((elapsed / 2) % 1));
    trace(i, i + 21, 0.68 * ease(elapsed / 0.65) * ease(4 - elapsed), t);
  }
  line(path, 0, down ? 1 : (1 - ease(elapsed / 0.82)) ** 2);
  if (down) brush(t, path.at(-1), true);
  g.restore();
}
function roomSnap(age) {
  function ink(points, alpha = 1) {
    g.save();
    g.translate(...origin);
    g.lineCap = g.lineJoin = "round";
    line(points, 0, alpha);
    g.restore();
  }
  repair(age, g, light, paired, unit(roomFrame.point(releasePoint)), px, ink);
}
function restoreVision(progress) {
  refraction ??= createRefraction(
    g,
    stage === 2 ? scene.edges : vision.gray,
    vision.gray,
    releasePoint,
  );
  if (stage === 2) {
    let crest;
    const shown = refraction.draw(progress, roomFrame, (front) => {
      crest = front;
    });
    waterDetail(g, roomFrame, clock, null, shown([649, 516]));
    sensorNoise(g, roomFrame, frameTime, faintGrain, {
      front: crest,
      behind: 1,
    });
  } else {
    refraction.draw(progress, roomFrame, (front) => {
      leafRoom(vision.gray, 0, 0, true);
      sensorNoise(g, roomFrame, frameTime, 1, { front });
    });
  }
  if (!reduced() && progress < 0.1) {
    const k = ease(progress * 10);
    light("core", ...roomFrame.point(releasePoint), 8 + 16 * k, 1 - k);
  }
}
