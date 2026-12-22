import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function finalizeDataTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG for consistent wood/plaster grain */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface RoomTexturePack {
  oakColor: THREE.CanvasTexture;
  oakRough: THREE.CanvasTexture;
  walnutColor: THREE.CanvasTexture;
  plasterColor: THREE.CanvasTexture;
  plasterBump: THREE.CanvasTexture;
  rugColor: THREE.CanvasTexture;
  windowSky: THREE.CanvasTexture;
  corkBoard: THREE.CanvasTexture;
  topoMap: THREE.CanvasTexture;
  crtScreen: THREE.CanvasTexture;
  laptopScreen: THREE.CanvasTexture;
  dossierCover: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

export function createRoomTextures(anisotropy: number): RoomTexturePack {
  const rand = mulberry32(4207);

  // 1. Oak plank floor (albedo + roughness)
  const [floorC, fCtx] = makeCanvas(512, 512);
  const [floorR, rCtx] = makeCanvas(512, 512);
  fCtx.fillStyle = '#5c412d';
  fCtx.fillRect(0, 0, 512, 512);
  rCtx.fillStyle = '#a4a4a4';
  rCtx.fillRect(0, 0, 512, 512);

  const plankRows = 8;
  const plankH = 512 / plankRows;
  for (let row = 0; row < plankRows; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 140 + rand() * 80;
    const cuts = [0, offset, offset + 256, 512];
    for (let i = 0; i < cuts.length - 1; i++) {
      const x = cuts[i] % 512;
      const w = Math.max(40, cuts[i + 1] - cuts[i]);
      const shade = 0.85 + rand() * 0.28;
      const r = Math.min(255, Math.floor(104 * shade));
      const g = Math.min(255, Math.floor(73 * shade));
      const b = Math.min(255, Math.floor(49 * shade));
      fCtx.fillStyle = `rgb(${r},${g},${b})`;
      fCtx.fillRect(x, y + 1, w, plankH - 2);

      const roughVal = Math.floor(135 + rand() * 55);
      rCtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rCtx.fillRect(x, y + 1, w, plankH - 2);

      // Fine wood grain lines
      for (let gLine = 0; gLine < 16; gLine++) {
        const gy = y + 3 + rand() * (plankH - 6);
        fCtx.strokeStyle = rand() > 0.5 ? 'rgba(38,24,14,0.2)' : 'rgba(155,112,78,0.12)';
        fCtx.lineWidth = 1;
        fCtx.beginPath();
        fCtx.moveTo(x, gy);
        fCtx.bezierCurveTo(x + w * 0.35, gy + (rand() - 0.5) * 4, x + w * 0.65, gy + (rand() - 0.5) * 4, x + w, gy);
        fCtx.stroke();
      }
      // Plank seam
      fCtx.fillStyle = 'rgba(26, 17, 10, 0.72)';
      fCtx.fillRect(x, y, 2, plankH);
      rCtx.fillStyle = 'rgb(235,235,235)';
      rCtx.fillRect(x, y, 2, plankH);
    }
    fCtx.fillStyle = 'rgba(26, 17, 10, 0.65)';
    fCtx.fillRect(0, y, 512, 2);
  }
  const oakColor = finalizeColorTex(floorC, anisotropy, 3, 3);
  const oakRough = finalizeDataTex(floorR, anisotropy, 3, 3);

  // 2. Walnut desk wood
  const [walC, wCtx] = makeCanvas(512, 512);
  const gradWal = wCtx.createLinearGradient(0, 0, 512, 0);
  gradWal.addColorStop(0, '#442c1d');
  gradWal.addColorStop(0.5, '#543726');
  gradWal.addColorStop(1, '#3d271a');
  wCtx.fillStyle = gradWal;
  wCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 160; i++) {
    const y = rand() * 512;
    wCtx.strokeStyle = rand() > 0.4 ? 'rgba(22,12,7,0.28)' : 'rgba(130,85,55,0.14)';
    wCtx.lineWidth = 1 + rand() * 2;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.bezierCurveTo(170, y + (rand() - 0.5) * 14, 340, y + (rand() - 0.5) * 14, 512, y);
    wCtx.stroke();
  }
  const walnutColor = finalizeColorTex(walC, anisotropy);

  // 3. Matte warm charcoal-slate plaster wall + subtle bump
  const [plC, pCtx] = makeCanvas(512, 512);
  const [plB, pbCtx] = makeCanvas(512, 512);
  pCtx.fillStyle = '#2c313b';
  pCtx.fillRect(0, 0, 512, 512);
  pbCtx.fillStyle = '#808080';
  pbCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3800; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + rand() * 3;
    pCtx.fillStyle = rand() > 0.5 ? 'rgba(255,248,236,0.025)' : 'rgba(10,12,16,0.045)';
    pCtx.fillRect(x, y, s, s);
    const bv = Math.floor(110 + rand() * 36);
    pbCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    pbCtx.fillRect(x, y, s, s);
  }
  // Subtle dado wainscoting line band at lower third (drawn via texture tint)
  const plasterColor = finalizeColorTex(plC, anisotropy, 2, 1);
  const plasterBump = finalizeDataTex(plB, anisotropy, 2, 1);

  // 4. Woven geometric apartment rug
  const [rugC, rgCtx] = makeCanvas(512, 512);
  rgCtx.fillStyle = '#232833';
  rgCtx.fillRect(0, 0, 512, 512);
  // Outer warm border
  rgCtx.strokeStyle = '#9c7144';
  rgCtx.lineWidth = 14;
  rgCtx.strokeRect(24, 24, 464, 464);
  rgCtx.strokeStyle = '#536270';
  rgCtx.lineWidth = 4;
  rgCtx.strokeRect(48, 48, 416, 416);
  // Subtle diamond motif in center
  rgCtx.save();
  rgCtx.translate(256, 256);
  rgCtx.strokeStyle = 'rgba(217,155,74,0.45)';
  rgCtx.lineWidth = 5;
  for (const size of [64, 118, 168]) {
    rgCtx.beginPath();
    rgCtx.moveTo(0, -size);
    rgCtx.lineTo(size * 1.15, 0);
    rgCtx.lineTo(0, size);
    rgCtx.lineTo(-size * 1.15, 0);
    rgCtx.closePath();
    rgCtx.stroke();
  }
  rgCtx.restore();
  // Woven thread texture
  for (let y = 0; y < 512; y += 3) {
    rgCtx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    rgCtx.fillRect(0, y, 512, 1);
  }
  const rugColor = finalizeColorTex(rugC, anisotropy);

  // 5. Twilight city skyline outside the apartment window
  const [skyC, sCtx] = makeCanvas(512, 384);
  const sGrad = sCtx.createLinearGradient(0, 0, 0, 384);
  sGrad.addColorStop(0, '#0e1629');
  sGrad.addColorStop(0.55, '#1d2d4a');
  sGrad.addColorStop(0.84, '#4c465d');
  sGrad.addColorStop(1, '#7a5a52');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 512, 384);
  // Faint distant moon
  const moonGrad = sCtx.createRadialGradient(380, 74, 4, 380, 74, 52);
  moonGrad.addColorStop(0, 'rgba(244, 238, 220, 0.95)');
  moonGrad.addColorStop(0.25, 'rgba(244, 238, 220, 0.35)');
  moonGrad.addColorStop(1, 'rgba(244, 238, 220, 0)');
  sCtx.fillStyle = moonGrad;
  sCtx.fillRect(320, 20, 120, 120);
  // Stars
  for (let i = 0; i < 60; i++) {
    const x = rand() * 512;
    const y = rand() * 190;
    sCtx.fillStyle = `rgba(255,250,240,${0.25 + rand() * 0.5})`;
    sCtx.fillRect(x, y, 1.5, 1.5);
  }
  // Distant city silhouette buildings
  for (let bx = 0; bx < 512; ) {
    const bw = 22 + Math.floor(rand() * 38);
    const bh = 65 + Math.floor(rand() * 135);
    const by = 384 - bh;
    sCtx.fillStyle = `rgb(${15 + Math.floor(rand() * 10)}, ${20 + Math.floor(rand() * 12)}, ${34 + Math.floor(rand() * 12)})`;
    sCtx.fillRect(bx, by, bw, bh);
    // Warm lit apartment windows
    for (let wy = by + 10; wy < 370; wy += 12) {
      for (let wx = bx + 5; wx < bx + bw - 6; wx += 8) {
        if (rand() > 0.62) {
          sCtx.fillStyle = rand() > 0.25 ? 'rgba(245, 198, 122, 0.75)' : 'rgba(130, 185, 224, 0.6)';
          sCtx.fillRect(wx, wy, 4, 6);
        }
      }
    }
    bx += bw - 2;
  }
  // Subtle rain streaks on glass
  sCtx.strokeStyle = 'rgba(180,205,235,0.16)';
  sCtx.lineWidth = 1;
  for (let i = 0; i < 48; i++) {
    const rx = rand() * 512;
    const ry = rand() * 340;
    sCtx.beginPath();
    sCtx.moveTo(rx, ry);
    sCtx.lineTo(rx - 4, ry + 26 + rand() * 20);
    sCtx.stroke();
  }
  const windowSky = finalizeColorTex(skyC, anisotropy);

  // 6. Cork evidence board with pinned notes & red yarn
  const [ckC, cCtx] = makeCanvas(512, 320);
  cCtx.fillStyle = '#8b623f';
  cCtx.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 2400; i++) {
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(55,34,18,0.22)' : 'rgba(195,148,100,0.18)';
    cCtx.fillRect(rand() * 512, rand() * 320, 2, 2);
  }
  const notes = [
    { x: 46, y: 42, w: 94, h: 72, rot: -0.05, bg: '#e9dfc8', title: '59.WAV' },
    { x: 184, y: 36, w: 102, h: 78, rot: 0.04, bg: '#dedad0', title: 'RUBY RD' },
    { x: 350, y: 50, w: 112, h: 80, rot: -0.03, bg: '#e5d4b6', title: 'LOG 04:12' },
    { x: 96, y: 168, w: 108, h: 84, rot: 0.06, bg: '#d9e1e2', title: 'LAKE SWEEP' },
    { x: 266, y: 176, w: 116, h: 82, rot: -0.04, bg: '#eae1cc', title: '3 BADGES' },
  ];
  // Red yarn lines connecting notes
  cCtx.strokeStyle = '#a83c38';
  cCtx.lineWidth = 2.5;
  const pairs: [number, number][] = [
    [0, 1],
    [1, 2],
    [0, 3],
    [1, 4],
    [2, 4],
    [3, 4],
  ];
  pairs.forEach(([a, b]) => {
    cCtx.beginPath();
    cCtx.moveTo(notes[a].x + notes[a].w / 2, notes[a].y + 12);
    cCtx.lineTo(notes[b].x + notes[b].w / 2, notes[b].y + 12);
    cCtx.stroke();
  });
  notes.forEach((n) => {
    cCtx.save();
    cCtx.translate(n.x + n.w / 2, n.y + n.h / 2);
    cCtx.rotate(n.rot);
    cCtx.fillStyle = 'rgba(0,0,0,0.28)';
    cCtx.fillRect(-n.w / 2 + 3, -n.h / 2 + 4, n.w, n.h);
    cCtx.fillStyle = n.bg;
    cCtx.fillRect(-n.w / 2, -n.h / 2, n.w, n.h);
    cCtx.fillStyle = '#262421';
    cCtx.font = 'bold 12px monospace';
    cCtx.fillText(n.title, -n.w / 2 + 10, -n.h / 2 + 24);
    cCtx.fillStyle = 'rgba(38,36,33,0.45)';
    for (let ln = 0; ln < 3; ln++) {
      cCtx.fillRect(-n.w / 2 + 10, -n.h / 2 + 36 + ln * 10, n.w - 22 - (ln % 2) * 18, 2);
    }
    // Red pushpin
    cCtx.fillStyle = '#c2413a';
    cCtx.beginPath();
    cCtx.arc(0, -n.h / 2 + 8, 5, 0, Math.PI * 2);
    cCtx.fill();
    cCtx.restore();
  });
  const corkBoard = finalizeColorTex(ckC, anisotropy);

  // 7. Topographic field map texture (Silver Lake / Ruby Road / Aircraft Corridor)
  const [tpC, tCtx] = makeCanvas(512, 384);
  tCtx.fillStyle = '#182430';
  tCtx.fillRect(0, 0, 512, 384);
  // Contour rings
  tCtx.strokeStyle = 'rgba(92, 164, 207, 0.25)';
  tCtx.lineWidth = 1.5;
  for (let i = 1; i <= 7; i++) {
    tCtx.beginPath();
    tCtx.ellipse(150, 140, i * 26, i * 18, -0.25, 0, Math.PI * 2);
    tCtx.stroke();
    tCtx.beginPath();
    tCtx.ellipse(360, 230, i * 22, i * 16, 0.4, 0, Math.PI * 2);
    tCtx.stroke();
  }
  // Silver Lake shape
  tCtx.fillStyle = 'rgba(54, 118, 158, 0.45)';
  tCtx.beginPath();
  tCtx.ellipse(135, 130, 68, 44, -0.2, 0, Math.PI * 2);
  tCtx.fill();
  // Ruby Road dashed vector
  tCtx.strokeStyle = '#d99b4a';
  tCtx.lineWidth = 3;
  tCtx.setLineDash([8, 6]);
  tCtx.beginPath();
  tCtx.moveTo(40, 315);
  tCtx.quadraticCurveTo(220, 240, 470, 285);
  tCtx.stroke();
  // Aircraft corridor
  tCtx.strokeStyle = 'rgba(236, 234, 228, 0.55)';
  tCtx.lineWidth = 2;
  tCtx.setLineDash([4, 6]);
  tCtx.beginPath();
  tCtx.moveTo(40, 48);
  tCtx.lineTo(480, 160);
  tCtx.stroke();
  tCtx.setLineDash([]);
  // Labels
  tCtx.fillStyle = '#dce8ef';
  tCtx.font = 'bold 14px monospace';
  tCtx.fillText('SILVER LAKE', 84, 136);
  tCtx.fillStyle = '#efc078';
  tCtx.fillText('RUBY ROAD', 228, 294);
  tCtx.fillStyle = 'rgba(236,234,228,0.8)';
  tCtx.fillText('FLIGHT CORRIDOR', 284, 86);
  // Subtle grid
  tCtx.strokeStyle = 'rgba(255,255,255,0.06)';
  tCtx.lineWidth = 1;
  for (let gx = 0; gx < 512; gx += 48) {
    tCtx.beginPath();
    tCtx.moveTo(gx, 0);
    tCtx.lineTo(gx, 384);
    tCtx.stroke();
  }
  for (let gy = 0; gy < 384; gy += 48) {
    tCtx.beginPath();
    tCtx.moveTo(0, gy);
    tCtx.lineTo(512, gy);
    tCtx.stroke();
  }
  const topoMap = finalizeColorTex(tpC, anisotropy);

  // 8. CRT Oscilloscope glowing screen
  const [crtC, crtCtx] = makeCanvas(256, 192);
  crtCtx.fillStyle = '#0e1b18';
  crtCtx.fillRect(0, 0, 256, 192);
  crtCtx.strokeStyle = 'rgba(99, 179, 159, 0.22)';
  crtCtx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 32) {
    crtCtx.beginPath();
    crtCtx.moveTo(x, 0);
    crtCtx.lineTo(x, 192);
    crtCtx.stroke();
  }
  for (let y = 0; y <= 192; y += 32) {
    crtCtx.beginPath();
    crtCtx.moveTo(0, y);
    crtCtx.lineTo(256, y);
    crtCtx.stroke();
  }
  crtCtx.strokeStyle = '#7ce0c3';
  crtCtx.lineWidth = 3;
  crtCtx.beginPath();
  for (let x = 0; x <= 256; x += 2) {
    const t = x / 256;
    const pulse = Math.sin(t * Math.PI * 10) > 0.25 ? 1 : -0.6;
    const y = 96 - pulse * 44 * Math.sin(t * Math.PI * 2 + 0.5);
    if (x === 0) crtCtx.moveTo(x, y);
    else crtCtx.lineTo(x, y);
  }
  crtCtx.stroke();
  const crtScreen = finalizeColorTex(crtC, anisotropy);

  // 9. Laptop forensics screen
  const [lpC, lCtx] = makeCanvas(256, 160);
  lCtx.fillStyle = '#141820';
  lCtx.fillRect(0, 0, 256, 160);
  lCtx.fillStyle = '#252c38';
  lCtx.fillRect(0, 0, 256, 22);
  lCtx.fillStyle = '#e5a35a';
  lCtx.font = 'bold 10px monospace';
  lCtx.fillText('INSTALL LOG AUDIT', 12, 14);
  for (let row = 0; row < 6; row++) {
    const y = 36 + row * 19;
    lCtx.fillStyle = row === 2 || row === 4 ? 'rgba(200,125,95,0.34)' : 'rgba(255,255,255,0.06)';
    lCtx.fillRect(10, y, 236, 14);
    lCtx.fillStyle = row === 2 || row === 4 ? '#f2b8a0' : '#aeb6c4';
    lCtx.fillRect(16, y + 5, 48, 4);
    lCtx.fillRect(76, y + 5, 92 + (row % 3) * 18, 4);
  }
  const laptopScreen = finalizeColorTex(lpC, anisotropy);

  // 10. Case dossier cover
  const [dsC, dCtx] = makeCanvas(256, 320);
  dCtx.fillStyle = '#b99b6b';
  dCtx.fillRect(0, 0, 256, 320);
  dCtx.strokeStyle = 'rgba(42,32,20,0.35)';
  dCtx.lineWidth = 4;
  dCtx.strokeRect(14, 14, 228, 292);
  dCtx.fillStyle = '#241c14';
  dCtx.font = 'bold 20px serif';
  dCtx.fillText('CASE DOSSIER', 44, 126);
  dCtx.font = '13px monospace';
  dCtx.fillText('FIVE STATIONS', 66, 158);
  dCtx.fillStyle = '#7c2f29';
  dCtx.fillRect(66, 178, 124, 3);
  const dossierCover = finalizeColorTex(dsC, anisotropy);

  // 11. Soft radial contact shadow plane
  const [shC, shCtx] = makeCanvas(128, 128);
  const shGrad = shCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  shGrad.addColorStop(0, 'rgba(0,0,0,0.52)');
  shGrad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  shGrad.addColorStop(1, 'rgba(0,0,0,0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;
  contactShadow.needsUpdate = true;

  return {
    oakColor,
    oakRough,
    walnutColor,
    plasterColor,
    plasterBump,
    rugColor,
    windowSky,
    corkBoard,
    topoMap,
    crtScreen,
    laptopScreen,
    dossierCover,
    contactShadow,
    dispose: () => {
      [
        oakColor,
        oakRough,
        walnutColor,
        plasterColor,
        plasterBump,
        rugColor,
        windowSky,
        corkBoard,
        topoMap,
        crtScreen,
        laptopScreen,
        dossierCover,
        contactShadow,
      ].forEach((t) => t.dispose());
    },
  };
}
