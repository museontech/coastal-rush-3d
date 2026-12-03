import * as THREE from 'three';
import { CollectibleFactory, CollectibleItem } from './collectibles';
import {
  createBillboardTexture,
  createCheckeredTexture,
  createFloorStencilTexture,
  createOceanTexture,
  createPlazaDeckTexture,
  createSolarGlobeTexture,
  createStripeTexture,
  createTimberDeckTexture,
} from './textures';
import { CollectibleKind } from './types';
import { ZONES } from './zones';

export const CHUNK_LEN = 36;
export const ACTIVE_CHUNKS = 9;
export const TRACK_WIDTH = 11.2;
export const LANES = [-3.2, 0, 3.2];

export interface ObstacleBox {
  type: 'low' | 'high' | 'tall' | 'ramp' | 'deck' | 'boost';
  x: number;
  z: number; // world z center
  halfW: number;
  halfD: number;
  minY: number;
  maxY: number;
  rampStartZ?: number; // front of ramp (higher z)
  rampEndZ?: number; // top of ramp (lower z)
  boosted?: boolean;
  mesh: THREE.Object3D;
}

export interface TrackChunk {
  index: number;
  zoneIdx: number;
  zStart: number; // closer to player (e.g. 0, -36, -72)
  group: THREE.Group;
  obstacles: ObstacleBox[];
  collectibles: CollectibleItem[];
}

export class WorldBuilder {
  public readonly worldGroup = new THREE.Group();
  public readonly backdropGroup = new THREE.Group();
  public chunks: TrackChunk[] = [];

  private skyMesh!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private oceanMesh!: THREE.Mesh;
  private oceanTex!: THREE.CanvasTexture;
  private oceanMat!: THREE.MeshStandardMaterial;
  private solarGlobe!: THREE.Mesh;
  private turbineRotors: THREE.Group[] = [];
  private sailboats: THREE.Group[] = [];
  private clouds: THREE.Group[] = [];
  private cloudMat!: THREE.MeshStandardMaterial;
  private monorailTrain!: THREE.Group;
  private waterfalls: THREE.Mesh[] = [];
  private sunsetArcs: THREE.Mesh[] = [];

  private texPlazaDeck = createPlazaDeckTexture();
  private texTimberDeck = createTimberDeckTexture();
  private texCheckered = createCheckeredTexture('#ef6a5b', '#3b3794');
  private texCheckeredTeal = createCheckeredTexture('#2eb8a6', '#1e293b');
  private texStripeMint = createStripeTexture('#2eb8a6', '#f7f3ea');
  private texStripeCoral = createStripeTexture('#ef6a5b', '#fef3c7');
  private texStencil = createFloorStencilTexture();
  private texBillboard1 = createBillboardTexture('COASTAL RUSH', 'SOLAR RUN', '#7c3aed');
  private texBillboard2 = createBillboardTexture('DROP YOUR 3D', 'MODEL LIVE', '#0ea5e9');
  private texBillboard3 = createBillboardTexture('CUSTOMIZE', 'COLLECTIBLES', '#ef6a5b');

