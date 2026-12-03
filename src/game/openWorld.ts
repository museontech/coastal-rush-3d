import * as THREE from 'three';
import { CollectibleFactory, CollectibleItem } from './collectibles';
import {
  createBillboardTexture,
  createBotanicalStoneTexture,
  createCheckeredTexture,
  createFloorStencilTexture,
  createOceanTexture,
  createPlazaTileTexture,
  createSolarGlobeTexture,
  createStripeTexture,
  createSunsetTileTexture,
  createTimberDeckTexture,
} from './textures';
import { CollectibleKind } from './types';
import { ZONES } from './zones';

export interface SolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  walkableTop: boolean;
}

export interface RampSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  lowY: number;
  highY: number;
  upDir: 'north' | 'south' | 'east' | 'west';
}

interface CollectibleSpot {
  x: number;
  y: number;
  z: number;
  kind: CollectibleKind;
  tier: 1 | 2 | 3 | 4;
  zoneIdx: number;
  letter?: string;
}

interface ZoneMatEntry {
  mat: THREE.MeshStandardMaterial;
  vividColor: THREE.Color;
  dormantColor: THREE.Color;
  vividEmissive: THREE.Color;
  vividEmissiveIntensity: number;
}

export interface RunawayDuck {
  mesh: THREE.Group;
  x: number;
  z: number;
  vx: number;
  vz: number;
  rescued: boolean;
  orbitAngle: number;
  quackCooldown: number;
  waddlePhase: number;
}

interface ShockwaveEffect {
  dome: THREE.Mesh;
  ring: THREE.Mesh;
  radius: number;
  maxRadius: number;
  age: number;
}

export interface SetPieceCallbacks {
  onQuack: () => void;
  onSplash: () => void;
  onDuckRescued: (count: number, total: number) => void;
  onCraneStart: () => void;
  onCraneSmash: (x: number, y: number, z: number) => void;
  onDistrictAwaken: (zoneIdx: number, originX: number, originY: number, originZ: number) => void;
  onSpawnBonusGems: (centerX: number, y: number, centerZ: number, count: number) => void;
}

function toDormantColor(hexOrColor: number | THREE.Color): THREE.Color {
  const c = hexOrColor instanceof THREE.Color ? hexOrColor.clone() : new THREE.Color(hexOrColor);
  const lum = c.r * 0.299 + c.g * 0.587 + c.b * 0.114;
  // Cool chalk-slate dormant tint (clean, readable, dramatic contrast when awakened!)
  const base = 0.35 + lum * 0.42;
  return new THREE.Color(base * 0.88, base * 0.93, Math.min(1, base * 1.03));
}

export class OpenWorldBuilder {
  public readonly root = new THREE.Group();
  public readonly collectiblesGroup = new THREE.Group();

  public solids: SolidBox[] = [];
  public ramps: RampSurface[] = [];
  public collectibles: CollectibleItem[] = [];

  // Per-zone awakening progress (0 = dormant, 1 = fully vivid!)
  public awakenedZones = new Set<number>();
  private zoneBlend = [0, 0, 0, 0];
  private zoneMats: ZoneMatEntry[][] = [[], [], [], []];
  private shockwaves: ShockwaveEffect[] = [];

  // Sky / Ocean / Landmarks
  private skyMat!: THREE.ShaderMaterial;
  private oceanTex!: THREE.CanvasTexture;
  private oceanMat!: THREE.MeshStandardMaterial;
  private cloudMat!: THREE.MeshStandardMaterial;
  private clouds: THREE.Group[] = [];
  private turbineRotors: THREE.Group[] = [];
  private sailboats: THREE.Group[] = [];
  private solarGlobe!: THREE.Mesh;
  private solarGlobeMat!: THREE.MeshStandardMaterial;
  private solarRingMat!: THREE.MeshStandardMaterial;
  private monorailTrain!: THREE.Group;

  // Set-Piece 1: Sunlit Plaza — 4 Runaway Ducks + Central Fountain Pool
  public ducks: RunawayDuck[] = [];
  public readonly duckPoolCenter = new THREE.Vector3(0, 0, -12);
  private fountainJet!: THREE.Mesh;

  // Set-Piece 2: Harbour Pier — Interactive Crane + Hanging Mystery Crate Smash
  public readonly craneSwitchPos = new THREE.Vector3(66, 6.4, -15);
  private craneSwitchMesh!: THREE.Mesh;
  private craneBeacon!: THREE.Mesh;
  private craneBoomGroup!: THREE.Group;
  private craneCable!: THREE.Mesh;
  private mysteryCrate!: THREE.Group;
  private craneState: 'idle' | 'swinging' | 'dropping' | 'smashed' = 'idle';
  private craneTimer = 0;

  // Set-Piece 3: Botanical Canyon — Secret Waterfall Cave + Ancient Bloom Core + Giant Lotus Flowers
  public readonly bloomCorePos = new THREE.Vector3(-95.5, 4.7, -24);
  private bloomCoreMesh!: THREE.Group;
  private bloomCoreCollected = false;
  private northWaterfallCurtain!: THREE.Mesh;
  private southWaterfall!: THREE.Mesh;
  private wasInsideWaterfall = false;
  private giantFlowers: THREE.Group[] = [];

  // Set-Piece 4: Golden Sunset Dome — Sunset Spire Party Ignition Pad + Neon Arches
  public readonly partyPadPos = new THREE.Vector3(0, 6.4, -90);
  private partyPadMesh!: THREE.Mesh;
  private partyBeam!: THREE.Mesh;
  private sunsetArches: THREE.MeshStandardMaterial[] = [];
  private sunsetPylonBands: THREE.MeshStandardMaterial[] = [];

  private collectibleFactory: CollectibleFactory;
  private collectibleSpots: CollectibleSpot[] = [];

  // Shared textures
  private texPlaza = createPlazaTileTexture(11, 11);
  private texTimber = createTimberDeckTexture(9, 9);
  private texBotanical = createBotanicalStoneTexture(9, 9);
  private texSunset = createSunsetTileTexture(10, 10);
  private texCheckered = createCheckeredTexture('#ef6a5b', '#3b3794', 2);
  private texCheckeredTeal = createCheckeredTexture('#2eb8a6', '#1e293b', 2);
  private texStripeMint = createStripeTexture('#2eb8a6', '#f7f3ea');
  private texStripeCoral = createStripeTexture('#ef6a5b', '#fef3c7');

