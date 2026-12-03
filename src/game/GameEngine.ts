import * as THREE from 'three';
import { SoundFX } from './audio';
import { CharacterController, CharacterLoadResult } from './characters';
import { CollectibleFactory } from './collectibles';
import { BuiltInCharacterId, CharacterTuning, CollectibleConfig, GameState, HudSnapshot } from './types';
import { WorldBuilder } from './world';
import { ZONE_LENGTH_METERS, ZONES } from './zones';

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onZoneChange: (zoneIndex: number, zoneName: string) => void;
  onCallout: (text: string) => void;
  onGameOver: (hud: HudSnapshot) => void;
}

const BEST_SCORE_KEY = 'coastal_rush_best_score_v1';
const BEST_DIST_KEY = 'coastal_rush_best_dist_v1';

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
  private world: WorldBuilder;

  private shieldAura: THREE.Mesh;
  private particles: Particle[] = [];
  private particleGeo = new THREE.OctahedronGeometry(0.16, 0);

  // Game state
  private state: GameState = 'menu';
  private showcaseMode = false;
  private autoZoneCycle = true;
  private manualZoneIdx = 0;
  private currentZoneIdx = 0;

  // Player physics
  private px = 0;
  private py = 0;
  private pz = 0;
  private vx = 0;
  private vy = 0;
  private forwardSpeed = 20;
  private isGrounded = true;
  private jumpsUsed = 0;
  private slideTimer = 0;

  // Score & buffs
  private score = 0;
  private distance = 0;
  private coinsCollected = 0;
  private collectedLetters = new Set<string>();
  private magnetTimer = 0;
  private turboTimer = 0;
  private padBoostTimer = 0;
  private invulnTimer = 0;
  private shieldActive = false;
  private bestScore = 0;
  private bestDistance = 0;

  // Input state
  private keys = new Set<string>();
  private touchStartX = 0;
  private touchStartY = 0;
  private swipeTargetX: number | null = null;

  // Loop
  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private cameraShake = 0;
  private hudThrottle = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
    this.bestDistance = Number(localStorage.getItem(BEST_DIST_KEY) || 0);

    // Renderer tuned for crisp high-FPS cel/solarpunk sunlight
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    // Scene & Lighting (matching the crisp sunny shadows + cool periwinkle fill of Shopify Skate!)
    this.scene = new THREE.Scene();
    this.fog = new THREE.Fog(ZONES[0].fogColor, ZONES[0].fogNear, ZONES[0].fogFar);
    this.scene.fog = this.fog;

    this.camera = new THREE.PerspectiveCamera(
      60,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      460
    );

    this.hemiLight = new THREE.HemisphereLight(ZONES[0].hemiSky, ZONES[0].hemiGround, ZONES[0].hemiIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(ZONES[0].sunColor, ZONES[0].sunIntensity);
    this.sunLight.position.set(22, 38, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 120;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Player & Shield Bubble
    this.scene.add(this.character.container);
    this.shieldAura = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.32, 1),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.34,
        wireframe: false,
      })
    );
    this.shieldAura.position.y = 1.0;
    this.shieldAura.visible = false;
    this.character.container.add(this.shieldAura);

    // World
    this.world = new WorldBuilder(this.scene, this.collectibles);
    this.world.resetWorld(0);

    this.bindEvents();
    this.emitHud();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('touchstart', this.onTouchStart, { passive: true });
    this.renderer.domElement.addEventListener('touchend', this.onTouchEnd, { passive: true });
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

    if (this.state === 'playing') {
      if (code === 'Space' || code === 'KeyW' || code === 'ArrowUp') {
        e.preventDefault();
        this.triggerJump();
      } else if (code === 'KeyS' || code === 'ArrowDown' || code === 'ShiftLeft' || code === 'ShiftRight') {
        e.preventDefault();
        this.triggerSlide();
      } else if (code === 'Escape' || code === 'KeyP') {
        this.togglePause();
      }
    } else if (this.state === 'gameover' && (code === 'Space' || code === 'Enter')) {
      e.preventDefault();
      this.startRun();
    } else if (this.state === 'menu' && !this.showcaseMode && (code === 'Space' || code === 'Enter')) {
      e.preventDefault();
      this.startRun();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onTouchStart = (e: TouchEvent) => {
    if (e.touches.length === 0) return;
    this.touchStartX = e.touches[0].clientX;
    this.touchStartY = e.touches[0].clientY;
  };

  private onTouchEnd = (e: TouchEvent) => {
    if (this.state !== 'playing' || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - this.touchStartX;
    const dy = e.changedTouches[0].clientY - this.touchStartY;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      this.triggerJump();
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      const step = dx > 0 ? 3.2 : -3.2;
      const base = this.swipeTargetX ?? this.px;
      this.swipeTargetX = THREE.MathUtils.clamp(base + step, -3.6, 3.6);
    } else if (dy < 0) {
      this.triggerJump();
    } else {
      this.triggerSlide();
    }
  };

  public startRun() {
    this.state = 'playing';
    this.showcaseMode = false;
    this.px = 0;
    this.py = 0;
    this.pz = 0;
    this.vx = 0;
    this.vy = 0;
    this.swipeTargetX = null;
    this.forwardSpeed = 20;
    this.isGrounded = true;
    this.jumpsUsed = 0;
    this.slideTimer = 0;
    this.score = 0;
    this.distance = 0;
    this.coinsCollected = 0;
    this.collectedLetters.clear();
    this.magnetTimer = 0;
    this.turboTimer = 0;
    this.padBoostTimer = 0;
    this.invulnTimer = 0;
    this.shieldActive = false;
    this.shieldAura.visible = false;
    this.currentZoneIdx = this.manualZoneIdx;

    this.world.resetWorld(this.currentZoneIdx);
    this.character.container.position.set(0, 0, 0);
    this.emitHud();
  }

  public getState(): GameState {
    return this.state;
  }

  public setShowcaseMode(active: boolean) {
    this.showcaseMode = active;
    if (active && this.state === 'playing') {
      this.state = 'paused';
      this.emitHud();
    }
  }

  public resumeFromPause() {
    if (this.state === 'paused') {
      this.showcaseMode = false;
      this.state = 'playing';
      this.emitHud();
    }
  }

  public togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
    } else if (this.state === 'paused') {
      this.showcaseMode = false;
      this.state = 'playing';
    }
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
    this.world.rebuildUpcomingCollectibles(this.pz);
  }

  public resetCollectibles() {
    this.collectibles.resetDefaults();
    this.world.rebuildUpcomingCollectibles(this.pz);
  }

  public async importCustomCollectible(file: File): Promise<string> {
    const name = await this.collectibles.loadCustomCollectibleFile(file);
    this.world.rebuildUpcomingCollectibles(this.pz);
    return name;
  }

  public setAutoZoneCycle(enabled: boolean) {
    this.autoZoneCycle = enabled;
  }

  public warpToZone(zoneIdx: number) {
    this.manualZoneIdx = zoneIdx;
    this.currentZoneIdx = zoneIdx;
    this.audio.playZoneShift();
    this.callbacks.onZoneChange(zoneIdx, ZONES[zoneIdx].name);
    if (this.state === 'menu' || this.state === 'gameover') {
      this.world.resetWorld(zoneIdx);
    } else {
      this.world.rebuildAheadForZone(this.pz, zoneIdx);
    }
    this.emitHud();
  }

  private triggerJump() {
    if (this.isGrounded) {
      this.vy = 13.6;
      this.isGrounded = false;
      this.jumpsUsed = 1;
      this.slideTimer = 0;
      this.audio.playJump(false);
      this.spawnBurst(this.px, this.py + 0.15, this.pz, 0xffffff, 8);
    } else if (this.jumpsUsed < 2) {
      this.vy = 12.2;
      this.jumpsUsed = 2;
      this.slideTimer = 0;
      this.audio.playJump(true);
      this.spawnBurst(this.px, this.py + 0.2, this.pz, 0x67e8f9, 10);
    }
  }

  private triggerSlide() {
    if (!this.isGrounded) {
      // Crisp fast-fall slam!
      this.vy = -24;
    }
    this.slideTimer = 0.65;
    this.audio.playSlide();
  }

  private spawnBurst(x: number, y: number, z: number, color: number, count: number) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x, y, z);
      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.2;
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(angle) * spd, 2.2 + Math.random() * 4.5, Math.sin(angle) * spd),
        life: 0.48 + Math.random() * 0.22,
        maxLife: 0.7,
      });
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
      p.vel.y -= 14 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 7;
      p.mesh.rotation.y += dt * 5;
      const sc = Math.max(0.01, p.life / p.maxLife);
      p.mesh.scale.setScalar(sc);
    }
  }

  private loop = (now: number) => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.state === 'playing') {
      this.stepGameplay(dt);
    } else {
      this.character.update(dt, {
        isPlaying: false,
        speed: 0,
        steerVel: 0,
        isGrounded: true,
        isSliding: false,
        vy: 0,
        showcaseSpin: this.showcaseMode,
      });
    }

    this.updateParticles(dt);
    this.world.updateBackdropAndEffects(dt, this.elapsed, this.pz, this.currentZoneIdx);
    this.updateLightingAndCamera(dt);

    this.renderer.render(this.scene, this.camera);
  };

  private stepGameplay(dt: number) {
    // Progressive speed curve + turbo/pad boosts
    const baseSpeed = Math.min(40, 20 + this.distance * 0.012);
    const boostAdd = (this.turboTimer > 0 ? 11 : 0) + (this.padBoostTimer > 0 ? 9 : 0);
    this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, baseSpeed + boostAdd, dt * 4.5);

    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
    if (this.padBoostTimer > 0) this.padBoostTimer = Math.max(0, this.padBoostTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);

    // Lateral steering
    let steerInput = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput += 1;

    if (steerInput !== 0) {
      this.swipeTargetX = null;
      this.vx = THREE.MathUtils.lerp(this.vx, steerInput * 13.5, dt * 16);
    } else if (this.swipeTargetX !== null) {
      const diff = this.swipeTargetX - this.px;
      this.vx = THREE.MathUtils.clamp(diff * 12, -15, 15);
      if (Math.abs(diff) < 0.08) this.swipeTargetX = null;
    } else {
      this.vx = THREE.MathUtils.lerp(this.vx, 0, dt * 15);
    }

    this.px = THREE.MathUtils.clamp(this.px + this.vx * dt, -4.55, 4.55);
    this.pz -= this.forwardSpeed * dt;
    this.distance = Math.floor(-this.pz);
    this.score += this.forwardSpeed * dt * 1.15;

    // Automatic dynamic biome/zone transitions every 240m (starting from chosen zone)
    if (this.autoZoneCycle) {
      const nextZone = (this.manualZoneIdx + Math.floor(this.distance / ZONE_LENGTH_METERS)) % ZONES.length;
      if (nextZone !== this.currentZoneIdx) {
        this.currentZoneIdx = nextZone;
        this.audio.playZoneShift();
        this.callbacks.onZoneChange(nextZone, ZONES[nextZone].name);
      }
    }

    // Determine dynamic ground elevation (elevated ramps & sky decks!)
    let floorY = 0;
    for (const chunk of this.world.chunks) {
      for (const ob of chunk.obstacles) {
        if (Math.abs(this.px - ob.x) > ob.halfW + 0.25) continue;
        if (ob.type === 'ramp' && ob.rampStartZ !== undefined && ob.rampEndZ !== undefined) {
          if (this.pz <= ob.rampStartZ + 0.5 && this.pz >= ob.rampEndZ - 0.4) {
            const t = THREE.MathUtils.clamp((ob.rampStartZ - this.pz) / (ob.rampStartZ - ob.rampEndZ), 0, 1);
            const rampY = t * ob.maxY;
            if (this.py >= rampY - 0.85) {
              floorY = Math.max(floorY, rampY);
            }
          }
        } else if (ob.type === 'deck') {
          if (Math.abs(this.pz - ob.z) <= ob.halfD + 0.35 && this.py >= ob.maxY - 0.85) {
            floorY = Math.max(floorY, ob.maxY);
          }
        }
      }
    }

    // Gravity & landing
    this.vy -= 35 * dt;
    this.py += this.vy * dt;
    if (this.py <= floorY) {
      if (!this.isGrounded && this.vy < -6) {
        this.spawnBurst(this.px, floorY + 0.1, this.pz, 0xf4efe6, 5);
      }
      this.py = floorY;
      this.vy = 0;
      this.isGrounded = true;
      this.jumpsUsed = 0;
    } else {
      this.isGrounded = false;
    }

    // Update character transform & animation
    this.character.container.position.set(this.px, this.py, this.pz);
    this.character.update(dt, {
      isPlaying: true,
      speed: this.forwardSpeed,
      steerVel: this.vx,
      isGrounded: this.isGrounded,
      isSliding: this.slideTimer > 0,
      vy: this.vy,
    });

    this.shieldAura.visible = this.shieldActive || this.turboTimer > 0;
    if (this.shieldAura.visible) {
      this.shieldAura.rotation.y += dt * 2.5;
      const mat = this.shieldAura.material as THREE.MeshStandardMaterial;
      mat.color.setHex(this.turboTimer > 0 ? 0xfbbf24 : 0x38bdf8);
    }

    // Recycle chunks ahead
    this.world.recycleIfNeeded(this.pz, this.currentZoneIdx);

    // Check collisions with obstacles & collectibles
    this.checkInteractions(dt);

    // Throttled HUD updates (~20 Hz)
    this.hudThrottle += dt;
    if (this.hudThrottle >= 0.05) {
      this.hudThrottle = 0;
      this.emitHud();
    }
  }

  private checkInteractions(dt: number) {
    const playerMinY = this.py;
    const playerMaxY = this.py + (this.slideTimer > 0 ? 0.92 : 1.72);
    const cfg = this.collectibles.getConfig();

    for (const chunk of this.world.chunks) {
      // 1. Obstacles & Boost Pads
      for (const ob of chunk.obstacles) {
        if (ob.type === 'ramp' || ob.type === 'deck') continue;
        const dx = Math.abs(this.px - ob.x);
        const dz = Math.abs(this.pz - ob.z);
        if (dx > ob.halfW + 0.32 || dz > ob.halfD + 0.32) continue;

        if (ob.type === 'boost') {
          if (!ob.boosted && this.py < 0.85) {
            ob.boosted = true;
            this.padBoostTimer = 1.65;
            this.score += 100;
            this.audio.playBoost();
            this.callbacks.onCallout('SPEED BOOST! +100');
            this.spawnBurst(this.px, this.py + 0.5, this.pz, 0x22d3ee, 14);
          }
          continue;
        }

        // Solid obstacle vertical overlap check
        if (playerMaxY > ob.minY + 0.12 && playerMinY < ob.maxY - 0.12) {
          if (this.turboTimer > 0 || this.invulnTimer > 0) {
            // Smash right through during Turbo or brief invulnerability!
            ob.mesh.visible = false;
            ob.minY = 999;
            this.score += 75;
            this.spawnBurst(ob.x, 1.0, ob.z, 0xfbbf24, 14);
            this.cameraShake = 0.25;
            continue;
          }
          if (this.shieldActive) {
            this.shieldActive = false;
            this.invulnTimer = 1.25;
            ob.mesh.visible = false;
            ob.minY = 999;
            this.cameraShake = 0.45;
            this.audio.playShieldBreak();
            this.callbacks.onCallout('SHIELD SAVED YOU!');
            this.spawnBurst(this.px, this.py + 1.0, this.pz, 0x38bdf8, 18);
            this.emitHud();
            continue;
          }
          this.handleGameOver();
          return;
        }
      }

      // 2. Collectibles (with Magnet pull!)
      for (const c of chunk.collectibles) {
        if (c.collected) continue;
        const worldX = c.mesh.position.x;
        const worldY = c.mesh.position.y;
        const worldZ = chunk.zStart + c.mesh.position.z;

        const distSq =
          (worldX - this.px) ** 2 +
          (worldY - (this.py + 0.95)) ** 2 +
          (worldZ - this.pz) ** 2;

        // Pull toward runner when Magnet is active
        if (this.magnetTimer > 0 && distSq < cfg.magnetRadius * cfg.magnetRadius) {
          c.mesh.position.x = THREE.MathUtils.lerp(c.mesh.position.x, this.px, dt * 11);
          c.mesh.position.y = THREE.MathUtils.lerp(c.mesh.position.y, this.py + 1.0, dt * 11);
          c.mesh.position.z = THREE.MathUtils.lerp(c.mesh.position.z, this.pz - chunk.zStart, dt * 11);
          c.baseY = c.mesh.position.y;
        }

        if (distSq < 1.65) {
          c.collected = true;
          c.mesh.visible = false;
          this.onCollect(c.kind, worldX, worldY, worldZ, c.letter);
        }
      }
    }
  }

  private onCollect(kind: string, x: number, y: number, z: number, letter?: string) {
    const cfg = this.collectibles.getConfig();
    this.coinsCollected++;

    if (kind === 'coin') {
      this.score += cfg.coinPoints;
      this.audio.playCoin();
      this.spawnBurst(x, y, z, 0xfbbf24, 6);
    } else if (kind === 'gem') {
      this.score += cfg.coinPoints * 4;
      this.audio.playGem();
      this.callbacks.onCallout(`PRISM GEM +${cfg.coinPoints * 4}`);
      this.spawnBurst(x, y, z, 0x22d3ee, 10);
    } else if (kind === 'letter' && letter) {
      this.collectedLetters.add(letter);
      this.score += 150;
      this.audio.playPowerup();
      this.spawnBurst(x, y, z, 0xfbbf24, 14);
      if (this.collectedLetters.size >= 4) {
        this.collectedLetters.clear();
        this.score += 1000;
        this.turboTimer = Math.max(this.turboTimer, 4.5);
        this.callbacks.onCallout('R-U-S-H COMPLETE! +1,000 FEVER!');
        this.spawnBurst(x, y, z, 0xec4899, 22);
      } else {
        this.callbacks.onCallout(`LETTER "${letter}" FOUND!`);
      }
    } else if (kind === 'magnet') {
      this.magnetTimer = 9.0;
      this.audio.playPowerup();
      this.callbacks.onCallout('MAGNET ACTIVE!');
      this.spawnBurst(x, y, z, 0xec4899, 14);
    } else if (kind === 'shield') {
      this.shieldActive = true;
      this.audio.playPowerup();
      this.callbacks.onCallout('ENERGY SHIELD ON!');
      this.spawnBurst(x, y, z, 0x38bdf8, 14);
    } else if (kind === 'turbo') {
      this.turboTimer = 5.5;
      this.audio.playBoost();
      this.callbacks.onCallout('TURBO STAR! INVINCIBLE');
      this.spawnBurst(x, y, z, 0xf97316, 16);
    }
    this.emitHud();
  }

  private handleGameOver() {
    this.state = 'gameover';
    this.cameraShake = 0.65;
    this.audio.playCrash();
    this.spawnBurst(this.px, this.py + 1.0, this.pz, 0xef6a5b, 20);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.bestScore) {
      this.bestScore = finalScore;
      try {
        localStorage.setItem(BEST_SCORE_KEY, String(this.bestScore));
      } catch {
        // ignore
      }
    }
    if (this.distance > this.bestDistance) {
      this.bestDistance = this.distance;
      try {
        localStorage.setItem(BEST_DIST_KEY, String(this.bestDistance));
      } catch {
        // ignore
      }
    }

    const snap = this.buildHudSnapshot();
    this.callbacks.onHudUpdate(snap);
    this.callbacks.onGameOver(snap);
  }

  private updateLightingAndCamera(dt: number) {
    const zTheme = ZONES[this.currentZoneIdx] || ZONES[0];
    const rate = Math.min(1, dt * 1.8);

    this.fog.color.lerp(new THREE.Color(zTheme.fogColor), rate);
    this.sunLight.color.lerp(new THREE.Color(zTheme.sunColor), rate);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, zTheme.sunIntensity, rate);
    this.hemiLight.color.lerp(new THREE.Color(zTheme.hemiSky), rate);
    this.hemiLight.groundColor.lerp(new THREE.Color(zTheme.hemiGround), rate);

    // Move sun shadow frustum smoothly with runner
    this.sunLight.position.set(this.px + 20, this.py + 36, this.pz + 16);
    this.sunLight.target.position.set(this.px, this.py, this.pz - 12);
    this.sunLight.target.updateMatrixWorld();

    // Camera positioning: Showcase close-up vs Dynamic Third-Person Runner Cam
    if (this.showcaseMode) {
      const targetPos = new THREE.Vector3(this.px - 0.8, this.py + 1.85, this.pz + 4.3);
      this.camera.position.lerp(targetPos, dt * 6);
      this.camera.lookAt(this.px + 0.55, this.py + 1.05, this.pz);
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 46, dt * 6);
      this.camera.updateProjectionMatrix();
      return;
    }

    const desiredCamPos =
      this.state === 'menu'
        ? new THREE.Vector3(0, 3.2, 5.8)
        : new THREE.Vector3(this.px * 0.62, this.py + 4.2, this.pz + 7.6);

    if (this.cameraShake > 0) {
      this.cameraShake = Math.max(0, this.cameraShake - dt * 2.2);
      desiredCamPos.x += (Math.random() - 0.5) * this.cameraShake * 0.9;
      desiredCamPos.y += (Math.random() - 0.5) * this.cameraShake * 0.7;
    }

    this.camera.position.lerp(desiredCamPos, dt * 8.5);
    const lookTarget =
      this.state === 'menu'
        ? new THREE.Vector3(0.4, 1.8, -14)
        : new THREE.Vector3(this.px * 0.4, this.py + 1.45, this.pz - 14);
    this.camera.lookAt(lookTarget);

    // Speed FOV kick!
    const targetFov =
      this.state !== 'playing' ? 58 : this.turboTimer > 0 || this.padBoostTimer > 0 ? 74 : 61 + (this.forwardSpeed - 20) * 0.3;
    this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, dt * 5);
    this.camera.updateProjectionMatrix();
  }

  private buildHudSnapshot(): HudSnapshot {
    const z = ZONES[this.currentZoneIdx] || ZONES[0];
    return {
      state: this.state,
      score: Math.floor(this.score),
      distance: this.distance,
      coins: this.coinsCollected,
      bestScore: this.bestScore,
      bestDistance: this.bestDistance,
      zoneIndex: this.currentZoneIdx,
      zoneName: z.name,
      zoneAccent: z.accentHex,
      collectedLetters: Array.from(this.collectedLetters),
      magnetRemaining: this.magnetTimer,
      shieldActive: this.shieldActive,
      turboRemaining: this.turboTimer,
      speedMultiplier: Number((this.forwardSpeed / 20).toFixed(2)),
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
    this.renderer.dispose();
  }
}
