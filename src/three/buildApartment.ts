import * as THREE from 'three';
import { STATIONS, StationId } from '../types';
import { RoomTexturePack } from './textures';

export interface StationHandle {
  id: StationId;
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  beaconLight?: THREE.PointLight;
  anchorWorld: THREE.Vector3;
}

export interface BuiltApartment {
  root: THREE.Group;
  stations: StationHandle[];
  reels: THREE.Object3D[];
  dustPoints: THREE.Points;
  crtScanBar: THREE.Mesh;
  probeTipMat: THREE.MeshStandardMaterial;
  pendantGlow: THREE.PointLight;
  colliders: THREE.Box2[];
  dispose: () => void;
}

const ROOM_W = 9.0;
const ROOM_D = 7.4;
const ROOM_H = 3.25;

function addContactShadow(
  parent: THREE.Object3D,
  tex: THREE.CanvasTexture,
  x: number,
  y: number,
  z: number,
  sx: number,
  sz: number,
  opacity = 0.42,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(sx, sz);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y + 0.005, z);
  parent.add(m);
  return m;
}

function makeMaterial(props: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial(props);
}

export function buildApartment(textures: RoomTexturePack, isSoftwareGl: boolean): BuiltApartment {
  const root = new THREE.Group();
  const stations: StationHandle[] = [];
  const reels: THREE.Object3D[] = [];
  const colliders: THREE.Box2[] = [];

  // Shared PBR material palette (distinct roughness/metalness per surface class)
  const oakFloorMat = makeMaterial({
    map: textures.oakColor,
    roughnessMap: textures.oakRough,
    roughness: 0.78,
    metalness: 0.04,
  });
  const walnutMat = makeMaterial({
    map: textures.walnutColor,
    roughness: 0.48,
    metalness: 0.05,
  });
  const darkWalnutMat = makeMaterial({
    color: 0x2b1d14,
    roughness: 0.56,
    metalness: 0.04,
  });
  const plasterMat = makeMaterial({
    map: textures.plasterColor,
    bumpMap: textures.plasterBump,
    bumpScale: 0.015,
    roughness: 0.92,
    metalness: 0.0,
  });
  const ceilingMat = makeMaterial({
    color: 0x22262e,
    roughness: 0.96,
    metalness: 0.0,
  });
  const matteSteelMat = makeMaterial({
    color: 0x1b1e24,
    roughness: 0.44,
    metalness: 0.82,
  });
  const brushedAlumMat = makeMaterial({
    color: 0x9aa0a8,
    roughness: 0.28,
    metalness: 0.88,
  });
  const brassMat = makeMaterial({
    color: 0xc9964c,
    roughness: 0.24,
    metalness: 0.92,
  });
  const leatherMat = makeMaterial({
    color: 0x3b271e,
    roughness: 0.62,
    metalness: 0.06,
  });
  const glassShadeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4e3be,
    emissive: 0xd99b4a,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.88 : 0.92,
  });

  // ── Room Shell ────────────────────────────────────────────────────────────
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), oakFloorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = ROOM_H;
  root.add(ceiling);

  const wallGeoNS = new THREE.PlaneGeometry(ROOM_W, ROOM_H);
  const backWall = new THREE.Mesh(wallGeoNS, plasterMat);
  backWall.position.set(0, ROOM_H / 2, -ROOM_D / 2);
  backWall.receiveShadow = true;
  root.add(backWall);

  const frontWall = new THREE.Mesh(wallGeoNS, plasterMat);
  frontWall.rotation.y = Math.PI;
  frontWall.position.set(0, ROOM_H / 2, ROOM_D / 2);
  frontWall.receiveShadow = true;
  root.add(frontWall);

  const wallGeoEW = new THREE.PlaneGeometry(ROOM_D, ROOM_H);
  const leftWall = new THREE.Mesh(wallGeoEW, plasterMat);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-ROOM_W / 2, ROOM_H / 2, 0);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(wallGeoEW, plasterMat);
  rightWall.rotation.y = -Math.PI / 2;
  rightWall.position.set(ROOM_W / 2, ROOM_H / 2, 0);
  rightWall.receiveShadow = true;
  root.add(rightWall);

  // Baseboards along all four walls
  const addBaseboard = (w: number, x: number, z: number, ry = 0) => {
    const bb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.14, 0.045), darkWalnutMat);
    bb.position.set(x, 0.07, z);
    bb.rotation.y = ry;
    root.add(bb);
  };
  addBaseboard(ROOM_W, 0, -ROOM_D / 2 + 0.02);
  addBaseboard(ROOM_W, 0, ROOM_D / 2 - 0.02, Math.PI);
  addBaseboard(ROOM_D, -ROOM_W / 2 + 0.02, 0, Math.PI / 2);
  addBaseboard(ROOM_D, ROOM_W / 2 - 0.02, 0, -Math.PI / 2);

  // Subtle vertical wood wall slats behind main desk (architectural focal backdrop)
  const slatPanel = new THREE.Group();
  for (let i = 0; i < 19; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.06, ROOM_H - 0.14, 0.035), darkWalnutMat);
    slat.position.set(-2.7 + i * 0.28, ROOM_H / 2 + 0.07, -ROOM_D / 2 + 0.025);
    slatPanel.add(slat);
  }
  root.add(slatPanel);

  // Woven Center Rug (offset Y to avoid Z-fighting)
  const rug = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.018, 3.1),
    makeMaterial({ map: textures.rugColor, roughness: 0.94, metalness: 0.0 }),
  );
  rug.position.set(0.2, 0.009, 0.85);
  rug.receiveShadow = true;
  root.add(rug);

  // ── Ceiling Pendant Fixture ───────────────────────────────────────────────
  const pendantGroup = new THREE.Group();
  pendantGroup.position.set(0, ROOM_H, -0.35);
  const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.06, 20), matteSteelMat);
  canopy.position.y = -0.03;
  pendantGroup.add(canopy);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 10), brassMat);
  rod.position.y = -0.34;
  pendantGroup.add(rod);
  const shadeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.34, 0.16, 28), matteSteelMat);
  shadeCap.position.y = -0.68;
  pendantGroup.add(shadeCap);
  const brassRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 10, 32), brassMat);
  brassRim.rotation.x = Math.PI / 2;
  brassRim.position.y = -0.76;
  pendantGroup.add(brassRim);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 12), glassShadeMat);
  bulb.position.y = -0.77;
  pendantGroup.add(bulb);
  root.add(pendantGroup);

  const pendantGlow = new THREE.PointLight(0xffcf94, 4.2, 11.5, 1.5);
  pendantGlow.position.set(0, ROOM_H - 0.95, -0.35);
  if (!isSoftwareGl) {
    pendantGlow.castShadow = true;
    pendantGlow.shadow.mapSize.set(1024, 1024);
    pendantGlow.shadow.bias = -0.0008;
    pendantGlow.shadow.normalBias = 0.025;
  }
  root.add(pendantGlow);

  // ── Recessed Twilight Window (Right Wall) ─────────────────────────────────
  const winGroup = new THREE.Group();
  winGroup.position.set(ROOM_W / 2 - 0.03, 1.72, -0.45);
  winGroup.rotation.y = -Math.PI / 2;
  const winPane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.0, 1.92),
    new THREE.MeshBasicMaterial({ map: textures.windowSky }),
  );
  winPane.position.z = -0.02;
  winGroup.add(winPane);
  // Frame & mullions
  const topFrame = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.12, 0.14), darkWalnutMat);
  topFrame.position.set(0, 1.0, 0.03);
  winGroup.add(topFrame);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(3.32, 0.08, 0.24), walnutMat);
  sill.position.set(0, -1.0, 0.07);
  winGroup.add(sill);
  for (const sx of [-1.54, 1.54]) {
    const sideF = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.04, 0.14), darkWalnutMat);
    sideF.position.set(sx, 0, 0.03);
    winGroup.add(sideF);
  }
  for (const mx of [-0.52, 0.52]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.96, 0.08), darkWalnutMat);
    mullion.position.set(mx, 0, 0.02);
    winGroup.add(mullion);
  }
  const hMullion = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.05, 0.08), darkWalnutMat);
  hMullion.position.set(0, 0.28, 0.02);
  winGroup.add(hMullion);
  // Soft fabric curtain drapes framing the window
  const drapeMat = makeMaterial({ color: 0x1e2430, roughness: 0.96, metalness: 0.0 });
  for (const dx of [-1.72, 1.72]) {
    const drape = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 2.75, 12), drapeMat);
    drape.scale.set(0.65, 1, 0.55);
    drape.position.set(dx, -0.22, 0.14);
    winGroup.add(drape);
  }
  root.add(winGroup);

  // Cool moonlight coming from window side
  const windowLight = new THREE.DirectionalLight(0x7aa4d6, 1.15);
  windowLight.position.set(4.1, 2.3, -0.4);
  windowLight.target.position.set(-1.5, 0.8, -0.8);
  root.add(windowLight);
  root.add(windowLight.target);

  // ── Cork Evidence Board (Above Workbench) ─────────────────────────────────
  const corkGroup = new THREE.Group();
  corkGroup.position.set(-0.2, 2.02, -ROOM_D / 2 + 0.05);
  const corkFrame = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.32, 0.06), darkWalnutMat);
  corkGroup.add(corkFrame);
  const corkFace = new THREE.Mesh(
    new THREE.PlaneGeometry(2.22, 1.18),
    makeMaterial({ map: textures.corkBoard, roughness: 0.92 }),
  );
  corkFace.position.z = 0.032;
  corkGroup.add(corkFace);
  root.add(corkGroup);

  // ── Main Investigation Workbench ──────────────────────────────────────────
  const deskGroup = new THREE.Group();
  deskGroup.position.set(-0.45, 0, -2.55);
  const deskW = 5.4;
  const deskD = 1.05;
  const deskH = 0.78;
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.065, deskD), walnutMat);
  deskTop.position.y = deskH - 0.032;
  deskTop.castShadow = true;
  deskTop.receiveShadow = true;
  deskGroup.add(deskTop);

  // Steel trestle legs
  for (const lx of [-2.42, 0.2, 2.42]) {
    for (const lz of [-0.42, 0.42]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, deskH - 0.06, 0.055), matteSteelMat);
      leg.position.set(lx, (deskH - 0.06) / 2, lz);
      leg.castShadow = true;
      deskGroup.add(leg);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.84), matteSteelMat);
    cross.position.set(lx, 0.22, 0);
    deskGroup.add(cross);
  }
  // Drawer pedestal on far right of desk
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.78), darkWalnutMat);
  pedestal.position.set(2.12, 0.36, 0);
  pedestal.castShadow = true;
  deskGroup.add(pedestal);
  for (const dy of [0.22, 0.4, 0.58]) {
    const pull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.03), brassMat);
    pull.position.set(2.12, dy, 0.4);
    deskGroup.add(pull);
  }
  // Leather desk blotter pad under laptop area
  const blotter = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.008, 0.62), leatherMat);
  blotter.position.set(2.0, deskH + 0.004, 0.06);
  deskGroup.add(blotter);

  // Brass architect desk lamp on far left end
  const lampGroup = new THREE.Group();
  lampGroup.position.set(-2.45, deskH, -0.22);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.03, 20), brassMat);
  lBase.position.y = 0.015;
  lampGroup.add(lBase);
  const lArm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.38, 10), matteSteelMat);
  lArm1.position.set(0.04, 0.19, 0);
  lArm1.rotation.z = -0.22;
  lampGroup.add(lArm1);
  const lArm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 10), matteSteelMat);
  lArm2.position.set(0.22, 0.41, 0.05);
  lArm2.rotation.z = -0.95;
  lampGroup.add(lArm2);
  const lShade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.17, 18, 1, true), matteSteelMat);
  lShade.position.set(0.36, 0.44, 0.09);
  lShade.rotation.z = -0.25;
  lampGroup.add(lShade);
  const lBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), glassShadeMat);
  lBulb.position.set(0.37, 0.4, 0.09);
  lampGroup.add(lBulb);
  deskGroup.add(lampGroup);

  const deskLampLight = new THREE.PointLight(0xffb866, 3.0, 5.5, 1.8);
  deskLampLight.position.set(-2.05, 1.18, -2.55);
  root.add(deskLampLight);

  addContactShadow(root, textures.contactShadow, -0.45, 0, -2.55, 6.2, 1.75, 0.45);
  root.add(deskGroup);
  colliders.push(new THREE.Box2(new THREE.Vector2(-3.35, -3.28), new THREE.Vector2(2.45, -1.78)));

  // Helper to attach interactive hit proxy + grounded beacon ring
  const registerStation = (
    id: StationId,
    pos: [number, number, number],
    hitSize: [number, number, number],
    ringRadius: number,
    ringY: number,
    ringParent: THREE.Object3D = root,
    ringLocalPos?: [number, number, number],
    verticalRing = false,
  ) => {
    const meta = STATIONS.find((s) => s.id === id)!;
    const hitGeo = new THREE.BoxGeometry(hitSize[0], hitSize[1], hitSize[2]);
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.position.set(pos[0], pos[1], pos[2]);
    hitMesh.userData.stationId = id;
    root.add(hitMesh);

    const ringGeo = new THREE.RingGeometry(ringRadius - 0.032, ringRadius, 40);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(meta.accentHex),
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    if (ringLocalPos) {
      ringMesh.position.set(ringLocalPos[0], ringLocalPos[1], ringLocalPos[2]);
    } else {
      ringMesh.position.set(pos[0], ringY, pos[2]);
    }
    if (verticalRing) {
      ringMesh.rotation.y = Math.PI / 2;
    } else {
      ringMesh.rotation.x = -Math.PI / 2;
    }
    ringParent.add(ringMesh);

    stations.push({
      id,
      hitMesh,
      ringMesh,
      ringMat,
      anchorWorld: new THREE.Vector3(pos[0], pos[1], pos[2]),
    });
  };

  // ── STATION 01: Oscilloscope Rig (Frey Effect Lab) ────────────────────────
  const oscGroup = new THREE.Group();
  oscGroup.position.set(-2.22, deskH, -2.55);
  oscGroup.rotation.y = 0.2;
  const oscChassis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.46), brushedAlumMat);
  oscChassis.position.y = 0.19;
  oscChassis.castShadow = true;
  oscGroup.add(oscChassis);
  const oscBezel = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.32, 0.04), matteSteelMat);
  oscBezel.position.set(0, 0.19, 0.22);
  oscGroup.add(oscBezel);
  const crtFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.35, 0.24),
    makeMaterial({
      map: textures.crtScreen,
      emissiveMap: textures.crtScreen,
      emissive: 0x7ce0c3,
      emissiveIntensity: 0.72,
      roughness: 0.16,
      metalness: 0.1,
    }),
  );
  crtFace.position.set(-0.11, 0.2, 0.245);
  oscGroup.add(crtFace);
  // Subtle animated scan bar over CRT
  const crtScanBar = new THREE.Mesh(
    new THREE.PlaneGeometry(0.025, 0.23),
    new THREE.MeshBasicMaterial({ color: 0xbfffe9, transparent: true, opacity: 0.48 }),
  );
  crtScanBar.position.set(-0.24, 0.2, 0.248);
  oscGroup.add(crtScanBar);
  // Rotary tuning knobs
  for (let i = 0; i < 4; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.032, 16), brushedAlumMat);
    knob.rotation.x = Math.PI / 2;
    knob.position.set(0.15 + col * 0.095, 0.25 - row * 0.1, 0.25);
    oscGroup.add(knob);
    const knobCap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.036, 12), brassMat);
    knobCap.rotation.x = Math.PI / 2;
    knobCap.position.set(0.15 + col * 0.095, 0.25 - row * 0.1, 0.253);
    oscGroup.add(knobCap);
  }
  // Top handle
  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.022, 0.028), matteSteelMat);
  handleBar.position.set(0, 0.41, 0.04);
  oscGroup.add(handleBar);
  for (const hx of [-0.13, 0.13]) {
    const hPost = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.05, 0.028), brassMat);
    hPost.position.set(hx, 0.39, 0.04);
    oscGroup.add(hPost);
  }
  // Rubber feet
  for (const fx of [-0.26, 0.26]) {
    for (const fz of [-0.16, 0.16]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.02, 10), matteSteelMat);
      foot.position.set(fx, 0.01, fz);
      oscGroup.add(foot);
    }
  }
  root.add(oscGroup);
  registerStation('carrier', [-2.22, deskH + 0.22, -2.55], [0.85, 0.56, 0.65], 0.46, deskH + 0.008);

  // ── STATION 02: Reel-to-Reel Tape Deck (Audio File 59) ────────────────────
  const tapeGroup = new THREE.Group();
  tapeGroup.position.set(-0.78, deskH, -2.55);
  const tapeCase = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.34, 0.34), walnutMat);
  tapeCase.position.set(0, 0.2, -0.05);
  tapeCase.rotation.x = -0.18;
  tapeCase.castShadow = true;
  tapeGroup.add(tapeCase);
  const tapeFace = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.3, 0.03), brushedAlumMat);
  tapeFace.position.set(0, 0.21, 0.12);
  tapeFace.rotation.x = -0.18;
  tapeGroup.add(tapeFace);

  const buildReel = (rx: number) => {
    const rGroup = new THREE.Group();
    rGroup.position.set(rx, 0.27, 0.145);
    rGroup.rotation.x = -0.18;
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.022, 24), matteSteelMat);
    disk.rotation.x = Math.PI / 2;
    rGroup.add(disk);
    const tapePack = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.095, 0.024, 24),
      makeMaterial({ color: 0x3b2a22, roughness: 0.38, metalness: 0.18 }),
    );
    tapePack.rotation.x = Math.PI / 2;
    rGroup.add(tapePack);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.032, 16), brushedAlumMat);
    hub.rotation.x = Math.PI / 2;
    rGroup.add(hub);
    for (let s = 0; s < 3; s++) {
      const ang = (s / 3) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.18, 0.026), brushedAlumMat);
      spoke.rotation.z = ang;
      rGroup.add(spoke);
    }
    tapeGroup.add(rGroup);
    reels.push(rGroup);
  };
  buildReel(-0.155);
  buildReel(0.155);

  // Amber VU Meter + transport buttons
  const vuPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xe6ac5a }),
  );
  vuPlate.position.set(0, 0.125, 0.155);
  vuPlate.rotation.x = -0.18;
  tapeGroup.add(vuPlate);
  for (let b = 0; b < 4; b++) {
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.025, 0.03), matteSteelMat);
    btn.position.set(-0.2 + b * 0.052, 0.08, 0.155);
    tapeGroup.add(btn);
  }
  root.add(tapeGroup);
  registerStation('audio59', [-0.78, deskH + 0.22, -2.55], [0.82, 0.56, 0.62], 0.44, deskH + 0.008);

  // ── STATION 04: Device Forensics Workstation (Laptop + Phone) ─────────────
  const laptopGroup = new THREE.Group();
  laptopGroup.position.set(1.48, deskH + 0.008, -2.48);
  laptopGroup.rotation.y = -0.22;
  const lapBase = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.024, 0.34), brushedAlumMat);
  lapBase.position.y = 0.012;
  lapBase.castShadow = true;
  laptopGroup.add(lapBase);
  const keyBed = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.006, 0.16), matteSteelMat);
  keyBed.position.set(0, 0.026, -0.04);
  laptopGroup.add(keyBed);
  const screenPivot = new THREE.Group();
  screenPivot.position.set(0, 0.024, -0.165);
  screenPivot.rotation.x = -0.28;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.31, 0.016), brushedAlumMat);
  lid.position.set(0, 0.155, 0);
  screenPivot.add(lid);
  const lapScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.435, 0.265),
    makeMaterial({
      map: textures.laptopScreen,
      emissiveMap: textures.laptopScreen,
      emissive: 0xd99b6a,
      emissiveIntensity: 0.48,
      roughness: 0.16,
    }),
  );
  lapScreen.position.set(0, 0.155, 0.01);
  screenPivot.add(lapScreen);
  laptopGroup.add(screenPivot);
  // Evidence smartphone on angled stand beside laptop
  const phoneStand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.016, 0.12), matteSteelMat);
  phoneStand.position.set(0.38, 0.008, 0.04);
  laptopGroup.add(phoneStand);
  const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.185, 0.014), matteSteelMat);
  phoneBody.position.set(0.38, 0.095, 0.03);
  phoneBody.rotation.set(-0.28, -0.15, 0);
  laptopGroup.add(phoneBody);
  const phoneScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.16),
    new THREE.MeshBasicMaterial({ color: 0xc87d5f }),
  );
  phoneScreen.position.set(0.38, 0.095, 0.04);
  phoneScreen.rotation.set(-0.28, -0.15, 0);
  laptopGroup.add(phoneScreen);
  // Ceramic coffee mug
  const mug = new THREE.Mesh(
    new THREE.CylinderGeometry(0.048, 0.042, 0.105, 16),
    makeMaterial({ color: 0xdfd8cb, roughness: 0.35 }),
  );
  mug.position.set(-0.36, 0.052, 0.12);
  mug.castShadow = true;
  laptopGroup.add(mug);
  root.add(laptopGroup);
  registerStation('forensics', [1.55, deskH + 0.18, -2.45], [0.95, 0.5, 0.65], 0.48, deskH + 0.012);

  // ── STATION 03: Topographic Field Map Board (Left Wall) ───────────────────
  const mapGroup = new THREE.Group();
  mapGroup.position.set(-ROOM_W / 2 + 0.06, 1.58, 0.15);
  mapGroup.rotation.y = Math.PI / 2;
  const mFrame = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.48, 0.08), darkWalnutMat);
  mFrame.castShadow = true;
  mapGroup.add(mFrame);
  const mCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.88, 1.32),
    makeMaterial({
      map: textures.topoMap,
      emissiveMap: textures.topoMap,
      emissive: 0x4580a8,
      emissiveIntensity: 0.25,
      roughness: 0.55,
    }),
  );
  mCanvas.position.z = 0.044;
  mapGroup.add(mCanvas);
  // Three brass location pins
  const pinCoords: [number, number][] = [
    [-0.45, 0.22],
    [0.08, -0.26],
    [0.52, 0.3],
  ];
  pinCoords.forEach(([px, py]) => {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), brassMat);
    pin.position.set(px, py, 0.065);
    mapGroup.add(pin);
  });
  // Shelf below map holding handheld field probe
  const mShelf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.055, 0.34), walnutMat);
  mShelf.position.set(0, -0.84, 0.17);
  mShelf.castShadow = true;
  mapGroup.add(mShelf);
  const probeBody = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.06, 0.19), matteSteelMat);
  probeBody.position.set(0.28, -0.78, 0.18);
  probeBody.rotation.y = 0.35;
  mapGroup.add(probeBody);
  const probeAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.32, 8), brushedAlumMat);
  probeAnt.position.set(0.28, -0.62, 0.15);
  mapGroup.add(probeAnt);
  const probeTipMat = makeMaterial({
    color: 0x5ca4cf,
    emissive: 0x5ca4cf,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const probeTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), probeTipMat);
  probeTip.position.set(0.28, -0.45, 0.15);
  mapGroup.add(probeTip);
  root.add(mapGroup);
  registerStation('clarity', [-ROOM_W / 2 + 0.35, 1.55, 0.15], [0.7, 1.6, 2.1], 0.92, 0, root, [-ROOM_W / 2 + 0.13, 1.58, 0.15], true);

  // ── STATION 05: Badge Evidence Tray (Right Console Table) ─────────────────
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(3.2, 0, 0.95);
  const cTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 1.48), walnutMat);
  cTop.position.y = 0.62;
  cTop.castShadow = true;
  cTop.receiveShadow = true;
  consoleGroup.add(cTop);
  for (const lx of [-0.3, 0.3]) {
    for (const lz of [-0.62, 0.62]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.018, 0.6, 12), darkWalnutMat);
      leg.position.set(lx, 0.3, lz);
      leg.castShadow = true;
      consoleGroup.add(leg);
    }
  }
  // Velvet-lined brass evidence tray
  const trayBase = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.028, 0.86),
    makeMaterial({ color: 0x261f2d, roughness: 0.94 }),
  );
  trayBase.position.set(0, 0.66, 0);
  consoleGroup.add(trayBase);
  for (const bx of [-0.24, 0.24]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.044, 0.88), brassMat);
    rim.position.set(bx, 0.668, 0);
    consoleGroup.add(rim);
  }
  for (const bz of [-0.43, 0.43]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.044, 0.024), brassMat);
    rim.position.set(0, 0.668, bz);
    consoleGroup.add(rim);
  }
  // Three laminated ID badges resting inside the tray
  const badgeColors = [0xd4c8e2, 0xcad8d4, 0xe4d6be];
  badgeColors.forEach((col, i) => {
    const badge = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.01, 0.28),
      makeMaterial({ color: col, roughness: 0.32, metalness: 0.05 }),
    );
    badge.position.set(-0.04 + (i % 2) * 0.07, 0.682 + i * 0.004, -0.24 + i * 0.24);
    badge.rotation.y = (i - 1) * 0.24;
    consoleGroup.add(badge);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.026), brushedAlumMat);
    clip.position.set(badge.position.x, badge.position.y + 0.008, badge.position.z - 0.12);
    clip.rotation.y = badge.rotation.y;
    consoleGroup.add(clip);
  });
  // Brass magnifying loupe beside tray
  const loupeRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.01, 10, 24), brassMat);
  loupeRing.rotation.x = Math.PI / 2;
  loupeRing.position.set(-0.18, 0.668, 0.56);
  consoleGroup.add(loupeRing);
  const loupeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.14, 10), darkWalnutMat);
  loupeHandle.rotation.z = Math.PI / 2;
  loupeHandle.rotation.y = -0.6;
  loupeHandle.position.set(-0.08, 0.664, 0.62);
  consoleGroup.add(loupeHandle);
  addContactShadow(root, textures.contactShadow, 3.2, 0, 0.95, 1.35, 2.05, 0.42);
  root.add(consoleGroup);
  colliders.push(new THREE.Box2(new THREE.Vector2(2.68, 0.05), new THREE.Vector2(3.75, 1.85)));
  registerStation('badges', [3.2, 0.72, 0.95], [0.95, 0.5, 1.6], 0.55, 0.652);

  // ── STATION 06: Center Coffee Table & Case Report Dossier ─────────────────
  const coffeeGroup = new THREE.Group();
  coffeeGroup.position.set(0.35, 0, 1.05);
  const ctTop = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.92), walnutMat);
  ctTop.position.y = 0.44;
  ctTop.castShadow = true;
  ctTop.receiveShadow = true;
  coffeeGroup.add(ctTop);
  for (const lx of [-0.62, 0.62]) {
    for (const lz of [-0.34, 0.34]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.017, 0.42, 12), darkWalnutMat);
      leg.position.set(lx, 0.21, lz);
      leg.castShadow = true;
      coffeeGroup.add(leg);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.017, 0.07, 10), brassMat);
      ferrule.position.set(lx, 0.035, lz);
      coffeeGroup.add(ferrule);
    }
  }
  // Manila Case Dossier Binder
  const dossier = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.032, 0.48),
    makeMaterial({ map: textures.dossierCover, roughness: 0.72 }),
  );
  dossier.position.set(-0.14, 0.484, 0.04);
  dossier.rotation.y = 0.16;
  dossier.castShadow = true;
  coffeeGroup.add(dossier);
  // Brass pen
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 10), brassMat);
  pen.rotation.z = Math.PI / 2;
  pen.rotation.y = 0.48;
  pen.position.set(0.18, 0.478, 0.12);
  coffeeGroup.add(pen);
  // Stacked evidence photos
  for (let p = 0; p < 3; p++) {
    const card = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.006, 0.22),
      makeMaterial({ color: p === 2 ? 0xe8e2d5 : 0xd0cbc0, roughness: 0.65 }),
    );
    card.position.set(0.34 + p * 0.025, 0.474 + p * 0.007, -0.14 + p * 0.02);
    card.rotation.y = -0.3 + p * 0.18;
    coffeeGroup.add(card);
  }
  addContactShadow(root, textures.contactShadow, 0.35, 0.018, 1.05, 1.95, 1.35, 0.4);
  root.add(coffeeGroup);
  colliders.push(new THREE.Box2(new THREE.Vector2(-0.58, 0.42), new THREE.Vector2(1.28, 1.68)));
  registerStation('report', [0.35, 0.56, 1.05], [1.45, 0.48, 0.95], 0.44, 0.472);

  // ── Set Dressing: Bookshelf (Back-Right Corner) ───────────────────────────
  const shelfGroup = new THREE.Group();
  shelfGroup.position.set(3.45, 0, -3.18);
  const shelfFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.25, 0.38), darkWalnutMat);
  shelfFrameL.position.set(-0.68, 1.125, 0);
  shelfGroup.add(shelfFrameL);
  const shelfFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.25, 0.38), darkWalnutMat);
  shelfFrameR.position.set(0.68, 1.125, 0);
  shelfGroup.add(shelfFrameR);
  const bookPalette = [0x3d4b5c, 0x733c38, 0x4b5c4d, 0x8f7148, 0x2c323d, 0x5c4c5d, 0xb2a592];
  for (let s = 0; s < 5; s++) {
    const sy = 0.28 + s * 0.44;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.04, 0.38), walnutMat);
    plank.position.set(0, sy, 0);
    plank.castShadow = true;
    shelfGroup.add(plank);
    // Row of varied hardcover books
    let bx = -0.56;
    while (bx < 0.48) {
      const bw = 0.05 + ((Math.sin(bx * 17 + s * 9) + 1) * 0.032);
      const bh = 0.24 + ((Math.cos(bx * 23 + s * 5) + 1) * 0.06);
      const bColor = bookPalette[Math.abs(Math.floor(bx * 11 + s * 7)) % bookPalette.length];
      const book = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, 0.24),
        makeMaterial({ color: bColor, roughness: 0.78 }),
      );
      book.position.set(bx, sy + 0.02 + bh / 2, 0.02);
      shelfGroup.add(book);
      bx += bw + 0.015;
    }
  }
  root.add(shelfGroup);

  // ── Set Dressing: Potted Fiddle-Leaf Plant (Back-Left Corner) ─────────────
  const plantGroup = new THREE.Group();
  plantGroup.position.set(-3.75, 0, -2.85);
  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.19, 0.42, 18),
    makeMaterial({ color: 0x3b3d42, roughness: 0.72 }),
  );
  pot.position.y = 0.21;
  pot.castShadow = true;
  plantGroup.add(pot);
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.04, 16),
    makeMaterial({ color: 0x261d17, roughness: 0.98 }),
  );
  soil.position.y = 0.41;
  plantGroup.add(soil);
  const stemMat = makeMaterial({ color: 0x3e3226, roughness: 0.9 });
  const leafMat = makeMaterial({ color: 0x3b5842, roughness: 0.56, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.75 + i * 0.22, 8), stemMat);
    stem.position.set((i - 1) * 0.06, 0.72 + i * 0.09, (i % 2) * 0.05);
    stem.rotation.z = (i - 1) * 0.14;
    plantGroup.add(stem);
    for (let l = 0; l < 4; l++) {
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.14, 10), leafMat);
      leaf.scale.set(0.8, 1.35, 1);
      const ang = (l / 4) * Math.PI * 2 + i;
      leaf.position.set(
        stem.position.x + Math.cos(ang) * 0.17,
        0.92 + l * 0.15 + i * 0.06,
        stem.position.z + Math.sin(ang) * 0.17,
      );
      leaf.rotation.set(-0.65, ang, 0.2);
      plantGroup.add(leaf);
    }
  }
  addContactShadow(root, textures.contactShadow, -3.75, 0, -2.85, 0.9, 0.9, 0.4);
  root.add(plantGroup);

  // ── Set Dressing: Leather Reading Armchair ────────────────────────────────
  const chairGroup = new THREE.Group();
  chairGroup.position.set(-2.25, 0, 1.55);
  chairGroup.rotation.y = 0.85;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.74), leatherMat);
  seat.position.y = 0.38;
  seat.castShadow = true;
  chairGroup.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.56, 0.16), leatherMat);
  back.position.set(0, 0.66, -0.3);
  back.rotation.x = -0.14;
  back.castShadow = true;
  chairGroup.add(back);
  for (const ax of [-0.36, 0.36]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.72), darkWalnutMat);
    arm.position.set(ax, 0.46, 0);
    chairGroup.add(arm);
    for (const lz of [-0.28, 0.28]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.018, 0.34, 10), darkWalnutMat);
      leg.position.set(ax, 0.17, lz);
      chairGroup.add(leg);
    }
  }
  addContactShadow(root, textures.contactShadow, -2.25, 0, 1.55, 1.25, 1.25, 0.42);
  root.add(chairGroup);
  colliders.push(new THREE.Box2(new THREE.Vector2(-2.85, 0.95), new THREE.Vector2(-1.65, 2.15)));

  // ── Subtle Floating Dust Motes in Warm Lamp Light ─────────────────────────
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 6.8;
    motePos[i * 3 + 1] = 0.55 + Math.random() * 2.25;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 5.2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    color: 0xf4dca8,
    size: 0.024,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(moteGeo, moteMat);
  root.add(dustPoints);

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    stations,
    reels,
    dustPoints,
    crtScanBar,
    probeTipMat,
    pendantGlow,
    colliders,
    dispose,
  };
}
