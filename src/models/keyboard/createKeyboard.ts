import * as THREE from 'three';
import {
  BLOCKER_UNIT_W,
  BLOCKER_UNIT_X,
  BOARD_UNITS_X,
  BOARD_UNITS_Z,
  KEY_LAYOUT,
  type KeyDef,
} from './layout';
import {
  createFrameShape,
  createKeycapGeometry,
  createRoundedRectShape,
  createWedgeBodyGeometry,
} from './geometry';
import {
  createBeadBlastTexture,
  createBrassWeightTextures,
  createKeycapLegendTexture,
  createPbtGrainTexture,
  createWalnutTextures,
  drawKeycapLegendCanvas,
} from './textures';
import type { KeyboardProfile } from './themes';

export interface InteractiveKey {
  def: KeyDef;
  pivot: THREE.Group;
  keycapMesh: THREE.Mesh;
  stemMesh: THREE.Mesh;
  legendCanvas: HTMLCanvasElement;
  legendTex: THREE.CanvasTexture;
  sideMat: THREE.MeshStandardMaterial;
  topMat: THREE.MeshStandardMaterial;
  restY: number;
  currentY: number;
  velocityY: number;
  pressed: boolean;
  autoReleaseTimer: number | null;
  panX: number; // -1 .. +1
}

