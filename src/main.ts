import './styles.css';
import { GameEngine } from './game/GameEngine';
import { BuiltInCharacterId, CollectibleDensity, CollectibleStyle, HudSnapshot } from './game/types';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const canvasWrap = $('canvas-wrap');
const hudTopLeft = $('hud-top-left');
const zoneNameEl = $('zone-name');
const zoneDotEl = $('zone-dot');
const hudScore = $('hud-score');
const hudDist = $('hud-dist');
const hudCoins = $('hud-coins');
const rushLettersWrap = $('rush-letters');
const activeBuffsWrap = $('active-buffs');

const overlayStart = $('overlay-start');
const overlayGameover = $('overlay-gameover');
const startBestScore = $('start-best-score');
const startBestDist = $('start-best-dist');
const goScore = $('go-score');
const goDist = $('go-dist');
const goCoins = $('go-coins');
const goBest = $('go-best');

const zoneBanner = $('zone-banner');
const zoneBannerTitle = $('zone-banner-title');
const calloutToast = $('callout-toast');
const mobileHint = $('mobile-hint');

const btnPlay = $('btn-play');
const btnRestart = $('btn-restart');
const btnPause = $('btn-pause');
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
  bannerTimeout = window.setTimeout(() => zoneBanner.classList.add('hidden'), 2400);
}

function showCallout(text: string) {
  calloutToast.textContent = text;
  calloutToast.classList.remove('hidden');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => calloutToast.classList.add('hidden'), 1500);
}

function renderHud(hud: HudSnapshot) {
  zoneNameEl.textContent = hud.zoneName;
  zoneDotEl.style.background = hud.zoneAccent;
  hudScore.textContent = hud.score.toLocaleString();
  hudDist.textContent = String(hud.distance);
  hudCoins.textContent = String(hud.coins);
  startBestScore.textContent = hud.bestScore.toLocaleString();
  startBestDist.textContent = `${hud.bestDistance}m`;

  const playing = hud.state === 'playing' || hud.state === 'paused';
  hudTopLeft.classList.toggle('hidden', !playing);
  btnPause.classList.toggle('hidden', !playing);
  overlayStart.classList.toggle('hidden', hud.state !== 'menu' || openDrawerId !== null);
  overlayGameover.classList.toggle('hidden', hud.state !== 'gameover' || openDrawerId !== null);

  if (window.innerWidth <= 768 && hud.state === 'playing') {
    mobileHint.classList.remove('hidden');
  } else {
    mobileHint.classList.add('hidden');
  }

  // Update R-U-S-H letters
  rushLettersWrap.querySelectorAll<HTMLElement>('.letter-chip').forEach((chip) => {
    const l = chip.dataset.letter || '';
    chip.classList.toggle('collected', hud.collectedLetters.includes(l));
  });

  // Update active buff pills
  const pills: string[] = [];
  if (hud.magnetRemaining > 0) pills.push(`<span class="buff-badge magnet">MAGNET ${hud.magnetRemaining.toFixed(1)}s</span>`);
  if (hud.shieldActive) pills.push(`<span class="buff-badge shield">SHIELD READY</span>`);
  if (hud.turboRemaining > 0) pills.push(`<span class="buff-badge turbo">TURBO ${hud.turboRemaining.toFixed(1)}s</span>`);
  activeBuffsWrap.innerHTML = pills.join('');

  // Sync active zone card highlight
  document.querySelectorAll<HTMLElement>('.zone-card').forEach((card) => {
    card.classList.toggle('active', Number(card.dataset.zoneIdx) === hud.zoneIndex);
  });
}

