(function () {
  window.VerdantGame = window.VerdantGame || {};
  const VG = window.VerdantGame;

  const SAVE_KEY = 'verdant_ruins_save_v2';

  const DEFAULT_CONTROLS = {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'Space',
    dash: 'ShiftLeft',
    attack: 'KeyJ',
    ability1: 'KeyQ',
    ability2: 'KeyF',
    ability3: 'KeyR',
    cycleWeapon: 'Tab',
    interact: 'KeyE'
  };

  const CONTROL_META = [
    { action: 'left', label: 'Move Left', hint: 'Walk left (also ← Arrow)' },
    { action: 'right', label: 'Move Right', hint: 'Walk right (also → Arrow)' },
    { action: 'jump', label: 'Jump / Double-Jump', hint: 'Leap, double-jump, wall-jump & glide' },
    { action: 'dash', label: 'Wind Dash', hint: 'Smooth wind burst with brief invulnerability' },
    { action: 'attack', label: 'Attack / Fire Weapon', hint: 'Use equipped weapon (or Left Click)' },
    { action: 'cycleWeapon', label: 'Switch Weapon', hint: 'Cycle weapons (or press 1–4)' },
    { action: 'ability1', label: 'Ability 1: Shockwave', hint: 'Earthslam radial arcane blast' },
    { action: 'ability2', label: 'Ability 2: Chrono Mist', hint: 'Slows enemies & projectiles' },
    { action: 'ability3', label: 'Ability 3: Nature Mend', hint: 'Heals +1 HP & knockback pulse' },
    { action: 'interact', label: 'Interact / Switch', hint: 'Activate nearby switches or shrines' }
  ];

  function formatKeyCode(code) {
    if (!code) return '?';
    if (code.startsWith('Key')) return code.slice(3);
    if (code.startsWith('Digit')) return code.slice(5);
    const map = {
      Space: 'SPACE',
      ShiftLeft: 'L-SHIFT',
      ShiftRight: 'R-SHIFT',
      ControlLeft: 'L-CTRL',
      ControlRight: 'R-CTRL',
      AltLeft: 'L-ALT',
      ArrowLeft: '←',
      ArrowRight: '→',
      ArrowUp: '↑',
      ArrowDown: '↓',
      Tab: 'TAB',
      Enter: 'ENTER'
    };
    return map[code] || code.toUpperCase();
  }

  class Camera {
    constructor(viewW, viewH) {
      this.viewW = viewW;
      this.viewH = viewH;
      this.x = 0;
      this.y = 0;
      this.shakeMag = 0;
      this.shakeTime = 0;
    }

    shake(mag, duration) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, duration);
    }

    update(dt, targetX, targetY, worldW, worldH, bossLock = null) {
      let desiredX = targetX - this.viewW * 0.45;
      let desiredY = targetY - this.viewH * 0.56;

      if (bossLock) {
        desiredX = (bossLock.arenaLeft + bossLock.arenaRight) * 0.5 - this.viewW * 0.5;
        desiredY = bossLock.floorY - this.viewH * 0.78;
      }

      desiredX = Math.max(0, Math.min(Math.max(0, worldW - this.viewW), desiredX));
      desiredY = Math.max(0, Math.min(Math.max(0, worldH - this.viewH), desiredY));

      // Silky, relaxed camera tracking
      this.x += (desiredX - this.x) * Math.min(1, dt * 4.6);
      this.y += (desiredY - this.y) * Math.min(1, dt * 4.2);

      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
        if (this.shakeTime <= 0) this.shakeMag = 0;
      }
    }

    get offsetX() {
      return this.x + (this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0);
    }

    get offsetY() {
      return this.y + (this.shakeTime > 0 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0);
    }
  }

  class GameEngine {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.ctx = this.canvas.getContext('2d');
      this.W = this.canvas.width;
      this.H = this.canvas.height;

      this.audio = new VG.SoundEngine();
      this.particles = new VG.ParticleSystem();
      this.bg = new VG.ParallaxBackground(this.W, this.H);
      this.camera = new Camera(this.W, this.H);

      this.save = this.loadSave();
      this.mode = 'title';
      this.returnScreenFromModal = 'title';
      this.listeningControlAction = null;

      this.levelIndex = 0;
      this.levelDef = null;
      this.currentBiome = 'emerald_glade';
      this.time = 0;
      this.levelTime = 0;
      this.hitStop = 0;

      // Score & combo
      this.score = 0;
      this.stageGems = 0;
      this.combo = 0;
      this.comboTimer = 0;

      // Stage trackers
      this.stats = { relics: 0, enemies: 0, switches: 0, chests: 0, boss: 0 };
      this.completedQuestIds = new Set();

      // Entities
      this.player = null;
      this.respawnPoint = { x: 80, y: 560 };
      this.platforms = [];
      this.movingPlatforms = [];
      this.crumblingPlatforms = [];
      this.bounceMushrooms = [];
      this.climateDoors = [];
      this.weaponPickups = [];
      this.switches = [];
      this.gates = [];
      this.breakableWalls = [];
      this.chests = [];
      this.checkpoints = [];
      this.hazards = [];
      this.collectibles = [];
      this.enemies = [];
      this.projectiles = [];
      this.playerProjectiles = [];
      this.boss = null;
      this.portal = null;

      // Input state
      this.keys = {};
      this.touchHeld = { left: false, right: false, jump: false };
      this.touchEnabled = ('ontouchstart' in window) || navigator.maxTouchPoints > 0 || window.innerWidth <= 820;
      this.edgePressed = {
        jump: false,
        dash: false,
        attack: false,
        interact: false,
        ability1: false,
        ability2: false,
        ability3: false,
        cycleWeapon: false
      };
      this.toastTimer = 0;

      this.bindInputs();
      this.bindUI();
      this.applyClimate('emerald_glade', false);
      this.refreshControlsHint();

      this.lastFrame = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    loadSave() {
      const defaults = {
        unlockedLevel: 0,
        gemsBank: 0,
        upgrades: { boots: 0, vitality: 0, blade: 0, cape: 0 },
        weapons: ['sword'],
        controls: { ...DEFAULT_CONTROLS },
        stars: {},
        bestScore: {}
      };
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (!raw) return defaults;
        const parsed = JSON.parse(raw);
        return {
          ...defaults,
          ...parsed,
          upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) },
          controls: { ...defaults.controls, ...(parsed.controls || {}) },
          weapons: Array.isArray(parsed.weapons) && parsed.weapons.length ? parsed.weapons : ['sword']
        };
      } catch (_) {
        return defaults;
      }
    }

    persistSave() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.save));
      } catch (_) {}
    }

    isActionKey(action, code) {
      const c = this.save.controls;
      if (c[action] === code) return true;
      // Helpful non-conflicting secondary aliases when not explicitly bound elsewhere
      const boundValues = Object.values(c);
      if (action === 'left' && code === 'ArrowLeft' && !boundValues.includes('ArrowLeft')) return true;
      if (action === 'right' && code === 'ArrowRight' && !boundValues.includes('ArrowRight')) return true;
      if (action === 'jump' && (code === 'ArrowUp' || code === 'KeyW') && !boundValues.includes(code)) return true;
      if (action === 'dash' && code === 'ShiftRight' && !boundValues.includes('ShiftRight')) return true;
      if (action === 'attack' && (code === 'KeyZ' || code === 'KeyX') && !boundValues.includes(code)) return true;
      return false;
    }

    isActionHeld(action) {
      if (this.touchHeld[action]) return true;
      for (const code of Object.keys(this.keys)) {
        if (this.keys[code] && this.isActionKey(action, code)) return true;
      }
      return false;
    }

    applyClimate(biomeKey, cinematic = false, doorTitle = null) {
      const meta = this.bg.getBiomeMeta(biomeKey);
      this.currentBiome = biomeKey;
      this.bg.setBiome(biomeKey, cinematic);
      document.documentElement.setAttribute('data-theme', meta.uiTheme);

      const climateEl = document.getElementById('hud-climate');
      if (climateEl) climateEl.textContent = meta.climateLabel;

      if (cinematic) {
        this.audio.climateShift();
        this.camera.shake(6, 0.28);
        const label = doorTitle
          ? `✦ PASSED ${doorTitle} — CLIMATE: ${meta.climateLabel.toUpperCase()}`
          : `✦ CLIMATE SHIFTED: ${meta.climateLabel.toUpperCase()}`;
        this.showToast(label);
      }
    }

    bindInputs() {
      window.addEventListener('keydown', (e) => {
        this.audio.unlock();

        // Key rebinding capture mode!
        if (this.listeningControlAction) {
          e.preventDefault();
          if (e.code === 'Escape') {
            this.listeningControlAction = null;
            this.renderControlsUI();
            return;
          }
          // Swap if another action already used this key
          const prevKey = this.save.controls[this.listeningControlAction];
          for (const act of Object.keys(this.save.controls)) {
            if (this.save.controls[act] === e.code && act !== this.listeningControlAction) {
              this.save.controls[act] = prevKey;
            }
          }
          this.save.controls[this.listeningControlAction] = e.code;
          this.listeningControlAction = null;
          this.persistSave();
          this.audio.switchTrigger();
          this.renderControlsUI();
          this.refreshControlsHint();
          this.syncWeaponAndAbilityDock();
          return;
        }

        if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) {
          e.preventDefault();
        }

        const already = !!this.keys[e.code];
        this.keys[e.code] = true;

        if (!already) {
          if (this.isActionKey('jump', e.code)) this.edgePressed.jump = true;
          if (this.isActionKey('dash', e.code)) this.edgePressed.dash = true;
          if (this.isActionKey('attack', e.code)) this.edgePressed.attack = true;
          if (this.isActionKey('interact', e.code)) this.edgePressed.interact = true;
          if (this.isActionKey('ability1', e.code)) this.edgePressed.ability1 = true;
          if (this.isActionKey('ability2', e.code)) this.edgePressed.ability2 = true;
          if (this.isActionKey('ability3', e.code)) this.edgePressed.ability3 = true;
          if (this.isActionKey('cycleWeapon', e.code)) this.edgePressed.cycleWeapon = true;

          // Direct number hotkeys 1-4 for switching discovered weapons
          if (this.mode === 'playing' && this.player && e.code.startsWith('Digit')) {
            const num = parseInt(e.code.slice(5), 10) - 1;
            const wId = VG.WEAPON_ORDER[num];
            if (wId && this.player.equipWeapon(wId)) {
              this.audio.switchTrigger();
              this.showToast(`EQUIPPED: ${VG.WEAPONS[wId].fullName.toUpperCase()}`);
              this.syncWeaponAndAbilityDock();
            }
          }

          if ((e.code === 'Escape' || e.code === 'KeyP') && (this.mode === 'playing' || this.mode === 'paused')) {
            this.togglePause();
          }
          if (e.code === 'KeyU' && (this.mode === 'playing' || this.mode === 'paused')) {
            this.openUpgrades('playing');
          }
          if (e.code === 'KeyM') {
            this.toggleMuteUI();
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys[e.code] = false;
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (e.button === 0 && this.mode === 'playing') {
          this.audio.unlock();
          this.edgePressed.attack = true;
        }
      });

      // Responsive mobile touch gamepad (supports smooth thumb sliding across Left/Right D-Pad!)
      const tc = document.getElementById('touch-controls');
      if (tc) {
        const dpad = document.getElementById('touch-dpad');
        const leftBtn = dpad && dpad.querySelector('[data-action="left"]');
        const rightBtn = dpad && dpad.querySelector('[data-action="right"]');

        const updateDpadFromPoint = (clientX, clientY) => {
          if (!leftBtn || !rightBtn) return;
          const lr = leftBtn.getBoundingClientRect();
          const rr = rightBtn.getBoundingClientRect();
          const mid = (lr.right + rr.left) * 0.5;
          const inLeft = clientX <= mid;
          this.touchHeld.left = inLeft;
          this.touchHeld.right = !inLeft;
          leftBtn.classList.toggle('pressed', inLeft);
          rightBtn.classList.toggle('pressed', !inLeft);
        };

        const clearDpad = () => {
          this.touchHeld.left = false;
          this.touchHeld.right = false;
          if (leftBtn) leftBtn.classList.remove('pressed');
          if (rightBtn) rightBtn.classList.remove('pressed');
        };

        if (dpad) {
          dpad.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.audio.unlock();
            const t = e.changedTouches[0];
            if (t) updateDpadFromPoint(t.clientX, t.clientY);
          }, { passive: false });
          dpad.addEventListener('touchmove', (e) => {
            e.preventDefault();
            const t = e.targetTouches[0];
            if (t) updateDpadFromPoint(t.clientX, t.clientY);
          }, { passive: false });
          dpad.addEventListener('touchend', (e) => {
            e.preventDefault();
            if (e.targetTouches.length === 0) clearDpad();
          }, { passive: false });
          dpad.addEventListener('touchcancel', clearDpad);
        }

        // Action & mini ability/weapon buttons (works for both touch & mouse testing!)
        tc.querySelectorAll('[data-action]').forEach((btn) => {
          const act = btn.dataset.action;
          if (act === 'left' || act === 'right') {
            // Mouse fallback for desktop testing
            btn.addEventListener('mousedown', (e) => {
              e.preventDefault();
              this.audio.unlock();
              this.touchHeld[act] = true;
              btn.classList.add('pressed');
            });
            window.addEventListener('mouseup', () => {
              if (this.touchHeld[act]) {
                this.touchHeld[act] = false;
                btn.classList.remove('pressed');
              }
            });
            return;
          }

          const press = (e) => {
            e.preventDefault();
            this.audio.unlock();
            this.edgePressed[act] = true;
            if (act === 'jump') this.touchHeld.jump = true;
            btn.classList.add('pressed');
          };
          const release = (e) => {
            e.preventDefault();
            if (act === 'jump') this.touchHeld.jump = false;
            btn.classList.remove('pressed');
          };
          btn.addEventListener('touchstart', press, { passive: false });
          btn.addEventListener('touchend', release, { passive: false });
          btn.addEventListener('touchcancel', release);
          btn.addEventListener('mousedown', press);
          btn.addEventListener('mouseup', release);
        });
      }

      window.addEventListener('resize', () => {
        if (this.mode === 'playing') this.updateTouchControlsVisibility();
      });
    }

    bindUI() {
      const byId = (id) => document.getElementById(id);

      byId('btn-play').addEventListener('click', () => {
        this.audio.unlock();
        this.startLevel(Math.min(this.save.unlockedLevel, VG.LEVELS.length - 1));
      });
      byId('btn-level-select').addEventListener('click', () => {
        this.audio.unlock();
        this.openLevelSelect();
      });
      byId('btn-title-upgrades').addEventListener('click', () => {
        this.audio.unlock();
        this.openUpgrades('title');
      });
      byId('btn-title-controls').addEventListener('click', () => {
        this.audio.unlock();
        this.openControls('title');
      });

      byId('btn-levels-back').addEventListener('click', () => this.showScreen('screen-title'));
      document.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (this.mode === 'paused') this.showScreen('screen-pause');
          else this.showScreen('screen-title');
        });
      });

      byId('btn-upgrades').addEventListener('click', () => this.openUpgrades('playing'));
      byId('btn-pause-upgrades').addEventListener('click', () => this.openUpgrades('paused'));
      byId('btn-complete-upgrades').addEventListener('click', () => this.openUpgrades('complete'));
      byId('btn-upgrades-close').addEventListener('click', () => this.closeModal());

      byId('btn-hud-controls').addEventListener('click', () => this.openControls('playing'));
      byId('btn-pause-controls').addEventListener('click', () => this.openControls('paused'));

      // Custom Background Image loader (pick any PNG/JPG from PC!)
      const bgInput = byId('input-custom-bg');
      const triggerBgPick = () => {
        if (this.bg.globalCustomImage) {
          this.bg.clearUserCustomImage();
          this.showToast('RESTORED DYNAMIC REALM BACKGROUNDS');
          byId('btn-custom-bg').textContent = '🖼 BG';
          byId('btn-pause-bg').textContent = '🖼 Load Custom Background';
          return;
        }
        bgInput.value = '';
        bgInput.click();
      };
      byId('btn-custom-bg').addEventListener('click', triggerBgPick);
      byId('btn-pause-bg').addEventListener('click', triggerBgPick);
      bgInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          this.bg.setUserCustomImage(img);
          this.audio.climateShift();
          byId('btn-custom-bg').textContent = '🖼 Reset BG';
          byId('btn-pause-bg').textContent = '↻ Reset Default Backgrounds';
          this.showToast(`CUSTOM BACKGROUND LOADED: ${file.name.toUpperCase()}`);
        };
        img.src = url;
      });
      byId('btn-controls-save').addEventListener('click', () => this.closeModal());
      byId('btn-controls-x').addEventListener('click', () => this.closeModal());
      byId('btn-controls-reset').addEventListener('click', () => {
        this.save.controls = { ...DEFAULT_CONTROLS };
        this.listeningControlAction = null;
        this.persistSave();
        this.audio.switchTrigger();
        this.renderControlsUI();
        this.refreshControlsHint();
        this.syncWeaponAndAbilityDock();
      });

      byId('btn-mute').addEventListener('click', () => this.toggleMuteUI());
      byId('btn-touch-toggle').addEventListener('click', () => {
        this.touchEnabled = !this.touchEnabled;
        this.updateTouchControlsVisibility();
        this.showToast(this.touchEnabled ? 'TOUCH GAMEPAD ENABLED' : 'TOUCH GAMEPAD HIDDEN');
      });
      byId('btn-pause').addEventListener('click', () => this.togglePause());
      byId('btn-resume').addEventListener('click', () => this.togglePause());
      byId('btn-restart-level').addEventListener('click', () => this.startLevel(this.levelIndex));
      byId('btn-pause-levels').addEventListener('click', () => this.openLevelSelect());
      byId('btn-pause-title').addEventListener('click', () => this.returnToTitle());

      byId('btn-complete-replay').addEventListener('click', () => this.startLevel(this.levelIndex));
      byId('btn-complete-next').addEventListener('click', () => {
        if (this.levelIndex + 1 < VG.LEVELS.length) {
          this.startLevel(this.levelIndex + 1);
        } else {
          this.openLevelSelect();
        }
      });

      byId('btn-gameover-retry').addEventListener('click', () => this.startLevel(this.levelIndex));
      byId('btn-gameover-levels').addEventListener('click', () => this.openLevelSelect());
    }

    updateTouchControlsVisibility() {
      const tc = document.getElementById('touch-controls');
      if (!tc) return;
      const show = this.mode === 'playing' && (this.touchEnabled || window.innerWidth <= 780);
      tc.classList.toggle('hidden', !show);
    }

    toggleMuteUI() {
      const muted = this.audio.toggleMute();
      document.getElementById('btn-mute').textContent = muted ? '🔇' : '🔊';
    }

    hideAllScreens() {
      ['screen-title', 'screen-levels', 'screen-upgrades', 'screen-controls', 'screen-pause', 'screen-complete', 'screen-gameover']
        .forEach((id) => document.getElementById(id).classList.add('hidden'));
    }

    showScreen(id) {
      this.hideAllScreens();
      if (id) document.getElementById(id).classList.remove('hidden');
    }

    returnToTitle() {
      this.mode = 'title';
      this.listeningControlAction = null;
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('touch-controls').classList.add('hidden');
      this.applyClimate('emerald_glade', false);
      this.showScreen('screen-title');
    }

    openLevelSelect() {
      const grid = document.getElementById('levels-grid');
      grid.innerHTML = '';
      VG.LEVELS.forEach((lvl, idx) => {
        const locked = idx > this.save.unlockedLevel;
        const stars = this.save.stars[idx] || 0;
        const best = this.save.bestScore[idx] || 0;
        const tile = document.createElement('div');
        tile.className = `level-tile${locked ? ' locked' : ''}`;
        tile.innerHTML = `
          <div class="level-tile-top">
            <span>STAGE ${idx + 1}</span>
            <span class="level-stars">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</span>
          </div>
          <h3>${lvl.shortName}</h3>
          <p>${lvl.subtitle}</p>
          <div style="font-size:11px;color:var(--text-muted);margin-top:auto">
            ${locked ? '🔒 Complete previous stage' : `Best Score: ${best.toLocaleString()}`}
          </div>
        `;
        if (!locked) tile.addEventListener('click', () => this.startLevel(idx));
        grid.appendChild(tile);
      });
      this.showScreen('screen-levels');
    }

    openUpgrades(from) {
      this.returnScreenFromModal = from;
      if (this.mode === 'playing') this.mode = 'paused';
      this.renderUpgradesUI();
      this.showScreen('screen-upgrades');
    }

    openControls(from) {
      this.returnScreenFromModal = from;
      this.listeningControlAction = null;
      if (this.mode === 'playing') this.mode = 'paused';
      this.renderControlsUI();
      this.showScreen('screen-controls');
    }

    closeModal() {
      this.listeningControlAction = null;
      if (this.returnScreenFromModal === 'playing') {
        this.hideAllScreens();
        this.mode = 'playing';
      } else if (this.returnScreenFromModal === 'paused') {
        this.showScreen('screen-pause');
      } else if (this.returnScreenFromModal === 'complete') {
        this.showScreen('screen-complete');
      } else {
        this.showScreen('screen-title');
      }
    }

    renderControlsUI() {
      const grid = document.getElementById('controls-grid');
      grid.innerHTML = '';
      CONTROL_META.forEach((item) => {
        const isListening = this.listeningControlAction === item.action;
        const keyLabel = formatKeyCode(this.save.controls[item.action]);
        const row = document.createElement('div');
        row.className = 'control-row';
        row.innerHTML = `
          <div class="control-meta">
            <strong>${item.label}</strong>
            <span>${item.hint}</span>
          </div>
          <button class="rebind-btn${isListening ? ' listening' : ''}">
            ${isListening ? 'Press a key...' : keyLabel}
          </button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          this.listeningControlAction = item.action;
          this.renderControlsUI();
        });
        grid.appendChild(row);
      });
    }

    refreshControlsHint() {
      const c = this.save.controls;
      const el = document.getElementById('hud-controls-hint');
      if (!el) return;
      el.innerHTML = `
        <span><kbd>${formatKeyCode(c.left)}</kbd>/<kbd>${formatKeyCode(c.right)}</kbd> Move</span>
        <span><kbd>${formatKeyCode(c.jump)}</kbd> Jump</span>
        <span><kbd>${formatKeyCode(c.dash)}</kbd> Dash</span>
        <span><kbd>${formatKeyCode(c.attack)}</kbd> Attack</span>
        <span><kbd>${formatKeyCode(c.cycleWeapon)}</kbd> Weapon</span>
        <span><kbd>${formatKeyCode(c.interact)}</kbd> Use</span>
      `;
    }

    renderUpgradesUI() {
      document.getElementById('upgrade-gems-bank').textContent = this.save.gemsBank;
      const grid = document.getElementById('upgrades-grid');
      grid.innerHTML = '';

      VG.UPGRADE_DEFS.forEach((u) => {
        const lvl = this.save.upgrades[u.id] || 0;
        const maxed = lvl >= u.max;
        const cost = maxed ? 0 : u.costs[lvl];
        const canAfford = !maxed && this.save.gemsBank >= cost;

        const pips = Array.from({ length: u.max }, (_, i) =>
          `<div class="pip${i < lvl ? ' filled' : ''}"></div>`
        ).join('');

        const card = document.createElement('div');
        card.className = 'upgrade-card';
        card.innerHTML = `
          <div>
            <h3>${u.name}</h3>
            <p>${u.desc}</p>
            <div class="upgrade-pips">${pips}</div>
          </div>
          <button class="upgrade-buy-btn" ${canAfford ? '' : 'disabled'}>
            ${maxed ? '✓ MAXED OUT' : `Upgrade — 💎 ${cost} Gems`}
          </button>
        `;

        card.querySelector('button').addEventListener('click', () => {
          if (!canAfford) return;
          this.save.gemsBank -= cost;
          this.save.upgrades[u.id] = lvl + 1;
          this.persistSave();
          if (this.player) this.player.syncUpgrades(this.save.upgrades);
          this.audio.powerup();
          this.renderUpgradesUI();
          this.syncHUD();
        });
        grid.appendChild(card);
      });
    }

    togglePause() {
      if (this.mode === 'playing') {
        this.mode = 'paused';
        this.showScreen('screen-pause');
      } else if (this.mode === 'paused') {
        this.mode = 'playing';
        this.hideAllScreens();
      }
    }

    startLevel(index) {
      const def = VG.LEVELS[index];
      if (!def) return;
      const E = VG.Entities;

      this.levelIndex = index;
      this.levelDef = def;
      this.applyClimate(def.biome, true);
      this.particles.clear();

      this.levelTime = 0;
      this.score = 0;
      this.stageGems = 0;
      this.combo = 0;
      this.comboTimer = 0;
      this.stats = { relics: 0, enemies: 0, switches: 0, chests: 0, boss: 0 };
      this.completedQuestIds.clear();

      this.respawnPoint = { x: def.spawn.x, y: def.spawn.y };
      this.player = new VG.Player(def.spawn.x, def.spawn.y, this.save.upgrades, this.save.weapons);

      this.platforms = def.platforms.map((p) => ({ ...p, solid: true }));
      this.movingPlatforms = (def.movingPlatforms || []).map((p) => new E.MovingPlatform(p));
      this.crumblingPlatforms = (def.crumblingPlatforms || []).map((p) => new E.CrumblingPlatform(p));
      this.bounceMushrooms = (def.bounceMushrooms || []).map((b) => new E.BounceMushroom(b));
      this.climateDoors = (def.climateDoors || []).map((d) => new E.ClimateDoor(d));
      this.weaponPickups = (def.weaponPickups || []).map((w) => new E.WeaponPickup(w));
      this.switches = (def.switches || []).map((s) => new E.CrystalSwitch(s));
      this.gates = (def.gates || []).map((g) => new E.RuneGate(g));
      this.breakableWalls = (def.breakableWalls || []).map((w) => new E.BreakableWall(w));
      this.chests = (def.chests || []).map((c) => new E.TreasureChest(c));
      this.checkpoints = (def.checkpoints || []).map((c) => new E.CheckpointShrine(c));
      this.hazards = (def.hazards || []).map((h) => ({ ...h }));
      this.collectibles = (def.collectibles || []).map((c) => new E.Collectible(c));
      this.enemies = (def.enemies || []).map((e) => new E.Enemy(e));
      this.projectiles = [];
      this.playerProjectiles = [];
      this.boss = def.boss ? new E.ElderMossheart(def.boss) : null;
      this.portal = new E.ExitPortal(def.portal);

      this.camera.x = Math.max(0, def.spawn.x - this.W * 0.35);
      this.camera.y = Math.max(0, def.spawn.y - this.H * 0.6);

      this.mode = 'playing';
      this.hideAllScreens();
      document.getElementById('hud').classList.remove('hidden');
      this.updateTouchControlsVisibility();
      document.getElementById('hud-level-name').textContent = def.name;
      this.refreshControlsHint();
      this.syncWeaponAndAbilityDock(true);
      this.showToast(def.name.toUpperCase());
      this.syncHUD();
    }

    showToast(msg) {
      const el = document.getElementById('toast-banner');
      el.textContent = msg;
      el.classList.remove('hidden');
      this.toastTimer = 2.8;
    }

    spawnPlayerProjectile(pr) {
      this.playerProjectiles.push(pr);
    }

    applyShockwave(cx, cy, radius, dmg) {
      for (const enemy of this.enemies) {
        if (!enemy.alive) continue;
        const d = Math.hypot(enemy.x + enemy.w / 2 - cx, enemy.y + enemy.h / 2 - cy);
        if (d <= radius) {
          enemy.takeDamage(dmg, enemy.x + enemy.w / 2 >= cx ? 1 : -1, this);
        }
      }
      if (this.boss && this.boss.alive && this.boss.active) {
        const d = Math.hypot(this.boss.centerX - cx, this.boss.centerY - cy);
        if (d <= radius + 48) this.boss.takeDamage(dmg, this);
      }
      for (const bw of this.breakableWalls) {
        if (bw.solid && Math.hypot(bw.x + bw.w / 2 - cx, bw.y + bw.h / 2 - cy) <= radius + 24) {
          bw.hit(dmg, this.audio, this.particles, this.camera);
        }
      }
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        if (Math.hypot(pr.x - cx, pr.y - cy) <= radius) {
          this.particles.burst(pr.x, pr.y, 7, { color: pr.color, speedMin: 30, speedMax: 120, glow: true });
          this.projectiles.splice(i, 1);
        }
      }
    }

    addScore(points, x, y, label = null) {
      this.combo = Math.min(12, this.combo + 1);
      this.comboTimer = 3.2;
      const mult = this.combo >= 6 ? 3 : this.combo >= 3 ? 2 : 1;
      const total = points * mult;
      this.score += total;
      if (x !== undefined) {
        this.particles.floatingText(
          x,
          y,
          label || `+${total}${mult > 1 ? ` (x${mult})` : ''}`,
          mult > 1 ? '#fde047' : '#a7f3d0',
          mult > 1 ? 16 : 14
        );
      }
    }

    addGems(count) {
      this.stageGems += count;
      this.save.gemsBank += count;
      this.persistSave();
    }

    onSwitchActivated(sw) {
      this.stats.switches++;
      this.addScore(250, sw.x + 17, sw.y - 16, 'RUNE ACTIVATED!');
      this.showToast(`${sw.label.toUpperCase()} ACTIVATED!`);

      for (const g of this.gates) {
        if (g.id === sw.targetId) {
          g.open = true;
          this.audio.gateOpen();
          this.camera.shake(7, 0.32);
        }
      }
      for (const mp of this.movingPlatforms) {
        if (mp.requiresSwitch === sw.id) {
          mp.active = true;
          this.audio.gateOpen();
        }
      }
      this.checkQuests();
    }

    onChestOpened() {
      this.stats.chests++;
      this.showToast('ANCIENT TREASURE UNLOCKED! +25 GEMS');
      this.checkQuests();
    }

    onEnemyDefeated(enemy) {
      this.stats.enemies++;
      this.hitStop = 0.035;
      this.audio.enemyDefeat();
      this.camera.shake(5, 0.16);
      this.addScore(180, enemy.x + enemy.w / 2, enemy.y - 6);
      this.addGems(3);
      this.particles.ring(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, 44, '#6ee7b7', 3.5, 0.3);
      this.particles.burst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, 18, {
        colors: ['#4ade9f', '#fde047', '#ffffff'],
        speedMin: 60,
        speedMax: 210,
        gravity: 260,
        glow: true
      });
      this.checkQuests();
    }

    onBossDefeated(boss) {
      this.stats.boss = 1;
      this.portal.locked = false;
      this.hitStop = 0.08;
      this.audio.victory();
      this.camera.shake(16, 0.7);
      this.addScore(2000, boss.centerX, boss.centerY - 30, 'GUARDIAN DEFEATED! +2000');
      this.addGems(40);
      this.particles.ring(boss.centerX, boss.centerY, 130, '#fde047', 6, 0.65);
      this.particles.burst(boss.centerX, boss.centerY, 55, {
        colors: ['#4ade9f', '#fde047', '#5eead4', '#ffffff'],
        speedMin: 90,
        speedMax: 360,
        gravity: 240,
        glow: true,
        shape: 'diamond'
      });
      this.showToast('LORD MALAKOR DEFEATED! ENTER THE GRAND PORTAL!');
      this.checkQuests();
    }

    checkQuests() {
      if (!this.levelDef) return;
      for (const q of this.levelDef.quests) {
        const val = this.stats[q.type] || 0;
        if (val >= q.target && !this.completedQuestIds.has(q.id)) {
          this.completedQuestIds.add(q.id);
          this.audio.questDone();
          this.score += 350;
          this.showToast(`★ QUEST COMPLETE: ${q.label.toUpperCase()} (+350)`);
        }
      }
    }

    completeLevel() {
      if (this.mode !== 'playing') return;
      this.mode = 'complete';
      this.player.victoryPose = true;
      this.audio.victory();

      const questsDone = this.completedQuestIds.size;
      const totalQuests = this.levelDef.quests.length;
      const speedBonus = this.levelTime <= this.levelDef.parTime ? 400 : 0;
      const hpBonus = this.player.hp * 100;
      this.score += speedBonus + hpBonus;

      let stars = 1;
      if (questsDone >= 2 || this.score >= 1600) stars = 2;
      if (questsDone === totalQuests && (speedBonus > 0 || this.player.hitsTaken <= 2)) stars = 3;

      this.save.stars[this.levelIndex] = Math.max(this.save.stars[this.levelIndex] || 0, stars);
      this.save.bestScore[this.levelIndex] = Math.max(this.save.bestScore[this.levelIndex] || 0, this.score);
      if (this.levelIndex + 1 < VG.LEVELS.length) {
        this.save.unlockedLevel = Math.max(this.save.unlockedLevel, this.levelIndex + 1);
      }
      this.persistSave();

      document.getElementById('complete-eyebrow').textContent =
        this.levelIndex === VG.LEVELS.length - 1 ? 'GRAND VICTORY — ALL REALMS RESTORED!' : 'STAGE CLEARED';
      document.getElementById('complete-title').textContent = this.levelDef.shortName;
      document.getElementById('complete-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      document.getElementById('complete-stats').innerHTML = `
        <div class="summary-box"><span>SCORE</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="summary-box"><span>TIME</span><strong>${this.formatTime(this.levelTime)}</strong></div>
        <div class="summary-box"><span>GEMS</span><strong>+${this.stageGems}</strong></div>
      `;
      document.getElementById('complete-quests').innerHTML = this.levelDef.quests
        .map((q) => {
          const done = this.completedQuestIds.has(q.id);
          return `<li style="color:${done ? 'var(--accent)' : 'var(--text-muted)'}">${done ? '✓' : '○'} ${q.label}</li>`;
        })
        .join('');

      const nextBtn = document.getElementById('btn-complete-next');
      nextBtn.textContent = this.levelIndex + 1 < VG.LEVELS.length ? 'Enter Next Realm →' : '🗺 All Stages';

      this.showScreen('screen-complete');
    }

    triggerGameOver() {
      this.mode = 'gameover';
      document.getElementById('gameover-stats').innerHTML = `
        <div class="summary-box"><span>SCORE</span><strong>${this.score.toLocaleString()}</strong></div>
        <div class="summary-box"><span>GEMS KEPT</span><strong>💎 ${this.save.gemsBank}</strong></div>
        <div class="summary-box"><span>QUESTS</span><strong>${this.completedQuestIds.size}/${this.levelDef.quests.length}</strong></div>
      `;
      this.showScreen('screen-gameover');
    }

    formatTime(sec) {
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60);
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    getAllSolids() {
      return [
        ...this.platforms,
        ...this.movingPlatforms,
        ...this.crumblingPlatforms,
        ...this.gates,
        ...this.breakableWalls
      ];
    }

    loop(now) {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.time += rawDt;

      this.bg.update(rawDt);

      if (this.mode === 'playing') {
        if (this.hitStop > 0) {
          this.hitStop -= rawDt;
        } else {
          this.updatePlaying(rawDt);
        }
      }

      this.render();
      requestAnimationFrame((t) => this.loop(t));
    }

    updatePlaying(dt) {
      const E = VG.Entities;
      const p = this.player;
      this.levelTime += dt;

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          document.getElementById('toast-banner').classList.add('hidden');
        }
      }
      if (this.comboTimer > 0) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 0;
      }

      const input = {
        left: this.isActionHeld('left'),
        right: this.isActionHeld('right'),
        jumpHeld: this.isActionHeld('jump'),
        jumpPressed: this.edgePressed.jump,
        dashPressed: this.edgePressed.dash,
        attackPressed: this.edgePressed.attack,
        interactPressed: this.edgePressed.interact,
        ability1Pressed: this.edgePressed.ability1,
        ability2Pressed: this.edgePressed.ability2,
        ability3Pressed: this.edgePressed.ability3,
        cycleWeaponPressed: this.edgePressed.cycleWeapon
      };
      for (const k of Object.keys(this.edgePressed)) this.edgePressed[k] = false;

      if (input.cycleWeaponPressed && p.cycleWeapon()) {
        this.audio.switchTrigger();
        this.showToast(`EQUIPPED: ${p.currentWeapon.fullName.toUpperCase()}`);
        this.syncWeaponAndAbilityDock(true);
      }

      const worldDt = p.timeSlowTimer > 0 ? dt * 0.35 : dt;

      for (const mp of this.movingPlatforms) mp.update(worldDt, this.time, p);
      for (const cp of this.crumblingPlatforms) cp.update(dt, p, this.particles);
      for (const g of this.gates) g.update(dt);
      for (const bw of this.breakableWalls) bw.update(dt);

      const solids = this.getAllSolids();
      p.update(dt, input, solids, this);

      p.x = Math.max(0, Math.min(this.levelDef.width - p.w, p.x));

      // Main Big Climate Doors check!
      for (const door of this.climateDoors) {
        door.update(p, this);
      }

      // Weapon Pedestal pickups!
      for (const wp of this.weaponPickups) {
        if (!wp.collected && E.rectsOverlap(p, wp)) {
          wp.collected = true;
          const isNew = p.unlockWeapon(wp.weaponId);
          if (!this.save.weapons.includes(wp.weaponId)) {
            this.save.weapons.push(wp.weaponId);
            this.persistSave();
          }
          const meta = VG.WEAPONS[wp.weaponId];
          this.audio.weaponFound();
          this.addScore(250, wp.x + 20, wp.y - 10, `FOUND ${meta.name.toUpperCase()}!`);
          this.particles.ring(wp.x + 20, wp.y + 18, 65, meta.color, 5, 0.42);
          this.particles.burst(wp.x + 20, wp.y + 18, 24, {
            colors: [meta.color, '#ffffff', '#fde047'],
            speedMin: 60,
            speedMax: 210,
            gravity: 140,
            glow: true,
            shape: 'diamond'
          });
          this.showToast(`${isNew ? 'NEW WEAPON UNLOCKED' : 'EQUIPPED'}: ${meta.icon} ${meta.fullName.toUpperCase()}!`);
          this.syncWeaponAndAbilityDock(true);
        }
      }

      // Pit fall recovery
      if (p.y > this.levelDef.height + 60) {
        p.takeDamage(1, 0, this.audio, this.particles, this.camera);
        if (p.hp > 0) {
          p.x = this.respawnPoint.x;
          p.y = this.respawnPoint.y - 20;
          p.vx = 0;
          p.vy = 0;
          this.particles.ring(p.centerX, p.centerY, 48, '#5eead4', 4, 0.35);
        }
      }

      for (const bm of this.bounceMushrooms) bm.update(dt, p, this.audio, this.particles);

      // Melee weapon hitbox (Sword & Greataxe)
      const atkBox = p.getAttackHitbox();
      if (atkBox) {
        for (const sw of this.switches) {
          if (!sw.activated && E.rectsOverlap(atkBox, sw)) sw.trigger(this);
        }
        for (const bw of this.breakableWalls) {
          if (bw.solid && !p.attackHitIds.has(bw) && E.rectsOverlap(atkBox, bw)) {
            p.attackHitIds.add(bw);
            bw.hit(p.attackDamage, this.audio, this.particles, this.camera);
          }
        }
        for (const enemy of this.enemies) {
          if (enemy.alive && !p.attackHitIds.has(enemy.id) && E.rectsOverlap(atkBox, enemy)) {
            p.attackHitIds.add(enemy.id);
            this.hitStop = 0.03;
            enemy.takeDamage(p.attackDamage, p.facing, this);
          }
        }
        if (this.boss && this.boss.alive && this.boss.active && !p.attackHitIds.has(this.boss.id) && E.rectsOverlap(atkBox, this.boss)) {
          p.attackHitIds.add(this.boss.id);
          this.hitStop = 0.035;
          this.boss.takeDamage(p.attackDamage, this);
        }
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          const pRect = { x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 };
          if (E.rectsOverlap(atkBox, pRect)) {
            this.particles.burst(pr.x, pr.y, 8, { color: pr.color, speedMin: 40, speedMax: 130, glow: true });
            this.projectiles.splice(i, 1);
            this.addScore(50, pr.x, pr.y, 'DEFLECT!');
          }
        }
      }

      // Player Weapon Projectiles (Bow Arrows & Frostfire Staff Homing Orbs!)
      this.updatePlayerProjectiles(dt, solids);

      // Switch E-interact
      for (const sw of this.switches) {
        if (!sw.activated && input.interactPressed) {
          const dist = Math.hypot(p.centerX - (sw.x + sw.w / 2), p.centerY - (sw.y + sw.h / 2));
          if (dist < 76) sw.trigger(this);
        }
      }

      for (const ch of this.chests) {
        ch.update(dt);
        if (!ch.opened && E.rectsOverlap(p, { x: ch.x - 10, y: ch.y - 10, w: ch.w + 20, h: ch.h + 20 })) {
          ch.tryOpen(p, this);
        }
      }

      for (const cp of this.checkpoints) {
        if (!cp.activated && E.rectsOverlap(p, cp)) {
          cp.activated = true;
          this.respawnPoint = { x: cp.x, y: cp.y + 10 };
          this.audio.checkpoint();
          p.heal(1, this.audio, this.particles);
          this.particles.ring(cp.x + cp.w / 2, cp.y + 18, 56, '#4ade9f', 4, 0.4);
          this.showToast('CHECKPOINT LIT — PROGRESS SAVED');
        }
      }

      for (const h of this.hazards) {
        if (E.rectsOverlap(p, h)) {
          p.takeDamage(1, p.centerX < h.x + h.w / 2 ? -1 : 1, this.audio, this.particles, this.camera);
        }
      }

      for (const c of this.collectibles) {
        c.update(dt, this.time, p);
        if (!c.collected && E.rectsOverlap(p, c)) {
          c.collected = true;
          const cx = c.x + c.w / 2;
          const cy = c.y + c.h / 2;
          if (c.kind === 'gem') {
            this.addGems(1);
            this.addScore(50, cx, cy - 8);
            this.audio.gem(this.combo);
            this.particles.burst(cx, cy, 8, { color: '#5eead4', speedMin: 35, speedMax: 120, glow: true, shape: 'diamond' });
          } else if (c.kind === 'relic') {
            this.stats.relics++;
            this.addGems(10);
            this.addScore(300, cx, cy - 12, 'ANCIENT RELIC!');
            this.audio.relic();
            this.particles.ring(cx, cy, 55, '#fde047', 4, 0.4);
            this.particles.burst(cx, cy, 20, { colors: ['#fde047', '#fef08a', '#ffffff'], speedMin: 60, speedMax: 190, glow: true, shape: 'diamond' });
            this.checkQuests();
          } else if (c.kind === 'key') {
            p.hasKey = true;
            this.audio.key();
            this.addScore(200, cx, cy - 12, 'GOLDEN KEY!');
            this.showToast('FOUND GOLDEN KEY — OPEN THE ANCIENT CHEST!');
          } else if (c.kind === 'heart') {
            p.heal(2, this.audio, this.particles);
          } else if (c.kind === 'shield') {
            p.shield = true;
            this.audio.powerup();
            this.particles.floatingText(cx, cy - 12, 'FOREST SHIELD!', '#5eead4', 15);
          } else if (c.kind === 'speed') {
            p.speedBuffTimer = 10;
            this.audio.powerup();
            this.particles.floatingText(cx, cy - 12, 'WIND ELIXIR (10s)!', '#38bdf8', 15);
          } else if (c.kind === 'magnet') {
            p.magnetTimer = 12;
            this.audio.powerup();
            this.particles.floatingText(cx, cy - 12, 'STAR MAGNET (12s)!', '#fde047', 15);
          }
        }
      }

      // Enemies (affected by Chrono Mist slow!)
      for (const enemy of this.enemies) {
        enemy.update(worldDt, this.time, p, solids, this.projectiles);
        if (!enemy.alive) continue;
        if (E.rectsOverlap(p, enemy)) {
          const stomp = p.vy > 40 && p.bottomY - p.vy * dt <= enemy.y + 18;
          if (stomp) {
            p.vy = -410;
            p.jumpsLeft = p.maxJumps - 1;
            p.scaleX = 1.18;
            p.scaleY = 0.82;
            enemy.takeDamage(2, p.facing, this);
          } else {
            p.takeDamage(1, p.centerX < enemy.x + enemy.w / 2 ? -1 : 1, this.audio, this.particles, this.camera);
          }
        }
      }

      // Boss
      if (this.boss && this.boss.alive) {
        this.boss.update(worldDt, p, this);
        if (this.boss.active && E.rectsOverlap(p, this.boss)) {
          const stomp = p.vy > 60 && p.bottomY - p.vy * dt <= this.boss.y + 34;
          if (stomp) {
            p.vy = -465;
            p.jumpsLeft = p.maxJumps - 1;
            this.boss.takeDamage(2 + (this.save.upgrades.blade || 0), this);
          } else {
            p.takeDamage(1, p.centerX < this.boss.centerX ? -1 : 1, this.audio, this.particles, this.camera);
          }
        }
      }

      // Enemy / Boss Projectiles (affected by Chrono Mist!)
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.life -= worldDt;
        pr.x += pr.vx * worldDt;
        pr.y += pr.vy * worldDt;
        if (pr.life <= 0) {
          this.projectiles.splice(i, 1);
          continue;
        }
        const prBox = { x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 };
        if (E.rectsOverlap(p, prBox)) {
          const hit = p.takeDamage(1, pr.vx >= 0 ? 1 : -1, this.audio, this.particles, this.camera);
          if (hit || p.shield === false) {
            this.particles.burst(pr.x, pr.y, 10, { color: pr.color, speedMin: 40, speedMax: 150, glow: true });
            this.projectiles.splice(i, 1);
          }
        }
      }

      // Grand Exit Door
      if (this.portal && !this.portal.locked && E.rectsOverlap(p, this.portal)) {
        this.completeLevel();
      }

      if (p.hp <= 0) {
        this.triggerGameOver();
        return;
      }

      this.particles.update(dt);

      const bossLock = this.boss && this.boss.alive && this.boss.active ? this.boss : null;
      this.camera.update(
        dt,
        p.centerX + p.facing * 50,
        p.centerY,
        this.levelDef.width,
        this.levelDef.height,
        bossLock
      );

      this.syncHUD();
    }

    updatePlayerProjectiles(dt, solids) {
      const E = VG.Entities;
      for (let i = this.playerProjectiles.length - 1; i >= 0; i--) {
        const pr = this.playerProjectiles[i];
        pr.life -= dt;
        if (pr.life <= 0) {
          this.playerProjectiles.splice(i, 1);
          continue;
        }

        // Homing behavior for Frostfire Staff orbs
        if (pr.homing) {
          let best = null;
          let bestDist = 360;
          for (const enemy of this.enemies) {
            if (!enemy.alive) continue;
            const d = Math.hypot(enemy.x + enemy.w / 2 - pr.x, enemy.y + enemy.h / 2 - pr.y);
            if (d < bestDist) { bestDist = d; best = { x: enemy.x + enemy.w / 2, y: enemy.y + enemy.h / 2 }; }
          }
          if (this.boss && this.boss.alive && this.boss.active) {
            const d = Math.hypot(this.boss.centerX - pr.x, this.boss.centerY - pr.y);
            if (d < bestDist + 80) best = { x: this.boss.centerX, y: this.boss.centerY };
          }
          if (best) {
            const ang = Math.atan2(best.y - pr.y, best.x - pr.x);
            const spd = Math.hypot(pr.vx, pr.vy) || 340;
            pr.vx += (Math.cos(ang) * spd - pr.vx) * Math.min(1, dt * 6.5);
            pr.vy += (Math.sin(ang) * spd - pr.vy) * Math.min(1, dt * 6.5);
          }
        }

        pr.vy += (pr.gravity || 0) * dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;

        const box = { x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 };
        let consumed = false;

        // Trigger distant switches with arrows / magic!
        for (const sw of this.switches) {
          if (!sw.activated && E.rectsOverlap(box, sw)) {
            sw.trigger(this);
            consumed = true;
            break;
          }
        }

        // Breakable walls
        if (!consumed) {
          for (const bw of this.breakableWalls) {
            if (bw.solid && E.rectsOverlap(box, bw)) {
              bw.hit(pr.damage, this.audio, this.particles, this.camera);
              consumed = true;
              break;
            }
          }
        }

        // Enemies
        if (!consumed) {
          for (const enemy of this.enemies) {
            if (enemy.alive && E.rectsOverlap(box, enemy)) {
              enemy.takeDamage(pr.damage, pr.vx >= 0 ? 1 : -1, this);
              consumed = true;
              break;
            }
          }
        }

        // Boss
        if (!consumed && this.boss && this.boss.alive && this.boss.active && E.rectsOverlap(box, this.boss)) {
          this.boss.takeDamage(pr.damage, this);
          consumed = true;
        }

        // Solid terrain collision
        if (!consumed) {
          for (const s of solids) {
            if (s.solid && !s.oneWay && E.rectsOverlap(box, s)) {
              consumed = true;
              break;
            }
          }
        }

        if (consumed) {
          this.particles.burst(pr.x, pr.y, 9, {
            colors: [pr.color, '#ffffff'],
            speedMin: 35,
            speedMax: 135,
            gravity: 110,
            glow: true
          });
          this.playerProjectiles.splice(i, 1);
        }
      }
    }

    syncWeaponAndAbilityDock(forceRebuild = false) {
      if (!this.player) return;
      const p = this.player;
      const wBar = document.getElementById('hud-weapons');
      const aBar = document.getElementById('hud-abilities');
      if (!wBar || !aBar) return;

      const wSig = `${p.weaponId}|${p.unlockedWeapons.join(',')}`;
      if (forceRebuild || wBar.dataset.sig !== wSig) {
        wBar.dataset.sig = wSig;
        wBar.innerHTML = '';
        VG.WEAPON_ORDER.forEach((id, idx) => {
          const wpn = VG.WEAPONS[id];
          const unlocked = p.unlockedWeapons.includes(id);
          const active = p.weaponId === id;
          const btn = document.createElement('button');
          btn.className = `slot-btn${active ? ' active' : ''}${unlocked ? '' : ' locked'}`;
          btn.title = unlocked ? `${wpn.fullName} (Press ${idx + 1})` : 'Discover this weapon in the ruins!';
          btn.innerHTML = `
            <span class="slot-key">${idx + 1}</span>
            <span class="slot-icon">${unlocked ? wpn.icon : '?'}</span>
            <span class="slot-name">${unlocked ? wpn.name : 'Locked'}</span>
          `;
          if (unlocked) {
            btn.addEventListener('click', () => {
              p.equipWeapon(id);
              this.audio.switchTrigger();
              this.syncWeaponAndAbilityDock(true);
            });
          }
          wBar.appendChild(btn);
        });
      }

      const aSig = VG.ABILITIES.map((a) => `${a.id}:${Math.ceil(p.abilityCooldowns[a.id])}:${this.save.controls[a.action]}`).join('|');
      if (forceRebuild || aBar.dataset.sig !== aSig) {
        aBar.dataset.sig = aSig;
        aBar.innerHTML = '';
        VG.ABILITIES.forEach((ab) => {
          const cd = Math.ceil(p.abilityCooldowns[ab.id]);
          const keyTxt = formatKeyCode(this.save.controls[ab.action]);
          const btn = document.createElement('button');
          btn.className = `slot-btn${cd === 0 ? ' active' : ''}`;
          btn.title = `${ab.name} (${keyTxt}): ${ab.desc}`;
          btn.innerHTML = `
            <span class="slot-key">${keyTxt}</span>
            <span class="slot-icon">${ab.icon}</span>
            <span class="slot-name">${ab.name}</span>
            ${cd > 0 ? `<div class="cooldown-veil">${cd}s</div>` : ''}
          `;
          btn.addEventListener('click', () => {
            if (this.mode === 'playing') p.triggerAbility(ab.id, this);
          });
          aBar.appendChild(btn);
        });
      }
    }

    syncHUD() {
      if (!this.player || !this.levelDef) return;
      const p = this.player;

      const heartsEl = document.getElementById('hud-hearts');
      let heartsHTML = '';
      for (let i = 0; i < p.maxHp; i++) {
        heartsHTML += `<span class="heart-icon${i < p.hp ? '' : ' empty'}${p.shield ? ' shielded' : ''}">❤</span>`;
      }
      if (heartsEl.dataset.prev !== heartsHTML) {
        heartsEl.innerHTML = heartsHTML;
        heartsEl.dataset.prev = heartsHTML;
      }

      const dashPct = Math.round((1 - p.dashCooldown / p.dashMaxCooldown) * 100);
      document.getElementById('hud-dash').style.width = `${Math.max(0, Math.min(100, dashPct))}%`;

      const badges = [];
      if (p.shield) badges.push('<span class="powerup-pill">🛡 Shield</span>');
      if (p.timeSlowTimer > 0) badges.push(`<span class="powerup-pill">⏳ ${Math.ceil(p.timeSlowTimer)}s</span>`);
      if (p.speedBuffTimer > 0) badges.push(`<span class="powerup-pill">⚡ ${Math.ceil(p.speedBuffTimer)}s</span>`);
      if (p.magnetTimer > 0) badges.push(`<span class="powerup-pill">✦ ${Math.ceil(p.magnetTimer)}s</span>`);
      document.getElementById('hud-powerups').innerHTML = badges.join('');

      document.getElementById('hud-keys').classList.toggle('hidden', !p.hasKey);

      document.getElementById('hud-score').textContent = this.score.toLocaleString();
      document.getElementById('hud-gems').textContent = this.save.gemsBank;
      document.getElementById('hud-time').textContent = this.formatTime(this.levelTime);
      const comboEl = document.getElementById('hud-combo');
      if (this.combo >= 3) {
        comboEl.classList.remove('hidden');
        comboEl.textContent = `COMBO x${this.combo >= 6 ? 3 : 2} (${this.combo} streak!)`;
      } else {
        comboEl.classList.add('hidden');
      }

      const questList = document.getElementById('hud-quests');
      const questHTML = this.levelDef.quests
        .map((q) => {
          const val = Math.min(q.target, this.stats[q.type] || 0);
          const done = val >= q.target;
          return `<li class="quest-item${done ? ' done' : ''}">
            <span>${done ? '✓' : '◆'} ${q.label}</span>
            <span class="quest-progress">${val}/${q.target}</span>
          </li>`;
        })
        .join('');
      if (questList.dataset.prev !== questHTML) {
        questList.innerHTML = questHTML;
        questList.dataset.prev = questHTML;
      }

      const bossBar = document.getElementById('boss-bar');
      if (this.boss && this.boss.alive && this.boss.active) {
        bossBar.classList.remove('hidden');
        document.getElementById('boss-hp-fill').style.width = `${(this.boss.hp / this.boss.maxHp) * 100}%`;
        document.getElementById('boss-phase').textContent = this.boss.phase === 2 ? 'PHASE II — ENRAGED' : 'PHASE I';
      } else {
        bossBar.classList.add('hidden');
      }

      this.syncWeaponAndAbilityDock(false);
    }

    render() {
      const ctx = this.ctx;
      const camX = this.mode === 'title' ? this.time * 24 : this.camera.offsetX;
      const camY = this.mode === 'title' ? 0 : this.camera.offsetY;

      this.bg.render(ctx, camX, camY, this.time);

      if (this.mode === 'title' || !this.levelDef) {
        const vig = ctx.createLinearGradient(0, this.H - 120, 0, this.H);
        vig.addColorStop(0, 'rgba(6, 19, 17, 0)');
        vig.addColorStop(1, 'rgba(6, 19, 17, 0.85)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, this.H - 120, this.W, 120);
        return;
      }

      ctx.save();
      ctx.translate(-Math.round(camX), -Math.round(camY));

      // Switch -> Gate glowing tether lines
      for (const sw of this.switches) {
        for (const g of this.gates) {
          if (g.id === sw.targetId && !g.open) {
            ctx.save();
            ctx.strokeStyle = 'rgba(251, 191, 36, 0.34)';
            ctx.setLineDash([8, 8]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(sw.x + sw.w / 2, sw.y + 16);
            ctx.lineTo(g.x + g.w / 2, g.y + g.h / 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      for (const pl of this.platforms) this.drawPlatform(ctx, pl);
      for (const mp of this.movingPlatforms) mp.render(ctx, this.time);
      for (const cp of this.crumblingPlatforms) cp.render(ctx);
      for (const bw of this.breakableWalls) bw.render(ctx);
      for (const g of this.gates) g.render(ctx, this.time);
      for (const door of this.climateDoors) door.render(ctx, this.time);
      for (const h of this.hazards) this.drawHazard(ctx, h);
      for (const cp of this.checkpoints) cp.render(ctx, this.time);
      for (const bm of this.bounceMushrooms) bm.render(ctx, this.time);
      const interactKey = formatKeyCode(this.save.controls.interact);
      for (const sw of this.switches) sw.render(ctx, this.time, interactKey);
      for (const ch of this.chests) ch.render(ctx, this.time);
      for (const wp of this.weaponPickups) wp.render(ctx, this.time);
      if (this.portal) this.portal.render(ctx, this.time);

      for (const c of this.collectibles) c.render(ctx, this.time);
      for (const enemy of this.enemies) enemy.render(ctx, this.time);
      if (this.boss) this.boss.render(ctx, this.time);

      // Floating Golden Key follower
      if (this.player.hasKey) {
        const kx = this.player.centerX - this.player.facing * 26;
        const ky = this.player.y - 6 + Math.sin(this.time * 5) * 4;
        ctx.save();
        ctx.shadowColor = '#fde047';
        ctx.shadowBlur = 12;
        ctx.strokeStyle = '#fde047';
        ctx.fillStyle = '#f59e0b';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(kx - 4, ky, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillRect(kx + 1, ky - 1.5, 10, 3);
        ctx.fillRect(kx + 7, ky + 1.5, 2.5, 3.5);
        ctx.restore();
      }

      this.player.render(ctx);

      // Player Weapon Projectiles (Arrows & Arcane Orbs)
      for (const pr of this.playerProjectiles) {
        ctx.save();
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 14;
        if (pr.kind === 'arrow') {
          const ang = Math.atan2(pr.vy, pr.vx);
          ctx.translate(pr.x, pr.y);
          ctx.rotate(ang);
          ctx.strokeStyle = pr.color || '#fde047';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(-14, 0);
          ctx.lineTo(10, 0);
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(6, -4);
          ctx.lineTo(6, 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = pr.color;
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Enemy / Boss Projectiles
      for (const pr of this.projectiles) {
        ctx.save();
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 16;
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.r * 0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      this.particles.render(ctx);
      ctx.restore();

      // Screen-space Chrono Mist slow-time tint
      if (this.player && this.player.timeSlowTimer > 0) {
        ctx.save();
        const chronoVig = ctx.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.35, this.W / 2, this.H / 2, this.W * 0.65);
        chronoVig.addColorStop(0, 'rgba(56, 189, 248, 0)');
        chronoVig.addColorStop(1, 'rgba(56, 189, 248, 0.24)');
        ctx.fillStyle = chronoVig;
        ctx.fillRect(0, 0, this.W, this.H);
        ctx.restore();
      }

      this.bg.renderForegroundEffects(ctx);
    }

    drawPlatform(ctx, pl) {
      ctx.save();
      const isEmber = this.currentBiome === 'ember_ruins';
      const isRuin = pl.style === 'ruin';
      const isSanctum = pl.style === 'sanctum';

      const bodyGrad = ctx.createLinearGradient(pl.x, pl.y, pl.x, pl.y + Math.min(pl.h, 140));
      if (isEmber) {
        bodyGrad.addColorStop(0, '#3a1a18');
        bodyGrad.addColorStop(1, '#160809');
      } else if (isSanctum) {
        bodyGrad.addColorStop(0, '#1e353f');
        bodyGrad.addColorStop(1, '#0b1820');
      } else if (isRuin) {
        bodyGrad.addColorStop(0, '#2a3c47');
        bodyGrad.addColorStop(1, '#121d26');
      } else {
        bodyGrad.addColorStop(0, '#3a2e25');
        bodyGrad.addColorStop(1, '#1b1612');
      }

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(pl.x, pl.y, pl.w, pl.h, 6);
      ctx.fill();

      ctx.strokeStyle = isEmber
        ? 'rgba(251, 146, 60, 0.2)'
        : isSanctum
          ? 'rgba(103, 232, 249, 0.16)'
          : isRuin
            ? 'rgba(148, 163, 184, 0.16)'
            : 'rgba(120, 92, 68, 0.22)';
      ctx.lineWidth = 1.2;
      for (let bx = pl.x + 48; bx < pl.x + pl.w; bx += 48) {
        ctx.beginPath();
        ctx.moveTo(bx, pl.y + 8);
        ctx.lineTo(bx, pl.y + Math.min(pl.h, 80));
        ctx.stroke();
      }

      const topColor = isEmber ? '#f97316' : isSanctum ? '#38bdf8' : isRuin ? '#34d399' : '#22c55e';
      const topHighlight = isEmber ? '#fde047' : isSanctum ? '#e0f2fe' : '#86efac';
      ctx.fillStyle = topColor;
      ctx.beginPath();
      ctx.roundRect(pl.x, pl.y, pl.w, 10, [6, 6, 3, 3]);
      ctx.fill();

      ctx.fillStyle = topHighlight;
      ctx.fillRect(pl.x + 6, pl.y + 1, pl.w - 12, 3);

      if (!isEmber && (!pl.oneWay || pl.style === 'moss')) {
        ctx.fillStyle = topColor;
        for (let gx = pl.x + 14; gx < pl.x + pl.w - 14; gx += 26) {
          const sway = Math.sin(this.time * 2.5 + gx * 0.05) * 2.4;
          ctx.beginPath();
          ctx.moveTo(gx - 3, pl.y + 1);
          ctx.lineTo(gx + sway, pl.y - 7);
          ctx.lineTo(gx + 3, pl.y + 1);
          ctx.fill();
        }
      }

      if ((isSanctum || isEmber) && pl.w >= 160) {
        ctx.fillStyle = isEmber ? 'rgba(251, 146, 60, 0.35)' : 'rgba(103, 232, 249, 0.3)';
        for (let rx = pl.x + 36; rx < pl.x + pl.w - 28; rx += 76) {
          ctx.fillRect(rx, pl.y + 20, 14, 4);
        }
      }

      ctx.restore();
    }

    drawHazard(ctx, h) {
      ctx.save();
      const count = Math.max(2, Math.floor(h.w / 16));
      const sw = h.w / count;
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = '#fda4af';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < count; i++) {
        const sx = h.x + i * sw;
        ctx.beginPath();
        ctx.moveTo(sx, h.y + h.h);
        ctx.lineTo(sx + sw * 0.5, h.y);
        ctx.lineTo(sx + sw, h.y + h.h);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    window.VerdantGame.instance = new GameEngine();
  });
})();