export interface KeyboardAssembly {
  root: THREE.Group;
  keys: InteractiveKey[];
  keyByCode: Map<string, InteractiveKey>;
  hitMeshes: THREE.Object3D[];
  applyProfile: (profile: KeyboardProfile, instant?: boolean) => void;
  pressKey: (code: string, autoReleaseMs?: number) => boolean;
  releaseKey: (code: string) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

const U = 0.42;
const KEY_GAP = 0.036;
const WELL_MARGIN = 0.048;
const TILT_RAD = THREE.MathUtils.degToRad(6.5);
const PRESS_TRAVEL = 0.088;

export function createKeyboardAssembly(initialProfile: KeyboardProfile): KeyboardAssembly {
  const root = new THREE.Group();
  root.name = 'SatisgreatKeyboard65';

  // Exact dimensions
  const keybedW = BOARD_UNITS_X * U; // 6.72
  const keybedD = BOARD_UNITS_Z * U; // 2.10
  const wellW = keybedW + WELL_MARGIN * 2; // 6.816
  const wellD = keybedD + WELL_MARGIN * 2; // 2.196

  const bezelX = 0.27;
  const bezelZ = 0.25;
  const caseW = wellW + bezelX * 2; // ~7.356
  const caseD = wellD + bezelZ * 2; // ~2.696

  const footH = 0.042;
  const frontH = 0.36;
  const backH = frontH + caseD * Math.tan(TILT_RAD); // ~0.667
  const wedgeBevel = 0.028;
  // Exact top slope center Y accounting for wedge bottom & top bevel offsets
  const topCenterY = footH + wedgeBevel + (frontH + backH) * 0.5 + wedgeBevel;

  // Shared procedural textures
  const beadTex = createBeadBlastTexture();
  const pbtGrainTex = createPbtGrainTexture();
  const walnut = createWalnutTextures();
  const brassTex = createBrassWeightTextures();

  // Primary materials (mutable for smooth profile morphing)
  const caseMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(initialProfile.case.color),
    metalness: initialProfile.case.metalness,
    roughness: initialProfile.case.roughness,
    bumpMap: beadTex,
    bumpScale: 0.0022,
    clearcoat: initialProfile.case.clearcoat ?? 0,
    clearcoatRoughness: 0.38,
  });

  const weightMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialProfile.weight.color),
    metalness: initialProfile.weight.metalness,
    roughness: initialProfile.weight.roughness,
    bumpMap: brassTex.bumpMap,
    bumpScale: 0.011,
    roughnessMap: brassTex.roughnessMap,
  });

  const plateMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialProfile.plate.color),
    metalness: initialProfile.plate.metalness,
    roughness: initialProfile.plate.roughness,
    bumpMap: beadTex,
    bumpScale: 0.0018,
  });

  const blockerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialProfile.blocker.color),
    metalness: initialProfile.blocker.metalness,
    roughness: initialProfile.blocker.roughness,
    bumpMap: brassTex.bumpMap,
    bumpScale: 0.003,
  });

  const gasketSeamMat = new THREE.MeshStandardMaterial({
    color: 0x151619,
    metalness: 0.5,
    roughness: 0.55,
  });

  const footMat = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    metalness: 0.0,
    roughness: 0.92,
  });

  const screwMat = new THREE.MeshStandardMaterial({
    color: 0x8b8f96,
    metalness: 0.92,
    roughness: 0.25,
  });

  const switchHousingMat = new THREE.MeshStandardMaterial({
    color: 0x1e2024,
    metalness: 0.08,
    roughness: 0.58,
  });

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialProfile.stemColor),
    metalness: 0.02,
    roughness: 0.42,
  });

  const stabWireMat = new THREE.MeshStandardMaterial({
    color: 0xc9cdd4,
    metalness: 0.95,
    roughness: 0.18,
  });

  // ── 1. LOWER CNC WEDGE CHASSIS ─────────────────────────────────────────────
  const wedgeGeo = createWedgeBodyGeometry(caseW - 0.008, caseD - 0.008, frontH, backH, wedgeBevel);
  const wedgeMesh = new THREE.Mesh(wedgeGeo, caseMat);
  wedgeMesh.position.y = footH + wedgeBevel;
  wedgeMesh.castShadow = true;
  wedgeMesh.receiveShadow = true;
  wedgeMesh.name = 'LowerChassis';
  root.add(wedgeMesh);

  // ── 2. SILICONE RUBBER FEET (resting flush on y = 0) ───────────────────────
  const frontFootGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.86, 0.15, 0.068), {
    depth: footH + 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  frontFootGeo.rotateX(Math.PI / 2);

  const rearFootGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(1.18, 0.16, 0.072), {
    depth: footH + 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  rearFootGeo.rotateX(Math.PI / 2);

  const footPositions: Array<[number, number, THREE.BufferGeometry]> = [
    [-2.72, caseD * 0.5 - 0.28, frontFootGeo],
    [2.72, caseD * 0.5 - 0.28, frontFootGeo],
    [-2.52, -(caseD * 0.5 - 0.30), rearFootGeo],
    [2.52, -(caseD * 0.5 - 0.30), rearFootGeo],
  ];
  for (const [fx, fz, fgeo] of footPositions) {
    const foot = new THREE.Mesh(fgeo, footMat);
    foot.position.set(fx, footH + 0.008, fz);
    foot.castShadow = true;
    foot.receiveShadow = true;
    root.add(foot);
  }

  // ── 3. RECESSED BRASS BOTTOM WEIGHT + ENGRAVING + TORX SCREWS ──────────────
  const weightW = 5.42;
  const weightD = 1.62;
  const weightRimGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(weightW + 0.08, weightD + 0.08, 0.12), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  weightRimGeo.rotateX(Math.PI / 2);
  const weightRim = new THREE.Mesh(weightRimGeo, gasketSeamMat);
  weightRim.position.set(0, footH + 0.012, 0.02);
  root.add(weightRim);

  const weightPlateGeo = new THREE.PlaneGeometry(weightW, weightD);
  weightPlateGeo.rotateX(Math.PI / 2);

  const weightPlate = new THREE.Mesh(weightPlateGeo, weightMat);
  weightPlate.position.set(0, footH - 0.014, 0.02);
  weightPlate.name = 'BrassWeight';
  root.add(weightPlate);

  // Subtle brass bar sides around weight thickness
  const weightSolidGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(weightW, weightD, 0.09), {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  weightSolidGeo.rotateX(Math.PI / 2);
  const weightSolidMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(initialProfile.weight.color),
    metalness: initialProfile.weight.metalness,
    roughness: 0.24,
  });
  const weightSolid = new THREE.Mesh(weightSolidGeo, weightSolidMat);
  weightSolid.position.set(0, footH + 0.008, 0.02);
  root.add(weightSolid);

  // 6 tiny machined Torx hex screws around the brass weight perimeter
  const screwGeo = new THREE.CylinderGeometry(0.036, 0.036, 0.016, 12);
  const screwOffsets: Array<[number, number]> = [
    [-weightW * 0.5 + 0.16, -weightD * 0.5 + 0.16],
    [0, -weightD * 0.5 + 0.14],
    [weightW * 0.5 - 0.16, -weightD * 0.5 + 0.16],
    [-weightW * 0.5 + 0.16, weightD * 0.5 - 0.16],
    [0, weightD * 0.5 - 0.14],
    [weightW * 0.5 - 0.16, weightD * 0.5 - 0.16],
  ];
  for (const [sx, sz] of screwOffsets) {
    const screw = new THREE.Mesh(screwGeo, screwMat);
    screw.position.set(sx, footH - 0.011, sz + 0.02);
    root.add(screw);
  }

  // ── 4. REAR USB-C PORT ASSEMBLY ────────────────────────────────────────────
  const usbGroup = new THREE.Group();
  usbGroup.position.set(0, footH + wedgeBevel + backH * 0.52, -caseD * 0.5 - wedgeBevel + 0.005);
  usbGroup.name = 'UsbCPort';

  // Outer dark recessed collar
  const usbCollarGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.46, 0.18, 0.088), {
    depth: 0.025,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 3,
  });
  const usbCollar = new THREE.Mesh(usbCollarGeo, screwMat);
  usbCollar.position.z = -0.018;
  usbGroup.add(usbCollar);

  // Dark port cavity
  const usbCavityGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(0.36, 0.115, 0.055), {
    depth: 0.018,
    bevelEnabled: false,
  });
  const usbCavity = new THREE.Mesh(usbCavityGeo, new THREE.MeshStandardMaterial({ color: 0x070708, roughness: 0.9 }));
  usbCavity.position.z = -0.022;
  usbGroup.add(usbCavity);

  // Inner metallic tongue pin bar
  const usbTongueGeo = new THREE.BoxGeometry(0.24, 0.022, 0.014);
  const usbTongue = new THREE.Mesh(usbTongueGeo, weightSolidMat);
  usbTongue.position.z = -0.025;
  usbGroup.add(usbTongue);

  root.add(usbGroup);

  // ── 5. TILTED KEYBED ASSEMBLY (6.5° EXACT) ─────────────────────────────────
  const keybedGroup = new THREE.Group();
  keybedGroup.position.set(0, topCenterY, 0);
  keybedGroup.rotation.x = TILT_RAD;
  keybedGroup.name = 'KeybedGroup';
  root.add(keybedGroup);

  // Razor-thin mid-case accent seam gasket separating lower & upper halves
  const midSeamGeo = new THREE.ExtrudeGeometry(
    createFrameShape(caseW + 0.03, caseD + 0.03, 0.11, wellW - 0.04, wellD - 0.04, 0.05),
    { depth: 0.022, bevelEnabled: false },
  );
  midSeamGeo.rotateX(Math.PI / 2);
  const midSeam = new THREE.Mesh(midSeamGeo, gasketSeamMat);
  midSeam.position.y = 0.016;
  keybedGroup.add(midSeam);

  // Upper CNC chamfered hollow bezel frame
  const topFrameThickness = 0.14;
  const topFrameShape = createFrameShape(caseW + 0.04, caseD + 0.04, 0.11, wellW, wellD, 0.045);
  const topFrameGeo = new THREE.ExtrudeGeometry(topFrameShape, {
    depth: topFrameThickness,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 5,
    curveSegments: 10,
  });
  topFrameGeo.rotateX(Math.PI / 2);
  // Normalize UVs smoothly so wood grain & bead blast flow continuously across the top bezel
  {
    const pos = topFrameGeo.attributes.position;
    const uv = topFrameGeo.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / caseW + 0.5, pos.getZ(i) / caseD + 0.5);
    }
    uv.needsUpdate = true;
  }
  const topFrame = new THREE.Mesh(topFrameGeo, caseMat);
  topFrame.position.y = topFrameThickness + 0.032;
  topFrame.castShadow = true;
  topFrame.receiveShadow = true;
  topFrame.name = 'UpperBezelFrame';
  keybedGroup.add(topFrame);

  // Inner dark shadow-well walls for extra depth between bezel and plate
  const plateY = -0.042;
  const plateGeo = new THREE.BoxGeometry(wellW + 0.04, 0.04, wellD + 0.04);
  const plateMesh = new THREE.Mesh(plateGeo, plateMat);
  plateMesh.position.y = plateY;
  plateMesh.receiveShadow = true;
  plateMesh.name = 'SwitchPlate';
  keybedGroup.add(plateMesh);

  // Subtle brass accent blocker in Row 4 (between Fn and ArrowLeft)
  const blockerW = BLOCKER_UNIT_W * U + 0.025;
  const blockerGeo = new THREE.ExtrudeGeometry(createRoundedRectShape(blockerW, U - 0.03, 0.024), {
    depth: 0.145,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  blockerGeo.rotateX(Math.PI / 2);
  const blockerMesh = new THREE.Mesh(blockerGeo, blockerMat);
  blockerMesh.position.set((BLOCKER_UNIT_X - BOARD_UNITS_X * 0.5) * U, 0.142, (4 - 2) * U);
  blockerMesh.castShadow = true;
  blockerMesh.receiveShadow = true;
  blockerMesh.name = 'BrassBlockerBadge';
  keybedGroup.add(blockerMesh);

  // Shared switch & stem geometries
  const housingGeo = new THREE.BoxGeometry(0.28, 0.105, 0.28);
  const housingTopLipGeo = new THREE.BoxGeometry(0.24, 0.025, 0.24);
  const stemVertGeo = new THREE.BoxGeometry(0.034, 0.095, 0.105);
  const stemHorizGeo = new THREE.BoxGeometry(0.105, 0.095, 0.034);
  const stabBarGeo = new THREE.CylinderGeometry(0.011, 0.011, 1, 8);
  stabBarGeo.rotateZ(Math.PI / 2);
  const homingBarGeo = new THREE.BoxGeometry(0.095, 0.014, 0.018);

  // Reusable keycap geometries cached by (width, row, isSpacebar)
  const capGeoCache = new Map<string, THREE.BufferGeometry>();
  const getCapGeo = (def: KeyDef, outerW: number, outerD: number): THREE.BufferGeometry => {
    const k = `${outerW.toFixed(4)}_${def.row}_${def.role === 'space' ? 1 : 0}`;
    let geo = capGeoCache.get(k);
    if (!geo) {
      geo = createKeycapGeometry(outerW, outerD, def.row, def.role === 'space');
      capGeoCache.set(k, geo);
    }
    return geo;
  };

  // Shared side-wall keycap materials by role (updated smoothly on theme switch)
  const getRoleColor = (role: KeyDef['role'], p: KeyboardProfile): string => {
    if (role === 'mod') return p.keycaps.modBg;
    if (role === 'accent') return p.keycaps.accentBg;
    if (role === 'space') return p.keycaps.spaceBg;
    return p.keycaps.alphaBg;
  };

  const keys: InteractiveKey[] = [];
  const keyByCode = new Map<string, InteractiveKey>();
  const hitMeshes: THREE.Object3D[] = [];

  for (const def of KEY_LAYOUT) {
    const posX = (def.x - BOARD_UNITS_X * 0.5) * U;
    const posZ = (def.row - (BOARD_UNITS_Z - 1) * 0.5) * U;

    const outerW = def.width * U - KEY_GAP;
    const outerD = U - KEY_GAP;

    // Static switch housing seated on switch plate
    const housing = new THREE.Mesh(housingGeo, switchHousingMat);
    housing.position.set(posX, plateY + 0.072, posZ);
    keybedGroup.add(housing);

    const housingLip = new THREE.Mesh(housingTopLipGeo, switchHousingMat);
    housingLip.position.set(posX, plateY + 0.132, posZ);
    keybedGroup.add(housingLip);

    // Stabilizer bar underneath wide keys (Spacebar, Enter, Backspace, Left Shift)
    if (def.stabilized) {
      const span = Math.max(0.4, outerW - 0.34);
      const wire = new THREE.Mesh(stabBarGeo, stabWireMat);
      wire.scale.set(span, 1, 1);
      wire.position.set(posX, plateY + 0.068, posZ + 0.075);
      keybedGroup.add(wire);

      for (const side of [-1, 1]) {
        const stabHousing = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.095, 0.16),
          switchHousingMat,
        );
        stabHousing.position.set(posX + side * (span * 0.5), plateY + 0.072, posZ);
        keybedGroup.add(stabHousing);
      }
    }

    // Moving pivot group (contains switch cross-stem + sculpted keycap)
    const restY = plateY + 0.145;
    const pivot = new THREE.Group();
    pivot.position.set(posX, restY, posZ);
    keybedGroup.add(pivot);

    // Cross stem (Cherry MX style)
    const stemGroup = new THREE.Group();
    stemGroup.position.y = 0.025;
    const sv = new THREE.Mesh(stemVertGeo, stemMat);
    const sh = new THREE.Mesh(stemHorizGeo, stemMat);
    stemGroup.add(sv, sh);
    pivot.add(stemGroup);

    // Crisp double-shot canvas legend texture
    const legendTex = createKeycapLegendTexture(def, initialProfile.keycaps);
    const legendCanvas = legendTex.image as HTMLCanvasElement;

    const sideMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(getRoleColor(def.role, initialProfile)),
      metalness: 0.03,
      roughness: 0.54,
      bumpMap: pbtGrainTex,
      bumpScale: 0.0018,
    });

    const topMat = new THREE.MeshStandardMaterial({
      map: legendTex,
      metalness: 0.02,
      roughness: 0.52,
      bumpMap: pbtGrainTex,
      bumpScale: 0.0016,
    });

    const capGeo = getCapGeo(def, outerW, outerD);
    const keycapMesh = new THREE.Mesh(capGeo, [sideMat, topMat]);
    keycapMesh.castShadow = true;
    keycapMesh.receiveShadow = true;
    keycapMesh.userData.keyCode = def.code;
    pivot.add(keycapMesh);

    // Raised tactile homing bar seated cleanly on the concave dish of F and J
    if (def.homing) {
      const bar = new THREE.Mesh(homingBarGeo, sideMat);
      bar.position.set(0, 0.186, 0.068);
      bar.userData.keyCode = def.code;
      pivot.add(bar);
    }

    hitMeshes.push(keycapMesh);

    const keyObj: InteractiveKey = {
      def,
      pivot,
      keycapMesh,
      stemMesh: sv,
      legendCanvas,
      legendTex,
      sideMat,
      topMat,
      restY,
      currentY: restY,
      velocityY: 0,
      pressed: false,
      autoReleaseTimer: null,
      panX: Math.max(-1, Math.min(1, posX / (keybedW * 0.5))),
    };
    keys.push(keyObj);
    keyByCode.set(def.code, keyObj);
  }

  // Smooth target colors for lerping case/metal transitions
  const targetCaseColor = new THREE.Color(initialProfile.case.color);
  const targetWeightColor = new THREE.Color(initialProfile.weight.color);
  const targetPlateColor = new THREE.Color(initialProfile.plate.color);
  const targetBlockerColor = new THREE.Color(initialProfile.blocker.color);
  const targetStemColor = new THREE.Color(initialProfile.stemColor);
  const targetKeySideColors = new Map<string, THREE.Color>();
  for (const k of keys) {
    targetKeySideColors.set(k.def.code, new THREE.Color(getRoleColor(k.def.role, initialProfile)));
  }

  const applyProfile = (profile: KeyboardProfile, instant = false): void => {
    targetCaseColor.set(profile.case.color);
    targetWeightColor.set(profile.weight.color);
    targetPlateColor.set(profile.plate.color);
    targetBlockerColor.set(profile.blocker.color);
    targetStemColor.set(profile.stemColor);

    // Toggle authentic American Walnut wood grain map for the Wood profile
    if (profile.case.wood) {
      caseMat.map = walnut.map;
      caseMat.bumpMap = walnut.bumpMap;
      caseMat.bumpScale = 0.012;
      caseMat.color.set('#ffffff');
      targetCaseColor.set('#ffffff');
    } else {
      caseMat.map = null;
      caseMat.bumpMap = beadTex;
      caseMat.bumpScale = 0.0022;
    }
    caseMat.metalness = profile.case.metalness;
    caseMat.roughness = profile.case.roughness;
    caseMat.clearcoat = profile.case.clearcoat ?? 0;
    caseMat.needsUpdate = true;

    weightMat.metalness = profile.weight.metalness;
    weightMat.roughness = profile.weight.roughness;
    plateMat.metalness = profile.plate.metalness;
    plateMat.roughness = profile.plate.roughness;
    blockerMat.metalness = profile.blocker.metalness;
    blockerMat.roughness = profile.blocker.roughness;

    for (const k of keys) {
      drawKeycapLegendCanvas(k.legendCanvas, k.def, profile.keycaps);
      k.legendTex.needsUpdate = true;
      const roleColor = new THREE.Color(getRoleColor(k.def.role, profile));
      targetKeySideColors.set(k.def.code, roleColor);
      if (instant) {
        k.sideMat.color.copy(roleColor);
      }
    }

    if (instant) {
      caseMat.color.copy(targetCaseColor);
      weightMat.color.copy(targetWeightColor);
      weightSolidMat.color.copy(targetWeightColor);
      plateMat.color.copy(targetPlateColor);
      blockerMat.color.copy(targetBlockerColor);
      stemMat.color.copy(targetStemColor);
    }
  };

  const pressKey = (code: string, autoReleaseMs?: number): boolean => {
    const k = keyByCode.get(code);
    if (!k) return false;
    if (k.autoReleaseTimer !== null) {
      window.clearTimeout(k.autoReleaseTimer);
      k.autoReleaseTimer = null;
    }
    k.pressed = true;
    // Fast initial punch velocity downward feels ultra-tactile
    k.velocityY = Math.min(k.velocityY, -2.2);
    if (autoReleaseMs !== undefined) {
      k.autoReleaseTimer = window.setTimeout(() => {
        k.autoReleaseTimer = null;
        releaseKey(code);
      }, autoReleaseMs);
    }
    return true;
  };

  const releaseKey = (code: string): void => {
    const k = keyByCode.get(code);
    if (!k) return;
    if (k.autoReleaseTimer !== null) {
      window.clearTimeout(k.autoReleaseTimer);
      k.autoReleaseTimer = null;
    }
    k.pressed = false;
  };

  const update = (dt: number): void => {
    const clampedDt = Math.min(dt, 0.05);
    const lerpAlpha = 1 - Math.exp(-clampedDt * 8.5);

    caseMat.color.lerp(targetCaseColor, lerpAlpha);
    weightMat.color.lerp(targetWeightColor, lerpAlpha);
    weightSolidMat.color.lerp(targetWeightColor, lerpAlpha);
    plateMat.color.lerp(targetPlateColor, lerpAlpha);
    blockerMat.color.lerp(targetBlockerColor, lerpAlpha);
    stemMat.color.lerp(targetStemColor, lerpAlpha);

    // Damped spring physics for snappy, weighty mechanical key travel
    for (const k of keys) {
      const targetColor = targetKeySideColors.get(k.def.code);
      if (targetColor) {
        k.sideMat.color.lerp(targetColor, lerpAlpha);
      }

      const targetY = k.pressed ? k.restY - PRESS_TRAVEL : k.restY;
      const stiffness = k.pressed ? 820 : 520;
      const damping = k.pressed ? 42 : 26;

      const force = (targetY - k.currentY) * stiffness - k.velocityY * damping;
      k.velocityY += force * clampedDt;
      k.currentY += k.velocityY * clampedDt;

      // Hard bottom-out stop so keycaps never clip the switch plate
      const minY = k.restY - PRESS_TRAVEL - 0.008;
      if (k.currentY < minY) {
        k.currentY = minY;
        k.velocityY = 0;
      }

      k.pivot.position.y = k.currentY;
    }
  };

  const dispose = (): void => {
    beadTex.dispose();
    pbtGrainTex.dispose();
    walnut.map.dispose();
    walnut.bumpMap.dispose();
    brassTex.bumpMap.dispose();
    brassTex.roughnessMap.dispose();
    for (const g of capGeoCache.values()) g.dispose();
    for (const k of keys) {
      k.legendTex.dispose();
      k.sideMat.dispose();
      k.topMat.dispose();
    }
  };

  return {
    root,
    keys,
    keyByCode,
    hitMeshes,
    applyProfile,
    pressKey,
    releaseKey,
    update,
    dispose,
  };
}
