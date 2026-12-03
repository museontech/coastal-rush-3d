import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/** Checkered coral/indigo skate-plaza pattern inspired by Shopify BFCM Skate */
export function createCheckeredTexture(colorA = '#ef6a5b', colorB = '#3b3794'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const cells = 8;
  const sz = 256 / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? colorA : colorB;
      ctx.fillRect(x * sz, y * sz, sz, sz);
    }
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 256, 256);
  return finalizeTexture(c, 2, 2);
}

/** Mint-and-cream seaside striped awning texture */
export function createStripeTexture(colorA = '#2eb8a6', colorB = '#f7f3ea'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * w, 0, w, 256);
  }
  return finalizeTexture(c, 2, 1);
}

/** Sunlit coastal concrete track deck with clean architectural expansion joints and lane guides */
export function createPlazaDeckTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#f5f0e7';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete grain
  ctx.fillStyle = 'rgba(120, 113, 108, 0.05)';
  for (let i = 0; i < 600; i++) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    ctx.fillRect(x, y, 4, 4);
  }

  // Tile seams
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.14)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Three subtle lane guides
  ctx.strokeStyle = 'rgba(46, 184, 166, 0.35)';
  ctx.lineWidth = 5;
  ctx.setLineDash([28, 22]);
  for (const x of [170, 342]) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Crisp graphic side stripes
  ctx.fillStyle = '#2eb8a6';
  ctx.fillRect(0, 0, 18, 512);
  ctx.fillRect(494, 0, 18, 512);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 0, 4, 512);
  ctx.fillRect(490, 0, 4, 512);

  return finalizeTexture(c, 1, 2);
}

/** Harbour timber pier planks texture */
export function createTimberDeckTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d9a46f';
  ctx.fillRect(0, 0, 512, 512);

  const plankH = 32;
  for (let y = 0; y < 512; y += plankH) {
    ctx.fillStyle = (y / plankH) % 2 === 0 ? '#dca874' : '#cf965f';
    ctx.fillRect(0, y, 512, plankH - 3);
    ctx.fillStyle = 'rgba(45, 28, 12, 0.35)';
    ctx.fillRect(0, y + plankH - 3, 512, 3);
  }

  // Painted yellow harbor safety stripes
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 20, 512);
  ctx.fillRect(492, 0, 20, 512);
  ctx.fillStyle = '#1e293b';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(0, y, 20, 26);
    ctx.fillRect(492, y, 20, 26);
  }
  return finalizeTexture(c, 1, 2);
}

/** Bold typography spinning globe texture (nod to Shopify BFCM live globe) */
export function createSolarGlobeTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.5, '#2563eb');
  grad.addColorStop(1, '#312e81');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 3;
  for (let x = 0; x < 1024; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Graphic bands
  const bands = [
    { y: 120, bg: '#f8fafc', fg: '#0f172a', text: 'COASTAL RUSH  •  SOLAR RUN  •  COASTAL RUSH  •  ' },
    { y: 230, bg: '#0f172a', fg: '#f8fafc', text: 'SOLARPUNK PLAZA  ★  RUN FAST  ★  SOLARPUNK PLAZA  ★  ' },
    { y: 340, bg: '#2eb8a6', fg: '#0f172a', text: 'COLLECT  •  BOOST  •  EXPLORE  •  COLLECT  •  BOOST  •  ' },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.bg;
    ctx.fillRect(0, b.y, 1024, 72);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, b.y, 1024, 4);
    ctx.fillRect(0, b.y + 68, 1024, 4);
    ctx.fillStyle = b.fg;
    ctx.font = '800 40px "Space Grotesk", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, 16, b.y + 38);
  }
  return finalizeTexture(c, 1, 1);
}

/** Graffiti-style floor controls decal (direct visual tribute to bfcm.shopify.com/skate spawn pad!) */
export function createFloorStencilTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  ctx.clearRect(0, 0, 1024, 512);

  const drawKey = (x: number, y: number, w: number, h: number, label: string) => {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.stroke();

    // Street-stencil spray accent line
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 6, w - 12, h - 12, 10);
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '800 38px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 2);
    ctx.restore();
  };

  // Left cluster: A / W / S / D
  drawKey(195, 115, 92, 86, 'W');
  drawKey(95, 212, 92, 86, 'A');
  drawKey(195, 212, 92, 86, 'S');
  drawKey(295, 212, 92, 86, 'D');

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.font = '700 26px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('STEER & SLIDE', 241, 342);

  // Right bar: SPACE
  drawKey(585, 206, 330, 94, 'SPACE');
  ctx.fillText('JUMP / DOUBLE JUMP', 750, 342);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Billboard graphic sign texture */
export function createBillboardTexture(line1: string, line2: string, border = '#7c3aed'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#f8f5ef';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = border;
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 490, 234);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 464, 208);

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 48px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(line1, 256, 102);
  ctx.fillStyle = border;
  ctx.font = '800 40px "Space Grotesk", sans-serif';
  ctx.fillText(line2, 256, 166);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Letter badge texture for R-U-S-H collectibles */
export function createLetterBadgeTexture(letter: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#0f172a';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '800 72px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(letter, 64, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Stylized water surface texture with sparkling caustic bands */
export function createOceanTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#1598cc';
  ctx.fillRect(0, 0, 512, 512);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 127) % 512;
    const y = (i * 73) % 512;
    const w = 48 + (i % 4) * 26;
    ctx.beginPath();
    ctx.roundRect(x, y, w, 6, 3);
    ctx.fill();
  }
  return finalizeTexture(c, 16, 16);
}
