import './styles.css';
import { GameEngine } from './game/GameEngine';
import { BuiltInCharacterId, CollectibleDensity, CollectibleStyle, HudSnapshot } from './game/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvasWrap = $('canvas-wrap');
const zoneNameEl = $('zone-name');
const zoneDotEl = $('zone-dot');
const hudCollected = $('hud-collected');
const hudTotal = $('hud-total');
const hudScore = $('hud-score');
const hudZones = $('hud-zones');
const rushLettersWrap = $('rush-letters');
const activeBuffsWrap = $('active-buffs');
const minimapCanvas = $<HTMLCanvasElement>('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d')!;

const overlayStart = $('overlay-start');
const exploreBar = $('explore-bar');
const mobileControls = $('mobile-controls');

const zoneBanner = $('zone-banner');
const zoneBannerTitle = $('zone-banner-title');
const calloutToast = $('callout-toast');

const btnPlay = $('btn-play');
const btnSound = $('btn-sound');
const iconSoundOn = $('icon-sound-on');
const iconSoundOff = $('icon-sound-off');

const btnCharacter = $('btn-character');
const btnCollectibles = $('btn-collectibles');
const btnZones = $('btn-zones');
const drawerCharacter = $('drawer-character');
const drawerCollectibles = $('drawer-collectibles');
const drawerZones = $('drawer-zones');

let bannerTimeout = 0;
let toastTimeout = 0;
let openDrawerId: string | null = null;

function showZoneBanner(name: string) {
  zoneBannerTitle.textContent = name;
  zoneBanner.classList.remove('hidden');
  window.clearTimeout(bannerTimeout);
  bannerTimeout = window.setTimeout(() => zoneBanner.classList.add('hidden'), 2200);
}

function showCallout(text: string) {
  calloutToast.textContent = text;
  calloutToast.classList.remove('hidden');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => calloutToast.classList.add('hidden'), 1800);
}

