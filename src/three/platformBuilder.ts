import * as THREE from 'three';
import { InfrastructureNode } from '../types/network';

export interface PlatformSceneRig {
  root: THREE.Group;
  hullGroup: THREE.Group;
  topsidesGroup: THREE.Group;
  subseaGroup: THREE.Group;
  oceanMesh: THREE.Mesh;
  oceanBaseY: Float32Array;
  flareFlame: THREE.Mesh | null;
  flareLight: THREE.PointLight | null;
  dispose: () => void;
}

interface BuildOptions {
  isSoftwareGl: boolean;
  maxAnisotropy: number;
}

const PETRO_GREEN = 0x0f766e;
const PETRO_YELLOW = 0xf59e0b;
const HULL_NAVY = 0x1e293b;
const HULL_BOOT_RED = 0x991b1b;
const DECK_SLATE = 0x334155;
const STEEL_LIGHT = 0xcbd5e1;
const STEEL_MID = 0x64748b;
const PROCESS_ORANGE = 0xd97706;
const PROCESS_BLUE = 0x0284c7;
const SUBSEA_YELLOW = 0xeab308;

function createHelideckTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1e3a2f';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle non-slip octagonal border
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(256, 256, 210, 0, Math.PI * 2);
    ctx.stroke();

    // Inner white aiming circle
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 155, 0, Math.PI * 2);
    ctx.stroke();

    // Large 'H'
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(184, 150, 34, 212);
    ctx.fillRect(294, 150, 34, 212);
    ctx.fillRect(184, 239, 144, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createHullSideTexture(
  label: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Upper freeboard
    ctx.fillStyle = '#1b2638';
    ctx.fillRect(0, 0, 1024, 150);
    // Yellow/green accent stripe
    ctx.fillStyle = '#0f766e';
    ctx.fillRect(0, 134, 1024, 18);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 152, 1024, 10);
    // Boot-top anti-fouling red
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 162, 1024, 94);

    // Plimsoll & draft marks
    ctx.fillStyle = '#e2e8f0';
    for (let i = 90; i < 940; i += 140) {
      ctx.fillRect(i, 128, 3, 24);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 42px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label.toUpperCase(), 512, 86);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function createDeckGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    // Safety walkway yellow borders
    ctx.fillStyle = 'rgba(234, 179, 8, 0.72)';
    ctx.fillRect(0, 242, 512, 6);
    ctx.fillRect(0, 264, 512, 6);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

function addFlareBoom(
  target: THREE.Group,
  origin: THREE.Vector3,
  tip: THREE.Vector3,
  mats: { truss: THREE.Material; tipMat: THREE.Material },
  isSoftwareGl: boolean
): { flame: THREE.Mesh; light: THREE.PointLight | null } {
  const dir = new THREE.Vector3().subVectors(tip, origin);
  const length = dir.length();
  const group = new THREE.Group();
  group.position.copy(origin);

  const boomMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.34, length, 8),
    mats.truss
  );
  boomMesh.position.copy(dir.clone().multiplyScalar(0.5));
  boomMesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    dir.clone().normalize()
  );
  group.add(boomMesh);

  // Secondary cross-tie chord
  const lowerChord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.16, length * 0.92, 6),
    mats.truss
  );
  lowerChord.position.copy(dir.clone().multiplyScalar(0.46)).add(new THREE.Vector3(0, -0.35, 0));
  lowerChord.quaternion.copy(boomMesh.quaternion);
  group.add(lowerChord);

  // Burner nozzle
  const nozzle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.14, 0.55, 10),
    mats.tipMat
  );
  nozzle.position.copy(dir);
  group.add(nozzle);

  // Emissive flare flame cone
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8c1a,
    transparent: true,
    opacity: 0.92,
  });
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.45, 1.8, 10),
    flameMat
  );
  flame.position.copy(dir).add(new THREE.Vector3(0, 0.95, 0));
  group.add(flame);

  let light: THREE.PointLight | null = null;
  if (!isSoftwareGl) {
    light = new THREE.PointLight(0xff7a18, 4.5, 14, 2);
    light.position.copy(flame.position);
    group.add(light);
  }

  target.add(group);
  return { flame, light };
}

function addPedestalCrane(
  target: THREE.Group,
  pos: THREE.Vector3,
  jibAngleY: number,
  mats: { yellow: THREE.Material; steel: THREE.Material }
) {
  const crane = new THREE.Group();
  crane.position.copy(pos);

  const pedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.34, 1.5, 10),
    mats.yellow
  );
  pedestal.position.y = 0.75;
  crane.add(pedestal);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.65, 0.85),
    mats.yellow
  );
  cab.position.set(0, 1.7, 0);
  crane.add(cab);

  const jibPivot = new THREE.Group();
  jibPivot.position.set(0, 1.8, 0);
  jibPivot.rotation.y = jibAngleY;

  const jib = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.24, 5.2),
    mats.yellow
  );
  jib.position.set(0, 1.2, 2.3);
  jib.rotation.x = -0.46;
  jibPivot.add(jib);

  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 2.5, 6),
    mats.steel
  );
  cable.position.set(0, 1.15, 4.4);
  jibPivot.add(cable);

  crane.add(jibPivot);
  target.add(crane);
}

