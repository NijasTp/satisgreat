import * as THREE from 'three';
import type { KeyRowProfile } from './layout';

/**
 * Row-specific sculpted Cherry-profile heights & top tilts (radians, + = tilt back toward user).
 */
const ROW_PROFILE: Record<KeyRowProfile, { height: number; tilt: number; dishDepth: number }> = {
  0: { height: 0.258, tilt: 0.14, dishDepth: 0.022 }, // R1 (Esc / Numbers)
  1: { height: 0.228, tilt: 0.055, dishDepth: 0.020 }, // R2 (Tab / QWERTY)
  2: { height: 0.208, tilt: -0.02, dishDepth: 0.020 }, // R3 (Caps / ASDF)
  3: { height: 0.218, tilt: -0.085, dishDepth: 0.020 }, // R4 (Shift / ZXCV)
  4: { height: 0.222, tilt: -0.06, dishDepth: 0.018 }, // R4 bottom
};

/**
 * Generates a closed rounded-rectangle loop of (x, z) points going CCW around Y.
 */
function sampleRoundedRect(
  halfW: number,
  halfD: number,
  radius: number,
  segmentsPerCorner = 4,
): Array<[number, number]> {
  const r = Math.min(radius, halfW * 0.45, halfD * 0.45);
  const corners: Array<[number, number, number]> = [
    [halfW - r, -halfD + r, -Math.PI / 2],
    [halfW - r, halfD - r, 0],
    [-halfW + r, halfD - r, Math.PI / 2],
    [-halfW + r, -halfD + r, Math.PI],
  ];
  const pts: Array<[number, number]> = [];
  for (const [cx, cz, startA] of corners) {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const a = startA + (i / segmentsPerCorner) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
  }
  return pts;
}

/**
 * Builds an authentic sculpted Cherry-profile keycap with:
 *  - tapered rounded skirt
 *  - chamfered top lip
 *  - real concave cylindrical/spherical dish (convex arch on Spacebar)
 *  - exact two material groups: 0 = side walls, 1 = crisp top legend face
 */
