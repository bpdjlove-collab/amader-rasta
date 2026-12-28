import * as THREE from 'three';

export interface ProceduralTexturePack {
  roadMap: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  barrierMap: THREE.CanvasTexture;
  shadowMap: THREE.CanvasTexture;
  buildingMaps: Array<{ map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }>;
  gantryMap: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeColorTexture(canvas: HTMLCanvasElement, maxAnisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function finalizeLinearTexture(canvas: HTMLCanvasElement, maxAnisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function buildRoadTextures(maxAnisotropy: number): { roadMap: THREE.CanvasTexture; roadRoughness: THREE.CanvasTexture } {
  const w = 1024;
  const h = 1024;

  // Color canvas
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  // Roughness canvas (darker = damper/glossier mud, brighter = dry matte dust)
  const rc = document.createElement('canvas');
  rc.width = w;
  rc.height = h;
  const rctx = rc.getContext('2d')!;

  // Base warm packed mountain red-brown soil
  ctx.fillStyle = '#8b5933';
  ctx.fillRect(0, 0, w, h);

  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, w, h);

  // Subtle lighter dusty crown down the center & darker damp soil shoulders
  const shoulderW = w * 0.085;
  const crossGrad = ctx.createLinearGradient(0, 0, w, 0);
  crossGrad.addColorStop(0.0, '#4f2f18');
  crossGrad.addColorStop(0.08, '#6a4021');
  crossGrad.addColorStop(0.22, '#92613b');
  crossGrad.addColorStop(0.5, '#a47047');
  crossGrad.addColorStop(0.78, '#92613b');
  crossGrad.addColorStop(0.92, '#6a4021');
  crossGrad.addColorStop(1.0, '#4f2f18');
  ctx.fillStyle = crossGrad;
  ctx.fillRect(0, 0, w, h);

  // Soft mossy/dry-grass organic edge fringe along left & right borders
  for (let y = 0; y < h; y += 6) {
    const jitterL = 18 + Math.sin(y * 0.04) * 14 + Math.random() * 24;
    const jitterR = 18 + Math.cos(y * 0.037) * 14 + Math.random() * 24;
    ctx.fillStyle = Math.random() > 0.35 ? 'rgba(72, 84, 38, 0.72)' : 'rgba(66, 44, 24, 0.8)';
    ctx.fillRect(0, y, jitterL, 8);
    ctx.fillRect(w - jitterR, y, jitterR, 8);
  }

  // Organic damp earth & sandy patches
  for (let i = 0; i < 65; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const rx = 28 + Math.random() * 75;
    const ry = 40 + Math.random() * 110;
    const isLight = Math.random() > 0.45;
    const pGrad = ctx.createRadialGradient(px, py, rx * 0.1, px, py, Math.max(rx, ry));
    if (isLight) {
      pGrad.addColorStop(0, 'rgba(186, 138, 92, 0.22)');
      pGrad.addColorStop(1, 'rgba(186, 138, 92, 0)');
    } else {
      pGrad.addColorStop(0, 'rgba(82, 46, 22, 0.28)');
      pGrad.addColorStop(1, 'rgba(82, 46, 22, 0)');
    }
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved tire ruts & subtle raised dirt ridges for 3 natural mountain lanes
  const roadInnerX = shoulderW;
  const roadInnerW = w - shoulderW * 2;
  const laneCount = 3;
  const laneW = roadInnerW / laneCount;

  // Raised dry gravel dividers between lanes (helps player read lanes naturally)
  for (let d = 1; d < laneCount; d++) {
    const rx = roadInnerX + laneW * d;
    const divGrad = ctx.createLinearGradient(rx - 22, 0, rx + 22, 0);
    divGrad.addColorStop(0, 'rgba(182, 136, 92, 0)');
    divGrad.addColorStop(0.5, 'rgba(196, 152, 106, 0.38)');
    divGrad.addColorStop(1, 'rgba(182, 136, 92, 0)');
    ctx.fillStyle = divGrad;
    ctx.fillRect(rx - 22, 0, 44, h);
  }

  // Wheel ruts inside each lane
  for (let l = 0; l < laneCount; l++) {
    const cx = roadInnerX + laneW * (l + 0.5);
    for (const offset of [-laneW * 0.2, laneW * 0.2]) {
      const grad = ctx.createLinearGradient(cx + offset - 32, 0, cx + offset + 32, 0);
      grad.addColorStop(0, 'rgba(66, 36, 16, 0)');
      grad.addColorStop(0.5, 'rgba(62, 34, 15, 0.42)');
      grad.addColorStop(1, 'rgba(66, 36, 16, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx + offset - 32, 0, 64, h);

      // Slightly compressed/damp smoothness in ruts for subtle sunset/headlight glint
      const rgrad = rctx.createLinearGradient(cx + offset - 26, 0, cx + offset + 26, 0);
      rgrad.addColorStop(0, 'rgba(175, 175, 175, 0)');
      rgrad.addColorStop(0.5, 'rgba(135, 135, 135, 0.55)');
      rgrad.addColorStop(1, 'rgba(175, 175, 175, 0)');
      rctx.fillStyle = rgrad;
      rctx.fillRect(cx + offset - 26, 0, 52, h);
    }
  }

  // Occasional small muddy damp streaks inside ruts
  for (let i = 0; i < 16; i++) {
    const lane = i % laneCount;
    const cx = roadInnerX + laneW * (lane + 0.5) + (i % 2 === 0 ? -laneW * 0.2 : laneW * 0.2);
    const py = Math.random() * h;
    const ry = 36 + Math.random() * 58;
    const rx = 12 + Math.random() * 14;
    const mGrad = ctx.createRadialGradient(cx, py, 2, cx, py, ry);
    mGrad.addColorStop(0, 'rgba(54, 30, 14, 0.48)');
    mGrad.addColorStop(1, 'rgba(54, 30, 14, 0)');
    ctx.fillStyle = mGrad;
    ctx.beginPath();
    ctx.ellipse(cx, py, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    rctx.fillStyle = 'rgba(110, 110, 110, 0.55)';
    rctx.beginPath();
    rctx.ellipse(cx, py, rx * 0.85, ry * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense grit, red-earth grains, and gravel speckles for crisp speed sensation
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const shade = Math.random();
    if (shade < 0.4) {
      ctx.fillStyle = `rgb(${85 + Math.floor(Math.random() * 28)},${50 + Math.floor(Math.random() * 18)},${28 + Math.floor(Math.random() * 12)})`;
    } else if (shade < 0.8) {
      ctx.fillStyle = `rgb(${152 + Math.floor(Math.random() * 34)},${106 + Math.floor(Math.random() * 28)},${68 + Math.floor(Math.random() * 22)})`;
    } else {
      ctx.fillStyle = `rgb(${182 + Math.floor(Math.random() * 32)},${156 + Math.floor(Math.random() * 28)},${124 + Math.floor(Math.random() * 24)})`;
    }
    const sz = Math.random() < 0.85 ? 2 : 3;
    ctx.fillRect(x, y, sz, sz);

    const rv = 205 + Math.floor(Math.random() * 45);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, 2, 2);
  }

  // Scattered small mountain pebbles & stones along the dirt road (especially near shoulders)
  for (let i = 0; i < 240; i++) {
    const nearEdge = Math.random() < 0.65;
    const px = nearEdge
      ? Math.random() < 0.5
        ? Math.random() * 115
        : w - Math.random() * 115
      : Math.random() * w;
    const py = Math.random() * h;
    const pr = 2 + Math.random() * 4.5;
    const rockV = 110 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${rockV + 10}, ${rockV}, ${rockV - 14}, 0.85)`;
    ctx.beginPath();
    ctx.ellipse(px, py, pr * 1.15, pr * 0.85, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  const roadMap = finalizeColorTexture(c, maxAnisotropy, 1, 14);
  const roadRoughness = finalizeLinearTexture(rc, maxAnisotropy, 1, 14);
  return { roadMap, roadRoughness };
}

function buildTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  // Earthy brown & rocky dry-moss mountain slope floor
  ctx.fillStyle = '#5c4128';
  ctx.fillRect(0, 0, s, s);

  for (let i = 0; i < 90; i++) {
    const px = Math.random() * s;
    const py = Math.random() * s;
    const r = 18 + Math.random() * 52;
    const pick = Math.random();
    ctx.fillStyle =
      pick < 0.4
        ? 'rgba(74, 86, 38, 0.35)'
        : pick < 0.72
        ? 'rgba(118, 82, 48, 0.32)'
        : 'rgba(68, 52, 36, 0.38)';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const pick = Math.random();
    if (pick < 0.45) {
      const b = 80 + Math.floor(Math.random() * 44);
      ctx.fillStyle = `rgb(${b + 20},${b},${b - 22})`;
    } else {
      const g = 68 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgb(${g - 4},${g + 12},${g - 24})`;
    }
    ctx.fillRect(x, y, 3, 3);
  }
  return finalizeColorTexture(c, maxAnisotropy, 24, 30);
}

function buildBarrierTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, w, h);

  // Subtle concrete noise
  for (let i = 0; i < 1600; i++) {
    const v = 135 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${v},${v},${v + 2},0.35)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Hazard stripe band along top
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 14, w, 34);
  ctx.clip();
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 14, w, 34);
  ctx.fillStyle = '#111827';
  for (let x = -64; x < w + 64; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 14);
    ctx.lineTo(x + 24, 14);
    ctx.lineTo(x + 4, 48);
    ctx.lineTo(x - 20, 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  return finalizeColorTexture(c, maxAnisotropy, 1, 1);
}