/** Render real-time 4-district coastal mini-map with scattered collectible radar dots & player arrow */
function drawMinimap(hud: HudSnapshot) {
  const ctx = minimapCtx;
  const w = minimapCanvas.width;
  const h = minimapCanvas.height;

  // World bounds mapped onto 152x152 minimap: x in [-105, 105], z in [-120, 46]
  const toMapX = (wx: number) => ((wx + 105) / 210) * w;
  const toMapY = (wz: number) => ((wz + 120) / 166) * h;

  // Ocean backdrop
  ctx.fillStyle = '#0e78ae';
  ctx.fillRect(0, 0, w, h);

  // District footprints
  const drawRect = (x1: number, z1: number, x2: number, z2: number, fill: string, stroke: string) => {
    const mx = toMapX(x1);
    const my = toMapY(z1);
    const mw = toMapX(x2) - mx;
    const mh = toMapY(z2) - my;
    ctx.fillStyle = fill;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx, my, mw, mh);
  };

  // Sunset Dome (North)
  drawRect(-44, -112, 44, -42, '#f9a8d4', '#be185d');
  // Botanical Canyon (West)
  drawRect(-94, -46, -38, 28, '#a7f3d0', '#047857');
  // Harbour Pier (East)
  drawRect(38, -38, 95, 28, '#fcd34d', '#b45309');
  // Sunlit Plaza (Center)
  drawRect(-38, -42, 38, 34, '#f8f5ef', '#0f172a');

  // Uncollected item radar dots
  for (const dot of hud.radarDots) {
    const dx = toMapX(dot.x);
    const dy = toMapY(dot.z);
    ctx.beginPath();
    if (dot.kind === 'letter') {
      ctx.fillStyle = '#fbbf24';
      ctx.arc(dx, dy, 3.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (dot.kind === 'gem') {
      ctx.fillStyle = '#22d3ee';
      ctx.arc(dx, dy, 3.0, 0, Math.PI * 2);
      ctx.fill();
    } else if (dot.kind === 'magnet' || dot.kind === 'boots') {
      ctx.fillStyle = '#ec4899';
      ctx.arc(dx, dy, 3.0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#f59e0b';
      ctx.arc(dx, dy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Player directional arrow
  const px = toMapX(hud.playerX);
  const py = toMapY(hud.playerZ);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-hud.playerYaw);
  ctx.fillStyle = '#1d4ed8';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5.5, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-5.5, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function renderHud(hud: HudSnapshot) {
  zoneNameEl.textContent = hud.zoneName;
  zoneDotEl.style.background = hud.zoneAccent;
  hudCollected.textContent = String(hud.collectedCount);
  hudTotal.textContent = String(hud.totalCollectibles);
  hudScore.textContent = hud.score.toLocaleString();
  hudZones.textContent = String(hud.discoveredZones.length);

  overlayStart.classList.toggle('hidden', hud.isExploring || openDrawerId !== null);
  exploreBar.classList.toggle('hidden', !hud.isExploring || openDrawerId !== null);

  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  mobileControls.classList.toggle('hidden', !(isTouch && hud.isExploring && openDrawerId === null));

  rushLettersWrap.querySelectorAll<HTMLElement>('.letter-chip').forEach((chip) => {
    const l = chip.dataset.letter || '';
    chip.classList.toggle('collected', hud.collectedLetters.includes(l));
  });

  const pills: string[] = [];
  if (hud.magnetRemaining > 0) pills.push(`<span class="buff-badge magnet">MAGNET ${hud.magnetRemaining.toFixed(1)}s</span>`);
  if (hud.bootsRemaining > 0) pills.push(`<span class="buff-badge boots">SPEED BOOTS ${hud.bootsRemaining.toFixed(1)}s</span>`);
  activeBuffsWrap.innerHTML = pills.join('');

  document.querySelectorAll<HTMLElement>('.zone-card').forEach((card) => {
    card.classList.toggle('active', Number(card.dataset.zoneIdx) === hud.zoneIndex);
  });

  drawMinimap(hud);
}

const engine = new GameEngine(canvasWrap, {
  onHudUpdate: renderHud,
  onZoneChange: (_idx, name) => showZoneBanner(name),
  onCallout: showCallout,
});

function closeAllDrawers() {
  openDrawerId = null;
  drawerCharacter.classList.add('hidden');
  drawerCollectibles.classList.add('hidden');
  drawerZones.classList.add('hidden');
  btnCharacter.classList.remove('active');
  btnCollectibles.classList.remove('active');
  btnZones.classList.remove('active');
  engine.setShowcaseMode(false);
}

function toggleDrawer(id: 'character' | 'collectibles' | 'zones') {
  if (openDrawerId === id) {
    closeAllDrawers();
    return;
  }
  closeAllDrawers();
  openDrawerId = id;
  overlayStart.classList.add('hidden');
  exploreBar.classList.add('hidden');

  if (id === 'character') {
    drawerCharacter.classList.remove('hidden');
    btnCharacter.classList.add('active');
    engine.setShowcaseMode(true);
  } else if (id === 'collectibles') {
    drawerCollectibles.classList.remove('hidden');
    btnCollectibles.classList.add('active');
  } else {
    drawerZones.classList.remove('hidden');
    btnZones.classList.add('active');
  }
}

// Primary explore & toolbar actions
btnPlay.addEventListener('click', () => {
  closeAllDrawers();
  engine.enterExploreMode();
});
btnSound.addEventListener('click', () => {
  const nextMuted = !engine.audio.isMuted();
  engine.audio.setMuted(nextMuted);
  iconSoundOn.classList.toggle('hidden', nextMuted);
  iconSoundOff.classList.toggle('hidden', !nextMuted);
});

btnCharacter.addEventListener('click', () => toggleDrawer('character'));
btnCollectibles.addEventListener('click', () => toggleDrawer('collectibles'));
btnZones.addEventListener('click', () => toggleDrawer('zones'));
$('btn-hero-character').addEventListener('click', () => toggleDrawer('character'));
$('btn-hero-collectibles').addEventListener('click', () => toggleDrawer('collectibles'));
document.querySelectorAll('[data-close-drawer]').forEach((b) => b.addEventListener('click', closeAllDrawers));

// === Mobile Virtual Thumbstick ===
const touchPad = $('touch-pad');
const touchKnob = $('touch-knob');
let padActive = false;
touchPad.addEventListener('pointerdown', (e) => {
  padActive = true;
  touchPad.setPointerCapture(e.pointerId);
  updatePad(e);
});
touchPad.addEventListener('pointermove', (e) => {
  if (padActive) updatePad(e);
});
const resetPad = () => {
  padActive = false;
  touchKnob.style.transform = 'translate(0px, 0px)';
  engine.setVirtualInput(0, 0);
};
touchPad.addEventListener('pointerup', resetPad);
touchPad.addEventListener('pointercancel', resetPad);
function updatePad(e: PointerEvent) {
  const rect = touchPad.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const maxR = 34;
  let dx = e.clientX - cx;
  let dy = e.clientY - cy;
  const d = Math.hypot(dx, dy);
  if (d > maxR) {
    dx = (dx / d) * maxR;
    dy = (dy / d) * maxR;
  }
  touchKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  engine.setVirtualInput(dx / maxR, dy / maxR);
}
$('touch-jump').addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  engine.triggerJump();
});

// === 3D Character Studio Controls ===
const charStatus = $('char-status');
const charAnimSelect = $<HTMLSelectElement>('char-anim-select');
const charScaleInput = $<HTMLInputElement>('char-scale');
const charScaleVal = $('char-scale-val');
const charYInput = $<HTMLInputElement>('char-y-offset');
const charYVal = $('char-y-val');
const charProcCheck = $<HTMLInputElement>('char-proc-motion');

function syncCharacterUi(name: string, clipNames: string[], isExternal: boolean) {
  charStatus.className = 'status-pill ok';
  charStatus.textContent = isExternal
    ? `Loaded 3D Model: ${name}${clipNames.length ? ` (${clipNames.length} clips)` : ' (Procedural motion)'}`
    : `Active: ${name} (Built-in)`;

  charAnimSelect.innerHTML = '';
  const optAuto = document.createElement('option');
  optAuto.value = 'auto';
  optAuto.textContent = clipNames.length ? 'Auto-Match Embedded Walk/Run Clip' : 'Procedural Walk Bounce';
  charAnimSelect.appendChild(optAuto);

  for (const clip of clipNames) {
    const opt = document.createElement('option');
    opt.value = clip;
    opt.textContent = `Clip: ${clip}`;
    charAnimSelect.appendChild(opt);
  }
  if (clipNames.length > 0) {
    const optNone = document.createElement('option');
    optNone.value = 'none';
    optNone.textContent = 'Disable Embedded Clips (Procedural Only)';
    charAnimSelect.appendChild(optNone);
  }

  const tuning = engine.character.getTuning();
  charScaleInput.value = String(tuning.scale);
  charScaleVal.textContent = `${tuning.scale.toFixed(2)}x`;
  charYInput.value = String(tuning.yOffset);
  charYVal.textContent = tuning.yOffset.toFixed(2);
  document.querySelectorAll<HTMLButtonElement>('#char-rot-group button').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.rot) === tuning.rotationDeg);
  });
}

