import './style.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { KeyboardAudioEngine } from './audio/keyboardAudio';
import { createKeyboardAssembly } from './models/keyboard/createKeyboard';
import { KEYBOARD_PROFILES, type KeyboardProfile } from './models/keyboard/themes';

const container = document.getElementById('scene-container')!;
const dock = document.getElementById('sound-dock')!;
const hint = document.getElementById('hint')!;
const loader = document.getElementById('loader');
const btnZoomIn = document.getElementById('btn-zoom-in')!;
const btnZoomOut = document.getElementById('btn-zoom-out')!;
const btnResetView = document.getElementById('btn-reset-view')!;
const btnLockOrbit = document.getElementById('btn-lock-orbit')!;
const bmcPill = document.getElementById('bmc-pill');
bmcPill?.addEventListener('pointerdown', (e) => e.stopPropagation());
bmcPill?.addEventListener('click', (e) => e.stopPropagation());

// ── Renderer ─────────────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

// ── Scene & Studio Environment ───────────────────────────────────────────────
const scene = new THREE.Scene();

const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.72;
pmrem.dispose();

// ── Responsive Camera Fitting ────────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 120);
const DEFAULT_TARGET = new THREE.Vector3(0, 0.34, 0);

// Approximate 3D keyboard bounds in world units (width ~7.4, depth ~2.75, height ~0.95)
const BOARD_HALF_W = 3.92;
const BOARD_HALF_D = 1.68;

interface ViewFit {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  maxDistance: number;
  minDistance: number;
}

const computeViewFit = (): ViewFit => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  const aspect = w / h;
  const isPortrait = aspect < 0.95;
  const isCompactLandscape = !isPortrait && h < 520;

  // Slightly wider FOV on portrait phones keeps 3D depth natural while maximizing key tap size
  const fov = isPortrait ? THREE.MathUtils.clamp(44 - aspect * 6, 36, 44) : isCompactLandscape ? 36 : 32;
  const vFovRad = THREE.MathUtils.degToRad(fov);
  const vTan = Math.tan(vFovRad * 0.5);
  const hTan = vTan * aspect;

  // Hero viewing direction: slightly steeper on portrait phones so keycaps are much easier to tap
  const dir = isPortrait
    ? new THREE.Vector3(0.14, 0.76, 0.63).normalize()
    : new THREE.Vector3(0.38, 0.53, 0.76).normalize();

  // Horizontal projection margin: leave generous breathing room so edges never clip
  const fillX = isPortrait ? 0.91 : isCompactLandscape ? 0.80 : 0.76;
  const fillY = isPortrait ? 0.58 : isCompactLandscape ? 0.66 : 0.62;

  const projectedHalfW = isPortrait ? BOARD_HALF_W * 1.02 : BOARD_HALF_W * 0.95 + BOARD_HALF_D * 0.32;
  const projectedHalfH = BOARD_HALF_D * Math.sin(isPortrait ? 0.82 : 0.62) + 0.55;

  const distW = projectedHalfW / (hTan * fillX);
  const distH = projectedHalfH / (vTan * fillY);
  const dist = Math.max(distW, distH);

  // Offset target slightly downward in portrait to account for the floating sound dock at bottom
  const target = new THREE.Vector3(0, isPortrait ? 0.16 : isCompactLandscape ? 0.22 : 0.34, 0);
  const position = target.clone().addScaledVector(dir, dist);

  return {
    position,
    target,
    fov,
    minDistance: isPortrait ? 1.8 : 2.1,
    maxDistance: Math.max(18, dist * 2.15),
  };
};

// ── Orbit Controls ───────────────────────────────────────────────────────────
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.068;
controls.enablePan = true;
controls.panSpeed = 0.8;
controls.rotateSpeed = 0.7;
controls.zoomSpeed = 0.9;
controls.minPolarAngle = 0.05;
controls.maxPolarAngle = Math.PI - 0.06;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};

