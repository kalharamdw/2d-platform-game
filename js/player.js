(function () {
  window.VerdantGame = window.VerdantGame || {};

  const WEAPONS = {
    sword: {
      id: 'sword',
      name: 'Runeblade',
      fullName: 'Emerald Runeblade',
      icon: '⚔',
      kind: 'melee',
      cooldown: 0.28,
      duration: 0.22,
      damageMult: 1.0,
      reach: 48,
      color: '#5eead4'
    },
    bow: {
      id: 'bow',
      name: 'Star Bow',
      fullName: 'Starlight Longbow',
      icon: '🏹',
      kind: 'ranged',
      cooldown: 0.38,
      duration: 0.18,
      damageMult: 1.0,
      color: '#fde047'
    },
    spear: {
      id: 'spear',
      name: 'Wind Spear',
      fullName: 'Verdant Wind Spear',
      icon: '🔱',
      kind: 'pierce',
      cooldown: 0.34,
      duration: 0.22,
      damageMult: 1.35,
      reach: 78,
      color: '#34d399'
    },
    axe: {
      id: 'axe',
      name: 'Greataxe',
      fullName: 'Titan Castle Greataxe',
      icon: '🪓',
      kind: 'heavy',
      cooldown: 0.56,
      duration: 0.3,
      damageMult: 2.3,
      reach: 64,
      color: '#fb923c'
    },
    crossbow: {
      id: 'crossbow',
      name: 'Crossbow',
      fullName: 'Stormfang Crossbow',
      icon: '🎯',
      kind: 'ranged',
      cooldown: 0.5,
      duration: 0.2,
      damageMult: 0.8,
      color: '#60a5fa'
    },
    staff: {
      id: 'staff',
      name: 'Frost Staff',
      fullName: 'Frostfire Arcane Staff',
      icon: '🪄',
      kind: 'magic',
      cooldown: 0.46,
      duration: 0.22,
      damageMult: 0.9,
      color: '#a78bfa'
    },
    hammer: {
      id: 'hammer',
      name: 'Ember Maul',
      fullName: 'Solar Ember Greathammer',
      icon: '🔨',
      kind: 'heavy',
      cooldown: 0.66,
      duration: 0.32,
      damageMult: 2.8,
      reach: 72,
      color: '#f97316'
    }
  };

  const WEAPON_ORDER = ['sword', 'bow', 'spear', 'axe', 'crossbow', 'staff', 'hammer'];

  const ABILITIES = [
    { id: 'shockwave', action: 'ability1', name: 'Shockwave', icon: '💥', cooldown: 6.0, desc: 'Radial arcane blast that damages foes & shatters orbs.' },
    { id: 'timeslow', action: 'ability2', name: 'Chrono Mist', icon: '⏳', cooldown: 12.0, desc: 'Slows enemies & projectiles for 4.5 seconds.' },
    { id: 'healpulse', action: 'ability3', name: 'Nature Mend', icon: '🌿', cooldown: 16.0, desc: 'Restores +1 HP & releases a knockback blossom wave.' }
  ];

  class Player {
    constructor(x, y, upgrades, unlockedWeapons) {
      this.x = x;
      this.y = y;
      this.w = 28;
      this.h = 46;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;

      this.upgrades = upgrades || { boots: 0, vitality: 0, blade: 0, cape: 0 };
      this.maxHp = 5 + (this.upgrades.vitality || 0);
      this.hp = this.maxHp;

      // Weapons
      this.unlockedWeapons = Array.isArray(unlockedWeapons) && unlockedWeapons.length
        ? [...unlockedWeapons]
        : ['sword'];
      this.weaponId = this.unlockedWeapons[0] || 'sword';

      // Active abilities cooldowns & state
      this.abilityCooldowns = { shockwave: 0, timeslow: 0, healpulse: 0 };
      this.timeSlowTimer = 0;

      // Ground / wall / jump physics
      this.onGround = false;
      this.onWall = 0;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.jumpsLeft = 2;
      this.maxJumps = 2;
      this.wallJumpLock = 0;

      // Dash (smooth wind-glide)
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashMaxCooldown = Math.max(0.7, 1.2 - (this.upgrades.boots || 0) * 0.14);
      this.dashAfterimageTick = 0;

      // Attack
      this.attackTimer = 0;
      this.attackDuration = 0.22;
      this.attackCooldown = 0;
      this.comboStep = 0;
      this.comboResetTimer = 0;
      this.attackHitIds = new Set();

      // Hurt / invulnerability
      this.invulnTimer = 0;
      this.hurtTimer = 0;
      this.hitsTaken = 0;

      // Power-ups & inventory
      this.shield = false;
      this.speedBuffTimer = 0;
      this.magnetTimer = 0;
      this.hasKey = false;
      this.victoryPose = false;

      // Animation state & procedural spring/cape
      this.state = 'idle';
      this.animTime = 0;
      this.blinkTimer = 2.6;
      this.isBlinking = false;
      this.doubleJumpTimer = 0;
      this.doubleJumpDuration = 0.38;
      this.scaleX = 1;
      this.scaleY = 1;
      this.stepDustTimer = 0;

      this.cloakNodes = [];
      for (let i = 0; i < 6; i++) {
        this.cloakNodes.push({ x: x + this.w / 2 - i * 5, y: y + 14 });
      }
    }

    syncUpgrades(upgrades) {
      const oldMax = this.maxHp;
      this.upgrades = upgrades;
      this.maxHp = 5 + (upgrades.vitality || 0);
      if (this.maxHp > oldMax) {
        this.hp = Math.min(this.maxHp, this.hp + (this.maxHp - oldMax));
      }
      this.dashMaxCooldown = Math.max(0.7, 1.2 - (upgrades.boots || 0) * 0.14);
    }

    unlockWeapon(id) {
      if (!WEAPONS[id]) return false;
      const isNew = !this.unlockedWeapons.includes(id);
      if (isNew) this.unlockedWeapons.push(id);
      this.weaponId = id;
      return isNew;
    }

    equipWeapon(id) {
      if (this.unlockedWeapons.includes(id)) {
        this.weaponId = id;
        return true;
      }
      return false;
    }

    cycleWeapon() {
      if (this.unlockedWeapons.length <= 1) return false;
      const ordered = WEAPON_ORDER.filter((w) => this.unlockedWeapons.includes(w));
      const idx = ordered.indexOf(this.weaponId);
      this.weaponId = ordered[(idx + 1) % ordered.length];
      return true;
    }

    get currentWeapon() {
      return WEAPONS[this.weaponId] || WEAPONS.sword;
    }

    get centerX() { return this.x + this.w * 0.5; }
    get centerY() { return this.y + this.h * 0.5; }
    get bottomY() { return this.y + this.h; }

    // Smooth, deliberate platforming speed (no longer twitchy or too fast)
    get moveSpeed() {
      const base = 202 + (this.upgrades.boots || 0) * 18;
      return this.speedBuffTimer > 0 ? base * 1.22 : base;
    }

    get jumpPower() {
      const base = 495 + (this.upgrades.cape || 0) * 20;
      return this.speedBuffTimer > 0 ? base * 1.07 : base;
    }

    get attackDamage() {
      const base = 1 + (this.upgrades.blade || 0);
      return Math.max(1, Math.round(base * this.currentWeapon.damageMult));
    }

    getAttackHitbox() {
      const wpn = this.currentWeapon;
      if (wpn.kind !== 'melee' && wpn.kind !== 'heavy' && wpn.kind !== 'pierce') return null;
      if (this.attackTimer <= 0.04) return null;
      const reach = (wpn.reach || 48) + (this.upgrades.blade || 0) * 8;
      const height = wpn.kind === 'heavy' ? 60 : wpn.kind === 'pierce' ? 30 : 44 + (this.upgrades.blade || 0) * 5;
      return {
        x: this.facing === 1 ? this.centerX + 2 : this.centerX - 2 - reach,
        y: this.y + (wpn.kind === 'pierce' ? 8 : wpn.kind === 'heavy' ? -8 : 0),
        w: reach,
        h: height
      };
    }

    triggerJump(input, audio, particles) {
      // Wall jump
      if (!this.onGround && this.onWall !== 0) {
        this.vx = -this.onWall * (this.moveSpeed * 1.15);
        this.vy = -this.jumpPower * 0.96;
        this.facing = -this.onWall;
        this.wallJumpLock = 0.16;
        this.jumpsLeft = 1;
        this.scaleX = 0.82;
        this.scaleY = 1.2;
        audio.wallJump();
        particles.burst(
          this.onWall === 1 ? this.x + this.w : this.x,
          this.centerY,
          9,
          { color: '#a7f3d0', speedMin: 40, speedMax: 130, gravity: 180 }
        );
        return true;
      }

      // Ground or coyote jump
      if (this.onGround || this.coyoteTimer > 0) {
        this.vy = -this.jumpPower;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpsLeft = this.maxJumps - 1;
        this.scaleX = 0.82;
        this.scaleY = 1.2;
        audio.jump();
        particles.burst(this.centerX, this.bottomY, 8, {
          colors: ['#a7f3d0', '#d9f99d', '#e2e8f0'],
          speedMin: 30,
          speedMax: 95,
          angleMin: Math.PI,
          angleMax: Math.PI * 2,
          gravity: 110
        });
        return true;
      }

      // Double jump — smooth acrobatic tuck-flip off a horizontal air-kick gust!
      if (this.jumpsLeft > 0) {
        this.vy = -this.jumpPower * (0.94 + (this.upgrades.cape || 0) * 0.03);
        this.jumpsLeft--;
        this.doubleJumpTimer = this.doubleJumpDuration;
        this.scaleX = 0.88;
        this.scaleY = 1.14;
        audio.doubleJump();
        // Horizontal perspective wind-kick rings beneath boots
        particles.ring(this.centerX, this.bottomY - 2, 42, '#99f6e4', 3.5, 0.32, true);
        particles.ring(this.centerX, this.bottomY + 2, 26, '#fde68a', 2.2, 0.24, true);
        particles.burst(this.centerX, this.bottomY - 2, 10, {
          colors: ['#5eead4', '#6ee7b7', '#fef08a'],
          speedMin: 40,
          speedMax: 115,
          angleMin: Math.PI * 0.15,
          angleMax: Math.PI * 0.85,
          gravity: 55,
          glow: true,
          shape: 'leaf',
          lifeMax: 0.45
        });
        return true;
      }
      return false;
    }

    triggerDash(audio, particles) {
      if (this.dashCooldown > 0 || this.dashTimer > 0 || this.victoryPose) return;
      this.dashTimer = 0.2;
      this.dashCooldown = this.dashMaxCooldown;
      this.vx = this.facing * (485 + (this.upgrades.boots || 0) * 32);
      this.vy = 0;
      this.scaleX = 1.24;
      this.scaleY = 0.82;
      audio.dash();
      particles.ring(this.centerX, this.centerY, 30, '#99f6e4', 3, 0.22);
      particles.burst(this.centerX, this.centerY, 10, {
        colors: ['#5eead4', '#a7f3d0'],
        speedMin: 50,
        speedMax: 160,
        gravity: 20,
        glow: true
      });
    }

    triggerAttack(engine) {
      if (this.attackCooldown > 0 || this.victoryPose) return;
      const wpn = this.currentWeapon;
      this.attackDuration = wpn.duration;
      this.attackTimer = wpn.duration;
      this.attackCooldown = wpn.cooldown;
      this.comboResetTimer = 0.78;
      this.comboStep = (this.comboStep + 1) % 3;
      this.attackHitIds.clear();

      if (wpn.id === 'sword') {
        engine.audio.slash(this.comboStep);
        if (this.dashTimer <= 0) this.vx += this.facing * 52;
        engine.particles.burst(this.centerX + this.facing * 24, this.centerY - 2, 6, {
          colors: ['#fef08a', '#6ee7b7', '#ffffff'],
          speedMin: 50,
          speedMax: 135,
          gravity: 40,
          glow: true,
          shape: 'diamond'
        });
      } else if (wpn.id === 'spear') {
        engine.audio.spearThrust();
        if (this.dashTimer <= 0) this.vx += this.facing * 125;
        engine.particles.burst(this.centerX + this.facing * 52, this.centerY - 2, 10, {
          colors: ['#34d399', '#a7f3d0', '#ffffff'],
          speedMin: 70,
          speedMax: 185,
          gravity: 30,
          glow: true,
          shape: 'diamond'
        });
      } else if (wpn.id === 'axe') {
        engine.audio.axeCleave();
        if (this.dashTimer <= 0) this.vx += this.facing * 68;
        engine.camera.shake(4, 0.14);
        engine.particles.burst(this.centerX + this.facing * 32, this.centerY, 10, {
          colors: ['#fb923c', '#fde047', '#ffffff'],
          speedMin: 60,
          speedMax: 170,
          gravity: 140,
          glow: true,
          shape: 'diamond'
        });
      } else if (wpn.id === 'hammer') {
        engine.audio.hammerSmash();
        if (this.dashTimer <= 0) this.vx += this.facing * 76;
        engine.camera.shake(8, 0.22);
        const impactX = this.centerX + this.facing * 42;
        engine.particles.ring(impactX, this.centerY + 6, 86, '#f97316', 5, 0.34);
        engine.particles.burst(impactX, this.centerY + 4, 18, {
          colors: ['#f97316', '#fde047', '#fb7185', '#ffffff'],
          speedMin: 70,
          speedMax: 230,
          gravity: 180,
          glow: true,
          shape: 'diamond'
        });
        // Explosive ember splash around impact point!
        engine.applyShockwave(impactX, this.centerY + 4, 84, Math.max(1, Math.round(this.attackDamage * 0.6)));
      } else if (wpn.id === 'bow') {
        engine.audio.bowShot();
        engine.spawnPlayerProjectile({
          kind: 'arrow',
          x: this.centerX + this.facing * 18,
          y: this.centerY - 4,
          vx: this.facing * 560,
          vy: -18,
          gravity: 55,
          r: 7,
          damage: this.attackDamage,
          life: 1.4,
          color: '#fde047',
          homing: false
        });
        engine.particles.burst(this.centerX + this.facing * 18, this.centerY - 4, 6, {
          colors: ['#fde047', '#fef08a'],
          speedMin: 30,
          speedMax: 100,
          gravity: 20,
          glow: true
        });
      } else if (wpn.id === 'crossbow') {
        engine.audio.crossbowVolley();
        // Rapid 3-bolt fan spread volley!
        for (const vyOff of [-75, 0, 75]) {
          engine.spawnPlayerProjectile({
            kind: 'arrow',
            x: this.centerX + this.facing * 18,
            y: this.centerY - 3,
            vx: this.facing * 590,
            vy: vyOff,
            gravity: 25,
            r: 6,
            damage: this.attackDamage,
            life: 1.25,
            color: '#60a5fa',
            homing: false
          });
        }
        engine.particles.burst(this.centerX + this.facing * 18, this.centerY - 3, 8, {
          colors: ['#60a5fa', '#bae6fd', '#ffffff'],
          speedMin: 40,
          speedMax: 130,
          gravity: 20,
          glow: true
        });
      } else if (wpn.id === 'staff') {
        engine.audio.staffCast();
        for (const spread of [-1, 1]) {
          engine.spawnPlayerProjectile({
            kind: 'arcane_orb',
            x: this.centerX + this.facing * 16,
            y: this.centerY - 6,
            vx: this.facing * 330,
            vy: spread * 85,
            gravity: 0,
            r: 8,
            damage: this.attackDamage,
            life: 2.1,
            color: spread < 0 ? '#a78bfa' : '#38bdf8',
            homing: true
          });
        }
        engine.particles.ring(this.centerX + this.facing * 18, this.centerY - 6, 24, '#c084fc', 2.5, 0.22);
      }
    }

    triggerAbility(abilityId, engine) {
      if (this.victoryPose) return;
      const def = ABILITIES.find((a) => a.id === abilityId);
      if (!def || this.abilityCooldowns[abilityId] > 0) return;

      this.abilityCooldowns[abilityId] = def.cooldown;

      if (abilityId === 'shockwave') {
        engine.audio.shockwave();
        engine.camera.shake(11, 0.34);
        engine.particles.ring(this.centerX, this.centerY, 165, '#fde047', 6, 0.42);
        engine.particles.ring(this.centerX, this.centerY, 125, '#5eead4', 4, 0.36);
        engine.particles.burst(this.centerX, this.centerY, 28, {
          colors: ['#fde047', '#5eead4', '#fb923c', '#ffffff'],
          speedMin: 90,
          speedMax: 290,
          gravity: 120,
          glow: true,
          shape: 'diamond'
        });
        engine.particles.floatingText(this.centerX, this.y - 16, 'EARTHSLAM SHOCKWAVE!', '#fde047', 16);
        engine.applyShockwave(this.centerX, this.centerY, 168, 2 + (this.upgrades.blade || 0));
      } else if (abilityId === 'timeslow') {
        this.timeSlowTimer = 4.5;
        engine.audio.timeSlow();
        engine.particles.ring(this.centerX, this.centerY, 140, '#38bdf8', 5, 0.5);
        engine.particles.floatingText(this.centerX, this.y - 16, 'CHRONO MIST — TIME SLOWED!', '#7dd3fc', 16);
      } else if (abilityId === 'healpulse') {
        engine.audio.natureHeal();
        this.heal(1, engine.audio, engine.particles);
        this.speedBuffTimer = Math.max(this.speedBuffTimer, 3.5);
        engine.particles.ring(this.centerX, this.centerY, 115, '#4ade9f', 5, 0.44);
        engine.particles.burst(this.centerX, this.centerY, 24, {
          colors: ['#4ade9f', '#a7f3d0', '#fef08a'],
          speedMin: 60,
          speedMax: 200,
          gravity: -40,
          glow: true,
          shape: 'leaf'
        });
        engine.applyShockwave(this.centerX, this.centerY, 115, 1);
      }
    }

    takeDamage(amount, knockDir, audio, particles, camera) {
      if (this.invulnTimer > 0 || this.dashTimer > 0 || this.victoryPose) return false;

      if (this.shield) {
        this.shield = false;
        this.invulnTimer = 1.0;
        audio.powerup();
        particles.ring(this.centerX, this.centerY, 56, '#5eead4', 5, 0.35);
        particles.floatingText(this.centerX, this.y - 12, 'SHIELD BLOCKED!', '#5eead4', 15);
        camera.shake(6, 0.2);
        return false;
      }

      this.hp = Math.max(0, this.hp - amount);
      this.hitsTaken++;
      this.invulnTimer = 1.3;
      this.hurtTimer = 0.26;
      this.vx = (knockDir || -this.facing) * 210;
      this.vy = -275;
      this.scaleX = 1.22;
      this.scaleY = 0.8;
      audio.playerHurt();
      camera.shake(9, 0.26);
      particles.burst(this.centerX, this.centerY, 16, {
        colors: ['#fb7185', '#fda4af', '#ffe4e6'],
        speedMin: 70,
        speedMax: 200,
        gravity: 300
      });
      particles.floatingText(this.centerX, this.y - 10, `-${amount} HP`, '#fb7185', 16);
      return true;
    }

    heal(amount, audio, particles) {
      const gained = Math.min(this.maxHp - this.hp, amount);
      this.hp = Math.min(this.maxHp, this.hp + amount);
      audio.heal();
      particles.burst(this.centerX, this.centerY, 12, {
        colors: ['#4ade9f', '#fda4af', '#fef08a'],
        speedMin: 40,
        speedMax: 120,
        gravity: -40,
        glow: true
      });
      particles.floatingText(
        this.centerX,
        this.y - 12,
        gained > 0 ? `+${gained} HP` : 'MAX HP!',
        '#6ee7b7',
        15
      );
    }

    update(dt, input, solids, engine) {
      const audio = engine.audio;
      const particles = engine.particles;
      this.animTime += dt;

      // Smoothly return squash-and-stretch
      this.scaleX += (1 - this.scaleX) * Math.min(1, dt * 12);
      this.scaleY += (1 - this.scaleY) * Math.min(1, dt * 12);

      // Timers
      if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
      if (this.jumpBuffer > 0) this.jumpBuffer -= dt;
      if (this.wallJumpLock > 0) this.wallJumpLock -= dt;
      if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
      if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
      if (this.comboResetTimer > 0) {
        this.comboResetTimer -= dt;
        if (this.comboResetTimer <= 0) this.comboStep = 0;
      }
      if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      if (this.hurtTimer > 0) this.hurtTimer = Math.max(0, this.hurtTimer - dt);
      if (this.speedBuffTimer > 0) this.speedBuffTimer = Math.max(0, this.speedBuffTimer - dt);
      if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
      if (this.timeSlowTimer > 0) this.timeSlowTimer = Math.max(0, this.timeSlowTimer - dt);

      for (const k of Object.keys(this.abilityCooldowns)) {
        if (this.abilityCooldowns[k] > 0) {
          this.abilityCooldowns[k] = Math.max(0, this.abilityCooldowns[k] - dt);
        }
      }

      // Blink animation
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.isBlinking = !this.isBlinking;
        this.blinkTimer = this.isBlinking ? 0.11 : 2.1 + Math.random() * 2.4;
      }

      if (this.victoryPose) {
        this.vx *= Math.pow(0.05, dt);
        this.vy = Math.min(this.vy + 1160 * dt, 640);
        this.moveAndCollide(dt, solids);
        this.state = 'victory';
        this.updateCloak(dt);
        return;
      }

      // Trigger buffered actions
      if (input.jumpPressed) this.jumpBuffer = 0.14;
      if (input.dashPressed) this.triggerDash(audio, particles);
      if (input.attackPressed) this.triggerAttack(engine);
      if (input.ability1Pressed) this.triggerAbility('shockwave', engine);
      if (input.ability2Pressed) this.triggerAbility('timeslow', engine);
      if (input.ability3Pressed) this.triggerAbility('healpulse', engine);

      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

      if (this.dashTimer > 0) {
        this.dashTimer -= dt;
        // Gently taper dash velocity for silky feel
        this.vx *= Math.pow(0.45, dt);
        this.vy = 0;
        this.dashAfterimageTick -= dt;
        if (this.dashAfterimageTick <= 0) {
          this.dashAfterimageTick = 0.04;
          particles.afterimage(this.centerX, this.bottomY, this.facing);
        }
      } else {
        // Silky, eased horizontal acceleration & deceleration
        if (this.wallJumpLock <= 0 && this.hurtTimer <= 0.12) {
          if (moveDir !== 0) {
            this.facing = moveDir;
            const targetVx = moveDir * this.moveSpeed;
            const blend = this.onGround ? 10.5 : 6.5;
            this.vx += (targetVx - this.vx) * Math.min(1, dt * blend);
          } else {
            const drag = this.onGround ? 11.5 : 4.2;
            this.vx += (0 - this.vx) * Math.min(1, dt * drag);
            if (Math.abs(this.vx) < 4) this.vx = 0;
          }
        }

        // Jump buffer resolution
        if (this.jumpBuffer > 0) {
          if (this.triggerJump(input, audio, particles)) {
            this.jumpBuffer = 0;
          }
        }

        // Smooth variable jump cut
        if (!input.jumpHeld && this.vy < -180) {
          this.vy *= Math.pow(0.18, dt);
        }

        // Graceful gravity (plus Zephyr Cape glide)
        let gravity = 1160;
        let maxFall = 640;
        if (this.vy > 0 && input.jumpHeld && (this.upgrades.cape || 0) > 0 && this.onWall === 0) {
          gravity = 520;
          maxFall = 220;
        }
        // Wall slide friction
        if (!this.onGround && this.onWall !== 0 && this.vy > 0 && moveDir === this.onWall) {
          maxFall = 135;
          if (Math.random() < 0.3) {
            particles.burst(
              this.onWall === 1 ? this.x + this.w : this.x,
              this.y + 16,
              1,
              { color: '#a7f3d0', speedMin: 12, speedMax: 42, gravity: 75, lifeMax: 0.3 }
            );
          }
        }

        this.vy = Math.min(this.vy + gravity * dt, maxFall);
      }

      const wasOnGround = this.onGround;
      const prevVy = this.vy;
      this.moveAndCollide(dt, solids);

      if (this.onGround) {
        this.coyoteTimer = 0.12;
        this.jumpsLeft = this.maxJumps;
        this.doubleJumpTimer = 0;
        if (!wasOnGround && prevVy > 160) {
          this.scaleX = 1.18;
          this.scaleY = 0.84;
          particles.burst(this.centerX, this.bottomY, 7, {
            colors: ['#86efac', '#d1fae5', '#cbd5e1'],
            speedMin: 25,
            speedMax: 95,
            angleMin: Math.PI,
            angleMax: Math.PI * 2,
            gravity: 140,
            lifeMax: 0.34
          });
        }
        if (Math.abs(this.vx) > 90) {
          this.stepDustTimer -= dt;
          if (this.stepDustTimer <= 0) {
            this.stepDustTimer = 0.26;
            particles.burst(this.centerX - this.facing * 8, this.bottomY, 3, {
              colors: ['#bbf7d0', '#d1fae5'],
              speedMin: 14,
              speedMax: 45,
              angleMin: Math.PI,
              angleMax: Math.PI * 2,
              gravity: 80,
              sizeMax: 3.8,
              lifeMax: 0.28
            });
          }
        }
      }

      if (this.doubleJumpTimer > 0) {
        this.doubleJumpTimer = Math.max(0, this.doubleJumpTimer - dt);
      }

      if (this.hurtTimer > 0) this.state = 'hurt';
      else if (this.dashTimer > 0) this.state = 'dash';
      else if (this.attackTimer > 0) this.state = 'attack';
      else if (!this.onGround && this.onWall !== 0 && this.vy > 0) this.state = 'wall_slide';
      else if (!this.onGround && this.doubleJumpTimer > 0) this.state = 'double_jump';
      else if (!this.onGround && this.vy < 0) this.state = 'jump';
      else if (!this.onGround) this.state = 'fall';
      else if (Math.abs(this.vx) > 18) this.state = 'run';
      else this.state = 'idle';

      this.updateCloak(dt);
    }

    moveAndCollide(dt, solids) {
      this.x += this.vx * dt;
      this.onWall = 0;
      for (const s of solids) {
        if (s.oneWay || !s.solid) continue;
        if (this.overlaps(s)) {
          if (this.vx > 0) {
            this.x = s.x - this.w;
            this.vx = 0;
            this.onWall = 1;
          } else if (this.vx < 0) {
            this.x = s.x + s.w;
            this.vx = 0;
            this.onWall = -1;
          }
        }
      }

      if (this.onWall === 0) {
        for (const s of solids) {
          if (s.oneWay || !s.solid) continue;
          if (this.y + this.h > s.y + 6 && this.y < s.y + s.h - 6) {
            if (Math.abs((this.x + this.w) - s.x) <= 2) this.onWall = 1;
            else if (Math.abs(this.x - (s.x + s.w)) <= 2) this.onWall = -1;
          }
        }
      }

      const prevBottom = this.y + this.h;
      this.y += this.vy * dt;
      this.onGround = false;
      this.standingOn = null;

      for (const s of solids) {
        if (!s.solid) continue;
        if (this.overlaps(s)) {
          if (s.oneWay) {
            if (this.vy >= 0 && prevBottom <= s.y + 10) {
              this.y = s.y - this.h;
              this.vy = 0;
              this.onGround = true;
              this.standingOn = s;
            }
          } else {
            if (this.vy >= 0) {
              this.y = s.y - this.h;
              this.vy = 0;
              this.onGround = true;
              this.standingOn = s;
            } else if (this.vy < 0) {
              this.y = s.y + s.h;
              this.vy = 0;
            }
          }
        }
      }
    }

    overlaps(r) {
      return this.x < r.x + r.w && this.x + this.w > r.x && this.y < r.y + r.h && this.y + this.h > r.y;
    }

    updateCloak(dt) {
      const anchorX = this.centerX - this.facing * 4;
      const anchorY = this.y + 16;
      this.cloakNodes[0].x = anchorX;
      this.cloakNodes[0].y = anchorY;

      const windX = -this.facing * (24 + Math.abs(this.vx) * 0.14) + Math.sin(this.animTime * 5.2) * 14;
      for (let i = 1; i < this.cloakNodes.length; i++) {
        const prev = this.cloakNodes[i - 1];
        const curr = this.cloakNodes[i];
        curr.x += windX * dt;
        curr.y += (52 + Math.cos(this.animTime * 6 + i) * 16) * dt;
        const dx = curr.x - prev.x;
        const dy = curr.y - prev.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const segLen = 5.8;
        curr.x = prev.x + (dx / dist) * segLen;
        curr.y = prev.y + (dy / dist) * segLen;
      }
    }

    render(ctx) {
      if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 18) % 2 === 0 && this.hurtTimer <= 0) {
        return;
      }

      const isFlipping = this.doubleJumpTimer > 0 && !this.onGround && this.dashTimer <= 0;
      const flipProgress = isFlipping ? (1 - this.doubleJumpTimer / this.doubleJumpDuration) : 0;
      // Smooth ease-in-out cubic rotation + natural tuck envelope (0 -> 1 -> 0)
      const easedFlip = flipProgress < 0.5
        ? 4 * flipProgress * flipProgress * flipProgress
        : 1 - Math.pow(-2 * flipProgress + 2, 3) / 2;
      const flipAngle = isFlipping ? easedFlip * Math.PI * 2 : 0;
      const tuck = isFlipping ? Math.sin(flipProgress * Math.PI) : 0;

      // Flowing cloak behind player (softly tucks in during somersault so it never looks disconnected)
      ctx.save();
      ctx.globalAlpha = 1 - tuck * 0.85;
      ctx.beginPath();
      ctx.moveTo(this.cloakNodes[0].x, this.cloakNodes[0].y - 2);
      for (let i = 1; i < this.cloakNodes.length; i++) {
        ctx.lineTo(this.cloakNodes[i].x, this.cloakNodes[i].y - 3 + i * 0.6);
      }
      for (let i = this.cloakNodes.length - 1; i >= 0; i--) {
        ctx.lineTo(this.cloakNodes[i].x, this.cloakNodes[i].y + 7 + i * 1.1);
      }
      ctx.closePath();
      const cloakGrad = ctx.createLinearGradient(
        this.cloakNodes[0].x, this.cloakNodes[0].y,
        this.cloakNodes[5].x, this.cloakNodes[5].y
      );
      cloakGrad.addColorStop(0, '#10b981');
      cloakGrad.addColorStop(0.65, '#047857');
      cloakGrad.addColorStop(1, '#34d399');
      ctx.fillStyle = cloakGrad;
      ctx.fill();
      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Power-up / Chrono auras
      if (this.shield) {
        ctx.save();
        ctx.strokeStyle = 'rgba(94, 234, 212, 0.85)';
        ctx.fillStyle = 'rgba(94, 234, 212, 0.12)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY, 31 + Math.sin(this.animTime * 6) * 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (this.timeSlowTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY, 35, this.animTime * 2, this.animTime * 2 + Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (this.magnetTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(this.centerX, this.centerY, 38 + Math.sin(this.animTime * 8) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Articulated character body
      ctx.save();
      ctx.translate(this.centerX, this.bottomY);
      ctx.scale(this.facing * this.scaleX, this.scaleY);

      if (isFlipping) {
        // Swirling emerald cape + luminous wind-ribbon motion trail wrapping the somersault!
        ctx.save();
        ctx.translate(0, -24);
        ctx.globalAlpha = tuck * 0.85;
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 11 * tuck;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(0, 0, 17, flipAngle - 2.35, flipAngle - 0.15);
        ctx.stroke();

        ctx.strokeStyle = '#99f6e4';
        ctx.shadowColor = '#5eead4';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3.5 * tuck;
        ctx.beginPath();
        ctx.arc(0, 0, 21, flipAngle - 2.0, flipAngle + 0.1);
        ctx.stroke();
        ctx.restore();

        // Smooth front-flip rotation around tucked center-of-mass
        ctx.translate(0, -24);
        ctx.rotate(flipAngle);
        ctx.scale(1 + tuck * 0.06, 1 - tuck * 0.14);
        ctx.translate(0, 24);
      }

      const speedRatio = Math.min(1.2, Math.abs(this.vx) / 200);
      const runPhase = this.animTime * (10 + speedRatio * 3.5);
      const isRun = this.state === 'run';
      const isIdle = this.state === 'idle';
      const isDoubleJump = isFlipping;
      const isJump = this.state === 'jump' || isDoubleJump;
      const isFall = this.state === 'fall';
      const isWall = this.state === 'wall_slide';
      const isDash = this.state === 'dash';
      const isAttack = this.state === 'attack';
      const isVictory = this.state === 'victory';

      const bob = isIdle ? Math.sin(this.animTime * 3.5) * 1.5 : isRun ? Math.abs(Math.sin(runPhase)) * -2.6 * speedRatio : 0;
      const lean = isDoubleJump ? (0.36 * tuck) : isRun ? 0.11 * speedRatio : isDash ? 0.28 : isWall ? -0.1 : 0;

      if (this.onGround) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      let legL = 0;
      let legR = 0;
      if (isDoubleJump) {
        // Knees tucked tightly into acrobatic somersault
        legL = -1.15 * tuck - 0.35 * (1 - tuck);
        legR = -0.78 * tuck + 0.35 * (1 - tuck);
      } else if (isRun) {
        legL = Math.sin(runPhase) * 0.65 * speedRatio;
        legR = -Math.sin(runPhase) * 0.65 * speedRatio;
      } else if (isJump) { legL = -0.42; legR = 0.5; }
      else if (isFall) { legL = -0.22; legR = 0.25; }
      else if (isDash) { legL = -0.65; legR = -0.32; }
      else if (isWall) { legL = 0.3; legR = -0.2; }

      this.drawLimb(ctx, -3, -15 + bob - tuck * 4, legR, 14 - tuck * 2, '#1e3a34', '#4b3621');
      this.drawLimb(ctx, 3, -15 + bob - tuck * 4, legL, 14 - tuck * 2, '#244b42', '#6b4c2e');

      ctx.save();
      ctx.translate(0, -16 + bob);
      ctx.rotate(lean);

      const backArmAngle = isDoubleJump ? -0.95 * tuck : isRun ? -Math.sin(runPhase) * 0.62 : isVictory ? -2.4 : isJump ? -0.8 : 0.2;
      this.drawArm(ctx, -4, -12, backArmAngle, '#0f766e');

      // Tunic
      ctx.fillStyle = this.hurtTimer > 0 ? '#fb7185' : '#115e59';
      ctx.beginPath();
      ctx.roundRect(-8, -17, 16, 19, 5);
      ctx.fill();
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-8, -4, 16, 3.5);
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(-2.5, -4.5, 5, 4.5);
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.ellipse(0, -16, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Head
      ctx.save();
      ctx.translate(1, -24);
      ctx.fillStyle = '#064e3b';
      ctx.beginPath();
      ctx.arc(-1, -1, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde6cd';
      ctx.beginPath();
      ctx.arc(2, -1, 8.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#059669';
      ctx.beginPath();
      ctx.arc(0, -3.5, 9.6, Math.PI * 0.95, Math.PI * 2.08);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f6c967';
      ctx.beginPath();
      ctx.ellipse(-6, -11, 5.5, 2.6, -0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.ellipse(-3, -12.5, 4.5, 2.1, -0.25, 0, Math.PI * 2);
      ctx.fill();

      if (!this.isBlinking) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(4.5, -3.2, 2.4, 3.6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(5.2, -3.0, 1.1, 1.3);
      } else {
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(4, -1.5);
        ctx.lineTo(7.5, -1.5);
        ctx.stroke();
      }
      ctx.restore();

      // Equipped Weapon Arm!
      let armAngle = isDoubleJump ? (0.85 * tuck - 0.35 * (1 - tuck)) : isRun ? Math.sin(runPhase) * 0.48 : isJump ? -0.55 : isWall ? 0.5 : 0.25;
      if (isVictory) armAngle = -2.35;
      if (isAttack) {
        const p = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
        if (this.weaponId === 'bow' || this.weaponId === 'staff' || this.weaponId === 'crossbow') {
          armAngle = -1.45;
        } else if (this.weaponId === 'spear') {
          armAngle = -1.55;
        } else if (this.weaponId === 'axe' || this.weaponId === 'hammer') {
          armAngle = -2.45 + p * 3.65;
        } else {
          armAngle = this.comboStep === 1 ? (1.2 - p * 2.9) : (-1.65 + p * 3.0);
        }
      }
      this.drawEquippedWeapon(ctx, 4, -12, armAngle, isAttack);

      ctx.restore();

      // Melee slash / Spear thrust / Heavy cleave visual arcs
      if (isAttack && (this.weaponId === 'sword' || this.weaponId === 'axe' || this.weaponId === 'hammer')) {
        const p = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
        const isHeavy = this.weaponId === 'axe' || this.weaponId === 'hammer';
        const isHammer = this.weaponId === 'hammer';
        const radius = (isHammer ? 58 : isHeavy ? 52 : 38) + (this.upgrades.blade || 0) * 7;
        ctx.save();
        ctx.translate(8, -24);
        ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
        ctx.strokeStyle = isHammer ? '#f97316' : isHeavy ? '#fb923c' : (this.comboStep === 2 ? '#fde047' : '#5eead4');
        ctx.shadowColor = isHeavy ? '#f97316' : '#34d399';
        ctx.shadowBlur = isHeavy ? 22 : 14;
        ctx.lineWidth = (isHammer ? 15 : isHeavy ? 12 : 7) + (this.upgrades.blade || 0) * 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        if (!isHeavy && this.comboStep === 1) {
          ctx.arc(0, 0, radius, 0.9 - p * 2.1, 1.25 - p * 0.7);
        } else {
          ctx.arc(0, 0, radius, -1.5 + p * 0.8, -0.7 + p * 2.35);
        }
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = isHeavy ? 4.5 : 2.5;
        ctx.stroke();
        ctx.restore();
      } else if (isAttack && this.weaponId === 'spear') {
        const p = 1 - this.attackTimer / Math.max(0.01, this.attackDuration);
        const thrust = Math.sin(p * Math.PI) * 34;
        ctx.save();
        ctx.translate(14 + thrust, -24);
        ctx.globalAlpha = Math.max(0, 1 - p * 0.7);
        ctx.strokeStyle = '#34d399';
        ctx.shadowColor = '#6ee7b7';
        ctx.shadowBlur = 16;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(48, 0);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(56, 0);
        ctx.lineTo(40, -6);
        ctx.lineTo(40, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    drawLimb(ctx, x, y, angle, length, legColor, bootColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = legColor;
      ctx.beginPath();
      ctx.roundRect(-3, 0, 6, length - 4, 3);
      ctx.fill();
      ctx.fillStyle = bootColor;
      ctx.beginPath();
      ctx.roundRect(-3.5, length - 6, 8.5, 6.5, 2.5);
      ctx.fill();
      ctx.restore();
    }

    drawArm(ctx, x, y, angle, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 12, 2.5);
      ctx.fill();
      ctx.fillStyle = '#fde6cd';
      ctx.beginPath();
      ctx.arc(0, 12, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawEquippedWeapon(ctx, x, y, angle, glowing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = '#14b8a6';
      ctx.beginPath();
      ctx.roundRect(-2.5, 0, 5, 11, 2.5);
      ctx.fill();
      ctx.translate(0, 11);

      if (this.weaponId === 'sword') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-2, -2, 4, 8);
        ctx.fillRect(-5, 3, 10, 2.5);
        const bladeLen = 22 + (this.upgrades.blade || 0) * 4;
        if (glowing) { ctx.shadowColor = '#5eead4'; ctx.shadowBlur = 12; }
        const grad = ctx.createLinearGradient(0, 5, 0, 5 + bladeLen);
        grad.addColorStop(0, '#ccfbf1');
        grad.addColorStop(0.5, '#5eead4');
        grad.addColorStop(1, '#ffffff');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-2.6, 5);
        ctx.lineTo(2.6, 5);
        ctx.lineTo(1.8, 5 + bladeLen - 5);
        ctx.lineTo(0, 5 + bladeLen);
        ctx.lineTo(-1.8, 5 + bladeLen - 5);
        ctx.closePath();
        ctx.fill();
      } else if (this.weaponId === 'bow') {
        // Curved Golden-Wood Starlight Bow
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 4, 15, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        // Glowing bowstring
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(2, -10);
        ctx.lineTo(glowing ? -4 : 1, 4);
        ctx.lineTo(2, 18);
        ctx.stroke();
        if (glowing) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-3, 4);
          ctx.lineTo(16, 4);
          ctx.stroke();
        }
      } else if (this.weaponId === 'axe') {
        // Heavy Titan Moss Greataxe
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-2, -4, 4, 34);
        if (glowing) { ctx.shadowColor = '#fb923c'; ctx.shadowBlur = 14; }
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(2, 18);
        ctx.quadraticCurveTo(17, 15, 16, 26);
        ctx.quadraticCurveTo(17, 36, 2, 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Back spike
        ctx.beginPath();
        ctx.moveTo(-2, 20);
        ctx.lineTo(-11, 25);
        ctx.lineTo(-2, 30);
        ctx.closePath();
        ctx.fill();
      } else if (this.weaponId === 'spear') {
        // Long Verdant Wind Spear
        ctx.fillStyle = '#065f46';
        ctx.fillRect(-1.8, -10, 3.6, 44);
        if (glowing) { ctx.shadowColor = '#34d399'; ctx.shadowBlur = 14; }
        ctx.fillStyle = '#a7f3d0';
        ctx.beginPath();
        ctx.moveTo(0, 48);
        ctx.lineTo(5.5, 32);
        ctx.lineTo(0, 35);
        ctx.lineTo(-5.5, 32);
        ctx.closePath();
        ctx.fill();
      } else if (this.weaponId === 'crossbow') {
        // Stormfang Repeater Crossbow
        ctx.fillStyle = '#334155';
        ctx.fillRect(-3, -2, 6, 18);
        ctx.strokeStyle = '#60a5fa';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-11, 12);
        ctx.quadraticCurveTo(0, 19, 11, 12);
        ctx.stroke();
        if (glowing) {
          ctx.shadowColor = '#60a5fa';
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#bae6fd';
          ctx.fillRect(-1.5, 8, 3, 14);
        }
      } else if (this.weaponId === 'hammer') {
        // Solar Ember Greathammer
        ctx.fillStyle = '#451a03';
        ctx.fillRect(-2.5, -6, 5, 36);
        if (glowing) { ctx.shadowColor = '#f97316'; ctx.shadowBlur = 18; }
        ctx.fillStyle = '#1e293b';
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-13, 24, 26, 15, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.fillRect(-7, 29, 14, 4);
      } else if (this.weaponId === 'staff') {
        // Frostfire Arcane Staff
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(-2, -6, 4, 36);
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = glowing ? 18 : 10;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 31, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f5f3ff';
        ctx.beginPath();
        ctx.arc(0, 31, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  window.VerdantGame.WEAPONS = WEAPONS;
  window.VerdantGame.WEAPON_ORDER = WEAPON_ORDER;
  window.VerdantGame.ABILITIES = ABILITIES;
  window.VerdantGame.Player = Player;
})();
