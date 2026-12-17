import * as T from '../../vendor/three.module.js';

/**
 * Metadata & visual identity per map (accent color, biome badge, and PBR surface palette)
 * used both in the 3D arena renderer and in the redesigned FPS HUB map cards.
 */
export const MAP_THEMES = Object.freeze({
  de_dust2: {
    badge: 'ORIENTE MÉDIO · BOMB DEFUSAL',
    accent: '#eab66c',
    gradient: 'linear-gradient(135deg, #2d2112 0%, #7d5b34 55%, #c99e63 100%)',
    floor: { style: 'desertSand', base: '#a38968', alt: '#8f7758', line: '#6e5b43', rough: 0.9, metal: 0.02 },
    wall: { style: 'stoneBlocks', base: '#b59d7e', alt: '#9c8568', line: '#736049', rough: 0.86, metal: 0.04 },
    cover: { style: 'concreteSlabs', base: '#6e6559', alt: '#575046', line: '#eab66c', rough: 0.78, metal: 0.1 },
    accentMat: { style: 'ribbedSteel', base: '#4a5c4e', alt: '#38473b', line: '#eab66c', rough: 0.65, metal: 0.28 },
  },
  de_mirage: {
    badge: 'MARROCOS · BOMB DEFUSAL',
    accent: '#f0a35e',
    gradient: 'linear-gradient(135deg, #2e1d12 0%, #7a4b2c 55%, #bf7f4e 100%)',
    floor: { style: 'stoneBlocks', base: '#9e846b', alt: '#87705a', line: '#63503f', rough: 0.86, metal: 0.03 },
    wall: { style: 'templeMasonry', base: '#b89e82', alt: '#9e866d', line: '#f0a35e', rough: 0.84, metal: 0.04 },
    cover: { style: 'concreteSlabs', base: '#61574e', alt: '#4d443d', line: '#f0a35e', rough: 0.76, metal: 0.12 },
    accentMat: { style: 'carvedMonolith', base: '#7d4d34', alt: '#613a27', line: '#ffd099', rough: 0.7, metal: 0.16 },
  },
  de_inferno: {
    badge: 'ITÁLIA · BOMB DEFUSAL',
    accent: '#e86b4f',
    gradient: 'linear-gradient(135deg, #2b1510 0%, #6e3528 55%, #b55d45 100%)',
    floor: { style: 'stoneBlocks', base: '#786b60', alt: '#665b51', line: '#4a423b', rough: 0.85, metal: 0.04 },
    wall: { style: 'templeMasonry', base: '#b3957a', alt: '#997d65', line: '#e86b4f', rough: 0.82, metal: 0.05 },
    cover: { style: 'concreteSlabs', base: '#594b45', alt: '#453934', line: '#e86b4f', rough: 0.75, metal: 0.15 },
    accentMat: { style: 'carvedMonolith', base: '#6b382c', alt: '#522920', line: '#ffa085', rough: 0.7, metal: 0.18 },
  },
  de_nuke: {
    badge: 'USINA NUCLEAR · BOMB DEFUSAL',
    accent: '#64d8ff',
    gradient: 'linear-gradient(135deg, #0f1f2e 0%, #244b6e 55%, #4683b5 100%)',
    floor: { style: 'concreteSlabs', base: '#5e666e', alt: '#4e555c', line: '#3b4045', rough: 0.72, metal: 0.16 },
    wall: { style: 'armorPlate', base: '#7a8794', alt: '#626e7a', line: '#64d8ff', rough: 0.58, metal: 0.3 },
    cover: { style: 'ribbedSteel', base: '#34506b', alt: '#273d52', line: '#64d8ff', rough: 0.52, metal: 0.42 },
    accentMat: { style: 'hazardTech', base: '#2c353d', alt: '#1f262c', line: '#ffd166', rough: 0.5, metal: 0.38 },
  },
  de_vertigo: {
    badge: 'ARRANHA-CÉU · BOMB DEFUSAL',
    accent: '#ffd166',
    gradient: 'linear-gradient(135deg, #162436 0%, #345275 55%, #5b82ad 100%)',
    floor: { style: 'concreteSlabs', base: '#737a82', alt: '#616870', line: '#494e54', rough: 0.8, metal: 0.08 },
    wall: { style: 'ribbedConcrete', base: '#545d66', alt: '#434a52', line: '#ffd166', rough: 0.74, metal: 0.18 },
    cover: { style: 'ribbedSteel', base: '#8c6529', alt: '#6e4e1e', line: '#ffd166', rough: 0.58, metal: 0.36 },
    accentMat: { style: 'hazardTech', base: '#2b3138', alt: '#1e2226', line: '#ffd166', rough: 0.52, metal: 0.35 },
  },
  de_cache: {
    badge: 'CHERNOBYL · BOMB DEFUSAL',
    accent: '#8ee06c',
    gradient: 'linear-gradient(135deg, #18211b 0%, #364d3b 55%, #5b7d5e 100%)',
    floor: { style: 'concreteSlabs', base: '#696e68', alt: '#585c57', line: '#424541', rough: 0.82, metal: 0.06 },
    wall: { style: 'ribbedConcrete', base: '#5a6359', alt: '#484f47', line: '#8ee06c', rough: 0.78, metal: 0.14 },
    cover: { style: 'armorPlate', base: '#3d4a3c', alt: '#2f382e', line: '#8ee06c', rough: 0.62, metal: 0.28 },
    accentMat: { style: 'ribbedSteel', base: '#4c5749', alt: '#3b4539', line: '#b2f095', rough: 0.65, metal: 0.26 },
  },
  surf_kitsune: {
    badge: 'CS SURF · 9 FASES',
    accent: '#ff4fd8',
    gradient: 'linear-gradient(135deg, #070a14 0%, #1b1640 55%, #4a1c5e 100%)',
    hull: { style: 'techTiles', base: '#1a1f36', alt: '#121626', line: '#ff4fd8', rough: 0.35, metal: 0.6 },
  },
  surf_rookie: {
    badge: 'CS SURF · 18 FASES',
    accent: '#64d8ff',
    gradient: 'linear-gradient(135deg, #16304d 0%, #2a598a 55%, #5b9ad4 100%)',
    hull: { style: 'techTiles', base: '#213452', alt: '#18263d', line: '#64d8ff', rough: 0.4, metal: 0.5 },
  },
  surf_beginner2: {
    badge: 'CS SURF · 7 FASES',
    accent: '#52f7b8',
    gradient: 'linear-gradient(135deg, #0d1d2e 0%, #1c425e 55%, #2b7a78 100%)',
    hull: { style: 'techTiles', base: '#223b4a', alt: '#182b36', line: '#52f7b8', rough: 0.4, metal: 0.5 },
  },
  surf_life_of_duck: {
    badge: 'CS SURF · 5 FASES',
    accent: '#ffd166',
    gradient: 'linear-gradient(135deg, #1f4f78 0%, #3c8a5e 55%, #8ec973 100%)',
    hull: { style: 'stoneBlocks', base: '#466b47', alt: '#345235', line: '#ffd166', rough: 0.7, metal: 0.1 },
  },
  bhop_eazy: {
    badge: 'CS BHOP · 4 FASES',
    accent: '#5ea4ff',
    gradient: 'linear-gradient(135deg, #101c2e 0%, #244775 55%, #4a7fc2 100%)',
    hull: { style: 'armorPlate', base: '#23354d', alt: '#192738', line: '#5ea4ff', rough: 0.45, metal: 0.5 },
  },
  bhop_badges: {
    badge: 'CS BHOP · 13 FASES',
    accent: '#b88cff',
    gradient: 'linear-gradient(135deg, #120d26 0%, #342166 55%, #6642a8 100%)',
    hull: { style: 'armorPlate', base: '#2b2447', alt: '#1f1936', line: '#b88cff', rough: 0.42, metal: 0.55 },
  },
  bhop_badges_mini: {
    badge: 'CS BHOP · 25 TP',
    accent: '#5ef2df',
    gradient: 'linear-gradient(135deg, #081224 0%, #14365e 55%, #226b8c 100%)',
    hull: { style: 'techTiles', base: '#1b314a', alt: '#132336', line: '#5ef2df', rough: 0.4, metal: 0.55 },
  },
  bhop_fury: {
    badge: 'CS BHOP · FLOW',
    accent: '#ff7854',
    gradient: 'linear-gradient(135deg, #1c0f18 0%, #522436 55%, #94444a 100%)',
    hull: { style: 'armorPlate', base: '#3b222c', alt: '#2b1820', line: '#ff7854', rough: 0.45, metal: 0.5 },
  },
  surf_beginner: {
    badge: 'CS SURF · 7 FASES',
    accent: '#64d8ff',
    gradient: 'linear-gradient(135deg, #132c47 0%, #245785 55%, #55a4d9 100%)',
    hull: { style: 'techTiles', base: '#213954', alt: '#182a40', line: '#64d8ff', rough: 0.4, metal: 0.5 },
  },
  surf_vegetables: {
    badge: 'CS SURF · 10 FASES',
    accent: '#7dff8e',
    gradient: 'linear-gradient(135deg, #123322 0%, #2b6e44 55%, #67b85e 100%)',
    hull: { style: 'stoneBlocks', base: '#2b4f38', alt: '#1f3b29', line: '#7dff8e', rough: 0.55, metal: 0.25 },
  },
  surf_year3000: {
    badge: 'CS SURF · SCI-FI',
    accent: '#5ef2df',
    gradient: 'linear-gradient(135deg, #060d1f 0%, #142c5c 55%, #1d5e8a 100%)',
    hull: { style: 'techTiles', base: '#152542', alt: '#0e192e', line: '#5ef2df', rough: 0.35, metal: 0.65 },
  },
  surf_intro: {
    badge: 'CS SURF · TIER 1',
    accent: '#a6e3ff',
    gradient: 'linear-gradient(135deg, #183047 0%, #34658c 55%, #6aa6cc 100%)',
    hull: { style: 'techTiles', base: '#283e54', alt: '#1d2f40', line: '#a6e3ff', rough: 0.42, metal: 0.45 },
  },
  bhop_eazy_v2: {
    badge: 'CS BHOP · 5 FASES',
    accent: '#66b3ff',
    gradient: 'linear-gradient(135deg, #0e1e33 0%, #224d80 55%, #488bd6 100%)',
    hull: { style: 'armorPlate', base: '#213854', alt: '#18293d', line: '#66b3ff', rough: 0.45, metal: 0.5 },
  },
  bhop_crash_egypt: {
    badge: 'CS BHOP · EGITO',
    accent: '#ffd166',
    gradient: 'linear-gradient(135deg, #3b2814 0%, #8a5e2c 55%, #d6a456 100%)',
    hull: { style: 'templeMasonry', base: '#8c6940', alt: '#705230', line: '#ffd166', rough: 0.8, metal: 0.08 },
  },
  bhop_fury_2: {
    badge: 'CS BHOP · FURY 2',
    accent: '#ff5ea8',
    gradient: 'linear-gradient(135deg, #1f0a1b 0%, #5c1e42 55%, #a8396b 100%)',
    hull: { style: 'armorPlate', base: '#3d1c30', alt: '#2c1322', line: '#ff5ea8', rough: 0.42, metal: 0.55 },
  },
  bhop_grove: {
    badge: 'CS BHOP · 15 FASES',
    accent: '#63f5a4',
    gradient: 'linear-gradient(135deg, #0f291e 0%, #245e45 55%, #4ba87c 100%)',
    hull: { style: 'armorPlate', base: '#1e3d2f', alt: '#152e23', line: '#63f5a4', rough: 0.48, metal: 0.4 },
  },
});