  private matCream = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.8 });
  private matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  private matTeal = new THREE.MeshStandardMaterial({ color: 0x2eb8a6, roughness: 0.65 });
  private matCoral = new THREE.MeshStandardMaterial({ color: 0xef6a5b, roughness: 0.65 });
  private matAmber = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.65 });
  private matBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.6 });
  private matLeaf = new THREE.MeshStandardMaterial({ color: 0x2e9e4f, roughness: 0.78 });
  private matTrunk = new THREE.MeshStandardMaterial({ color: 0x9c6644, roughness: 0.9 });
  private matGlass = new THREE.MeshStandardMaterial({
    color: 0x67e8f9,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.2,
    roughness: 0.15,
    transparent: true,
    opacity: 0.72,
  });
  private matCheckered = new THREE.MeshStandardMaterial({ map: this.texCheckered, roughness: 0.7 });
  private matCheckeredTeal = new THREE.MeshStandardMaterial({ map: this.texCheckeredTeal, roughness: 0.7 });
  private matStripeMint = new THREE.MeshStandardMaterial({ map: this.texStripeMint, roughness: 0.75 });
  private matStripeCoral = new THREE.MeshStandardMaterial({ map: this.texStripeCoral, roughness: 0.75 });
  private matBoost = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  private matSunsetArc = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    emissive: 0xf43f5e,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });

  private matDeckPlaza = new THREE.MeshStandardMaterial({ map: this.texPlazaDeck, roughness: 0.82 });
  private matDeckHarbour = new THREE.MeshStandardMaterial({ map: this.texTimberDeck, roughness: 0.85 });
  private matDeckBotanical = new THREE.MeshStandardMaterial({
    map: this.texPlazaDeck,
    color: 0xe6f7ed,
    roughness: 0.78,
  });
  private matDeckSunset = new THREE.MeshStandardMaterial({
    map: this.texPlazaDeck,
    color: 0xefe3f8,
    roughness: 0.72,
  });

  private collectibleFactory: CollectibleFactory;
  private letterCursor = 0;

  constructor(scene: THREE.Scene, collectibleFactory: CollectibleFactory) {
    this.collectibleFactory = collectibleFactory;
    scene.add(this.backdropGroup);
    scene.add(this.worldGroup);
    this.buildBackdrop();
  }

  private addOutlinedBox(
    parent: THREE.Object3D,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    outlineOpacity = 0.24
  ): THREE.Mesh {
    const geo = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    if (outlineOpacity > 0) {
      const edges = new THREE.EdgesGeometry(geo);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: outlineOpacity })
      );
      m.add(line);
    }
    return m;
  }

  private buildBackdrop() {
    // 1. Gradient Sky Dome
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
          float h = clamp((vWorldPos.y + 20.0) / 180.0, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.65));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(320, 24, 16), this.skyMat);
    this.backdropGroup.add(this.skyMesh);

    // 2. Stylized Sparkling Ocean
    this.oceanTex = createOceanTexture();
    this.oceanMat = new THREE.MeshStandardMaterial({
      map: this.oceanTex,
      color: ZONES[0].oceanColor,
      roughness: 0.35,
      metalness: 0.12,
    });
    this.oceanMesh = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), this.oceanMat);
    this.oceanMesh.rotation.x = -Math.PI / 2;
    this.oceanMesh.position.set(140, -3.2, -120);
    this.oceanMesh.receiveShadow = true;
    this.backdropGroup.add(this.oceanMesh);

    // Shoreline white foam ribbon along right edge of promenade
    const foam = new THREE.Mesh(
      new THREE.PlaneGeometry(4.5, 420),
      new THREE.MeshBasicMaterial({ color: 0xe0faff, transparent: true, opacity: 0.8 })
    );
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(11.5, -3.12, -140);
    this.backdropGroup.add(foam);

    // 3. Crisp Flat-Shaded Stylized Cumulus Clouds
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      flatShading: true,
    });
    const cloudSpots = [
      [-55, 52, -150, 1.6],
      [8, 58, -190, 2.0],
      [78, 48, -165, 1.4],
      [125, 42, -125, 1.2],
      [-90, 44, -105, 1.15],
    ];
    for (const [cx, cy, cz, sc] of cloudSpots) {
      const g = new THREE.Group();
      const puffs = [
        [0, 0, 0, 8],
        [-7, -2, 1, 5.5],
        [7.5, -2.5, -1, 6],
        [1, 5, -1, 6],
        [-3, 3.5, 1.5, 4.8],
      ];
      for (const [px, py, pz, r] of puffs) {
        const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), this.cloudMat);
        m.position.set(px, py, pz);
        m.scale.set(1.25, 0.85, 0.75);
        g.add(m);
      }
      g.position.set(cx, cy, cz);
      g.scale.setScalar(sc);
      this.backdropGroup.add(g);
      this.clouds.push(g);
    }

    // 4. Offshore Giant Spinning White Wind Turbines (right horizon, signature Shopify Skate motif!)
    const turbinePositions = [
      [34, -95],
      [56, -135],
      [78, -172],
      [104, -142],
      [128, -108],
    ];
    for (const [tx, tz] of turbinePositions) {
      const tGroup = new THREE.Group();
      tGroup.position.set(tx, -3.2, tz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.95, 34, 8), this.matCream);
      pole.position.y = 17;
      tGroup.add(pole);

      const hub = new THREE.Mesh(new THREE.SphereGeometry(1.1, 8, 8), this.matCream);
      hub.position.set(0, 34, 0.6);
      tGroup.add(hub);

      const rotor = new THREE.Group();
      rotor.position.set(0, 34, 1.1);
      for (let b = 0; b < 3; b++) {
        const bladeHolder = new THREE.Group();
        bladeHolder.rotation.z = (b * Math.PI * 2) / 3;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.7, 13, 0.22), this.matCream);
        blade.position.y = 6.5;
        bladeHolder.add(blade);
        // Coral blade tip accent
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.25), this.matCoral);
        tip.position.y = 12;
        bladeHolder.add(tip);
        rotor.add(bladeHolder);
      }
      tGroup.add(rotor);
      this.turbineRotors.push(rotor);
      this.backdropGroup.add(tGroup);
    }

    // 5. Tiny Stylized Sailboats on the turquoise bay
    for (const [sx, sz] of [
      [26, -64],
      [48, -88],
      [68, -120],
      [38, -148],
    ]) {
      const boat = new THREE.Group();
      boat.position.set(sx, -3.0, sz);
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.6, 1.1), this.matCream);
      boat.add(hull);
      const sail = new THREE.Mesh(new THREE.ConeGeometry(1.3, 3.6, 3), this.matCream);
      sail.position.set(0, 2.0, 0);
      boat.add(sail);
      this.backdropGroup.add(boat);
      this.sailboats.push(boat);
    }

    // 6. Iconic Giant Spinning Solar Horizon Globe ahead (homage to bfcm.shopify.com/skate!)
    const globeTex = createSolarGlobeTexture();
    this.solarGlobe = new THREE.Mesh(
      new THREE.SphereGeometry(13.5, 28, 20),
      new THREE.MeshStandardMaterial({ map: globeTex, roughness: 0.35, metalness: 0.15 })
    );
    this.solarGlobe.position.set(22, 13.5, -145);
    this.backdropGroup.add(this.solarGlobe);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(16.8, 0.45, 10, 48),
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.4,
        roughness: 0.3,
      })
    );
    ring.position.copy(this.solarGlobe.position);
    ring.rotation.set(Math.PI * 0.38, 0.35, 0.2);
    this.backdropGroup.add(ring);

    // 7. Distant Solarpunk City Towers & Elevated Monorail on Left Horizon
    const citySilhouetteMat = new THREE.MeshStandardMaterial({
      color: 0xc2e6f7,
      roughness: 0.9,
    });
    const cityBuildings = [
      [-62, 24, -155, 18, 56, 18],
      [-42, 18, -172, 14, 44, 14],
      [-80, 28, -135, 22, 64, 22],
      [-52, 14, -110, 16, 34, 16],
    ];
    for (const [bx, by, bz, bw, bh, bd] of cityBuildings) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), citySilhouetteMat);
      m.position.set(bx, by, bz);
      this.backdropGroup.add(m);
    }

    // Elevated monorail beam + moving train
    const railBeam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 280), this.matCream);
    railBeam.position.set(-28, 17, -120);
    this.backdropGroup.add(railBeam);
    for (let pz = 0; pz >= -240; pz -= 36) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.0, 22, 2.0), this.matCream);
      pillar.position.set(-28, 6, pz);
      this.backdropGroup.add(pillar);
    }
    this.monorailTrain = new THREE.Group();
    this.monorailTrain.position.set(-28, 19.2, -160);
    for (let car = 0; car < 3; car++) {
      const body = this.addOutlinedBox(this.monorailTrain, 2.6, 2.2, 9.5, this.matCream, 0, 0, car * 10.6, 0.3);
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 7.6), this.matBlue);
      body.add(win);
    }
    this.backdropGroup.add(this.monorailTrain);
  }

  public resetWorld(initialZoneIdx: number) {
    for (const c of this.chunks) {
      this.worldGroup.remove(c.group);
    }
    this.chunks = [];
    this.waterfalls = [];
    this.sunsetArcs = [];
    this.letterCursor = 0;

    for (let i = 0; i < ACTIVE_CHUNKS; i++) {
      const chunk = this.createChunk(i, i === 0 ? initialZoneIdx : initialZoneIdx, i === 0);
      this.chunks.push(chunk);
      this.worldGroup.add(chunk.group);
    }
  }

  public recycleIfNeeded(playerZ: number, activeZoneIdx: number) {
    while (this.chunks.length > 0 && this.chunks[0].zStart - CHUNK_LEN > playerZ + 22) {
      const old = this.chunks.shift()!;
      this.worldGroup.remove(old.group);
      const last = this.chunks[this.chunks.length - 1];
      const nextIdx = last.index + 1;
      const fresh = this.createChunk(nextIdx, activeZoneIdx, false);
      this.chunks.push(fresh);
      this.worldGroup.add(fresh.group);
    }
  }

  /** Refresh uncollected primary collectibles live when user edits Collectibles Configurator */
  public rebuildUpcomingCollectibles(playerZ: number) {
    const cfg = this.collectibleFactory.getConfig();
    for (const chunk of this.chunks) {
      if (chunk.zStart - CHUNK_LEN > playerZ - 4) continue;
      // Remove old collectibles from chunk
      for (const item of chunk.collectibles) {
        chunk.group.remove(item.mesh);
      }
      chunk.collectibles = [];
      if (chunk.index === 0) {
        if (cfg.enableCoins) {
          this.spawnCollectibleLine(chunk, 0, -14, -30, Math.max(4, Math.round(5 * this.collectibleFactory.getDensityMultiplier())), 1.0, 'coin');
        }
      } else {
        this.populateCollectibles(chunk);
      }
    }
  }

  /** Rebuild chunks ahead of the player into a newly warped zone immediately */
  public rebuildAheadForZone(playerZ: number, zoneIdx: number) {
    for (let i = 0; i < this.chunks.length; i++) {
      const old = this.chunks[i];
      if (old.zStart > playerZ - 6 && old.index === 0) continue;
      if (old.zStart < playerZ - 14) {
        this.worldGroup.remove(old.group);
        const fresh = this.createChunk(old.index, zoneIdx, false);
        this.chunks[i] = fresh;
        this.worldGroup.add(fresh.group);
      }
    }
  }

  private getDeckMaterial(zoneIdx: number): THREE.MeshStandardMaterial {
    if (zoneIdx === 1) return this.matDeckHarbour;
    if (zoneIdx === 2) return this.matDeckBotanical;
    if (zoneIdx === 3) return this.matDeckSunset;
    return this.matDeckPlaza;
  }

  private createChunk(index: number, zoneIdx: number, isStartChunk: boolean): TrackChunk {
    const zStart = -index * CHUNK_LEN;
    const group = new THREE.Group();
    group.position.set(0, 0, zStart);

    const chunk: TrackChunk = {
      index,
      zoneIdx,
      zStart,
      group,
      obstacles: [],
      collectibles: [],
    };

    // Main track deck
    const deckMat = this.getDeckMaterial(zoneIdx);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH, 1.4, CHUNK_LEN), deckMat);
    deck.position.set(0, -0.7, -CHUNK_LEN / 2);
    deck.receiveShadow = true;
    group.add(deck);

    // Side architectural curbs
    const curbMat = zoneIdx === 1 ? this.matAmber : zoneIdx === 2 ? this.matLeaf : zoneIdx === 3 ? this.matSunsetArc : this.matTeal;
    this.addOutlinedBox(group, 0.7, 0.42, CHUNK_LEN, curbMat, -TRACK_WIDTH / 2 - 0.35, 0.12, -CHUNK_LEN / 2, 0.3);
    this.addOutlinedBox(group, 0.7, 0.42, CHUNK_LEN, curbMat, TRACK_WIDTH / 2 + 0.35, 0.12, -CHUNK_LEN / 2, 0.3);

    // Under-pier support structure over the ocean
    const pierSlab = new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH + 3.2, 2.2, CHUNK_LEN), this.matCream);
    pierSlab.position.set(0, -2.5, -CHUNK_LEN / 2);
    group.add(pierSlab);

    // Starting deck graffiti control stencils (direct visual nod to bfcm.shopify.com/skate!)
    if (isStartChunk) {
      const stencilPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(8.8, 4.4),
        new THREE.MeshBasicMaterial({ map: this.texStencil, transparent: true, depthWrite: false })
      );
      stencilPlane.rotation.x = -Math.PI / 2;
      stencilPlane.position.set(0, 0.03, -2.4);
      group.add(stencilPlane);

      // Welcome trail of coins straight ahead
      this.spawnCollectibleLine(chunk, 0, -14, -30, 5, 1.0, 'coin');
    }

    // Zone-specific environmental scenery on left & right of track
    this.buildZoneScenery(group, zoneIdx, index);

    // Gameplay obstacles, ramps, boost pads & configurable collectibles
    if (!isStartChunk) {
      this.populateGameplay(chunk);
      this.populateCollectibles(chunk);
    }

    return chunk;
  }

  private buildZoneScenery(group: THREE.Group, zoneIdx: number, index: number) {
    if (zoneIdx === 0) {
      // ZONE 1: SUNLIT PLAZA — white concrete terraces, mint awnings, ivy, checkered skate bowls, palms, billboards
      this.addOutlinedBox(group, 9.5, 5.2, 16, this.matCream, -11.5, 2.1, -10, 0.22);
      // Striped mint awning roof
      this.addOutlinedBox(group, 10.2, 0.8, 16.6, this.matStripeMint, -11.5, 5.0, -10, 0.25);
      // Hanging green ivy clusters along terrace roofline & flanks (clear of billboard text!)
      const vineSpots = [
        [-6.65, 4.65, -2.8],
        [-6.65, 4.55, -4.6],
        [-6.65, 4.75, -10.0],
        [-6.65, 4.55, -15.4],
        [-6.65, 4.35, -17.2],
      ];
      for (const [vx, vy, vz] of vineSpots) {
        const vine = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 0), this.matLeaf);
        vine.position.set(vx, vy, vz);
        vine.scale.set(0.65, 0.95, 0.95);
        group.add(vine);
      }
      // Billboard on terrace
      if (index % 2 === 0) {
        const bTex = index % 4 === 0 ? this.texBillboard1 : this.texBillboard2;
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 3.6, 8.2),
          new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.45 })
        );
        board.position.set(-6.6, 2.5, -10);
        group.add(board);
      }
      // Checkered skate quarter-pipe on right promenade + palm tree + checkered flag
      this.addOutlinedBox(group, 4.6, 2.2, 10, this.matCheckered, 8.6, 0.6, -18, 0.25);
      this.addPalmTree(group, 7.6, 0, -6);
      this.addPalmTree(group, -7.8, 0, -28);
      this.addFlagBanner(group, 6.4, -27, this.matCheckered);
      this.addFlagBanner(group, -6.4, -24, this.matCheckeredTeal);
    } else if (zoneIdx === 1) {
      // ZONE 2: HARBOUR PIER — pastel shipping containers, towering harbour cranes, wooden pilings
      const containerColors = [this.matCoral, this.matBlue, this.matAmber, this.matTeal];
      const matA = containerColors[index % containerColors.length];
      const matB = containerColors[(index + 2) % containerColors.length];
      this.addOutlinedBox(group, 5.5, 4.2, 13, matA, -10.5, 2.1, -12, 0.28);
      this.addOutlinedBox(group, 5.5, 4.2, 11, matB, -10.5, 6.3, -13, 0.28);
      this.addOutlinedBox(group, 5.0, 3.8, 10, matB, 9.6, 1.9, -24, 0.28);
      // Towering white coastal harbour crane
      if (index % 2 === 0) {
        const crane = new THREE.Group();
        crane.position.set(-14, 0, -26);
        this.addOutlinedBox(crane, 1.6, 22, 1.6, this.matCream, 0, 11, 0, 0.25);
        this.addOutlinedBox(crane, 22, 1.5, 1.6, this.matAmber, 9, 21, 0, 0.25);
        this.addOutlinedBox(crane, 2.8, 2.2, 2.8, this.matDark, 14, 18.8, 0, 0.2);
        group.add(crane);
      }
      this.addFlagBanner(group, 6.4, -9, this.matStripeCoral);
    } else if (zoneIdx === 2) {
      // ZONE 3: BOTANICAL VIADUCT — white stone arches, cascading turquoise waterfalls, glass domes, solar panels
      // Left cliff with turquoise cascading waterfall!
      this.addOutlinedBox(group, 9, 14, 18, this.matCream, -12.5, 6.5, -18, 0.18);
      const wfMat = new THREE.MeshStandardMaterial({
        color: 0x38e8d8,
        emissive: 0x06b6d4,
        emissiveIntensity: 0.35,
        roughness: 0.2,
      });
      const wf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 13, 5.8), wfMat);
      wf.position.set(-7.8, 6.2, -18);
      group.add(wf);
      this.waterfalls.push(wf);
      // Overhead botanical arch spanning track
      if (index % 2 === 0) {
        this.addOutlinedBox(group, 1.2, 9.5, 1.6, this.matCream, -6.2, 4.7, -8, 0.25);
        this.addOutlinedBox(group, 1.2, 9.5, 1.6, this.matCream, 6.2, 4.7, -8, 0.25);
        this.addOutlinedBox(group, 13.8, 1.3, 1.8, this.matCream, 0, 9.6, -8, 0.25);
        for (let vx = -5; vx <= 5; vx += 2) {
          const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.9, 0), this.matLeaf);
          leaf.position.set(vx, 8.9, -8);
          group.add(leaf);
        }
      }
      // Glass greenhouse dome on right
      const dome = new THREE.Mesh(new THREE.SphereGeometry(4.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.matGlass);
      dome.position.set(10.8, 0, -24);
      group.add(dome);
      this.addPalmTree(group, 7.6, 0, -10);
    } else {
      // ZONE 4: GOLDEN SUNSET DOME — luminous kinetic light arcs overhead, neon speed gates, illuminated glass pylons
      const arc = new THREE.Mesh(new THREE.TorusGeometry(10.8, 0.36, 8, 28, Math.PI), this.matSunsetArc);
      arc.position.set(0, 0.2, -18);
      group.add(arc);
      this.sunsetArcs.push(arc);

      const pylonL = this.addOutlinedBox(group, 2.2, 9.5, 2.2, this.matDark, -8.5, 4.7, -10, 0.3);
      const glowL = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.4), this.matBoost);
      glowL.position.y = 3.2;
      pylonL.add(glowL);

      const pylonR = this.addOutlinedBox(group, 2.2, 7.5, 2.2, this.matDark, 8.5, 3.7, -26, 0.3);
      const glowR = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 2.4), this.matSunsetArc);
      glowR.position.y = 2.4;
      pylonR.add(glowR);

      if (index % 2 === 1) {
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(0.4, 3.6, 8.2),
          new THREE.MeshStandardMaterial({ map: this.texBillboard3, roughness: 0.4 })
        );
        board.position.set(-7.6, 4.4, -26);
        group.add(board);
      }
    }
  }

  private addPalmTree(parent: THREE.Object3D, x: number, y: number, z: number) {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 5.4, 7), this.matTrunk);
    trunk.position.y = 2.7;
    trunk.rotation.z = x > 0 ? -0.1 : 0.1;
    trunk.castShadow = true;
    g.add(trunk);
    for (let i = 0; i < 6; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 3.0, 4), this.matLeaf);
      frond.position.set(x > 0 ? -0.2 : 0.2, 5.2, 0);
      frond.rotation.y = (i * Math.PI * 2) / 6;
      frond.rotation.z = 1.15;
      frond.castShadow = true;
      g.add(frond);
    }
    parent.add(g);
  }

  private addFlagBanner(parent: THREE.Object3D, x: number, z: number, mat: THREE.Material) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.2, 6), this.matDark);
    pole.position.set(x, 3.1, z);
    parent.add(pole);
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 1.3), mat);
    cloth.position.set(x, 4.6, z - 0.7);
    parent.add(cloth);
  }

  private populateGameplay(chunk: TrackChunk) {
    // Deterministic-friendly lively variety per chunk
    const pattern = chunk.index % 5;

    // Helper: add low jumpable barrier
    const addLow = (laneIdx: number, localZ: number) => {
      const x = LANES[laneIdx];
      const m = this.addOutlinedBox(chunk.group, 2.5, 1.1, 1.1, this.matCheckered, x, 0.55, localZ, 0.35);
      // Warning top stripe
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.18, 1.15), this.matAmber);
      cap.position.y = 0.56;
      m.add(cap);
      chunk.obstacles.push({
        type: 'low',
        x,
        z: chunk.zStart + localZ,
        halfW: 1.12,
        halfD: 0.52,
        minY: 0,
        maxY: 1.08,
        mesh: m,
      });
    };

    // Helper: add high slide-under gantry arch
    const addHigh = (laneIdx: number, localZ: number) => {
      const x = LANES[laneIdx];
      const holder = new THREE.Group();
      holder.position.set(x, 0, localZ);
      this.addOutlinedBox(holder, 0.25, 3.2, 0.35, this.matDark, -1.35, 1.6, 0, 0.2);
      this.addOutlinedBox(holder, 0.25, 3.2, 0.35, this.matDark, 1.35, 1.6, 0, 0.2);
      const beamMat = chunk.zoneIdx === 2 ? this.matLeaf : this.matStripeCoral;
      this.addOutlinedBox(holder, 3.0, 1.25, 0.85, beamMat, 0, 2.25, 0, 0.35);
      chunk.group.add(holder);
      chunk.obstacles.push({
        type: 'high',
        x,
        z: chunk.zStart + localZ,
        halfW: 1.25,
        halfD: 0.45,
        minY: 1.35,
        maxY: 3.1,
        mesh: holder,
      });
    };

    // Helper: add tall block (dodge left/right)
    const addTall = (laneIdx: number, localZ: number) => {
      const x = LANES[laneIdx];
      const mat = chunk.zoneIdx === 1 ? this.matCoral : chunk.zoneIdx === 3 ? this.matDark : this.matTeal;
      const m = this.addOutlinedBox(chunk.group, 2.4, 2.6, 2.2, mat, x, 1.3, localZ, 0.35);
      chunk.obstacles.push({
        type: 'tall',
        x,
        z: chunk.zStart + localZ,
        halfW: 1.1,
        halfD: 1.0,
        minY: 0,
        maxY: 2.6,
        mesh: m,
      });
    };

    // Helper: add climbable checkered launch ramp + elevated sky deck
    const addRampDeck = (laneIdx: number, localZFront: number) => {
      const x = LANES[laneIdx];
      const rampLen = 6.5;
      const deckLen = 11.0;
      const height = 2.3;

      // Visual sloped ramp
      const slopeLen = Math.hypot(rampLen, height);
      const slope = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.32, slopeLen), this.matCheckered);
      slope.position.set(x, height / 2 - 0.1, localZFront - rampLen / 2);
      slope.rotation.x = Math.atan2(height, rampLen);
      slope.castShadow = true;
      slope.receiveShadow = true;
      chunk.group.add(slope);

      chunk.obstacles.push({
        type: 'ramp',
        x,
        z: chunk.zStart + localZFront - rampLen / 2,
        halfW: 1.45,
        halfD: rampLen / 2,
        minY: 0,
        maxY: height,
        rampStartZ: chunk.zStart + localZFront,
        rampEndZ: chunk.zStart + localZFront - rampLen,
        mesh: slope,
      });

      // Elevated deck platform
      const deckCenterLocalZ = localZFront - rampLen - deckLen / 2;
      const deckMesh = this.addOutlinedBox(chunk.group, 2.85, 0.45, deckLen, this.matCream, x, height - 0.22, deckCenterLocalZ, 0.3);
      // Supports under deck
      this.addOutlinedBox(chunk.group, 0.32, height, 0.32, this.matDark, x - 1.1, height / 2, localZFront - rampLen - 1.2, 0.15);
      this.addOutlinedBox(chunk.group, 0.32, height, 0.32, this.matDark, x + 1.1, height / 2, localZFront - rampLen - deckLen + 1.2, 0.15);

      chunk.obstacles.push({
        type: 'deck',
        x,
        z: chunk.zStart + deckCenterLocalZ,
        halfW: 1.45,
        halfD: deckLen / 2,
        minY: height - 0.5,
        maxY: height,
        mesh: deckMesh,
      });

      // High-value Prism Gems lined along top of the elevated deck!
      const cfg = this.collectibleFactory.getConfig();
      if (cfg.enableGems) {
        this.spawnCollectibleLine(chunk, x, localZFront - rampLen - 1.5, localZFront - rampLen - deckLen + 1.2, 4, height + 0.95, 'gem');
      } else if (cfg.enableCoins) {
        this.spawnCollectibleLine(chunk, x, localZFront - rampLen - 1.5, localZFront - rampLen - deckLen + 1.2, 4, height + 0.95, 'coin');
      }
    };

    // Helper: boost pad on floor
    const addBoostPad = (laneIdx: number, localZ: number) => {
      const x = LANES[laneIdx];
      const pad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 3.8), this.matBoost);
      pad.position.set(x, 0.06, localZ);
      chunk.group.add(pad);
      chunk.obstacles.push({
        type: 'boost',
        x,
        z: chunk.zStart + localZ,
        halfW: 1.2,
        halfD: 1.9,
        minY: 0,
        maxY: 0.4,
        mesh: pad,
      });
    };

    if (pattern === 0) {
      addLow(1, -10);
      addTall(0, -22);
      addHigh(2, -24);
      addBoostPad(1, -30);
    } else if (pattern === 1) {
      addRampDeck(0, -7);
      addLow(2, -16);
      addTall(1, -27);
    } else if (pattern === 2) {
      addHigh(1, -10);
      addLow(0, -20);
      addLow(2, -20);
      addBoostPad(2, -31);
    } else if (pattern === 3) {
      addRampDeck(2, -8);
      addHigh(0, -14);
      addLow(1, -28);
    } else {
      addTall(0, -10);
      addTall(2, -10);
      addHigh(1, -21);
      addLow(0, -30);
      addBoostPad(1, -32);
    }
  }

  private populateCollectibles(chunk: TrackChunk) {
    const cfg = this.collectibleFactory.getConfig();
    const mult = this.collectibleFactory.getDensityMultiplier();

    // Primary coin trails along safe lanes
    if (cfg.enableCoins) {
      const laneA = (chunk.index + 1) % 3;
      const count = Math.max(3, Math.round(5 * mult));
      this.spawnCollectibleLine(chunk, LANES[laneA], -5, -31, count, 1.0, 'coin');

      if (mult >= 1.4) {
        const laneB = (chunk.index + 2) % 3;
        this.spawnCollectibleLine(chunk, LANES[laneB], -8, -28, Math.round(4 * mult * 0.7), 1.0, 'coin');
      }
    }

    // Extra mid-air jump arc of Prism Gems
    if (cfg.enableGems && chunk.index % 2 === 0) {
      const gemLane = chunk.index % 3;
      for (let i = 0; i < 3; i++) {
        const t = i / 2;
        const arcY = 1.3 + Math.sin(t * Math.PI) * 1.65;
        this.spawnSingleCollectible(chunk, LANES[gemLane], -12 - i * 3.0, arcY, 'gem');
      }
    }

    // R-U-S-H Bonus Letter every 3 chunks
    if (cfg.enableLetters && chunk.index % 3 === 1) {
      const letters = ['R', 'U', 'S', 'H'];
      const ch = letters[this.letterCursor % letters.length];
      this.letterCursor++;
      const lane = (chunk.index + 2) % 3;
      this.spawnSingleCollectible(chunk, LANES[lane], -18, 1.35, 'letter', ch);
    }

    // Power-ups every 4 chunks
    const enabledPowerups: CollectibleKind[] = [];
    if (cfg.enableMagnet) enabledPowerups.push('magnet');
    if (cfg.enableShield) enabledPowerups.push('shield');
    if (cfg.enableTurbo) enabledPowerups.push('turbo');

    if (enabledPowerups.length > 0 && chunk.index % 4 === 2) {
      const pick = enabledPowerups[Math.floor(chunk.index / 4) % enabledPowerups.length];
      const lane = (chunk.index + 1) % 3;
      this.spawnSingleCollectible(chunk, LANES[lane], -26, 1.4, pick);
    }
  }

  private spawnCollectibleLine(
    chunk: TrackChunk,
    x: number,
    localZStart: number,
    localZEnd: number,
    count: number,
    y: number,
    kind: CollectibleKind
  ) {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const lz = THREE.MathUtils.lerp(localZStart, localZEnd, t);
      this.spawnSingleCollectible(chunk, x, lz, y, kind);
    }
  }

  private spawnSingleCollectible(
    chunk: TrackChunk,
    x: number,
    localZ: number,
    y: number,
    kind: CollectibleKind,
    letter?: string
  ) {
    const mesh = this.collectibleFactory.createMesh(kind, letter);
    mesh.position.set(x, y, localZ);
    chunk.group.add(mesh);
    chunk.collectibles.push({
      mesh,
      kind,
      letter,
      collected: false,
      baseY: y,
      spinSpeed: kind === 'gem' ? 2.6 : kind === 'coin' ? 2.2 : 1.9,
    });
  }

  public updateBackdropAndEffects(dt: number, elapsed: number, playerZ: number, targetZoneIdx: number) {
    // Keep backdrop anchored to player Z so the horizon stays grand & timeless
    this.backdropGroup.position.z = playerZ;

    // Spin offshore wind turbines
    for (let i = 0; i < this.turbineRotors.length; i++) {
      this.turbineRotors[i].rotation.z -= dt * (0.85 + (i % 3) * 0.18);
    }

    // Spin Solar Horizon Globe
    this.solarGlobe.rotation.y += dt * 0.22;

    // Bob sailboats gently
    for (let i = 0; i < this.sailboats.length; i++) {
      this.sailboats[i].rotation.z = Math.sin(elapsed * 1.4 + i) * 0.08;
      this.sailboats[i].position.y = -3.0 + Math.sin(elapsed * 1.8 + i * 1.3) * 0.14;
    }

    // Drift clouds gently
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].position.x += Math.sin(elapsed * 0.12 + i) * dt * 0.4;
    }

    // Scroll ocean sparkles
    this.oceanTex.offset.y = (elapsed * 0.08) % 1;
    this.oceanTex.offset.x = (elapsed * 0.02) % 1;

    // Glide elevated sky-train along left monorail viaduct
    this.monorailTrain.position.z += dt * 16;
    if (this.monorailTrain.position.z > 20) {
      this.monorailTrain.position.z = -240;
    }

    // Shimmer waterfalls & sunset arcs
    for (const wf of this.waterfalls) {
      const mat = wf.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.25 + Math.sin(elapsed * 6) * 0.14;
    }

    // Smoothly blend sky & ocean palette toward target zone
    const zTheme = ZONES[targetZoneIdx] || ZONES[0];
    const rate = Math.min(1, dt * 1.6);
    (this.skyMat.uniforms.topColor.value as THREE.Color).lerp(new THREE.Color(zTheme.skyTop), rate);
    (this.skyMat.uniforms.bottomColor.value as THREE.Color).lerp(new THREE.Color(zTheme.skyBottom), rate);
    this.oceanMat.color.lerp(new THREE.Color(zTheme.oceanColor), rate);
    this.cloudMat.color.lerp(new THREE.Color(zTheme.cloudTint), rate);

    // Animate all collectibles in active chunks
    for (const chunk of this.chunks) {
      for (const c of chunk.collectibles) {
        if (c.collected) continue;
        c.mesh.rotation.y += dt * c.spinSpeed;
        c.mesh.position.y = c.baseY + Math.sin(elapsed * 3.6 + c.mesh.position.z * 0.4) * 0.15;
      }
    }
  }
}