function buildShadowTexture(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, s * 0.08, s / 2, s / 2, s * 0.48);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildBuildingFacade(
  variant: number,
  maxAnisotropy: number
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const w = 256;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const ec = document.createElement('canvas');
  ec.width = w;
  ec.height = h;
  const ectx = ec.getContext('2d')!;

  const palettes = [
    { wall: '#1f2937', trim: '#374151', litA: '#fef08a', litB: '#bae6fd' },
    { wall: '#283040', trim: '#475569', litA: '#fde68a', litB: '#e0f2fe' },
    { wall: '#2e2b33', trim: '#524c58', litA: '#fcd34d', litB: '#fecaca' },
  ];
  const pal = palettes[variant % palettes.length];

  ctx.fillStyle = pal.wall;
  ctx.fillRect(0, 0, w, h);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, w, h);

  const cols = variant === 1 ? 6 : 5;
  const rows = 14;
  const padX = 10;
  const padY = 8;
  const winW = (w - padX * (cols + 1)) / cols;
  const winH = (h - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    // Horizontal architectural floor band
    ctx.fillStyle = pal.trim;
    ctx.fillRect(0, r * (winH + padY), w, 3);

    for (let col = 0; col < cols; col++) {
      const x = padX + col * (winW + padX);
      const y = padY + r * (winH + padY);
      const rnd = Math.random();
      if (rnd > 0.36) {
        const isWarm = rnd > 0.62;
        const winColor = isWarm ? pal.litA : pal.litB;
        ctx.fillStyle = isWarm ? '#74869e' : '#536884';
        ctx.fillRect(x, y, winW, winH);

        ectx.fillStyle = winColor;
        ectx.globalAlpha = 0.55 + Math.random() * 0.4;
        ectx.fillRect(x + 2, y + 2, winW - 4, winH - 4);
        ectx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#141a24';
        ctx.fillRect(x, y, winW, winH);
      }
    }
  }

  return {
    map: finalizeColorTexture(c, maxAnisotropy, 1, 1),
    emissiveMap: finalizeColorTexture(ec, maxAnisotropy, 1, 1),
  };
}

function buildGantryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const drawSign = () => {
    // Rustic weathered timber signboard
    ctx.fillStyle = '#4a2e16';
    ctx.fillRect(0, 0, w, h);

    // Horizontal wood plank lines & grain
    for (let y = 0; y < h; y += 6) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(30,16,6,0.55)' : 'rgba(110,72,38,0.18)';
      ctx.fillRect(0, y, w, y % 64 === 0 ? 4 : 3);
    }

    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, w - 32, h - 32);

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 88px "Hind Siliguri", "Noto Sans Bengali", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('আমাদের রাস্তা', w * 0.5, h * 0.42);

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 34px "Hind Siliguri", monospace';
    ctx.fillText('HILL PASS · MUD & ROCKS · CAUTION', w * 0.5, h * 0.78);
  };

  drawSign();
  const tex = finalizeColorTexture(c, maxAnisotropy, 1, 1);

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    document.fonts.ready.then(() => {
      drawSign();
      tex.needsUpdate = true;
    });
  }

  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTexturePack {
  const { roadMap, roadRoughness } = buildRoadTextures(maxAnisotropy);
  const terrainMap = buildTerrainTexture(maxAnisotropy);
  const barrierMap = buildBarrierTexture(maxAnisotropy);
  const shadowMap = buildShadowTexture();
  const buildingMaps = [0, 1, 2].map((v) => buildBuildingFacade(v, maxAnisotropy));
  const gantryMap = buildGantryTexture(maxAnisotropy);

  return {
    roadMap,
    roadRoughness,
    terrainMap,
    barrierMap,
    shadowMap,
    buildingMaps,
    gantryMap,
    dispose: () => {
      roadMap.dispose();
      roadRoughness.dispose();
      terrainMap.dispose();
      barrierMap.dispose();
      shadowMap.dispose();
      gantryMap.dispose();
      buildingMaps.forEach((b) => {
        b.map.dispose();
        b.emissiveMap.dispose();
      });
    },
  };
}

