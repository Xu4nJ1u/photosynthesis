import * as T from "three";
import { createGait, skinning } from "./gait.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// The stored scene is the unmodified local GLB. No URLs, texture downloads or
// skeleton assumptions: each vertex starts at its glTF position every frame.
export async function loadNaiwa(node) {
  if (!node) return null;
  const bytes = Uint8Array.from(atob(node.textContent), (c) => c.charCodeAt(0));
  const manager = new T.LoadingManager();
  manager.setURLModifier(() => {
    throw Error("The model must be self-contained");
  });
  const gltf = await new GLTFLoader(manager).parseAsync(bytes.buffer, "");
  const model = gltf.scene.getObjectByName("Static_Model");
  if (!model) throw Error("Missing static model root");
  const root = new T.Group();
  root.visible = false;
  root.add(model);
  // Remove the presentation yaw only. Match original eye line at y=3.27.
  const scale = 3.27 / (4.75 - 0.018475);
  model.rotation.set(0, 0, 0);
  model.scale.setScalar(scale);
  model.position.y = -0.018475 * scale;
  const gait = createGait(scale);
  const gesture = { value: new T.Vector3() },
    pupils = [];
  let body;
  model.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.castShadow = false;
    const mat = obj.material;
    const eye = mat.name === "Deep green pupils" || mat.name === "Olive irises";
    if (mat.name === "Deep green pupils") pupils.push(obj);
    if (mat.name === "Naiwa golden skin") body = obj;
    // Blend the head motion into the shoulders. Mouth, pupils and irises
    // undergo exactly the same transform as the surrounding skin.
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, gait.uniforms, { gesture });
      shader.vertexShader =
        `uniform vec3 gesture;
        ${skinning}
        vec3 animateModel(vec3 point){
          float headWeight=smoothstep(3.22,4.26,point.y);
          ${eye ? "point.y = 4.75+(point.y-4.75)*gesture.z;" : ""}
          point.y-=3.73;
          point.yz=rotatePair(gesture.x*headWeight)*point.yz;
          point.xy=rotatePair(gesture.y*headWeight)*point.xy;
          point.y+=3.73;
          return walkPose(point);
        }\n` +
        shader.vertexShader
          .replace(
            "#include <defaultnormal_vertex>",
            `
          // Transport both tangents through the same deformation as the skin.
          vec3 axis=abs(objectNormal.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.);
          vec3 U=normalize(cross(axis,objectNormal))*.003;
          vec3 V=cross(objectNormal,U);
          vec3 P=animateModel(position);
          objectNormal=normalize(cross(animateModel(position+U)-P,animateModel(position+V)-P));
          #include <defaultnormal_vertex>`,
          )
          .replace(
            "#include <project_vertex>",
            `transformed=animateModel(transformed);
          #include <project_vertex>`,
          );
    };
    mat.customProgramCacheKey = () => (eye ? "naiwa-lens" : "naiwa-body");
  });
  if (!body || pupils.length !== 2) throw Error("Unexpected mesh layout");
  // The mirror looks back into a shaded aisle. This fill is visible solely
  // in the reflection pass where the actor is enabled.
  const fill = new T.PointLight(0xfff4d8, 6.2, 4.6, 1.7);
  fill.position.set(-1.35, 4.3, 2.4);
  root.add(fill);
  const bounce = new T.PointLight(0xffedc4, 4.4, 4.8, 1.6);
  bounce.position.set(0.85, 1.86, 2.94);
  root.add(bounce);
  // The room's shadows are baked once. These soft contacts belong to the
  // reflected actor only; a lifted foot casts a wider, fainter patch.
  const shadowTex = document.createElement("canvas");
  shadowTex.width = shadowTex.height = 96;
  const ink = shadowTex.getContext("2d");
  const falloff = ink.createRadialGradient(48, 48, 0, 48, 48, 48);
  falloff.addColorStop(0, "#160d07ed");
  falloff.addColorStop(0.38, "#180e09ab");
  falloff.addColorStop(1, "#241c1300");
  ink.fillStyle = falloff;
  ink.fillRect(0, 0, 96, 96);
  const map = new T.CanvasTexture(shadowTex);
  const contacts = [-1, 1].map((side) => {
    const pad = new T.Mesh(
      new T.PlaneGeometry(0.8, 1.04),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    );
    pad.rotation.x = -Math.PI / 2;
    root.add(pad);
    const offset =
      side > 0 ? gait.uniforms.leftFoot.value : gait.uniforms.rightFoot.value;
    return () => {
      pad.position.set(
        scale * (side * 0.684 + offset.x),
        0.024,
        scale * (0.014 + offset.z),
      );
      pad.material.opacity = 0.83 - 1.94 * offset.y;
      pad.scale.setScalar(1 + offset.y);
    };
  });
  // A headless first-person copy shares the original vertices and pose. Only
  // the player's camera sees layer 1, so no second body appears in the mirror.
  const self = body.clone();
  // Never show the inside of the neck when the eye looks straight down.
  self.material = body.material.clone();
  self.material.side = T.FrontSide;
  self.material.color.multiplyScalar(0.74);
  self.material.onBeforeCompile = body.material.onBeforeCompile;
  self.material.customProgramCacheKey = body.material.customProgramCacheKey;
  self.layers.set(1);
  self.scale.setScalar(scale);
  self.visible = false;
  const source = body.geometry;
  const visible = [];
  for (let i = 0; i < source.index.count; i += 3) {
    const a = source.index.getX(i),
      b = source.index.getX(i + 1),
      c = source.index.getX(i + 2);
    const y = source.attributes.position;
    if (Math.max(y.getY(a), y.getY(b), y.getY(c)) < 3.82) visible.push(a, b, c);
  }
  const lower = new T.BufferGeometry();
  for (const [name, attr] of Object.entries(source.attributes))
    lower.setAttribute(name, attr);
  lower.morphAttributes = source.morphAttributes;
  lower.morphTargetsRelative = source.morphTargetsRelative;
  lower.setIndex(visible);
  self.geometry = lower;
  self.morphTargetInfluences = body.morphTargetInfluences;
  const dir = new T.Vector3();
  const { clamp, smoothstep } = T.MathUtils;
  function pose(camera, t, motion) {
    gait.update(motion);
    for (const place of contacts) place();
    camera.getWorldDirection(dir);
    const yaw = Math.atan2(dir.x, dir.z),
      pos = camera.position;
    root.rotation.y = yaw;
    root.position.set(
      pos.x - 0.56 * Math.sin(yaw),
      0,
      pos.z - 0.56 * Math.cos(yaw),
    );
    // Looking down leans the eye over the stomach. Keep the neck stump
    // below the bottom ray, including on high-FOV landscape displays.
    const lean = 0.215 * smoothstep(-dir.y, 0.52, 0.96);
    self.position.copy(root.position);
    self.position.x -= lean * Math.sin(yaw);
    self.position.z -= lean * Math.cos(yaw);
    self.position.y = model.position.y;
    self.rotation.copy(root.rotation);
    const blink = (t + 0.23 * Math.sin(t * 0.85)) % 4.8;
    const eyesOpen =
      0.045 + 0.955 * smoothstep(Math.abs(blink - 3.36), 0.014, 0.115);
    const nod = -clamp(Math.asin(dir.y), -0.31, 0.37);
    const step = Math.sin(motion.phase) * motion.strength;
    gesture.value.set(
      nod + 0.012 * Math.sin(2 * t),
      0.035 * Math.sin(1.24 * t) + 0.032 * step,
      eyesOpen,
    );
    body.morphTargetInfluences[body.morphTargetDictionary.BellyPress] =
      0.085 * (1 - Math.cos(2.1 * t));
    for (const eye of pupils) {
      const { GazeX, GazeY } = eye.morphTargetDictionary;
      eye.morphTargetInfluences[GazeX] = 0.23 * Math.sin(t * 1.2);
      eye.morphTargetInfluences[GazeY] =
        clamp(dir.y, -0.45, 0.45) + 0.08 * Math.cos(1.79 * t);
    }
  }
  return { root, self, pose };
}
