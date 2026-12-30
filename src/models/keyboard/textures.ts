import * as THREE from 'three';
import type { KeyDef } from './layout';
import type { KeyboardProfile } from './themes';

function seededNoise(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Fine bead-blasted anodized aluminum micro-texture for roughness & bump.
 */
export function createBeadBlastTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const idx = i / 4;
    const x = idx % size;
    const y = Math.floor(idx / size);
    const n = seededNoise(x, y);
    const v = 112 + Math.floor(n * 38);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 2.4);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Subtle frosted PBT plastic micro-grain for keycaps.
 */
export function createPbtGrainTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const idx = i / 4;
    const x = idx % size;
    const y = Math.floor(idx / size);
    const v = 118 + Math.floor(seededNoise(x * 1.7, y * 1.7) * 30);
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich procedural American Walnut wood grain textures (color + bump).
 */
export function createWalnutTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 1024;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const cImg = cCtx.createImageData(w, h);
  const bImg = bCtx.createImageData(w, h);

  for (let y = 0; y < h; y++) {
    const ny = y / h;
    for (let x = 0; x < w; x++) {
      const nx = x / w;
      const warp =
        Math.sin(nx * Math.PI * 2 * 1.5 + Math.sin(ny * Math.PI * 4) * 0.45) * 0.08 +
        Math.sin(nx * Math.PI * 6 + ny * 2.3) * 0.018;
      const band = Math.sin((ny + warp) * 58) * 0.5 + 0.5;
      const fine = Math.sin((ny + warp * 1.4) * 190 + nx * 12) * 0.5 + 0.5;
      const cathedral = Math.sin((Math.hypot((nx - 0.52) * 1.3, (ny - 0.5) * 4.5) + warp * 0.5) * 26) * 0.5 + 0.5;
      const pore = seededNoise(x * 0.65, y * 4.2) > 0.94 ? -0.18 : 0;

      const grain = Math.max(0, Math.min(1, band * 0.5 + cathedral * 0.28 + fine * 0.22 + pore));

      // Warm dark walnut tones
      const r = Math.floor(62 + grain * 66);
      const g = Math.floor(38 + grain * 44);
      const b = Math.floor(22 + grain * 26);

      const idx = (y * w + x) * 4;
      cImg.data[idx] = r;
      cImg.data[idx + 1] = g;
      cImg.data[idx + 2] = b;
      cImg.data[idx + 3] = 255;

      const bv = Math.floor(90 + grain * 135);
      bImg.data[idx] = bv;
      bImg.data[idx + 1] = bv;
      bImg.data[idx + 2] = bv;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  return { map, bumpMap };
}

/**
 * Brushed PVD brass bottom weight with crisp engraved SATISGREAT wordmark & waveform emblem.
 */
export function createBrassWeightTextures(): {
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const w = 1024;
  const h = 384;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Base brushed hairline grain
  bCtx.fillStyle = '#c8c8c8';
  bCtx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const shade = 186 + Math.floor(seededNoise(y * 1.13, 3.7) * 34);
    bCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    bCtx.fillRect(0, y, w, 1);
  }

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y++) {
    const shade = 52 + Math.floor(seededNoise(y * 1.9, 9.1) * 34);
    rCtx.fillStyle = `rgb(${shade},${shade},${shade})`;
    rCtx.fillRect(0, y, w, 1);
  }

  // Subtle engraved perimeter rule
  bCtx.strokeStyle = '#6e6e6e';
  bCtx.lineWidth = 3;
  bCtx.strokeRect(36, 30, w - 72, h - 60);

  rCtx.strokeStyle = '#9a9a9a';
  rCtx.lineWidth = 3;
  rCtx.strokeRect(36, 30, w - 72, h - 60);

  // Subtle acoustic wave emblem
  const drawWave = (ctx: CanvasRenderingContext2D, stroke: string) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const startX = w * 0.5 - 92;
    const midY = h * 0.42;
    for (let i = 0; i <= 184; i += 2) {
      const t = i / 184;
      const env = Math.sin(t * Math.PI);
      const y = midY + Math.sin(t * Math.PI * 6) * 22 * env * env;
      if (i === 0) ctx.moveTo(startX + i, y);
      else ctx.lineTo(startX + i, y);
    }
    ctx.stroke();
  };

  drawWave(bCtx, '#525252');
  drawWave(rCtx, '#b5b5b5');

  // Wordmark (remember: seen from underneath, oriented naturally right-side-up)
  const drawText = (ctx: CanvasRenderingContext2D, fill: string) => {
    ctx.fillStyle = fill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 42px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.letterSpacing = '12px';
    ctx.fillText('SATISGREAT', w * 0.5 + 6, h * 0.65);

    ctx.font = '500 18px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.letterSpacing = '6px';
    ctx.fillText('NO. 01 · 65% CUSTOM', w * 0.5 + 3, h * 0.79);
  };

  drawText(bCtx, '#4d4d4d');
  drawText(rCtx, '#bdbdbd');

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.anisotropy = 4;

  return { bumpMap, roughnessMap };
}

