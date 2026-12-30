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

// ── Camera (hero 3/4 establishing angle — unmistakably 3D) ───────────────────
const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 100);
const getDefaultCameraPos = (): THREE.Vector3 => {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const distScale = aspect < 1 ? Math.min(1.85, 1.08 / aspect) : aspect < 1.35 ? 1.16 : 1.0;
  return new THREE.Vector3(3.15 * distScale, 4.35 * distScale, 6.25 * distScale);
};
camera.position.copy(getDefaultCameraPos());

// ── Orbit Controls (full 360° orbit including underneath to see brass weight) ─
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0.34, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.enablePan = true;
controls.panSpeed = 0.75;
controls.rotateSpeed = 0.72;
controls.zoomSpeed = 0.85;
controls.minDistance = 2.1;
controls.maxDistance = 15.5;
controls.minPolarAngle = 0.05;
controls.maxPolarAngle = Math.PI - 0.06;
controls.update();

// ── Studio Lighting Rig ──────────────────────────────────────────────────────
const ambient = new THREE.AmbientLight(0xf6f3ee, 0.28);
scene.add(ambient);

// Primary softbox key light (upper front-right)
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

// Cool architectural rim light (back-left) to carve CNC chamfers
const rimLight = new THREE.DirectionalLight(0xcdddf5, 1.15);
rimLight.position.set(-6.5, 4.2, -5.5);
scene.add(rimLight);

// Subtle warm bottom bounce so the engraved brass weight glows when orbiting underneath
const underFill = new THREE.DirectionalLight(0xf7dec0, 0.82);
underFill.position.set(2.0, -5.5, 3.2);
scene.add(underFill);

// ── Soft Grounded Contact Shadow Plane ───────────────────────────────────────
const shadowPlane = new THREE.Mesh(
  new THREE.PlaneGeometry(24, 24),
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
};

let activeProfileId = initialProfile.id;
applyBackdrop(initialProfile);

// Pre-warm audio context & default sound pack immediately on load/first gesture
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
  // Lazily preload the rest once idle so profile switches feel instant
  if ('requestIdleCallback' in window) {
    (window as unknown as { requestIdleCallback: (cb: () => void) => void }).requestIdleCallback(preloadAll);
  } else {
    setTimeout(preloadAll, 400);
  }
};

// Also fetch default config silently right away
void audio.setProfile(initialProfile).catch(() => {
  // AudioContext will unlock on first user interaction if blocked by browser autoplay policy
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
  }

  // Play a delicate single demo tap on Space after switching so the user immediately hears the change!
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

// ── Subtle Hint Fade-Out ─────────────────────────────────────────────────────
let hintHidden = false;
const dismissHint = () => {
  if (hintHidden) return;
  hintHidden = true;
  hint.classList.add('is-hidden');
};

controls.addEventListener('start', () => {
  container.classList.add('is-orbiting');
  dismissHint();
  warmAudioOnce();
});
controls.addEventListener('end', () => {
  container.classList.remove('is-orbiting');
});

// ── Raycasting: Click/Tap Keys vs. Orbit Drag ────────────────────────────────
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

const updatePointerNdc = (clientX: number, clientY: number) => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
};

const pickKeyAt = (clientX: number, clientY: number): string | null => {
  updatePointerNdc(clientX, clientY);
  raycaster.setFromCamera(pointerNdc, camera);
  const hits = raycaster.intersectObjects(keyboard.hitMeshes, false);
  if (hits.length === 0) return null;
  const code = hits[0].object.userData.keyCode;
  return typeof code === 'string' ? code : null;
};

interface ActivePointer {
  id: number;
  startX: number;
  startY: number;
  keyCode: string | null;
  dragged: boolean;
}
let activePointer: ActivePointer | null = null;
const DRAG_THRESHOLD_PX = 6;

renderer.domElement.addEventListener('pointerdown', (e) => {
  warmAudioOnce();
  if (e.button !== 0) return;

  const hitCode = pickKeyAt(e.clientX, e.clientY);
  activePointer = {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    keyCode: hitCode,
    dragged: false,
  };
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
  if (activePointer && e.pointerId === activePointer.id) {
    const dist = Math.hypot(e.clientX - activePointer.startX, e.clientY - activePointer.startY);
    if (dist > DRAG_THRESHOLD_PX && !activePointer.dragged) {
      activePointer.dragged = true;
      // Release pressed key silently if the user actually intended to orbit
      if (activePointer.keyCode) {
        keyboard.releaseKey(activePointer.keyCode);
        activePointer.keyCode = null;
      }
    }
    return;
  }

  // Hover cursor feedback when not orbiting
  if (!container.classList.contains('is-orbiting')) {
    const overKey = pickKeyAt(e.clientX, e.clientY) !== null;
    container.classList.toggle('is-hover-key', overKey);
  }
});

const finishPointer = (e: PointerEvent) => {
  if (!activePointer || e.pointerId !== activePointer.id) return;
  const code = activePointer.keyCode;
  activePointer = null;
  if (code) {
    const k = keyboard.keyByCode.get(code);
    if (k) {
      keyboard.releaseKey(code);
      audio.play(code, 'up', k.panX);
    }
  }
};

window.addEventListener('pointerup', finishPointer);
window.addEventListener('pointercancel', finishPointer);

// ── Real Physical Keyboard Typing Sync ───────────────────────────────────────
const heldPhysicalKeys = new Set<string>();

// Map right-side or alias DOM codes cleanly onto our 65% layout
const resolveCode = (code: string): string => {
  if (code === 'ControlRight' || code === 'MetaRight' || code === 'ContextMenu') return 'Fn';
  if (code === 'Backquote') return 'Escape';
  if (code === 'End') return 'PageDown';
  return code;
};

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  // Don't hijack browser shortcuts like Cmd+R / Ctrl+Shift+I
  if (e.metaKey && ['KeyR', 'KeyL', 'KeyW', 'KeyT'].includes(e.code)) return;

  warmAudioOnce();
  dismissHint();

  const mapped = resolveCode(e.code);
  if (heldPhysicalKeys.has(mapped)) return;
  heldPhysicalKeys.add(mapped);

  const k = keyboard.keyByCode.get(mapped);
  if (k) {
    // Prevent Space / Arrow keys from scrolling or triggering focused pill clicks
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
});

// ── Resize Handling ──────────────────────────────────────────────────────────
const onResize = () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
};
window.addEventListener('resize', onResize);

// ── Animation Loop ───────────────────────────────────────────────────────────
const clock = new THREE.Clock();

const animate = () => {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();

  controls.update();
  keyboard.update(dt);

  renderer.render(scene, camera);
};

animate();