document.querySelectorAll<HTMLButtonElement>('[data-char-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-char-preset]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    const res = engine.selectBuiltInCharacter(btn.dataset.charPreset as BuiltInCharacterId);
    syncCharacterUi(res.name, res.clipNames, false);
  });
});

async function handleCharacterFile(file: File) {
  charStatus.className = 'status-pill';
  charStatus.textContent = `Loading ${file.name}...`;
  try {
    const res = await engine.importCharacterFile(file);
    document.querySelectorAll('[data-char-preset]').forEach((b) => b.classList.remove('active'));
    syncCharacterUi(res.name, res.clipNames, true);
    showCallout(`3D CHARACTER LOADED: ${res.name}`);
  } catch (err) {
    charStatus.className = 'status-pill error';
    charStatus.textContent = err instanceof Error ? err.message : 'Failed to parse 3D file.';
  }
}

const charFileInput = $<HTMLInputElement>('char-file-input');
const charDropzone = $('char-dropzone');
$('btn-pick-char-file').addEventListener('click', (e) => {
  e.stopPropagation();
  charFileInput.click();
});
charDropzone.addEventListener('click', () => charFileInput.click());
charFileInput.addEventListener('change', () => {
  const f = charFileInput.files?.[0];
  if (f) handleCharacterFile(f);
  charFileInput.value = '';
});
charDropzone.addEventListener('dragover', (e) => {
  e.preventDefault();
  charDropzone.classList.add('dragover');
});
charDropzone.addEventListener('dragleave', () => charDropzone.classList.remove('dragover'));
charDropzone.addEventListener('drop', (e) => {
  e.preventDefault();
  charDropzone.classList.remove('dragover');
  const f = e.dataTransfer?.files?.[0];
  if (f) handleCharacterFile(f);
});

