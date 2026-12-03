import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { BuiltInCharacterId, CharacterTuning, DEFAULT_CHARACTER_TUNING } from './types';

interface ProceduralRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
}

export interface CharacterLoadResult {
  name: string;
  clipNames: string[];
  isExternal: boolean;
}

const TARGET_HEIGHT = 1.9;

function toonMat(color: number, emissive = 0x000000): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.08,
    emissive,
    emissiveIntensity: emissive ? 0.35 : 0,
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  withOutline = true
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  if (withOutline) {
    const edges = new THREE.EdgesGeometry(geo);
    const line = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.32 })
    );
    mesh.add(line);
  }
  return mesh;
}

/** Build stylized cel-inspired built-in runner (default "visor" matches the Shopify BFCM Skate vibe) */
function buildBuiltInRig(preset: BuiltInCharacterId): ProceduralRig {
  const palette =
    preset === 'visor'
      ? {
          helmet: 0xf4efe4,
          visor: 0x26348b,
          headphone: 0x2b4cc4,
          hoodie: 0x1d5ee6,
          emblem: 0xef4444,
          pants: 0x4b6b2b,
          shoe: 0x993d24,
          sole: 0xf8fafc,
          glove: 0xdbeafe,
        }
      : preset === 'mintbot'
        ? {
            helmet: 0x2eb8a6,
            visor: 0xfbbf24,
            headphone: 0x0f172a,
            hoodie: 0xf8f5ef,
            emblem: 0x0ea5e9,
            pants: 0x1e293b,
            shoe: 0x2eb8a6,
            sole: 0xffffff,
            glove: 0x94a3b8,
          }
        : {
            helmet: 0xfef3c7,
            visor: 0x0f172a,
            headphone: 0xef6a5b,
            hoodie: 0xef6a5b,
            emblem: 0xfbbf24,
            pants: 0x1e3a8a,
            shoe: 0x2eb8a6,
            sole: 0xffffff,
            glove: 0xfef3c7,
          };

  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.94;
  root.add(body);

  const mHoodie = toonMat(palette.hoodie);
  const mEmblem = toonMat(palette.emblem);
  const mPants = toonMat(palette.pants);
  const mHelmet = toonMat(palette.helmet);
  const mVisor = toonMat(palette.visor, preset === 'mintbot' ? 0xfbbf24 : 0x1d4ed8);
  const mPhone = toonMat(palette.headphone);
  const mShoe = toonMat(palette.shoe);
  const mSole = toonMat(palette.sole);
  const mGlove = toonMat(palette.glove);

  addBox(body, 0.56, 0.62, 0.34, mHoodie, 0, 0.16, 0);
  addBox(body, 0.44, 0.18, 0.16, mHoodie, 0, 0.42, 0.18);
  addBox(body, 0.24, 0.24, 0.04, mEmblem, 0, 0.16, 0.175, false);
  addBox(body, 0.58, 0.1, 0.36, toonMat(0x0f172a), 0, -0.14, 0, false);

  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);
  body.add(head);

  addBox(head, 0.48, 0.42, 0.44, mHelmet, 0, 0.12, 0);
  addBox(head, 0.34, 0.24, 0.04, mVisor, 0, 0.12, -0.22, false);
  addBox(head, 0.32, 0.22, 0.04, mVisor, 0, 0.12, 0.22, false);
  addBox(head, 0.14, 0.14, 0.14, mHelmet, -0.18, 0.38, 0);
  addBox(head, 0.14, 0.14, 0.14, mHelmet, 0.18, 0.38, 0);
  addBox(head, 0.08, 0.22, 0.2, mPhone, -0.27, 0.12, 0);
  addBox(head, 0.08, 0.22, 0.2, mPhone, 0.27, 0.12, 0);

  const makeArm = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.36, 0.38, 0);
    addBox(g, 0.19, 0.46, 0.2, mHoodie, 0, -0.2, 0);
    addBox(g, 0.15, 0.15, 0.16, mGlove, 0, -0.46, 0);
    body.add(g);
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const makeLeg = (side: -1 | 1) => {
    const g = new THREE.Group();
    g.position.set(side * 0.16, 0.82, 0);
    addBox(g, 0.24, 0.62, 0.26, mPants, 0, -0.32, 0);
    addBox(g, 0.06, 0.18, 0.16, mPants, side * 0.13, -0.28, 0, false);
    addBox(g, 0.24, 0.15, 0.36, mShoe, 0, -0.69, -0.04);
    addBox(g, 0.25, 0.06, 0.38, mSole, 0, -0.78, -0.04, false);
    root.add(g);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  return { root, body, head, leftArm, rightArm, leftLeg, rightLeg };
}