  // Neutral materials (used for backdrop structures)
  private matCreamNeutral = new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.82 });
  private matDarkNeutral = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  private matBlueNeutral = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 });
  private matCoralNeutral = new THREE.MeshStandardMaterial({ color: 0xef6a5b, roughness: 0.65 });

  constructor(scene: THREE.Scene, collectibleFactory: CollectibleFactory) {
    this.collectibleFactory = collectibleFactory;
    scene.add(this.root);
    scene.add(this.collectiblesGroup);

    this.buildSkyAndOcean();
    this.buildDistrict1SunlitPlaza();
    this.buildDistrict2HarbourPier();
    this.buildDistrict3BotanicalCanyon();
    this.buildDistrict4SunsetDome();
    this.buildScenicSurroundings();
    this.defineCollectibleSpots();
    this.respawnCollectibles();
  }

  /** Create a district-scoped material that smoothly blooms from dormant slate to vivid color! */
  private zMat(
    zoneIdx: number,
    opts: THREE.MeshStandardMaterialParameters
  ): THREE.MeshStandardMaterial {
    const vividColor = new THREE.Color(opts.color !== undefined ? opts.color : 0xffffff);
    const dormantColor = opts.map ? new THREE.Color(0x9eaab8) : toDormantColor(vividColor);
    const vividEmissive = new THREE.Color(opts.emissive !== undefined ? opts.emissive : 0x000000);
    const vividEmissiveIntensity = opts.emissiveIntensity ?? 0;

    const mat = new THREE.MeshStandardMaterial({
      ...opts,
      color: dormantColor.clone(),
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0,
    });
    this.zoneMats[zoneIdx].push({
      mat,
      vividColor,
      dormantColor,
      vividEmissive,
      vividEmissiveIntensity,
    });
    return mat;
  }

  private addSolid(
    w: number,
    h: number,
    d: number,
    x: number,
    yBottom: number,
    z: number,
    mat: THREE.Material,
    outlineOpacity = 0.24,
    walkableTop = true
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yBottom + h / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);

    if (outlineOpacity > 0) {
      const line = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: outlineOpacity })
      );
      mesh.add(line);
    }

    this.solids.push({
      minX: x - w / 2,
      maxX: x + w / 2,
      minY: yBottom,
      maxY: yBottom + h,
      minZ: z - d / 2,
      maxZ: z + d / 2,
      walkableTop,
    });
    return mesh;
  }

  private addRamp(
    x: number,
    z: number,
    width: number,
    length: number,
    lowY: number,
    highY: number,
    upDir: 'north' | 'south' | 'east' | 'west',
    mat: THREE.Material
  ) {
    const isNS = upDir === 'north' || upDir === 'south';
    const wX = isNS ? width : length;
    const wZ = isNS ? length : width;
    const hw = wX / 2;
    const hd = wZ / 2;
    const y00 = upDir === 'north' || upDir === 'west' ? highY : lowY;
    const y10 = upDir === 'north' || upDir === 'east' ? highY : lowY;
    const y01 = upDir === 'south' || upDir === 'west' ? highY : lowY;
    const y11 = upDir === 'south' || upDir === 'east' ? highY : lowY;

    const b00 = [-hw, lowY, -hd];
    const b10 = [hw, lowY, -hd];
    const b11 = [hw, lowY, hd];
    const b01 = [-hw, lowY, hd];
    const t00 = [-hw, y00, -hd];
    const t10 = [hw, y10, -hd];
    const t11 = [hw, y11, hd];
    const t01 = [-hw, y01, hd];

    const tris: number[] = [];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
      tris.push(...a, ...b, ...c, ...a, ...c, ...d);
    };
    quad(t00, t01, t11, t10);
    quad(b10, b00, t00, t10);
    quad(b01, b11, t11, t01);
    quad(b00, b01, t01, t00);
    quad(b11, b10, t10, t11);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    geo.computeVertexNormals();
    const uvArr: number[] = [];
    for (let i = 0; i < tris.length; i += 3) {
      uvArr.push((tris[i] + hw) / 4, (tris[i + 2] + hd) / 4);
    }
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, 0, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.root.add(mesh);

    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo, 18),
      new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.3 })
    );
    mesh.add(edges);

    this.ramps.push({ minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd, lowY, highY, upDir });
  }

  private addPalmTree(zoneIdx: number, x: number, y: number, z: number, matTrunk: THREE.Material, matLeaf: THREE.Material) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 5.4, 7), matTrunk);
    trunk.position.y = 2.7;
    trunk.rotation.z = (x % 2 === 0 ? -1 : 1) * 0.08;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.78, 3.1, 4), matLeaf);
      frond.position.set(0, 5.2, 0);
      frond.rotation.y = (i * Math.PI * 2) / 6;
      frond.rotation.z = 1.15;
      frond.castShadow = true;
      g.add(frond);
    }
    this.root.add(g);
    void zoneIdx;
  }

  private addFlag(x: number, y: number, z: number, matCloth: THREE.Material) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 6), this.matDarkNeutral);
    pole.position.set(x, y + 3.1, z);
    pole.castShadow = true;
    this.root.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 1.4), matCloth);
    cloth.position.set(x, y + 4.7, z - 0.72);
    cloth.castShadow = true;
    this.root.add(cloth);
  }

  private addIvy(x: number, y: number, z: number, matLeaf: THREE.Material, scale = 1) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * scale, 0), matLeaf);
    m.position.set(x, y, z);
    m.scale.set(0.85, 1.05, 0.9);
    m.castShadow = true;
    this.root.add(m);
  }

  private buildSkyAndOcean() {
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(ZONES[0].dormantSkyTop) },
        bottomColor: { value: new THREE.Color(ZONES[0].dormantSkyBottom) },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp((vWorldPos.y + 30.0) / 220.0, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), this.skyMat));

    this.oceanTex = createOceanTexture();
    this.oceanMat = new THREE.MeshStandardMaterial({
      map: this.oceanTex,
      color: ZONES[0].dormantOceanColor,
      roughness: 0.34,
      metalness: 0.12,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), this.oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -2.6, -20);
    ocean.receiveShadow = true;
    this.root.add(ocean);

    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.95, flatShading: true });
    for (const [cx, cy, cz, sc] of [
      [-95, 62, -140, 1.8],
      [12, 68, -175, 2.2],
      [110, 56, -135, 1.6],
      [145, 50, -30, 1.5],
      [-130, 52, 20, 1.4],
      [45, 64, 110, 1.7],
    ]) {
      const g = new THREE.Group();
      for (const [px, py, pz, r] of [
        [0, 0, 0, 8],
        [-7, -2, 1, 5.5],
        [7.5, -2.5, -1, 6],
        [1, 5, -1, 6],
        [-3, 3.5, 1.5, 4.8],
      ]) {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(1.25, 0.85, 0.78);
        g.add(m);
      }
      g.position.set(cx, cy, cz);
      g.scale.setScalar(sc);
      this.root.add(g);
      this.clouds.push(g);
    }
  }

  /** DISTRICT 1: SUNLIT PLAZA + RUNAWAY DUCKS & FOUNTAIN POOL SET-PIECE */
  private buildDistrict1SunlitPlaza() {
    const z = 0;
    const matDeck = this.zMat(z, { map: this.texPlaza, color: 0xffffff, roughness: 0.82 });
    const matCream = this.zMat(z, { color: 0xf4efe6, roughness: 0.8 });
    const matTeal = this.zMat(z, { color: 0x2eb8a6, roughness: 0.65 });
    const matCheck = this.zMat(z, { map: this.texCheckered, color: 0xffffff, roughness: 0.7 });
    const matCheckTeal = this.zMat(z, { map: this.texCheckeredTeal, color: 0xffffff, roughness: 0.7 });
    const matStripeMint = this.zMat(z, { map: this.texStripeMint, color: 0xffffff, roughness: 0.75 });
    const matLeaf = this.zMat(z, { color: 0x2e9e4f, roughness: 0.78 });
    const matTrunk = this.zMat(z, { color: 0x9c6644, roughness: 0.9 });

    this.addSolid(76, 3.0, 76, 0, -3.0, -4, matDeck, 0.16, true);
    this.addSolid(76, 0.5, 0.8, 0, 0, 33.6, matTeal, 0.28, true);

    // Spawn Overlook Deck (y = 2.0) + Street Stencil
    this.addSolid(18, 2.0, 13, 0, 0, 19, matCream, 0.25, true);
    const stencil = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 5.6),
      new THREE.MeshBasicMaterial({ map: createFloorStencilTexture(), transparent: true, depthWrite: false })
    );
    stencil.rotation.x = -Math.PI / 2;
    stencil.position.set(0, 2.03, 17.5);
    this.root.add(stencil);

    this.addRamp(0, 9.5, 8.5, 6.0, 0, 2.0, 'south', matCheck);
    this.addRamp(11.5, 19, 5.0, 5.0, 0, 2.0, 'west', matCheckTeal);

    // West Solarpunk Pavilion (climbable roof y = 4.2)
    this.addSolid(14, 4.2, 18, -22, 0, 0, matCream, 0.24, true);
    this.addSolid(14.8, 0.6, 18.8, -22, 3.85, 0, matStripeMint, 0.22, false);
    this.addRamp(-22, 14, 4.8, 10.0, 0, 4.2, 'north', matCheck);

    const b1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 3.3, 8.6),
      new THREE.MeshStandardMaterial({
        map: createBillboardTexture('AWAKEN THE PARK', 'HERD 4 DUCKS!', '#7c3aed'),
        roughness: 0.45,
      })
    );
    b1.position.set(-14.8, 2.1, 0);
    this.root.add(b1);
    for (const vz of [-8, -6, 6, 8]) this.addIvy(-14.9, 4.1, vz, matLeaf, 0.8);

    // East Checkered Skate Bowl
    this.addSolid(10, 2.4, 12, 20, 0, -2, matCheck, 0.26, true);
    this.addRamp(20, 7.5, 6.0, 7.0, 0, 2.4, 'north', matCheck);
    this.addRamp(20, -11.5, 6.0, 7.0, 0, 2.4, 'south', matCheck);
    this.addRamp(11.5, -2, 6.0, 7.0, 0, 2.4, 'east', matCheckTeal);

    // === SET-PIECE 1: CENTRAL DUCK FOUNTAIN POOL (x = 0, z = -12) ===
    const poolRim = new THREE.Mesh(
      new THREE.TorusGeometry(5.1, 0.45, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0xf8f5ef, roughness: 0.7 })
    );
    poolRim.rotation.x = Math.PI / 2;
    poolRim.position.set(0, 0.25, -12);
    this.root.add(poolRim);

    const poolWater = new THREE.Mesh(
      new THREE.CylinderGeometry(4.9, 4.9, 0.28, 28),
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.35,
        roughness: 0.15,
      })
    );
    poolWater.position.set(0, 0.14, -12);
    this.root.add(poolWater);

    // Glowing beacon ring hovering above the duck pool so players immediately see the goal!
    const poolBeacon = new THREE.Mesh(
      new THREE.TorusGeometry(4.9, 0.1, 8, 32),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.8 })
    );
    poolBeacon.rotation.x = Math.PI / 2;
    poolBeacon.position.set(0, 0.65, -12);
    this.root.add(poolBeacon);

    // Erupting fountain jet (hidden until Plaza awakens!)
    this.fountainJet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 1.3, 6.8, 12),
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.82,
      })
    );
    this.fountainJet.position.set(0, 3.4, -12);
    this.fountainJet.scale.set(1, 0.01, 1);
    this.root.add(this.fountainJet);

    // Spawn 4 Vibrant Squeaky Yellow Runaway Ducks around Sunlit Plaza!
    this.spawnRunawayDucks();

    // Giant Solar Horizon Globe Monument (frozen & dim until Plaza awakens!)
    this.addSolid(18, 1.8, 18, 26, -1.6, -28, matCream, 0.22, true);
    this.addSolid(8, 0.8, 10, 18, -0.6, -24, matTeal, 0.22, true);
    this.solarGlobeMat = this.zMat(z, { map: createSolarGlobeTexture(), color: 0xffffff, roughness: 0.32, metalness: 0.14 });
    this.solarGlobe = new THREE.Mesh(new THREE.SphereGeometry(8.4, 28, 20), this.solarGlobeMat);
    this.solarGlobe.position.set(27, 10.2, -29);
    this.solarGlobe.castShadow = true;
    this.root.add(this.solarGlobe);
    this.addSolid(5.2, 2.4, 5.2, 27, 0.2, -29, this.matDarkNeutral, 0.25, false);

    this.solarRingMat = this.zMat(z, {
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.48,
      roughness: 0.3,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.35, 10, 48), this.solarRingMat);
    ring.position.copy(this.solarGlobe.position);
    ring.rotation.set(Math.PI * 0.38, 0.35, 0.2);
    this.root.add(ring);

    this.addPalmTree(z, -12, 0, 22, matTrunk, matLeaf);
    this.addPalmTree(z, 15, 0, 22, matTrunk, matLeaf);
    this.addPalmTree(z, -30, 0, -24, matTrunk, matLeaf);
    this.addPalmTree(z, 32, 0, 16, matTrunk, matLeaf);
    this.addPalmTree(z, 12, 0, -34, matTrunk, matLeaf);
    this.addFlag(13, 0, 14, matCheck);
    this.addFlag(-13, 0, -20, matCheckTeal);
    this.addFlag(33, 0.2, -21, matCheck);
  }

  private createRubberDuckMesh(): THREE.Group {
    const g = new THREE.Group();
    const matYellow = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.16,
      roughness: 0.35,
    });
    const matBeak = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const matEye = new THREE.MeshBasicMaterial({ color: 0x0f172a });

    // Plump duck body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.78, 1.38), matYellow);
    body.position.y = 0.48;
    body.castShadow = true;
    g.add(body);
    // Tail tuft
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.4), matYellow);
    tail.position.set(0, 0.78, 0.72);
    tail.rotation.x = 0.45;
    g.add(tail);
    // Roundish blocky head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.76, 0.84), matYellow);
    head.position.set(0, 1.12, -0.45);
    head.castShadow = true;
    g.add(head);
    // Orange duck bill
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.44), matBeak);
    bill.position.set(0, 1.02, -0.96);
    g.add(bill);
    // Eyes
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), matEye);
    eyeL.position.set(-0.3, 1.24, -0.85);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.3;
    g.add(eyeL, eyeR);
    // Wings
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.44, 0.76), matYellow);
    wingL.position.set(-0.62, 0.56, 0.05);
    const wingR = wingL.clone();
    wingR.position.x = 0.62;
    g.add(wingL, wingR);

    return g;
  }

  private spawnRunawayDucks() {
    for (const d of this.ducks) this.root.remove(d.mesh);
    this.ducks = [];
    const startPositions: Array<[number, number]> = [
      [-9.5, -9],
      [9.5, -5],
      [-7.5, 4.5],
      [8.5, -21],
    ];
    startPositions.forEach(([x, z], idx) => {
      const mesh = this.createRubberDuckMesh();
      mesh.position.set(x, 0, z);
      this.root.add(mesh);
      this.ducks.push({
        mesh,
        x,
        z,
        vx: 0,
        vz: 0,
        rescued: false,
        orbitAngle: (idx * Math.PI) / 2,
        quackCooldown: 0,
        waddlePhase: idx * 1.4,
      });
    });
  }

  /** DISTRICT 2: HARBOUR PIER + INTERACTIVE CRANE CRATE SMASH SET-PIECE */
  private buildDistrict2HarbourPier() {
    const z = 1;
    const matTimber = this.zMat(z, { map: this.texTimber, color: 0xffffff, roughness: 0.85 });
    const matCream = this.zMat(z, { color: 0xf4efe6, roughness: 0.8 });
    const matCoral = this.zMat(z, { color: 0xef6a5b, roughness: 0.65 });
    const matBlue = this.zMat(z, { color: 0x2563eb, roughness: 0.6 });
    const matTeal = this.zMat(z, { color: 0x2eb8a6, roughness: 0.65 });
    const matAmber = this.zMat(z, { color: 0xf59e0b, roughness: 0.65 });
    const matCheck = this.zMat(z, { map: this.texCheckered, color: 0xffffff, roughness: 0.7 });
    const matCheckTeal = this.zMat(z, { map: this.texCheckeredTeal, color: 0xffffff, roughness: 0.7 });
    const matStripeCoral = this.zMat(z, { map: this.texStripeCoral, color: 0xffffff, roughness: 0.75 });
    const matLeaf = this.zMat(z, { color: 0x2e9e4f, roughness: 0.78 });
    const matTrunk = this.zMat(z, { color: 0x9c6644, roughness: 0.9 });

    this.addSolid(58, 3.0, 66, 67, -3.0, -5, matTimber, 0.16, true);
    for (let bz = -34; bz <= 24; bz += 10) {
      this.addSolid(1.1, 1.0, 1.1, 95, 0, bz, matAmber, 0.28, true);
    }

    // Climbable Shipping Container Parkour
    this.addSolid(6.5, 3.2, 13, 54, 0, -14, matCoral, 0.28, true);
    this.addSolid(6.5, 3.2, 13, 66, 0, -14, matBlue, 0.28, true);
    this.addSolid(13, 3.2, 6.5, 62, 0, 8, matTeal, 0.28, true);
    this.addSolid(6.5, 3.2, 12, 82, 0, -4, matAmber, 0.28, true);
    this.addSolid(6.5, 3.2, 11, 66, 3.2, -15, matAmber, 0.28, true);

    this.addRamp(54, -3.5, 4.2, 8.0, 0, 3.2, 'north', matCheck);
    this.addSolid(6.5, 0.4, 4.0, 60, 2.8, -14, matCream, 0.25, true);
    this.addRamp(60, -21, 3.8, 7.5, 3.2, 6.4, 'east', matCheckTeal);
    this.addRamp(51.5, 8, 4.4, 8.0, 0, 3.2, 'east', matCheck);
    this.addRamp(82, 6.0, 4.4, 8.0, 0, 3.2, 'north', matCheckTeal);

    // === SET-PIECE 2: ANIMATED PORT CRANE + RED SWITCH + HANGING GOLDEN MYSTERY CRATE ===
    // Crane Tower
    this.addSolid(2.6, 24, 2.6, 88, 0, -26, matCream, 0.25, false);

    // Pivoting Crane Boom Group anchored at top of tower (88, 22, -26)
    this.craneBoomGroup = new THREE.Group();
    this.craneBoomGroup.position.set(88, 22, -26);
    const boomBar = new THREE.Mesh(new THREE.BoxGeometry(24, 2.0, 2.2), matAmber);
    boomBar.position.set(-10, 0, 0);
    boomBar.castShadow = true;
    this.craneBoomGroup.add(boomBar);

    const trolley = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 2.8), this.matDarkNeutral);
    trolley.position.set(-16, -1.6, 0);
    this.craneBoomGroup.add(trolley);

    // Steel hanging cable
    this.craneCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.1, 9.5, 6),
      this.matDarkNeutral
    );
    this.craneCable.position.set(-16, -6.5, 0);
    this.craneBoomGroup.add(this.craneCable);
    this.root.add(this.craneBoomGroup);

    // Giant Glowing Golden Mystery Crate suspended over pier!
    this.mysteryCrate = new THREE.Group();
    const crateBox = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.2, 3.2),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.42,
        roughness: 0.3,
      })
    );
    crateBox.castShadow = true;
    const crateEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.22, 3.22, 3.22)),
      new THREE.LineBasicMaterial({ color: 0x0f172a })
    );
    this.mysteryCrate.add(crateBox, crateEdges);
    this.mysteryCrate.position.set(72, 10.5, -26);
    this.root.add(this.mysteryCrate);

    // Big Pulsing RED CRANE BUTTON atop highest Amber container (66, 6.4, -15)
    const switchBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.7, 0.28, 20),
      this.matDarkNeutral
    );
    switchBase.position.set(66, 6.54, -15);
    this.root.add(switchBase);

    this.craneSwitchMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.15, 0.45, 20),
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    this.craneSwitchMesh.position.set(66, 6.82, -15);
    this.root.add(this.craneSwitchMesh);

    this.craneBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 1.1, 8.5, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.32, side: THREE.DoubleSide })
    );
    this.craneBeacon.position.set(66, 10.8, -15);
    this.root.add(this.craneBeacon);

    const hb = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 3.2, 7.8),
      new THREE.MeshStandardMaterial({
        map: createBillboardTexture('HARBOUR PIER', 'HIT CRANE SWITCH!', '#f59e0b'),
        roughness: 0.45,
      })
    );
    hb.position.set(50.6, 2.0, -14);
    this.root.add(hb);

    this.addFlag(46, 0, 18, matStripeCoral);
    this.addFlag(92, 0, 18, matCheck);
    this.addPalmTree(z, 44, 0, -28, matTrunk, matLeaf);
  }

  /** DISTRICT 3: BOTANICAL CANYON + SECRET WALK-IN WATERFALL CAVE & SPROUTING LOTUS BLOOMS */
  private buildDistrict3BotanicalCanyon() {
    const z = 2;
    const matStone = this.zMat(z, { map: this.texBotanical, color: 0xffffff, roughness: 0.8 });
    const matWarm = this.zMat(z, { color: 0xe6dfd3, roughness: 0.84 });
    const matCream = this.zMat(z, { color: 0xf4efe6, roughness: 0.8 });
    const matCheckTeal = this.zMat(z, { map: this.texCheckeredTeal, color: 0xffffff, roughness: 0.7 });
    const matLeaf = this.zMat(z, { color: 0x2e9e4f, roughness: 0.78 });
    const matTrunk = this.zMat(z, { color: 0x9c6644, roughness: 0.9 });
    const matPool = this.zMat(z, {
      color: 0x2dd4bf,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.3,
      roughness: 0.16,
    });
    const matGlass = this.zMat(z, {
      color: 0x67e8f9,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.18,
      roughness: 0.14,
      transparent: true,
      opacity: 0.46,
    });

    // Main lower garden deck
    this.addSolid(58, 3.0, 74, -67, -3.0, -9, matStone, 0.16, true);
    // Stepped Upper Cliff Terrace (y = 3.2) extending deep west to floor the Secret Cave (-103..-75)!
    this.addSolid(28, 3.2, 54, -89, 0, -12, matWarm, 0.22, true);
    this.addRamp(-71, 8, 5.5, 8.5, 0, 3.2, 'west', matCheckTeal);
    this.addRamp(-71, -28, 5.5, 8.5, 0, 3.2, 'west', matCheckTeal);

    // === SET-PIECE 3: SECRET WALK-THROUGH WATERFALL CAVE (North Waterfall at z = -24) ===
    // Cave ceiling & side walls framing a hollow walk-in secret grotto (x: -102..-89, z: -29..-19)
    this.addSolid(14, 2.5, 14, -96, 10.5, -24, matCream, 0.18, false); // Cave roof
    this.addSolid(14, 7.5, 2.5, -96, 3.2, -31, matCream, 0.18, false); // Cave north wall
    this.addSolid(14, 7.5, 2.5, -96, 3.2, -17, matCream, 0.18, false); // Cave south wall
    this.addSolid(2.5, 7.5, 16, -103, 3.2, -24, matCream, 0.18, false); // Cave back wall

    // Translucent walk-through Waterfall Curtain (NO solid collider!)
    const wfMatNorth = this.zMat(z, {
      color: 0x38e8d8,
      emissive: 0x06b6d4,
      emissiveIntensity: 0.42,
      roughness: 0.16,
      transparent: true,
      opacity: 0.72,
    });
    this.northWaterfallCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.6, 10.6, 10.5), wfMatNorth);
    this.northWaterfallCurtain.position.set(-89.3, 8.5, -24);
    this.root.add(this.northWaterfallCurtain);

    // Mysterious glowing Ancient Bloom Core Crystal hidden INSIDE the Secret Cave!
    this.bloomCoreMesh = new THREE.Group();
    const coreGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(1.15, 0),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.85,
        roughness: 0.15,
      })
    );
    const coreRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.12, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    this.bloomCoreMesh.add(coreGem, coreRing);
    this.bloomCoreMesh.position.copy(this.bloomCorePos);
    this.root.add(this.bloomCoreMesh);

    // South solid cliff waterfall
    this.addSolid(6, 13, 12, -93, 3.2, -2, matCream, 0.2, false);
    this.southWaterfall = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 12.6, 5.4),
      this.zMat(z, {
        color: 0x38e8d8,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.4,
        roughness: 0.18,
      })
    );
    this.southWaterfall.position.set(-89.7, 9.2, -2);
    this.root.add(this.southWaterfall);

    for (const wz of [-24, -2]) {
      const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.22, 10), matPool);
      pool.position.set(-83, 3.25, wz);
      this.root.add(pool);
    }

    // Two Walk-In Glass Greenhouses
    for (const [gx, gz] of [
      [-55, -26],
      [-56, 10],
    ]) {
      this.addSolid(2.0, 1.1, 10, gx - 5.5, 0, gz, matCream, 0.22, true);
      this.addSolid(2.0, 1.1, 10, gx + 5.5, 0, gz, matCream, 0.22, true);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(6.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        matGlass
      );
      dome.position.set(gx, 0.5, gz);
      this.root.add(dome);
      this.addIvy(gx - 5.2, 1.5, gz - 3, matLeaf, 0.9);
      this.addIvy(gx + 5.2, 1.5, gz + 3, matLeaf, 0.9);
    }

    // Vine-draped Stone Viaduct Arch
    this.addSolid(1.8, 8.8, 1.8, -42, 0, -14, matCream, 0.24, false);
    this.addSolid(1.8, 8.8, 1.8, -42, 0, 2, matCream, 0.24, false);
    this.addSolid(2.2, 1.5, 18.2, -42, 8.6, -6, matCream, 0.24, true);
    for (let vz = -13; vz <= 1; vz += 2.8) this.addIvy(-42, 8.3, vz, matLeaf, 0.85);

    // Subtle hint sign near cliff ramp
    const bSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 2.8, 7.0),
      new THREE.MeshStandardMaterial({
        map: createBillboardTexture('SECRET CAVE', 'WALK INTO WATERFALL', '#10b981'),
        roughness: 0.45,
      })
    );
    bSign.position.set(-76, 4.8, -14);
    this.root.add(bSign);

    // Giant Stylized Solarpunk Lotus Flowers (hidden at scale 0 until Botanical Canyon awakens!)
    this.createGiantLotusFlowers();

    this.addPalmTree(z, -46, 0, 20, matTrunk, matLeaf);
    this.addPalmTree(z, -64, 0, -40, matTrunk, matLeaf);
    this.addPalmTree(z, -78, 3.2, -13, matTrunk, matLeaf);
    this.addPalmTree(z, -79, 3.2, 12, matTrunk, matLeaf);
  }

  private createGiantLotusFlowers() {
    const petalColors = [0xf472b6, 0xfbbf24, 0x34d399, 0x38bdf8, 0xc084fc];
    const spots: Array<[number, number, number]> = [
      [-55, 0, -26],
      [-56, 0, 10],
      [-48, 0, -18],
      [-64, 0, -4],
      [-64, 0, 16],
      [-48, 0, 12],
      [-78, 3.2, -24],
      [-78, 3.2, -4],
      [-80, 3.2, 6],
      [-80, 3.2, -32],
    ];
    spots.forEach(([fx, fy, fz], idx) => {
      const flower = new THREE.Group();
      flower.position.set(fx, fy, fz);
      const pMat = new THREE.MeshStandardMaterial({
        color: petalColors[idx % petalColors.length],
        emissive: petalColors[idx % petalColors.length],
        emissiveIntensity: 0.25,
        roughness: 0.35,
      });
      const center = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfbbf24, emissiveIntensity: 0.45 })
      );
      center.position.y = 0.65;
      flower.add(center);
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.4, 4), pMat);
        const a = (i * Math.PI * 2) / 6;
        p.position.set(Math.cos(a) * 0.72, 0.55, Math.sin(a) * 0.72);
        p.rotation.z = -Math.cos(a) * 0.9;
        p.rotation.x = Math.sin(a) * 0.9;
        flower.add(p);
      }
      flower.scale.setScalar(0.001);
      this.root.add(flower);
      this.giantFlowers.push(flower);
    });
  }

  /** DISTRICT 4: GOLDEN SUNSET DOME + SPIRE PARTY IGNITION PAD & LIVE FIREWORKS */
  private buildDistrict4SunsetDome() {
    const z = 3;
    const matSunset = this.zMat(z, { map: this.texSunset, color: 0xffffff, roughness: 0.74 });
    const matCream = this.zMat(z, { color: 0xf4efe6, roughness: 0.8 });
    const matCheck = this.zMat(z, { map: this.texCheckered, color: 0xffffff, roughness: 0.7 });
    const matCheckTeal = this.zMat(z, { map: this.texCheckeredTeal, color: 0xffffff, roughness: 0.7 });
    const matSpireTop = this.zMat(z, {
      color: 0xfb7185,
      emissive: 0xf43f5e,
      emissiveIntensity: 0.38,
      roughness: 0.35,
    });

    this.addSolid(88, 3.0, 70, 0, -3.0, -77, matSunset, 0.16, true);

    // 3 Soaring Overhead Neon Light Arches (ignite vividly on awakening!)
    for (const az of [-48, -64, -80]) {
      const archMat = this.zMat(z, {
        color: 0xfb7185,
        emissive: 0xf43f5e,
        emissiveIntensity: 0.72,
        roughness: 0.25,
      });
      const arc = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.48, 10, 32, Math.PI), archMat);
      arc.position.set(0, 0.2, az);
      this.root.add(arc);
      this.sunsetArches.push(archMat);
    }

    // Concentric Climbable 3-Tier Sunset Spire
    this.addSolid(26, 2.0, 22, 0, 0, -84, matCream, 0.24, true);
    this.addRamp(0, -69, 7.0, 8.0, 0, 2.0, 'north', matCheck);
    this.addRamp(17, -84, 6.0, 8.0, 0, 2.0, 'west', matCheckTeal);
    this.addRamp(-17, -84, 6.0, 8.0, 0, 2.0, 'east', matCheckTeal);

    this.addSolid(14, 2.2, 12, 0, 2.0, -86, this.matDarkNeutral, 0.26, true);
    this.addRamp(0, -76.5, 5.2, 7.0, 2.0, 4.2, 'north', matCheck);

    this.addSolid(7.5, 2.2, 7.5, 0, 4.2, -90, matSpireTop, 0.28, true);
    this.addRamp(-6.5, -88, 3.6, 5.8, 4.2, 6.4, 'east', matCheckTeal);

    // === SET-PIECE 4: SPIRE PARTY IGNITION PAD (0, 6.4, -90) ===
    this.partyPadMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(1.7, 1.9, 0.35, 24),
      new THREE.MeshStandardMaterial({
        color: 0xec4899,
        emissive: 0xec4899,
        emissiveIntensity: 0.75,
        roughness: 0.22,
      })
    );
    this.partyPadMesh.position.set(0, 6.58, -90);
    this.root.add(this.partyPadMesh);

    this.partyBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.25, 1.4, 14, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
    );
    this.partyBeam.position.set(0, 13.5, -90);
    this.root.add(this.partyBeam);

    // Flanking Neon Festival Pylons
    for (const [px, pz, hex] of [
      [-28, -56, 0x22d3ee],
      [28, -56, 0xfb7185],
      [-32, -96, 0xfb7185],
      [32, -96, 0x22d3ee],
    ] as Array<[number, number, number]>) {
      this.addSolid(3.0, 10.5, 3.0, px, 0, pz, this.matDarkNeutral, 0.28, true);
      const bMat = this.zMat(z, { color: hex, emissive: hex, emissiveIntensity: 0.75, roughness: 0.2 });
      const band = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.5, 3.25), bMat);
      band.position.set(px, 7.4, pz);
      this.root.add(band);
      this.sunsetPylonBands.push(bMat);
    }

    const sb = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 3.4, 0.4),
      new THREE.MeshStandardMaterial({
        map: createBillboardTexture('SUNSET DOME', 'IGNITE THE SPIRE!', '#ec4899'),
        roughness: 0.4,
      })
    );
    sb.position.set(-24, 3.2, -46);
    this.root.add(sb);
  }

  private buildScenicSurroundings() {
    // Offshore Giant Wind Turbines (start stationary; spin vigorously once Harbour Pier awakens!)
    for (const [tx, tz] of [
      [126, -65],
      [142, -18],
      [130, 32],
      [88, -95],
      [56, -138],
      [-55, -136],
    ]) {
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, -2.6, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.05, 36, 8), this.matCreamNeutral);
      pole.position.y = 18;
      tGroup.add(pole);
      const hub = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 8), this.matCreamNeutral);
      hub.position.set(0, 36, 0.65);
      tGroup.add(hub);
      const rotor = new THREE.Group();
      rotor.position.set(0, 36, 1.15);
      for (let b = 0; b < 3; b++) {
        const bh = new THREE.Group();
        bh.rotation.z = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.72, 13.5, 0.22), this.matCreamNeutral);
        blade.position.y = 6.75;
        bh.add(blade);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.2, 0.25), this.matCoralNeutral);
        tip.position.y = 12.5;
        bh.add(tip);
        rotor.add(bh);
      }
      tGroup.add(rotor);
      this.turbineRotors.push(rotor);
      this.root.add(tGroup);
    }

    for (const [sx, sz] of [
      [112, -32],
      [118, 12],
      [62, 52],
      [-20, 58],
      [62, -72],
      [-64, -76],
    ]) {
      const boat = new THREE.Group();
      boat.position.set(sx, -2.35, sz);
      boat.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.15), this.matCreamNeutral));
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.8, 3), this.matCreamNeutral);
      sail.position.y = 2.1;
      boat.add(sail);
      this.root.add(boat);
      this.sailboats.push(boat);
    }

    const cityMat = new THREE.MeshStandardMaterial({ color: 0xc2d8e8, roughness: 0.9 });
    for (const [bx, by, bz, bw, bh, bd] of [
      [-136, 26, -64, 20, 58, 20],
      [-124, 20, -108, 16, 46, 16],
      [-142, 32, -14, 22, 68, 22],
      [-118, 18, 42, 18, 40, 18],
    ]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), cityMat);
      m.position.set(bx, by, bz);
      this.root.add(m);
    }

    // Elevated Coastal Monorail (parked until Sunlit Plaza awakens!)
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 260), this.matCreamNeutral);
    beam.position.set(-106, 20, -24);
    this.root.add(beam);
    for (let pz = 80; pz >= -140; pz -= 36) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(2.2, 24, 2.2), this.matCreamNeutral);
      pil.position.set(-106, 8, pz);
      this.root.add(pil);
    }
    this.monorailTrain = new THREE.Group();
    this.monorailTrain.position.set(-106, 22.2, -30);
    for (let c = 0; c < 3; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 9.6), this.matCreamNeutral);
      car.position.z = c * 10.6;
      car.add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.85, 7.6), this.matBlueNeutral));
      this.monorailTrain.add(car);
    }
    this.root.add(this.monorailTrain);
  }

  /** Trigger a dramatic expanding 3D color-revival shockwave dome + ring! */
  public awakenDistrict(zoneIdx: number, originX: number, originY: number, originZ: number): boolean {
    if (this.awakenedZones.has(zoneIdx)) return false;
    this.awakenedZones.add(zoneIdx);

    const col = ZONES[zoneIdx]?.shockwaveColor ?? 0x2eb8a6;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 16),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    dome.position.set(originX, originY, originZ);
    this.root.add(dome);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.08, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(originX, originY + 0.4, originZ);
    this.root.add(ring);

    this.shockwaves.push({ dome, ring, radius: 1, maxRadius: 96, age: 0 });
    return true;
  }

  /** Awaken all districts instantly (for photo/preview toggle) */
  public awakenAllInstantly() {
    for (let z = 0; z < 4; z++) {
      this.awakenedZones.add(z);
      this.zoneBlend[z] = 1;
      for (const entry of this.zoneMats[z]) {
        entry.mat.color.copy(entry.vividColor);
        entry.mat.emissive.copy(entry.vividEmissive);
        entry.mat.emissiveIntensity = entry.vividEmissiveIntensity;
      }
    }
    this.fountainJet.scale.y = 1;
    this.giantFlowers.forEach((f) => f.scale.setScalar(1));
    this.partyBeam.visible = false;
  }

  /** Reset entire park back to Dormant state + reset all 4 set-pieces! */
  public resetAllWorldEvents() {
    this.awakenedZones.clear();
    this.zoneBlend = [0, 0, 0, 0];
    for (let z = 0; z < 4; z++) {
      for (const entry of this.zoneMats[z]) {
        entry.mat.color.copy(entry.dormantColor);
        entry.mat.emissive.setHex(0x000000);
        entry.mat.emissiveIntensity = 0;
      }
    }
    // Reset Ducks & Fountain
    this.spawnRunawayDucks();
    this.fountainJet.scale.set(1, 0.01, 1);

    // Reset Harbour Crane & Crate
    this.craneState = 'idle';
    this.craneTimer = 0;
    this.craneBoomGroup.rotation.y = 0;
    this.craneCable.visible = true;
    this.mysteryCrate.visible = true;
    this.mysteryCrate.position.set(72, 10.5, -26);
    this.mysteryCrate.rotation.set(0, 0, 0);
    this.craneSwitchMesh.position.y = 6.82;
    this.craneBeacon.visible = true;

    // Reset Botanical Bloom Core & Lotus Flowers
    this.bloomCoreCollected = false;
    this.bloomCoreMesh.visible = true;
    this.giantFlowers.forEach((f) => f.scale.setScalar(0.001));

    // Reset Sunset Party Beam
    this.partyBeam.visible = true;
  }

  /** Dynamically spawn extra collectible gems (e.g. when the Harbour Crane smashes the Mystery Crate!) */
  public spawnDynamicGems(centerX: number, y: number, centerZ: number, count: number, zoneIdx: number) {
    let nextId = this.collectibles.length + 1000;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const r = 2.4 + (i % 2) * 2.2;
      const gx = centerX + Math.cos(a) * r;
      const gz = centerZ + Math.sin(a) * r;
      const kind: CollectibleKind = i % 2 === 0 ? 'gem' : 'coin';
      const mesh = this.collectibleFactory.createMesh(kind);
      mesh.position.set(gx, y, gz);
      this.collectiblesGroup.add(mesh);
      this.collectibles.push({
        id: nextId++,
        mesh,
        kind,
        collected: false,
        baseX: gx,
        baseY: y,
        baseZ: gz,
        spinSpeed: 2.8,
        zoneIdx,
      });
    }
  }

  /** Per-frame update of all 4 district interactive set-pieces + color revival shockwaves */
  public updateSetPieces(
    dt: number,
    elapsed: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    cb: SetPieceCallbacks
  ) {
    // 1. SUNLIT PLAZA: Runaway Ducks Herding Logic
    let rescuedCount = 0;
    for (const d of this.ducks) {
      d.quackCooldown = Math.max(0, d.quackCooldown - dt);
      if (d.rescued) {
        rescuedCount++;
        d.orbitAngle += dt * 0.95;
        d.x = this.duckPoolCenter.x + Math.cos(d.orbitAngle) * 2.6;
        d.z = this.duckPoolCenter.z + Math.sin(d.orbitAngle) * 2.6;
        d.mesh.position.set(d.x, 0.25 + Math.sin(elapsed * 4 + d.orbitAngle) * 0.08, d.z);
        d.mesh.rotation.y = -d.orbitAngle;
        continue;
      }

      const dxP = d.x - playerX;
      const dzP = d.z - playerZ;
      const distPlayer = Math.hypot(dxP, dzP);

      // Duck panics and runs away from player!
      if (distPlayer < 6.8 && playerY < 2.2) {
        const inv = 1 / Math.max(0.1, distPlayer);
        let pushX = dxP * inv;
        let pushZ = dzP * inv;

        // Gentle herding assist: when close to pool, slightly bias duck toward pool so herding feels snappy & fun!
        const toPoolX = this.duckPoolCenter.x - d.x;
        const toPoolZ = this.duckPoolCenter.z - d.z;
        const distPool = Math.hypot(toPoolX, toPoolZ);
        if (distPool < 16) {
          pushX = pushX * 0.72 + (toPoolX / Math.max(0.1, distPool)) * 0.42;
          pushZ = pushZ * 0.72 + (toPoolZ / Math.max(0.1, distPool)) * 0.42;
        }

        const fleeSpeed = 7.2;
        d.vx = THREE.MathUtils.lerp(d.vx, pushX * fleeSpeed, dt * 8);
        d.vz = THREE.MathUtils.lerp(d.vz, pushZ * fleeSpeed, dt * 8);

        if (d.quackCooldown <= 0 && distPlayer < 5.0) {
          d.quackCooldown = 1.6;
          cb.onQuack();
        }
      } else {
        d.vx = THREE.MathUtils.lerp(d.vx, 0, dt * 5);
        d.vz = THREE.MathUtils.lerp(d.vz, 0, dt * 5);
      }

      d.x = THREE.MathUtils.clamp(d.x + d.vx * dt, -14, 13);
      d.z = THREE.MathUtils.clamp(d.z + d.vz * dt, -26, 8);
      const spd = Math.hypot(d.vx, d.vz);
      if (spd > 0.3) {
        d.waddlePhase += dt * 15;
        d.mesh.rotation.y = Math.atan2(-d.vx, -d.vz);
        d.mesh.rotation.z = Math.sin(d.waddlePhase) * 0.16;
        d.mesh.position.set(d.x, Math.abs(Math.sin(d.waddlePhase)) * 0.25, d.z);
      } else {
        d.mesh.rotation.z = THREE.MathUtils.lerp(d.mesh.rotation.z, 0, dt * 8);
        d.mesh.position.set(d.x, Math.sin(elapsed * 3 + d.orbitAngle) * 0.04, d.z);
      }

      // Check splash into central Fountain Pool!
      const distPoolNow = Math.hypot(d.x - this.duckPoolCenter.x, d.z - this.duckPoolCenter.z);
      if (distPoolNow < 4.9) {
        d.rescued = true;
        rescuedCount++;
        cb.onSplash();
        cb.onDuckRescued(rescuedCount, this.ducks.length);
        if (rescuedCount >= this.ducks.length) {
          if (this.awakenDistrict(0, this.duckPoolCenter.x, 1.0, this.duckPoolCenter.z)) {
            cb.onDistrictAwaken(0, this.duckPoolCenter.x, 1.0, this.duckPoolCenter.z);
            cb.onSpawnBonusGems(this.duckPoolCenter.x, 1.4, this.duckPoolCenter.z, 6);
          }
        }
      }
    }

    // Erupt Plaza Fountain jet once awakened!
    if (this.awakenedZones.has(0)) {
      this.fountainJet.scale.y = THREE.MathUtils.lerp(this.fountainJet.scale.y, 1.0 + Math.sin(elapsed * 8) * 0.08, dt * 4);
    }

    // 2. HARBOUR PIER: Crane Button & Crate Drop Animation
    if (this.craneState === 'idle') {
      this.craneBeacon.rotation.y += dt * 1.2;
      const distSwitch = Math.hypot(playerX - this.craneSwitchPos.x, playerZ - this.craneSwitchPos.z);
      if (distSwitch < 1.85 && Math.abs(playerY - this.craneSwitchPos.y) < 1.1) {
        this.craneState = 'swinging';
        this.craneTimer = 0;
        this.craneSwitchMesh.position.y = 6.62;
        this.craneBeacon.visible = false;
        cb.onCraneStart();
      }
    } else if (this.craneState === 'swinging') {
      this.craneTimer += dt;
      const t = Math.min(1, this.craneTimer / 0.85);
      // Swing crane boom south over open timber pier toward (74, y, -16)
      this.craneBoomGroup.rotation.y = t * 0.65;
      const angle = this.craneBoomGroup.rotation.y;
      const cx = 88 - Math.cos(angle) * 16;
      const cz = -26 + Math.sin(angle) * 16;
      this.mysteryCrate.position.set(cx, 10.5, cz);
      this.mysteryCrate.rotation.y = angle;
      if (t >= 1) {
        this.craneState = 'dropping';
        this.craneTimer = 0;
        this.craneCable.visible = false;
      }
    } else if (this.craneState === 'dropping') {
      this.craneTimer += dt;
      // Accelerating dramatic fall!
      const dropY = 10.5 - 32 * this.craneTimer * this.craneTimer;
      this.mysteryCrate.position.y = Math.max(1.5, dropY);
      this.mysteryCrate.rotation.x += dt * 4;
      this.mysteryCrate.rotation.z += dt * 3;
      if (dropY <= 1.5) {
        this.craneState = 'smashed';
        const sx = this.mysteryCrate.position.x;
        const sz = this.mysteryCrate.position.z;
        this.mysteryCrate.visible = false;
        cb.onCraneSmash(sx, 1.5, sz);
        this.spawnDynamicGems(sx, 1.25, sz, 8, 1);
        if (this.awakenDistrict(1, sx, 1.5, sz)) {
          cb.onDistrictAwaken(1, sx, 1.5, sz);
        }
      }
    }

    // 3. BOTANICAL CANYON: Walk-Through Secret Waterfall Curtain & Ancient Bloom Core
    const insideWaterfall =
      Math.abs(playerX - -89.3) < 1.8 && Math.abs(playerZ - -24) < 5.5 && playerY >= 2.8;
    if (insideWaterfall && !this.wasInsideWaterfall) {
      cb.onSplash();
    }
    this.wasInsideWaterfall = insideWaterfall;

    if (!this.bloomCoreCollected) {
      this.bloomCoreMesh.rotation.y += dt * 1.8;
      this.bloomCoreMesh.position.y = this.bloomCorePos.y + Math.sin(elapsed * 3) * 0.22;
      const distCore = Math.hypot(playerX - this.bloomCorePos.x, playerZ - this.bloomCorePos.z);
      if (distCore < 2.4 && playerY >= 2.6) {
        this.bloomCoreCollected = true;
        this.bloomCoreMesh.visible = false;
        this.spawnDynamicGems(-94, 4.3, -24, 6, 2);
        if (this.awakenDistrict(2, this.bloomCorePos.x, this.bloomCorePos.y, this.bloomCorePos.z)) {
          cb.onDistrictAwaken(2, this.bloomCorePos.x, this.bloomCorePos.y, this.bloomCorePos.z);
        }
      }
    }

    // Sprout giant vibrant Solarpunk Lotus Flowers once Botanical Canyon awakens!
    if (this.awakenedZones.has(2)) {
      for (let i = 0; i < this.giantFlowers.length; i++) {
        const f = this.giantFlowers[i];
        const targetS = 1.0 + Math.sin(elapsed * 2.2 + i) * 0.06;
        f.scale.setScalar(THREE.MathUtils.lerp(f.scale.x, targetS, dt * 3.5));
        f.rotation.y += dt * 0.35;
      }
    }

    // 4. GOLDEN SUNSET DOME: Spire Party Ignition Pad!
    if (!this.awakenedZones.has(3)) {
      this.partyBeam.rotation.y += dt * 1.4;
      const distPad = Math.hypot(playerX - this.partyPadPos.x, playerZ - this.partyPadPos.z);
      if (distPad < 2.2 && Math.abs(playerY - this.partyPadPos.y) < 1.2) {
        this.partyBeam.visible = false;
        if (this.awakenDistrict(3, this.partyPadPos.x, this.partyPadPos.y + 1, this.partyPadPos.z)) {
          cb.onDistrictAwaken(3, this.partyPadPos.x, this.partyPadPos.y + 1, this.partyPadPos.z);
          cb.onSpawnBonusGems(0, 3.2, -84, 6);
        }
      }
    } else {
      // Rhythmic neon pulse across Sunset Arches & Pylons!
      const pulse = 0.65 + Math.sin(elapsed * 5.2) * 0.35;
      for (const m of this.sunsetArches) m.emissiveIntensity = pulse;
      for (const m of this.sunsetPylonBands) m.emissiveIntensity = 0.55 + Math.cos(elapsed * 5.2) * 0.35;
    }

    // Update Expanding 3D Color-Revival Shockwave Domes & Per-Zone Material Color Bloom!
    for (let z = 0; z < 4; z++) {
      const target = this.awakenedZones.has(z) ? 1 : 0;
      if (Math.abs(this.zoneBlend[z] - target) > 0.002) {
        this.zoneBlend[z] = THREE.MathUtils.lerp(this.zoneBlend[z], target, Math.min(1, dt * 1.9));
        const b = this.zoneBlend[z];
        for (const entry of this.zoneMats[z]) {
          entry.mat.color.copy(entry.dormantColor).lerp(entry.vividColor, b);
          entry.mat.emissive.setHex(0x000000).lerp(entry.vividEmissive, b);
          entry.mat.emissiveIntensity = entry.vividEmissiveIntensity * b;
        }
      }
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      sw.radius += dt * 52;
      sw.dome.scale.setScalar(sw.radius);
      sw.ring.scale.setScalar(sw.radius * 1.05);
      const fade = Math.max(0, 1 - sw.radius / sw.maxRadius);
      (sw.dome.material as THREE.MeshBasicMaterial).opacity = fade * 0.42;
      (sw.ring.material as THREE.MeshBasicMaterial).opacity = fade * 0.9;
      if (sw.radius >= sw.maxRadius) {
        this.root.remove(sw.dome);
        this.root.remove(sw.ring);
        this.shockwaves.splice(i, 1);
      }
    }
  }

  public getRescuedDuckCount(): number {
    return this.ducks.filter((d) => d.rescued).length;
  }

  public getQuestMarkerPos(zoneIdx: number): { x: number; z: number } | null {
    if (this.awakenedZones.has(zoneIdx)) return null;
    if (zoneIdx === 0) return { x: this.duckPoolCenter.x, z: this.duckPoolCenter.z };
    if (zoneIdx === 1) return { x: this.craneSwitchPos.x, z: this.craneSwitchPos.z };
    if (zoneIdx === 2) return { x: this.bloomCorePos.x, z: this.bloomCorePos.z };
    return { x: this.partyPadPos.x, z: this.partyPadPos.z };
  }

  private defineCollectibleSpots() {
    this.collectibleSpots = [
      // === SUNLIT PLAZA ===
      { x: 0, y: 1.8, z: 10, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: 0, y: 1.0, z: 4, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: 20, y: 3.4, z: -2, kind: 'gem', tier: 1, zoneIdx: 0 },
      { x: 20, y: 3.4, z: 2, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: 20, y: 3.4, z: -6, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: 29, y: 1.1, z: 24, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: -30, y: 1.1, z: 25, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: -22, y: 5.4, z: -4, kind: 'letter', letter: 'R', tier: 1, zoneIdx: 0 },
      { x: -22, y: 5.2, z: 3, kind: 'gem', tier: 2, zoneIdx: 0 },
      { x: -26, y: 5.2, z: -6, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: -18, y: 5.2, z: 5, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: 19, y: 1.4, z: -28, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: 33, y: 1.4, z: -28, kind: 'gem', tier: 1, zoneIdx: 0 },
      { x: 27, y: 1.4, z: -20, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: 27, y: 1.4, z: -36, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: -10, y: 1.2, z: -26, kind: 'magnet', tier: 1, zoneIdx: 0 },
      { x: 14, y: 1.2, z: 18, kind: 'boots', tier: 2, zoneIdx: 0 },
      { x: -33, y: 1.1, z: -28, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: -6, y: 3.1, z: 23, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: 6, y: 3.1, z: 23, kind: 'coin', tier: 4, zoneIdx: 0 },
      { x: -12, y: 1.1, z: 8, kind: 'coin', tier: 4, zoneIdx: 0 },

      // === HARBOUR PIER ===
      { x: 46, y: 1.1, z: 0, kind: 'coin', tier: 1, zoneIdx: 1 },
      { x: 54, y: 4.2, z: -14, kind: 'coin', tier: 1, zoneIdx: 1 },
      { x: 60, y: 4.2, z: -14, kind: 'coin', tier: 2, zoneIdx: 1 },
      { x: 66, y: 7.5, z: -18, kind: 'letter', letter: 'U', tier: 1, zoneIdx: 1 },
      { x: 62, y: 4.2, z: 8, kind: 'gem', tier: 1, zoneIdx: 1 },
      { x: 82, y: 4.2, z: -4, kind: 'gem', tier: 2, zoneIdx: 1 },
      { x: 92, y: 1.1, z: 22, kind: 'coin', tier: 1, zoneIdx: 1 },
      { x: 92, y: 1.1, z: -32, kind: 'gem', tier: 2, zoneIdx: 1 },
      { x: 74, y: 1.1, z: -26, kind: 'coin', tier: 2, zoneIdx: 1 },
      { x: 46, y: 1.1, z: 22, kind: 'coin', tier: 3, zoneIdx: 1 },
      { x: 75, y: 1.1, z: 18, kind: 'boots', tier: 1, zoneIdx: 1 },
      { x: 58, y: 1.1, z: -30, kind: 'coin', tier: 3, zoneIdx: 1 },
      { x: 88, y: 1.1, z: 4, kind: 'coin', tier: 3, zoneIdx: 1 },
      { x: 68, y: 1.1, z: -2, kind: 'coin', tier: 4, zoneIdx: 1 },
      { x: 82, y: 4.2, z: -8, kind: 'coin', tier: 4, zoneIdx: 1 },

      // === BOTANICAL CANYON ===
      { x: -46, y: 1.1, z: -6, kind: 'coin', tier: 1, zoneIdx: 2 },
      { x: -55, y: 1.2, z: -26, kind: 'gem', tier: 1, zoneIdx: 2 },
      { x: -56, y: 1.2, z: 10, kind: 'gem', tier: 1, zoneIdx: 2 },
      { x: -55, y: 1.1, z: -22, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -56, y: 1.1, z: 14, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -97, y: 4.4, z: -21, kind: 'letter', letter: 'S', tier: 1, zoneIdx: 2 }, // Inside Secret Waterfall Cave!
      { x: -83, y: 4.3, z: -2, kind: 'gem', tier: 1, zoneIdx: 2 },
      { x: -82, y: 4.3, z: -13, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -82, y: 4.3, z: 12, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -64, y: 1.1, z: -40, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -68, y: 1.1, z: 22, kind: 'magnet', tier: 2, zoneIdx: 2 },
      { x: -45, y: 1.1, z: -38, kind: 'coin', tier: 3, zoneIdx: 2 },
      { x: -72, y: 1.1, z: -12, kind: 'coin', tier: 3, zoneIdx: 2 },
      { x: -80, y: 4.3, z: -34, kind: 'coin', tier: 3, zoneIdx: 2 },
      { x: -50, y: 1.1, z: 22, kind: 'coin', tier: 4, zoneIdx: 2 },

      // === GOLDEN SUNSET DOME ===
      { x: 0, y: 1.1, z: -52, kind: 'coin', tier: 1, zoneIdx: 3 },
      { x: 0, y: 1.1, z: -62, kind: 'coin', tier: 2, zoneIdx: 3 },
      { x: -10, y: 3.1, z: -84, kind: 'coin', tier: 1, zoneIdx: 3 },
      { x: 10, y: 3.1, z: -84, kind: 'coin', tier: 1, zoneIdx: 3 },
      { x: 0, y: 5.3, z: -82, kind: 'gem', tier: 1, zoneIdx: 3 },
      { x: 0, y: 7.7, z: -92, kind: 'letter', letter: 'H', tier: 1, zoneIdx: 3 },
      { x: -34, y: 1.1, z: -102, kind: 'gem', tier: 1, zoneIdx: 3 },
      { x: 34, y: 1.1, z: -102, kind: 'gem', tier: 2, zoneIdx: 3 },
      { x: -34, y: 1.1, z: -56, kind: 'coin', tier: 2, zoneIdx: 3 },
      { x: 34, y: 1.1, z: -56, kind: 'coin', tier: 2, zoneIdx: 3 },
      { x: 0, y: 1.1, z: -106, kind: 'boots', tier: 2, zoneIdx: 3 },
      { x: -20, y: 1.1, z: -72, kind: 'coin', tier: 3, zoneIdx: 3 },
      { x: 20, y: 1.1, z: -72, kind: 'coin', tier: 3, zoneIdx: 3 },
      { x: -22, y: 1.1, z: -104, kind: 'coin', tier: 3, zoneIdx: 3 },
      { x: 22, y: 1.1, z: -104, kind: 'coin', tier: 4, zoneIdx: 3 },
    ];
  }

  public respawnCollectibles() {
    while (this.collectiblesGroup.children.length > 0) {
      this.collectiblesGroup.remove(this.collectiblesGroup.children[0]);
    }
    this.collectibles = [];
    const cfg = this.collectibleFactory.getConfig();
    const maxTier = this.collectibleFactory.getDensityTierLimit();
    let idCounter = 1;
    for (const sp of this.collectibleSpots) {
      if (sp.tier > maxTier) continue;
      if (sp.kind === 'coin' && !cfg.enableCoins) continue;
      if (sp.kind === 'gem' && !cfg.enableGems) continue;
      if (sp.kind === 'letter' && !cfg.enableLetters) continue;
      if (sp.kind === 'magnet' && !cfg.enableMagnet) continue;
      if (sp.kind === 'boots' && !cfg.enableBoots) continue;

      const mesh = this.collectibleFactory.createMesh(sp.kind, sp.letter);
      mesh.position.set(sp.x, sp.y, sp.z);
      this.collectiblesGroup.add(mesh);
      this.collectibles.push({
        id: idCounter++,
        mesh,
        kind: sp.kind,
        letter: sp.letter,
        collected: false,
        baseX: sp.x,
        baseY: sp.y,
        baseZ: sp.z,
        spinSpeed: sp.kind === 'gem' ? 2.4 : sp.kind === 'letter' ? 1.8 : 2.0,
        zoneIdx: sp.zoneIdx,
      });
    }
  }

  public refreshCollectibleMeshesPreserveProgress() {
    const cfg = this.collectibleFactory.getConfig();
    const maxTier = this.collectibleFactory.getDensityTierLimit();
    const collectedCoords = new Set(
      this.collectibles.filter((c) => c.collected).map((c) => `${c.baseX},${c.baseY},${c.baseZ},${c.kind}`)
    );
    while (this.collectiblesGroup.children.length > 0) {
      this.collectiblesGroup.remove(this.collectiblesGroup.children[0]);
    }
    this.collectibles = [];
    let idCounter = 1;
    for (const sp of this.collectibleSpots) {
      if (sp.tier > maxTier) continue;
      if (sp.kind === 'coin' && !cfg.enableCoins) continue;
      if (sp.kind === 'gem' && !cfg.enableGems) continue;
      if (sp.kind === 'letter' && !cfg.enableLetters) continue;
      if (sp.kind === 'magnet' && !cfg.enableMagnet) continue;
      if (sp.kind === 'boots' && !cfg.enableBoots) continue;

      const key = `${sp.x},${sp.y},${sp.z},${sp.kind}`;
      const already = collectedCoords.has(key);
      const mesh = this.collectibleFactory.createMesh(sp.kind, sp.letter);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.visible = !already;
      this.collectiblesGroup.add(mesh);
      this.collectibles.push({
        id: idCounter++,
        mesh,
        kind: sp.kind,
        letter: sp.letter,
        collected: already,
        baseX: sp.x,
        baseY: sp.y,
        baseZ: sp.z,
        spinSpeed: sp.kind === 'gem' ? 2.4 : sp.kind === 'letter' ? 1.8 : 2.0,
        zoneIdx: sp.zoneIdx,
      });
    }
  }

  public updateAnimations(dt: number, elapsed: number, targetZoneIdx: number) {
    // Wind turbines stay frozen until Harbour Pier awakens!
    const turbineSpeed = this.awakenedZones.has(1) ? 1.15 : 0.03;
    for (let i = 0; i < this.turbineRotors.length; i++) {
      this.turbineRotors[i].rotation.z -= dt * (turbineSpeed + (i % 3) * 0.14 * (this.awakenedZones.has(1) ? 1 : 0));
    }

    // Giant Solar Globe spins & glows once Sunlit Plaza awakens!
    if (this.awakenedZones.has(0)) {
      this.solarGlobe.rotation.y += dt * 0.34;
      this.monorailTrain.position.z += dt * 16;
      if (this.monorailTrain.position.z > 100) this.monorailTrain.position.z = -150;
    }

    for (let i = 0; i < this.sailboats.length; i++) {
      this.sailboats[i].rotation.z = Math.sin(elapsed * 1.3 + i) * 0.08;
      this.sailboats[i].position.y = -2.35 + Math.sin(elapsed * 1.7 + i * 1.2) * 0.14;
    }

    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += Math.sin(elapsed * 0.1 + i) * dt * 0.35;
    }

    this.oceanTex.offset.y = (elapsed * (this.awakenedZones.size > 0 ? 0.05 : 0.015)) % 1;
    this.oceanTex.offset.x = (elapsed * 0.015) % 1;

    // Waterfalls surge & shimmer brightly once Botanical Canyon awakens!
    const wfBoost = this.awakenedZones.has(2) ? 0.45 + Math.sin(elapsed * 7) * 0.18 : 0.05;
    (this.northWaterfallCurtain.material as THREE.MeshStandardMaterial).emissiveIntensity = wfBoost;
    (this.southWaterfall.material as THREE.MeshStandardMaterial).emissiveIntensity = wfBoost;

    // Smooth Sky, Ocean & Cloud blend depending on whether the CURRENT district is Dormant or Awakened!
    const zTheme = ZONES[targetZoneIdx] || ZONES[0];
    const isAwake = this.awakenedZones.has(targetZoneIdx);
    const rate = Math.min(1, dt * 1.8);
    (this.skyMat.uniforms.topColor.value as THREE.Color).lerp(
      new THREE.Color(isAwake ? zTheme.skyTop : zTheme.dormantSkyTop),
      rate
    );
    (this.skyMat.uniforms.bottomColor.value as THREE.Color).lerp(
      new THREE.Color(isAwake ? zTheme.skyBottom : zTheme.dormantSkyBottom),
      rate
    );
    this.oceanMat.color.lerp(new THREE.Color(isAwake ? zTheme.oceanColor : zTheme.dormantOceanColor), rate);
    this.cloudMat.color.lerp(new THREE.Color(isAwake ? zTheme.cloudTint : 0xdbe3ec), rate);

    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * c.spinSpeed;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 3.0 + c.id * 0.7) * 0.14;
    }
  }
}
