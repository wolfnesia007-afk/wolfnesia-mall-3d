import * as THREE from "three";
import { MALL_FLOORS, MallFloorInfo } from "../data/mallData";

export interface ExteriorMall {
  group: THREE.Group;
  floorTargets: THREE.Mesh[];
  setHighlightedFloor: (hovered: number | null, selected: number) => void;
  update: (time: number, dt: number) => void;
}

function makeCrownSignTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 220;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0c111d";
  ctx.fillRect(0, 0, c.width, c.height);

  // Subtle gold border
  ctx.strokeStyle = "rgba(229,193,123,0.75)";
  ctx.lineWidth = 6;
  ctx.strokeRect(12, 12, c.width - 24, c.height - 24);

  // Glowing gold text
  ctx.shadowColor = "rgba(247, 223, 163, 0.85)";
  ctx.shadowBlur = 22;
  ctx.fillStyle = "#f7dfa3";
  ctx.font = "700 84px Georgia, serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("WOLFNESIA MALL", c.width / 2, 95);

  ctx.shadowBlur = 8;
  ctx.fillStyle = "#e5c17b";
  ctx.font = "600 26px sans-serif";
  ctx.fillText("3D SPECIALTY SHOPPING CENTER", c.width / 2, 168);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorLabelTexture(floor: MallFloorInfo): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "rgba(10, 14, 24, 0.86)";
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = floor.accentCss;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

  ctx.fillStyle = floor.accentCss;
  ctx.font = "700 36px sans-serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(floor.code, 28, c.height / 2);

  ctx.fillStyle = "#f8f5ee";
  ctx.font = "600 34px Georgia, serif";
  ctx.fillText(floor.name.toUpperCase(), 155, c.height / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCityWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#0e1422";
  ctx.fillRect(0, 0, c.width, c.height);

  for (let y = 10; y < c.height - 10; y += 18) {
    for (let x = 10; x < c.width - 10; x += 16) {
      const r = Math.random();
      if (r > 0.42) {
        const warm = r > 0.72;
        ctx.fillStyle = warm
          ? `rgba(255, 212, 148, ${(0.25 + Math.random() * 0.65).toFixed(2)})`
          : `rgba(155, 198, 255, ${(0.18 + Math.random() * 0.45).toFixed(2)})`;
        ctx.fillRect(x, y, 9, 11);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createExteriorMall(): ExteriorMall {
  const group = new THREE.Group();
  const floorTargets: THREE.Mesh[] = [];
  const floorBandMats = new Map<number, THREE.MeshStandardMaterial>();
  const floorGlowRings = new Map<number, THREE.MeshStandardMaterial>();

  let hoveredFloor: number | null = null;
  let selectedFloor = 2;

  // Reflective Dusk Plaza & Water Mirror Pool
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x151a24,
    roughness: 0.32,
    metalness: 0.25,
  });
  const ground = new THREE.Mesh(new THREE.CylinderGeometry(115, 115, 0.5, 48), groundMat);
  ground.position.y = -0.25;
  ground.receiveShadow = true;
  group.add(ground);

  // Reflecting Mirror Water Pool in front of Mall
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x182b44,
    roughness: 0.06,
    metalness: 0.85,
  });
  const waterPool = new THREE.Mesh(new THREE.BoxGeometry(32, 0.14, 15), waterMat);
  waterPool.position.set(0, 0.07, 21);
  waterPool.receiveShadow = true;
  group.add(waterPool);

  // Golden Water Pool Coping & Entrance Promenade
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: 0xdab469,
    roughness: 0.24,
    metalness: 0.88,
    emissive: 0x5c4112,
    emissiveIntensity: 0.35,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x262e3d,
    roughness: 0.3,
    metalness: 0.82,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x272c36,
    roughness: 0.55,
    metalness: 0.18,
  });

  const promenade = new THREE.Mesh(new THREE.BoxGeometry(28, 0.3, 14), stoneMat);
  promenade.position.set(0, 0.15, 10.5);
  promenade.receiveShadow = true;
  group.add(promenade);

  // Illuminated golden walkway strips
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0xffe4ad,
    emissive: 0xffc66d,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  for (const x of [-6.5, 6.5]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.05, 12.5), stripMat);
    strip.position.set(x, 0.32, 11);
    group.add(strip);
  }

  // Grand Mall Podium Base (y: 0 -> 4.2)
  const podium = new THREE.Mesh(new THREE.BoxGeometry(23, 4.2, 18), stoneMat);
  podium.position.set(0, 2.1, 0);
  podium.castShadow = true;
  podium.receiveShadow = true;
  group.add(podium);

  // Glowing Grand Entrance Atrium Arch
  const entranceGlass = new THREE.Mesh(
    new THREE.BoxGeometry(10.5, 3.4, 0.6),
    new THREE.MeshStandardMaterial({
      color: 0xffe0a6,
      emissive: 0xffbd66,
      emissiveIntensity: 1.15,
      roughness: 0.15,
      metalness: 0.3,
    })
  );
  entranceGlass.position.set(0, 1.9, 9.05);
  group.add(entranceGlass);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.32, 3.4), goldTrimMat);
  canopy.position.set(0, 3.85, 10.4);
  canopy.castShadow = true;
  group.add(canopy);

  // Podium Gold Columns
  for (const x of [-5.8, -2.9, 2.9, 5.8]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.9, 12), goldTrimMat);
    col.position.set(x, 1.95, 11.4);
    col.castShadow = true;
    group.add(col);
  }

  // Build the 4 Specialty Floors (Lt. 1 -> Lt. 4)
  const floorHeight = 6.2;
  const floorGap = 0.8;
  const startY = 4.5;

  MALL_FLOORS.forEach((f, idx) => {
    const yCenter = startY + idx * (floorHeight + floorGap) + floorHeight / 2;
    const width = 18.8 - idx * 0.75; // subtle architectural taper
    const depth = 14.4 - idx * 0.55;

    // Warm glowing interior core visible through curtain wall
    const coreMat = new THREE.MeshStandardMaterial({
      color: f.accentHex,
      emissive: f.accentHex,
      emissiveIntensity: idx === 1 ? 0.95 : 0.48,
      roughness: 0.35,
      metalness: 0.15,
    });
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(width - 1.1, floorHeight - 0.9, depth - 1.1),
      coreMat
    );
    core.position.set(0, yCenter, 0);
    group.add(core);

    // Reflective Blue-Gold Curtain Wall Glass Shell (raycast target!)
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x26486e,
      metalness: 0.22,
      roughness: 0.08,
      transmission: 0.36,
      transparent: true,
      opacity: 0.78,
      reflectivity: 0.95,
      emissive: f.accentHex,
      emissiveIntensity: idx === 1 ? 0.28 : 0.08,
    });
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(width, floorHeight, depth),
      glassMat
    );
    shell.position.set(0, yCenter, 0);
    shell.castShadow = true;
    shell.receiveShadow = true;
    shell.userData.floorNumber = f.floor;
    group.add(shell);
    floorTargets.push(shell);
    floorBandMats.set(f.floor, glassMat as unknown as THREE.MeshStandardMaterial);

    // Architectural Slab & Glowing Gold Accent Rim between floors
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.9, floorGap, depth + 0.9),
      steelMat
    );
    slab.position.set(0, yCenter + floorHeight / 2 + floorGap / 2, 0);
    slab.castShadow = true;
    group.add(slab);

    const rimMat = new THREE.MeshStandardMaterial({
      color: f.accentHex,
      emissive: f.accentHex,
      emissiveIntensity: idx === 1 ? 1.55 : 0.55,
      roughness: 0.2,
      metalness: 0.7,
    });
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.05, 0.22, depth + 1.05),
      rimMat
    );
    rim.position.set(0, yCenter - floorHeight / 2 - 0.1, 0);
    group.add(rim);
    floorGlowRings.set(f.floor, rimMat);

    // Vertical Curtain Wall Mullions (front & back + sides)
    const numFront = 7;
    for (let i = 0; i <= numFront; i++) {
      const mx = -width / 2 + (i / numFront) * width;
      const mullionFront = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, floorHeight + 0.1, 0.18),
        i === 0 || i === numFront ? goldTrimMat : steelMat
      );
      mullionFront.position.set(mx, yCenter, depth / 2 + 0.04);
      group.add(mullionFront);

      const mullionBack = mullionFront.clone();
      mullionBack.position.z = -depth / 2 - 0.04;
      group.add(mullionBack);
    }

    const numSide = 5;
    for (let i = 1; i < numSide; i++) {
      const mz = -depth / 2 + (i / numSide) * depth;
      const mLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, floorHeight + 0.1, 0.14),
        steelMat
      );
      mLeft.position.set(-width / 2 - 0.04, yCenter, mz);
      group.add(mLeft);

      const mRight = mLeft.clone();
      mRight.position.x = width / 2 + 0.04;
      group.add(mRight);
    }

    // Backlit Floor Specialty Fascia Sign on Front Facade
    const signTex = makeFloorLabelTexture(f);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 1.1), signMat);
    signMesh.position.set(0, yCenter + floorHeight / 2 + floorGap / 2, depth / 2 + 0.48);
    group.add(signMesh);
  });

  // Rooftop Sculptural Crown + WOLFNESIA MALL Sign
  const crownBaseY = startY + MALL_FLOORS.length * (floorHeight + floorGap);
  const crownCore = new THREE.Mesh(new THREE.BoxGeometry(14.5, 4.4, 10.6), steelMat);
  crownCore.position.set(0, crownBaseY + 2.2, 0);
  crownCore.castShadow = true;
  group.add(crownCore);

  // Crown Gold Fins
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 5.4, 11.4), goldTrimMat);
    fin.position.set(i * 2.1, crownBaseY + 2.7, 0);
    group.add(fin);
  }

  // Crown Sign Front & Back
  const crownSignTex = makeCrownSignTexture();
  const crownSignMat = new THREE.MeshBasicMaterial({ map: crownSignTex });
  const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 2.8), crownSignMat);
  frontSign.position.set(0, crownBaseY + 2.35, 5.45);
  group.add(frontSign);

  const backSign = new THREE.Mesh(new THREE.PlaneGeometry(13.2, 2.8), crownSignMat);
  backSign.position.set(0, crownBaseY + 2.35, -5.45);
  backSign.rotation.y = Math.PI;
  group.add(backSign);

  // Rooftop Spire Beacon
  const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.25, 7.5, 10), goldTrimMat);
  spire.position.set(0, crownBaseY + 8.1, 0);
  group.add(spire);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0 })
  );
  beacon.position.set(0, crownBaseY + 11.9, 0);
  group.add(beacon);

  // Surrounding Dusk City Skyline Silhouettes
  const cityTex = makeCityWindowTexture();
  const cityMat = new THREE.MeshStandardMaterial({
    color: 0x1a2335,
    map: cityTex,
    emissiveMap: cityTex,
    emissive: new THREE.Color(0xffd296),
    emissiveIntensity: 0.75,
    roughness: 0.45,
    metalness: 0.35,
  });

  // Deterministic pseudo-random skyline ring
  let seed = 42;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 38; i++) {
    const angle = (i / 38) * Math.PI * 2 + (rand() - 0.5) * 0.12;
    const dist = 42 + rand() * 48;
    const bw = 5 + rand() * 9;
    const bd = 5 + rand() * 9;
    const bh = 12 + rand() * 42;
    const bldg = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), cityMat);
    bldg.position.set(Math.cos(angle) * dist, bh / 2, Math.sin(angle) * dist);
    bldg.rotation.y = rand() * Math.PI;
    group.add(bldg);
  }

  // Plaza Warm Bollard Lights
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 1.2, 8), steelMat);
    bollard.position.set(i * 4.2, 0.6, 13.8);
    group.add(bollard);

    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), stripMat);
    lamp.position.set(i * 4.2, 1.28, 13.8);
    group.add(lamp);
  }

  return {
    group,
    floorTargets,
    setHighlightedFloor(hovered: number | null, selected: number) {
      hoveredFloor = hovered;
      selectedFloor = selected;
    },
    update(time: number, _dt: number) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
      for (const f of MALL_FLOORS) {
        const glassMat = floorBandMats.get(f.floor);
        const rimMat = floorGlowRings.get(f.floor);
        const isHovered = hoveredFloor === f.floor;
        const isSelected = selectedFloor === f.floor;
        if (glassMat) {
          const targetEmissive = isHovered ? 0.58 : isSelected ? 0.32 + pulse * 0.14 : 0.08;
          glassMat.emissiveIntensity += (targetEmissive - glassMat.emissiveIntensity) * 0.12;
        }
        if (rimMat) {
          const targetRim = isHovered ? 2.4 : isSelected ? 1.5 + pulse * 0.5 : 0.5;
          rimMat.emissiveIntensity += (targetRim - rimMat.emissiveIntensity) * 0.12;
        }
      }
      beacon.scale.setScalar(0.92 + 0.18 * pulse);
    },
  };
}
