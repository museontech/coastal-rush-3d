import * as THREE from 'three';
import { SoundFX } from './audio';
import { CharacterController, CharacterLoadResult } from './characters';
import { CollectibleFactory } from './collectibles';
import { OpenWorldBuilder } from './openWorld';
import { BuiltInCharacterId, CharacterTuning, CollectibleConfig, HudSnapshot, RadarDot } from './types';
import { getZoneIndexAt, ZONES } from './zones';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FireworkRocket {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vy: number;
  targetY: number;
  color: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onZoneChange: (zoneIndex: number, zoneName: string, awakened: boolean) => void;
  onDistrictAwakenBanner: (zoneIndex: number, zoneName: string, detail: string) => void;
  onCallout: (text: string) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.Fog;

  public readonly audio = new SoundFX();
  public readonly collectibles = new CollectibleFactory();
  public readonly character = new CharacterController();
  private world: OpenWorldBuilder;

  private buffAura: THREE.Mesh;
  private particles: Particle[] = [];
  private rockets: FireworkRocket[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.18, 0);
  private rocketGeo = new THREE.SphereGeometry(0.28, 6, 6);
  private fireworkCooldown = 0;

  // Exploration state
  private isExploring = false;
  private showcaseMode = false;
  private currentZoneIdx = 0;
  private discoveredZones = new Set<number>([0]);

  // Dramatic cinematic camera & screen shake
  private cinematicTimer = 0;
  private cinematicFocus = new THREE.Vector3();
  private cameraShake = 0;

  // Player 3D free-roam physics
  private px = ZONES[0].spawnX;
  private py = ZONES[0].spawnY;
  private pz = ZONES[0].spawnZ;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private lastSafePos = new THREE.Vector3(ZONES[0].spawnX, ZONES[0].spawnY, ZONES[0].spawnZ);
  private isGrounded = true;
  private jumpsUsed = 0;
  private baseMoveSpeed = 7.5;

  // Orbit camera
  private cameraYaw = 0;
  private cameraPitch = 0.28;
  private cameraDist = 8.4;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Progress
  private score = 0;
  private collectedLetters = new Set<string>();
  private magnetTimer = 0;
  private bootsTimer = 0;
  private celebratedAll = false;

  // Input
  private keys = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveZ = 0;

  // Loop
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private hudThrottle = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog(ZONES[0].dormantFogColor, ZONES[0].fogNear, ZONES[0].fogFar);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      58,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      540
    );

    this.hemiLight = new THREE.HemisphereLight(0xcbd5e1, 0x64748b, 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xe2e8f0, ZONES[0].dormantSunIntensity);
    this.sunLight.position.set(28, 46, 26);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    const d = 48;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.character.container.position.set(this.px, this.py, this.pz);
    this.scene.add(this.character.container);

    this.buffAura = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xec4899, transparent: true, opacity: 0.65 })
    );
    this.buffAura.rotation.x = Math.PI / 2;
    this.buffAura.position.y = 0.25;
    this.buffAura.visible = false;
    this.character.container.add(this.buffAura);

    this.world = new OpenWorldBuilder(this.scene, this.collectibles);

    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    dom.addEventListener('wheel', this.onWheel, { passive: true });
  }

  private onResize = () => {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const code = e.code;
    this.keys.add(code);

    if (
      !this.isExploring &&
      !this.showcaseMode &&
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)
    ) {
      this.enterExploreMode();
    }

    if (this.isExploring && !this.showcaseMode && code === 'Space') {
      e.preventDefault();
      this.triggerJump();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam || this.showcaseMode) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.cameraYaw -= dx * 0.006;
    this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.0045, 0.08, 0.92);
  };

  private onPointerUp = () => {
    this.isDraggingCam = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.showcaseMode) return;
    this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.006, 4.8, 17.5);
  };

  public setVirtualInput(mx: number, mz: number) {
    this.virtualMoveX = mx;
    this.virtualMoveZ = mz;
    if ((Math.abs(mx) > 0.1 || Math.abs(mz) > 0.1) && !this.isExploring) {
      this.enterExploreMode();
    }
  }

  public triggerJump() {
    if (this.isGrounded) {
      this.vy = 11.8;
      this.isGrounded = false;
      this.jumpsUsed = 1;
      this.audio.playJump(false);
      this.spawnBurst(this.px, this.py + 0.12, this.pz, 0xffffff, 7);
    } else if (this.jumpsUsed < 2) {
      this.vy = 10.6;
      this.jumpsUsed = 2;
      this.audio.playJump(true);
      this.spawnBurst(this.px, this.py + 0.2, this.pz, 0x67e8f9, 9);
    }
  }

  public enterExploreMode() {
    this.isExploring = true;
    this.showcaseMode = false;
    this.emitHud();
  }

  public setShowcaseMode(active: boolean) {
    this.showcaseMode = active;
  }

  public setBaseMoveSpeed(speed: number) {
    this.baseMoveSpeed = THREE.MathUtils.clamp(speed, 4.0, 14.0);
    this.emitHud();
  }

  public selectBuiltInCharacter(preset: BuiltInCharacterId): CharacterLoadResult {
    return this.character.useBuiltIn(preset);
  }

  public async importCharacterFile(file: File): Promise<CharacterLoadResult> {
    return await this.character.loadFromFile(file);
  }

  public async importCharacterUrl(url: string): Promise<CharacterLoadResult> {
    return await this.character.loadFromUrl(url);
  }

  public updateCharacterTuning(partial: Partial<CharacterTuning>) {
    this.character.updateTuning(partial);
  }

  public updateCollectibles(partial: Partial<CollectibleConfig>) {
    this.collectibles.updateConfig(partial);
    this.world.refreshCollectibleMeshesPreserveProgress();
    this.celebratedAll = false;
    this.emitHud();
  }

  public respawnAllCollectibles() {
    this.score = 0;
    this.collectedLetters.clear();
    this.magnetTimer = 0;
    this.bootsTimer = 0;
    this.celebratedAll = false;
    this.world.respawnCollectibles();
    this.callbacks.onCallout('ALL COLLECTIBLES RESPAWNED!');
    this.emitHud();
  }

  public resetCollectibles() {
    this.collectibles.resetDefaults();
    this.respawnAllCollectibles();
  }

  public async importCustomCollectible(file: File): Promise<string> {
    const name = await this.collectibles.loadCustomCollectibleFile(file);
    this.world.refreshCollectibleMeshesPreserveProgress();
    return name;
  }

  public awakenAllInstantly() {
    this.world.awakenAllInstantly();
    this.audio.playAwakenWave();
    this.callbacks.onCallout('FULL COLOR MODE — ALL 4 DISTRICTS AWAKENED!');
    this.emitHud();
  }

  public resetWorldToDormant() {
    this.world.resetAllWorldEvents();
    this.respawnAllCollectibles();
    this.teleportToZone(0);
    this.callbacks.onCallout('PARK RESET TO DORMANT MODE!');
    this.emitHud();
  }

  public teleportToZone(zoneIdx: number) {
    const z = ZONES[zoneIdx] || ZONES[0];
    this.px = z.spawnX;
    this.py = z.spawnY + 0.3;
    this.pz = z.spawnZ;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.lastSafePos.set(this.px, z.spawnY, this.pz);
    this.character.container.position.set(this.px, this.py, this.pz);

    const lookDx = z.centerX - z.spawnX;
    const lookDz = z.centerZ - z.spawnZ;
    if (Math.hypot(lookDx, lookDz) > 0.5) {
      this.cameraYaw = Math.atan2(-lookDx, -lookDz);
      this.character.setYawImmediate(this.cameraYaw);
    }

    this.currentZoneIdx = zoneIdx;
    this.discoveredZones.add(zoneIdx);
    this.audio.playZoneShift();
    this.callbacks.onZoneChange(zoneIdx, z.name, this.world.awakenedZones.has(zoneIdx));
    this.spawnBurst(this.px, this.py + 0.8, this.pz, 0x67e8f9, 12);
    this.emitHud();
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number, spread = 4.5, gravity = 13) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.15) * Math.PI;
      const spd = 2.0 + Math.random() * spread;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          Math.cos(angle) * Math.cos(elev) * spd,
          Math.abs(Math.sin(elev)) * spd + 1.8,
          Math.sin(angle) * Math.cos(elev) * spd
        ),
        life: 0.55 + Math.random() * 0.4,
        maxLife: 0.95,
        gravity,
      });
    }
  }

  private launchFirework(originX: number, originZ: number) {
    const palette = [0xfb7185, 0x22d3ee, 0xfbbf24, 0x34d399, 0xc084fc, 0xffffff];
    const color = palette[Math.floor(Math.random() * palette.length)];
    const mesh = new THREE.Mesh(this.rocketGeo, new THREE.MeshBasicMaterial({ color }));
    const x = originX + (Math.random() - 0.5) * 38;
    const z = originZ + (Math.random() - 0.5) * 24;
    mesh.position.set(x, 3, z);
    this.scene.add(mesh);
    this.rockets.push({
      mesh,
      x,
      y: 3,
      z,
      vy: 18 + Math.random() * 7,
      targetY: 12 + Math.random() * 7,
      color,
    });
    if (this.currentZoneIdx === 3 || this.world.awakenedZones.size >= 4) {
      this.audio.playFirework();
    }
  }

  private updateFireworks(dt: number) {
    const sunsetAwake = this.world.awakenedZones.has(3);
    const allAwake = this.world.awakenedZones.size >= 4;

    if (sunsetAwake || allAwake) {
      this.fireworkCooldown -= dt;
      if (this.fireworkCooldown <= 0) {
        this.fireworkCooldown = allAwake ? 0.85 : 1.35;
        if (allAwake && Math.random() < 0.45) {
          this.launchFirework(this.px, this.pz - 12);
        } else {
          this.launchFirework(0, -84);
        }
      }
    }

    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.y += r.vy * dt;
      r.mesh.position.y = r.y;
      if (r.y >= r.targetY) {
        this.scene.remove(r.mesh);
        this.rockets.splice(i, 1);
        // Explode into vivid 3D starburst!
        this.spawnBurst(r.x, r.y, r.z, r.color, 20, 11.5, 6.5);
        this.spawnBurst(r.x, r.y, r.z, 0xffffff, 8, 7.0, 5.0);
      }
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
    }
  }

  private loop = (now: number) => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (!this.showcaseMode) {
      this.stepFreeRoam(dt);
    } else {
      this.character.update(dt, {
        moveSpeed: 0,
        targetYaw: null,
        turnDelta: 0,
        isGrounded: true,
        vy: 0,
        showcaseSpin: true,
      });
    }

    this.updateFireworks(dt);
    this.updateParticles(dt);
    this.world.updateAnimations(dt, this.elapsed, this.currentZoneIdx);
    this.updateLightingAndCamera(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private stepFreeRoam(dt: number) {
    if (this.keys.has('KeyQ')) this.cameraYaw += dt * 1.9;
    if (this.keys.has('KeyE')) this.cameraYaw -= dt * 1.9;
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.bootsTimer > 0) this.bootsTimer = Math.max(0, this.bootsTimer - dt);
    if (this.cinematicTimer > 0) this.cinematicTimer = Math.max(0, this.cinematicTimer - dt);

    let inputX = this.virtualMoveX;
    let inputZ = this.virtualMoveZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) inputX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) inputX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) inputZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) inputZ += 1;

    const mag = Math.hypot(inputX, inputZ);
    let desiredVx = 0;
    let desiredVz = 0;
    let targetYaw: number | null = null;
    let turnDelta = 0;

    if (this.isExploring && mag > 0.05) {
      const nx = inputX / Math.max(1, mag);
      const nz = inputZ / Math.max(1, mag);
      const sinY = Math.sin(this.cameraYaw);
      const cosY = Math.cos(this.cameraYaw);
      const worldDirX = nx * cosY + nz * sinY;
      const worldDirZ = -nx * sinY + nz * cosY;

      const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const speedMult = (sprinting ? 1.45 : 1.0) * (this.bootsTimer > 0 ? 1.32 : 1.0);
      const speed = this.baseMoveSpeed * speedMult;

      desiredVx = worldDirX * speed;
      desiredVz = worldDirZ * speed;
      targetYaw = Math.atan2(-worldDirX, -worldDirZ);

      let diff = targetYaw - this.character.getYaw();
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      turnDelta = diff;
    }

    const accel = this.isGrounded ? 12.5 : 5.5;
    this.vx = THREE.MathUtils.lerp(this.vx, desiredVx, Math.min(1, dt * accel));
    this.vz = THREE.MathUtils.lerp(this.vz, desiredVz, Math.min(1, dt * accel));

    const radius = 0.42;
    const stepAllowance = 0.58;

    const nextX = this.px + this.vx * dt;
    if (!this.collidesHorizontally(nextX, this.py, this.pz, radius, stepAllowance)) {
      this.px = nextX;
    } else {
      this.vx = 0;
    }

    const nextZ = this.pz + this.vz * dt;
    if (!this.collidesHorizontally(this.px, this.py, nextZ, radius, stepAllowance)) {
      this.pz = nextZ;
    } else {
      this.vz = 0;
    }

    this.px = THREE.MathUtils.clamp(this.px, -104, 104);
    this.pz = THREE.MathUtils.clamp(this.pz, -118, 44);

    const floorY = this.sampleFloorHeight(this.px, this.py, this.pz, radius);
    this.vy -= 28 * dt;
    this.py += this.vy * dt;

    if (floorY !== null && this.py <= floorY) {
      if (!this.isGrounded && this.vy < -5) {
        this.spawnBurst(this.px, floorY + 0.08, this.pz, 0xf4efe6, 5);
      }
      this.py = floorY;
      this.vy = 0;
      this.isGrounded = true;
      this.jumpsUsed = 0;
      if (floorY >= -0.2) {
        this.lastSafePos.set(this.px, floorY + 0.1, this.pz);
      }
    } else {
      this.isGrounded = false;
    }

    if (this.py < -2.35) {
      this.spawnBurst(this.px, -2.0, this.pz, 0x67e8f9, 14);
      this.audio.playSplash();
      this.px = this.lastSafePos.x;
      this.py = this.lastSafePos.y + 0.6;
      this.pz = this.lastSafePos.z;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      this.callbacks.onCallout('SPLASH! BACK ON DRY LAND');
    }

    const horizSpeed = Math.hypot(this.vx, this.vz);
    this.character.container.position.set(this.px, this.py, this.pz);
    this.character.update(dt, {
      moveSpeed: horizSpeed,
      targetYaw,
      turnDelta,
      isGrounded: this.isGrounded,
      vy: this.vy,
    });

    this.buffAura.visible = this.magnetTimer > 0 || this.bootsTimer > 0;
    if (this.buffAura.visible) {
      this.buffAura.rotation.z += dt * 3.0;
      (this.buffAura.material as THREE.MeshBasicMaterial).color.setHex(this.magnetTimer > 0 ? 0xec4899 : 0xf97316);
    }

    // Update all 4 Interactive District Drama Set-Pieces!
    this.world.updateSetPieces(dt, this.elapsed, this.px, this.py, this.pz, {
      onQuack: () => this.audio.playQuack(),
      onSplash: () => {
        this.audio.playSplash();
        this.spawnBurst(this.px, this.py + 0.8, this.pz, 0x67e8f9, 10);
      },
      onDuckRescued: (count, total) => {
        this.score += 150;
        this.spawnBurst(this.world.duckPoolCenter.x, 0.9, this.world.duckPoolCenter.z, 0xfacc15, 16);
        this.callbacks.onCallout(`DUCK RESCUED! (${count}/${total}) +150`);
        this.emitHud();
      },
      onCraneStart: () => {
        this.audio.playCraneStart();
        this.callbacks.onCallout('PORT CRANE ACTIVATED — INCOMING CRATE!');
        this.cinematicTimer = 2.0;
        this.cinematicFocus.set(74, 4, -20);
      },
      onCraneSmash: (x, y, z) => {
        this.audio.playCraneSmash();
        this.cameraShake = 0.85;
        this.spawnBurst(x, y, z, 0xfbbf24, 28, 9.5);
        this.spawnBurst(x, y, z, 0xf59e0b, 18, 7.5);
      },
      onDistrictAwaken: (zoneIdx, ox, oy, oz) => {
        const zt = ZONES[zoneIdx];
        this.score += 500;
        this.audio.playAwakenWave();
        this.cinematicTimer = 2.5;
        this.cinematicFocus.set(ox, oy + 2.5, oz);
        this.spawnBurst(ox, oy + 1.5, oz, zt.shockwaveColor, 30, 10.0);
        this.callbacks.onDistrictAwakenBanner(zoneIdx, zt.name, zt.questDoneText);

        // Launch celebratory burst if Sunset awakened OR all 4 districts awakened!
        if (zoneIdx === 3 || this.world.awakenedZones.size >= 4) {
          this.launchFirework(ox, oz);
          this.launchFirework(ox + 10, oz - 6);
        }
        if (this.world.awakenedZones.size >= 4) {
          this.score += 2000;
          this.callbacks.onCallout('ALL 4 DISTRICTS AWAKENED — GRAND FESTIVAL! +2,000!');
        }
        this.emitHud();
      },
      onSpawnBonusGems: (cx, y, cz, count) => {
        this.world.spawnDynamicGems(cx, y, cz, count, this.currentZoneIdx);
        this.emitHud();
      },
    });

    // Dynamic district detection as player walks freely across the peninsula
    const nextZone = getZoneIndexAt(this.px, this.pz);
    if (nextZone !== this.currentZoneIdx) {
      this.currentZoneIdx = nextZone;
      const firstTime = !this.discoveredZones.has(nextZone);
      this.discoveredZones.add(nextZone);
      this.audio.playZoneShift();
      this.callbacks.onZoneChange(nextZone, ZONES[nextZone].name, this.world.awakenedZones.has(nextZone));
      if (firstTime) {
        this.score += 150;
        this.callbacks.onCallout(`DISCOVERED ${ZONES[nextZone].name}! +150`);
      }
    }

    this.checkCollectibles(dt);

    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private collidesHorizontally(x: number, y: number, z: number, radius: number, stepAllowance: number): boolean {
    const playerHead = y + 1.68;
    const playerShin = y + stepAllowance;
    for (const b of this.world.solids) {
      if (x + radius <= b.minX || x - radius >= b.maxX) continue;
      if (z + radius <= b.minZ || z - radius >= b.maxZ) continue;
      if (b.maxY > playerShin && b.minY < playerHead) return true;
    }
    return false;
  }

  private sampleFloorHeight(x: number, y: number, z: number, radius: number): number | null {
    let bestY: number | null = null;
    const stepReach = y + 0.65;

    for (const b of this.world.solids) {
      if (!b.walkableTop) continue;
      if (x + radius * 0.75 < b.minX || x - radius * 0.75 > b.maxX) continue;
      if (z + radius * 0.75 < b.minZ || z - radius * 0.75 > b.maxZ) continue;
      if (b.maxY <= stepReach && (bestY === null || b.maxY > bestY)) {
        bestY = b.maxY;
      }
    }

    for (const r of this.world.ramps) {
      if (x + radius * 0.6 < r.minX || x - radius * 0.6 > r.maxX) continue;
      if (z + radius * 0.6 < r.minZ || z - radius * 0.6 > r.maxZ) continue;
      let t = 0;
      if (r.upDir === 'north') t = (r.maxZ - z) / Math.max(0.01, r.maxZ - r.minZ);
      else if (r.upDir === 'south') t = (z - r.minZ) / Math.max(0.01, r.maxZ - r.minZ);
      else if (r.upDir === 'east') t = (x - r.minX) / Math.max(0.01, r.maxX - r.minX);
      else t = (r.maxX - x) / Math.max(0.01, r.maxX - r.minX);
      t = THREE.MathUtils.clamp(t, 0, 1);
      const rampY = r.lowY + t * (r.highY - r.lowY);
      if (rampY <= stepReach + 0.25 && (bestY === null || rampY > bestY)) {
        bestY = rampY;
      }
    }
    return bestY;
  }

  private checkCollectibles(dt: number) {
    const cfg = this.collectibles.getConfig();
    let collectedNow = false;

    for (const c of this.world.collectibles) {
      if (c.collected) continue;
      const dx = c.mesh.position.x - this.px;
      const dy = c.mesh.position.y - (this.py + 0.95);
      const dz = c.mesh.position.z - this.pz;
      const distSq = dx * dx + dy * dy + dz * dz;

      if (this.magnetTimer > 0 && distSq < cfg.magnetRadius * cfg.magnetRadius) {
        c.mesh.position.x = THREE.MathUtils.lerp(c.mesh.position.x, this.px, dt * 8);
        c.mesh.position.y = THREE.MathUtils.lerp(c.mesh.position.y, this.py + 1.0, dt * 8);
        c.mesh.position.z = THREE.MathUtils.lerp(c.mesh.position.z, this.pz, dt * 8);
        c.baseY = c.mesh.position.y;
      }

      if (distSq < 1.85) {
        c.collected = true;
        c.mesh.visible = false;
        collectedNow = true;
        this.onCollectItem(c.kind, c.mesh.position.x, c.mesh.position.y, c.mesh.position.z, c.letter);
      }
    }

    if (collectedNow) {
      const remaining = this.world.collectibles.filter((i) => !i.collected).length;
      if (remaining === 0 && this.world.collectibles.length > 0 && !this.celebratedAll) {
        this.celebratedAll = true;
        this.score += 1500;
        this.audio.playAwakenWave();
        this.callbacks.onCallout('100% COLLECTIBLES FOUND! +1,500!');
        this.spawnBurst(this.px, this.py + 1.4, this.pz, 0xfbbf24, 28);
      }
      this.emitHud();
    }
  }

  private onCollectItem(kind: string, x: number, y: number, z: number, letter?: string) {
    const cfg = this.collectibles.getConfig();
    if (kind === 'coin') {
      this.score += cfg.coinPoints;
      this.audio.playCoin();
      this.spawnBurst(x, y, z, 0xfbbf24, 6);
    } else if (kind === 'gem') {
      this.score += cfg.coinPoints * 4;
      this.audio.playGem();
      this.callbacks.onCallout(`HIDDEN GEM! +${cfg.coinPoints * 4}`);
      this.spawnBurst(x, y, z, 0x22d3ee, 11);
    } else if (kind === 'letter' && letter) {
      this.collectedLetters.add(letter);
      this.score += 200;
      this.audio.playPowerup();
      this.spawnBurst(x, y, z, 0xfbbf24, 15);
      if (this.collectedLetters.size >= 4) {
        this.score += 1000;
        this.callbacks.onCallout('ALL R-U-S-H LETTERS FOUND! +1,000!');
        this.spawnBurst(x, y, z, 0xec4899, 24);
      } else {
        this.callbacks.onCallout(`SECRET LETTER "${letter}" FOUND!`);
      }
    } else if (kind === 'magnet') {
      this.magnetTimer = 14.0;
      this.audio.playPowerup();
      this.callbacks.onCallout('ITEM MAGNET ACTIVE (14s)!');
      this.spawnBurst(x, y, z, 0xec4899, 14);
    } else if (kind === 'boots') {
      this.bootsTimer = 12.0;
      this.audio.playBoost();
      this.callbacks.onCallout('SPEED BOOTS ACTIVE (12s)!');
      this.spawnBurst(x, y, z, 0xf97316, 14);
    }
  }

  private updateLightingAndCamera(dt: number) {
    const zTheme = ZONES[this.currentZoneIdx] || ZONES[0];
    const isAwake = this.world.awakenedZones.has(this.currentZoneIdx);
    const rate = Math.min(1, dt * 1.9);

    this.fog.color.lerp(new THREE.Color(isAwake ? zTheme.fogColor : zTheme.dormantFogColor), rate);
    this.sunLight.color.lerp(new THREE.Color(isAwake ? zTheme.sunColor : 0xe2e8f0), rate);
    this.sunLight.intensity = THREE.MathUtils.lerp(
      this.sunLight.intensity,
      isAwake ? zTheme.sunIntensity : zTheme.dormantSunIntensity,
      rate
    );
    this.hemiLight.color.lerp(new THREE.Color(isAwake ? zTheme.hemiSky : 0xcbd5e1), rate);
    this.hemiLight.groundColor.lerp(new THREE.Color(isAwake ? zTheme.hemiGround : 0x64748b), rate);

    this.sunLight.position.set(this.px + 26, this.py + 44, this.pz + 24);
    this.sunLight.target.position.set(this.px, this.py, this.pz);
    this.sunLight.target.updateMatrixWorld();

    if (this.showcaseMode) {
      const targetPos = new THREE.Vector3(this.px - 0.85, this.py + 1.8, this.pz + 4.2);
      this.camera.position.lerp(targetPos, dt * 6);
      this.camera.lookAt(this.px + 0.55, this.py + 1.05, this.pz);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 46, dt * 6);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Dramatic wide-angle pull-back sweep during District Awakening & Crane Crate Smash!
    if (this.cinematicTimer > 0) {
      const orbitA = this.cameraYaw + (2.5 - this.cinematicTimer) * 0.25;
      const desired = new THREE.Vector3(
        this.cinematicFocus.x + Math.sin(orbitA) * 19.5,
        this.cinematicFocus.y + 11.5,
        this.cinematicFocus.z + Math.cos(orbitA) * 19.5
      );
      if (this.cameraShake > 0) {
        this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
        desired.x += (Math.random() - 0.5) * this.cameraShake * 1.4;
        desired.y += (Math.random() - 0.5) * this.cameraShake * 1.1;
      }
      this.camera.position.lerp(desired, Math.min(1, dt * 4.5));
      this.camera.lookAt(this.cinematicFocus);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 66, dt * 4);
      this.camera.updateProjectionMatrix();
      return;
    }

    const horizDist = Math.cos(this.cameraPitch) * this.cameraDist;
    const vertDist = Math.sin(this.cameraPitch) * this.cameraDist + 1.65;
    const desiredCamPos = new THREE.Vector3(
      this.px + Math.sin(this.cameraYaw) * horizDist,
      Math.max(this.py + vertDist, 1.2),
      this.pz + Math.cos(this.cameraYaw) * horizDist
    );

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.5);
      desiredCamPos.x += (Math.random() - 0.5) * this.cameraShake * 1.1;
      desiredCamPos.y += (Math.random() - 0.5) * this.cameraShake * 0.9;
    }

    this.camera.position.lerp(desiredCamPos, Math.min(1, dt * 8.5));
    this.camera.lookAt(this.px, this.py + 1.45, this.pz);

    const targetFov = this.bootsTimer > 0 ? 64 : 58;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 5);
    this.camera.updateProjectionMatrix();
  }

  private buildHudSnapshot(): HudSnapshot {
    const z = ZONES[this.currentZoneIdx] || ZONES[0];
    const total = this.world.collectibles.length;
    const collectedCount = this.world.collectibles.filter((c) => c.collected).length;
    const cfg = this.collectibles.getConfig();
    const ducksRescued = this.world.getRescuedDuckCount();
    const isCurrentAwake = this.world.awakenedZones.has(this.currentZoneIdx);

    let currentQuestTitle = z.questPrompt;
    if (isCurrentAwake) {
      currentQuestTitle = z.questDoneText;
    } else if (this.currentZoneIdx === 0) {
      currentQuestTitle = `Chase Runaway Ducks into Pool (${ducksRescued}/4)`;
    }

    const radarDots: RadarDot[] = cfg.showRadarDots
      ? this.world.collectibles
          .filter((c) => !c.collected)
          .map((c) => ({ x: c.mesh.position.x, z: c.mesh.position.z, kind: c.kind }))
      : [];

    // Always mark uncompleted district drama objectives as pulsing star beacons on the mini-map!
    for (let zi = 0; zi < 4; zi++) {
      const qPos = this.world.getQuestMarkerPos(zi);
      if (qPos) radarDots.push({ x: qPos.x, z: qPos.z, kind: 'quest' });
    }

    return {
      isExploring: this.isExploring,
      score: Math.floor(this.score),
      collectedCount,
      totalCollectibles: total,
      zoneIndex: this.currentZoneIdx,
      zoneName: z.name,
      zoneAccent: isCurrentAwake ? z.accentHex : '#94a3b8',
      discoveredZones: Array.from(this.discoveredZones),
      awakenedZones: Array.from(this.world.awakenedZones),
      currentQuestTitle,
      currentQuestDone: isCurrentAwake,
      ducksRescued,
      collectedLetters: Array.from(this.collectedLetters),
      magnetRemaining: this.magnetTimer,
      bootsRemaining: this.bootsTimer,
      moveSpeed: this.baseMoveSpeed,
      playerX: this.px,
      playerZ: this.pz,
      playerYaw: this.character.getYaw(),
      cameraYaw: this.cameraYaw,
      radarDots,
      allCollected: total > 0 && collectedCount === total,
    };
  }

  private emitHud() {
    this.callbacks.onHudUpdate(this.buildHudSnapshot());
  }

  public dispose() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.renderer.dispose();
  }
}
