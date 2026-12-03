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

/** Solid axis-aligned box the player can stand on top of OR collide with horizontally */
export interface SolidBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  walkableTop: boolean;
}

/** Climbable ramp connecting lowY to highY along one cardinal direction */
export interface RampSurface {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  lowY: number;
  highY: number;
  /** Direction going UP the ramp */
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

export class OpenWorldBuilder {
  public readonly root = new THREE.Group();
  public readonly collectiblesGroup = new THREE.Group();

  public solids: SolidBox[] = [];
  public ramps: RampSurface[] = [];
  public collectibles: CollectibleItem[] = [];

  private skyMat!: THREE.ShaderMaterial;
  private oceanTex!: THREE.CanvasTexture;
  private oceanMat!: THREE.MeshStandardMaterial;
  private cloudMat!: THREE.MeshStandardMaterial;
  private clouds: THREE.Group[] = [];
  private turbineRotors: THREE.Group[] = [];
  private sailboats: THREE.Group[] = [];
  private solarGlobe!: THREE.Mesh;
  private monorailTrain!: THREE.Group;
  private waterfalls: THREE.Mesh[] = [];

  private collectibleFactory: CollectibleFactory;
  private collectibleSpots: CollectibleSpot[] = [];

  // Shared graphic materials
  private matCream = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.8 });
  private matWarmStone = new THREE.MeshStandardMaterial({ color: 0xe6dfd3, roughness: 0.84 });
  private matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62 });
  private matTeal = new THREE.MeshStandardMaterial({ color: 0x2eb8a6, roughness: 0.65 });
  private matCoral = new THREE.MeshStandardMaterial({ color: 0xef6a5b, roughness: 0.65 });
  private matAmber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
  private matBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 });
  private matLeaf = new THREE.MeshStandardMaterial({ color: 0x2e9e4f, roughness: 0.78 });
  private matTrunk = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.9 });
  private matWaterPool = new THREE.MeshStandardMaterial({
    color: 0x2dd4bf,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.25,
    roughness: 0.18,
  });
  private matGlass = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.16,
    roughness: 0.14,
    transparent: true,
    opacity: 0.45,
  });
  private matNeonPink = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.62,
    roughness: 0.25,
  });
  private matNeonCyan = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });

  private matCheckered = new THREE.MeshStandardMaterial({
    map: createCheckeredTexture('#ef6a5b', '#3b3794', 2),
    roughness: 0.7,
  });
  private matCheckeredTeal = new THREE.MeshStandardMaterial({
    map: createCheckeredTexture('#2eb8a6', '#1e293b', 2),
    roughness: 0.7,
  });
  private matStripeMint = new THREE.MeshStandardMaterial({
    map: createStripeTexture('#2eb8a6', '#f7f3ea'),
    roughness: 0.75,
  });
  private matStripeCoral = new THREE.MeshStandardMaterial({
    map: createStripeTexture('#ef6a5b', '#fef3c7'),
    roughness: 0.75,
  });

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

  /** Helper: build a solid box with crisp dark cel edges and register it for physics */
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

  /** Helper: build a smooth climbable ramp mesh and register RampSurface */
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
    const dy = highY - lowY;
    const isNS = upDir === 'north' || upDir === 'south';
    const wX = isNS ? width : length;
    const wZ = isNS ? length : width;

    // Build custom wedge BufferGeometry so the ramp looks architecturally solid from every angle!
    const hw = wX / 2;
    const hd = wZ / 2;
    const y00 = upDir === 'north' || upDir === 'west' ? highY : lowY; // (-hw, -hd)
    const y10 = upDir === 'north' || upDir === 'east' ? highY : lowY; // (+hw, -hd)
    const y01 = upDir === 'south' || upDir === 'west' ? highY : lowY; // (-hw, +hd)
    const y11 = upDir === 'south' || upDir === 'east' ? highY : lowY; // (+hw, +hd)

    // 4 bottom corners & 4 top corners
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
    // Top sloped deck (facing up)
    quad(t00, t01, t11, t10);
    // North face (-Z)
    quad(b10, b00, t00, t10);
    // South face (+Z)
    quad(b01, b11, t11, t01);
    // West face (-X)
    quad(b00, b01, t01, t00);
    // East face (+X)
    quad(b11, b10, t10, t11);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
    geo.computeVertexNormals();

    // Simple planar UVs for checkered textures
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

    this.ramps.push({
      minX: x - hw,
      maxX: x + hw,
      minZ: z - hd,
      maxZ: z + hd,
      lowY,
      highY,
      upDir,
    });
  }

  private addPalmTree(x: number, y: number, z: number, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.scale.setScalar(scale);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 5.4, 7), this.matTrunk);
    trunk.position.y = 2.7;
    trunk.rotation.z = (x % 2 === 0 ? -1 : 1) * 0.08;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.78, 3.1, 4), this.matLeaf);
      frond.position.set(0, 5.2, 0);
      frond.rotation.y = (i * Math.PI * 2) / 6;
      frond.rotation.z = 1.15;
      frond.castShadow = true;
      g.add(frond);
    }
    this.root.add(g);
  }

  private addFlag(x: number, y: number, z: number, mat: THREE.Material) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 6), this.matDark);
    pole.position.set(x, y + 3.1, z);
    pole.castShadow = true;
    this.root.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.5, 1.4), mat);
    cloth.position.set(x, y + 4.7, z - 0.72);
    cloth.castShadow = true;
    this.root.add(cloth);
  }

  private addIvy(x: number, y: number, z: number, scale = 1) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75 * scale, 0), this.matLeaf);
    m.position.set(x, y, z);
    m.scale.set(0.85, 1.05, 0.9);
    m.castShadow = true;
    this.root.add(m);
  }

  private buildSkyAndOcean() {
    // 1. Dynamic Gradient Sky Dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(ZONES[0].skyTop) },
        bottomColor: { value: new THREE.Color(ZONES[0].skyBottom) },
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
    const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), this.skyMat);
    this.root.add(sky);

    // 2. Vast Sparkling Turquoise Ocean surrounding the peninsula
    this.oceanTex = createOceanTexture();
    this.oceanMat = new THREE.MeshStandardMaterial({
      map: this.oceanTex,
      color: ZONES[0].oceanColor,
      roughness: 0.32,
      metalness: 0.12,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), this.oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -2.6, -20);
    ocean.receiveShadow = true;
    this.root.add(ocean);

    // 3. Flat-shaded Anime Cumulus Clouds
    this.cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
    const cloudSpots = [
      [-95, 62, -140, 1.8],
      [12, 68, -175, 2.2],
      [110, 56, -135, 1.6],
      [145, 50, -30, 1.5],
      [-130, 52, 20, 1.4],
      [45, 64, 110, 1.7],
    ];
    for (const [cx, cy, cz, sc] of cloudSpots) {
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

  /** DISTRICT 1: SUNLIT PLAZA (Central Seaside Hub — directly inspired by Shopify BFCM Skate!) */
  private buildDistrict1SunlitPlaza() {
    const plazaMat = new THREE.MeshStandardMaterial({ map: createPlazaTileTexture(11, 11), roughness: 0.82 });
    // Main broad sunlit concrete ground (76 x 76)
    this.addSolid(76, 3.0, 76, 0, -3.0, -4, plazaMat, 0.16, true);

    // Crisp teal coastal border trim along south edge
    this.addSolid(76, 0.5, 0.8, 0, 0, 33.6, this.matTeal, 0.28, true);

    // Elevated Spawn Overlook Deck (y = 2.0) — player starts here overlooking the whole park!
    this.addSolid(18, 2.0, 13, 0, 0, 19, this.matCream, 0.25, true);
    // Graffiti floor stencils painted right onto the spawn overlook deck!
    const stencil = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 5.6),
      new THREE.MeshBasicMaterial({ map: createFloorStencilTexture(), transparent: true, depthWrite: false })
    );
    stencil.rotation.x = -Math.PI / 2;
    stencil.position.set(0, 2.03, 17.5);
    this.root.add(stencil);

    // Wide ramp descending north from Spawn Deck onto Sunlit Plaza
    this.addRamp(0, 9.5, 8.5, 6.0, 0, 2.0, 'south', this.matCheckered);
    // Side ramp going east toward the skate park
    this.addRamp(11.5, 19, 5.0, 5.0, 0, 2.0, 'west', this.matCheckeredTeal);

    // West Solarpunk Terrace Pavilion (climbable roof at y = 4.2!)
    this.addSolid(14, 4.2, 18, -22, 0, 0, this.matCream, 0.24, true);
    // Mint-striped awning rim around rooftop
    this.addSolid(14.8, 0.6, 18.8, -22, 3.85, 0, this.matStripeMint, 0.22, false);
    // Climbable ramp up the south side of the Pavilion!
    this.addRamp(-22, 14, 4.8, 10.0, 0, 4.2, 'north', this.matCheckered);
    // Purple-bordered signature billboard on the east wall of the pavilion
    const b1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 3.3, 8.6),
      new THREE.MeshStandardMaterial({ map: createBillboardTexture('COASTAL RUSH', 'OPEN WORLD', '#7c3aed'), roughness: 0.45 })
    );
    b1.position.set(-14.8, 2.1, 0);
    this.root.add(b1);
    // Ivy along pavilion roof flanks (clear of billboard!)
    for (const vz of [-8, -6, 6, 8]) {
      this.addIvy(-14.9, 4.1, vz, 0.8);
    }

    // East Checkered Skate Park Bowls & Launch Ramps
    this.addSolid(10, 2.4, 12, 20, 0, -2, this.matCheckered, 0.26, true);
    this.addRamp(20, 7.5, 6.0, 7.0, 0, 2.4, 'north', this.matCheckered);
    this.addRamp(20, -11.5, 6.0, 7.0, 0, 2.4, 'south', this.matCheckered);
    this.addRamp(11.5, -2, 6.0, 7.0, 0, 2.4, 'east', this.matCheckeredTeal);

    // Central Plaza Low Fun-Box & Jump Rail Deck
    this.addSolid(6, 1.3, 10, 0, 0, -12, this.matCream, 0.26, true);
    this.addRamp(0, -5, 4.6, 4.0, 0, 1.3, 'north', this.matCheckeredTeal);
    this.addRamp(0, -19, 4.6, 4.0, 0, 1.3, 'south', this.matCheckeredTeal);

    // Iconic Giant Solar Horizon Globe Monument on North-East Bay Plaza!
    this.addSolid(18, 1.8, 18, 26, -1.6, -28, this.matCream, 0.22, true);
    // Walkable bridge from Plaza to Solar Globe Island
    this.addSolid(8, 0.8, 10, 18, -0.6, -24, this.matTeal, 0.22, true);
    this.solarGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(8.4, 28, 20),
      new THREE.MeshStandardMaterial({ map: createSolarGlobeTexture(), roughness: 0.32, metalness: 0.14 })
    );
    this.solarGlobe.position.set(27, 10.2, -29);
    this.solarGlobe.castShadow = true;
    this.root.add(this.solarGlobe);
    // Pedestal under globe
    this.addSolid(5.2, 2.4, 5.2, 27, 0.2, -29, this.matDark, 0.25, false);
    // Golden orbital ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(10.8, 0.35, 10, 48),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xf59e0b, emissiveIntensity: 0.42 })
    );
    ring.position.copy(this.solarGlobe.position);
    ring.rotation.set(Math.PI * 0.38, 0.35, 0.2);
    this.root.add(ring);

    // Palm trees & checkered flags around Sunlit Plaza
    this.addPalmTree(-12, 0, 22);
    this.addPalmTree(15, 0, 22);
    this.addPalmTree(-30, 0, -24);
    this.addPalmTree(32, 0, 16);
    this.addPalmTree(12, 0, -34);
    this.addFlag(13, 0, 14, this.matCheckered);
    this.addFlag(-13, 0, -20, this.matCheckeredTeal);
    this.addFlag(33, 0.2, -21, this.matCheckered);
  }

  /** DISTRICT 2: HARBOUR PIER (East Waterfront — Timber Boardwalk, Stacked Containers & Port Cranes) */
  private buildDistrict2HarbourPier() {
    const timberMat = new THREE.MeshStandardMaterial({ map: createTimberDeckTexture(9, 9), roughness: 0.85 });
    // Main Harbour Pier deck seamlessly attached east of Sunlit Plaza (x: 38..94, z: -38..28)
    this.addSolid(58, 3.0, 66, 67, -3.0, -5, timberMat, 0.16, true);

    // Amber safety bollards along east ocean edge
    for (let bz = -34; bz <= 24; bz += 10) {
      this.addSolid(1.1, 1.0, 1.1, 95, 0, bz, this.matAmber, 0.28, true);
    }

    // Climbable Pastel Shipping Container Parkour Cluster!
    // Level 1 containers (y = 0 -> 3.2)
    this.addSolid(6.5, 3.2, 13, 54, 0, -14, this.matCoral, 0.28, true);
    this.addSolid(6.5, 3.2, 13, 66, 0, -14, this.matBlue, 0.28, true);
    this.addSolid(13, 3.2, 6.5, 62, 0, 8, this.matTeal, 0.28, true);
    this.addSolid(6.5, 3.2, 12, 82, 0, -4, this.matAmber, 0.28, true);

    // Level 2 stacked container (y = 3.2 -> 6.4)
    this.addSolid(6.5, 3.2, 11, 66, 3.2, -15, this.matAmber, 0.28, true);

    // Ramps & Catwalks to climb every container roof!
    this.addRamp(54, -3.5, 4.2, 8.0, 0, 3.2, 'north', this.matCheckered);
    // Sky catwalk bridging Coral container -> Blue container
    this.addSolid(6.5, 0.4, 4.0, 60, 2.8, -14, this.matCream, 0.25, true);
    // Ramp from Coral roof (3.2) up to Amber upper container roof (6.4)!
    this.addRamp(60, -21, 3.8, 7.5, 3.2, 6.4, 'east', this.matCheckeredTeal);
    // Ramp onto South Teal container
    this.addRamp(51.5, 8, 4.4, 8.0, 0, 3.2, 'east', this.matCheckered);
    // Ramp onto East Amber lookout container
    this.addRamp(82, 6.0, 4.4, 8.0, 0, 3.2, 'north', this.matCheckeredTeal);

    // Towering White Coastal Harbour Crane overlooking the sea
    this.addSolid(2.4, 24, 2.4, 88, 0, -26, this.matCream, 0.25, false);
    this.addSolid(26, 2.0, 2.4, 79, 22, -26, this.matAmber, 0.25, false);
    this.addSolid(3.2, 2.4, 3.2, 69, 19.6, -26, this.matDark, 0.22, false);

    // Harbour Welcome Billboard
    const hb = new THREE.Mesh(
      new THREE.BoxGeometry(0.4, 3.2, 7.8),
      new THREE.MeshStandardMaterial({ map: createBillboardTexture('HARBOUR PIER', 'CLIMB THE CRATES', '#f59e0b'), roughness: 0.45 })
    );
    hb.position.set(50.6, 2.0, -14);
    this.root.add(hb);

    this.addFlag(46, 0, 18, this.matStripeCoral);
    this.addFlag(92, 0, 18, this.matCheckered);
    this.addPalmTree(44, 0, -28);
  }

  /** DISTRICT 3: BOTANICAL CANYON (West Cliffs — Waterfalls, Vine Stone Arches & Glass Greenhouses) */
  private buildDistrict3BotanicalCanyon() {
    const stoneMat = new THREE.MeshStandardMaterial({ map: createBotanicalStoneTexture(9, 9), roughness: 0.8 });
    // Main lower garden deck west of Sunlit Plaza (x: -94..-38, z: -46..28)
    this.addSolid(58, 3.0, 74, -67, -3.0, -9, stoneMat, 0.16, true);

    // Stepped Upper Cliff Terrace (y = 3.2) along far-west canyon wall
    this.addSolid(18, 3.2, 54, -84, 0, -12, this.matWarmStone, 0.22, true);
    // Broad climbable ramps up to the waterfall cliff terrace
    this.addRamp(-71, 8, 5.5, 8.5, 0, 3.2, 'west', this.matCheckeredTeal);
    this.addRamp(-71, -28, 5.5, 8.5, 0, 3.2, 'west', this.matCheckeredTeal);

    // High Waterfall Cliff Backdrops + Cascading Turquoise Waterfalls!
    for (const wz of [-24, -2]) {
      this.addSolid(6, 13, 12, -93, 3.2, wz, this.matCream, 0.2, false);
      const wf = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 12.6, 5.4),
        new THREE.MeshStandardMaterial({
          color: 0x38e8d8,
          emissive: 0x06b6d4,
          emissiveIntensity: 0.4,
          roughness: 0.18,
        })
      );
      wf.position.set(-89.7, 9.2, wz);
      this.root.add(wf);
      this.waterfalls.push(wf);

      // Sparkling shallow reflecting pool at the base of each waterfall
      const pool = new THREE.Mesh(new THREE.BoxGeometry(8, 0.22, 10), this.matWaterPool);
      pool.position.set(-83, 3.25, wz);
      this.root.add(pool);
    }

    // Two Walk-In Sunlit Glass Botanical Greenhouses!
    for (const [gx, gz] of [
      [-55, -26],
      [-56, 10],
    ]) {
      // Base planter rim (open walkways on north/south so you can walk right inside!)
      this.addSolid(2.0, 1.1, 10, gx - 5.5, 0, gz, this.matCream, 0.22, true);
      this.addSolid(2.0, 1.1, 10, gx + 5.5, 0, gz, this.matCream, 0.22, true);
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(6.6, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
        this.matGlass
      );
      dome.position.set(gx, 0.5, gz);
      this.root.add(dome);
      // Decorative vine top
      this.addIvy(gx - 5.2, 1.5, gz - 3, 0.9);
      this.addIvy(gx + 5.2, 1.5, gz + 3, 0.9);
    }

    // Vine-draped White Stone Viaduct Arch welcoming you from Sunlit Plaza
    this.addSolid(1.8, 8.8, 1.8, -42, 0, -14, this.matCream, 0.24, false);
    this.addSolid(1.8, 8.8, 1.8, -42, 0, 2, this.matCream, 0.24, false);
    this.addSolid(2.2, 1.5, 18.2, -42, 8.6, -6, this.matCream, 0.24, true);
    for (let vz = -13; vz <= 1; vz += 2.8) {
      this.addIvy(-42, 8.3, vz, 0.85);
    }

    // Lush palms & greenery
    this.addPalmTree(-46, 0, 20);
    this.addPalmTree(-64, 0, -40);
    this.addPalmTree(-78, 3.2, -13);
    this.addPalmTree(-79, 3.2, 12);
  }

  /** DISTRICT 4: GOLDEN SUNSET DOME (North Festival Overlook — Soaring Neon Arcs & Stepped Spire) */
  private buildDistrict4SunsetDome() {
    const sunsetMat = new THREE.MeshStandardMaterial({ map: createSunsetTileTexture(10, 10), roughness: 0.74 });
    // Broad North Amphitheater Plaza (x: -44..44, z: -112..-42)
    this.addSolid(88, 3.0, 70, 0, -3.0, -77, sunsetMat, 0.16, true);

    // Wide neon promenade entrance arches spanning Z = -46, -60, -74
    for (const az of [-48, -64, -80]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.48, 10, 32, Math.PI), this.matNeonPink);
      arc.position.set(0, 0.2, az);
      this.root.add(arc);
    }

    // Concentric Climbable Stepped Sunset Spire in center (z = -84)
    // Tier 1 (y = 2.0)
    this.addSolid(26, 2.0, 22, 0, 0, -84, this.matCream, 0.24, true);
    this.addRamp(0, -69, 7.0, 8.0, 0, 2.0, 'north', this.matCheckered);
    this.addRamp(17, -84, 6.0, 8.0, 0, 2.0, 'west', this.matCheckeredTeal);
    this.addRamp(-17, -84, 6.0, 8.0, 0, 2.0, 'east', this.matCheckeredTeal);

    // Tier 2 (y = 4.2)
    this.addSolid(14, 2.2, 12, 0, 2.0, -86, this.matDark, 0.26, true);
    this.addRamp(0, -76.5, 5.2, 7.0, 2.0, 4.2, 'north', this.matCheckered);

    // Tier 3 Observation Crown (y = 6.4)
    this.addSolid(7.5, 2.2, 7.5, 0, 4.2, -90, this.matNeonPink, 0.28, true);
    this.addRamp(-6.5, -88, 3.6, 5.8, 4.2, 6.4, 'east', this.matCheckeredTeal);

    // Glowing flanking Festival Pylons
    for (const [px, pz, mat] of [
      [-28, -56, this.matNeonCyan],
      [28, -56, this.matNeonPink],
      [-32, -96, this.matNeonPink],
      [32, -96, this.matNeonCyan],
    ] as Array<[number, number, THREE.Material]>) {
      this.addSolid(3.0, 10.5, 3.0, px, 0, pz, this.matDark, 0.28, true);
      const band = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.5, 3.25), mat);
      band.position.set(px, 7.4, pz);
      this.root.add(band);
    }

    // Billboard on Sunset West Side
    const sb = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 3.4, 0.4),
      new THREE.MeshStandardMaterial({ map: createBillboardTexture('SUNSET DOME', 'CLIMB TO THE TOP', '#ec4899'), roughness: 0.4 })
    );
    sb.position.set(-24, 3.2, -46);
    this.root.add(sb);
  }

  /** Offshore wind turbines, white sailboats, distant solarpunk skyline & gliding sky-train */
  private buildScenicSurroundings() {
    // Offshore Giant Spinning White Wind Turbines (East & North-East Ocean)
    const turbineSpots = [
      [126, -65],
      [142, -18],
      [130, 32],
      [88, -95],
      [56, -138],
      [-55, -136],
    ];
    for (const [tx, tz] of turbineSpots) {
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, -2.6, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.05, 36, 8), this.matCream);
      pole.position.y = 18;
      tGroup.add(pole);

      const hub = new THREE.Mesh(new THREE.SphereGeometry(1.15, 8, 8), this.matCream);
      hub.position.set(0, 36, 0.65);
      tGroup.add(hub);

      const rotor = new THREE.Group();
      rotor.position.set(0, 36, 1.15);
      for (let b = 0; b < 3; b++) {
        const bh = new THREE.Group();
        bh.rotation.z = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.72, 13.5, 0.22), this.matCream);
        blade.position.y = 6.75;
        bh.add(blade);
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.2, 0.25), this.matCoral);
        tip.position.y = 12.5;
        bh.add(tip);
        rotor.add(bh);
      }
      tGroup.add(rotor);
      this.turbineRotors.push(rotor);
      this.root.add(tGroup);
    }

    // Bobbing White Sailboats in the surrounding bay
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
      boat.add(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.65, 1.15), this.matCream));
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.35, 3.8, 3), this.matCream);
      sail.position.y = 2.1;
      boat.add(sail);
      this.root.add(boat);
      this.sailboats.push(boat);
    }

    // Distant Solarpunk Skyline Towers (West & North-West backdrop)
    const cityMat = new THREE.MeshStandardMaterial({ color: 0xc2e6f7, roughness: 0.9 });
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

    // Elevated Coastal Monorail Viaduct running past the West cliff skyline
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.0, 260), this.matCream);
    beam.position.set(-106, 20, -24);
    this.root.add(beam);
    for (let pz = 80; pz >= -140; pz -= 36) {
      const pil = new THREE.Mesh(new THREE.BoxGeometry(2.2, 24, 2.2), this.matCream);
      pil.position.set(-106, 8, pz);
      this.root.add(pil);
    }
    this.monorailTrain = new THREE.Group();
    this.monorailTrain.position.set(-106, 22.2, -130);
    for (let c = 0; c < 3; c++) {
      const car = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.3, 9.6), this.matCream);
      car.position.z = c * 10.6;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.85, 7.6), this.matBlue);
      car.add(win);
      this.monorailTrain.add(car);
    }
    this.root.add(this.monorailTrain);
  }

  /** Hand-placed collectibles tucked into corners, rooftops, ramps, domes, and scenic spots across all 4 districts! */
  private defineCollectibleSpots() {
    const spots: CollectibleSpot[] = [
      // === DISTRICT 1: SUNLIT PLAZA ===
      // Gentle welcome breadcrumb coins down the spawn ramp
      { x: 0, y: 1.8, z: 10, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: 0, y: 1.0, z: 4, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: 0, y: 2.3, z: -12, kind: 'coin', tier: 1, zoneIdx: 0 }, // Atop center fun-box
      // Skate bowl & checkered ramps
      { x: 20, y: 3.4, z: -2, kind: 'gem', tier: 1, zoneIdx: 0 },
      { x: 20, y: 3.4, z: 2, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: 20, y: 3.4, z: -6, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: 29, y: 1.1, z: 24, kind: 'coin', tier: 1, zoneIdx: 0 }, // Southeast corner behind palm
      { x: -30, y: 1.1, z: 25, kind: 'coin', tier: 2, zoneIdx: 0 }, // Southwest plaza corner
      // Mint Pavilion Rooftop (requires climbing the south ramp!)
      { x: -22, y: 5.4, z: -4, kind: 'letter', letter: 'R', tier: 1, zoneIdx: 0 },
      { x: -22, y: 5.2, z: 3, kind: 'gem', tier: 2, zoneIdx: 0 },
      { x: -26, y: 5.2, z: -6, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: -18, y: 5.2, z: 5, kind: 'coin', tier: 3, zoneIdx: 0 },
      // Around the Giant Solar Globe Island
      { x: 19, y: 1.4, z: -28, kind: 'coin', tier: 1, zoneIdx: 0 },
      { x: 33, y: 1.4, z: -28, kind: 'gem', tier: 1, zoneIdx: 0 },
      { x: 27, y: 1.4, z: -20, kind: 'coin', tier: 2, zoneIdx: 0 },
      { x: 27, y: 1.4, z: -36, kind: 'coin', tier: 2, zoneIdx: 0 },
      // Plaza Magnet & Boots
      { x: -10, y: 1.2, z: -26, kind: 'magnet', tier: 1, zoneIdx: 0 },
      { x: 14, y: 1.2, z: 18, kind: 'boots', tier: 2, zoneIdx: 0 },
      // Extra Rich / Treasure spots in Plaza
      { x: -33, y: 1.1, z: -28, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: -6, y: 3.1, z: 23, kind: 'coin', tier: 3, zoneIdx: 0 },
      { x: 6, y: 3.1, z: 23, kind: 'coin', tier: 4, zoneIdx: 0 },
      { x: -12, y: 1.1, z: 8, kind: 'coin', tier: 4, zoneIdx: 0 },
      { x: 11, y: 1.1, z: -14, kind: 'coin', tier: 4, zoneIdx: 0 },

      // === DISTRICT 2: HARBOUR PIER ===
      { x: 46, y: 1.1, z: 0, kind: 'coin', tier: 1, zoneIdx: 1 },
      { x: 54, y: 4.2, z: -14, kind: 'coin', tier: 1, zoneIdx: 1 }, // Coral container roof
      { x: 60, y: 4.2, z: -14, kind: 'coin', tier: 2, zoneIdx: 1 }, // Catwalk
      { x: 66, y: 7.5, z: -15, kind: 'letter', letter: 'U', tier: 1, zoneIdx: 1 }, // Top stacked Amber container!
      { x: 62, y: 4.2, z: 8, kind: 'gem', tier: 1, zoneIdx: 1 }, // Teal container roof
      { x: 82, y: 4.2, z: -4, kind: 'gem', tier: 2, zoneIdx: 1 }, // East lookout container
      { x: 92, y: 1.1, z: 22, kind: 'coin', tier: 1, zoneIdx: 1 }, // Far SE pier corner
      { x: 92, y: 1.1, z: -32, kind: 'gem', tier: 2, zoneIdx: 1 }, // Behind Harbour Crane!
      { x: 74, y: 1.1, z: -26, kind: 'coin', tier: 2, zoneIdx: 1 }, // Hidden alley between containers
      { x: 46, y: 1.1, z: 22, kind: 'coin', tier: 3, zoneIdx: 1 },
      { x: 75, y: 1.1, z: 18, kind: 'boots', tier: 1, zoneIdx: 1 },
      { x: 58, y: 1.1, z: -30, kind: 'coin', tier: 3, zoneIdx: 1 },
      { x: 88, y: 1.1, z: 4, kind: 'coin', tier: 3, zoneIdx: 1 },
      { x: 68, y: 1.1, z: -2, kind: 'coin', tier: 4, zoneIdx: 1 },
      { x: 50, y: 1.1, z: -24, kind: 'coin', tier: 4, zoneIdx: 1 },
      { x: 82, y: 4.2, z: -8, kind: 'coin', tier: 4, zoneIdx: 1 },

      // === DISTRICT 3: BOTANICAL CANYON ===
      { x: -46, y: 1.1, z: -6, kind: 'coin', tier: 1, zoneIdx: 2 },
      // Inside both walk-in Glass Greenhouses!
      { x: -55, y: 1.2, z: -26, kind: 'gem', tier: 1, zoneIdx: 2 },
      { x: -56, y: 1.2, z: 10, kind: 'gem', tier: 1, zoneIdx: 2 },
      { x: -55, y: 1.1, z: -22, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -56, y: 1.1, z: 14, kind: 'coin', tier: 2, zoneIdx: 2 },
      // Upper Waterfall Cliff Terrace (y = 3.2)
      { x: -83, y: 4.5, z: -24, kind: 'letter', letter: 'S', tier: 1, zoneIdx: 2 }, // Next to North Waterfall!
      { x: -83, y: 4.3, z: -2, kind: 'gem', tier: 1, zoneIdx: 2 }, // Next to South Waterfall!
      { x: -82, y: 4.3, z: -13, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -82, y: 4.3, z: 12, kind: 'coin', tier: 2, zoneIdx: 2 },
      { x: -64, y: 1.1, z: -40, kind: 'coin', tier: 2, zoneIdx: 2 }, // Hidden north botanical corner
      { x: -68, y: 1.1, z: 22, kind: 'magnet', tier: 2, zoneIdx: 2 },
      { x: -45, y: 1.1, z: -38, kind: 'coin', tier: 3, zoneIdx: 2 },
      { x: -72, y: 1.1, z: -12, kind: 'coin', tier: 3, zoneIdx: 2 },
      { x: -80, y: 4.3, z: -34, kind: 'coin', tier: 3, zoneIdx: 2 },
      { x: -50, y: 1.1, z: 22, kind: 'coin', tier: 4, zoneIdx: 2 },
      { x: -66, y: 1.1, z: -6, kind: 'coin', tier: 4, zoneIdx: 2 },
      { x: -85, y: 4.3, z: 6, kind: 'coin', tier: 4, zoneIdx: 2 },

      // === DISTRICT 4: GOLDEN SUNSET DOME ===
      { x: 0, y: 1.1, z: -52, kind: 'coin', tier: 1, zoneIdx: 3 },
      { x: 0, y: 1.1, z: -62, kind: 'coin', tier: 2, zoneIdx: 3 },
      // Climbing the concentric Sunset Spire!
      { x: -10, y: 3.1, z: -84, kind: 'coin', tier: 1, zoneIdx: 3 },
      { x: 10, y: 3.1, z: -84, kind: 'coin', tier: 1, zoneIdx: 3 },
      { x: 0, y: 5.3, z: -82, kind: 'gem', tier: 1, zoneIdx: 3 },
      { x: 0, y: 7.7, z: -90, kind: 'letter', letter: 'H', tier: 1, zoneIdx: 3 }, // Crown of the Sunset Spire!
      // Hidden festival corners behind neon pylons
      { x: -34, y: 1.1, z: -102, kind: 'gem', tier: 1, zoneIdx: 3 },
      { x: 34, y: 1.1, z: -102, kind: 'gem', tier: 2, zoneIdx: 3 },
      { x: -34, y: 1.1, z: -56, kind: 'coin', tier: 2, zoneIdx: 3 },
      { x: 34, y: 1.1, z: -56, kind: 'coin', tier: 2, zoneIdx: 3 },
      { x: 0, y: 1.1, z: -106, kind: 'boots', tier: 2, zoneIdx: 3 },
      { x: -20, y: 1.1, z: -72, kind: 'coin', tier: 3, zoneIdx: 3 },
      { x: 20, y: 1.1, z: -72, kind: 'coin', tier: 3, zoneIdx: 3 },
      { x: -22, y: 1.1, z: -104, kind: 'coin', tier: 3, zoneIdx: 3 },
      { x: 22, y: 1.1, z: -104, kind: 'coin', tier: 4, zoneIdx: 3 },
      { x: -6, y: 5.3, z: -88, kind: 'coin', tier: 4, zoneIdx: 3 },
      { x: 6, y: 5.3, z: -88, kind: 'coin', tier: 4, zoneIdx: 3 },
    ];
    this.collectibleSpots = spots;
  }

  /** Rebuild / respawn all collectibles across the open map according to current Collectibles Config */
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

  /** Refresh uncollected primary collectible meshes in-place when user swaps visual style/custom GLB */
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
    // Wind turbines
    for (let i = 0; i < this.turbineRotors.length; i++) {
      this.turbineRotors[i].rotation.z -= dt * (0.75 + (i % 3) * 0.16);
    }
    // Giant Solar Horizon Globe
    this.solarGlobe.rotation.y += dt * 0.24;
    // Sailboats
    for (let i = 0; i < this.sailboats.length; i++) {
      this.sailboats[i].rotation.z = Math.sin(elapsed * 1.3 + i) * 0.08;
      this.sailboats[i].position.y = -2.35 + Math.sin(elapsed * 1.7 + i * 1.2) * 0.14;
    }
    // Clouds
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += Math.sin(elapsed * 0.1 + i) * dt * 0.35;
    }
    // Ocean sparkles
    this.oceanTex.offset.y = (elapsed * 0.04) % 1;
    this.oceanTex.offset.x = (elapsed * 0.015) % 1;
    // Elevated sky-train
    this.monorailTrain.position.z += dt * 14;
    if (this.monorailTrain.position.z > 100) this.monorailTrain.position.z = -150;
    // Shimmer waterfalls
    for (const wf of this.waterfalls) {
      const mat = wf.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.28 + Math.sin(elapsed * 5.5) * 0.14;
    }

    // Smooth atmospheric morph toward the district you are currently exploring!
    const zTheme = ZONES[targetZoneIdx] || ZONES[0];
    const rate = Math.min(1, dt * 1.4);
    (this.skyMat.uniforms.topColor.value as THREE.Color).lerp(new THREE.Color(zTheme.skyTop), rate);
    (this.skyMat.uniforms.bottomColor.value as THREE.Color).lerp(new THREE.Color(zTheme.skyBottom), rate);
    this.oceanMat.color.lerp(new THREE.Color(zTheme.oceanColor), rate);
    this.cloudMat.color.lerp(new THREE.Color(zTheme.cloudTint), rate);

    // Animate uncollected collectibles
    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.mesh.rotation.y += dt * c.spinSpeed;
      c.mesh.position.y = c.baseY + Math.sin(elapsed * 3.0 + c.id * 0.7) * 0.14;
    }
  }
}