export function createKeycapGeometry(
  outerW: number,
  outerD: number,
  row: KeyRowProfile,
  isSpacebar = false,
): THREE.BufferGeometry {
  const profile = ROW_PROFILE[row];
  const H = profile.height;
  const tilt = isSpacebar ? -0.025 : profile.tilt;
  const dish = isSpacebar ? -0.024 : profile.dishDepth;

  const baseHW = outerW * 0.5;
  const baseHD = outerD * 0.5;

  // Classic Cherry taper: narrower at top, slightly shifted back for R1-R4 feel
  const taperX = Math.min(0.064, outerW * 0.16);
  const taperZ = 0.072;
  const topHW = baseHW - taperX;
  const topHD = baseHD - taperZ;
  const topOffsetZ = -0.014;

  // Ring definitions from bottom skirt up to rounded top edge
  const rings = [
    { t: 0.0, s: 0.0, yMul: 0.0, rad: 0.028 },
    { t: 0.12, s: 0.08, yMul: 0.14, rad: 0.030 },
    { t: 0.72, s: 0.78, yMul: 0.78, rad: 0.034 },
    { t: 0.90, s: 0.95, yMul: 0.95, rad: 0.036 },
    { t: 0.97, s: 1.0, yMul: 0.995, rad: 0.037 },
    { t: 1.0, s: 1.12, yMul: 1.0, rad: 0.034 },
  ];

  const corners = 4;
  const ringPtsCount = (corners + 1) * 4;

  const positions: number[] = [];
  const uvs: number[] = [];
  const sideIndices: number[] = [];
  const topIndices: number[] = [];

  const evalDishY = (lx: number, lz: number): number => {
    const nx = lx / Math.max(0.05, topHW);
    const nz = lz / Math.max(0.05, topHD);
    if (isSpacebar) {
      // Smooth convex rounded thumb contour along Z
      return -(Math.abs(nz) ** 2.1) * Math.abs(dish) * 1.1 - Math.abs(nx) ** 4 * 0.008;
    }
    // Authentic Cherry cylindrical scoop along X + subtle edge lift along Z
    const cylX = (nx * nx - 1) * dish * 0.92;
    const edgeZ = (nz * nz - 1) * dish * 0.34;
    return cylX + edgeZ;
  };

  const ringStartOffsets: number[] = [];
  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const hw = THREE.MathUtils.lerp(baseHW, topHW, Math.min(ring.s, 1.06));
    const hd = THREE.MathUtils.lerp(baseHD, topHD, Math.min(ring.s, 1.06));
    const oz = THREE.MathUtils.lerp(0, topOffsetZ, ring.t);
    const loop = sampleRoundedRect(hw, hd, ring.rad, corners);

    ringStartOffsets.push(positions.length / 3);
    for (let i = 0; i < loop.length; i++) {
      const [x, z] = loop[i];
      const baseH = H * ring.yMul;
      const tiltLift = (z - oz) * Math.tan(tilt) * ring.t;
      const dishLift = r === rings.length - 1 ? evalDishY(x, z - oz) : 0;
      positions.push(x, baseH + tiltLift + dishLift, z);
      uvs.push(i / loop.length, ring.t);
    }
  }

  // Side triangles connecting rings
  for (let r = 0; r < rings.length - 1; r++) {
    const a0 = ringStartOffsets[r];
    const b0 = ringStartOffsets[r + 1];
    for (let i = 0; i < ringPtsCount; i++) {
      const iNext = (i + 1) % ringPtsCount;
      sideIndices.push(a0 + i, b0 + i, b0 + iNext);
      sideIndices.push(a0 + i, b0 + iNext, a0 + iNext);
    }
  }

  // Recessed bottom lip closure (subtle hollow underside look if orbited underneath)
  const innerBaseStart = positions.length / 3;
  const innerLoop = sampleRoundedRect(baseHW - 0.04, baseHD - 0.04, 0.018, corners);
  for (let i = 0; i < innerLoop.length; i++) {
    const [x, z] = innerLoop[i];
    positions.push(x, 0.008, z);
    uvs.push(i / innerLoop.length, 0);
  }
  const outerBaseStart = ringStartOffsets[0];
  for (let i = 0; i < ringPtsCount; i++) {
    const iNext = (i + 1) % ringPtsCount;
    sideIndices.push(outerBaseStart + i, outerBaseStart + iNext, innerBaseStart + iNext);
    sideIndices.push(outerBaseStart + i, innerBaseStart + iNext, innerBaseStart + i);
  }

  // Top surface grid (group 1 = legend material) mapped cleanly to 0..1 UVs
  const topInnerHW = topHW - 0.004;
  const topInnerHD = topHD - 0.004;
  const gridX = isSpacebar ? 18 : 10;
  const gridZ = 8;
  const topGridStart = positions.length / 3;

  const topR = 0.028;
  const clampRounded = (x: number, z: number): [number, number] => {
    const cx = Math.max(-(topInnerHW - topR), Math.min(topInnerHW - topR, x));
    const cz = Math.max(-(topInnerHD - topR), Math.min(topInnerHD - topR, z));
    const dx = x - cx;
    const dz = z - cz;
    const dist = Math.hypot(dx, dz);
    if (dist > topR) {
      return [cx + (dx / dist) * topR, cz + (dz / dist) * topR];
    }
    return [x, z];
  };

  for (let gz = 0; gz <= gridZ; gz++) {
    const vz = gz / gridZ;
    const rawZ = (vz * 2 - 1) * topInnerHD;
    for (let gx = 0; gx <= gridX; gx++) {
      const vx = gx / gridX;
      const rawX = (vx * 2 - 1) * topInnerHW;
      const [x, lz] = clampRounded(rawX, rawZ);
      const z = lz + topOffsetZ;
      const y = H + lz * Math.tan(tilt) + evalDishY(x, lz) + 0.0012;
      positions.push(x, y, z);
      // UVs mapped upright: top of key (-Z) -> v=1, bottom (+Z) -> v=0
      uvs.push((x / (topInnerHW * 2)) + 0.5, 1 - ((lz / (topInnerHD * 2)) + 0.5));
    }
  }

  const stride = gridX + 1;
  for (let gz = 0; gz < gridZ; gz++) {
    for (let gx = 0; gx < gridX; gx++) {
      const a = topGridStart + gz * stride + gx;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // Front face pointing +Y (CCW viewed from above)
      topIndices.push(a, c, b);
      topIndices.push(b, c, d);
    }
  }

  const allIndices = [...sideIndices, ...topIndices];
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(allIndices);
  geo.addGroup(0, sideIndices.length, 0);
  geo.addGroup(sideIndices.length, topIndices.length, 1);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to create a rounded rectangle THREE.Shape centered at (0, 0).
 */