export class CharacterController {
  public readonly container = new THREE.Group();
  private readonly facingGroup = new THREE.Group();
  private readonly modelHolder = new THREE.Group();
  private readonly tuningWrapper = new THREE.Group();

  private builtInRig: ProceduralRig | null = null;
  private externalRoot: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private clips: THREE.AnimationClip[] = [];
  private activeAction: THREE.AnimationAction | null = null;

  private isExternal = false;
  private activeName = 'Retro Visor';
  private tuning: CharacterTuning = { ...DEFAULT_CHARACTER_TUNING };
  private baseNormalizedScale = 1;
  private baseGroundOffset = 0;

  private gltfLoader: GLTFLoader;
  private fbxLoader: FBXLoader;
  private objLoader: OBJLoader;

  private runPhase = 0;
  private currentYaw = 0;

  constructor() {
    this.container.add(this.facingGroup);
    this.facingGroup.add(this.modelHolder);
    this.modelHolder.add(this.tuningWrapper);

    this.gltfLoader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.7/');
    this.gltfLoader.setDRACOLoader(draco);
    this.fbxLoader = new FBXLoader();
    this.objLoader = new OBJLoader();

    this.useBuiltIn('visor');
  }

  public getTuning(): CharacterTuning {
    return { ...this.tuning };
  }

  public getActiveName(): string {
    return this.activeName;
  }

  public getClipNames(): string[] {
    return this.clips.map((c) => c.name || 'Unnamed Clip');
  }

  public getYaw(): number {
    return this.currentYaw;
  }

  public setYawImmediate(yaw: number) {
    this.currentYaw = yaw;
    this.facingGroup.rotation.y = yaw;
  }

  private clearCurrent() {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    this.activeAction = null;
    this.clips = [];
    while (this.tuningWrapper.children.length > 0) {
      this.tuningWrapper.remove(this.tuningWrapper.children[0]);
    }
    this.builtInRig = null;
    this.externalRoot = null;
  }

  public useBuiltIn(preset: BuiltInCharacterId): CharacterLoadResult {
    this.clearCurrent();
    this.isExternal = false;
    this.activeName =
      preset === 'visor' ? 'Retro Visor' : preset === 'mintbot' ? 'Solar Bot' : 'Coral Dash';
    this.builtInRig = buildBuiltInRig(preset);
    this.tuningWrapper.add(this.builtInRig.root);
    this.baseNormalizedScale = 1;
    this.baseGroundOffset = 0;
    this.tuning.rotationDeg = 0;
    this.tuning.scale = 1;
    this.tuning.yOffset = 0;
    this.tuning.selectedClip = 'auto';
    this.applyTuning();
    return { name: this.activeName, clipNames: [], isExternal: false };
  }

  public async loadFromFile(file: File): Promise<CharacterLoadResult> {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const blobUrl = URL.createObjectURL(file);
    try {
      return await this.loadFromUrl(blobUrl, ext, file.name);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  public async loadFromUrl(url: string, extHint?: string, displayName?: string): Promise<CharacterLoadResult> {
    const cleanUrl = url.split('?')[0].split('#')[0];
    const ext = (extHint || cleanUrl.split('.').pop() || 'glb').toLowerCase();

    let loadedScene: THREE.Object3D;
    let animations: THREE.AnimationClip[] = [];

    if (ext === 'glb' || ext === 'gltf') {
      const gltf = await this.gltfLoader.loadAsync(url);
      loadedScene = gltf.scene;
      animations = gltf.animations || [];
    } else if (ext === 'fbx') {
      const fbx = await this.fbxLoader.loadAsync(url);
      loadedScene = fbx;
      animations = (fbx as unknown as { animations?: THREE.AnimationClip[] }).animations || [];
    } else if (ext === 'obj') {
      loadedScene = await this.objLoader.loadAsync(url);
    } else {
      throw new Error(`Unsupported 3D format ".${ext}". Please use .glb, .gltf, .fbx, or .obj.`);
    }

    this.clearCurrent();
    this.isExternal = true;
    this.activeName = displayName || cleanUrl.split('/').pop() || 'Custom 3D Model';

    loadedScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });

    loadedScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(loadedScene);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.y, size.x, size.z, 0.001);
    const heightRef = size.y > 0.05 ? size.y : maxDim;
    const scaleFactor = TARGET_HEIGHT / heightRef;