const pbrSetCache = new Map();

function seededNoise(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a tileable 512x512 Albedo + Bump CanvasTexture pair for a themed surface.
 */
function buildProceduralSurface(spec, seedKey) {
  const cacheKey = `${seedKey}|${spec.style || spec.styleFallback}|${spec.base}|${spec.alt}|${spec.line}`;
  if (pbrSetCache.has(cacheKey)) return pbrSetCache.get(cacheKey);

  const style = spec.style && spec.style !== 'Concrete' ? spec.style : (spec.styleFallback || 'concreteSlabs');
  const S = 512;
  const colCanvas = document.createElement('canvas');
  const bmpCanvas = document.createElement('canvas');
  colCanvas.width = colCanvas.height = S;
  bmpCanvas.width = bmpCanvas.height = S;

  const c = colCanvas.getContext('2d');
  const b = bmpCanvas.getContext('2d');

  let hash = 2166136261;
  for (let i = 0; i < cacheKey.length; i++) {
    hash ^= cacheKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rng = seededNoise(hash);

  // Base fill
  c.fillStyle = spec.base;
  c.fillRect(0, 0, S, S);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, S, S);

  // Fine surface micro-grain across all materials so nothing looks flat plastic
  for (let i = 0; i < 3400; i++) {
    const x = Math.floor(rng() * S);
    const y = Math.floor(rng() * S);
    const w = 1 + Math.floor(rng() * 4);
    const h = 1 + Math.floor(rng() * 4);
    const bright = rng() > 0.5;
    c.fillStyle = bright ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    c.fillRect(x, y, w, h);
    b.fillStyle = bright ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
    b.fillRect(x, y, w, h);
  }

  if (style === 'techTiles' || style === 'cleanLab') {
    const step = style === 'cleanLab' ? 128 : 128;
    for (let gx = 0; gx < S; gx += step) {
      for (let gy = 0; gy < S; gy += step) {
        if (((gx + gy) / step) % 2 === 1) {
          c.fillStyle = spec.alt;
          c.globalAlpha = 0.35;
          c.fillRect(gx + 3, gy + 3, step - 6, step - 6);
          c.globalAlpha = 1;
        }
        // Beveled panel seam
        c.strokeStyle = 'rgba(0,0,0,0.42)';
        c.lineWidth = 3;
        c.strokeRect(gx + 1.5, gy + 1.5, step - 3, step - 3);
        c.strokeStyle = 'rgba(255,255,255,0.09)';
        c.lineWidth = 1;
        c.strokeRect(gx + 4, gy + 4, step - 8, step - 8);

        b.strokeStyle = '#262626';
        b.lineWidth = 4;
        b.strokeRect(gx + 1.5, gy + 1.5, step - 3, step - 3);
        b.strokeStyle = '#b8b8b8';
        b.lineWidth = 1.5;
        b.strokeRect(gx + 4.5, gy + 4.5, step - 9, step - 9);

        // Corner bolts
        c.fillStyle = 'rgba(0,0,0,0.35)';
        b.fillStyle = '#303030';
        for (const ox of [10, step - 13]) {
          for (const oy of [10, step - 13]) {
            c.fillRect(gx + ox, gy + oy, 3, 3);
            b.fillRect(gx + ox, gy + oy, 3, 3);
          }
        }
      }
    }
    // Subtle accent trim line
    c.fillStyle = spec.line;
    c.globalAlpha = style === 'cleanLab' ? 0.55 : 0.38;
    c.fillRect(0, S - 10, S, 4);
    if (style === 'cleanLab') {
      c.fillStyle = '#1e282c';
      c.globalAlpha = 0.55;
      c.fillRect(0, S - 76, S, 66);
    }
    c.globalAlpha = 1;
  } else if (style === 'concreteSlabs' || style === 'warehouseEpoxy') {
    const step = 128;
    for (let gx = 0; gx < S; gx += step) {
      for (let gy = 0; gy < S; gy += step) {
        c.fillStyle = rng() > 0.5 ? spec.alt : spec.base;
        c.globalAlpha = 0.28;
        c.fillRect(gx + 2, gy + 2, step - 4, step - 4);
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(0,0,0,0.36)';
        c.lineWidth = 2.5;
        c.strokeRect(gx + 1, gy + 1, step - 2, step - 2);
        b.strokeStyle = '#2e2e2e';
        b.lineWidth = 3;
        b.strokeRect(gx + 1, gy + 1, step - 2, step - 2);
      }
    }
    // Weathering speckles
    for (let i = 0; i < 600; i++) {
      const r = 1 + rng() * 3.5;
      c.fillStyle = rng() > 0.4 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)';
      c.beginPath();
      c.arc(rng() * S, rng() * S, r, 0, Math.PI * 2);
      c.fill();
    }
    if (style === 'warehouseEpoxy') {
      c.fillStyle = spec.line;
      c.globalAlpha = 0.65;
      c.fillRect(0, 24, S, 7);
      c.globalAlpha = 1;
    }
  } else if (style === 'armorPlate' || style === 'hazardTech') {
    // Heavy tactical armor panels with diagonal ribs and rivets
    const rows = 4;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      c.fillStyle = r % 2 === 0 ? spec.base : spec.alt;
      c.fillRect(0, y, S, rh);
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(0, y, S, 4);
      c.fillStyle = 'rgba(255,255,255,0.10)';
      c.fillRect(0, y + 4, S, 2);

      b.fillStyle = '#222222';
      b.fillRect(0, y, S, 4);
      b.fillStyle = '#c4c4c4';
      b.fillRect(0, y + 4, S, 2);

      for (let x = 16; x < S; x += 64) {
        c.fillStyle = 'rgba(0,0,0,0.32)';
        c.fillRect(x, y + 12, 4, 4);
        c.fillRect(x, y + rh - 16, 4, 4);
        b.fillStyle = '#d8d8d8';
        b.fillRect(x, y + 12, 4, 4);
        b.fillRect(x, y + rh - 16, 4, 4);
      }
    }
    for (let x = 0; x < S; x += 256) {
      c.fillStyle = 'rgba(0,0,0,0.4)';
      c.fillRect(x, 0, 4, S);
      b.fillStyle = '#242424';
      b.fillRect(x, 0, 4, S);
    }
    c.fillStyle = spec.line;
    c.globalAlpha = style === 'hazardTech' ? 0.72 : 0.45;
    if (style === 'hazardTech') {
      for (let x = -S; x < S * 2; x += 36) {
        c.beginPath();
        c.moveTo(x, S - 28);
        c.lineTo(x + 18, S - 28);
        c.lineTo(x + 32, S - 6);
        c.lineTo(x + 14, S - 6);
        c.closePath();
        c.fill();
      }
    } else {
      c.fillRect(0, S / 2 - 3, S, 5);
    }
    c.globalAlpha = 1;
  } else if (style === 'ribbedSteel' || style === 'ribbedConcrete' || style === 'rustedSteel') {
    const stripe = style === 'ribbedSteel' ? 32 : 64;
    for (let x = 0; x < S; x += stripe) {
      const grad = c.createLinearGradient(x, 0, x + stripe, 0);
      grad.addColorStop(0, 'rgba(0,0,0,0.26)');
      grad.addColorStop(0.35, 'rgba(255,255,255,0.09)');
      grad.addColorStop(0.75, 'rgba(0,0,0,0.05)');
      grad.addColorStop(1, 'rgba(0,0,0,0.28)');
      c.fillStyle = grad;
      c.fillRect(x, 0, stripe, S);

      const bGrad = b.createLinearGradient(x, 0, x + stripe, 0);
      bGrad.addColorStop(0, '#3a3a3a');
      bGrad.addColorStop(0.4, '#c8c8c8');
      bGrad.addColorStop(1, '#3a3a3a');
      b.fillStyle = bGrad;
      b.fillRect(x, 0, stripe, S);
    }
    for (let y = 0; y < S; y += 128) {
      c.fillStyle = 'rgba(0,0,0,0.38)';
      c.fillRect(0, y, S, 4);
      b.fillStyle = '#202020';
      b.fillRect(0, y, S, 5);
    }
    if (style === 'rustedSteel') {
      for (let i = 0; i < 420; i++) {
        c.fillStyle = rng() > 0.5 ? 'rgba(138, 62, 24, 0.14)' : 'rgba(42, 22, 14, 0.12)';
        const rx = rng() * S, ry = rng() * S;
        c.fillRect(rx, ry, 6 + rng() * 24, 4 + rng() * 14);
      }
    }
  } else if (style === 'stoneBlocks' || style === 'templeMasonry' || style === 'carvedMonolith') {
    const rows = 8;
    const rh = S / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const cols = r % 2 === 0 ? 4 : 4;
      const cw = S / cols;
      const shift = (r % 2) * (cw * 0.5);
      for (let k = -1; k <= cols; k++) {
        const x = k * cw + shift;
        c.fillStyle = (r + k) % 2 === 0 ? spec.base : spec.alt;
        c.globalAlpha = 0.45 + rng() * 0.35;
        c.fillRect(x + 3, y + 3, cw - 6, rh - 6);
        c.globalAlpha = 1;

        c.strokeStyle = 'rgba(18,14,10,0.52)';
        c.lineWidth = 4;
        c.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
        c.strokeStyle = 'rgba(255,245,220,0.12)';
        c.lineWidth = 1.5;
        c.strokeRect(x + 4, y + 4, cw - 8, rh - 8);

        b.strokeStyle = '#1c1c1c';
        b.lineWidth = 5;
        b.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
        b.strokeStyle = '#bdbdbd';
        b.lineWidth = 2;
        b.strokeRect(x + 4, y + 4, cw - 8, rh - 8);
      }
    }
    if (style === 'templeMasonry' || style === 'carvedMonolith') {
      c.fillStyle = spec.line;
      c.globalAlpha = 0.48;
      c.fillRect(0, rh * 2 - 6, S, 8);
      c.fillRect(0, rh * 6 - 6, S, 8);
      b.fillStyle = '#e0e0e0';
      b.fillRect(0, rh * 2 - 6, S, 8);
      b.fillRect(0, rh * 6 - 6, S, 8);
      c.globalAlpha = 1;
    }
  } else if (style === 'veinedMarble') {
    const step = 128;
    // Subtle natural marble veins
    for (let v = 0; v < 26; v++) {
      c.strokeStyle = v % 3 === 0 ? spec.line : 'rgba(255,255,255,0.12)';
      c.globalAlpha = v % 3 === 0 ? 0.32 : 0.18;
      c.lineWidth = 1 + rng() * 2.2;
      c.beginPath();
      let px = rng() * S, py = rng() * S;
      c.moveTo(px, py);
      for (let s = 0; s < 8; s++) {
        px += (rng() - 0.35) * 75;
        py += (rng() - 0.35) * 75;
        c.lineTo(px, py);
      }
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let gx = 0; gx < S; gx += step) {
      for (let gy = 0; gy < S; gy += step) {
        c.strokeStyle = 'rgba(0,0,0,0.45)';
        c.lineWidth = 2.5;
        c.strokeRect(gx + 1, gy + 1, step - 2, step - 2);
        c.strokeStyle = spec.line;
        c.globalAlpha = 0.24;
        c.lineWidth = 1;
        c.strokeRect(gx + 3, gy + 3, step - 6, step - 6);
        c.globalAlpha = 1;
        b.strokeStyle = '#2a2a2a';
        b.lineWidth = 3;
        b.strokeRect(gx + 1, gy + 1, step - 2, step - 2);
      }
    }
  } else if (style === 'desertSand') {
    // Wind-rippled desert hardpan & sandstone grit
    for (let y = 0; y < S; y += 8) {
      const wave = Math.sin((y / S) * Math.PI * 12) * 0.5 + 0.5;
      c.fillStyle = wave > 0.5 ? 'rgba(255,235,205,0.05)' : 'rgba(40,20,8,0.06)';
      c.fillRect(0, y, S, 5);
      b.fillStyle = wave > 0.5 ? '#969696' : '#6c6c6c';
      b.fillRect(0, y, S, 4);
    }
    for (let i = 0; i < 900; i++) {
      const sz = 1 + rng() * 4;
      c.fillStyle = rng() > 0.5 ? 'rgba(55,32,16,0.10)' : 'rgba(255,235,205,0.08)';
      const rx = rng() * S, ry = rng() * S;
      c.fillRect(rx, ry, sz, sz);
      b.fillStyle = '#a8a8a8';
      b.fillRect(rx, ry, sz, sz);
    }
  }

  const map = new T.CanvasTexture(colCanvas);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new T.CanvasTexture(bmpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = T.RepeatWrapping;
  bumpMap.anisotropy = 4;

  const pair = { map, bumpMap };
  pbrSetCache.set(cacheKey, pair);
  return pair;
}