const initialFit = computeViewFit();
camera.fov = initialFit.fov;
camera.updateProjectionMatrix();
camera.position.copy(initialFit.position);
controls.target.copy(initialFit.target);
controls.minDistance = initialFit.minDistance;
controls.maxDistance = initialFit.maxDistance;
controls.update();

// Smooth camera tween (for zoom buttons & reset view)
let cameraTween: {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
} | null = null;

const cancelCameraTween = () => {
  cameraTween = null;
};

const animateCameraTo = (endPos: THREE.Vector3, endTarget: THREE.Vector3, duration = 0.34) => {
  cameraTween = {
    startPos: camera.position.clone(),
    endPos: endPos.clone(),
    startTarget: controls.target.clone(),
    endTarget: endTarget.clone(),
    elapsed: 0,
    duration,
  };
};

const zoomByFactor = (factor: number) => {
  const offset = camera.position.clone().sub(controls.target);
  const currentDist = offset.length();
  const nextDist = THREE.MathUtils.clamp(currentDist * factor, controls.minDistance, controls.maxDistance);
  offset.setLength(nextDist);
  animateCameraTo(controls.target.clone().add(offset), controls.target.clone(), 0.24);
};

const resetView = () => {
  const fit = computeViewFit();
  camera.fov = fit.fov;
  camera.updateProjectionMatrix();
  controls.minDistance = fit.minDistance;
  controls.maxDistance = fit.maxDistance;
  animateCameraTo(fit.position, fit.target, 0.48);
};

// ── Studio Lighting Rig ──────────────────────────────────────────────────────
const ambient = new THREE.AmbientLight(0xf6f3ee, 0.30);
scene.add(ambient);

const keyLight = new THREE.DirectionalLight(0xfff6e9, 2.35);
keyLight.position.set(5.5, 9.5, 6.5);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 24;
keyLight.shadow.camera.left = -5.5;
keyLight.shadow.camera.right = 5.5;
keyLight.shadow.camera.top = 4.5;
keyLight.shadow.camera.bottom = -4.5;
keyLight.shadow.bias = -0.0004;
keyLight.shadow.normalBias = 0.018;
keyLight.shadow.radius = 4;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xcdddf5, 1.15);
rimLight.position.set(-6.5, 4.2, -5.5);
scene.add(rimLight);

const underFill = new THREE.DirectionalLight(0xf7dec0, 0.85);
underFill.position.set(2.0, -5.5, 3.2);
scene.add(underFill);

// ── Soft Grounded Contact Shadow Plane ───────────────────────────────────────
const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(26, 26),
  new THREE.ShadowMaterial({ opacity: 0.42 }),
);
shadowPlane.rotation.x = -Math.PI / 2;
shadowPlane.position.y = -0.001;
shadowPlane.receiveShadow = true;
scene.add(shadowPlane);

// ── Keyboard Model & Audio Engine ────────────────────────────────────────────
const initialProfile = KEYBOARD_PROFILES[0];
const keyboard = createKeyboardAssembly(initialProfile);
scene.add(keyboard.root);

const audio = new KeyboardAudioEngine();

const applyBackdrop = (profile: KeyboardProfile): void => {
  document.documentElement.style.setProperty('--bg-b', profile.backdrop.center);
  document.documentElement.style.setProperty('--bg-a', profile.backdrop.edge);
  document.documentElement.style.setProperty('--accent-glow', profile.dotColor);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', profile.backdrop.edge);
};

let activeProfileId = initialProfile.id;
applyBackdrop(initialProfile);

const preloadAll = () => {
  for (const p of KEYBOARD_PROFILES) {
    audio.preload(p);
  }
};
let warmed = false;
const warmAudioOnce = () => {
  if (warmed) return;
  warmed = true;
  audio.unlock();
  void audio.setProfile(KEYBOARD_PROFILES.find((p) => p.id === activeProfileId) ?? initialProfile);
  if ('requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(preloadAll);
  } else {
    setTimeout(preloadAll, 400);
  }
};