function addHelideck(
  target: THREE.Group,
  pos: THREE.Vector3,
  radius: number,
  heliTex: THREE.CanvasTexture,
  steelMat: THREE.Material
) {
  const group = new THREE.Group();
  group.position.copy(pos);

  const support = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.55, radius * 0.42, 0.8, 8),
    steelMat
  );
  support.position.y = -0.4;
  group.add(support);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.96, 0.24, 8),
    [
      steelMat,
      new THREE.MeshStandardMaterial({
        map: heliTex,
        roughness: 0.65,
        metalness: 0.15,
      }),
      steelMat,
    ]
  );
  group.add(pad);

  target.add(group);
}

function addSubseaManifold(
  target: THREE.Group,
  pos: THREE.Vector3,
  scale: number,
  mats: { yellow: THREE.Material; steel: THREE.Material; blue: THREE.Material }
) {
  const m = new THREE.Group();
  m.position.copy(pos);
  m.scale.setScalar(scale);

  // Mudmat base
  const mudmat = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.18, 2.1),
    mats.steel
  );
  mudmat.position.y = 0.09;
  m.add(mudmat);

  // Yellow protection frame
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.95, 1.7),
    mats.yellow
  );
  frame.position.y = 0.65;
  m.add(frame);

  // Piping headers inside
  for (let i = -0.6; i <= 0.6; i += 0.6) {
    const header = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 2.5, 10),
      mats.blue
    );
    header.rotation.z = Math.PI / 2;
    header.position.set(0, 0.68, i);
    m.add(header);
  }

  target.add(m);
}

function addRiserTube(
  target: THREE.Group,
  points: THREE.Vector3[],
  radius: number,
  material: THREE.Material
) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geom = new THREE.TubeGeometry(curve, 36, radius, 8, false);
  const mesh = new THREE.Mesh(geom, material);
  target.add(mesh);
}

function createFPSOHullGeometry(
  length: number,
  beam: number,
  depth: number
): THREE.ExtrudeGeometry {
  const halfL = length / 2;
  const halfB = beam / 2;

  const shape = new THREE.Shape();
  shape.moveTo(-halfL + 1.2, -halfB);
  shape.lineTo(halfL - 3.6, -halfB);
  shape.quadraticCurveTo(halfL - 0.8, -halfB * 0.72, halfL, 0);
  shape.quadraticCurveTo(halfL - 0.8, halfB * 0.72, halfL - 3.6, halfB);
  shape.lineTo(-halfL + 1.2, halfB);
  shape.quadraticCurveTo(-halfL, halfB * 0.75, -halfL, 0);
  shape.quadraticCurveTo(-halfL, -halfB * 0.75, -halfL + 1.2, -halfB);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.22,
    bevelSize: 0.18,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geom.rotateX(-Math.PI / 2);
  return geom;
}

function addProcessSkids(
  target: THREE.Group,
  mats: {
    steel: THREE.Material;
    orange: THREE.Material;
    blue: THREE.Material;
    green: THREE.Material;
    yellow: THREE.Material;
  },
  isHisep: boolean
) {
  // Longitudinal pipe rack spine
  const pipeRack = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 0.75, 0.85),
    mats.steel
  );
  pipeRack.position.set(0.4, 1.35, 0);
  target.add(pipeRack);

  for (let z = -0.25; z <= 0.25; z += 0.25) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 12.2, 8),
      mats.yellow
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(0.4, 1.85, z);
    target.add(pipe);
  }

  // Separation module (port bow)
  const sepFrame = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.5, 1.7),
    mats.steel
  );
  sepFrame.position.set(3.2, 1.0, -1.35);
  target.add(sepFrame);

  for (let i = 0; i < 2; i++) {
    const vessel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 2.6, 14),
      mats.orange
    );
    vessel.rotation.z = Math.PI / 2;
    vessel.position.set(3.2, 1.95, -1.7 + i * 0.72);
    target.add(vessel);
  }

  // Gas compression & CO2 module (starboard)
  const compSkid = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 1.75, 1.8),
    mats.blue
  );
  compSkid.position.set(2.8, 1.1, 1.4);
  target.add(compSkid);

  // Vertical scrubbers (LatheGeometry)
  const lathePts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.32, 0.1),
    new THREE.Vector2(0.34, 1.8),
    new THREE.Vector2(0.2, 2.2),
    new THREE.Vector2(0.01, 2.3),
  ];
  const scrubberGeom = new THREE.LatheGeometry(lathePts, 14);
  for (let x = -0.6; x <= 0.6; x += 1.2) {
    const scrubber = new THREE.Mesh(scrubberGeom, mats.steel);
    scrubber.position.set(-0.2 + x, 0.9, 1.35);
    target.add(scrubber);
  }

  // Water injection & power generation skids
  const powerSkid = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 1.45, 1.6),
    mats.green
  );
  powerSkid.position.set(-2.2, 1.0, -1.35);
  target.add(powerSkid);

  for (let k = -0.7; k <= 0.7; k += 0.7) {
    const exhaust = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.2, 1.6, 10),
      mats.steel
    );
    exhaust.position.set(-2.2 + k, 2.3, -1.35);
    target.add(exhaust);
  }

  if (isHisep) {
    // Specialized CO2 HISEP / membrane skid highlight
    const hisepBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.6, 1.5),
      mats.orange
    );
    hisepBox.position.set(-2.6, 1.1, 1.35);
    target.add(hisepBox);
  }
}

