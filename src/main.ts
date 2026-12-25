import * as THREE from "three";
import "./style.css";
import { MALL_FLOORS, MALL_PRODUCTS, MALL_ZONES } from "./data/mallData";
import { createLightingRig, LightingMode } from "./scene/lighting";
import { createExteriorMall } from "./scene/exterior";
import { createInteriorMall } from "./scene/interior";
import { createNavigation } from "./controls/navigation";

const canvas = document.getElementById("webgl-canvas") as HTMLCanvasElement;
const loadingScreen = document.getElementById("loading-screen")!;
const loadingBarFill = document.getElementById("loading-bar-fill")!;
const loadingStatus = document.getElementById("loading-status")!;
const transitionVeil = document.getElementById("transition-veil")!;
const hoverTooltip = document.getElementById("hover-tooltip")!;
const compassRing = document.getElementById("compass-ring")!;
const controlsHint = document.getElementById("controls-hint")!;

// Exterior HUD
const exteriorFloorCard = document.getElementById("exterior-floor-card")!;
const exteriorDirectory = document.getElementById("exterior-directory")!;
const fcBadge = document.getElementById("fc-badge")!;
const fcTitle = document.getElementById("fc-title")!;
const fcDesc = document.getElementById("fc-desc")!;
const fcTenants = document.getElementById("fc-tenants")!;
const fcArea = document.getElementById("fc-area")!;
const btnEnterFloor = document.getElementById("btn-enter-floor")!;

// Interior HUD
const btnExitMall = document.getElementById("btn-exit-mall")!;
const floorSwitcher = document.getElementById("floor-switcher")!;
const interiorZones = document.getElementById("interior-zones")!;
const mobileJoystick = document.getElementById("mobile-joystick")!;
const joystickKnob = document.getElementById("joystick-knob")!;

// Product Card (Kartu Produk Etalase)
const productCard = document.getElementById("product-card")!;
const pcTenant = document.getElementById("pc-tenant")!;
const pcName = document.getElementById("pc-name")!;
const pcPrice = document.getElementById("pc-price")!;
const pcDesc = document.getElementById("pc-desc")!;
const pcState = document.getElementById("pc-state")!;
const pcClose = document.getElementById("pc-close")!;
const pcActionCustomize = document.getElementById("pc-action-customize")!;
const pcActionContact = document.getElementById("pc-action-contact")!;
const toastMsg = document.getElementById("toast-msg")!;

// Renderer
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// Scene & Camera
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  52,
  window.innerWidth / window.innerHeight,
  0.1,
  320
);

const lighting = createLightingRig(scene, renderer);
const exterior = createExteriorMall();
const interior = createInteriorMall();
interior.group.visible = false;
scene.add(exterior.group);
scene.add(interior.group);

interior.onCurtainChange = (ratio) => {
  if (interior.group.visible) {
    lighting.setInteriorCurtainOpen(ratio);
  }
};

const nav = createNavigation(camera, canvas, mobileJoystick, joystickKnob);

// App State
let selectedFloor = 2; // Default Flagship Lt. 2 Home & Living Gallery
let hoveredFloor: number | null = null;
let activeProductId: string | null = null;
let toastTimer: number | null = null;

function showToast(msg: string) {
  toastMsg.textContent = msg;
  toastMsg.classList.remove("hidden");
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMsg.classList.add("hidden");
  }, 3600);
}

function updateJoystickVisibility() {
  const isTouchOrNarrow = window.innerWidth <= 900 || "ontouchstart" in window;
  if (nav.getMode() === "interior" && isTouchOrNarrow) {
    mobileJoystick.classList.remove("hidden");
  } else {
    mobileJoystick.classList.add("hidden");
  }
}

function selectFloor(floorNum: number) {
  selectedFloor = floorNum;
  const info = MALL_FLOORS.find((f) => f.floor === floorNum) || MALL_FLOORS[1];

  fcBadge.textContent = info.badge;
  fcTitle.textContent = info.name;
  fcDesc.textContent = info.description;
  fcTenants.textContent = info.tenants;
  fcArea.textContent = info.areaInfo;

  exterior.setHighlightedFloor(hoveredFloor, selectedFloor);
  interior.setFloorTheme(info);

  document.querySelectorAll<HTMLButtonElement>(".dir-pill, .floor-pill").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.floor) === floorNum);
  });
}