/**
 * Generates a crisp double-shot PBT legend canvas texture for a single keycap's top face.
 */
export function drawKeycapLegendCanvas(
  canvas: HTMLCanvasElement,
  key: KeyDef,
  palette: KeyboardProfile['keycaps'],
): void {
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  let bg = palette.alphaBg;
  let fg = palette.alphaFg;
  if (key.role === 'mod') {
    bg = palette.modBg;
    fg = palette.modFg;
  } else if (key.role === 'accent') {
    bg = palette.accentBg;
    fg = palette.accentFg;
  } else if (key.role === 'space') {
    bg = palette.spaceBg;
    fg = palette.alphaFg;
  }

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Extremely subtle dish shading for tactile realism
  const dish = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.08, w * 0.5, h * 0.5, Math.max(w, h) * 0.66);
  dish.addColorStop(0, 'rgba(0,0,0,0.035)');
  dish.addColorStop(0.75, 'rgba(0,0,0,0.0)');
  dish.addColorStop(1, 'rgba(255,255,255,0.04)');
  ctx.fillStyle = dish;
  ctx.fillRect(0, 0, w, h);

  if (key.role === 'space' || !key.label) {
    return;
  }

  ctx.fillStyle = fg;
  ctx.textBaseline = 'middle';

  const isWide = key.width > 1.1;
  const isSingleAlpha = key.label.length === 1 && !key.subLabel && !isWide;
  const isSymbolArrow = ['▲', '▼', '◀', '▶'].includes(key.label);
  const isCommand = key.label === '⌘' || key.label === '⌫';

  if (key.subLabel) {
    // Classic GMK double-shot top-left stacked sub-legend + legend
    const padX = w * 0.2;
    ctx.textAlign = 'left';
    ctx.font = `600 ${Math.round(h * 0.22)}px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.globalAlpha = 0.8;
    ctx.fillText(key.subLabel, padX, h * 0.30);
    ctx.globalAlpha = 1;
    ctx.font = `600 ${Math.round(h * 0.27)}px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillText(key.label, padX, h * 0.68);
    return;
  }

  if (isSingleAlpha) {
    // Crisp top-left GMK legend placement
    ctx.textAlign = 'left';
    ctx.font = `600 ${Math.round(h * 0.35)}px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillText(key.label, w * 0.19, h * 0.39);
    return;
  }

  if (isSymbolArrow) {
    ctx.textAlign = 'center';
    ctx.font = `500 ${Math.round(h * 0.28)}px "Segoe UI Symbol", "Apple Symbols", sans-serif`;
    ctx.fillText(key.label, w * 0.5, h * 0.52);
    return;
  }

  if (isCommand) {
    ctx.textAlign = key.align === 'right' ? 'right' : 'center';
    const x = key.align === 'right' ? w - w * 0.14 : w * 0.5;
    ctx.font = `500 ${Math.round(h * 0.30)}px "Segoe UI Symbol", "Apple Symbols", sans-serif`;
    ctx.fillText(key.label, x, h * 0.51);
    return;
  }

  // Modifier labels (lowercase minimalist custom keycap style)
  const fontSize = isWide ? Math.round(h * 0.23) : Math.round(h * 0.21);
  ctx.font = `600 ${fontSize}px "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

  if (key.align === 'left') {
    ctx.textAlign = 'left';
    ctx.fillText(key.label, w * 0.14, h * 0.52);
  } else if (key.align === 'right') {
    ctx.textAlign = 'right';
    ctx.fillText(key.label, w - w * 0.13, h * 0.52);
  } else {
    ctx.textAlign = 'center';
    ctx.fillText(key.label, w * 0.5, h * 0.52);
  }
}

export function createKeycapLegendTexture(key: KeyDef, palette: KeyboardProfile['keycaps']): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = key.width >= 2 ? 512 : 256;
  canvas.height = 256;
  drawKeycapLegendCanvas(canvas, key, palette);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