// ── Loading Screen Coordination ──────────────────────────────────────────────
const loaderStartMs = performance.now();
const LOADER_MIN_MS = 1250;
const LOADER_MAX_MS = 3500;
let sceneReady = false;
let soundReady = false;
let loaderDismissed = false;

const dismissLoader = () => {
  if (loaderDismissed || !loader) return;
  loaderDismissed = true;
  loader.classList.add('is-done');
  loader.setAttribute('aria-hidden', 'true');
  window.setTimeout(() => {
    loader.remove();
  }, 560);
};

const tryDismissLoader = () => {
  if (loaderDismissed || !sceneReady || !soundReady) return;
  const elapsed = performance.now() - loaderStartMs;
  const remaining = Math.max(0, LOADER_MIN_MS - elapsed);
  window.setTimeout(dismissLoader, remaining);
};

window.setTimeout(dismissLoader, LOADER_MAX_MS);

void audio
  .setProfile(initialProfile)
  .catch(() => {
    // Unlocked on first gesture
  })
  .finally(() => {
    soundReady = true;
    tryDismissLoader();
  });

// ── Minimal Floating Sound Profile Switcher ─────────────────────────────────
const buttons = new Map<string, HTMLButtonElement>();

const selectProfile = (profile: KeyboardProfile): void => {
  if (profile.id === activeProfileId) return;
  activeProfileId = profile.id;
  keyboard.applyProfile(profile);
  applyBackdrop(profile);
  warmAudioOnce();
  void audio.setProfile(profile);

  for (const [id, btn] of buttons) {
    const active = id === profile.id;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-pressed', String(active));
    if (active) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }

  setTimeout(() => {
    const key = keyboard.keyByCode.get('Space');
    if (key && activeProfileId === profile.id) {
      keyboard.pressKey('Space', 105);
      audio.play('Space', 'down', 0);
      setTimeout(() => audio.play('Space', 'up', 0), 105);
    }
  }, 90);
};

for (const profile of KEYBOARD_PROFILES) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `sound-btn${profile.id === initialProfile.id ? ' is-active' : ''}`;
  btn.setAttribute('aria-pressed', String(profile.id === initialProfile.id));
  btn.style.setProperty('--dot-color', profile.dotColor);

  const dot = document.createElement('span');
  dot.className = 'sound-dot';
  btn.appendChild(dot);

  const label = document.createElement('span');
  label.textContent = profile.label;
  btn.appendChild(label);

  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    dismissHint();
    selectProfile(profile);
  });

  dock.appendChild(btn);
  buttons.set(profile.id, btn);
}

// ── View Control Buttons (Zoom In / Out / Reset / Lock Orbit) ───────────────
let orbitLocked = false;

const setOrbitLocked = (locked: boolean) => {
  orbitLocked = locked;
  controls.enableRotate = !locked;
  controls.enablePan = !locked;
  // Keep pinch zoom available even while rotation is locked on phone
  controls.touches = locked
    ? { ONE: undefined as unknown as THREE.TOUCH, TWO: THREE.TOUCH.DOLLY_ROTATE }
    : { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
  btnLockOrbit.classList.toggle('is-active', locked);
  btnLockOrbit.setAttribute('aria-pressed', String(locked));
  btnLockOrbit.setAttribute('title', locked ? 'Unlock orbit' : 'Lock orbit');
  container.classList.toggle('is-locked', locked);
};

const wireCtrlBtn = (el: HTMLElement, action: () => void) => {
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    warmAudioOnce();
    dismissHint();
    action();
  });
};

wireCtrlBtn(btnZoomIn, () => zoomByFactor(0.76));
wireCtrlBtn(btnZoomOut, () => zoomByFactor(1.32));
wireCtrlBtn(btnResetView, resetView);
wireCtrlBtn(btnLockOrbit, () => setOrbitLocked(!orbitLocked));