function makeThemedMaterial(spec, seedKey, repeat = 1) {
  const { map, bumpMap } = buildProceduralSurface(spec, seedKey);
  let useMap = map;
  let useBump = bumpMap;
  if (repeat !== 1) {
    useMap = map.clone();
    useMap.repeat.set(repeat, repeat);
    useMap.needsUpdate = true;
    useBump = bumpMap.clone();
    useBump.repeat.set(repeat, repeat);
    useBump.needsUpdate = true;
  }
  return new T.MeshStandardMaterial({
    color: 0xffffff,
    map: useMap,
    bumpMap: useBump,
    bumpScale: 0.055,
    roughnessMap: useBump,
    roughness: spec.rough ?? 0.75,
    metalness: spec.metal ?? 0.12,
    envMapIntensity: 0.9,
  });
}

/**
 * Replaces prototype dev grids on OpenFire GLBs and enriches untextured dark meshes
 * on Ionfall GLBs with themed PBR surfaces while preserving UV tiling and collision geometry.
 */
export function applyExactMapTheme(mapId, root) {
  const theme = MAP_THEMES[mapId];
  if (!theme || !root) return;

  // Ionfall sci-fi arenas: keep existing trimmed PBR textures, enrich untextured structural hulls
  if (theme.hull && !theme.floor) {
    const hullPair = buildProceduralSurface(theme.hull, `${mapId}_hull`);
    const hullBump = hullPair.bumpMap.clone();
    hullBump.repeat.set(4, 4);
    hullBump.needsUpdate = true;

    const upgraded = new Map();
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      let changed = false;
      const next = mats.map((m) => {
        if (!m) return m;
        if ("envMapIntensity" in m) m.envMapIntensity = 0.95;
        if (m.map || m.emissiveIntensity > 0.2) return m;
        const luma = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
        if (luma > 0.65) return m;
        changed = true;
        if (upgraded.has(m.uuid)) return upgraded.get(m.uuid);
        const c = m.clone();
        // Slightly lift pitch-black structural panels so architectural silhouettes read cleanly
        c.color.lerp(new T.Color(theme.hull.base), 0.14);
        c.bumpMap = hullBump;
        c.bumpScale = 0.025;
        c.roughness = Math.min(0.68, Math.max(0.36, m.roughness ?? 0.5));
        c.metalness = Math.max(0.35, m.metalness ?? 0.4);
        upgraded.set(m.uuid, c);
        return c;
      });
      if (changed) o.material = Array.isArray(o.material) ? next : next[0];
    });
    return;
  }

  // OpenFire arenas: replace every Kenney prototype grid texture ("WALL 1x1 meter") with bespoke PBR materials
  const roleMats = {
    floor: makeThemedMaterial(theme.floor, `${mapId}_floor`),
    wall: makeThemedMaterial(theme.wall, `${mapId}_wall`),
    cover: makeThemedMaterial(theme.cover, `${mapId}_cover`),
    accent: makeThemedMaterial(theme.accentMat || theme.cover, `${mapId}_accent`),
  };

  const replaced = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const next = mats.map((m) => {
      if (!m) return m;
      if (replaced.has(m.uuid)) return replaced.get(m.uuid);
      const texName = String(m.map?.name || '').toLowerCase();
      let target = null;
      if (texName.includes('132')) {
        target = roleMats.floor;
      } else if (texName.includes('08') || texName.includes('09') || texName.includes('10')) {
        target = roleMats.wall;
      } else if (texName.includes('134') || texName.includes('06')) {
        target = roleMats.accent;
      } else if (texName.includes('13') || texName.includes('133') || texName.startsWith('texture_')) {
        target = roleMats.cover;
      } else if (m.color) {
        const luma = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
        target = luma > 0.55 ? roleMats.wall : roleMats.cover;
      }
      if (!target) return m;

      // Preserve any custom UV repeat/offset configured on the GLB material's texture
      let outMat = target;
      if (m.map && (m.map.repeat.x !== 1 || m.map.repeat.y !== 1)) {
        outMat = target.clone();
        outMat.map = target.map.clone();
        outMat.map.repeat.copy(m.map.repeat);
        outMat.map.offset.copy(m.map.offset);
        outMat.map.needsUpdate = true;
        outMat.bumpMap = target.bumpMap.clone();
        outMat.bumpMap.repeat.copy(m.map.repeat);
        outMat.bumpMap.offset.copy(m.map.offset);
        outMat.bumpMap.needsUpdate = true;
        outMat.roughnessMap = outMat.bumpMap;
      }
      replaced.set(m.uuid, outMat);
      return outMat;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
  });
}