const engine = new GameEngine(canvasWrap, {
  onHudUpdate: renderHud,
  onZoneChange: (_idx, name) => showZoneBanner(name),
  onCallout: showCallout,
  onGameOver: (hud) => {
    goScore.textContent = hud.score.toLocaleString();
    goDist.textContent = `${hud.distance}m`;
    goCoins.textContent = String(hud.coins);
    goBest.textContent = hud.bestScore.toLocaleString();
  },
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
  if (engine.getState() === 'paused') {
    engine.resumeFromPause();
  } else {
    overlayStart.classList.toggle('hidden', engine.getState() !== 'menu');
    overlayGameover.classList.toggle('hidden', engine.getState() !== 'gameover');
  }
}

function toggleDrawer(id: 'character' | 'collectibles' | 'zones') {
  if (openDrawerId === id) {
    closeAllDrawers();
    return;
  }
  closeAllDrawers();
  openDrawerId = id;
  overlayStart.classList.add('hidden');
  overlayGameover.classList.add('hidden');

  if (id === 'character') {
    drawerCharacter.classList.remove('hidden');
    btnCharacter.classList.add('active');
    engine.setShowcaseMode(true);
  } else if (id === 'collectibles') {
    drawerCollectibles.classList.remove('hidden');
    btnCollectibles.classList.add('active');
    if (engine.getState() === 'playing') engine.togglePause();
  } else {
    drawerZones.classList.remove('hidden');
    btnZones.classList.add('active');
    if (engine.getState() === 'playing') engine.togglePause();
  }
}

// Primary run buttons
btnPlay.addEventListener('click', () => {
  closeAllDrawers();
  engine.startRun();
});
btnRestart.addEventListener('click', () => {
  closeAllDrawers();
  engine.startRun();
});
btnPause.addEventListener('click', () => engine.togglePause());
btnSound.addEventListener('click', () => {
  const nextMuted = !engine.audio.isMuted();
  engine.audio.setMuted(nextMuted);
  iconSoundOn.classList.toggle('hidden', nextMuted);
  iconSoundOff.classList.toggle('hidden', !nextMuted);
});

// Toolbar & Hero shortcuts
btnCharacter.addEventListener('click', () => toggleDrawer('character'));
btnCollectibles.addEventListener('click', () => toggleDrawer('collectibles'));
btnZones.addEventListener('click', () => toggleDrawer('zones'));
$('btn-hero-character').addEventListener('click', () => toggleDrawer('character'));
$('btn-hero-collectibles').addEventListener('click', () => toggleDrawer('collectibles'));
$('btn-go-character').addEventListener('click', () => toggleDrawer('character'));
$('btn-go-collectibles').addEventListener('click', () => toggleDrawer('collectibles'));
document.querySelectorAll('[data-close-drawer]').forEach((b) => b.addEventListener('click', closeAllDrawers));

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

  // Populate animation selector
  charAnimSelect.innerHTML = '';
  const optAuto = document.createElement('option');
  optAuto.value = 'auto';
  optAuto.textContent = clipNames.length ? 'Auto-Match Embedded Run Clip' : 'Procedural Bounce Motion';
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

// === Collectibles Configurator Controls ===
const colStatus = $('col-status');
const colPoints = $<HTMLInputElement>('col-points');
const colPointsVal = $('col-points-val');
const colMagnet = $<HTMLInputElement>('col-magnet-radius');
const colMagnetVal = $('col-magnet-val');

function syncCollectibleUi() {
  const c = engine.collectibles.getConfig();
  $<HTMLInputElement>('col-enable-coins').checked = c.enableCoins;
  $<HTMLInputElement>('col-enable-gems').checked = c.enableGems;
  $<HTMLInputElement>('col-enable-letters').checked = c.enableLetters;
  $<HTMLInputElement>('col-enable-magnet').checked = c.enableMagnet;
  $<HTMLInputElement>('col-enable-shield').checked = c.enableShield;
  $<HTMLInputElement>('col-enable-turbo').checked = c.enableTurbo;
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
  ['col-enable-shield', 'enableShield'],
  ['col-enable-turbo', 'enableTurbo'],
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

$('btn-reset-col').addEventListener('click', () => {
  engine.resetCollectibles();
  colStatus.className = 'status-pill';
  colStatus.textContent = 'Using built-in Gold Coin mesh';
  syncCollectibleUi();
});

// === Map Zone Switcher Controls ===
document.querySelectorAll<HTMLButtonElement>('.zone-card').forEach((card) => {
  card.addEventListener('click', () => {
    const idx = Number(card.dataset.zoneIdx);
    engine.warpToZone(idx);
  });
});

$<HTMLInputElement>('zone-auto-cycle').addEventListener('change', (e) => {
  engine.setAutoZoneCycle((e.target as HTMLInputElement).checked);
});
