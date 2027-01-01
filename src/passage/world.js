import * as T from "three";
import { room } from "../scene/room.js";
import { anchors } from "./anchors.js";
import { annex } from "./annex.js";
import { generator } from "./generator.js";
import { wastes } from "./wastes.js";
import { hatch } from "./hatch.js";
import { lookingGlass } from "./lookingGlass.js";
import { sight } from "./sight.js";
import { wallNote } from "./wallNote.js";
const clamp = (x) => Math.max(0, Math.min(1, x));
export function buildWorld(canvas, art) {
  return room(canvas, (api) => {
    const { s, cam, renderer, sunPoint } = api;
    const boxes = [];
    const block = (x, z, w, d) =>
      boxes.push([x, z, w * 0.5 + 0.34, d * 0.5 + 0.34]);
    const tools = { ...api, block };
    for (const obstacle of [
      [-3.2, -0.46, 3.89, 1.43],
      [-5.62, -2.32, 4.1, 1.18],
      [7.25, -2.3, 1.67, 1.32],
      [5.9, -1.57, 1.4, 1.4],
      [4.36, 2.14, 2.4, 1.55],
      [-4.36, 2.14, 2.4, 1.55],
      [2.35, 22.52, 4.55, 0.97],
      [-2.85, -2.1, 3.9, 1.01],
    ])
      block(...obstacle);
    const history = anchors(tools, art);
    // No second sun over the basin. Drive the lens from the same distant
    // source the exterior shader uses beyond the rear door.
    const skyLight = new T.Vector3(0.065, 0.168, 1)
      .normalize()
      .multiplyScalar(68);
    const transmission = annex(tools),
      power = generator(tools);
    const gate = hatch(tools),
      outside = wastes(tools);
    const glass = lookingGlass({
      s,
      cam,
      renderer,
      shape: art.shape,
      actor: art.actor,
    });
    if (art.actor) {
      cam.layers.enable(1);
      s.add(art.actor.self);
    }
    const vision = sight();
    const indoor = s.fog.color.clone(),
      sand = new T.Color(0xc08860);
    const lamp = new T.Mesh(
      new T.SphereGeometry(0.046, 12, 10),
      new T.MeshBasicMaterial({ color: 0xffcb79 }),
    );
    lamp.position.set(4.5, 3.62, 22.13);
    s.add(lamp);
    const state = {
      opening: false,
      open: 0,
      firstPerson: false,
      inspecting: false,
      walking: false,
      gait: { phase: 0, forward: 1, side: 0, strength: 0 },
      age: -1,
      focus: 0,
      quiet: false,
    };
    const paper = wallNote(s, art.paragraphs);
    const pick = new T.Raycaster(),
      aim = new T.Vector2();
    pick.far = 4.1;
    function onNote(nx = 0, ny = 0) {
      const p = cam.position;
      if (p.z < 18.85 || p.z > 22.1 || Math.abs(p.x + 0.66) > 3.55)
        return false;
      cam.updateMatrixWorld();
      paper.updateWorldMatrix(true, false);
      pick.setFromCamera(aim.set(nx, ny), cam);
      return pick.intersectObject(paper, false).length !== 0;
    }
    const lampPoint = new T.Vector3();
    function onLamp(nx, ny) {
      if (nearby() !== "mirror") return false;
      lampPoint.copy(lamp.position).project(cam);
      return (
        lampPoint.z < 1 &&
        Math.hypot(
          (lampPoint.x - nx) * innerWidth,
          (lampPoint.y - ny) * innerHeight,
        ) < 48
      );
    }
    function free(x, z) {
      if (z < -2.48 || z > 30) return false;
      if (z < 23.64 && Math.abs(x) > 8.02) return false;
      if (z >= 23.64 && (x < -11.5 || x > 5.7)) return false;
      if (
        z > 22.02 &&
        z < 23.72 &&
        (!power.live || Math.abs(x + 4.5) > state.open * 1.8 - 0.44)
      )
        return false;
      return !boxes.some(
        ([cx, cz, w, d]) => Math.abs(x - cx) < w && Math.abs(z - cz) < d,
      );
    }
    function distanceTo(x, z) {
      return Math.hypot(cam.position.x - x, cam.position.z - z);
    }
    function facing(x, z) {
      const { position, rotation } = cam;
      return (
        ((position.x - x) * Math.sin(rotation.y) +
          (position.z - z) * Math.cos(rotation.y)) /
          Math.max(0.01, distanceTo(x, z)) >
        0.45
      );
    }
    function nearby() {
      if (cam.position.z >= 22.95) return "";
      if (onNote()) return "note";
      if (!power.solved && power.reachable()) return "generator";
      if (distanceTo(-4.5, 23) < 4.8 && facing(-4.5, 23) && !state.opening)
        return "door";
      if (distanceTo(2.35, 22.35) < 5.35 && facing(2.35, 22.35))
        return "mirror";
      return "";
    }
    return {
      organic: !!art.actor,
      state,
      power,
      free,
      nearby,
      onLamp,
      onNote,
      vision,
      glass,
      update(t) {
        const daylight = clamp((cam.position.z - 21.5) / 2.8);
        s.fog.color.copy(indoor).lerp(sand, daylight);
        s.fog.density = 0.014 + 0.009 * daylight;
        lamp.material.color.setScalar(
          0.07 + (state.quiet ? 0 : art.morsePower(art.deskCode, t)) * 1.6,
        );
        history(t);
        power.update(t, state.inspecting, state.quiet);
        transmission(power.powerAge, power.deniedAge, state.quiet);
        gate(state.open, power, state.quiet);
        outside(t, state.open);
        sunPoint.copy(cam.position).add(skyLight);
        const rayLength = (23 - cam.position.z) / skyLight.z;
        const sunX = cam.position.x + skyLight.x * rayLength;
        const sunY = cam.position.y + skyLight.y * rayLength;
        vision.uniforms.sunExposure.value =
          rayLength <= 0
            ? 1
            : clamp((1.8 * state.open - Math.abs(sunX + 4.5)) / 0.35) *
              clamp((4.9 - sunY) / 0.32);
        if (art.actor) {
          art.actor.pose(cam, t, state.gait);
          art.actor.self.visible = state.firstPerson;
        }
        glass.update(t, state.walking);
        vision.drive(t, state.age, daylight, state.focus, state.quiet);
      },
    };
  });
}
