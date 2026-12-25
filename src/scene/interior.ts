import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import {
  MALL_FLOORS,
  MALL_PRODUCTS,
  MallFloorInfo,
  SOFA_PALETTES,
  TABLE_FINISHES,
} from "../data/mallData";

export interface InteriorMall {
  group: THREE.Group;
  interactiveTargets: THREE.Object3D[];
  loadAssets: (onProgress?: (label: string, ratio: number) => void) => Promise<void>;
  setFloorTheme: (floor: MallFloorInfo) => void;
  triggerProduct: (productId: string) => string;
  getProductStateText: (productId: string) => string;
  update: (time: number, dt: number) => void;
  onCurtainChange?: (openRatio: number) => void;
}

function loadPbrSet(
  loader: THREE.TextureLoader,
  folder: string,
  repeatX: number,
  repeatY: number
) {
  const prep = (url: string, isColor: boolean) => {
    const tex = loader.load(url);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  return {
    map: prep(`/assets/textures/${folder}/diff.jpg`, true),
    normalMap: prep(`/assets/textures/${folder}/nor.jpg`, false),
    roughnessMap: prep(`/assets/textures/${folder}/rough.jpg`, false),
  };
}

function makeBannerTexture(floor: MallFloorInfo): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#10141f";
  ctx.fillRect(0, 0, c.width, c.height);

  // Architectural gold frame
  ctx.strokeStyle = floor.accentCss;
  ctx.lineWidth = 5;
  ctx.strokeRect(14, 14, c.width - 28, c.height - 28);

  ctx.fillStyle = floor.accentCss;
  ctx.font = "700 26px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(`WOLFNESIA MALL · ${floor.code}`, c.width / 2, 68);

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 56px Georgia, serif";
  ctx.fillText(floor.name.toUpperCase(), c.width / 2, 138);

  ctx.fillStyle = "rgba(235,230,220,0.75)";
  ctx.font = "500 20px sans-serif";
  ctx.fillText(floor.bannerSubtitle, c.width / 2, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTenantPlaqueTexture(title: string, subtitle: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 140;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#121722";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = "rgba(229,193,123,0.65)";
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, c.width - 12, c.height - 12);

  ctx.fillStyle = "#f7dfa3";
  ctx.font = "700 38px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(title, c.width / 2, 62);

  ctx.fillStyle = "rgba(230,226,216,0.75)";
  ctx.font = "600 18px sans-serif";
  ctx.fillText(subtitle, c.width / 2, 106);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function normalizeModel(
  root: THREE.Object3D,
  targetSize: number,
  axis: "width" | "height" | "max" = "max",
  groundAtZero = true
) {
  const box = new THREE.Box3().setFromObject(root);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const currentDim =
    axis === "width"
      ? size.x
      : axis === "height"
      ? size.y
      : Math.max(size.x, size.y, size.z);
  const scale = currentDim > 0.0001 ? targetSize / currentDim : 1;
  root.scale.multiplyScalar(scale);

  // Recompute after scaling to center XZ and sit flush on y=0
  root.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(root);
  const center2 = new THREE.Vector3();
  box2.getCenter(center2);
  root.position.x -= center2.x;
  root.position.z -= center2.z;
  if (groundAtZero) {
    root.position.y -= box2.min.y;
  }
}

function tagProduct(obj: THREE.Object3D, productId: string, targets: THREE.Object3D[]) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.productId = productId;
      targets.push(m);
    }
  });
}

