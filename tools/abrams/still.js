import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// Fixed photographs, one camera per composition. +Z points to the viewer.
// x and top are offsets in normalized model space after rotation.
export const frames = {
  select: {
    width: 2240,
    height: 2000,
    pose: "ui_pose",
    yaw: -55,
    visible: 0.85,
    x: -0.01,
    top: 0.065,
  },
  left: {
    width: 1920,
    height: 1600,
    pose: "ui_shop_idle",
    yaw: 42,
    visible: 0.49,
    x: 0.04,
    top: 0.052,
  },
  right: {
    width: 1920,
    height: 1600,
    pose: "ui_shop_idle",
    time: 0.65,
    yaw: -34,
    visible: 0.49,
    x: 0.029,
    top: 0.052,
  },
  card: {
    width: 560,
    height: 760,
    pose: "ui_shop_idle",
    yaw: 25,
    visible: 0.249,
    x: 0.021,
    top: 0.017,
  },
};

export function studio(scene, sign, size = 3072) {
  const sun = new T.DirectionalLight(0xffe5bb, 4.05);
  sun.position.set(sign * 4.25, 4, 3.55);
  sun.castShadow = true;
  const shadow = sun.shadow;
  Object.assign(shadow.camera, {
    left: -0.7,
    right: 0.7,
    bottom: -0.7,
    top: 0.7,
    near: 3,
    far: 9,
  });
  shadow.camera.updateProjectionMatrix();
  shadow.mapSize.set(size, size);
  shadow.normalBias = 0.00065;
  shadow.bias = -0.000064;
  shadow.radius = 3.5;
  const blue = new T.DirectionalLight(0x99baff, 0.84);
  blue.position.set(-4 * sign, 1, 2);
  const edge = new T.DirectionalLight(0xffbd69, 11);
  edge.position.set(-2.75 * sign, 2.45, -4.4);
  const kicker = new T.DirectionalLight(0x8cd7ff, 4.4);
  kicker.position.set(3 * sign, 0.7, -4);
  scene.add(
    sun,
    blue,
    edge,
    kicker,
    new T.HemisphereLight(0xe6f3ff, 0x745057, 0.61),
  );
  // Two soft boxes for specular reflections on the gun, glasses and brass.
  const pixels = new Uint8Array(64 * 32 * 4);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 64; x++) {
      const soft =
        ((x > 10 && x < 18) || (x > 45 && x < 51)) && y > 8 && y < 26;
      const l = soft ? 250 : 14 + (80 * y) / 32;
      pixels.set([l, l * 0.96, l * 0.92, 255], (y * 64 + x) * 4);
    }
  const env = new T.DataTexture(pixels, 64, 32);
  env.mapping = T.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  scene.environment = env;
  scene.environmentIntensity = 0.25;
  return () => {
    sun.shadow.dispose();
    env.dispose();
  };
}

export async function prepare() {
  const asset = await new GLTFLoader().loadAsync("/tools/abrams/abrams.glb");
  const body = asset.scene;
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const mixer = new T.AnimationMixer(body);
  body.traverse((node) => {
    if (node.isMesh) {
      node.castShadow = node.receiveShadow = true;
      node.frustumCulled = false;
      const mat = node.material;
      if (mat.map) mat.map.anisotropy = 8;
      // Dark blue shadows, fine golden contour and a brighter eye glint.
      if (mat.emissiveMap) mat.emissiveIntensity = 2.25;
      mat.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          float facing = clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          float rim = pow(1.-facing, 3.75);
          vec3 ink = pow(max(outgoingLight,vec3(0.)),vec3(1.13))*1.16;
          float value=dot(ink,vec3(.2126,.7152,.0722));
          outgoingLight = mix(vec3(value),ink,1.095)
            + vec3(.003,.005,.012)*(1.-smoothstep(.01,.25,value))
            + vec3(.58,.29,.11)*rim*(.48+.52*normal.y);
          #include <opaque_fragment>
        `,
        );
      };
    }
  });
  return (key, scale) => {
    const shot = frames[key];
    const scene = new T.Scene();
    const dispose = studio(scene, key === "right" ? -1 : 1);
    mixer.stopAllAction();
    const clip = T.AnimationClip.findByName(asset.animations, shot.pose);
    mixer.clipAction(clip).reset().play();
    mixer.update(shot.time || 0);
    body.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(body, true);
    const center = new T.Group(),
      pivot = new T.Group();
    center.add(body);
    center.position.copy(bounds.getCenter(new T.Vector3())).negate();
    pivot.add(center);
    pivot.scale.setScalar(1 / (bounds.max.y - bounds.min.y));
    pivot.rotation.y = T.MathUtils.degToRad(shot.yaw);
    pivot.position.x = shot.x;
    scene.add(pivot);
    const half = (shot.visible * shot.width) / shot.height / 2;
    const top = 0.5 + shot.top;
    const camera = new T.OrthographicCamera(
      -half,
      half,
      top,
      top - shot.visible,
      0.1,
      20,
    );
    camera.position.z = 4;
    renderer.setSize(shot.width * scale, shot.height * scale, false);
    renderer.render(scene, camera);
    const png = renderer.domElement.toDataURL("image/png");
    body.removeFromParent();
    dispose();
    return png;
  };
}