/**
 * Generates an equirectangular sky gradient texture for day / sunset / night.
 */
export function createSkyGradientTexture(mode: 'day' | 'sunset' | 'night'): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, h);

  if (mode === 'day') {
    grad.addColorStop(0.0, '#1d4ed8');
    grad.addColorStop(0.32, '#3b82f6');
    grad.addColorStop(0.50, '#93c5fd');
    grad.addColorStop(0.58, '#dbeafe');
    grad.addColorStop(1.0, '#475569');
  } else if (mode === 'sunset') {
    grad.addColorStop(0.0, '#1e1b4b');
    grad.addColorStop(0.24, '#581c87');
    grad.addColorStop(0.41, '#c2410c');
    grad.addColorStop(0.50, '#fb923c');
    grad.addColorStop(0.56, '#fde68a');
    grad.addColorStop(0.68, '#3b1d2e');
    grad.addColorStop(1.0, '#0f172a');
  } else {
    grad.addColorStop(0.0, '#020617');
    grad.addColorStop(0.35, '#0b1120');
    grad.addColorStop(0.50, '#172554');
    grad.addColorStop(0.58, '#1e293b');
    grad.addColorStop(1.0, '#020617');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stars at night
  if (mode === 'night') {
    for (let i = 0; i < 180; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * (h * 0.45);
      const r = Math.random() < 0.85 ? 1 : 1.7;
      ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.random() * 0.6})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sun / moon glow disc on horizon
  const sunX = w * 0.5;
  const sunY = mode === 'day' ? h * 0.34 : mode === 'sunset' ? h * 0.47 : h * 0.28;
  const sunR = mode === 'night' ? 14 : mode === 'sunset' ? 46 : 24;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.1, sunX, sunY, sunR * 2.8);
  if (mode === 'day') {
    sunGrad.addColorStop(0, 'rgba(255, 253, 235, 1)');
    sunGrad.addColorStop(0.3, 'rgba(254, 240, 138, 0.7)');
    sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  } else if (mode === 'sunset') {
    sunGrad.addColorStop(0, 'rgba(255, 247, 205, 1)');
    sunGrad.addColorStop(0.32, 'rgba(251, 146, 60, 0.75)');
    sunGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
  } else {
    sunGrad.addColorStop(0, 'rgba(241, 245, 249, 0.95)');
    sunGrad.addColorStop(0.28, 'rgba(186, 230, 253, 0.32)');
    sunGrad.addColorStop(1, 'rgba(30, 58, 138, 0)');
  }
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR * 2.8, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}