$('btn-load-sample-glb').addEventListener('click', async () => {
  charStatus.className = 'status-pill';
  charStatus.textContent = 'Loading bundled sample-astro-bot.glb...';
  try {
    const res = await engine.importCharacterUrl('./models/sample-astro-bot.glb');
    document.querySelectorAll('[data-char-preset]').forEach((b) => b.classList.remove('active'));
    syncCharacterUi(res.name, res.clipNames, true);
    showCallout('SAMPLE 3D .GLB LOADED!');
  } catch (err) {
    charStatus.className = 'status-pill error';
    charStatus.textContent = err instanceof Error ? err.message : 'Could not load sample GLB.';
  }
});

$('btn-load-char-url').addEventListener('click', async () => {
  const url = $<HTMLInputElement>('char-url-input').value.trim();
  if (!url) return;
  charStatus.className = 'status-pill';
  charStatus.textContent = 'Fetching external 3D model URL...';
  try {
    const res = await engine.importCharacterUrl(url);
    document.querySelectorAll('[data-char-preset]').forEach((b) => b.classList.remove('active'));
    syncCharacterUi(res.name, res.clipNames, true);
    showCallout('EXTERNAL 3D MODEL LOADED!');
  } catch (err) {
    charStatus.className = 'status-pill error';
    charStatus.textContent = err instanceof Error ? err.message : 'Failed to load URL (check CORS or format).';
  }
});

document.querySelectorAll<HTMLButtonElement>('#char-rot-group button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#char-rot-group button').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    engine.updateCharacterTuning({ rotationDeg: Number(btn.dataset.rot) });
  });
});

charScaleInput.addEventListener('input', () => {
  const v = Number(charScaleInput.value);
  charScaleVal.textContent = `${v.toFixed(2)}x`;
  engine.updateCharacterTuning({ scale: v });
});

charYInput.addEventListener('input', () => {
  const v = Number(charYInput.value);
  charYVal.textContent = v.toFixed(2);
  engine.updateCharacterTuning({ yOffset: v });
});

charAnimSelect.addEventListener('change', () => {
  engine.updateCharacterTuning({ selectedClip: charAnimSelect.value });
});

charProcCheck.addEventListener('change', () => {
  engine.updateCharacterTuning({ proceduralMotion: charProcCheck.checked });
});

// === Collectibles & Exploration Speed Controls ===
const colStatus = $('col-status');
const moveSpeedSlider = $<HTMLInputElement>('move-speed-slider');
const moveSpeedVal = $('move-speed-val');
const colPoints = $<HTMLInputElement>('col-points');
const colPointsVal = $('col-points-val');
const colMagnet = $<HTMLInputElement>('col-magnet-radius');
const colMagnetVal = $('col-magnet-val');

moveSpeedSlider.addEventListener('input', () => {
  const v = Number(moveSpeedSlider.value);
  moveSpeedVal.textContent = `${v.toFixed(1)} m/s`;
  engine.setBaseMoveSpeed(v);
});

