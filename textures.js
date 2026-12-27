import { THREE } from './three-vendor.js';

/**
 * Procedural HTML5 Canvas textures for Sheru Bhai Run.
 * Zero external image requests; proper sRGB color space and anisotropy.
 */
export function createTextureLibrary(maxAnisotropy = 4) {
  const created = [];

  function finalize(canvas, repeatX = 1, repeatY = 1, isColor = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = Math.min(maxAnisotropy, 8);
    tex.needsUpdate = true;
    created.push(tex);
    return tex;
  }

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return [c, c.getContext('2d')];
  }

  // Royal sandstone cobblestone road with 3 crisp lanes
  function roadTexture() {
    const [c, ctx] = makeCanvas(512, 512);
    // Base warm sandstone
    ctx.fillStyle = '#c89e6e';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle longitudinal lane bands
    ctx.fillStyle = '#be9262';
    ctx.fillRect(36, 0, 140, 512);
    ctx.fillRect(186, 0, 140, 512);
    ctx.fillRect(336, 0, 140, 512);

    // Cobblestone tiles
    const rows = 16;
    const cols = 10;
    const rh = 512 / rows;
    const cw = 512 / cols;
    let seed = 42;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        const y = r * rh;
        const shade = Math.floor((rand() - 0.5) * 20);
        const rr = 204 + shade;
        const gg = 162 + shade;
        const bb = 114 + shade;
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);

        ctx.strokeStyle = 'rgba(110, 72, 36, 0.22)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 2, y + 2, cw - 4, rh - 4);
      }
    }

    // Subtle royal side stripes
    ctx.fillStyle = '#8b2f23';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);

    ctx.fillStyle = '#f8d26a';
    ctx.fillRect(26, 0, 10, 512);
    ctx.fillRect(476, 0, 10, 512);

    // Dashed cream-gold lane dividers at x = 181 and 331 (approx 1/3 and 2/3)
    ctx.fillStyle = '#fff3cf';
    const laneXs = [179, 325];
    for (const lx of laneXs) {
      for (let y = 16; y < 512; y += 96) {
        ctx.fillRect(lx, y, 10, 52);
        ctx.fillStyle = 'rgba(120, 66, 20, 0.28)';
        ctx.fillRect(lx, y + 52, 10, 4);
        ctx.fillStyle = '#fff3cf';
      }
    }

    return finalize(c, 1, 2, true);
  }

  // Wooden bridge deck planks
  function bridgeTexture() {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#6f4222';
    ctx.fillRect(0, 0, 512, 512);

    const planks = 14;
    const ph = 512 / planks;
    for (let i = 0; i < planks; i++) {
      const y = i * ph;
      const lum = (i % 3 === 0 ? 10 : i % 2 === 0 ? -8 : 0);
      ctx.fillStyle = `rgb(${164 + lum}, ${108 + lum}, ${60 + lum})`;
      ctx.fillRect(0, y + 2, 512, ph - 4);

      // Grain streaks
      ctx.strokeStyle = 'rgba(84, 46, 20, 0.25)';
      ctx.lineWidth = 2;
      for (let g = 0; g < 3; g++) {
        ctx.beginPath();
        const gy = y + 8 + g * (ph * 0.28);
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(160, gy + (g % 2 ? 3 : -3), 340, gy - 2, 512, gy);
        ctx.stroke();
      }

      // Iron nail heads
      ctx.fillStyle = '#3d2817';
      const nails = [22, 178, 334, 490];
      for (const nx of nails) {
        ctx.beginPath();
        ctx.arc(nx, y + ph * 0.35, 3, 0, Math.PI * 2);
        ctx.arc(nx, y + ph * 0.68, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle painted lane guides
    ctx.fillStyle = 'rgba(255, 236, 179, 0.65)';
    for (let y = 12; y < 512; y += 84) {
      ctx.fillRect(178, y, 8, 42);
      ctx.fillRect(326, y, 8, 42);
    }

    // Red-gold trim edges
    ctx.fillStyle = '#92400e';
    ctx.fillRect(0, 0, 18, 512);
    ctx.fillRect(494, 0, 18, 512);

    return finalize(c, 1, 2, true);
  }

  // Sparkling turquoise river
  function riverTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#0ea5a4');
    grad.addColorStop(0.5, '#22d3ee');
    grad.addColorStop(1, '#0891b2');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 24; i++) {
      const x = (i * 53) % 256;
      const y = (i * 37) % 256;
      const len = 26 + (i % 4) * 14;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + 6, x + len, y);
      ctx.stroke();
    }
    return finalize(c, 3, 2, true);
  }

  // Cascading waterfall sheet
  function waterfallTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createLinearGradient(0, 0, 256, 0);
    grad.addColorStop(0, '#0284c7');
    grad.addColorStop(0.3, '#38bdf8');
    grad.addColorStop(0.5, '#e0f2fe');
    grad.addColorStop(0.7, '#38bdf8');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 34; i++) {
      const x = (i * 19) % 256;
      const y = (i * 47) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.68)' : 'rgba(186,230,253,0.45)';
      ctx.fillRect(x, y, 5 + (i % 3) * 4, 40 + (i % 5) * 14);
    }
    return finalize(c, 1, 2, true);
  }

  // Wooden cargo crate
  function crateTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#c4813d';
    ctx.fillRect(0, 0, 256, 256);

    // Horizontal boards
    for (let i = 0; i < 5; i++) {
      const y = i * 51;
      ctx.fillStyle = i % 2 === 0 ? '#cc8842' : '#bc7936';
      ctx.fillRect(18, y + 2, 220, 47);
      ctx.strokeStyle = '#6f3e16';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, y + 2, 220, 47);
    }

    // Diagonal cross brace
    ctx.strokeStyle = '#a66528';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(22, 22);
    ctx.lineTo(234, 234);
    ctx.stroke();

    // Outer thick frame
    ctx.strokeStyle = '#7c4519';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, 230, 230);

    // Brass corner studs
    ctx.fillStyle = '#f59e0b';
    const corners = [
      [20, 20],
      [236, 20],
      [20, 236],
      [236, 236],
    ];
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    return finalize(c, 1, 1, true);
  }

  // Road barrier warning stripe texture
  function barrierTexture() {
    const [c, ctx] = makeCanvas(512, 128);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = '#dc2626';
    for (let x = -128; x < 640; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 128);
      ctx.lineTo(x + 48, 128);
      ctx.lineTo(x + 112, 0);
      ctx.lineTo(x + 64, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Gold border trim top & bottom
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 14);
    ctx.fillRect(0, 114, 512, 14);

    // Downward arrows indicating SLIDE
    ctx.fillStyle = '#1e130d';
    ctx.font = 'bold 46px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fffdf7';
    ctx.fillRect(146, 32, 220, 64);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 5;
    ctx.strokeRect(146, 32, 220, 64);
    ctx.fillStyle = '#b91c1c';
    ctx.fillText('SLIDE ↓', 256, 66);

    return finalize(c, 1, 1, true);
  }

  // Embossed golden coin face
  function coinFaceTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createRadialGradient(108, 96, 20, 128, 128, 128);
    grad.addColorStop(0, '#fff7a8');
    grad.addColorStop(0.55, '#fbbf24');
    grad.addColorStop(1, '#b45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // Rim ring
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(128, 128, 108, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(128, 128, 92, 0, Math.PI * 2);
    ctx.stroke();

    // Crown motif inside coin
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.moveTo(76, 162);
    ctx.lineTo(66, 98);
    ctx.lineTo(104, 126);
    ctx.lineTo(128, 82);
    ctx.lineTo(152, 126);
    ctx.lineTo(190, 98);
    ctx.lineTo(180, 162);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fde68a';
    ctx.fillRect(78, 166, 100, 14);

    return finalize(c, 1, 1, true);
  }

  // Gold chain medallion texture
  function medallionTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    const grad = ctx.createRadialGradient(100, 90, 16, 128, 128, 128);
    grad.addColorStop(0, '#fff9c4');
    grad.addColorStop(0.6, '#f59e0b');
    grad.addColorStop(1, '#92400e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(128, 128, 106, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#451a03';
    ctx.font = 'bold 138px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S', 128, 138);

    return finalize(c, 1, 1, true);
  }

  // Decorative desi signboards
  function signTexture(title, subtitle, bgHex = '#fef3c7', accentHex = '#b45309') {
    const [c, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 22;
    ctx.strokeRect(11, 11, 490, 234);

    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = 6;
    ctx.strokeRect(28, 28, 456, 200);

    ctx.fillStyle = '#24140a';
    ctx.font = 'bold 54px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, subtitle ? 104 : 128);

    if (subtitle) {
      ctx.fillStyle = accentHex;
      ctx.font = 'bold 34px Plus Jakarta Sans, sans-serif';
      ctx.fillText(subtitle, 256, 174);
    }

    const tex = finalize(c, 1, 1, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  // Village stucco wall with wooden windows & arch doorway
  function cottageTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#fef0d6';
    ctx.fillRect(0, 0, 256, 256);

    // Lower painted ochre band
    ctx.fillStyle = '#ea8a48';
    ctx.fillRect(0, 176, 256, 80);

    // Arched door
    ctx.fillStyle = '#6d3918';
    ctx.beginPath();
    ctx.arc(128, 178, 30, Math.PI, 0);
    ctx.lineTo(158, 256);
    ctx.lineTo(98, 256);
    ctx.closePath();
    ctx.fill();

    // Windows
    const wins = [44, 176];
    for (const wx of wins) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(wx, 72, 36, 48);
      ctx.strokeStyle = '#7c2d12';
      ctx.lineWidth = 5;
      ctx.strokeRect(wx, 72, 36, 48);
      ctx.beginPath();
      ctx.moveTo(wx + 18, 72);
      ctx.lineTo(wx + 18, 120);
      ctx.moveTo(wx, 96);
      ctx.lineTo(wx + 36, 96);
      ctx.stroke();
    }

    return finalize(c, 1, 1, true);
  }

  // Grass slope texture
  function grassTexture() {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#48a84b';
    ctx.fillRect(0, 0, 256, 256);
    let s = 17;
    const rand = () => {
      s = (s * 48271) % 2147483647;
      return (s - 1) / 2147483646;
    };
    for (let i = 0; i < 240; i++) {
      const x = rand() * 256;
      const y = rand() * 256;
      const r = 4 + rand() * 14;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(115, 204, 82, 0.35)' : 'rgba(42, 130, 56, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return finalize(c, 2, 2, true);
  }

  // Soft radial contact shadow
  function contactShadowTexture() {
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
    g.addColorStop(0, 'rgba(20, 12, 6, 0.56)');
    g.addColorStop(0.55, 'rgba(20, 12, 6, 0.26)');
    g.addColorStop(1, 'rgba(20, 12, 6, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = finalize(c, 1, 1, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  // Soft radial glow sprite
  function glowTexture() {
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(255, 252, 210, 0.95)');
    g.addColorStop(0.35, 'rgba(253, 224, 71, 0.52)');
    g.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = finalize(c, 1, 1, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  // Vibrant mountain sky dome gradient
  function skyDomeTexture() {
    const [c, ctx] = makeCanvas(512, 512);
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, '#1e7be5');
    g.addColorStop(0.34, '#56b4ff');
    g.addColorStop(0.52, '#a7e0ff');
    g.addColorStop(0.62, '#dff4ff');
    g.addColorStop(0.75, '#b8e2c8');
    g.addColorStop(1.0, '#6bbf6d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    const tex = finalize(c, 1, 1, true);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }

  const library = {
    road: roadTexture(),
    bridge: bridgeTexture(),
    river: riverTexture(),
    waterfall: waterfallTexture(),
    crate: crateTexture(),
    barrier: barrierTexture(),
    coinFace: coinFaceTexture(),
    medallion: medallionTexture(),
    cottage: cottageTexture(),
    grass: grassTexture(),
    contactShadow: contactShadowTexture(),
    glow: glowTexture(),
    skyDome: skyDomeTexture(),
    signs: [
      signTexture('SHERU KINGDOM', 'Royal Road →', '#fef3c7', '#b45309'),
      signTexture('LOMDI ALERT!', 'Crown Chor Ahead', '#fee2e2', '#b91c1c'),
      signTexture('CHAI DHABA', '500m Ahead', '#ecfccb', '#3f6212'),
      signTexture('PAISA HI PAISA', 'Grab Gold!', '#fef9c3', '#a16207'),
    ],
    dispose() {
      for (const t of created) t.dispose();
    },
  };

  return library;
}
