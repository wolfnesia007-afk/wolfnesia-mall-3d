import * as THREE from "three";

export type ViewMode = "exterior" | "flying-in" | "interior" | "flying-out";

export interface NavigationController {
  getMode: () => ViewMode;
  getCompassDegrees: () => number;
  startFlyIn: (targetY: number, onArrive: () => void) => void;
  startFlyOut: (onArrive: () => void) => void;
  glideToZone: (pos: [number, number, number], yaw: number, pitch: number) => void;
  update: (dt: number) => void;
  wasDragged: () => boolean;
}

export function createNavigation(
  camera: THREE.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  joystickEl: HTMLElement,
  joystickKnobEl: HTMLElement
): NavigationController {
  let mode: ViewMode = "exterior";

  // Exterior Orbit State
  let orbitAzimuth = 0.42;
  let orbitPolar = 1.24;
  let orbitRadius = 46;
  const orbitTarget = new THREE.Vector3(0, 17, 0);
  let lastUserInteract = 0;

  // Interior FPS State
  const fpPos = new THREE.Vector3(0, 1.65, 5.4);
  let fpYaw = 0;
  let fpPitch = -0.04;

  // Zone Glide State
  let glideActive = false;
  let glideT = 0;
  const glideStartPos = new THREE.Vector3();
  const glideEndPos = new THREE.Vector3();
  let glideStartYaw = 0;
  let glideEndYaw = 0;
  let glideStartPitch = 0;
  let glideEndPitch = 0;

  // Fly-In / Fly-Out State
  let flyT = 0;
  const flyStartPos = new THREE.Vector3();
  const flyEndPos = new THREE.Vector3();
  const flyStartLook = new THREE.Vector3();
  const flyEndLook = new THREE.Vector3();
  let flyCallback: (() => void) | null = null;

  // Input State
  const keys = new Set<string>();
  let isPointerDown = false;
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let dragDist = 0;

  // Mobile Golden Joystick State
  let joyPointerId: number | null = null;
  let joyX = 0; // -1..1
  let joyY = 0; // -1..1 (up is -1)
  const joyMaxRadius = 36;

  window.addEventListener("keydown", (e) => {
    keys.add(e.code);
  });
  window.addEventListener("keyup", (e) => {
    keys.delete(e.code);
  });

  // Canvas pointer look / orbit
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    isPointerDown = true;
    activePointerId = e.pointerId;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist = 0;
    lastUserInteract = performance.now();
  });

  window.addEventListener("pointermove", (e) => {
    if (!isPointerDown || e.pointerId !== activePointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    dragDist += Math.hypot(dx, dy);

    if (mode === "exterior") {
      orbitAzimuth -= dx * 0.006;
      orbitPolar = THREE.MathUtils.clamp(orbitPolar - dy * 0.005, 0.45, 1.48);
    } else if (mode === "interior") {
      glideActive = false;
      fpYaw -= dx * 0.0042;
      fpPitch = THREE.MathUtils.clamp(fpPitch - dy * 0.0038, -0.75, 0.65);
    }
  });

  window.addEventListener("pointerup", (e) => {
    if (e.pointerId === activePointerId) {
      isPointerDown = false;
      activePointerId = null;
    }
  });

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (mode === "exterior") {
        orbitRadius = THREE.MathUtils.clamp(orbitRadius + e.deltaY * 0.03, 24, 78);
        lastUserInteract = performance.now();
      }
    },
    { passive: true }
  );

  // Mobile Golden Joystick Pointer Events
  const updateJoystick = (clientX: number, clientY: number) => {
    const rect = joystickEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > joyMaxRadius) {
      dx = (dx / dist) * joyMaxRadius;
      dy = (dy / dist) * joyMaxRadius;
    }
    joyX = dx / joyMaxRadius;
    joyY = dy / joyMaxRadius;
    joystickKnobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  };

  joystickEl.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    joyPointerId = e.pointerId;
    joystickEl.setPointerCapture(e.pointerId);
    glideActive = false;
    updateJoystick(e.clientX, e.clientY);
  });

  joystickEl.addEventListener("pointermove", (e) => {
    if (e.pointerId !== joyPointerId) return;
    e.stopPropagation();
    updateJoystick(e.clientX, e.clientY);
  });

  const resetJoystick = (e: PointerEvent) => {
    if (e.pointerId !== joyPointerId) return;
    joyPointerId = null;
    joyX = 0;
    joyY = 0;
    joystickKnobEl.style.transform = "translate(0px, 0px)";
  };
  joystickEl.addEventListener("pointerup", resetJoystick);
  joystickEl.addEventListener("pointercancel", resetJoystick);

  function applyExteriorCamera() {
    const x = orbitTarget.x + orbitRadius * Math.sin(orbitPolar) * Math.sin(orbitAzimuth);
    const y = orbitTarget.y + orbitRadius * Math.cos(orbitPolar);
    const z = orbitTarget.z + orbitRadius * Math.sin(orbitPolar) * Math.cos(orbitAzimuth);
    camera.position.set(x, Math.max(2.5, y), z);
    camera.lookAt(orbitTarget);
  }

  function applyInteriorCamera() {
    camera.position.copy(fpPos);
    const euler = new THREE.Euler(fpPitch, fpYaw, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
  }

  applyExteriorCamera();

  return {
    getMode: () => mode,

    wasDragged: () => dragDist > 7,

    getCompassDegrees() {
      if (mode === "exterior") {
        return ((orbitAzimuth * 180) / Math.PI) % 360;
      }
      return ((fpYaw * 180) / Math.PI) % 360;
    },

    startFlyIn(targetY: number, onArrive: () => void) {
      mode = "flying-in";
      flyT = 0;
      flyStartPos.copy(camera.position);
      flyEndPos.set(0, targetY, 8.8);
      flyStartLook.copy(orbitTarget);
      flyEndLook.set(0, targetY, 0);
      flyCallback = () => {
        mode = "interior";
        fpPos.set(0, 1.65, 5.4);
        fpYaw = 0;
        fpPitch = -0.04;
        glideActive = false;
        applyInteriorCamera();
        onArrive();
      };
    },

    startFlyOut(onArrive: () => void) {
      mode = "flying-out";
      flyT = 0;
      flyStartPos.set(0, 14.8, 9.2);
      const targetX = orbitRadius * Math.sin(orbitPolar) * Math.sin(orbitAzimuth);
      const targetY = Math.max(2.5, orbitTarget.y + orbitRadius * Math.cos(orbitPolar));
      const targetZ = orbitRadius * Math.sin(orbitPolar) * Math.cos(orbitAzimuth);
      flyEndPos.set(targetX, targetY, targetZ);
      flyStartLook.set(0, 14.8, 0);
      flyEndLook.copy(orbitTarget);
      flyCallback = () => {
        mode = "exterior";
        applyExteriorCamera();
        onArrive();
      };
    },

    glideToZone(pos: [number, number, number], yaw: number, pitch: number) {
      if (mode !== "interior") return;
      glideActive = true;
      glideT = 0;
      glideStartPos.copy(fpPos);
      glideEndPos.set(...pos);
      glideStartYaw = fpYaw;
      glideEndYaw = yaw;
      glideStartPitch = fpPitch;
      glideEndPitch = pitch;
    },

    update(dt: number) {
      if (mode === "exterior") {
        // Gentle idle orbit
        if (!isPointerDown && performance.now() - lastUserInteract > 3500) {
          orbitAzimuth += dt * 0.085;
        }
        applyExteriorCamera();
        return;
      }

      if (mode === "flying-in" || mode === "flying-out") {
        flyT = Math.min(1, flyT + dt * 1.15);
        const ease = flyT < 0.5 ? 4 * flyT * flyT * flyT : 1 - Math.pow(-2 * flyT + 2, 3) / 2;
        camera.position.lerpVectors(flyStartPos, flyEndPos, ease);
        const look = new THREE.Vector3().lerpVectors(flyStartLook, flyEndLook, ease);
        camera.lookAt(look);
        if (flyT >= 1 && flyCallback) {
          const cb = flyCallback;
          flyCallback = null;
          cb();
        }
        return;
      }

      // Interior Mode
      if (glideActive) {
        glideT = Math.min(1, glideT + dt * 1.65);
        const e = 1 - Math.pow(1 - glideT, 3);
        fpPos.lerpVectors(glideStartPos, glideEndPos, e);
        fpYaw = THREE.MathUtils.lerp(glideStartYaw, glideEndYaw, e);
        fpPitch = THREE.MathUtils.lerp(glideStartPitch, glideEndPitch, e);
        if (glideT >= 1) glideActive = false;
      }

      // WASD / Arrow / Mobile Golden Joystick walking
      let moveForward = 0;
      let moveRight = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) moveForward += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) moveForward -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) moveRight += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) moveRight -= 1;

      if (Math.abs(joyX) > 0.06 || Math.abs(joyY) > 0.06) {
        moveRight += joyX;
        moveForward += -joyY;
      }

      if (Math.abs(moveForward) > 0.01 || Math.abs(moveRight) > 0.01) {
        glideActive = false;
        const speed = 3.8 * dt;
        const forward = new THREE.Vector3(-Math.sin(fpYaw), 0, -Math.cos(fpYaw));
        const right = new THREE.Vector3(Math.cos(fpYaw), 0, -Math.sin(fpYaw));
        fpPos.addScaledVector(forward, moveForward * speed);
        fpPos.addScaledVector(right, moveRight * speed);

        // Room + Sky Balcony collision bounds
        fpPos.x = THREE.MathUtils.clamp(fpPos.x, -7.8, 7.8);
        const inBalconyDoorway = fpPos.x > -1.3 && fpPos.x < 2.25;
        const minZ = inBalconyDoorway || fpPos.z < -4.9 ? -8.0 : -4.25;
        fpPos.z = THREE.MathUtils.clamp(fpPos.z, minZ, 6.2);
        fpPos.y = 1.65;
      }

      applyInteriorCamera();
    },
  };
}
