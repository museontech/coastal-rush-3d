import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { CollectibleConfig, CollectibleKind, CollectibleStyle, DEFAULT_COLLECTIBLE_CONFIG } from './types';
import { createLetterBadgeTexture } from './textures';

const STORAGE_KEY = 'coastal_rush_collectibles_v1';

export interface CollectibleItem {
  mesh: THREE.Object3D;
  kind: CollectibleKind;
  letter?: string;
  collected: boolean;
  baseY: number;
  spinSpeed: number;
}

export class CollectibleFactory {
  private config: CollectibleConfig;
  private customTemplate: THREE.Object3D | null = null;
  private customName = '';
  private gltfLoader: GLTFLoader;
  private letterTextures: Record<string, THREE.CanvasTexture> = {};

  private matGold = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.28,
    roughness: 0.25,
    metalness: 0.65,
  });
  private matGem = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 0.45,
    roughness: 0.15,
    metalness: 0.3,
  });
  private matCube = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0xec4899,
    emissiveIntensity: 0.4,
    roughness: 0.25,
    metalness: 0.45,
  });
  private matRing = new THREE.MeshStandardMaterial({
    color: 0x2eb8a6,
    emissive: 0x14b8a6,
    emissiveIntensity: 0.35,
    roughness: 0.22,
    metalness: 0.6,
  });
  private matMagnet = new THREE.MeshStandardMaterial({
    color: 0xec4899,
    emissive: 0xdb2777,
    emissiveIntensity: 0.45,
    roughness: 0.28,
  });
  private matShield = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.1,
    transparent: true,
    opacity: 0.88,
  });
  private matTurbo = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.6,
    roughness: 0.2,
  });

  private geoCoin = new THREE.CylinderGeometry(0.46, 0.46, 0.14, 18);
  private geoStar = new THREE.OctahedronGeometry(0.46, 0);
  private geoCube = new THREE.BoxGeometry(0.58, 0.58, 0.58);
  private geoRing = new THREE.TorusGeometry(0.42, 0.13, 10, 22);
  private geoGem = new THREE.OctahedronGeometry(0.52, 0);
  private geoLetter = new THREE.CylinderGeometry(0.54, 0.54, 0.14, 20);
  private geoMagnet = new THREE.TorusGeometry(0.42, 0.14, 10, 18, Math.PI * 1.25);
  private geoShield = new THREE.IcosahedronGeometry(0.54, 1);
  private geoTurbo = new THREE.DodecahedronGeometry(0.5, 0);

  constructor() {
    this.config = this.loadSavedConfig();
    this.gltfLoader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    this.gltfLoader.setDRACOLoader(draco);

    for (const ch of ['R', 'U', 'S', 'H']) {
      this.letterTextures[ch] = createLetterBadgeTexture(ch);
    }
  }

  private loadSavedConfig(): CollectibleConfig {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<CollectibleConfig>;
        return { ...DEFAULT_COLLECTIBLE_CONFIG, ...parsed, style: parsed.style === 'custom' ? 'coin' : (parsed.style ?? 'coin') };
      }
    } catch {
      // ignore storage errors
    }
    return { ...DEFAULT_COLLECTIBLE_CONFIG };
  }

  public getConfig(): CollectibleConfig {
    return { ...this.config };
  }

  public updateConfig(partial: Partial<CollectibleConfig>) {
    this.config = { ...this.config, ...partial };
    try {
      const toSave = { ...this.config, style: this.config.style === 'custom' ? 'coin' : this.config.style };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch {
      // ignore
    }
  }

  public resetDefaults() {
    this.customTemplate = null;
    this.customName = '';
    this.config = { ...DEFAULT_COLLECTIBLE_CONFIG };
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  public getCustomItemName(): string {
    return this.customName;
  }

  public async loadCustomCollectibleFile(file: File): Promise<string> {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.gltfLoader.loadAsync(url);
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      const maxDim = Math.max(size.x, size.y, size.z, 0.001);
      const wrapper = new THREE.Group();
      root.position.sub(center);
      wrapper.add(root);
      wrapper.scale.setScalar(0.95 / maxDim);
      wrapper.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          o.castShadow = true;
        }
      });
      this.customTemplate = wrapper;
      this.customName = file.name;
      this.config.style = 'custom';
      return file.name;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  public getDensityMultiplier(): number {
    switch (this.config.density) {
      case 'low':
        return 0.55;
      case 'normal':
        return 1.0;
      case 'rich':
        return 1.45;
      case 'fever':
        return 2.0;
    }
  }

  public createMesh(kind: CollectibleKind, letter?: string): THREE.Object3D {
    if (kind === 'coin') {
      return this.createPrimaryMesh(this.config.style);
    }
    if (kind === 'gem') {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(this.geoGem, this.matGem);
      mesh.scale.set(0.82, 1.25, 0.82);
      mesh.castShadow = true;
      g.add(mesh);
      return g;
    }
    if (kind === 'letter') {
      const ch = letter || 'R';
      const tex = this.letterTextures[ch] || this.letterTextures['R'];
      const matSide = this.matGold;
      const matFace = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.25 });
      const mesh = new THREE.Mesh(this.geoLetter, [matSide, matFace, matFace]);
      mesh.rotation.x = Math.PI / 2;
      mesh.castShadow = true;
      const g = new THREE.Group();
      g.add(mesh);
      return g;
    }
    if (kind === 'magnet') {
      const g = new THREE.Group();
      const m = new THREE.Mesh(this.geoMagnet, this.matMagnet);
      m.rotation.z = Math.PI * 0.85;
      m.castShadow = true;
      g.add(m);
      return g;
    }
    if (kind === 'shield') {
      const g = new THREE.Group();
      const m = new THREE.Mesh(this.geoShield, this.matShield);
      m.castShadow = true;
      const wire = new THREE.LineSegments(
        new THREE.EdgesGeometry(this.geoShield),
        new THREE.LineBasicMaterial({ color: 0xffffff })
      );
      m.add(wire);
      g.add(m);
      return g;
    }
    // turbo
    const g = new THREE.Group();
    const m = new THREE.Mesh(this.geoTurbo, this.matTurbo);
    m.castShadow = true;
    g.add(m);
    return g;
  }

  private createPrimaryMesh(style: CollectibleStyle): THREE.Object3D {
    if (style === 'custom' && this.customTemplate) {
      return this.customTemplate.clone(true);
    }
    const g = new THREE.Group();
    if (style === 'star') {
      const m = new THREE.Mesh(this.geoStar, this.matGold);
      m.scale.set(0.95, 1.15, 0.95);
      m.castShadow = true;
      g.add(m);
      return g;
    }
    if (style === 'cube') {
      const m = new THREE.Mesh(this.geoCube, this.matCube);
      m.rotation.set(0.45, 0.45, 0);
      m.castShadow = true;
      g.add(m);
      return g;
    }
    if (style === 'ring') {
      const m = new THREE.Mesh(this.geoRing, this.matRing);
      m.castShadow = true;
      g.add(m);
      return g;
    }
    // Default crisp Gold Solar Coin with dark outline rim
    const m = new THREE.Mesh(this.geoCoin, this.matGold);
    m.rotation.x = Math.PI / 2;
    m.castShadow = true;
    g.add(m);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.46, 0.045, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0x0f172a })
    );
    g.add(rim);
    return g;
  }
}