function showProductCard(productId: string, stateText: string) {
  const prod = MALL_PRODUCTS[productId];
  if (!prod) return;
  activeProductId = productId;
  pcTenant.textContent = `${prod.tenant} · ${prod.floorLabel.toUpperCase()}`;
  pcName.textContent = prod.name;
  pcPrice.textContent = prod.priceRp;
  pcDesc.textContent = prod.description;
  pcState.textContent = stateText;
  pcActionCustomize.textContent = prod.actionLabel;
  productCard.classList.remove("hidden");
}

function enterMallFloor(floorNum = selectedFloor) {
  if (nav.getMode() !== "exterior") return;
  selectFloor(floorNum);
  const info = MALL_FLOORS.find((f) => f.floor === floorNum) || MALL_FLOORS[1];

  exteriorFloorCard.classList.add("hidden");
  exteriorDirectory.classList.add("hidden");
  hoverTooltip.classList.add("hidden");

  window.setTimeout(() => transitionVeil.classList.add("active"), 420);

  nav.startFlyIn(info.flyTargetY, () => {
    exterior.group.visible = false;
    interior.group.visible = true;
    lighting.setInteriorCurtainOpen(1);

    btnExitMall.classList.remove("hidden");
    floorSwitcher.classList.remove("hidden");
    interiorZones.classList.remove("hidden");
    controlsHint.textContent = "WASD / Panah: Jalan · Geser Mouse: Lihat · Klik Produk: Etalase & Kustomisasi";
    updateJoystickVisibility();

    window.setTimeout(() => transitionVeil.classList.remove("active"), 140);
  });
}

function exitToExterior() {
  if (nav.getMode() !== "interior") return;
  productCard.classList.add("hidden");
  activeProductId = null;
  btnExitMall.classList.add("hidden");
  floorSwitcher.classList.add("hidden");
  interiorZones.classList.add("hidden");
  mobileJoystick.classList.add("hidden");
  hoverTooltip.classList.add("hidden");

  transitionVeil.classList.add("active");
  window.setTimeout(() => {
    interior.group.visible = false;
    exterior.group.visible = true;
    lighting.setInteriorCurtainOpen(1);
    transitionVeil.classList.remove("active");

    nav.startFlyOut(() => {
      exteriorFloorCard.classList.remove("hidden");
      exteriorDirectory.classList.remove("hidden");
      controlsHint.textContent = "Geser untuk putar kamera · Klik lantai untuk detail";
    });
  }, 260);
}

// UI Event Listeners
btnEnterFloor.addEventListener("click", () => enterMallFloor(selectedFloor));
btnExitMall.addEventListener("click", () => exitToExterior());

document.querySelectorAll<HTMLButtonElement>(".dir-pill").forEach((btn) => {
  btn.addEventListener("click", () => selectFloor(Number(btn.dataset.floor)));
});

document.querySelectorAll<HTMLButtonElement>(".floor-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const f = Number(btn.dataset.floor);
    selectFloor(f);
    const info = MALL_FLOORS.find((x) => x.floor === f);
    if (info) showToast(`Beralih ke ${info.code} — ${info.name}`);
  });
});

document.querySelectorAll<HTMLButtonElement>(".zone-pill").forEach((btn) => {
  btn.addEventListener("click", () => {
    const z = MALL_ZONES.find((x) => x.id === btn.dataset.zone);
    if (!z) return;
    nav.glideToZone(z.pos, z.yaw, z.pitch);
    document.querySelectorAll(".zone-pill").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  });
});

document.querySelectorAll<HTMLButtonElement>(".light-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode as LightingMode;
    lighting.setMode(mode);
    document.querySelectorAll(".light-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
  });
});

pcClose.addEventListener("click", () => {
  productCard.classList.add("hidden");
  activeProductId = null;
});

pcActionCustomize.addEventListener("click", () => {
  if (!activeProductId) return;
  const stateText = interior.triggerProduct(activeProductId);
  pcState.textContent = stateText;
});

pcActionContact.addEventListener("click", () => {
  if (!activeProductId) return;
  const prod = MALL_PRODUCTS[activeProductId];
  if (prod) {
    showToast(`Permintaan detail "${prod.name}" (${prod.priceRp}) diteruskan ke ${prod.tenant}`);
  }
});