export function createRoundedRectShape(width: number, height: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw, hh);
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Helper to create a hollow rounded rectangle frame shape (outer with inner hole).
 */
export function createFrameShape(
  outerW: number,
  outerH: number,
  outerR: number,
  innerW: number,
  innerH: number,
  innerR: number,
): THREE.Shape {
  const outer = createRoundedRectShape(outerW, outerH, outerR);
  const hole = new THREE.Path();
  const hw = innerW * 0.5;
  const hh = innerH * 0.5;
  const r = Math.min(innerR, hw, hh);
  hole.moveTo(-hw + r, -hh);
  hole.lineTo(hw - r, -hh);
  hole.quadraticCurveTo(hw, -hh, hw, -hh + r);
  hole.lineTo(hw, hh - r);
  hole.quadraticCurveTo(hw, hh, hw - r, hh);
  hole.lineTo(-hw + r, hh);
  hole.quadraticCurveTo(-hw, hh, -hw, hh - r);
  hole.lineTo(-hw, -hh + r);
  hole.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  outer.holes.push(hole);
  return outer;
}

/**
 * Creates a solid beveled wedge extruded along the X axis for authentic 6.5° CNC side profile.
 */
export function createWedgeBodyGeometry(
  width: number,
  depth: number,
  frontH: number,
  backH: number,
  bevelSize = 0.032,
): THREE.BufferGeometry {
  const hd = depth * 0.5;
  // Side silhouette in XY plane (X = board Z after rotation, Y = height)
  const shape = new THREE.Shape();
  // Note: after rotateY(-PI/2), shape +X maps to +Z (front), shape -X maps to -Z (back)
  const r = 0.03;
  shape.moveTo(-hd + r, 0);
  shape.lineTo(hd - r, 0);
  shape.quadraticCurveTo(hd, 0, hd, r);
  shape.lineTo(hd, frontH - r);
  shape.quadraticCurveTo(hd, frontH, hd - r, frontH);
  shape.lineTo(-hd + r, backH);
  shape.quadraticCurveTo(-hd, backH, -hd, backH - r);
  shape.lineTo(-hd, r);
  shape.quadraticCurveTo(-hd, 0, -hd + r, 0);

  const innerSpan = Math.max(0.1, width - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerSpan,
    bevelEnabled: true,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 5,
    curveSegments: 8,
  });

  // Center along extrusion Z axis, then rotate so extrusion runs along world X
  geo.translate(0, 0, -innerSpan * 0.5);
  geo.rotateY(-Math.PI / 2);

  // Normalize UVs smoothly so wood grain & bead blast map naturally across X and Z
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const ny = Math.abs(nrm.getY(i));
    if (ny > 0.55) {
      uv.setXY(i, px / width + 0.5, pz / depth + 0.5);
    } else {
      uv.setXY(i, px / width + 0.5, py / backH);
    }
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}
