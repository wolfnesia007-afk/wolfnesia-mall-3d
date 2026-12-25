import * as THREE from "three";
import { RGBELoader } from "three/examples/jsm/loaders/RGBELoader.js";

export type LightingMode = "dusk" | "night" | "day";

export interface LightingRig {
  setMode: (mode: LightingMode) => void;
  getMode: () => LightingMode;
  loadHdri: (renderer: THREE.WebGLRenderer, onProgress?: (p: number) => void) => Promise<void>;
  setInteriorCurtainOpen: (openRatio: number) => void;
}

const SKY_PRESETS: Record<
  LightingMode,
  {
    topColor: number;
    horizonColor: number;
    bottomColor: number;
    fogColor: number;
    sunColor: number;
    sunIntensity: number;
    sunPos: [number, number, number];
    hemiSky: number;
    hemiGround: number;
    hemiIntensity: number;
    envIntensity: number;
    exposure: number;
  }
> = {
  dusk: {
    topColor: 0x0b1326,
    horizonColor: 0xc9734a,
    bottomColor: 0x151926,
    fogColor: 0x191d2d,
    sunColor: 0xffb370,
    sunIntensity: 2.35,
    sunPos: [28, 22, 24],
    hemiSky: 0x6f89c8,
    hemiGround: 0x3b2c22,
    hemiIntensity: 0.78,
    envIntensity: 1.05,
    exposure: 1.12,
  },
  night: {
    topColor: 0x050812,
    horizonColor: 0x1a2642,
    bottomColor: 0x070910,
    fogColor: 0x090d18,
    sunColor: 0x89b4ff,
    sunIntensity: 0.95,
    sunPos: [-22, 34, 18],
    hemiSky: 0x2c4270,
    hemiGround: 0x1b1613,
    hemiIntensity: 0.48,
    envIntensity: 0.58,
    exposure: 1.0,
  },
  day: {
    topColor: 0x2f6cb8,
    horizonColor: 0xdfe9f5,
    bottomColor: 0x8fa3b8,
    fogColor: 0xb9cce0,
    sunColor: 0xfff5e4,
    sunIntensity: 3.0,
    sunPos: [32, 46, 26],
    hemiSky: 0xdceeff,
    hemiGround: 0x7c6f61,
    hemiIntensity: 1.15,
    envIntensity: 1.25,
    exposure: 1.18,
  },
};

export function createLightingRig(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer
): LightingRig {
  let currentMode: LightingMode = "dusk";
  let curtainOpenRatio = 1;

  // Gradient Sky Dome
  const skyGeo = new THREE.SphereGeometry(220, 32, 20);
  const skyUniforms = {
    uTop: { value: new THREE.Color(SKY_PRESETS.dusk.topColor) },
    uHorizon: { value: new THREE.Color(SKY_PRESETS.dusk.horizonColor) },
    uBottom: { value: new THREE.Color(SKY_PRESETS.dusk.bottomColor) },
  };
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.55))
          : mix(uHorizon, uBottom, pow(clamp(-h, 0.0, 1.0), 0.45));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Lights
  const hemi = new THREE.HemisphereLight(0x6f89c8, 0x3b2c22, 0.78);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffb370, 2.35);
  sun.position.set(28, 22, 24);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 110;
  sun.shadow.camera.left = -28;
  sun.shadow.camera.right = 28;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -16;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rimLight = new THREE.DirectionalLight(0x7aa7ff, 0.75);
  rimLight.position.set(-26, 20, -24);
  scene.add(rimLight);

  scene.fog = new THREE.FogExp2(SKY_PRESETS.dusk.fogColor, 0.0068);

  const applyPreset = () => {
    const p = SKY_PRESETS[currentMode];
    skyUniforms.uTop.value.setHex(p.topColor);
    skyUniforms.uHorizon.value.setHex(p.horizonColor);
    skyUniforms.uBottom.value.setHex(p.bottomColor);
    if (scene.fog instanceof THREE.FogExp2) {
      scene.fog.color.setHex(p.fogColor);
    }
    const curtainFactor = 0.72 + 0.28 * curtainOpenRatio;
    sun.color.setHex(p.sunColor);
    sun.intensity = p.sunIntensity * curtainFactor;
    sun.position.set(...p.sunPos);
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiIntensity * (0.8 + 0.2 * curtainOpenRatio);
    scene.environmentIntensity = p.envIntensity;
    renderer.toneMappingExposure = p.exposure;
  };

  applyPreset();

  return {
    setMode(mode: LightingMode) {
      currentMode = mode;
      applyPreset();
    },
    getMode() {
      return currentMode;
    },
    setInteriorCurtainOpen(openRatio: number) {
      curtainOpenRatio = THREE.MathUtils.clamp(openRatio, 0, 1);
      applyPreset();
    },
    async loadHdri(r: THREE.WebGLRenderer, onProgress?: (p: number) => void) {
      try {
        const pmrem = new THREE.PMREMGenerator(r);
        pmrem.compileEquirectangularShader();
        const loader = new RGBELoader();
        const tex = await new Promise<THREE.DataTexture>((resolve, reject) => {
          loader.load(
            "/assets/hdri/venice_sunset_1k.hdr",
            (t) => resolve(t),
            (ev) => {
              if (ev.total > 0 && onProgress) onProgress(ev.loaded / ev.total);
            },
            (err) => reject(err)
          );
        });
        const envRT = pmrem.fromEquirectangular(tex);
        scene.environment = envRT.texture;
        tex.dispose();
        pmrem.dispose();
        applyPreset();
      } catch (e) {
        console.warn("HDRI fallback active:", e);
      }
    },
  };
}