    const pivot = new THREE.Group();
    loadedScene.position.set(-center.x, -box.min.y, -center.z);
    pivot.add(loadedScene);

    this.baseNormalizedScale = scaleFactor;
    this.baseGroundOffset = 0;
    this.externalRoot = pivot;
    this.tuningWrapper.add(pivot);

    this.tuning.rotationDeg = 180;
    this.tuning.scale = 1;
    this.tuning.yOffset = 0;
    this.tuning.selectedClip = 'auto';
    this.applyTuning();

    this.clips = animations;
    if (this.clips.length > 0) {
      this.mixer = new THREE.AnimationMixer(loadedScene);
      this.playClip('auto');
    }

    return {
      name: this.activeName,
      clipNames: this.getClipNames(),
      isExternal: true,
    };
  }

  public updateTuning(partial: Partial<CharacterTuning>) {
    this.tuning = { ...this.tuning, ...partial };
    this.applyTuning();
    if (partial.selectedClip !== undefined) {
      this.playClip(partial.selectedClip);
    }
  }

  private applyTuning() {
    const finalScale = this.baseNormalizedScale * this.tuning.scale;
    this.tuningWrapper.scale.setScalar(finalScale);
    this.tuningWrapper.rotation.y = THREE.MathUtils.degToRad(this.tuning.rotationDeg);
    this.tuningWrapper.position.y = this.baseGroundOffset + this.tuning.yOffset;
  }

  public playClip(clipSelector: string) {
    if (!this.mixer || this.clips.length === 0) return;
    let chosen: THREE.AnimationClip | undefined;
    if (clipSelector === 'none') {
      this.mixer.stopAllAction();
      this.activeAction = null;
      return;
    }
    if (clipSelector === 'auto') {
      chosen =
        this.clips.find((c) => /run|sprint|jog/i.test(c.name)) ||
        this.clips.find((c) => /walk|move|cycle/i.test(c.name)) ||
        this.clips[0];
    } else {
      chosen = this.clips.find((c) => (c.name || 'Unnamed Clip') === clipSelector) || this.clips[0];
    }
    if (!chosen) return;
    if (this.activeAction) {
      this.activeAction.stop();
    }
    this.activeAction = this.mixer.clipAction(chosen);
    this.activeAction.reset().play();
  }

  public update(
    dt: number,
    opts: {
      moveSpeed: number;
      targetYaw: number | null;
      turnDelta: number;
      isGrounded: boolean;
      vy: number;
      showcaseSpin?: boolean;
    }
  ) {
    if (opts.showcaseSpin) {
      this.modelHolder.rotation.y += dt * 0.9;
      this.modelHolder.rotation.z = THREE.MathUtils.lerp(this.modelHolder.rotation.z, 0, dt * 8);
      this.modelHolder.rotation.x = THREE.MathUtils.lerp(this.modelHolder.rotation.x, 0, dt * 8);
      this.modelHolder.position.y = Math.sin(performance.now() * 0.003) * 0.04;
      this.modelHolder.scale.set(1, 1, 1);
      if (this.mixer) this.mixer.update(dt * 0.65);
      return;
    }

    this.modelHolder.rotation.y = THREE.MathUtils.lerp(this.modelHolder.rotation.y, 0, dt * 10);

    // Smooth 360-degree facing rotation toward movement direction
    if (opts.targetYaw !== null) {
      let diff = opts.targetYaw - this.currentYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.currentYaw += diff * Math.min(1, dt * 12);
      this.facingGroup.rotation.y = this.currentYaw;
    }

    const moving = opts.moveSpeed > 0.35;

    if (this.mixer) {
      if (moving) {
        const rate = THREE.MathUtils.clamp(opts.moveSpeed / 8.5, 0.65, 1.65);
        this.mixer.update(dt * rate);
      } else {
        this.mixer.update(dt * 0.15);
      }
    }

    // Subtle banking on turns & relaxed forward lean while jogging
    const targetBank = moving ? THREE.MathUtils.clamp(-opts.turnDelta * 0.25, -0.22, 0.22) : 0;
    this.modelHolder.rotation.z = THREE.MathUtils.lerp(this.modelHolder.rotation.z, targetBank, dt * 10);

    const targetPitch = !opts.isGrounded
      ? THREE.MathUtils.clamp(opts.vy * 0.024, -0.22, 0.26)
      : moving
        ? -THREE.MathUtils.clamp(opts.moveSpeed * 0.011, 0.04, 0.15)
        : 0;
    this.modelHolder.rotation.x = THREE.MathUtils.lerp(this.modelHolder.rotation.x, targetPitch, dt * 10);

    const targetSy = !opts.isGrounded ? 1.06 : 1.0;
    const targetSxz = !opts.isGrounded ? 0.95 : 1.0;
    this.modelHolder.scale.y = THREE.MathUtils.lerp(this.modelHolder.scale.y, targetSy, dt * 12);
    this.modelHolder.scale.x = THREE.MathUtils.lerp(this.modelHolder.scale.x, targetSxz, dt * 12);
    this.modelHolder.scale.z = THREE.MathUtils.lerp(this.modelHolder.scale.z, targetSxz, dt * 12);

    if (!moving && opts.isGrounded) {
      // Relaxed idle breathing
      this.runPhase += dt * 2.3;
      this.modelHolder.position.y = Math.sin(this.runPhase) * 0.025;
      if (this.builtInRig) {
        this.builtInRig.leftArm.rotation.x = THREE.MathUtils.lerp(this.builtInRig.leftArm.rotation.x, Math.sin(this.runPhase) * 0.06, dt * 10);
        this.builtInRig.rightArm.rotation.x = THREE.MathUtils.lerp(this.builtInRig.rightArm.rotation.x, -Math.sin(this.runPhase) * 0.06, dt * 10);
        this.builtInRig.leftLeg.rotation.x = THREE.MathUtils.lerp(this.builtInRig.leftLeg.rotation.x, 0, dt * 10);
        this.builtInRig.rightLeg.rotation.x = THREE.MathUtils.lerp(this.builtInRig.rightLeg.rotation.x, 0, dt * 10);
        this.builtInRig.body.position.y = THREE.MathUtils.lerp(this.builtInRig.body.position.y, 0.94, dt * 10);
      }
      return;
    }

    // Relaxed, natural stride cadence proportional to actual walk/jog speed
    const strideFreq = 5.5 + opts.moveSpeed * 0.72;
    this.runPhase += dt * strideFreq;

    if (this.builtInRig) {
      if (opts.isGrounded) {
        const amp = THREE.MathUtils.clamp(opts.moveSpeed / 9.5, 0.35, 0.9);
        const s = Math.sin(this.runPhase) * amp;
        this.builtInRig.leftLeg.rotation.x = s * 0.85;
        this.builtInRig.rightLeg.rotation.x = -s * 0.85;
        this.builtInRig.leftArm.rotation.x = -s * 0.75;
        this.builtInRig.rightArm.rotation.x = s * 0.75;
        this.builtInRig.body.position.y = 0.94 + Math.abs(Math.cos(this.runPhase)) * 0.07 * amp;
        this.builtInRig.head.rotation.y = Math.sin(this.runPhase * 0.5) * 0.05;
      } else {
        this.builtInRig.leftLeg.rotation.x = 0.45;
        this.builtInRig.rightLeg.rotation.x = -0.3;
        this.builtInRig.leftArm.rotation.x = -0.75;
        this.builtInRig.rightArm.rotation.x = -0.75;
      }
      this.modelHolder.position.y = 0;
    } else if (this.isExternal && this.tuning.proceduralMotion) {
      if (opts.isGrounded) {
        const amp = THREE.MathUtils.clamp(opts.moveSpeed / 9.0, 0.35, 1.0);
        this.modelHolder.position.y = Math.abs(Math.sin(this.runPhase)) * 0.13 * amp;
        this.modelHolder.rotation.z += Math.cos(this.runPhase) * 0.05 * amp;
      } else {
        this.modelHolder.position.y = THREE.MathUtils.lerp(this.modelHolder.position.y, 0, dt * 10);
      }
    } else {
      this.modelHolder.position.y = 0;
    }
  }
}
