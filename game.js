(() => {
  'use strict';

  /* ============================================================
     Constants & configuration
     ============================================================ */

  const TILE = 32;
  const COLS = 30;
  const ROWS = 20;
  const W = COLS * TILE;
  const H = ROWS * TILE;
  const TANK = 48;
  const MAX_LIVES = 5;
  const PLAYER_SPEED = 126;
  const BEST_KEY = 'steel-siege-best';
  const MUTE_KEY = 'steel-siege-muted';

  const DIRS = [
    { x: 0, y: -1 }, // up
    { x: 1, y: 0 },  // right
    { x: 0, y: 1 },  // down
    { x: -1, y: 0 }, // left
  ];

  const PLAYER_SPAWN = { x: 352, y: 576 };
  const BASE = { x: 448, y: 576, w: 64, h: 64 };
  const BASE_CENTER = { x: BASE.x + BASE.w / 2, y: BASE.y + BASE.h / 2 };
  const ENEMY_SPAWNS = [
    { x: 16, y: 16 },
    { x: 456, y: 16 },
    { x: 896, y: 16 },
  ];

  const PLAYER_PALETTE = {
    body: '#31d9b0',
    light: '#c5fff1',
    dark: '#075b4c',
    track: '#082923',
    trim: '#f2fffb',
    glow: '#37e3b0',
  };

  const ENEMY_TYPES = {
    grunt: {
      label: '灰狼',
      hp: 1,
      speed: 76,
      fireMin: 1.65,
      fireMax: 2.9,
      bulletSpeed: 268,
      score: 100,
      body: '#aab7c2',
      light: '#edf6fb',
      dark: '#4a5965',
      track: '#19242b',
      trim: '#dce9ef',
      glow: '#b8cad4',
      huntChance: 0.3,
    },
    scout: {
      label: '游隼',
      hp: 1,
      speed: 122,
      fireMin: 1.9,
      fireMax: 3.1,
      bulletSpeed: 292,
      score: 150,
      body: '#efbd4b',
      light: '#fff1bd',
      dark: '#745016',
      track: '#2a2111',
      trim: '#ffe7a1',
      glow: '#ffcf62',
      huntChance: 0.48,
    },
    heavy: {
      label: '铁壁',
      hp: 3,
      speed: 56,
      fireMin: 1.45,
      fireMax: 2.35,
      bulletSpeed: 255,
      score: 300,
      body: '#dc6250',
      light: '#ffc5b6',
      dark: '#672017',
      track: '#2a0f0b',
      trim: '#ffd2c5',
      glow: '#ff7661',
      huntChance: 0.22,
    },
    sniper: {
      label: '夜枭',
      hp: 2,
      speed: 86,
      fireMin: 1.08,
      fireMax: 1.85,
      bulletSpeed: 362,
      score: 250,
      body: '#aa81f4',
      light: '#e9dcff',
      dark: '#482776',
      track: '#1d122c',
      trim: '#e8d8ff',
      glow: '#bf9aff',
      huntChance: 0.53,
    },
  };

  const PLAYER_FIRE = [
    { cooldown: 0.42, speed: 390, damage: 1, maxBullets: 1 },
    { cooldown: 0.35, speed: 430, damage: 1, maxBullets: 2 },
    { cooldown: 0.28, speed: 472, damage: 2, maxBullets: 2 },
    { cooldown: 0.22, speed: 520, damage: 3, maxBullets: 3 },
  ];

  const POWERUPS = {
    star:   { color: '#ffb454', label: '火力提升' },
    shield: { color: '#4fdcff', label: '护盾展开' },
    life:   { color: '#ff7a91', label: '生命 +1' },
    bomb:   { color: '#ff7657', label: '全域轰炸' },
    freeze: { color: '#a7eaff', label: '敌军冻结' },
  };

  const POWERUP_POOL = [
    ['star', 29],
    ['shield', 24],
    ['bomb', 17],
    ['freeze', 16],
    ['life', 9],
  ];

  const KEY_DIR = {
    ArrowUp: 0, KeyW: 0,
    ArrowRight: 1, KeyD: 1,
    ArrowDown: 2, KeyS: 2,
    ArrowLeft: 3, KeyA: 3,
  };

  const LEVELS = [
    {
      code: 'SECTOR 01',
      name: '废弃前哨',
      count: { grunt: 7, scout: 3, heavy: 2 },
      maxActive: 4,
      build: buildOutpost,
    },
    {
      code: 'SECTOR 02',
      name: '锈水河谷',
      count: { grunt: 5, scout: 4, heavy: 3, sniper: 2 },
      maxActive: 4,
      build: buildRiverbed,
    },
    {
      code: 'SECTOR 03',
      name: '核心禁区',
      count: { grunt: 4, scout: 5, heavy: 4, sniper: 3 },
      maxActive: 5,
      build: buildCore,
    },
  ];

  /* ============================================================
     DOM & canvas
     ============================================================ */

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const overlay = document.getElementById('overlay');
  const stage = document.getElementById('stage');
  const pauseBtn = document.getElementById('pauseBtn');
  const soundBtn = document.getElementById('soundBtn');
  const soundLabel = document.getElementById('soundLabel');
  const fireBtn = document.getElementById('fireBtn');
  const touchbar = document.getElementById('touchbar');
  const ui = {
    score: document.getElementById('scoreEl'),
    highScore: document.getElementById('highScoreEl'),
    wave: document.getElementById('waveEl'),
    lives: document.getElementById('livesEl'),
    power: document.getElementById('powerEl'),
    enemies: document.getElementById('enemiesEl'),
  };

  const DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);

  /* ============================================================
     Utilities
     ============================================================ */

  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pad = (value, length) => String(value).padStart(length, '0');
  const formatScore = (value) => pad(Math.max(0, Math.floor(value)), 6);
  const centerOf = (rect) => ({ x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 });
  const pointInRect = (x, y, rect) => x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
  const rectsOverlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const oppositeDir = (dir) => (dir + 2) % 4;

  function readStorage(key, fallback = null) {
    try {
      const value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
    } catch {
      /* Storage can be unavailable in private windows or file previews. */
    }
  }

  function shuffle(items) {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function roundRectPath(x, y, w, h, radius) {
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function tankBox(tank) {
    return { x: tank.x + 2, y: tank.y + 2, w: TANK - 4, h: TANK - 4 };
  }

  function bulletBox(bullet) {
    return { x: bullet.x - 4, y: bullet.y - 4, w: 8, h: 8 };
  }

  /* ============================================================
     Tiny WebAudio synthesizer
     ============================================================ */

  const sound = {
    muted: readStorage(MUTE_KEY) === '1',
    ctx: null,
    master: null,
    noiseBuffer: null,

    unlock() {
      try {
        if (!this.ctx) {
          const AudioCtor = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtor) return;
          this.ctx = new AudioCtor();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.muted ? 0 : 0.9;
          this.master.connect(this.ctx.destination);

          const length = Math.floor(this.ctx.sampleRate * 0.7);
          const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
          this.noiseBuffer = buffer;
        }
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      } catch {
        /* Audio is a nice-to-have, never let it break the game. */
      }
    },

    toggleMuted() {
      this.muted = !this.muted;
      writeStorage(MUTE_KEY, this.muted ? '1' : '0');
      if (this.master) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.015);
      }
      if (!this.muted) this.uiClick();
      return this.muted;
    },

    tone(freq, dur, options = {}) {
      if (this.muted || !this.ctx) return;
      const {
        type = 'square',
        vol = 0.04,
        end = null,
        delay = 0,
      } = options;
      try {
        const start = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(Math.max(20, freq), start);
        if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), start + dur);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.008);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(start);
        osc.stop(start + dur + 0.035);
      } catch {
        /* Ignore scheduling races while audio is resuming. */
      }
    },

    hiss(dur = 0.12, vol = 0.035, cutoff = 1200, delay = 0) {
      if (this.muted || !this.ctx || !this.noiseBuffer) return;
      try {
        const start = this.ctx.currentTime + delay;
        const source = this.ctx.createBufferSource();
        const filter = this.ctx.createBiquadFilter();
        const gain = this.ctx.createGain();
        source.buffer = this.noiseBuffer;
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(cutoff, start);
        filter.frequency.exponentialRampToValueAtTime(Math.max(90, cutoff * 0.22), start + dur);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(vol, start + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.master);
        source.start(start);
        source.stop(start + dur + 0.03);
      } catch {
        /* Ignore. */
      }
    },

    arp(notes, step = 0.075, vol = 0.04, type = 'triangle') {
      notes.forEach((freq, i) => {
        this.tone(freq, step * 1.5, { type, vol, delay: i * step });
      });
    },

    uiClick() {
      this.tone(640, 0.045, { type: 'sine', vol: 0.03, end: 880 });
    },
    waveStart() {
      this.arp([196, 262, 330, 392], 0.07, 0.032, 'triangle');
    },
    playerShoot() {
      this.tone(880, 0.075, { type: 'square', vol: 0.028, end: 260 });
      this.hiss(0.035, 0.008, 1800);
    },
    enemyShoot() {
      this.tone(310, 0.085, { type: 'sawtooth', vol: 0.018, end: 110 });
    },
    brick() {
      this.hiss(0.065, 0.03, 1000);
    },
    steel() {
      this.tone(1380, 0.04, { type: 'triangle', vol: 0.022, end: 780 });
      this.hiss(0.03, 0.01, 2600);
    },
    enemyHit() {
      this.tone(260, 0.055, { type: 'square', vol: 0.02, end: 120 });
    },
    enemyExplode() {
      this.hiss(0.32, 0.09, 720);
      this.tone(110, 0.3, { type: 'sine', vol: 0.075, end: 34 });
    },
    playerExplode() {
      this.hiss(0.5, 0.13, 900);
      this.tone(96, 0.48, { type: 'sawtooth', vol: 0.085, end: 28 });
      this.tone(180, 0.34, { type: 'square', vol: 0.035, end: 40 });
    },
    shieldHit() {
      this.tone(940, 0.09, { type: 'sine', vol: 0.035, end: 1540 });
    },
    pickup() {
      this.arp([523, 659, 784, 1047], 0.055, 0.038, 'triangle');
    },
    drop() {
      this.arp([392, 523], 0.06, 0.025, 'sine');
    },
    freeze() {
      this.arp([1047, 1319, 1568, 2093], 0.055, 0.025, 'sine');
    },
    bomb() {
      this.hiss(0.6, 0.14, 650);
      this.tone(72, 0.55, { type: 'sawtooth', vol: 0.11, end: 24 });
    },
    spawn() {
      this.tone(210, 0.18, { type: 'sine', vol: 0.024, end: 430 });
    },
    clear() {
      this.arp([392, 523, 659, 784, 1047], 0.09, 0.04, 'triangle');
    },
    victory() {
      this.arp([392, 523, 659, 784, 1047, 1319], 0.12, 0.045, 'triangle');
      this.tone(1568, 0.7, { type: 'sine', vol: 0.03, delay: 0.72, end: 1047 });
    },
    gameOver() {
      this.arp([330, 262, 208, 156, 104], 0.14, 0.04, 'sawtooth');
    },
    baseLost() {
      this.hiss(0.85, 0.17, 760);
      this.tone(74, 0.8, { type: 'sawtooth', vol: 0.12, end: 20 });
      this.tone(150, 0.5, { type: 'square', vol: 0.035, end: 34 });
    },
  };

  /* ============================================================
     Game state
     ============================================================ */

  const loadBest = () => {
    const saved = Number.parseInt(readStorage(BEST_KEY, '0'), 10);
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  };

  const game = {
    state: 'menu',
    score: 0,
    highScore: loadBest(),
    lives: 3,
    levelIndex: 0,
    playerStar: 0,
    newRecord: false,
    clock: 0,
    grid: [],
    baseAlive: true,
    player: null,
    enemies: [],
    bullets: [],
    powerups: [],
    particles: [],
    shockwaves: [],
    floaters: [],
    queue: [],
    spawnTimer: 0,
    freezeTimer: 0,
    clearPending: false,
    clearTimer: 0,
    endingReason: null,
    endingTimer: 0,
    shake: 0,
    flash: 0,
    waveBanner: 0,
    waveBannerMax: 2.8,
    killsThisLevel: 0,
    killsSinceDrop: 0,
    levelStartScore: 0,
  };

  const input = {
    directions: [],
    fire: false,
    touchFire: false,
  };

  let backgroundCanvas = null;
  let tileSprites = null;

  /* ============================================================
     Level maps
     ============================================================ */

  function emptyGrid() {
    return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function put(grid, x, y, w, h, type) {
    for (let row = y; row < y + h; row += 1) {
      for (let col = x; col < x + w; col += 1) {
        if (row < 0 || row >= ROWS || col < 0 || col >= COLS) continue;
        grid[row][col] = { type, hp: type === 'steel' ? 3 : 1 };
      }
    }
  }

  function carve(grid, x, y, w, h) {
    for (let row = y; row < y + h; row += 1) {
      for (let col = x; col < x + w; col += 1) {
        if (row < 0 || row >= ROWS || col < 0 || col >= COLS) continue;
        grid[row][col] = null;
      }
    }
  }

  function addBaseFort(grid) {
    put(grid, 13, 17, 4, 1, 'brick');
    put(grid, 13, 18, 1, 2, 'brick');
    put(grid, 16, 18, 1, 2, 'brick');
  }

  function buildOutpost(grid) {
    put(grid, 4, 4, 4, 2, 'brick');
    put(grid, 22, 4, 4, 2, 'brick');
    put(grid, 10, 4, 2, 2, 'steel');
    put(grid, 18, 4, 2, 2, 'steel');
    put(grid, 4, 8, 2, 3, 'brick');
    put(grid, 24, 8, 2, 3, 'brick');
    put(grid, 12, 8, 6, 2, 'brick');
    put(grid, 5, 11, 4, 2, 'brick');
    put(grid, 21, 11, 4, 2, 'brick');
    put(grid, 12, 13, 6, 2, 'water');
    put(grid, 2, 15, 4, 2, 'tree');
    put(grid, 24, 15, 4, 2, 'tree');
  }

  function buildRiverbed(grid) {
    put(grid, 4, 3, 8, 2, 'brick');
    put(grid, 18, 3, 8, 2, 'brick');
    put(grid, 12, 6, 6, 2, 'brick');
    put(grid, 2, 8, 2, 4, 'brick');
    put(grid, 26, 8, 2, 4, 'brick');
    put(grid, 6, 8, 4, 2, 'steel');
    put(grid, 20, 8, 4, 2, 'steel');
    put(grid, 10, 11, 10, 2, 'water');
    put(grid, 4, 14, 4, 2, 'brick');
    put(grid, 22, 14, 4, 2, 'brick');
    put(grid, 8, 14, 2, 2, 'steel');
    put(grid, 20, 14, 2, 2, 'steel');
    put(grid, 1, 15, 4, 2, 'tree');
    put(grid, 25, 15, 4, 2, 'tree');
  }

  function buildCore(grid) {
    put(grid, 5, 2, 4, 3, 'steel');
    put(grid, 21, 2, 4, 3, 'steel');
    put(grid, 12, 4, 6, 2, 'brick');
    put(grid, 2, 8, 5, 2, 'brick');
    put(grid, 23, 8, 5, 2, 'brick');
    put(grid, 13, 8, 4, 2, 'steel');
    put(grid, 4, 12, 4, 2, 'water');
    put(grid, 22, 12, 4, 2, 'water');
    put(grid, 9, 12, 4, 2, 'brick');
    put(grid, 17, 12, 4, 2, 'brick');
    put(grid, 12, 14, 2, 2, 'steel');
    put(grid, 16, 14, 2, 2, 'steel');
    put(grid, 1, 15, 4, 2, 'tree');
    put(grid, 25, 15, 4, 2, 'tree');
  }

  function makeMap(index) {
    const grid = emptyGrid();
    LEVELS[index].build(grid);
    addBaseFort(grid);

    // Guarantee clear staging areas around all spawn points and the player.
    carve(grid, 0, 0, 4, 4);
    carve(grid, 12, 0, 6, 4);
    carve(grid, 26, 0, 4, 4);
    carve(grid, 9, 17, 4, 3);
    carve(grid, 14, 18, 2, 2);
    return grid;
  }

  /* ============================================================
     Pre-rendered art
     ============================================================ */

  function makeSpriteCanvas() {
    const sprite = document.createElement('canvas');
    sprite.width = TILE;
    sprite.height = TILE;
    return sprite;
  }

  function seededRandom(seed) {
    let value = seed >>> 0;
    return () => {
      value = (value * 1664525 + 1013904223) >>> 0;
      return value / 4294967296;
    };
  }

  function createBrickSprite() {
    const sprite = makeSpriteCanvas();
    const c = sprite.getContext('2d');
    const random = seededRandom(1709);
    c.fillStyle = '#190e0a';
    c.fillRect(0, 0, TILE, TILE);

    const brickColors = ['#a84e30', '#b85a37', '#9f452b', '#b25332'];
    for (let row = 0; row < 4; row += 1) {
      const offset = row % 2 === 0 ? 0 : -8;
      for (let col = -1; col < 3; col += 1) {
        const x = col * 16 + offset + 1;
        const y = row * 8 + 1;
        c.fillStyle = brickColors[(row * 3 + col + 5) % brickColors.length];
        c.fillRect(x, y, 14, 6);
        c.fillStyle = 'rgba(255, 176, 115, 0.19)';
        c.fillRect(x, y, 14, 1);
        c.fillStyle = 'rgba(38, 12, 7, 0.34)';
        c.fillRect(x, y + 5, 14, 1);
        for (let i = 0; i < 3; i += 1) {
          const px = x + Math.floor(random() * 13);
          const py = y + 1 + Math.floor(random() * 4);
          c.fillStyle = random() > 0.5 ? 'rgba(64, 22, 12, 0.35)' : 'rgba(255, 186, 126, 0.16)';
          c.fillRect(px, py, 1, 1);
        }
      }
    }
    c.strokeStyle = 'rgba(8, 3, 2, 0.5)';
    c.strokeRect(0.5, 0.5, TILE - 1, TILE - 1);
    return sprite;
  }

  function createSteelSprite(variant) {
    const sprite = makeSpriteCanvas();
    const c = sprite.getContext('2d');
    const gradient = c.createLinearGradient(0, 0, TILE, TILE);
    gradient.addColorStop(0, '#758692');
    gradient.addColorStop(0.48, '#52616c');
    gradient.addColorStop(1, '#34434d');
    c.fillStyle = '#26333b';
    c.fillRect(0, 0, TILE, TILE);
    c.fillStyle = gradient;
    c.fillRect(2, 2, TILE - 4, TILE - 4);
    c.strokeStyle = 'rgba(220, 245, 255, 0.35)';
    c.lineWidth = 1;
    c.strokeRect(2.5, 2.5, TILE - 5, TILE - 5);
    c.strokeStyle = 'rgba(3, 9, 13, 0.55)';
    c.strokeRect(5.5, 5.5, TILE - 11, TILE - 11);

    c.fillStyle = 'rgba(218, 244, 255, 0.32)';
    for (let i = 0; i < 4; i += 1) {
      const x = i % 2 === 0 ? 7 : 24;
      const y = i < 2 ? 7 : 24;
      c.beginPath();
      c.arc(x, y, 1.8, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(255, 255, 255, 0.08)';
    c.beginPath();
    c.moveTo(6, 26);
    c.lineTo(26, 6);
    c.lineTo(22, 6);
    c.lineTo(6, 22);
    c.closePath();
    c.fill();

    if (variant >= 1) {
      c.strokeStyle = 'rgba(16, 23, 27, 0.62)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(11, 3);
      c.lineTo(15, 12);
      c.lineTo(10, 17);
      c.lineTo(18, 27);
      c.lineTo(16, 31);
      c.stroke();
      if (variant >= 2) {
        c.beginPath();
        c.moveTo(24, 4);
        c.lineTo(20, 10);
        c.lineTo(27, 16);
        c.stroke();
      }
    }
    c.fillStyle = 'rgba(255, 180, 84, 0.5)';
    c.fillRect(2, 29, TILE - 4, 1);
    return sprite;
  }

  function createWaterSprite(frame) {
    const sprite = makeSpriteCanvas();
    const c = sprite.getContext('2d');
    const gradient = c.createLinearGradient(0, 0, 0, TILE);
    gradient.addColorStop(0, '#0a2e3e');
    gradient.addColorStop(0.55, '#0d4053');
    gradient.addColorStop(1, '#092838');
    c.fillStyle = gradient;
    c.fillRect(0, 0, TILE, TILE);
    c.strokeStyle = 'rgba(132, 224, 233, 0.25)';
    c.lineWidth = 1;
    for (let i = 0; i < 3; i += 1) {
      const y = 8 + i * 8;
      const offset = ((frame * 5 + i * 9) % 20) - 6;
      c.beginPath();
      c.moveTo(offset, y);
      c.quadraticCurveTo(offset + 6, y - 3, offset + 12, y);
      c.quadraticCurveTo(offset + 18, y + 3, offset + 24, y);
      c.stroke();
    }
    c.fillStyle = 'rgba(194, 249, 255, 0.12)';
    c.fillRect(0, 0, TILE, 1);
    return sprite;
  }

  function createTreeSprite() {
    const sprite = makeSpriteCanvas();
    const c = sprite.getContext('2d');
    const random = seededRandom(8821);
    const shades = ['#123c2b', '#1b563c', '#236a4a', '#2d7b56'];
    for (let i = 0; i < 13; i += 1) {
      const x = 5 + random() * 23;
      const y = 5 + random() * 23;
      const radius = 4 + random() * 6;
      c.fillStyle = shades[Math.floor(random() * shades.length)];
      c.beginPath();
      c.arc(x, y, radius, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = 'rgba(160, 225, 174, 0.16)';
    for (let i = 0; i < 8; i += 1) {
      c.beginPath();
      c.arc(6 + random() * 21, 5 + random() * 15, 1.2 + random() * 1.2, 0, Math.PI * 2);
      c.fill();
    }
    return sprite;
  }

  function createBackground() {
    const bg = document.createElement('canvas');
    bg.width = W;
    bg.height = H;
    const c = bg.getContext('2d');
    const random = seededRandom(12731);

    const gradient = c.createLinearGradient(0, 0, 0, H);
    gradient.addColorStop(0, '#0a1a22');
    gradient.addColorStop(0.6, '#08141b');
    gradient.addColorStop(1, '#060f15');
    c.fillStyle = gradient;
    c.fillRect(0, 0, W, H);

    const glow = c.createRadialGradient(BASE_CENTER.x, BASE_CENTER.y, 8, BASE_CENTER.x, BASE_CENTER.y, 300);
    glow.addColorStop(0, 'rgba(55, 227, 176, 0.07)');
    glow.addColorStop(0.55, 'rgba(38, 131, 113, 0.025)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, W, H);

    c.strokeStyle = 'rgba(107, 157, 173, 0.075)';
    c.lineWidth = 1;
    c.beginPath();
    for (let x = TILE; x < W; x += TILE) {
      c.moveTo(x + 0.5, 0);
      c.lineTo(x + 0.5, H);
    }
    for (let y = TILE; y < H; y += TILE) {
      c.moveTo(0, y + 0.5);
      c.lineTo(W, y + 0.5);
    }
    c.stroke();

    c.fillStyle = 'rgba(145, 198, 209, 0.17)';
    for (let x = TILE; x < W; x += TILE * 4) {
      for (let y = TILE; y < H; y += TILE * 4) {
        c.fillRect(x - 1, y - 1, 2, 2);
      }
    }

    for (let i = 0; i < 220; i += 1) {
      const x = random() * W;
      const y = random() * H;
      c.fillStyle = random() > 0.5 ? 'rgba(140, 199, 207, 0.055)' : 'rgba(0, 0, 0, 0.16)';
      const size = random() > 0.86 ? 2 : 1;
      c.fillRect(x, y, size, size);
    }

    c.strokeStyle = 'rgba(255, 180, 84, 0.11)';
    c.lineWidth = 1.5;
    c.setLineDash([7, 9]);
    c.beginPath();
    c.arc(BASE_CENTER.x, BASE_CENTER.y, 92, 0, Math.PI * 2);
    c.stroke();
    c.setLineDash([]);

    c.strokeStyle = 'rgba(107, 157, 173, 0.08)';
    c.beginPath();
    c.arc(PLAYER_SPAWN.x + TANK / 2, PLAYER_SPAWN.y + 9, 36, 0.2, Math.PI - 0.2);
    c.stroke();

    return bg;
  }

  function initArt() {
    backgroundCanvas = createBackground();
    tileSprites = {
      brick: createBrickSprite(),
      steel: [createSteelSprite(0), createSteelSprite(1), createSteelSprite(2)],
      water: [createWaterSprite(0), createWaterSprite(1), createWaterSprite(2)],
      tree: createTreeSprite(),
    };
  }

  /* ============================================================
     Game flow
     ============================================================ */

  function makePlayer() {
    return {
      isPlayer: true,
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      dir: 0,
      active: true,
      speed: PLAYER_SPEED,
      fireCooldown: 0,
      shieldTimer: 3,
      hitFlash: 0,
      respawnTimer: 0,
      trackDistance: 0,
      moving: false,
      star: game.playerStar,
      maxHp: 1,
    };
  }

  function makeEnemyQueue(index) {
    const queue = [];
    Object.entries(LEVELS[index].count).forEach(([type, count]) => {
      for (let i = 0; i < count; i += 1) queue.push(type);
    });
    return shuffle(queue);
  }

  function setupLevel(index, announce = false) {
    game.levelIndex = index;
    game.grid = makeMap(index);
    game.baseAlive = true;
    game.enemies = [];
    game.bullets = [];
    game.powerups = [];
    game.particles = [];
    game.shockwaves = [];
    game.floaters = [];
    game.queue = makeEnemyQueue(index);
    game.spawnTimer = 1.25;
    game.freezeTimer = 0;
    game.clearPending = false;
    game.clearTimer = 0;
    game.endingReason = null;
    game.endingTimer = 0;
    game.shake = 0;
    game.flash = 0;
    game.killsThisLevel = 0;
    game.killsSinceDrop = 0;
    game.levelStartScore = game.score;
    game.waveBanner = announce ? 2.8 : 0;
    game.waveBannerMax = 2.8;
    game.player = makePlayer();
    game.state = announce ? 'playing' : game.state;
    if (announce) {
      sound.waveStart();
    }
    updateHUD();
  }

  function startNewGame() {
    sound.unlock();
    clearInput();
    game.score = 0;
    game.lives = 3;
    game.playerStar = 0;
    game.newRecord = false;
    game.state = 'playing';
    hideOverlay();
    setupLevel(0, true);
    updateHUD();
    sound.uiClick();
  }

  function continueToNextLevel() {
    if (game.state !== 'levelclear') return;
    if (game.levelIndex + 1 >= LEVELS.length) return;
    clearInput();
    hideOverlay();
    game.state = 'playing';
    setupLevel(game.levelIndex + 1, true);
    updateHUD();
    sound.uiClick();
  }

  function pauseGame() {
    if (game.state !== 'playing' || game.endingReason) return;
    game.state = 'paused';
    clearInput();
    updateHUD();
    showPauseOverlay();
    sound.uiClick();
  }

  function resumeGame() {
    if (game.state !== 'paused') return;
    clearInput();
    hideOverlay();
    game.state = 'playing';
    updateHUD();
    sound.uiClick();
  }

  function togglePause() {
    if (game.state === 'playing') pauseGame();
    else if (game.state === 'paused') resumeGame();
  }

  function beginEnding(reason, delay) {
    if (game.endingReason) return;
    game.endingReason = reason;
    game.endingTimer = delay;
    clearInput();
  }

  function finishCurrentLevel() {
    if (game.levelIndex >= LEVELS.length - 1) {
      game.state = 'victory';
      clearInput();
      updateHUD();
      persistBest();
      sound.victory();
      showVictoryOverlay();
    } else {
      game.state = 'levelclear';
      clearInput();
      updateHUD();
      persistBest();
      sound.clear();
      showLevelClearOverlay();
    }
  }

  function finishGame() {
    if (game.state !== 'playing') return;
    game.state = 'gameover';
    clearInput();
    updateHUD();
    persistBest();
    sound.gameOver();
    showGameOverOverlay();
  }

  function addScore(amount) {
    game.score += Math.max(0, Math.round(amount));
    if (game.score > game.highScore) {
      game.highScore = game.score;
      game.newRecord = true;
      persistBest();
    }
    updateHUD();
  }

  function persistBest() {
    writeStorage(BEST_KEY, game.highScore);
  }

  /* ============================================================
     HUD & overlays
     ============================================================ */

  function updateHUD() {
    ui.score.textContent = formatScore(game.score);
    ui.highScore.textContent = formatScore(game.highScore);
    ui.wave.textContent = `${pad(game.levelIndex + 1, 2)} / ${pad(LEVELS.length, 2)}`;
    ui.lives.textContent = `× ${game.lives}`;
    ui.lives.classList.toggle('danger', game.lives <= 1);
    ui.power.textContent = `${'★'.repeat(game.playerStar)}${'☆'.repeat(3 - game.playerStar)}`;

    const remaining = game.queue.length + game.enemies.length;
    ui.enemies.textContent = pad(Math.max(0, remaining), 2);

    const canPause = (game.state === 'playing' || game.state === 'paused') && !game.endingReason;
    pauseBtn.disabled = !canPause;
    pauseBtn.innerHTML = game.state === 'paused'
      ? '继续 <kbd>P</kbd>'
      : '暂停 <kbd>P</kbd>';
    pauseBtn.setAttribute('aria-label', game.state === 'paused' ? '继续游戏' : '暂停游戏');

    soundLabel.textContent = sound.muted ? '音效关' : '音效开';
    soundBtn.classList.toggle('is-muted', sound.muted);
    soundBtn.setAttribute('aria-pressed', String(!sound.muted));
  }

  function mountOverlay(html, label) {
    overlay.innerHTML = html;
    overlay.classList.remove('is-hidden');
    overlay.setAttribute('aria-label', label);
    overlay.focus({ preventScroll: true });
  }

  function hideOverlay() {
    overlay.classList.add('is-hidden');
    overlay.innerHTML = '';
  }

  function showMenuOverlay() {
    game.state = 'menu';
    updateHUD();
    mountOverlay(`
      <div class="overlay-card menu-card">
        <p class="eyebrow"><span class="live-dot"></span> DEFENSE PROTOCOL // READY</p>
        <h2 class="overlay-title">钢铁防线</h2>
        <p class="overlay-sub">敌军装甲集群正在逼近。驾驶孤军战车穿过废墟，<br class="desktop-only">击溃全部入侵者，守住最后的基地。</p>
        <div class="keyhelp">
          <div><kbd>W A S D</kbd><span>驾驶 / 转向</span></div>
          <div><kbd>SPACE</kbd><span>开火</span></div>
          <div><kbd>P</kbd><span>暂停战术</span></div>
          <div><kbd>M</kbd><span>切换音效</span></div>
        </div>
        <button type="button" class="btn-primary" data-action="start">开始战斗 <small>ENTER</small></button>
        <p class="microcopy">摧毁砖墙开辟路线 · 拾取补给强化战车 · 基地失守即任务失败</p>
      </div>
    `, '游戏主菜单');
  }

  function showPauseOverlay() {
    mountOverlay(`
      <div class="overlay-card compact">
        <p class="eyebrow">TACTICAL HOLD</p>
        <h2 class="overlay-title small">战局已冻结</h2>
        <p class="overlay-sub">调整呼吸。返回战场后，敌军会立刻继续推进。</p>
        <div class="btn-row">
          <button type="button" class="btn-primary" data-action="resume">继续战斗 <small>ENTER</small></button>
          <button type="button" class="btn-secondary" data-action="restart">重新开始</button>
        </div>
      </div>
    `, '游戏已暂停');
  }

  function showLevelClearOverlay() {
    const level = LEVELS[game.levelIndex];
    const nextLevel = LEVELS[game.levelIndex + 1];
    const earned = Math.max(0, game.score - game.levelStartScore);
    mountOverlay(`
      <div class="overlay-card">
        <p class="eyebrow">SECTOR CLEARED</p>
        <h2 class="overlay-title small">区域肃清</h2>
        <p class="overlay-sub">${level.name} 的敌军已被全部击毁。<br>防线暂时安全，但下一波钢铁洪流已经出发。</p>
        ${game.newRecord ? '<span class="new-record">◆ NEW RECORD · 新纪录</span>' : ''}
        <div class="result-grid">
          <div class="result-cell"><span>本关得分 / SCORE</span><strong class="mint">+${earned.toLocaleString('zh-CN')}</strong></div>
          <div class="result-cell"><span>剩余生命 / LIVES</span><strong>${game.lives}</strong></div>
          <div class="result-cell"><span>下一防区 / NEXT</span><strong>${nextLevel.name}</strong></div>
          <div class="result-cell"><span>最高纪录 / BEST</span><strong class="amber">${formatScore(game.highScore)}</strong></div>
        </div>
        <button type="button" class="btn-primary" data-action="next">进入下一关 <small>ENTER</small></button>
      </div>
    `, '关卡完成');
  }

  function showGameOverOverlay() {
    const baseLost = game.endingReason === 'base';
    const title = baseLost ? '基地失守' : '战车全灭';
    const copy = baseLost
      ? '指挥中心被彻底摧毁，最后一道防线已经崩溃。'
      : '最后一辆战车失去战斗能力，这片废墟暂时归于敌手。';
    mountOverlay(`
      <div class="overlay-card">
        <p class="eyebrow">MISSION FAILED // ${baseLost ? 'HQ DESTROYED' : 'ALL UNITS LOST'}</p>
        <h2 class="overlay-title small">${title}</h2>
        <p class="overlay-sub">${copy}<br>重新部署，再把这条防线夺回来。</p>
        ${game.newRecord ? '<span class="new-record">◆ NEW RECORD · 新纪录</span>' : ''}
        <div class="result-grid">
          <div class="result-cell"><span>最终得分 / SCORE</span><strong class="mint">${formatScore(game.score)}</strong></div>
          <div class="result-cell"><span>最高纪录 / BEST</span><strong class="amber">${formatScore(game.highScore)}</strong></div>
          <div class="result-cell"><span>抵达关卡 / WAVE</span><strong>${pad(game.levelIndex + 1, 2)} / ${pad(LEVELS.length, 2)}</strong></div>
          <div class="result-cell"><span>本关击毁 / KILLS</span><strong>${game.killsThisLevel}</strong></div>
        </div>
        <button type="button" class="btn-primary" data-action="restart">重新部署 <small>ENTER</small></button>
      </div>
    `, '任务失败');
  }

  function showVictoryOverlay() {
    mountOverlay(`
      <div class="overlay-card">
        <p class="eyebrow"><span class="live-dot"></span> MISSION COMPLETE</p>
        <h2 class="overlay-title small">全线告捷</h2>
        <p class="overlay-sub">所有入侵波次均已被击退。<br>焦土之上，钢线重新归于寂静。指挥官，这条防线因你而生。</p>
        ${game.newRecord ? '<span class="new-record">◆ NEW RECORD · 新纪录</span>' : ''}
        <div class="result-grid">
          <div class="result-cell"><span>最终得分 / SCORE</span><strong class="mint">${formatScore(game.score)}</strong></div>
          <div class="result-cell"><span>最高纪录 / BEST</span><strong class="amber">${formatScore(game.highScore)}</strong></div>
          <div class="result-cell"><span>存活战车 / LIVES</span><strong>× ${game.lives}</strong></div>
          <div class="result-cell"><span>完成防区 / WAVES</span><strong>${LEVELS.length} / ${LEVELS.length}</strong></div>
        </div>
        <button type="button" class="btn-primary" data-action="restart">再次挑战 <small>ENTER</small></button>
        <p class="microcopy">试试零失误通关，或者用更高的分数刷新纪录。</p>
      </div>
    `, '任务完成');
  }

  function handleConfirm() {
    if (game.state === 'menu') startNewGame();
    else if (game.state === 'paused') resumeGame();
    else if (game.state === 'levelclear') continueToNextLevel();
    else if (game.state === 'gameover' || game.state === 'victory') startNewGame();
  }

  function handleOverlayAction(action) {
    if (action === 'start' || action === 'restart') startNewGame();
    else if (action === 'resume') resumeGame();
    else if (action === 'next') continueToNextLevel();
  }

  /* ============================================================
     Input
     ============================================================ */

  function pressDirection(source, dir) {
    if (input.directions.some((entry) => entry.source === source)) return;
    input.directions.push({ source, dir });
  }

  function releaseDirection(source) {
    input.directions = input.directions.filter((entry) => entry.source !== source);
  }

  function currentDirection() {
    if (input.directions.length === 0) return null;
    return input.directions[input.directions.length - 1].dir;
  }

  function clearInput() {
    input.directions = [];
    input.fire = false;
    input.touchFire = false;
    document.querySelectorAll('.is-down').forEach((element) => element.classList.remove('is-down'));
  }

  function handleKeyDown(event) {
    const code = event.code;
    if (!event.repeat) sound.unlock();

    if (code === 'KeyM' && !event.repeat) {
      toggleSound();
      return;
    }

    if ((code === 'KeyP' || code === 'Escape') && !event.repeat) {
      if (game.state === 'playing' || game.state === 'paused') {
        event.preventDefault();
        togglePause();
      }
      return;
    }

    if (code === 'Enter' || code === 'NumpadEnter') {
      if (event.repeat) return;
      const focusedButton = event.target instanceof Element && event.target.closest('button');
      if (!focusedButton && ['menu', 'paused', 'levelclear', 'gameover', 'victory'].includes(game.state)) {
        event.preventDefault();
        handleConfirm();
      }
      return;
    }

    if (code === 'Space') {
      event.preventDefault();
      if (!event.repeat && game.state === 'playing') input.fire = true;
      return;
    }

    if (Object.prototype.hasOwnProperty.call(KEY_DIR, code)) {
      event.preventDefault();
      if (game.state === 'playing') {
        pressDirection(`key:${code}`, KEY_DIR[code]);
      }
    }
  }

  function handleKeyUp(event) {
    if (event.code === 'Space') input.fire = false;
    if (Object.prototype.hasOwnProperty.call(KEY_DIR, event.code)) {
      releaseDirection(`key:${event.code}`);
    }
  }

  function bindTouchButton(button, onDown, onUp) {
    const down = (event) => {
      event.preventDefault();
      if (game.state !== 'playing') return;
      sound.unlock();
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        /* Pointer capture is not supported everywhere. */
      }
      button.classList.add('is-down');
      onDown();
    };
    const up = (event) => {
      event.preventDefault();
      button.classList.remove('is-down');
      onUp();
    };
    button.addEventListener('pointerdown', down);
    button.addEventListener('pointerup', up);
    button.addEventListener('pointercancel', up);
    button.addEventListener('lostpointercapture', up);
    button.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  function setupInput() {
    window.addEventListener('keydown', handleKeyDown, { passive: false });
    window.addEventListener('keyup', handleKeyUp);

    document.querySelectorAll('[data-dir]').forEach((button) => {
      const dir = Number(button.dataset.dir);
      bindTouchButton(
        button,
        () => pressDirection(`touch:${dir}`, dir),
        () => releaseDirection(`touch:${dir}`),
      );
    });

    bindTouchButton(
      fireBtn,
      () => { input.touchFire = true; },
      () => { input.touchFire = false; },
    );

    soundBtn.addEventListener('click', () => {
      toggleSound();
      soundBtn.blur();
    });

    pauseBtn.addEventListener('click', () => {
      togglePause();
      pauseBtn.blur();
    });

    overlay.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;
      event.preventDefault();
      sound.unlock();
      handleOverlayAction(button.dataset.action);
    });

    window.addEventListener('pointerdown', () => sound.unlock(), { passive: true });
    window.addEventListener('keydown', () => sound.unlock(), { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && game.state === 'playing') pauseGame();
    });
    window.addEventListener('blur', () => {
      if (game.state === 'playing') pauseGame();
    });

    touchbar.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  function toggleSound() {
    sound.unlock();
    sound.toggleMuted();
    updateHUD();
  }

  /* ============================================================
     Physics & collisions
     ============================================================ */

  function solidTileAt(col, row) {
    if (row < 0 || row >= ROWS || col < 0 || col >= COLS) return true;
    const tile = game.grid[row][col];
    return Boolean(tile && (tile.type === 'brick' || tile.type === 'steel' || tile.type === 'water'));
  }

  function canTankOccupy(tank, x, y) {
    const box = { x: x + 2, y: y + 2, w: TANK - 4, h: TANK - 4 };
    if (box.x < 0 || box.y < 0 || box.x + box.w > W || box.y + box.h > H) return false;

    const c0 = Math.floor(box.x / TILE);
    const c1 = Math.floor((box.x + box.w - 0.01) / TILE);
    const r0 = Math.floor(box.y / TILE);
    const r1 = Math.floor((box.y + box.h - 0.01) / TILE);
    for (let row = r0; row <= r1; row += 1) {
      for (let col = c0; col <= c1; col += 1) {
        if (solidTileAt(col, row)) return false;
      }
    }

    if (tank.isPlayer && game.baseAlive && rectsOverlap(box, BASE)) return false;

    for (const enemy of game.enemies) {
      if (enemy === tank || !enemy.active) continue;
      if (rectsOverlap(box, tankBox(enemy))) return false;
    }
    if (!tank.isPlayer && game.player && game.player.active && rectsOverlap(box, tankBox(game.player))) {
      return false;
    }
    return true;
  }

  function moveTank(tank, distance) {
    const dir = DIRS[tank.dir];
    let remaining = distance;
    let moved = 0;
    const step = 3;
    while (remaining > 0.001) {
      const amount = Math.min(step, remaining);
      const nx = tank.x + dir.x * amount;
      const ny = tank.y + dir.y * amount;
      if (!canTankOccupy(tank, nx, ny)) break;
      tank.x = nx;
      tank.y = ny;
      moved += amount;
      tank.trackDistance = (tank.trackDistance || 0) + amount;
      remaining -= amount;
    }
    return moved;
  }

  function spawnBullet(tank, config, owner) {
    const dir = DIRS[tank.dir];
    const startX = tank.x + TANK / 2 + dir.x * (TANK / 2 + 7);
    const startY = tank.y + TANK / 2 + dir.y * (TANK / 2 + 7);
    const bullet = {
      x: startX,
      y: startY,
      dir: tank.dir,
      owner,
      speed: config.speed,
      damage: config.damage,
      source: tank,
      dead: false,
    };
    game.bullets.push(bullet);
    for (let i = 0; i < 4; i += 1) {
      game.particles.push({
        x: startX,
        y: startY,
        vx: dir.x * rand(20, 70) + rand(-30, 30),
        vy: dir.y * rand(20, 70) + rand(-30, 30),
        life: rand(0.08, 0.2),
        maxLife: 0.2,
        size: rand(1, 2.5),
        color: owner === 'player' ? '#bffff0' : '#ffd28a',
        kind: 'spark',
        drag: 3,
      });
    }
    return bullet;
  }

  function firePlayer() {
    const player = game.player;
    if (!player || !player.active || player.fireCooldown > 0) return;
    const config = PLAYER_FIRE[game.playerStar];
    const activeShots = game.bullets.filter((bullet) => bullet.owner === 'player' && !bullet.dead).length;
    if (activeShots >= config.maxBullets) return;
    spawnBullet(player, config, 'player');
    player.fireCooldown = config.cooldown;
    sound.playerShoot();
  }

  function fireEnemy(enemy) {
    const config = ENEMY_TYPES[enemy.type];
    const maxShots = enemy.type === 'sniper' ? 2 : 1;
    const activeShots = game.bullets.filter(
      (bullet) => bullet.owner === 'enemy' && bullet.source === enemy && !bullet.dead,
    ).length;
    if (activeShots >= maxShots) return false;
    spawnBullet(enemy, {
      speed: config.bulletSpeed * (1 + game.levelIndex * 0.035),
      damage: 1,
    }, 'enemy');
    sound.enemyShoot();
    return true;
  }

  /* ============================================================
     World updates
     ============================================================ */

  function updatePlayer(dt) {
    const player = game.player;
    if (!player) return;

    player.shieldTimer = Math.max(0, player.shieldTimer - dt);
    player.hitFlash = Math.max(0, player.hitFlash - dt);
    player.fireCooldown = Math.max(0, player.fireCooldown - dt);
    player.moving = false;

    if (!player.active) {
      if (player.respawnTimer > 0) {
        player.respawnTimer -= dt;
        if (player.respawnTimer <= 0 && game.lives > 0 && game.baseAlive && !game.endingReason) {
          respawnPlayer();
        }
      }
      return;
    }

    const direction = currentDirection();
    if (direction !== null) {
      player.dir = direction;
      const moved = moveTank(player, player.speed * dt);
      player.moving = moved > 0;
    }

    if (input.fire || input.touchFire) firePlayer();
  }

  function respawnPlayer() {
    const player = game.player;
    const probe = { ...player, isPlayer: true, x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y };
    if (!canTankOccupy(probe, PLAYER_SPAWN.x, PLAYER_SPAWN.y)) {
      player.respawnTimer = 0.45;
      return;
    }
    player.x = PLAYER_SPAWN.x;
    player.y = PLAYER_SPAWN.y;
    player.dir = 0;
    player.active = true;
    player.shieldTimer = 3;
    player.fireCooldown = 0;
    player.hitFlash = 0;
    player.trackDistance = 0;
    player.respawnTimer = 0;
    player.star = game.playerStar;
    player.moving = false;
    spawnRing(PLAYER_SPAWN.x + TANK / 2, PLAYER_SPAWN.y + TANK / 2, '#52f0c5');
    sound.spawn();
    updateHUD();
  }

  function chooseEnemyDirection(enemy) {
    const eCenter = { x: enemy.x + TANK / 2, y: enemy.y + TANK / 2 };
    const wantPlayer = enemy.huntPlayer && game.player.active && Math.random() < 0.7;
    const target = wantPlayer
      ? { x: game.player.x + TANK / 2, y: game.player.y + TANK / 2 }
      : BASE_CENTER;

    const options = [];
    for (let dir = 0; dir < 4; dir += 1) {
      if (dir === oppositeDir(enemy.dir) && Math.random() < 0.82) continue;
      if (canTankOccupy(enemy, enemy.x + DIRS[dir].x * 17, enemy.y + DIRS[dir].y * 17)) {
        options.push(dir);
      }
    }

    if (options.length === 0) {
      for (let dir = 0; dir < 4; dir += 1) {
        if (canTankOccupy(enemy, enemy.x + DIRS[dir].x * 17, enemy.y + DIRS[dir].y * 17)) {
          options.push(dir);
        }
      }
    }
    if (options.length === 0) return;

    let bestDir = options[0];
    let bestScore = -Infinity;
    for (const dir of options) {
      const vector = DIRS[dir];
      const probeX = eCenter.x + vector.x * 46;
      const probeY = eCenter.y + vector.y * 46;
      const targetDistance = Math.hypot(target.x - probeX, (target.y - probeY) * 1.08);
      let score = -targetDistance + Math.random() * 125;
      if (dir === enemy.dir) score += 24;
      if (dir === oppositeDir(enemy.dir)) score -= 170;
      if (score > bestScore) {
        bestScore = score;
        bestDir = dir;
      }
    }
    enemy.dir = bestDir;
  }

  function updateEnemies(dt) {
    for (const enemy of game.enemies) {
      if (enemy.dead) continue;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt);

      if (enemy.spawnTimer > 0) {
        enemy.spawnTimer -= dt;
        if (enemy.spawnTimer <= 0) {
          enemy.active = true;
          enemy.spawnTimer = 0;
          enemy.fireCooldown = rand(0.7, 1.4);
        }
        continue;
      }
      if (!enemy.active) continue;
      if (game.freezeTimer > 0) continue;

      enemy.fireCooldown -= dt;
      enemy.turnTimer -= dt;
      if (enemy.turnTimer <= 0 || enemy.blocked) {
        chooseEnemyDirection(enemy);
        enemy.turnTimer = rand(1.05, 2.35);
        enemy.blocked = false;
      }

      const moved = moveTank(enemy, enemy.speed * dt);
      if (moved <= 0.0001) enemy.blocked = true;

      if (game.baseAlive && rectsOverlap(tankBox(enemy), BASE)) {
        destroyBase();
        return;
      }

      if (enemy.fireCooldown <= 0) {
        const didFire = fireEnemy(enemy);
        const config = ENEMY_TYPES[enemy.type];
        const rateScale = Math.max(0.62, 1 - game.levelIndex * 0.06);
        enemy.fireCooldown = didFire
          ? rand(config.fireMin, config.fireMax) * rateScale
          : 0.28;
      }
    }
    game.enemies = game.enemies.filter((enemy) => !enemy.dead);
  }

  function damageEnemy(enemy, damage) {
    if (!enemy || enemy.dead || !enemy.active || enemy.spawnTimer > 0) return;
    enemy.hp -= damage;
    enemy.hitFlash = 0.16;
    if (enemy.hp <= 0) {
      killEnemy(enemy, {});
    } else {
      sound.enemyHit();
      sparkBurst(
        enemy.x + TANK / 2,
        enemy.y + TANK / 2,
        ENEMY_TYPES[enemy.type].light,
        7,
      );
    }
  }

  function killEnemy(enemy, options = {}) {
    if (!enemy || enemy.dead) return;
    enemy.dead = true;
    game.enemies = game.enemies.filter((item) => item !== enemy);
    game.killsThisLevel += 1;

    const type = ENEMY_TYPES[enemy.type];
    addScore(type.score);
    explode(enemy.x + TANK / 2, enemy.y + TANK / 2, enemy.type === 'heavy' ? 1.45 : 1.05);
    if (!options.silent) sound.enemyExplode();
    addFloater(enemy.x + TANK / 2, enemy.y + TANK / 2 - 18, `+${type.score}`, type.trim);

    if (options.drop !== false) maybeDropPowerup(enemy);
    checkForLevelClear();
  }

  function killPlayer() {
    if (!game.player || !game.player.active || game.endingReason || game.state !== 'playing') return;
    const player = game.player;
    player.active = false;
    game.lives = Math.max(0, game.lives - 1);
    game.playerStar = Math.max(0, game.playerStar - 1);
    player.star = game.playerStar;
    explode(player.x + TANK / 2, player.y + TANK / 2, 2.2, ['#bafff0', '#ffd178', '#ff7a45', '#ffffff']);
    sound.playerExplode();
    game.shake = Math.max(game.shake, 14);
    game.flash = Math.max(game.flash, 0.16);
    player.respawnTimer = game.lives > 0 ? 1.6 : 0;
    updateHUD();
    if (game.lives <= 0) beginEnding('lives', 1.55);
  }

  function destroyBase() {
    if (!game.baseAlive || game.endingReason) return;
    game.baseAlive = false;
    explode(BASE_CENTER.x, BASE_CENTER.y, 3, ['#ffd683', '#ff9d52', '#ff5f3d', '#fff7dc']);
    sound.baseLost();
    game.shake = 24;
    game.flash = 0.45;
    beginEnding('base', 1.8);
    updateHUD();
  }

  function hitTile(bullet) {
    const col = Math.floor(bullet.x / TILE);
    const row = Math.floor(bullet.y / TILE);
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    const tile = game.grid[row][col];
    if (!tile) return false;
    if (tile.type === 'brick') {
      game.grid[row][col] = null;
      brickDebris(col * TILE + TILE / 2, row * TILE + TILE / 2);
      sound.brick();
      return true;
    }
    if (tile.type === 'steel') {
      if (bullet.owner === 'player') {
        tile.hp -= bullet.damage;
        sparkBurst(bullet.x, bullet.y, '#d9f4ff', 8);
        if (tile.hp <= 0) {
          game.grid[row][col] = null;
          steelDebris(col * TILE + TILE / 2, row * TILE + TILE / 2);
        }
      } else {
        sparkBurst(bullet.x, bullet.y, '#9ebccb', 4);
      }
      sound.steel();
      return true;
    }
    return false;
  }

  function updateBullets(dt) {
    for (const bullet of game.bullets) {
      if (bullet.dead) continue;
      if (game.endingReason || game.clearPending) break;
      let travel = bullet.speed * dt;
      const vector = DIRS[bullet.dir];

      while (travel > 0 && !bullet.dead) {
        const step = Math.min(6, travel);
        bullet.x += vector.x * step;
        bullet.y += vector.y * step;
        travel -= step;

        if (bullet.x < -4 || bullet.x > W + 4 || bullet.y < -4 || bullet.y > H + 4) {
          bullet.dead = true;
          sparkBurst(clamp(bullet.x, 0, W), clamp(bullet.y, 0, H), '#ffcf87', 3);
          break;
        }

        if (bullet.owner === 'enemy' && game.baseAlive && pointInRect(bullet.x, bullet.y, BASE)) {
          bullet.dead = true;
          destroyBase();
          break;
        }

        if (hitTile(bullet)) {
          bullet.dead = true;
          break;
        }

        if (bullet.owner === 'player') {
          let hitEnemy = null;
          for (const enemy of game.enemies) {
            if (enemy.dead || !enemy.active || enemy.spawnTimer > 0) continue;
            if (rectsOverlap(bulletBox(bullet), tankBox(enemy))) {
              hitEnemy = enemy;
              break;
            }
          }
          if (hitEnemy) {
            bullet.dead = true;
            damageEnemy(hitEnemy, bullet.damage);
            sparkBurst(bullet.x, bullet.y, '#fef3c2', 4);
            break;
          }
        } else if (game.player.active && rectsOverlap(bulletBox(bullet), tankBox(game.player))) {
          bullet.dead = true;
          if (game.player.shieldTimer > 0) {
            sparkBurst(bullet.x, bullet.y, '#8ffff0', 9);
            sound.shieldHit();
          } else {
            killPlayer();
          }
          break;
        }
      }
    }

    // Player projectiles can intercept enemy projectiles mid-air.
    for (const playerBullet of game.bullets) {
      if (playerBullet.dead || playerBullet.owner !== 'player') continue;
      for (const enemyBullet of game.bullets) {
        if (enemyBullet.dead || enemyBullet.owner !== 'enemy') continue;
        if (rectsOverlap(bulletBox(playerBullet), bulletBox(enemyBullet))) {
          playerBullet.dead = true;
          enemyBullet.dead = true;
          sparkBurst((playerBullet.x + enemyBullet.x) / 2, (playerBullet.y + enemyBullet.y) / 2, '#fff0ba', 5);
          break;
        }
      }
    }

    game.bullets = game.bullets.filter((bullet) => !bullet.dead);
  }

  function maybeDropPowerup(enemy) {
    if (game.powerups.length >= 3) return;
    game.killsSinceDrop += 1;
    const guaranteed = game.killsSinceDrop >= 6;
    if (!guaranteed && Math.random() > 0.21) return;

    game.killsSinceDrop = 0;
    const totalWeight = POWERUP_POOL.reduce((sum, [, weight]) => sum + weight, 0);
    let roll = Math.random() * totalWeight;
    let chosen = POWERUP_POOL[0][0];
    for (const [type, weight] of POWERUP_POOL) {
      roll -= weight;
      if (roll <= 0) {
        chosen = type;
        break;
      }
    }

    game.powerups.push({
      type: chosen,
      x: clamp(enemy.x + TANK / 2, 20, W - 20),
      y: clamp(enemy.y + TANK / 2, 20, H - 20),
      life: 15,
      phase: Math.random() * Math.PI * 2,
    });
    sound.drop();
    spawnRing(enemy.x + TANK / 2, enemy.y + TANK / 2, POWERUPS[chosen].color, 12);
  }

  function updatePowerups(dt) {
    for (const powerup of game.powerups) {
      powerup.life -= dt;
      if (powerup.life <= 0) continue;
      if (!game.player.active) continue;
      if (rectsOverlap(
        { x: powerup.x - 15, y: powerup.y - 15, w: 30, h: 30 },
        tankBox(game.player),
      )) {
        collectPowerup(powerup);
        powerup.life = -1;
      }
    }
    game.powerups = game.powerups.filter((powerup) => powerup.life > 0);
  }

  function collectPowerup(powerup) {
    const info = POWERUPS[powerup.type];
    const px = powerup.x;
    const py = powerup.y;
    sound.pickup();
    spawnRing(px, py, info.color, 20);
    sparkBurst(px, py, info.color, 12);

    if (powerup.type === 'star') {
      if (game.playerStar < 3) {
        game.playerStar += 1;
        game.player.star = game.playerStar;
        addFloater(px, py - 18, '火力提升', info.color);
      } else {
        addScore(250);
        addFloater(px, py - 18, '火力已满 +250', info.color);
      }
    } else if (powerup.type === 'shield') {
      game.player.shieldTimer = Math.max(game.player.shieldTimer, 9);
      addFloater(px, py - 18, '护盾展开', info.color);
    } else if (powerup.type === 'life') {
      if (game.lives < MAX_LIVES) {
        game.lives += 1;
        addFloater(px, py - 18, '生命 +1', info.color);
      } else {
        addScore(300);
        addFloater(px, py - 18, '生命已满 +300', info.color);
      }
    } else if (powerup.type === 'bomb') {
      bombAllEnemies();
    } else if (powerup.type === 'freeze') {
      game.freezeTimer = Math.max(game.freezeTimer, 7);
      sound.freeze();
      addFloater(px, py - 18, '敌军冻结', info.color);
    }
    updateHUD();
  }

  function bombAllEnemies() {
    sound.bomb();
    game.flash = Math.max(game.flash, 0.18);
    game.shake = Math.max(game.shake, 18);
    const targets = game.enemies.slice();
    for (const enemy of targets) {
      explode(enemy.x + TANK / 2, enemy.y + TANK / 2, 0.9);
      killEnemy(enemy, { drop: false, silent: true });
    }
    addFloater(W / 2, H / 2 - 30, '全域轰炸', '#ffd277');
    checkForLevelClear();
  }

  function updateSpawning(dt) {
    if (game.queue.length === 0 || game.clearPending) return;
    const maxActive = LEVELS[game.levelIndex].maxActive;
    if (game.enemies.length >= maxActive) return;

    game.spawnTimer -= dt;
    if (game.spawnTimer > 0) return;

    const spawnPoint = findFreeSpawnPoint();
    if (!spawnPoint) {
      game.spawnTimer = 0.55;
      return;
    }

    const type = game.queue.shift();
    const config = ENEMY_TYPES[type];
    game.enemies.push({
      type,
      x: spawnPoint.x,
      y: spawnPoint.y,
      dir: 2,
      active: false,
      spawnTimer: 0.95,
      fireCooldown: rand(0.8, 1.4),
      turnTimer: rand(0.8, 1.5),
      blocked: false,
      hitFlash: 0,
      trackDistance: 0,
      hp: config.hp,
      maxHp: config.hp,
      speed: config.speed * (1 + game.levelIndex * 0.055),
      huntPlayer: Math.random() < config.huntChance,
      moving: false,
      isPlayer: false,
    });
    sound.spawn();
    game.spawnTimer = rand(1.4, 2.15);
  }

  function findFreeSpawnPoint() {
    const points = shuffle(ENEMY_SPAWNS);
    for (const point of points) {
      const broadBox = { x: point.x - 8, y: point.y - 8, w: TANK + 16, h: TANK + 16 };
      let occupied = false;
      for (const enemy of game.enemies) {
        if (rectsOverlap(broadBox, tankBox(enemy))) {
          occupied = true;
          break;
        }
      }
      if (!occupied && game.player.active && rectsOverlap(broadBox, tankBox(game.player))) {
        occupied = true;
      }
      if (!occupied) return point;
    }
    return null;
  }

  function checkForLevelClear() {
    if (game.state !== 'playing' || game.endingReason || game.clearPending) return;
    if (game.queue.length === 0 && game.enemies.length === 0) {
      game.clearPending = true;
      game.clearTimer = 1.45;
      game.bullets = game.bullets.filter((bullet) => bullet.owner === 'player');
    }
  }

  /* ============================================================
     Effects
     ============================================================ */

  function addParticle(particle) {
    if (game.particles.length > 300) game.particles.splice(0, game.particles.length - 300);
    game.particles.push(particle);
  }

  function explode(x, y, scale = 1, palette = ['#ffd58a', '#ff9a4e', '#ff5d3b', '#fff3d1']) {
    const count = Math.round(13 + 13 * scale);
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(18, 125) * scale;
      const kind = Math.random() < 0.28 ? 'smoke' : 'spark';
      addParticle({
        x: x + rand(-6, 6) * scale,
        y: y + rand(-6, 6) * scale,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.28, 0.72) * (kind === 'smoke' ? 1.5 : 1),
        maxLife: 0.9,
        size: rand(1.6, 4) * (kind === 'smoke' ? 2.1 : scale),
        color: kind === 'smoke' ? 'rgba(39, 46, 49, 0.55)' : palette[Math.floor(Math.random() * palette.length)],
        kind,
        drag: kind === 'smoke' ? 1.2 : 2.4,
      });
    }
    game.shockwaves.push({
      x,
      y,
      radius: 7,
      maxRadius: 32 * scale + 10,
      life: 0.46,
      maxLife: 0.46,
      color: palette[0],
    });
    game.shake = Math.max(game.shake, Math.min(18, 3 + scale * 4));
    if (scale >= 2) game.flash = Math.max(game.flash, 0.13);
  }

  function sparkBurst(x, y, color, count = 6) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(18, 90);
      addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.12, 0.38),
        maxLife: 0.38,
        size: rand(1, 2.4),
        color,
        kind: 'spark',
        drag: 3,
      });
    }
  }

  function brickDebris(x, y) {
    for (let i = 0; i < 10; i += 1) {
      addParticle({
        x: x + rand(-12, 12),
        y: y + rand(-12, 12),
        vx: rand(-75, 75),
        vy: rand(-75, 75),
        life: rand(0.22, 0.55),
        maxLife: 0.55,
        size: rand(2, 4.5),
        color: Math.random() > 0.5 ? '#b75a37' : '#7c3826',
        kind: 'debris',
        drag: 2.2,
      });
    }
  }

  function steelDebris(x, y) {
    for (let i = 0; i < 14; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(20, 100);
      addParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: rand(0.25, 0.6),
        maxLife: 0.6,
        size: rand(1, 3),
        color: Math.random() > 0.35 ? '#c9e3ef' : '#7894a0',
        kind: 'spark',
        drag: 2,
      });
    }
    explode(x, y, 0.6, ['#ecfbff', '#a7c8d4', '#ffd489']);
  }

  function spawnRing(x, y, color, size = 24) {
    game.shockwaves.push({
      x,
      y,
      radius: 4,
      maxRadius: size,
      life: 0.38,
      maxLife: 0.38,
      color,
    });
  }

  function addFloater(x, y, text, color) {
    game.floaters.push({
      x: clamp(x, 50, W - 50),
      y: clamp(y, 40, H - 20),
      text,
      color,
      life: 1,
      maxLife: 1,
      vy: -26,
    });
  }

  function updateEffects(dt) {
    for (const particle of game.particles) {
      particle.life -= dt;
      if (particle.life <= 0) continue;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      const drag = Math.max(0, 1 - particle.drag * dt);
      particle.vx *= drag;
      particle.vy *= drag;
      if (particle.kind === 'smoke') {
        particle.vy -= 9 * dt;
        particle.size += 3.5 * dt;
      }
    }
    game.particles = game.particles.filter((particle) => particle.life > 0);

    for (const wave of game.shockwaves) {
      wave.life -= dt;
      wave.radius += (wave.maxRadius - wave.radius) * Math.min(1, dt * 9);
    }
    game.shockwaves = game.shockwaves.filter((wave) => wave.life > 0);

    for (const floater of game.floaters) {
      floater.life -= dt;
      floater.y += floater.vy * dt;
      floater.vy *= Math.max(0, 1 - 2.4 * dt);
    }
    game.floaters = game.floaters.filter((floater) => floater.life > 0);
  }

  /* ============================================================
     Main update
     ============================================================ */

  function update(dt) {
    game.freezeTimer = Math.max(0, game.freezeTimer - dt);
    game.waveBanner = Math.max(0, game.waveBanner - dt);
    game.shake = Math.max(0, game.shake - 30 * dt);
    game.flash = Math.max(0, game.flash - 2.6 * dt);

    if (game.endingReason) {
      game.endingTimer -= dt;
      updateEffects(dt);
      if (game.endingTimer <= 0) finishGame();
      return;
    }

    updatePlayer(dt);
    updateEnemies(dt);

    if (!game.endingReason) {
      updateBullets(dt);
      updatePowerups(dt);
      updateSpawning(dt);
    }

    updateEffects(dt);

    if (game.clearPending && !game.endingReason) {
      game.clearTimer -= dt;
      if (game.clearTimer <= 0) {
        game.clearPending = false;
        finishCurrentLevel();
      }
    }
  }

  /* ============================================================
     Rendering
     ============================================================ */

  function drawBackground() {
    if (backgroundCanvas) ctx.drawImage(backgroundCanvas, 0, 0);
    else {
      ctx.fillStyle = '#08141b';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function drawTiles() {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const tile = game.grid[row][col];
        if (!tile || tile.type === 'tree') continue;
        const x = col * TILE;
        const y = row * TILE;
        if (tile.type === 'brick') {
          ctx.drawImage(tileSprites.brick, x, y);
        } else if (tile.type === 'steel') {
          ctx.drawImage(tileSprites.steel[clamp(3 - tile.hp, 0, 2)], x, y);
        } else if (tile.type === 'water') {
          const frame = (Math.floor(game.clock * 3.2 + (col * 0.7 + row * 1.3))) % 3;
          ctx.drawImage(tileSprites.water[frame], x, y);
        }
      }
    }
  }

  function drawTrees() {
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const tile = game.grid[row][col];
        if (!tile || tile.type !== 'tree') continue;
        ctx.drawImage(tileSprites.tree, col * TILE, row * TILE);
      }
    }
  }

  function drawStar(cx, cy, outer, inner, points = 5) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i += 1) {
      const radius = i % 2 === 0 ? outer : inner;
      const angle = -Math.PI / 2 + (i * Math.PI) / points;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawBase() {
    const { x, y } = BASE;
    const cx = BASE_CENTER.x;
    const cy = BASE_CENTER.y;
    const pulse = (Math.sin(game.clock * 2.4) + 1) / 2;

    if (!game.baseAlive) {
      ctx.save();
      ctx.fillStyle = '#060b0e';
      roundRectPath(x + 3, y + 7, 58, 54, 8);
      ctx.fill();
      ctx.fillStyle = '#172026';
      ctx.beginPath();
      ctx.moveTo(x + 6, y + 58);
      ctx.lineTo(x + 14, y + 28);
      ctx.lineTo(x + 29, y + 38);
      ctx.lineTo(x + 39, y + 18);
      ctx.lineTo(x + 57, y + 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2b3439';
      for (let i = 0; i < 7; i += 1) {
        ctx.fillRect(x + 9 + (i * 8) % 46, y + 42 + (i * 11) % 16, 5 + (i % 3) * 2, 3);
      }
      ctx.fillStyle = 'rgba(255, 111, 68, 0.45)';
      ctx.fillRect(x + 20, y + 50, 3, 2);
      ctx.fillRect(x + 42, y + 36, 2, 2);
      ctx.restore();
      return;
    }

    const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 82);
    glow.addColorStop(0, `rgba(55, 227, 176, ${0.13 + pulse * 0.05})`);
    glow.addColorStop(0.5, 'rgba(39, 135, 115, 0.045)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 34, y - 34, 132, 132);

    ctx.fillStyle = 'rgba(2, 7, 10, 0.55)';
    roundRectPath(x + 5, y + 8, 56, 54, 8);
    ctx.fill();

    const platform = ctx.createLinearGradient(x, y, x + 64, y + 64);
    platform.addColorStop(0, '#19343a');
    platform.addColorStop(1, '#0b1c22');
    ctx.fillStyle = platform;
    roundRectPath(x + 3, y + 3, 58, 58, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(55, 227, 176, 0.58)';
    ctx.lineWidth = 1.5;
    roundRectPath(x + 3.5, y + 3.5, 57, 57, 8);
    ctx.stroke();
    ctx.strokeStyle = `rgba(55, 227, 176, ${0.16 + pulse * 0.22})`;
    ctx.lineWidth = 1;
    roundRectPath(x + 9.5, y + 9.5, 45, 45, 5);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 180, 84, 0.75)';
    ctx.fillRect(x + 8, y + 53, 8, 2);
    ctx.fillRect(x + 48, y + 53, 8, 2);

    ctx.save();
    ctx.translate(cx, cy + 1);

    ctx.fillStyle = 'rgba(55, 227, 176, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-7, -14);
    ctx.lineTo(-27, -5);
    ctx.lineTo(-17, 3);
    ctx.lineTo(-25, 12);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(7, -14);
    ctx.lineTo(27, -5);
    ctx.lineTo(17, 3);
    ctx.lineTo(25, 12);
    ctx.lineTo(6, 8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0e3335';
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(18, -16);
    ctx.lineTo(14, 8);
    ctx.lineTo(0, 24);
    ctx.lineTo(-14, 8);
    ctx.lineTo(-18, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(155, 255, 226, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ffb454';
    drawStar(0, -1, 10.5, 4.4, 5);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fillRect(-12, 14, 24, 2);

    ctx.strokeStyle = `rgba(79, 220, 255, ${0.2 + pulse * 0.15})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawTankBody(tank) {
    const palette = tank.isPlayer ? PLAYER_PALETTE : ENEMY_TYPES[tank.type];
    ctx.save();
    const inheritedAlpha = ctx.globalAlpha;
    ctx.translate(tank.x + TANK / 2, tank.y + TANK / 2);
    ctx.rotate(tank.dir * Math.PI / 2);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.beginPath();
    ctx.ellipse(1.5, 5, 22, 21, 0, 0, Math.PI * 2);
    ctx.fill();

    // Treads
    ctx.fillStyle = palette.track;
    roundRectPath(-23, -22, 8, 44, 3);
    ctx.fill();
    roundRectPath(15, -22, 8, 44, 3);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.rect(-23, -22, 8, 44);
    ctx.rect(15, -22, 8, 44);
    ctx.clip();
    const treadOffset = (tank.trackDistance || 0) * 0.8;
    for (let i = 0; i < 8; i += 1) {
      const ty = -21 + ((i * 6 + treadOffset) % 43);
      ctx.fillStyle = 'rgba(220, 241, 242, 0.13)';
      ctx.fillRect(-23, ty, 8, 1.5);
      ctx.fillRect(15, ty, 8, 1.5);
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 1;
    roundRectPath(-23.5, -22.5, 9, 45, 3);
    ctx.stroke();
    roundRectPath(14.5, -22.5, 9, 45, 3);
    ctx.stroke();

    // Barrel
    ctx.fillStyle = palette.dark;
    roundRectPath(-4, -36, 8, 28, 2);
    ctx.fill();
    ctx.fillStyle = palette.body;
    roundRectPath(-2.8, -35, 5.6, 25, 2);
    ctx.fill();
    ctx.fillStyle = palette.trim;
    roundRectPath(-5, -37, 10, 4, 1.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(-4, -34, 8, 1.5);

    // Hull
    const hull = ctx.createLinearGradient(-18, -20, 18, 21);
    hull.addColorStop(0, palette.light);
    hull.addColorStop(0.27, palette.body);
    hull.addColorStop(1, palette.dark);
    ctx.fillStyle = hull;
    roundRectPath(-18, -20, 36, 41, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.lineWidth = 1.2;
    roundRectPath(-18, -20, 36, 41, 6);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(-15, -19);
    ctx.lineTo(15, -19);
    ctx.lineTo(11, -13);
    ctx.lineTo(-11, -13);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.fillRect(-13, 15, 26, 2);
    ctx.fillStyle = palette.trim;
    ctx.globalAlpha = inheritedAlpha * 0.7;
    ctx.fillRect(-12, 18, 8, 1.5);
    ctx.fillRect(4, 18, 8, 1.5);
    ctx.globalAlpha = inheritedAlpha;

    // Headlights / marker lights
    ctx.fillStyle = tank.isPlayer ? '#fbffcf' : 'rgba(255, 241, 200, 0.72)';
    ctx.fillRect(-13, -15, 3, 2);
    ctx.fillRect(10, -15, 3, 2);

    // Turret
    const turret = ctx.createRadialGradient(-4, -4, 1, 0, 1, 13);
    turret.addColorStop(0, palette.light);
    turret.addColorStop(0.35, palette.body);
    turret.addColorStop(1, palette.dark);
    ctx.fillStyle = turret;
    ctx.beginPath();
    ctx.arc(0, -1, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, -1, 7.2, 0.15, Math.PI * 1.1);
    ctx.stroke();

    if (tank.isPlayer) {
      ctx.fillStyle = '#062c24';
      drawStar(0, 6, 4.4, 1.8, 5);
      ctx.fill();
    } else if (tank.type === 'heavy') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(-16, 3, 5, 10);
      ctx.fillRect(11, 3, 5, 10);
    }

    if (tank.hitFlash > 0) {
      ctx.globalAlpha = inheritedAlpha * clamp(tank.hitFlash * 4, 0, 0.65);
      ctx.fillStyle = '#ffffff';
      roundRectPath(-17, -19, 34, 39, 6);
      ctx.fill();
      ctx.globalAlpha = inheritedAlpha;
    }
    ctx.restore();
  }

  function drawSpawnPortal(cx, cy) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(game.clock * 5) * 2, game.clock * 1.8, game.clock * 1.8 + Math.PI * 1.6);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 223, 160, 0.3)';
    ctx.beginPath();
    ctx.arc(0, 0, 33, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = '#ffb454';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTank(tank) {
    const spawning = !tank.active && tank.spawnTimer > 0;
    if (!tank.active && !spawning) return;

    const cx = tank.x + TANK / 2;
    const cy = tank.y + TANK / 2;

    if (spawning) drawSpawnPortal(cx, cy);

    ctx.save();
    if (spawning) {
      ctx.globalAlpha = 0.22 + 0.4 * Math.abs(Math.sin(game.clock * 11 + tank.x));
    }
    drawTankBody(tank);
    ctx.restore();

    if (tank.isPlayer && tank.active && tank.shieldTimer > 0) {
      ctx.save();
      const alpha = 0.24 + 0.1 * Math.sin(game.clock * 5);
      const shield = ctx.createRadialGradient(cx, cy, 16, cx, cy, 35);
      shield.addColorStop(0, 'rgba(55, 227, 176, 0)');
      shield.addColorStop(0.72, `rgba(64, 240, 195, ${alpha * 0.45})`);
      shield.addColorStop(1, `rgba(143, 255, 228, ${alpha * 0.08})`);
      ctx.fillStyle = shield;
      ctx.beginPath();
      ctx.arc(cx, cy, 35, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(130, 255, 225, ${alpha + 0.22})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([10, 6]);
      ctx.lineDashOffset = -game.clock * 24;
      ctx.beginPath();
      ctx.arc(cx, cy, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (!tank.isPlayer && tank.active && tank.maxHp > 1) {
      const width = 30;
      const x = cx - width / 2;
      const y = tank.y - 8;
      ctx.fillStyle = 'rgba(3, 8, 10, 0.72)';
      ctx.fillRect(x - 1, y - 1, width + 2, 5);
      ctx.fillStyle = ENEMY_TYPES[tank.type].body;
      ctx.fillRect(x, y, width * clamp(tank.hp / tank.maxHp, 0, 1), 3);
    }

    if (!tank.isPlayer && tank.active && game.freezeTimer > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#b9f3ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 25, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(158, 233, 255, 0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, 23, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.78;
      drawSnowflake(cx, cy - 30, 4);
      ctx.restore();
    }
  }

  function drawTanks() {
    const tanks = [];
    if (game.player && game.player.active) tanks.push(game.player);
    tanks.push(...game.enemies);
    tanks.sort((a, b) => a.y - b.y);
    for (const tank of tanks) drawTank(tank);
  }

  function drawBullets() {
    for (const bullet of game.bullets) {
      if (bullet.dead) continue;
      const isPlayer = bullet.owner === 'player';
      const color = isPlayer ? '#71ffe1' : '#ffb56b';
      const core = isPlayer ? '#f4fffc' : '#fff4d8';
      const size = isPlayer && game.playerStar >= 2 ? 4.5 : 3.7;
      ctx.save();
      ctx.translate(bullet.x, bullet.y);
      ctx.rotate(bullet.dir * Math.PI / 2);

      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 4.4);
      glow.addColorStop(0, isPlayer ? 'rgba(72, 255, 217, 0.65)' : 'rgba(255, 147, 83, 0.68)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, size * 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';

      const trail = ctx.createLinearGradient(0, 3, 0, 19);
      trail.addColorStop(0, color);
      trail.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = size * 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.lineTo(0, 18);
      ctx.stroke();

      ctx.fillStyle = color;
      roundRectPath(-size, -size * 2.1, size * 2, size * 3.7, size);
      ctx.fill();
      ctx.fillStyle = core;
      roundRectPath(-size * 0.45, -size * 2.2, size * 0.9, size * 1.9, size * 0.4);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawSnowflake(cx, cy, radius) {
    ctx.save();
    ctx.strokeStyle = '#d6f8ff';
    ctx.lineWidth = 1.2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
      const branchAngle = angle + Math.PI / 3;
      ctx.moveTo(cx + Math.cos(angle) * radius * 0.62, cy + Math.sin(angle) * radius * 0.62);
      ctx.lineTo(
        cx + Math.cos(angle) * radius * 0.62 + Math.cos(branchAngle) * radius * 0.28,
        cy + Math.sin(angle) * radius * 0.62 + Math.sin(branchAngle) * radius * 0.28,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawPowerups() {
    for (const powerup of game.powerups) {
      const info = POWERUPS[powerup.type];
      const bob = Math.sin(game.clock * 3.2 + powerup.phase) * 3;
      const alpha = powerup.life < 3 ? 0.35 + 0.65 * Math.abs(Math.sin(game.clock * 10)) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(powerup.x, powerup.y + bob);
      ctx.rotate(Math.sin(game.clock * 2 + powerup.phase) * 0.07);

      const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
      glow.addColorStop(0, `${info.color}44`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(5, 14, 18, 0.92)';
      roundRectPath(-14, -14, 28, 28, 7);
      ctx.fill();
      ctx.strokeStyle = info.color;
      ctx.lineWidth = 1.3;
      roundRectPath(-14, -14, 28, 28, 7);
      ctx.stroke();
      ctx.fillStyle = info.color;
      ctx.globalAlpha = alpha * 0.16;
      roundRectPath(-11, -11, 22, 22, 5);
      ctx.fill();
      ctx.globalAlpha = alpha;

      ctx.translate(0, 0);
      ctx.fillStyle = info.color;
      if (powerup.type === 'star') {
        drawStar(0, 0, 8, 3.4, 5);
        ctx.fill();
      } else if (powerup.type === 'shield') {
        ctx.beginPath();
        ctx.moveTo(0, -8.5);
        ctx.lineTo(7, -5.5);
        ctx.lineTo(5.5, 4);
        ctx.lineTo(0, 8.5);
        ctx.lineTo(-5.5, 4);
        ctx.lineTo(-7, -5.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(5, 14, 18, 0.75)';
        ctx.fillRect(-1.1, -4.5, 2.2, 8);
      } else if (powerup.type === 'life') {
        drawHeart(0, 0, 8);
        ctx.fill();
      } else if (powerup.type === 'bomb') {
        ctx.beginPath();
        ctx.arc(-1, 1, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = info.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(3, -5);
        ctx.quadraticCurveTo(6, -9, 8, -6);
        ctx.stroke();
        ctx.fillStyle = '#ffe5a4';
        ctx.beginPath();
        ctx.arc(8, -6, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (powerup.type === 'freeze') {
        ctx.save();
        ctx.strokeStyle = info.color;
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 3; i += 1) {
          const angle = (i * Math.PI) / 3;
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle) * -8, Math.sin(angle) * -8);
          ctx.lineTo(Math.cos(angle) * 8, Math.sin(angle) * 8);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  function drawHeart(cx, cy, size) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + size * 0.72);
    ctx.bezierCurveTo(cx - size * 1.15, cy - size * 0.1, cx - size * 0.55, cy - size, cx, cy - size * 0.38);
    ctx.bezierCurveTo(cx + size * 0.55, cy - size, cx + size * 1.15, cy - size * 0.1, cx, cy + size * 0.72);
    ctx.closePath();
  }

  function drawEffects() {
    for (const wave of game.shockwaves) {
      if (wave.life <= 0) continue;
      const alpha = clamp(wave.life / wave.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha * 0.7;
      ctx.strokeStyle = wave.color;
      ctx.lineWidth = 2 * alpha + 0.5;
      ctx.beginPath();
      ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const particle of game.particles) {
      if (particle.life <= 0) continue;
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = particle.color;
      if (particle.kind === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = particle.color;
        ctx.lineWidth = particle.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(particle.x, particle.y);
        ctx.lineTo(particle.x - particle.vx * 0.028, particle.y - particle.vy * 0.028);
        ctx.stroke();
      } else if (particle.kind === 'debris') {
        ctx.translate(particle.x, particle.y);
        ctx.rotate(particle.vx * 0.03);
        ctx.fillRect(-particle.size / 2, -particle.size / 2, particle.size, particle.size);
      } else {
        ctx.beginPath();
        ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const floater of game.floaters) {
      const alpha = clamp(floater.life / floater.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha * 1.7);
      ctx.fillStyle = floater.color;
      ctx.font = '700 13px "Microsoft YaHei UI", "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(floater.text, floater.x, floater.y);
      ctx.restore();
    }
  }

  function drawWaveBanner() {
    if (game.waveBanner <= 0) return;
    const elapsed = game.waveBannerMax - game.waveBanner;
    const alpha = clamp(Math.min(elapsed / 0.28, game.waveBanner / 0.55), 0, 1);
    if (alpha <= 0) return;
    const level = LEVELS[game.levelIndex];
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';

    const y = 84;
    const width = 320;
    ctx.fillStyle = 'rgba(4, 12, 16, 0.58)';
    roundRectPath(W / 2 - width / 2, y - 32, width, 64, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(55, 227, 176, 0.18)';
    ctx.lineWidth = 1;
    roundRectPath(W / 2 - width / 2 + 0.5, y - 31.5, width - 1, 63, 9);
    ctx.stroke();

    ctx.fillStyle = '#ffb454';
    ctx.font = '650 9px "Cascadia Code", Consolas, monospace';
    ctx.fillText(`${level.code} // INCOMING`, W / 2, y - 11);
    ctx.fillStyle = '#f1fbf7';
    ctx.font = '800 23px "Microsoft YaHei UI", "PingFang SC", sans-serif';
    ctx.fillText(level.name, W / 2, y + 15);
    ctx.fillStyle = 'rgba(55, 227, 176, 0.65)';
    ctx.fillRect(W / 2 - 44, y + 26, 88, 1);
    ctx.restore();
  }

  function drawFreezeTag() {
    if (game.freezeTimer <= 0) return;
    const seconds = Math.ceil(game.freezeTimer);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 10px "Cascadia Code", Consolas, monospace';
    const text = `敌军冻结  ${seconds}s`;
    const width = ctx.measureText(text).width + 42;
    const x = W / 2;
    const y = 26;
    ctx.fillStyle = 'rgba(7, 25, 33, 0.72)';
    roundRectPath(x - width / 2, y - 12, width, 24, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(167, 234, 255, 0.32)';
    ctx.lineWidth = 1;
    roundRectPath(x - width / 2 + 0.5, y - 11.5, width - 1, 23, 12);
    ctx.stroke();
    drawSnowflake(x - width / 2 + 16, y, 5);
    ctx.fillStyle = '#c6f4ff';
    ctx.fillText(text, x + 4, y + 0.5);
    ctx.restore();
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);

    let shakeX = 0;
    let shakeY = 0;
    if (game.state === 'playing' && game.shake > 0) {
      shakeX = Math.sin(game.clock * 73) * game.shake * 0.7;
      shakeY = Math.cos(game.clock * 91) * game.shake * 0.5;
    }

    ctx.save();
    ctx.translate(shakeX, shakeY);
    drawBackground();
    drawTiles();
    drawBase();
    drawTanks();
    drawTrees();
    drawPowerups();
    drawBullets();
    drawEffects();

    if (game.state === 'playing' || game.state === 'paused') {
      drawWaveBanner();
      drawFreezeTag();
    }
    ctx.restore();

    if (game.flash > 0) {
      ctx.fillStyle = `rgba(255, 246, 225, ${clamp(game.flash, 0, 0.55)})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  /* ============================================================
     Boot
     ============================================================ */

  function loop(timestamp) {
    const dt = Math.min(0.04, Math.max(0, (timestamp - loop.lastTime) / 1000 || 0));
    loop.lastTime = timestamp;
    game.clock += dt;

    if (game.state === 'playing') update(dt);
    render();

    window.requestAnimationFrame(loop);
  }
  loop.lastTime = performance.now();

  function boot() {
    initArt();
    setupInput();
    updateHUD();
    setupLevel(0, false);
    showMenuOverlay();
    window.requestAnimationFrame(loop);
  }

  boot();
})();