// ── Subtle Hint Fade-Out ─────────────────────────────────────────────────────
let hintHidden = false;
const dismissHint = () => {
  if (hintHidden) return;
  hintHidden = true;
  hint.classList.add('is-hidden');
};

controls.addEventListener('start', () => {
  cancelCameraTween();
  if (!orbitLocked) {
    container.classList.add('is-orbiting');
  }
  dismissHint();
  warmAudioOnce();
});
controls.addEventListener('end', () => {
  container.classList.remove('is-orbiting');
});

// ── Raycasting: Forgiving Multi-Touch Key Tapping vs. Orbit Drag ─────────────
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

const raycastKeyAt = (clientX: number, clientY: number): string | null => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(keyboard.hitMeshes, false);
  if (hits.length === 0) return null;
  const code = hits[0].object.userData.keyCode;
  return typeof code === 'string' ? code : null;
};

/**
 * On touch screens, if a finger lands in the thin gap between two keycaps,
 * gently snap to the nearest keycap within a small pixel radius.
 */
const pickKeyAt = (clientX: number, clientY: number, isTouch: boolean): string | null => {
  const direct = raycastKeyAt(clientX, clientY);
  if (direct || !isTouch) return direct;

  const offsets: Array<[number, number]> = [
    [0, -10],
    [0, 10],
    [-10, 0],
    [10, 0],
    [-8, -8],
    [8, -8],
    [-8, 8],
    [8, 8],
  ];
  for (const [ox, oy] of offsets) {
    const code = raycastKeyAt(clientX + ox, clientY + oy);
    if (code) return code;
  }
  return null;
};

interface ActivePointer {
  startX: number;
  startY: number;
  keyCode: string | null;
  dragged: boolean;
  isTouch: boolean;
}
const activePointers = new Map<number, ActivePointer>();

const cancelAllActiveKeys = () => {
  for (const p of activePointers.values()) {
    if (p.keyCode) {
      keyboard.releaseKey(p.keyCode);
      p.keyCode = null;
    }
    p.dragged = true;
  }
};

renderer.domElement.addEventListener('pointerdown', (e) => {
  warmAudioOnce();
  if (e.pointerType === 'mouse' && e.button !== 0) return;

  const isTouch = e.pointerType === 'touch';

  // If 2nd touch lands while unlocked, treat as pinch-zoom/pan gesture rather than key press
  if (isTouch && activePointers.size >= 1 && !orbitLocked) {
    cancelAllActiveKeys();
    activePointers.set(e.pointerId, {
      startX: e.clientX,
      startY: e.clientY,
      keyCode: null,
      dragged: true,
      isTouch,
    });
    return;
  }

  const hitCode = pickKeyAt(e.clientX, e.clientY, isTouch);
  activePointers.set(e.pointerId, {
    startX: e.clientX,
    startY: e.clientY,
    keyCode: hitCode,
    dragged: false,
    isTouch,
  });

  if (hitCode) {
    dismissHint();
    const k = keyboard.keyByCode.get(hitCode);
    if (k) {
      keyboard.pressKey(hitCode);
      audio.play(hitCode, 'down', k.panX);
    }
  }
});

renderer.domElement.addEventListener('pointermove', (e) => {
  const ptr = activePointers.get(e.pointerId);
  if (ptr) {
    // When orbit is locked, allow forgiving thumb taps without cancelling on tiny finger roll
    if (!orbitLocked) {
      const threshold = ptr.isTouch ? 15 : 6;
      const dist = Math.hypot(e.clientX - ptr.startX, e.clientY - ptr.startY);
      if (dist > threshold && !ptr.dragged) {
        ptr.dragged = true;
        if (ptr.keyCode) {
          keyboard.releaseKey(ptr.keyCode);
          ptr.keyCode = null;
        }
      }
    }
    return;
  }

  if (e.pointerType === 'mouse' && !container.classList.contains('is-orbiting')) {
    const overKey = raycastKeyAt(e.clientX, e.clientY) !== null;
    container.classList.toggle('is-hover-key', overKey);
  }
});