export function createInteriorMall(): InteriorMall {
  const group = new THREE.Group();
  const interactiveTargets: THREE.Object3D[] = [];
  const texLoader = new THREE.TextureLoader();
  const gltfLoader = new GLTFLoader();

  // Interactive states
  let sofaIndex = 0;
  let tableIndex = 0;
  let chairTargetAngle = -0.65;
  let chairCurrentAngle = -0.65;
  let lampLevel = 2; // 0 = off, 1 = soft, 2 = bright
  let fireOn = true;
  let curtainOpen = true;
  let curtainRatio = 1;
  let fountainOn = true;

  // References for live updates
  const sofaMeshes: THREE.Mesh[] = [];
  const tableMeshes: THREE.Mesh[] = [];
  let chairPivot = new THREE.Group();
  let lampLight = new THREE.PointLight(0xffd699, 14, 14, 1.5);
  let lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff0cc,
    emissive: 0xffcc77,
    emissiveIntensity: 2.2,
  });

  // Real CC0 Poly Haven PBR Material Sets
  const woodFloorTex = loadPbrSet(texLoader, "laminate_floor_02", 7, 5);
  const marbleTex = loadPbrSet(texLoader, "marble_01", 3, 4);
  const oakTex = loadPbrSet(texLoader, "oak_veneer_01", 2, 2);

  const floorMat = new THREE.MeshStandardMaterial({
    ...woodFloorTex,
    roughness: 0.55,
    metalness: 0.05,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    ...marbleTex,
    roughness: 0.22,
    metalness: 0.08,
  });
  const darkMarbleMat = new THREE.MeshStandardMaterial({
    ...marbleTex,
    color: 0x2c303a,
    roughness: 0.2,
    metalness: 0.16,
  });
  const oakMat = new THREE.MeshStandardMaterial({
    ...oakTex,
    roughness: 0.52,
    metalness: 0.06,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    color: 0xebe6dd,
    roughness: 0.82,
    metalness: 0.02,
  });
  const ceilingMat = new THREE.MeshStandardMaterial({
    color: 0xf4f0e8,
    roughness: 0.85,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd9b36c,
    roughness: 0.24,
    metalness: 0.88,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1e232e,
    roughness: 0.34,
    metalness: 0.78,
  });

  // --- ARCHITECTURE SHELL (18m wide x 12m deep x 4.5m tall + Sky Balcony) ---
  // Main Parquet Floor
  const mainFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.2, 12), floorMat);
  mainFloor.position.set(0, -0.1, 1);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Central Veined Marble Atrium Walkway
  const walkway = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.025, 11.8), marbleMat);
  walkway.position.set(0.5, 0.012, 1);
  walkway.receiveShadow = true;
  group.add(walkway);

  // Brass inlay strips along walkway
  for (const x of [-1.62, 2.62]) {
    const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 11.8), brassMat);
    inlay.position.set(x, 0.014, 1);
    group.add(inlay);
  }

  // Ceiling + Recessed Warm LED Cove
  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(18.4, 0.25, 12.4), ceilingMat);
  ceiling.position.set(0, 4.55, 1);
  group.add(ceiling);

  const coveMat = new THREE.MeshStandardMaterial({
    color: 0xffe4b5,
    emissive: 0xffc670,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  // Perimeter ceiling LED strips
  const coveFront = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.08, 0.14), coveMat);
  coveFront.position.set(0, 4.38, 6.2);
  group.add(coveFront);
  const coveBack = coveFront.clone();
  coveBack.position.z = -4.2;
  group.add(coveBack);
  const coveLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 10.6), coveMat);
  coveLeft.position.set(-8.2, 4.38, 1);
  group.add(coveLeft);
  const coveRight = coveLeft.clone();
  coveRight.position.x = 8.2;
  group.add(coveRight);

  // Left, Right, and Entry (South +Z) Walls
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 12.2), plasterMat);
  leftWall.position.set(-9, 2.3, 1);
  leftWall.receiveShadow = true;
  group.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.6, 12.2), plasterMat);
  rightWall.position.set(9, 2.3, 1);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  const southWall = new THREE.Mesh(new THREE.BoxGeometry(18.4, 4.6, 0.3), plasterMat);
  southWall.position.set(0, 2.3, 7);
  southWall.receiveShadow = true;
  group.add(southWall);

  // Fluted Architectural Oak Slat Feature Panels (Left & Right walls)
  for (let i = 0; i < 18; i++) {
    const slatL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.3, 0.11), oakMat);
    slatL.position.set(-8.8, 2.15, 2.4 + i * 0.22);
    slatL.castShadow = true;
    group.add(slatL);

    const slatR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 4.3, 0.11), oakMat);
    slatR.position.set(8.8, 2.15, -3.5 + i * 0.22);
    slatR.castShadow = true;
    group.add(slatR);
  }

  // Dynamic Backlit Floor Directory Banner on Entry Wall (visible when turning around) & Header Arch
  let bannerMat = new THREE.MeshBasicMaterial({
    map: makeBannerTexture(MALL_FLOORS[1]),
  });
  const headerBanner = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.35), bannerMat);
  headerBanner.position.set(0.5, 3.62, -4.65);
  group.add(headerBanner);

  const headerFrame = new THREE.Mesh(new THREE.BoxGeometry(5.78, 1.5, 0.12), darkMetalMat);
  headerFrame.position.set(0.5, 3.62, -4.74);
  group.add(headerFrame);

  // Tenant Plaques
  const montaraPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.65),
    new THREE.MeshBasicMaterial({
      map: makeTenantPlaqueTexture("MONTARA HOME", "FLAGSHIP FURNITURE · LT. 2"),
    })
  );
  montaraPlaque.position.set(-8.82, 3.4, -0.3);
  montaraPlaque.rotation.y = Math.PI / 2;
  group.add(montaraPlaque);

  const luminaPlaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.65),
    new THREE.MeshBasicMaterial({
      map: makeTenantPlaqueTexture("LUMINA ATELIER", "LIGHTING & WATER ART · LT. 2"),
    })
  );
  luminaPlaque.position.set(8.82, 3.4, 1.2);
  luminaPlaque.rotation.y = -Math.PI / 2;
  group.add(luminaPlaque);

  // --- PANORAMIC GLASS FACADE & SKY BALCONY (North -Z = -4.9) ---
  const glassFacadeMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad2f5,
    roughness: 0.06,
    metalness: 0.1,
    transparent: true,
    opacity: 0.24,
  });

  // Left & Right Panoramic Glass Panels (leaving central open doorway x: -1.4..2.4 to Sky Balcony)
  const glassLeft = new THREE.Mesh(new THREE.BoxGeometry(7.5, 4.4, 0.08), glassFacadeMat);
  glassLeft.position.set(-5.15, 2.2, -4.9);
  group.add(glassLeft);

  const glassRight = new THREE.Mesh(new THREE.BoxGeometry(6.5, 4.4, 0.08), glassFacadeMat);
  glassRight.position.set(5.65, 2.2, -4.9);
  group.add(glassRight);

  // Architectural Mullions along Panoramic Wall
  for (const mx of [-8.85, -5.2, -1.45, 2.4, 5.7, 8.85]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.5, 0.18), darkMetalMat);
    mullion.position.set(mx, 2.25, -4.9);
    group.add(mullion);
  }

  // Sky Balcony Deck (z: -4.9 -> -8.6)
  const balconyDeck = new THREE.Mesh(new THREE.BoxGeometry(18, 0.22, 3.8), darkMarbleMat);
  balconyDeck.position.set(0, -0.12, -6.8);
  balconyDeck.receiveShadow = true;
  group.add(balconyDeck);

  // Balcony Glass Balustrade + Brass Handrail
  const balustrade = new THREE.Mesh(new THREE.BoxGeometry(17.8, 1.05, 0.06), glassFacadeMat);
  balustrade.position.set(0, 0.52, -8.6);
  group.add(balustrade);
  const handrail = new THREE.Mesh(new THREE.BoxGeometry(18, 0.07, 0.1), brassMat);
  handrail.position.set(0, 1.08, -8.6);
  group.add(handrail);

  // Distant Dusk City Skyline Silhouette outside the Panoramic Window
  const skylineGroup = new THREE.Group();
  const skylineMat = new THREE.MeshStandardMaterial({
    color: 0x161f33,
    emissive: 0xffc078,
    emissiveIntensity: 0.22,
    roughness: 0.6,
  });
  for (let i = -9; i <= 9; i++) {
    const h = 14 + Math.abs(Math.sin(i * 1.7)) * 28;
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, h, 4.2), skylineMat);
    b.position.set(i * 6.5, h / 2 - 14, -46 - Math.abs(i % 3) * 10);
    skylineGroup.add(b);
  }
  group.add(skylineGroup);

  // --- INTERACTIVE 1: SMART MOTORIZED PANORAMIC CURTAINS ---
  const curtainMat = new THREE.MeshStandardMaterial({
    color: 0xd9cfc0,
    roughness: 0.88,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const curtainLeft = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.25, 0.12), curtainMat);
  curtainLeft.position.set(-6.8, 2.15, -4.65);
  group.add(curtainLeft);
  tagProduct(curtainLeft, "curtain", interactiveTargets);

  const curtainRight = new THREE.Mesh(new THREE.BoxGeometry(3.8, 4.25, 0.12), curtainMat);
  curtainRight.position.set(6.8, 2.15, -4.65);
  group.add(curtainRight);
  tagProduct(curtainRight, "curtain", interactiveTargets);

  // --- ZONA SOFA & LOUNGE: Area Rug ---
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.03, 4.4),
    new THREE.MeshStandardMaterial({ color: 0xcfc4b4, roughness: 0.95 })
  );
  rug.position.set(-3.4, 0.015, 0.5);
  rug.receiveShadow = true;
  group.add(rug);

  // --- INTERACTIVE 2: ARCHITECTURAL BIO-ETHANOL FIREPLACE (Left Wall) ---
  const fpGroup = new THREE.Group();
  fpGroup.position.set(-8.35, 0, -0.3);

  const fpMantel = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 2.4), darkMarbleMat);
  fpMantel.position.set(0, 1.3, 0);
  fpGroup.add(fpMantel);

  const fpBrassFrame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.88, 1.48), brassMat);
  fpBrassFrame.position.set(0.45, 0.95, 0);
  fpGroup.add(fpBrassFrame);

  const fpRecess = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.72, 1.32),
    new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.9 })
  );
  fpRecess.position.set(0.36, 0.95, 0);
  fpGroup.add(fpRecess);

  // Animated Fire Flames
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8c2b,
    transparent: true,
    opacity: 0.92,
  });
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 7), flameMat);
    f.position.set(0.42, 0.78, -0.45 + i * 0.18);
    fpGroup.add(f);
    flames.push(f);
  }

  // Rising Glowing Ember Particles
  const emberCount = 26;
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = 0.42 + (Math.random() - 0.5) * 0.18;
    emberPos[i * 3 + 1] = 0.75 + Math.random() * 0.55;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  const emberMat = new THREE.PointsMaterial({
    color: 0xffcf70,
    size: 0.045,
    transparent: true,
    opacity: 0.9,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  fpGroup.add(embers);

  const fireLight = new THREE.PointLight(0xff7d2c, 6.5, 9, 1.8);
  fireLight.position.set(0.9, 1.1, 0);
  fpGroup.add(fireLight);

  group.add(fpGroup);
  tagProduct(fpGroup, "fireplace", interactiveTargets);

  // --- ZONA MEJA & BAR (Right Side): Marble Tasting Island & Boutique Vitrines ---
  const barIsland = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.02, 4.0), marbleMat);
  barIsland.position.set(5.6, 0.51, 2.4);
  barIsland.castShadow = true;
  barIsland.receiveShadow = true;
  group.add(barIsland);

  const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 4.18), darkMarbleMat);
  barTop.position.set(5.6, 1.06, 2.4);
  group.add(barTop);

  // 3 Designer Brass Bar Stools
  for (const bz of [1.2, 2.4, 3.6]) {
    const stoolBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.05, 16), brassMat);
    stoolBase.position.set(4.55, 0.025, bz);
    group.add(stoolBase);
    const stoolStem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.7, 10), brassMat);
    stoolStem.position.set(4.55, 0.37, bz);
    group.add(stoolStem);
    const stoolSeat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.22, 0.09, 18),
      new THREE.MeshStandardMaterial({ color: 0x352c26, roughness: 0.55 })
    );
    stoolSeat.position.set(4.55, 0.74, bz);
    stoolSeat.castShadow = true;
    group.add(stoolSeat);
  }

  // --- INTERACTIVE 3: SERENITY MARBLE ATRIUM WATER FEATURE / FOUNTAIN ---
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(5.4, 0, -1.6);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.52, 28), marbleMat);
  basin.position.y = 0.26;
  fountainGroup.add(basin);

  const waterSurface = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.02, 0.06, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0x5ab8d6,
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.78,
    })
  );
  waterSurface.position.y = 0.48;
  fountainGroup.add(waterSurface);

  const spoutColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 1.15, 18), darkMarbleMat);
  spoutColumn.position.y = 0.72;
  fountainGroup.add(spoutColumn);

  const spoutRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.03, 10, 24), brassMat);
  spoutRing.rotation.x = Math.PI / 2;
  spoutRing.position.y = 1.3;
  fountainGroup.add(spoutRing);

  // Ripple ring
  const rippleRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.015, 8, 32),
    new THREE.MeshBasicMaterial({ color: 0xc2f0ff, transparent: true, opacity: 0.65 })
  );
  rippleRing.rotation.x = Math.PI / 2;
  rippleRing.position.y = 0.52;
  fountainGroup.add(rippleRing);

  // Water stream particles
  const dropCount = 48;
  const dropPos = new Float32Array(dropCount * 3);
  const dropVel: { angle: number; speed: number; phase: number }[] = [];
  for (let i = 0; i < dropCount; i++) {
    dropVel.push({
      angle: Math.random() * Math.PI * 2,
      speed: 0.22 + Math.random() * 0.22,
      phase: Math.random(),
    });
    dropPos[i * 3] = 0;
    dropPos[i * 3 + 1] = 1.3;
    dropPos[i * 3 + 2] = 0;
  }
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute("position", new THREE.BufferAttribute(dropPos, 3));
  const dropMat = new THREE.PointsMaterial({
    color: 0xd6f6ff,
    size: 0.055,
    transparent: true,
    opacity: 0.85,
  });
  const waterDrops = new THREE.Points(dropGeo, dropMat);
  fountainGroup.add(waterDrops);

  group.add(fountainGroup);
  tagProduct(fountainGroup, "fountain", interactiveTargets);

  // --- INTERIOR ARCHITECTURAL LIGHTING ---
  const atriumLight1 = new THREE.PointLight(0xffe1b0, 18, 22, 1.5);
  atriumLight1.position.set(0.5, 4.0, 2.5);
  group.add(atriumLight1);

  const atriumLight2 = new THREE.PointLight(0xffe6bd, 15, 20, 1.5);
  atriumLight2.position.set(5.2, 4.0, 0.5);
  group.add(atriumLight2);

  lampLight.position.set(-3.2, 3.0, 0.55);
  group.add(lampLight);

  // Floor Accent Strip Light (updates color when switching floors!)
  const floorAccentLight = new THREE.PointLight(MALL_FLOORS[1].accentHex, 10, 18, 1.6);
  floorAccentLight.position.set(0.5, 3.8, -3.5);
  group.add(floorAccentLight);

  // --- FLOATING GOLD HOTSPOT PINS FOR ALL 7 PRODUCTS ---
  const hotspots: { mesh: THREE.Mesh; baseY: number; phase: number }[] = [];
  const hotspotGeo = new THREE.OctahedronGeometry(0.11, 0);
  Object.values(MALL_PRODUCTS).forEach((prod, idx) => {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xf7dfa3,
      emissive: 0xe5b95c,
      emissiveIntensity: 1.4,
      roughness: 0.2,
      metalness: 0.85,
    });
    const pin = new THREE.Mesh(hotspotGeo, mat);
    pin.position.set(...prod.hotspotPos);
    pin.userData.productId = prod.id;
    group.add(pin);
    interactiveTargets.push(pin);
    hotspots.push({ mesh: pin, baseY: prod.hotspotPos[1], phase: idx * 0.9 });
  });

  // --- ASYNC LOAD REAL CC0 POLY HAVEN GLTF MODELS ---
  async function loadGltf(url: string): Promise<THREE.Group> {
    return new Promise((resolve, reject) => {
      gltfLoader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
    });
  }

  const instance: InteriorMall = {
    group,
    interactiveTargets,
    async loadAssets(onProgress) {
      const tasks: { label: string; run: () => Promise<void> }[] = [
        {
          label: "Memuat Sofa 3D (CC0 Poly Haven)...",
          run: async () => {
            const sofa = await loadGltf("/assets/models/sofa_03/sofa_03_1k.gltf");
            normalizeModel(sofa, 2.55, "width", true);
            const wrap = new THREE.Group();
            wrap.add(sofa);
            wrap.position.set(-3.5, 0.03, -0.4);
            wrap.rotation.y = 0.05;
            group.add(wrap);
            wrap.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                const m = c as THREE.Mesh;
                m.material = (m.material as THREE.Material).clone();
                sofaMeshes.push(m);
              }
            });
            tagProduct(wrap, "sofa", interactiveTargets);
          },
        },
        {
          label: "Memuat Kursi Lounge 3D...",
          run: async () => {
            const chair = await loadGltf("/assets/models/modern_arm_chair_01/modern_arm_chair_01_1k.gltf");
            normalizeModel(chair, 0.98, "width", true);
            chairPivot = new THREE.Group();
            chairPivot.add(chair);
            chairPivot.position.set(-1.2, 0.03, 0.9);
            chairPivot.rotation.y = chairCurrentAngle;
            group.add(chairPivot);
            tagProduct(chairPivot, "chair", interactiveTargets);
          },
        },
        {
          label: "Memuat Meja Kopi 3D...",
          run: async () => {
            const table = await loadGltf("/assets/models/coffee_table_round_01/coffee_table_round_01_1k.gltf");
            normalizeModel(table, 1.05, "width", true);
            const wrap = new THREE.Group();
            wrap.add(table);
            wrap.position.set(-3.2, 0.03, 1.45);
            group.add(wrap);
            wrap.traverse((c) => {
              if ((c as THREE.Mesh).isMesh) {
                const m = c as THREE.Mesh;
                m.material = (m.material as THREE.Material).clone();
                tableMeshes.push(m);
              }
            });
            tagProduct(wrap, "table", interactiveTargets);
          },
        },
        {
          label: "Memuat Lampu Gantung Modern 3D...",
          run: async () => {
            const lamp = await loadGltf("/assets/models/modern_ceiling_lamp_01/modern_ceiling_lamp_01_1k.gltf");
            normalizeModel(lamp, 1.05, "max", false);
            const wrap = new THREE.Group();
            wrap.add(lamp);
            wrap.position.set(-3.2, 3.65, 0.55);
            // Warm glowing diffuser bulb inside lamp
            const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 14), lampBulbMat);
            bulb.position.y = -0.22;
            wrap.add(bulb);
            group.add(wrap);
            tagProduct(wrap, "lamp", interactiveTargets);
          },
        },
        {
          label: "Memuat Tanaman Dekoratif 3D...",
          run: async () => {
            const plant = await loadGltf("/assets/models/potted_plant_02/potted_plant_02_1k.gltf");
            normalizeModel(plant, 1.55, "height", true);

            const p1 = plant.clone();
            p1.position.set(-6.4, 0, -3.2);
            group.add(p1);

            const p2 = plant.clone();
            p2.position.set(7.2, 0, -3.2);
            p2.rotation.y = 1.4;
            group.add(p2);

            const p3 = plant.clone();
            p3.position.set(-5.8, 0, -6.5);
            p3.scale.multiplyScalar(0.9);
            group.add(p3);
          },
        },
      ];

      for (let i = 0; i < tasks.length; i++) {
        onProgress?.(tasks[i].label, (i + 1) / tasks.length);
        try {
          await tasks[i].run();
        } catch (err) {
          console.warn("Asset load fallback:", tasks[i].label, err);
        }
      }
    },

    setFloorTheme(floor: MallFloorInfo) {
      const oldMap = bannerMat.map;
      bannerMat.map = makeBannerTexture(floor);
      bannerMat.needsUpdate = true;
      oldMap?.dispose();

      floorAccentLight.color.setHex(floor.accentHex);
      coveMat.emissive.setHex(floor.accentHex);
    },

    triggerProduct(productId: string) {
      switch (productId) {
        case "sofa": {
          sofaIndex = (sofaIndex + 1) % SOFA_PALETTES.length;
          const pal = SOFA_PALETTES[sofaIndex];
          sofaMeshes.forEach((m) => {
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat && mat.color) mat.color.setHex(pal.hex);
          });
          break;
        }
        case "chair": {
          chairTargetAngle += Math.PI / 4;
          break;
        }
        case "table": {
          tableIndex = (tableIndex + 1) % TABLE_FINISHES.length;
          const fin = TABLE_FINISHES[tableIndex];
          tableMeshes.forEach((m) => {
            const mat = m.material as THREE.MeshStandardMaterial;
            if (mat && mat.color) {
              mat.color.setHex(fin.hex);
              mat.roughness = fin.roughness;
              mat.metalness = fin.metalness;
            }
          });
          break;
        }
        case "lamp": {
          lampLevel = (lampLevel + 1) % 3;
          lampLight.intensity = lampLevel === 2 ? 14 : lampLevel === 1 ? 6.5 : 0;
          lampBulbMat.emissiveIntensity = lampLevel === 2 ? 2.4 : lampLevel === 1 ? 1.1 : 0.05;
          break;
        }
        case "fireplace": {
          fireOn = !fireOn;
          embers.visible = fireOn;
          flames.forEach((f) => (f.visible = fireOn));
          if (!fireOn) fireLight.intensity = 0;
          break;
        }
        case "curtain": {
          curtainOpen = !curtainOpen;
          break;
        }
        case "fountain": {
          fountainOn = !fountainOn;
          waterDrops.visible = fountainOn;
          rippleRing.visible = fountainOn;
          break;
        }
      }
      return instance.getProductStateText(productId);
    },

    getProductStateText(productId: string) {
      switch (productId) {
        case "sofa":
          return `Bahan Aktif: ${SOFA_PALETTES[sofaIndex].name}`;
        case "chair":
          return `Rotasi Kursi: ${Math.round(((chairTargetAngle * 180) / Math.PI) % 360)}°`;
        case "table":
          return `Finishing: ${TABLE_FINISHES[tableIndex].name}`;
        case "lamp":
          return lampLevel === 2
            ? "Lampu: Terang 100% (2700K)"
            : lampLevel === 1
            ? "Lampu: Hangat Redup 50%"
            : "Lampu: Mati";
        case "fireplace":
          return fireOn ? "Status: Api Bio-Ethanol Menyala" : "Status: Perapian Mati";
        case "curtain":
          return curtainOpen ? "Tirai: Terbuka (Panorama Senja)" : "Tirai: Tertutup (Privasi)";
        case "fountain":
          return fountainOn ? "Air Mancur: Mengalir Aktif" : "Air Mancur: Berhenti";
        default:
          return "";
      }
    },

    update(time: number, dt: number) {
      // Smooth lounge chair rotation
      chairCurrentAngle += (chairTargetAngle - chairCurrentAngle) * Math.min(1, dt * 6);
      chairPivot.rotation.y = chairCurrentAngle;

      // Smooth smart curtain slide
      const targetCurtain = curtainOpen ? 1 : 0;
      if (Math.abs(curtainRatio - targetCurtain) > 0.002) {
        curtainRatio += (targetCurtain - curtainRatio) * Math.min(1, dt * 4.5);
        // Open: tucked at +-6.8, narrow scaleX; Closed: expanded toward center
        const scaleX = THREE.MathUtils.lerp(1.45, 0.42, curtainRatio);
        curtainLeft.scale.x = scaleX;
        curtainRight.scale.x = scaleX;
        curtainLeft.position.x = THREE.MathUtils.lerp(-5.3, -7.8, curtainRatio);
        curtainRight.position.x = THREE.MathUtils.lerp(5.3, 7.8, curtainRatio);
        instance.onCurtainChange?.(curtainRatio);
      }

      // Fireplace animation
      if (fireOn) {
        fireLight.intensity = 6.0 + Math.sin(time * 13) * 1.1 + Math.cos(time * 21) * 0.6;
        flames.forEach((f, idx) => {
          const s = 0.8 + 0.35 * Math.sin(time * 12 + idx * 1.7);
          f.scale.set(0.9 + 0.15 * Math.cos(time * 9 + idx), s, 1);
        });
        const posArr = emberGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < emberCount; i++) {
          posArr[i * 3 + 1] += dt * (0.35 + (i % 5) * 0.08);
          if (posArr[i * 3 + 1] > 1.42) {
            posArr[i * 3 + 1] = 0.72;
            posArr[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
          }
        }
        emberGeo.attributes.position.needsUpdate = true;
      }

      // Fountain animation
      if (fountainOn) {
        const dArr = dropGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < dropCount; i++) {
          const v = dropVel[i];
          const t = (time * 0.85 + v.phase) % 1;
          const r = t * 0.82 * (0.6 + v.speed);
          const y = 1.32 + t * 0.55 - t * t * 1.38;
          dArr[i * 3] = Math.cos(v.angle) * r;
          dArr[i * 3 + 1] = Math.max(0.5, y);
          dArr[i * 3 + 2] = Math.sin(v.angle) * r;
        }
        dropGeo.attributes.position.needsUpdate = true;
        const rip = 0.55 + ((time * 0.7) % 1) * 0.9;
        rippleRing.scale.setScalar(rip);
        (rippleRing.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.75 - ((time * 0.7) % 1) * 0.75);
      }

      // Gently floating gold hotspot pins
      for (const h of hotspots) {
        h.mesh.position.y = h.baseY + Math.sin(time * 2.6 + h.phase) * 0.065;
        h.mesh.rotation.y = time * 1.4 + h.phase;
      }
    },
  };

  return instance;
}
