/**
 * TEMPLE RUN 2 — SKY SUMMIT 3D ENGINE (Tuzatilgan va barqaror versiya)
 */

// --- 1. SAQLANGAN MA'LUMOTLAR ---
const SAVE_KEY = 'temple_run_2_sky_summit_v2';
const defaultSave = {
  coins: 250,
  gems: 5,
  bestScore: 0,
  selectedChar: 'guy',
  unlockedChars: ['guy'],
  upgrades: {
    shield: 1,
    magnet: 1,
    boost: 1,
    coinValue: 1
  }
};

let saveData = loadSave();

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(defaultSave));
    const parsed = JSON.parse(raw);
    return {
      ...defaultSave,
      ...parsed,
      upgrades: { ...defaultSave.upgrades, ...(parsed.upgrades || {}) }
    };
  } catch (e) {
    return JSON.parse(JSON.stringify(defaultSave));
  }
}

function persistSave() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(saveData));
  } catch (e) {}
}

const CHARACTERS = [
  {
    id: 'guy',
    name: 'Guy Dangerous',
    desc: 'Afsonaviy xazina izlovchi. Boshlang‘ich qahramon.',
    cost: 0,
    currency: 'coins',
    power: 'shield',
    powerName: 'Qalqon',
    shirtColor: 0x2563eb,
    pantsColor: 0x78350f,
    skinColor: 0xf1c27d
  },
  {
    id: 'scarlett',
    name: 'Scarlett Fox',
    desc: 'Chaqqon akrobat va qadimiy sirlar tadqiqotchisi.',
    cost: 500,
    currency: 'coins',
    power: 'boost',
    powerName: 'Tezlanish (Sprint)',
    shirtColor: 0xdc2626,
    pantsColor: 0x1f2937,
    skinColor: 0xf5cba7
  },
  {
    id: 'barry',
    name: 'Barry Bones',
    desc: 'Shaharlik tajribali sarguzashtchi.',
    cost: 1200,
    currency: 'coins',
    power: 'magnet',
    powerName: 'Tanga Magniti',
    shirtColor: 0x10b981,
    pantsColor: 0x1e3a8a,
    skinColor: 0x8d5524
  },
  {
    id: 'karma',
    name: 'Karma Lee',
    desc: 'Uzoq Sharq ibodatxonalari ustasi.',
    cost: 5,
    currency: 'gems',
    power: 'shield',
    powerName: 'Oltin Qalqon',
    shirtColor: 0x9333ea,
    pantsColor: 0x111827,
    skinColor: 0xf3d2b3
  }
];

const UPGRADE_DEFS = [
  {
    id: 'shield',
    name: '🛡️ Qalqon davomiyligi',
    desc: 'To‘siqlardan himoya qiluvchi qalqon vaqtini uzaytiradi.',
    baseCost: 150
  },
  {
    id: 'magnet',
    name: '🧲 Tanga Magniti',
    desc: 'Barcha yo‘laklardagi tangalarni avtomatik tortib oladi.',
    baseCost: 150
  },
  {
    id: 'boost',
    name: '⚡ Tezlanish (Sprint)',
    desc: 'To‘siqlarni yorib o‘tuvchi super tezlik vaqtini oshiradi.',
    baseCost: 200
  },
  {
    id: 'coinValue',
    name: '🪙 Oltin Tangalar',
    desc: 'Qizil (2x) va ko‘k (3x) tangalar ertaroq paydo bo‘ladi.',
    baseCost: 250
  }
];

// --- 2. WEB AUDIO OVOZ SINTEZATORI ---
class SoundEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playTone(freq, endFreq, duration, type = 'sine', vol = 0.14) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  coin(mult = 1) {
    const base = 780 + mult * 140;
    this.playTone(base, base * 1.45, 0.11, 'triangle', 0.13);
  }

  gem() {
    this.playTone(980, 1560, 0.22, 'sine', 0.16);
  }

  jump() {
    this.playTone(220, 520, 0.18, 'sine', 0.15);
  }

  slide() {
    this.playTone(300, 110, 0.2, 'sawtooth', 0.08);
  }

  turn() {
    this.playTone(340, 440, 0.09, 'triangle', 0.1);
  }

  powerup() {
    this.playTone(440, 880, 0.28, 'sine', 0.18);
    setTimeout(() => this.playTone(660, 1320, 0.28, 'triangle', 0.14), 90);
  }

  stumble() {
    this.playTone(150, 55, 0.26, 'sawtooth', 0.2);
  }

  crash() {
    this.playTone(130, 35, 0.45, 'sawtooth', 0.25);
  }

  monkeyRoar() {
    this.playTone(115, 72, 0.35, 'sawtooth', 0.16);
  }
}

