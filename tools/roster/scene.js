import * as T from "three";
import { finishSpecial, addLining } from "./finishes.js";
import { studio } from "../abrams/still.js";

const renderer = new T.WebGLRenderer({
  alpha: true,
  antialias: true,
  preserveDrawingBuffer: true,
});
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.enabled = true;
const loader = new T.TextureLoader();
function color(arr) {
  return new T.Color().setRGB(...arr, T.SRGBColorSpace);
}
function finish(shader) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float rim=pow(1.-facing,4.);
    vec3 ink=pow(max(outgoingLight,vec3(0.)),vec3(1.09))*1.16;
    float value=dot(ink,vec3(.2126,.7152,.0722));
    outgoingLight=mix(vec3(value),ink,1.09)+vec3(.004,.005,.012)*(1.-smoothstep(.01,.25,value))+vec3(.42,.24,.11)*rim*(.54+.46*normal.y);
    #include <opaque_fragment>
  `,
  );
}
async function material(m, hasColor) {
  const base = m.color || [1, 1, 1];
  const vertex = hasColor && (m.vertex || (!m.map && !m.color));
  const mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    color: color(vertex && !m.map ? [1, 1, 1] : base).multiply(color(m.tint)),
    vertexColors: vertex,
    roughness: 0.79,
    metalness: /weapon|gun|sword|brass/.test(m.name) ? 0.23 : 0.028,
  });
  mat.onBeforeCompile = finish;
  await Promise.all(
    ["map", "normalMap", "aoMap", "alphaMap", "emissiveMap"].map(
      async (key) => {
        if (!m[key]) return;
        const tx = await loader.loadAsync("/baked/" + m[key]);
        tx.flipY = false;
        tx.wrapS = tx.wrapT = T.RepeatWrapping;
        tx.anisotropy = 4;
        if (key === "map") tx.colorSpace = T.SRGBColorSpace;
        mat[key] = tx;
      },
    ),
  );
  mat.normalScale.setScalar(0.48);
  mat.aoMapIntensity = 0.67;
  if (m.alphaMap) mat.alphaTest = 0.4;
  if (m.emissiveMap) {
    mat.emissive.copy(color(m.emission));
    mat.emissiveIntensity = 0.87;
  }
  if (m.name === "chrono_v2_headglass") {
    mat.emissive.set(0x562732);
    mat.emissiveIntensity = 0.44;
  }
  if (m.name === "viscous_glass") {
    mat.color.set(0x61e793);
    mat.roughness = 0.22;
  }
  if (m.name === "geist_arm") {
    mat.emissive.set(0x167d42);
    mat.emissiveIntensity = 0.8;
  }
  if (m.name === "blue_illum") {
    mat.color.set(0x67acff);
    mat.emissive.set(0x35acff);
  }
  if (/glass|lenses|glow|_outline/.test(m.name) || m.add || m.translucent) {
    mat.transparent = true;
    mat.opacity = m.name === "viscous_glass" ? 0.17 : m.add ? 0.28 : 0.46;
    mat.depthWrite = false;
    if (!m.map && !vertex && !m.color) mat.color.set(0x8bccc4);
  }
  finishSpecial(mat, m.name);
  return mat;
}
export async function load(meta, config, hi) {
  const data = await fetch("/baked/" + meta.id + ".bin").then((r) =>
    r.arrayBuffer(),
  );
  const attr = ([offset, size], n) =>
    new T.BufferAttribute(new Float32Array(data, offset, size), n);
  const materials = {},
    batch = [],
    body = new T.Group(),
    pending = [];
  for (const part of meta.meshes) {
    const g = new T.BufferGeometry();
    g.setAttribute("uv", attr(part.uv, 2));
    const rgb = attr(part.color, 3);
    const hasColor = rgb.array.some((x) => x > 0.05);
    const colors = new Float32Array(rgb.array.length);
    for (let i = 0; i < colors.length; i++)
      colors[i] = Math.pow(Math.max(0, rgb.array[i]), 1.95);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    const indices = new Uint32Array(
      part.groups.reduce((s, [k, [o, n]]) => s + n, 0),
    );
    let start = 0;
    const mats = [];
    for (const [key, [o, n]] of part.groups) {
      const m = meta.materials[key],
        handle = key + hasColor;
      indices.set(new Uint32Array(data, o, n), start);
      g.addGroup(start, n, mats.length);
      start += n;
      materials[handle] ??= material(m, hasColor);
      mats.push(materials[handle]);
    }
    g.setIndex(new T.BufferAttribute(indices, 1));
    pending.push(
      Promise.all(mats).then((values) => {
        const mesh = new T.Mesh(g, values);
        for (const [index, [key]] of part.groups.entries()) {
          const lining = addLining(mesh, index, meta.materials[key].name);
          if (lining) materials[key + "Lining"] = lining;
        }
        mesh.frustumCulled = false;
        mesh.castShadow = values.some((m) => !m.transparent);
        mesh.receiveShadow = true;
        body.add(mesh);
        batch.push({ part, g });
      }),
    );
  }
  await Promise.all(pending);
  const pivot = new T.Group();
  pivot.add(body);
  const scene = new T.Scene();
  scene.add(pivot);
  let side = 0,
    release,
    pose = -1;
  function shot(key) {
    const select = key === "select",
      card = key === "card",
      right = key === "right";
    const s = right ? -1 : 1;
    if (side !== s) {
      release?.();
      for (const obj of [...scene.children]) if (obj.isLight) scene.remove(obj);
      release = studio(scene, s, hi ? 2048 : 768);
      const fill = new T.DirectionalLight(0xffecdc, 0.79);
      fill.position.set(0, -1, 5);
      scene.add(fill);
      side = s;
    }
    const index = select ? (config.pickIndex ?? 0) : (config.talkIndex ?? 1);
    if (pose !== index) {
      for (const { part, g } of batch) {
        const attrs = part.poses[index];
        g.setAttribute("position", attr(attrs.position, 3));
        g.setAttribute("normal", attr(attrs.normal, 3));
        g.computeBoundingSphere();
      }
      pose = index;
    }
    const rig = meta.rig[index];
    const head = rig[config.head || "head"] || rig.baba_head;
    const orient = rig.eye_L && rig.eye_R ? "eye_" : "clavicle_";
    const L = rig[orient + "L"],
      R = rig[orient + "R"];
    const theta =
      L && R ? T.MathUtils.radToDeg(Math.atan2(R[2] - L[2], L[0] - R[0])) : 0;
    const overrides = config[key] ?? [];
    const yaw =
      overrides[0] ?? (select ? -16 : card ? 12 : right ? -34 : 34) - theta;
    const span = overrides[1] ?? (select ? 80 : card ? 33 : 48);
    const hOffset =
      overrides[2] ?? (select ? 0.5 : card ? 0.5 : right ? 0.46 : 0.54);
    const vOffset = overrides[3] ?? (select ? 0.226 : card ? 0.43 : 0.32);
    const [width, height] = hi
      ? select
        ? [2016, 1800]
        : card
          ? [560, 760]
          : [1728, 1440]
      : select
        ? [280, 250]
        : card
          ? [182, 247]
          : [300, 250];
    body.position.set(...head).negate();
    pivot.scale.setScalar(0.009);
    pivot.rotation.set(
      T.MathUtils.degToRad(overrides[4] || 0),
      T.MathUtils.degToRad(yaw),
      0,
      "XYZ",
    );
    const h = span * 0.009,
      w = (h * width) / height;
    const cam = new T.OrthographicCamera(
      -w * hOffset,
      w * (1 - hOffset),
      h * vOffset,
      -h * (1 - vOffset),
      0.05,
      20,
    );
    cam.position.z = 4;
    renderer.setSize(width, height, false);
    renderer.render(scene, cam);
    return [renderer.domElement.toDataURL("image/png"), Math.round(yaw)];
  }
  async function done() {
    release?.();
    for (const { g } of batch) g.dispose();
    for (const m of await Promise.all(Object.values(materials))) {
      for (const tex of Object.values(m)) if (tex?.isTexture) tex.dispose();
      m.dispose();
    }
  }
  return { shot, done };
}