const finishPointer = (e: PointerEvent) => {
  const ptr = activePointers.get(e.pointerId);
  if (!ptr) return;
  activePointers.delete(e.pointerId);

  if (ptr.keyCode) {
    const k = keyboard.keyByCode.get(ptr.keyCode);
    if (k) {
      keyboard.releaseKey(ptr.keyCode);
      audio.play(ptr.keyCode, 'up', k.panX);
    }
  }
};

window.addEventListener('pointerup', finishPointer);
window.addEventListener('pointercancel', finishPointer);

// Reliable iOS Safari audio unlock on touchend
window.addEventListener('touchend', warmAudioOnce, { passive: true, once: true });

// ── Real Physical Keyboard Typing Sync ───────────────────────────────────────
const heldPhysicalKeys = new Set<string>();

const resolveCode = (code: string): string => {
  if (code === 'ControlRight' || code === 'MetaRight' || code === 'ContextMenu') return 'Fn';
  if (code === 'Backquote') return 'Escape';
  if (code === 'End') return 'PageDown';
  return code;
};

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.metaKey && ['KeyR', 'KeyL', 'KeyW', 'KeyT'].includes(e.code)) return;

  warmAudioOnce();
  dismissHint();

  const mapped = resolveCode(e.code);
  if (heldPhysicalKeys.has(mapped)) return;
  heldPhysicalKeys.add(mapped);

  const k = keyboard.keyByCode.get(mapped);
  if (k) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    keyboard.pressKey(mapped);
    audio.play(mapped, 'down', k.panX);
  }
});

window.addEventListener('keyup', (e) => {
  const mapped = resolveCode(e.code);
  heldPhysicalKeys.delete(mapped);
  const k = keyboard.keyByCode.get(mapped);
  if (k) {
    keyboard.releaseKey(mapped);
    audio.play(mapped, 'up', k.panX);
  }
});

window.addEventListener('blur', () => {
  for (const code of heldPhysicalKeys) {
    keyboard.releaseKey(code);
  }
  heldPhysicalKeys.clear();
  cancelAllActiveKeys();
});

// ── Resize & Orientation Change Handling ─────────────────────────────────────
let lastAspectBucket = window.innerWidth / Math.max(1, window.innerHeight) < 0.95 ? 'portrait' : 'landscape';

const onResize = () => {
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  camera.aspect = w / h;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);

  const fit = computeViewFit();
  camera.fov = fit.fov;
  camera.updateProjectionMatrix();
  controls.minDistance = fit.minDistance;
  controls.maxDistance = fit.maxDistance;

  const bucket = w / h < 0.95 ? 'portrait' : 'landscape';
  if (bucket !== lastAspectBucket) {
    lastAspectBucket = bucket;
    animateCameraTo(fit.position, fit.target, 0.38);
  }
};

window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => {
  setTimeout(onResize, 120);
});

// ── Animation Loop ───────────────────────────────────────────────────────────
const clock = new THREE.Clock();

const animate = () => {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (cameraTween) {
    cameraTween.elapsed += dt;
    const rawT = Math.min(1, cameraTween.elapsed / cameraTween.duration);
    // Smooth cubic ease-out
    const eased = 1 - Math.pow(1 - rawT, 3);
    camera.position.lerpVectors(cameraTween.startPos, cameraTween.endPos, eased);
    controls.target.lerpVectors(cameraTween.startTarget, cameraTween.endTarget, eased);
    if (rawT >= 1) cameraTween = null;
  }

  controls.update();
  keyboard.update(dt);

  renderer.render(scene, camera);

  if (!sceneReady) {
    sceneReady = true;
    tryDismissLoader();
  }
};

// Suppress unused warning guard if needed
void DEFAULT_TARGET;

animate();