const sfx = new SoundEngine();

// --- 3. THREE.JS SAHNA VA YORITISH ---
const canvas = document.getElementById('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4a261);
scene.fog = new THREE.FogExp2(0xe76f51, 0.008);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 260);
camera.position.set(0, 6.2, 10.5);

const hemiLight = new THREE.HemisphereLight(0xfff3d6, 0x4a3525, 0.95);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffdfa8, 1.25);
dirLight.position.set(28, 48, 22);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 1024;
dirLight.shadow.mapSize.height = 1024;
dirLight.shadow.camera.near = 5;
dirLight.shadow.camera.far = 140;
const d = 35;
dirLight.shadow.camera.left = -d;
dirLight.shadow.camera.right = d;
dirLight.shadow.camera.top = d;
dirLight.shadow.camera.bottom = -d;
scene.add(dirLight);
scene.add(dirLight.target);

const sunGeo = new THREE.SphereGeometry(14, 24, 24);
const sunMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3, fog: false });
const sunMesh = new THREE.Mesh(sunGeo, sunMat);
scene.add(sunMesh);

const clouds = [];
const cloudGeo = new THREE.DodecahedronGeometry(4.5, 1);
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xfff1dc, transparent: true, opacity: 0.78 });
for (let i = 0; i < 24; i++) {
  const c = new THREE.Mesh(cloudGeo, cloudMat);
  c.scale.set(1.8 + Math.random() * 1.5, 0.55, 1.2 + Math.random());
  c.position.set((Math.random() - 0.5) * 180, -8 + Math.random() * 34, (Math.random() - 0.5) * 180);
  scene.add(c);
  clouds.push(c);
}

// --- 4. PROCEDURAL TEKSTURALAR VA MATERIALLAR ---
function createStoneTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#6b5b4b';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#3d332a';
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
    const offset = (y / 64) % 2 === 0 ? 0 : 64;
    for (let x = offset; x < 256; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 64);
      ctx.stroke();
    }
  }

  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.85 ? 'rgba(62, 110, 58, 0.28)' : 'rgba(255, 245, 225, 0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

const stoneTex = createStoneTexture();
const pathMaterial = new THREE.MeshStandardMaterial({
  map: stoneTex,
  roughness: 0.85,
  metalness: 0.08
});

const borderMaterial = new THREE.MeshStandardMaterial({
  color: 0x4a3f35,
  roughness: 0.9
});

const goldBorderMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0x78350f,
  roughness: 0.35,
  metalness: 0.7
});

const woodMat = new THREE.MeshStandardMaterial({
  color: 0x78350f,
  roughness: 0.8
});

const fireMat = new THREE.MeshBasicMaterial({
  color: 0xff5500
});

// --- 5. QAHRAMON VA DEMON MONKEY MODELLARI ---
const playerGroup = new THREE.Group();
scene.add(playerGroup);

let playerParts = {};

function buildPlayerModel(charId) {
  while (playerGroup.children.length > 0) {
    playerGroup.remove(playerGroup.children[0]);
  }

  const charDef = CHARACTERS.find(c => c.id === charId) || CHARACTERS[0];

  const bodyGroup = new THREE.Group();
  playerGroup.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: charDef.skinColor, roughness: 0.6 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: charDef.shirtColor, roughness: 0.7 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: charDef.pantsColor, roughness: 0.75 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x271c15, roughness: 0.85 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.85, 0.38), shirtMat);
  torso.position.y = 1.25;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.46, 0.46), skinMat);
  head.position.y = 1.98;
  head.castShadow = true;
  bodyGroup.add(head);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.18, 0.5), hairMat);
  hair.position.y = 2.22;
  bodyGroup.add(hair);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), skinMat);
  leftArm.position.set(-0.48, 1.25, 0);
  leftArm.castShadow = true;
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), skinMat);
  rightArm.position.set(0.48, 1.25, 0);
  rightArm.castShadow = true;
  bodyGroup.add(rightArm);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.26), pantsMat);
  leftLeg.position.set(-0.19, 0.42, 0);
  leftLeg.castShadow = true;
  bodyGroup.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.26), pantsMat);
  rightLeg.position.set(0.19, 0.42, 0);
  rightLeg.castShadow = true;
  bodyGroup.add(rightLeg);

  const shieldGeo = new THREE.SphereGeometry(1.45, 20, 20);
  const shieldMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.32,
    wireframe: true
  });
  const shieldBubble