// Raycasting (Hover & Click)
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function setPointerFromEvent(e: PointerEvent) {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
}

canvas.addEventListener("pointermove", (e) => {
  setPointerFromEvent(e);
  raycaster.setFromCamera(pointer, camera);

  if (nav.getMode() === "exterior") {
    const hits = raycaster.intersectObjects(exterior.floorTargets, false);
    if (hits.length > 0) {
      const fNum = hits[0].object.userData.floorNumber as number;
      hoveredFloor = fNum;
      exterior.setHighlightedFloor(hoveredFloor, selectedFloor);
      const info = MALL_FLOORS.find((f) => f.floor === fNum);
      if (info) {
        hoverTooltip.textContent = `${info.code} · ${info.name}`;
        hoverTooltip.style.left = `${e.clientX}px`;
        hoverTooltip.style.top = `${e.clientY}px`;
        hoverTooltip.classList.remove("hidden");
      }
      canvas.classList.add("pointer-interactive");
    } else {
      if (hoveredFloor !== null) {
        hoveredFloor = null;
        exterior.setHighlightedFloor(null, selectedFloor);
      }
      hoverTooltip.classList.add("hidden");
      canvas.classList.remove("pointer-interactive");
    }
  } else if (nav.getMode() === "interior") {
    const hits = raycaster.intersectObjects(interior.interactiveTargets, false);
    if (hits.length > 0) {
      const pId = hits[0].object.userData.productId as string;
      const prod = MALL_PRODUCTS[pId];
      if (prod) {
        hoverTooltip.textContent = `${prod.name} · ${prod.priceRp}`;
        hoverTooltip.style.left = `${e.clientX}px`;
        hoverTooltip.style.top = `${e.clientY}px`;
        hoverTooltip.classList.remove("hidden");
      }
      canvas.classList.add("pointer-interactive");
    } else {
      hoverTooltip.classList.add("hidden");
      canvas.classList.remove("pointer-interactive");
    }
  }
});

canvas.addEventListener("pointerup", (e) => {
  if (nav.wasDragged()) return;
  setPointerFromEvent(e);
  raycaster.setFromCamera(pointer, camera);

  if (nav.getMode() === "exterior") {
    const hits = raycaster.intersectObjects(exterior.floorTargets, false);
    if (hits.length > 0) {
      const fNum = hits[0].object.userData.floorNumber as number;
      selectFloor(fNum);
    }
  } else if (nav.getMode() === "interior") {
    const hits = raycaster.intersectObjects(interior.interactiveTargets, false);
    if (hits.length > 0) {
      const pId = hits[0].object.userData.productId as string;
      const stateText = interior.triggerProduct(pId);
      showProductCard(pId, stateText);
    }
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateJoystickVisibility();
});

// Expose QA/debug hook
(window as any).__wolfnesiaMall = {
  enterFloor: (f = 2) => enterMallFloor(f),
  exit: () => exitToExterior(),
  selectProduct: (id: string) => {
    const s = interior.triggerProduct(id);
    showProductCard(id, s);
    return s;
  },
  setLighting: (m: LightingMode) => lighting.setMode(m),
  getMode: () => nav.getMode(),
};

// Boot & Asset Load
async function boot() {
  selectFloor(2);
  loadingBarFill.style.width = "20%";
  loadingStatus.textContent = "Memuat HDRI Senja (CC0 Poly Haven)...";

  await lighting.loadHdri(renderer, (p) => {
    loadingBarFill.style.width = `${20 + Math.round(p * 25)}%`;
  });

  await interior.loadAssets((label, ratio) => {
    loadingStatus.textContent = label;
    loadingBarFill.style.width = `${45 + Math.round(ratio * 55)}%`;
  });

  loadingBarFill.style.width = "100%";
  loadingStatus.textContent = "Wolfnesia Mall 3D Siap!";
  window.setTimeout(() => {
    loadingScreen.classList.add("fade-out");
  }, 260);
}

boot();

// Render Loop
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  nav.update(dt);
  if (exterior.group.visible) exterior.update(elapsed, dt);
  if (interior.group.visible) interior.update(elapsed, dt);

  compassRing.style.transform = `rotate(${nav.getCompassDegrees().toFixed(1)}deg)`;
  renderer.render(scene, camera);
}

animate();