export function buildPlatformRig(
  node: InfrastructureNode,
  opts: BuildOptions
): PlatformSceneRig {
  const root = new THREE.Group();
  const hullGroup = new THREE.Group();
  const topsidesGroup = new THREE.Group();
  const subseaGroup = new THREE.Group();
  root.add(hullGroup, topsidesGroup, subseaGroup);

  const archetype = node.offshoreSpec?.archetype ?? 'fpso';
  const isDirectToShore = node.offshoreSpec?.hasDirectPipelineToShore ?? false;
  const isHisep = node.id === 'off-libra-mero';

  // Textures
  const heliTex = createHelideckTexture(opts.maxAnisotropy);
  const hullTex = createHullSideTexture(node.shortName, opts.maxAnisotropy);
  const deckTex = createDeckGridTexture(opts.maxAnisotropy);

  // Materials (varied roughness & metalness across adjacent parts)
  const hullSideMat = new THREE.MeshStandardMaterial({
    map: hullTex,
    roughness: 0.48,
    metalness: 0.35,
  });
  const hullNavyMat = new THREE.MeshStandardMaterial({
    color: HULL_NAVY,
    roughness: 0.45,
    metalness: 0.42,
  });
  const bootRedMat = new THREE.MeshStandardMaterial({
    color: HULL_BOOT_RED,
    roughness: 0.6,
    metalness: 0.18,
  });
  const deckMat = new THREE.MeshStandardMaterial({
    map: deckTex,
    roughness: 0.78,
    metalness: 0.12,
  });
  const steelLightMat = new THREE.MeshStandardMaterial({
    color: STEEL_LIGHT,
    roughness: 0.26,
    metalness: 0.82,
  });
  const steelMidMat = new THREE.MeshStandardMaterial({
    color: STEEL_MID,
    roughness: 0.52,
    metalness: 0.7,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: PETRO_GREEN,
    roughness: 0.38,
    metalness: 0.25,
  });
  const yellowMat = new THREE.MeshStandardMaterial({
    color: PETRO_YELLOW,
    roughness: 0.36,
    metalness: 0.3,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: PROCESS_ORANGE,
    roughness: 0.34,
    metalness: 0.45,
  });
  const blueMat = new THREE.MeshStandardMaterial({
    color: PROCESS_BLUE,
    roughness: 0.32,
    metalness: 0.52,
  });
  const subseaYellowMat = new THREE.MeshStandardMaterial({
    color: SUBSEA_YELLOW,
    roughness: 0.44,
    metalness: 0.38,
  });
  const pipeGasMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.32,
    metalness: 0.65,
  });
  const riserMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.48,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.9,
  });

  // Seabed terrain (shared)
  const seabedY = archetype === 'fixa_sem_fpso' ? -8.5 : -13.5;
  const seabedGeo = new THREE.PlaneGeometry(54, 54, 24, 24);
  seabedGeo.rotateX(-Math.PI / 2);
  const posAttr = seabedGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const wave =
      Math.sin(x * 0.22) * Math.cos(z * 0.22) * 0.55 +
      Math.sin((x + z) * 0.45) * 0.2;
    posAttr.setY(i, wave);
  }
  seabedGeo.computeVertexNormals();
  const seabedMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.92,
    metalness: 0.04,
  });
  const seabedMesh = new THREE.Mesh(seabedGeo, seabedMat);
  seabedMesh.position.y = seabedY;
  seabedMesh.receiveShadow = !opts.isSoftwareGl;
  subseaGroup.add(seabedMesh);

  // Translucent Ocean Surface Plane (outside layer explosion so ocean stays at y=0)
  // Maior que o fundo do mar (54) para a borda ler como horizonte, e com
  // presença suficiente (cor, opacidade, emissão suave) para a superfície
  // não sumir sobre o fundo escuro — sem fechar a transparência que deixa
  // risers e manifold visíveis através dela.
  const oceanGeo = new THREE.PlaneGeometry(120, 120, 48, 48);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
  for (let i = 0; i < oceanBaseY.length; i++) {
    oceanBaseY[i] = 0;
  }
  const oceanMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.1,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.position.y = 0;
  oceanMesh.renderOrder = 2;
  root.add(oceanMesh);

  // Borda do plano (horizonte) + linha d'água ao redor do casco/estrutura:
  // filhos do oceano, para sumirem junto no modo "Subsea Livre".
  const horizonPoints: THREE.Vector3[] = [];
  const halfOcean = 60;
  horizonPoints.push(
    new THREE.Vector3(-halfOcean, 0.02, -halfOcean),
    new THREE.Vector3(halfOcean, 0.02, -halfOcean),
    new THREE.Vector3(halfOcean, 0.02, halfOcean),
    new THREE.Vector3(-halfOcean, 0.02, halfOcean),
    new THREE.Vector3(-halfOcean, 0.02, -halfOcean)
  );
  const horizonLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(horizonPoints),
    new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.4,
    })
  );
  oceanMesh.add(horizonLine);

  const waterlinePoints: THREE.Vector3[] = [];
  const isFpsoHull =
    archetype === 'fpso' || archetype === 'subsea_duto_direto';
  const wlHalfLength = isFpsoHull ? 9.9 : 6.2;
  const wlHalfBeam = isFpsoHull ? 2.85 : 6.2;
  for (let i = 0; i <= 64; i++) {
    const angle = (i / 64) * Math.PI * 2;
    waterlinePoints.push(
      new THREE.Vector3(
        Math.cos(angle) * wlHalfLength,
        0.04,
        Math.sin(angle) * wlHalfBeam
      )
    );
  }
  const waterline = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(waterlinePoints),
    new THREE.LineBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.65,
    })
  );
  oceanMesh.add(waterline);

  let flareFlame: THREE.Mesh | null = null;
  let flareLight: THREE.PointLight | null = null;

  if (archetype === 'fpso' || archetype === 'subsea_duto_direto') {
    // 1. Primary FPSO Hull
    const hullGeom = createFPSOHullGeometry(18.5, 4.4, 2.2);
    const hull = new THREE.Mesh(hullGeom, [hullSideMat, deckMat]);
    hull.position.y = -1.1;
    hull.castShadow = !opts.isSoftwareGl;
    hull.receiveShadow = !opts.isSoftwareGl;
    hullGroup.add(hull);

    // Lower submerged red hull keel
    const keelGeom = createFPSOHullGeometry(18.1, 4.25, 0.9);
    const keel = new THREE.Mesh(keelGeom, bootRedMat);
    keel.position.y = -1.85;
    hullGroup.add(keel);

    // 2. Topsides Deck Base & Process Skids
    const processPlatform = new THREE.Mesh(
      new THREE.BoxGeometry(12.8, 0.25, 4.1),
      deckMat
    );
    processPlatform.position.set(0.5, 1.25, 0);
    topsidesGroup.add(processPlatform);

    // Bow Internal Turret Mooring Column
    const turret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.05, 3.2, 16),
      yellowMat
    );
    turret.position.set(6.8, 1.35, 0);
    topsidesGroup.add(turret);

    addProcessSkids(
      topsidesGroup,
      {
        steel: steelLightMat,
        orange: orangeMat,
        blue: blueMat,
        green: greenMat,
        yellow: yellowMat,
      },
      isHisep || archetype === 'subsea_duto_direto'
    );

    // Accommodation Superstructure (Stern)
    const quarters = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 2.8, 3.6),
      steelLightMat
    );
    quarters.position.set(-7.1, 2.5, 0);
    quarters.castShadow = !opts.isSoftwareGl;
    topsidesGroup.add(quarters);

    const bridge = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.75, 4.1),
      glassMat
    );
    bridge.position.set(-6.3, 3.65, 0);
    topsidesGroup.add(bridge);

    // Green Petrobras funnel band on quarters
    const funnel = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.1, 1.2),
      greenMat
    );
    funnel.position.set(-8.1, 4.2, 0);
    topsidesGroup.add(funnel);

    // Helideck cantilevered off stern/bow
    addHelideck(
      topsidesGroup,
      new THREE.Vector3(-8.8, 4.05, 0),
      1.65,
      heliTex,
      steelMidMat
    );

    // Cranes
    addPedestalCrane(
      topsidesGroup,
      new THREE.Vector3(1.6, 1.3, 1.85),
      0.5,
      { yellow: yellowMat, steel: steelLightMat }
    );
    addPedestalCrane(
      topsidesGroup,
      new THREE.Vector3(-3.8, 1.3, -1.85),
      -2.3,
      { yellow: yellowMat, steel: steelLightMat }
    );

    // Offloading stern hose reel
    const reel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 1.2, 12),
      orangeMat
    );
    reel.rotation.x = Math.PI / 2;
    reel.position.set(-9.1, 1.65, 1.1);
    topsidesGroup.add(reel);

    // Navio aliviador (shuttle tanker) em tandem à popa, com mangote
    // flutuante ligando o carretel ao manifold de proa do aliviador.
    // Paridade entre níveis (orientação Taref): o nível 2 (Canvas) já
    // desenhava o aliviador a partir do escoamento cadastrado; o nível 1
    // (WebGL2) tinha só o carretel, sem o navio na outra ponta. Aparece
    // apenas nos polos cujo escoamento é por aliviador/offloading
    // marítimo — mesma regra do PlatformCanvasFallback.
    const hasShuttleTanker = /aliviador|offloading/i.test(
      node.offshoreSpec?.offloadingMethod ?? ''
    );
    if (hasShuttleTanker) {
      const tanker = new THREE.Group();
      tanker.position.set(-14.5, 0, 12.5);
      // Proa (+X local) apontada para a popa do FPSO.
      tanker.rotation.y = 1.12;

      const tankerHull = new THREE.Mesh(
        createFPSOHullGeometry(11, 3.4, 1.5),
        hullNavyMat
      );
      tankerHull.position.y = -0.75;
      tankerHull.castShadow = !opts.isSoftwareGl;
      tanker.add(tankerHull);

      // Fundo vermelho antifouling, como no casco do FPSO
      const tankerKeel = new THREE.Mesh(
        createFPSOHullGeometry(10.7, 3.25, 0.7),
        bootRedMat
      );
      tankerKeel.position.y = -1.35;
      tanker.add(tankerKeel);

      const tankerDeck = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 0.22, 3.0),
        deckMat
      );
      tankerDeck.position.set(-0.3, 0.82, 0);
      tanker.add(tankerDeck);

      // Tanques de carga / convés de tubulações
      const cargoLine = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.14, 8.6, 8),
        orangeMat
      );
      cargoLine.rotation.z = Math.PI / 2;
      cargoLine.position.set(0.2, 1.12, 0);
      tanker.add(cargoLine);

      // Superestrutura à popa do aliviador
      const tankerQuarters = new THREE.Mesh(
        new THREE.BoxGeometry(1.8, 1.7, 2.7),
        steelLightMat
      );
      tankerQuarters.position.set(-4.2, 1.75, 0);
      tankerQuarters.castShadow = !opts.isSoftwareGl;
      tanker.add(tankerQuarters);

      const tankerBridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 0.55, 3.0),
        glassMat
      );
      tankerBridge.position.set(-3.7, 2.75, 0);
      tanker.add(tankerBridge);

      // Manifold de proa (ponto de conexão do mangote)
      const bowManifold = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10),
        orangeMat
      );
      bowManifold.position.set(4.9, 1.15, 0);
      tanker.add(bowManifold);

      hullGroup.add(tanker);

      // Mangote flutuante: sai do carretel da popa, repousa sobre o mar
      // e sobe ao manifold de proa do aliviador.
      addRiserTube(
        hullGroup,
        [
          new THREE.Vector3(-9.1, 1.65, 1.1),
          new THREE.Vector3(-10.8, 0.35, 2.5),
          new THREE.Vector3(-11.6, -0.12, 5.6),
          new THREE.Vector3(-12.1, 0.85, 7.4),
        ],
        0.13,
        orangeMat
      );
    }

    // Angled Lattice Flare Boom (Bow Port)
    const flare = addFlareBoom(
      topsidesGroup,
      new THREE.Vector3(6.2, 1.8, -1.6),
      new THREE.Vector3(10.8, 6.2, -3.4),
      { truss: steelMidMat, tipMat: orangeMat },
      opts.isSoftwareGl
    );
    flareFlame = flare.flame;
    flareLight = flare.light;

    // 3. Subsea Riser Architecture + Manifolds + Pipeline to Shore
    const manifoldCount = archetype === 'subsea_duto_direto' ? 3 : 2;
    for (let mIdx = 0; mIdx < manifoldCount; mIdx++) {
      const mx = -4.5 + mIdx * 4.8;
      const mz = mIdx % 2 === 0 ? -5.8 : 5.4;
      addSubseaManifold(
        subseaGroup,
        new THREE.Vector3(mx, seabedY + 0.1, mz),
        0.95,
        { yellow: subseaYellowMat, steel: steelMidMat, blue: blueMat }
      );

      // Lazy-wave catenary risers from FPSO turret/balcony to subsea manifold
      addRiserTube(
        subseaGroup,
        [
          new THREE.Vector3(6.6, -1.2, mz > 0 ? 0.6 : -0.6),
          new THREE.Vector3(5.6, -5.8, mz * 0.42),
          new THREE.Vector3(2.8, -4.6, mz * 0.68),
          new THREE.Vector3(mx + 0.5, seabedY + 2.2, mz * 0.88),
          new THREE.Vector3(mx, seabedY + 0.65, mz),
        ],
        0.11,
        riserMat
      );
    }

    if (archetype === 'subsea_duto_direto') {
      // SEAP I / II satellite wells tied back via yellow subsea flowlines
      const satelliteOffsets = [
        new THREE.Vector3(-12, seabedY + 0.1, -9),
        new THREE.Vector3(-11, seabedY + 0.1, 8.5),
        new THREE.Vector3(11, seabedY + 0.1, -8),
        new THREE.Vector3(10, seabedY + 0.1, 9.5),
      ];
      satelliteOffsets.forEach((satPos, idx) => {
        // Subsea Christmas Tree (ANM)
        const tree = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 1.35, 1.1),
          subseaYellowMat
        );
        tree.position.copy(satPos).add(new THREE.Vector3(0, 0.7, 0));
        subseaGroup.add(tree);

        const targetManifold = idx < 2 ? new THREE.Vector3(-4.5, seabedY + 0.5, idx % 2 === 0 ? -5.8 : 5.4) : new THREE.Vector3(5.1, seabedY + 0.5, idx % 2 === 0 ? -5.8 : 5.4);
        addRiserTube(
          subseaGroup,
          [
            satPos.clone().add(new THREE.Vector3(0, 0.55, 0)),
            satPos.clone().lerp(targetManifold, 0.5).add(new THREE.Vector3(0, 0.3, 0)),
            targetManifold,
          ],
          0.09,
          subseaYellowMat
        );
      });
    }

    if (isDirectToShore) {
      // Export PLEM & Direct Gas Trunkline heading toward shore (+X / -Z)
      const plem = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 0.85, 1.6),
        orangeMat
      );
      plem.position.set(5.2, seabedY + 0.5, 0.5);
      subseaGroup.add(plem);

      addRiserTube(
        subseaGroup,
        [
          new THREE.Vector3(4.5, -1.2, 1.4),
          new THREE.Vector3(5.5, -6.5, 1.8),
          new THREE.Vector3(5.2, seabedY + 2.0, 0.8),
          new THREE.Vector3(5.2, seabedY + 0.65, 0.5),
        ],
        0.13,
        pipeGasMat
      );

      // Direct subsea gas pipeline to shore
      addRiserTube(
        subseaGroup,
        [
          new THREE.Vector3(5.2, seabedY + 0.55, 0.5),
          new THREE.Vector3(12, seabedY + 0.45, -1.5),
          new THREE.Vector3(24, seabedY + 0.38, -4.5),
        ],
        0.24,
        pipeGasMat
      );
    }
  } else if (archetype === 'fixa_sem_fpso') {
    // FIXED STEEL JACKET PLATFORM (No FPSO — Direct-to-shore pipeline!)
    const deckY = 2.8;
    const legTop = 2.4;
    const legBot = seabedY - 0.3;
    const legHeight = legTop - legBot;

    const topCorners = [
      [-3.1, -2.4],
      [3.1, -2.4],
      [3.1, 2.4],
      [-3.1, 2.4],
    ];
    const botCorners = [
      [-4.9, -3.9],
      [4.9, -3.9],
      [4.9, 3.9],
      [-4.9, 3.9],
    ];

    // 4 battered steel legs
    for (let i = 0; i < 4; i++) {
      const top = new THREE.Vector3(topCorners[i][0], legTop, topCorners[i][1]);
      const bot = new THREE.Vector3(botCorners[i][0], legBot, botCorners[i][1]);
      const dir = new THREE.Vector3().subVectors(top, bot);
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.42, dir.length(), 12),
        steelMidMat
      );
      leg.position.copy(bot).addScaledVector(dir, 0.5);
      leg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        dir.clone().normalize()
      );
      hullGroup.add(leg);

      // Mudmat pile sleeve at seabed
      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.9, 0.9, 12),
        subseaYellowMat
      );
      sleeve.position.set(bot.x, seabedY + 0.4, bot.z);
      subseaGroup.add(sleeve);
    }

    // Horizontal & X-bracing tiers on the steel jacket
    const levels = [0.2, 0.52, 0.84];
    levels.forEach((t) => {
      for (let i = 0; i < 4; i++) {
        const next = (i + 1) % 4;
        const p1 = new THREE.Vector3(
          THREE.MathUtils.lerp(botCorners[i][0], topCorners[i][0], t),
          THREE.MathUtils.lerp(legBot, legTop, t),
          THREE.MathUtils.lerp(botCorners[i][1], topCorners[i][1], t)
        );
        const p2 = new THREE.Vector3(
          THREE.MathUtils.lerp(botCorners[next][0], topCorners[next][0], t),
          THREE.MathUtils.lerp(legBot, legTop, t),
          THREE.MathUtils.lerp(botCorners[next][1], topCorners[next][1], t)
        );
        const span = new THREE.Vector3().subVectors(p2, p1);
        const brace = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, span.length(), 8),
          t > 0.65 ? subseaYellowMat : steelMidMat
        );
        brace.position.copy(p1).addScaledVector(span, 0.5);
        brace.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          span.clone().normalize()
        );
        hullGroup.add(brace);
      }
    });

    // Well conductor cluster in center
    for (let cx = -0.8; cx <= 0.8; cx += 0.53) {
      const conductor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.13, 0.13, legHeight, 8),
        orangeMat
      );
      conductor.position.set(cx, (legTop + legBot) / 2, 0);
      subseaGroup.add(conductor);
    }

    // Cellar Deck & Main Production Deck
    const cellarDeck = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 0.45, 6.2),
      hullNavyMat
    );
    cellarDeck.position.set(0, deckY, 0);
    topsidesGroup.add(cellarDeck);

    const upperDeck = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.4, 6.6),
      deckMat
    );
    upperDeck.position.set(0, deckY + 1.55, 0);
    upperDeck.castShadow = !opts.isSoftwareGl;
    topsidesGroup.add(upperDeck);

    // Inter-deck columns & gas dehydration/compression skids
    const gasSkid = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.35, 2.2),
      greenMat
    );
    gasSkid.position.set(1.5, deckY + 2.4, -1.1);
    topsidesGroup.add(gasSkid);

    const scrub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 2.3, 12),
      blueMat
    );
    scrub.position.set(2.4, deckY + 2.8, 1.4);
    topsidesGroup.add(scrub);

    // Living Quarters / Control Room
    const quarters = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.1, 4.6),
      steelLightMat
    );
    quarters.position.set(-2.5, deckY + 2.75, 0);
    topsidesGroup.add(quarters);

    // Workover / Production Mast (if Mexilhão/Merluza)
    if (node.id !== 'off-camamu-manati') {
      const mast = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.65, 4.4, 4),
        steelLightMat
      );
      mast.position.set(0.2, deckY + 3.9, 0.6);
      topsidesGroup.add(mast);
    }

    addHelideck(
      topsidesGroup,
      new THREE.Vector3(-4.2, deckY + 4.05, 0),
      1.5,
      heliTex,
      steelMidMat
    );

    addPedestalCrane(
      topsidesGroup,
      new THREE.Vector3(3.1, deckY + 1.75, 2.2),
      0.8,
      { yellow: yellowMat, steel: steelLightMat }
    );

    const flare = addFlareBoom(
      topsidesGroup,
      new THREE.Vector3(3.5, deckY + 1.9, -2.5),
      new THREE.Vector3(7.4, deckY + 5.6, -4.6),
      { truss: steelMidMat, tipMat: orangeMat },
      opts.isSoftwareGl
    );
    flareFlame = flare.flame;
    flareLight = flare.light;

    // Prominent Direct Export Riser -> Subsea Gas Trunkline to Shore!
    addRiserTube(
      subseaGroup,
      [
        new THREE.Vector3(2.8, deckY + 0.1, 0),
        new THREE.Vector3(3.3, -2.0, 0),
        new THREE.Vector3(3.6, seabedY + 1.2, 0),
        new THREE.Vector3(6.5, seabedY + 0.45, 0),
        new THREE.Vector3(24.0, seabedY + 0.4, -3.2),
      ],
      0.26,
      pipeGasMat
    );
  } else {
    // SEMISSUBMERSÍVEL (Bacia de Campos P-51 / P-52 / P-56 / P-62)
    // Twin submerged pontoons
    for (const pz of [-3.4, 3.4]) {
      const pontoon = new THREE.Mesh(
        new THREE.BoxGeometry(13.5, 1.4, 2.1),
        bootRedMat
      );
      pontoon.position.set(0, -2.6, pz);
      hullGroup.add(pontoon);
    }

    // 4 heavy vertical stability columns
    for (const cx of [-4.4, 4.4]) {
      for (const cz of [-3.4, 3.4]) {
        const col = new THREE.Mesh(
          new THREE.CylinderGeometry(1.15, 1.25, 5.8, 16),
          hullNavyMat
        );
        col.position.set(cx, 0.2, cz);
        hullGroup.add(col);

        const colStripe = new THREE.Mesh(
          new THREE.CylinderGeometry(1.22, 1.22, 0.55, 16),
          yellowMat
        );
        colStripe.position.set(cx, 0.35, cz);
        hullGroup.add(colStripe);
      }
    }

    // Box-girder deck
    const boxDeck = new THREE.Mesh(
      new THREE.BoxGeometry(11.8, 1.15, 9.2),
      deckMat
    );
    boxDeck.position.set(0, 3.55, 0);
    boxDeck.castShadow = !opts.isSoftwareGl;
    topsidesGroup.add(boxDeck);

    // Drilling / Intervention Derrick
    const derrick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.95, 5.4, 4),
      steelLightMat
    );
    derrick.position.set(0.4, 6.8, 0);
    topsidesGroup.add(derrick);

    // Process modules
    const procA = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 1.9, 3.0),
      greenMat
    );
    procA.position.set(3.2, 5.05, -2.1);
    topsidesGroup.add(procA);

    const procB = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 1.8, 2.8),
      blueMat
    );
    procB.position.set(3.2, 5.0, 2.1);
    topsidesGroup.add(procB);

    // Quarters + Helideck
    const quarters = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.4, 5.6),
      steelLightMat
    );
    quarters.position.set(-3.8, 5.3, 0);
    topsidesGroup.add(quarters);

    addHelideck(
      topsidesGroup,
      new THREE.Vector3(-5.8, 6.75, 2.1),
      1.65,
      heliTex,
      steelMidMat
    );

    addPedestalCrane(
      topsidesGroup,
      new THREE.Vector3(4.2, 4.15, 3.8),
      0.4,
      { yellow: yellowMat, steel: steelLightMat }
    );
    addPedestalCrane(
      topsidesGroup,
      new THREE.Vector3(-1.4, 4.15, -3.9),
      -2.5,
      { yellow: yellowMat, steel: steelLightMat }
    );

    const flare = addFlareBoom(
      topsidesGroup,
      new THREE.Vector3(4.9, 4.2, -3.5),
      new THREE.Vector3(9.4, 8.6, -5.8),
      { truss: steelMidMat, tipMat: orangeMat },
      opts.isSoftwareGl
    );
    flareFlame = flare.flame;
    flareLight = flare.light;

    // Taut-leg mooring lines + catenary risers + export line to Cabiúnas
    const anchorPts = [
      [-16, -13],
      [16, -13],
      [16, 13],
      [-16, 13],
    ];
    anchorPts.forEach(([ax, az], idx) => {
      const cx = idx === 1 || idx === 2 ? 4.4 : -4.4;
      const cz = idx >= 2 ? 3.4 : -3.4;
      addRiserTube(
        subseaGroup,
        [
          new THREE.Vector3(cx, -1.8, cz),
          new THREE.Vector3(THREE.MathUtils.lerp(cx, ax, 0.5), seabedY + 4.2, THREE.MathUtils.lerp(cz, az, 0.5)),
          new THREE.Vector3(ax, seabedY + 0.2, az),
        ],
        0.06,
        steelMidMat
      );
    });

    addSubseaManifold(
      subseaGroup,
      new THREE.Vector3(0, seabedY + 0.1, -3.5),
      1.0,
      { yellow: subseaYellowMat, steel: steelMidMat, blue: blueMat }
    );

    addRiserTube(
      subseaGroup,
      [
        new THREE.Vector3(0, 2.2, -1.2),
        new THREE.Vector3(0.8, -5.5, -2.5),
        new THREE.Vector3(0.4, seabedY + 1.5, -3.2),
        new THREE.Vector3(0, seabedY + 0.55, -3.5),
      ],
      0.14,
      riserMat
    );

    // Direct gas & oil export pipelines to Cabiúnas
    addRiserTube(
      subseaGroup,
      [
        new THREE.Vector3(0, seabedY + 0.5, -3.5),
        new THREE.Vector3(10, seabedY + 0.45, -4.0),
        new THREE.Vector3(24, seabedY + 0.4, -4.5),
      ],
      0.22,
      pipeGasMat
    );
  }

  return {
    root,
    hullGroup,
    topsidesGroup,
    subseaGroup,
    oceanMesh,
    oceanBaseY,
    flareFlame,
    flareLight,
    dispose: () => {
      heliTex.dispose();
      hullTex.dispose();
      deckTex.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Line).isLine) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          if (Array.isArray(mesh.material)) {
            mesh.material.forEach((m) => m.dispose());
          } else {
            mesh.material.dispose();
          }
        }
      });
    },
  };
}