/**
 * Upgrades Skybreak's procedural box materials (`w.materials`) with rich aerospace PBR textures.
 */
export function applySkybreakTheme(w) {
  const theme = MAP_THEMES.skybreak;
  if (!theme || !w?.materials) return;

  const floorPair = buildProceduralSurface(theme.floor, 'skybreak_floor');
  const wallPair = buildProceduralSurface(theme.wall, 'skybreak_wall');
  const coverPair = buildProceduralSurface(theme.cover, 'skybreak_cover');

  const floorMap = floorPair.map.clone();
  floorMap.repeat.set(22, 22);
  floorMap.needsUpdate = true;
  const floorBump = floorPair.bumpMap.clone();
  floorBump.repeat.set(22, 22);
  floorBump.needsUpdate = true;

  const wallMap = wallPair.map.clone();
  wallMap.repeat.set(2, 2);
  wallMap.needsUpdate = true;
  const wallBump = wallPair.bumpMap.clone();
  wallBump.repeat.set(2, 2);
  wallBump.needsUpdate = true;

  const coverBump = coverPair.bumpMap.clone();
  coverBump.repeat.set(2, 2);
  coverBump.needsUpdate = true;

  for (const [hex, mat] of w.materials.entries()) {
    if (!mat?.isMeshStandardMaterial) continue;
    if (hex === 0x526766) {
      mat.color.setHex(0xd8e6e4);
      mat.map = floorMap;
      mat.bumpMap = floorBump;
      mat.bumpScale = 0.04;
      mat.roughnessMap = floorBump;
      mat.roughness = 0.72;
      mat.metalness = 0.16;
    } else {
      mat.bumpMap = coverBump;
      mat.bumpScale = 0.035;
      mat.roughnessMap = coverBump;
      mat.roughness = Math.min(0.7, mat.roughness ?? 0.65);
      mat.metalness = Math.max(0.18, mat.metalness ?? 0.15);
      if (!mat.map && hex !== 0xa38d72 && hex !== 0xced2b7) {
        mat.map = wallMap;
        mat.color.lerp(new T.Color(0xffffff), 0.35);
      }
    }
    mat.needsUpdate = true;
  }
}