function syncCollectibleUi() {
  const c = engine.collectibles.getConfig();
  $<HTMLInputElement>('col-enable-coins').checked = c.enableCoins;
  $<HTMLInputElement>('col-enable-gems').checked = c.enableGems;
  $<HTMLInputElement>('col-enable-letters').checked = c.enableLetters;
  $<HTMLInputElement>('col-enable-magnet').checked = c.enableMagnet;
  $<HTMLInputElement>('col-enable-boots').checked = c.enableBoots;
  $<HTMLInputElement>('col-show-radar').checked = c.showRadarDots;
  colPoints.value = String(c.coinPoints);
  colPointsVal.textContent = String(c.coinPoints);
  colMagnet.value = String(c.magnetRadius);
  colMagnetVal.textContent = `${c.magnetRadius.toFixed(1)}m`;

  document.querySelectorAll<HTMLButtonElement>('#col-density-group button').forEach((b) => {
    b.classList.toggle('active', b.dataset.density === c.density);
  });
  document.querySelectorAll<HTMLButtonElement>('#col-style-group button').forEach((b) => {
    b.classList.toggle('active', b.dataset.style === c.style);
  });
}

syncCollectibleUi();

const colToggleMap: Array<[string, keyof ReturnType<typeof engine.collectibles.getConfig>]> = [
  ['col-enable-coins', 'enableCoins'],
  ['col-enable-gems', 'enableGems'],
  ['col-enable-letters', 'enableLetters'],
  ['col-enable-magnet', 'enableMagnet'],
  ['col-enable-boots', 'enableBoots'],
  ['col-show-radar', 'showRadarDots'],
];
for (const [id, key] of colToggleMap) {
  $<HTMLInputElement>(id).addEventListener('change', (e) => {
    engine.updateCollectibles({ [key]: (e.target as HTMLInputElement).checked });
  });
}

document.querySelectorAll<HTMLButtonElement>('#col-density-group button').forEach((btn) => {
  btn.addEventListener('click', () => {
    engine.updateCollectibles({ density: btn.dataset.density as CollectibleDensity });
    syncCollectibleUi();
  });
});

document.querySelectorAll<HTMLButtonElement>('#col-style-group button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const st = btn.dataset.style as CollectibleStyle;
    engine.updateCollectibles({ style: st });
    colStatus.className = 'status-pill ok';
    colStatus.textContent = `Using built-in ${btn.textContent} mesh`;
    syncCollectibleUi();
  });
});

colPoints.addEventListener('input', () => {
  const v = Number(colPoints.value);
  colPointsVal.textContent = String(v);
  engine.updateCollectibles({ coinPoints: v });
});

colMagnet.addEventListener('input', () => {
  const v = Number(colMagnet.value);
  colMagnetVal.textContent = `${v.toFixed(1)}m`;
  engine.updateCollectibles({ magnetRadius: v });
});

const colFileInput = $<HTMLInputElement>('col-file-input');
$('btn-pick-col-file').addEventListener('click', () => colFileInput.click());
colFileInput.addEventListener('change', async () => {
  const f = colFileInput.files?.[0];
  if (!f) return;
  try {
    const name = await engine.importCustomCollectible(f);
    colStatus.className = 'status-pill ok';
    colStatus.textContent = `Custom 3D Collectible: ${name}`;
    syncCollectibleUi();
    showCallout('CUSTOM COLLECTIBLE LOADED!');
  } catch (err) {
    colStatus.className = 'status-pill error';
    colStatus.textContent = err instanceof Error ? err.message : 'Invalid 3D collectible file.';
  }
  colFileInput.value = '';
});

$('btn-respawn-col').addEventListener('click', () => engine.respawnAllCollectibles());

$('btn-reset-col').addEventListener('click', () => {
  engine.resetCollectibles();
  colStatus.className = 'status-pill';
  colStatus.textContent = 'Using built-in Gold Coin mesh';
  syncCollectibleUi();
});

// === Map Zones Fast Travel ===
document.querySelectorAll<HTMLButtonElement>('.zone-card').forEach((card) => {
  card.addEventListener('click', () => {
    const idx = Number(card.dataset.zoneIdx);
    engine.enterExploreMode();
    engine.teleportToZone(idx);
    closeAllDrawers();
  });
});
