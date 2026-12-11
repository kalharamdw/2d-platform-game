(function () {
  window.VerdantGame = window.VerdantGame || {};

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // ==================== MOVING PLATFORM ====================
  class MovingPlatform {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.startX = def.x;
      this.startY = def.y;
      this.w = def.w || 120;
      this.h = def.h || 22;
      this.dx = def.dx || 0;
      this.dy = def.dy || 0;
      this.speed = def.speed || 1.1;
      this.phase = def.phase || 0;
      this.solid = true;
      this.oneWay = true;
      this.vx = 0;
      this.vy = 0;
      this.requiresSwitch = def.requiresSwitch || null;
      this.active = !this.requiresSwitch;
    }

    update(dt, time, player) {
      if (!this.active) {
        this.vx = 0;
        this.vy = 0;
        return;
      }
      const prevX = this.x;
      const prevY = this.y;
      const t = (Math.sin(time * this.speed + this.phase) + 1) * 0.5;
      this.x = this.startX + this.dx * t;
      this.y = this.startY + this.dy * t;
      this.vx = this.x - prevX;
      this.vy = this.y - prevY;

      if (player.standingOn === this) {
        player.x += this.vx;
        player.y += this.vy;
      }
    }

    render(ctx, time) {
      ctx.save();
      ctx.globalAlpha = this.active ? 1 : 0.35;
      const glow = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.h + 14);
      glow.addColorStop(0, 'rgba(94, 234, 212, 0.38)');
      glow.addColorStop(1, 'rgba(94, 234, 212, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(this.x + 8, this.y + this.h - 2, this.w - 16, 14);

      ctx.fillStyle = '#1e3f3b';
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.w, this.h, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#34d399';
      ctx.fillRect(this.x + 4, this.y + 1, this.w - 8, 5);

      const pulse = 0.55 + 0.45 * Math.sin(time * 4 + this.phase);
      ctx.fillStyle = `rgba(153, 246, 228, ${pulse})`;
      for (let rx = this.x + 22; rx < this.x + this.w - 14; rx += 32) {
        ctx.beginPath();
        ctx.moveTo(rx, this.y + 8);
        ctx.lineTo(rx + 6, this.y + 13);
        ctx.lineTo(rx, this.y + 18);
        ctx.lineTo(rx - 6, this.y + 13);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ==================== CRUMBLING PLATFORM ====================
  class CrumblingPlatform {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = def.w || 96;
      this.h = def.h || 22;
      this.solid = true;
      this.oneWay = false;
      this.state = 'intact';
      this.timer = 0;
    }

    update(dt, player, particles) {
      if (this.state === 'intact') {
        if (player.standingOn === this) {
          this.state = 'shaking';
          this.timer = 0.65;
        }
      } else if (this.state === 'shaking') {
        this.timer -= dt;
        if (Math.random() < 0.45) {
          particles.burst(this.x + Math.random() * this.w, this.y + this.h, 1, {
            color: '#94a3b8',
            speedMin: 15,
            speedMax: 45,
            gravity: 300,
            shape: 'square'
          });
        }
        if (this.timer <= 0) {
          this.state = 'gone';
          this.solid = false;
          this.timer = 3.2;
          particles.burst(this.x + this.w / 2, this.y + this.h / 2, 16, {
            colors: ['#64748b', '#475569', '#34d399'],
            speedMin: 40,
            speedMax: 160,
            gravity: 420,
            shape: 'square'
          });
        }
      } else if (this.state === 'gone') {
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'intact';
          this.solid = true;
          particles.burst(this.x + this.w / 2, this.y + this.h / 2, 10, {
            color: '#5eead4',
            speedMin: 20,
            speedMax: 80,
            gravity: -20,
            glow: true
          });
        }
      }
    }

    render(ctx) {
      if (this.state === 'gone') {
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(this.x, this.y, this.w, this.h);
        ctx.restore();
        return;
      }

      const ox = this.state === 'shaking' ? (Math.random() - 0.5) * 5 : 0;
      const oy = this.state === 'shaking' ? (Math.random() - 0.5) * 3 : 0;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.w, this.h, 5);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x + this.w * 0.28, this.y + 2);
      ctx.lineTo(this.x + this.w * 0.35, this.y + 11);
      ctx.lineTo(this.x + this.w * 0.26, this.y + this.h - 2);
      ctx.moveTo(this.x + this.w * 0.7, this.y + 2);
      ctx.lineTo(this.x + this.w * 0.62, this.y + 13);
      ctx.lineTo(this.x + this.w * 0.73, this.y + this.h - 2);
      ctx.stroke();

      ctx.fillStyle = '#4ade80';
      ctx.fillRect(this.x + 4, this.y + 1, this.w * 0.35, 4);
      ctx.restore();
    }
  }

  // ==================== BOUNCE MUSHROOM ====================
  class BounceMushroom {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = 50;
      this.h = 30;
      this.power = def.power || 710;
      this.squash = 0;
    }

    update(dt, player, audio, particles) {
      if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 5);
      if (player.vy >= -20 && rectsOverlap(player, this)) {
        player.vy = -this.power;
        player.onGround = false;
        player.jumpsLeft = player.maxJumps - 1;
        player.scaleX = 0.76;
        player.scaleY = 1.28;
        this.squash = 1;
        audio.bounce();
        particles.ring(this.x + this.w / 2, this.y + 6, 40, '#f472b6', 3.5, 0.28);
        particles.burst(this.x + this.w / 2, this.y + 6, 12, {
          colors: ['#f472b6', '#fbcfe8', '#5eead4'],
          speedMin: 50,
          speedMax: 155,
          angleMin: Math.PI,
          angleMax: Math.PI * 2,
          gravity: 120,
          glow: true
        });
      }
    }

    render(ctx, time) {
      const sy = 1 - this.squash * 0.35;
      const sx = 1 + this.squash * 0.25;
      ctx.save();
      ctx.translate(this.x + this.w / 2, this.y + this.h);
      ctx.scale(sx, sy);

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.roundRect(-8, -16, 16, 16, 4);
      ctx.fill();

      const glow = 0.75 + 0.25 * Math.sin(time * 5);
      ctx.shadowColor = '#ec4899';
      ctx.shadowBlur = 14 * glow;
      const capGrad = ctx.createLinearGradient(0, -30, 0, -12);
      capGrad.addColorStop(0, '#f472b6');
      capGrad.addColorStop(1, '#9d174d');
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.ellipse(0, -16, 25, 13, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(-10, -21, 3, 0, Math.PI * 2);
      ctx.arc(3, -24, 3.6, 0, Math.PI * 2);
      ctx.arc(13, -19, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ==================== GRAND CLIMATE DOOR (MAIN BIG DOOR) ====================
  class ClimateDoor {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = 88;
      this.h = 152;
      this.leftBiome = def.leftBiome;
      this.rightBiome = def.rightBiome;
      this.title = def.title || 'REALM THRESHOLD';
      this.accentColor = def.accentColor || '#60a5fa';
      this.passedRight = false;
    }

    update(player, engine) {
      const centerX = this.x + this.w * 0.5;
      if (player.centerX > centerX + 18 && !this.passedRight) {
        this.passedRight = true;
        engine.applyClimate(this.rightBiome, true, this.title);
      } else if (player.centerX < centerX - 18 && this.passedRight) {
        this.passedRight = false;
        engine.applyClimate(this.leftBiome, true);
      }
    }

    render(ctx, time) {
      const cx = this.x + this.w * 0.5;
      ctx.save();

      const veilGrad = ctx.createLinearGradient(this.x, this.y + 18, this.x, this.y + this.h);
      veilGrad.addColorStop(0, this.accentColor);
      veilGrad.addColorStop(0.5, 'rgba(255,255,255,0.22)');
      veilGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.42 + 0.16 * Math.sin(time * 3.5);
      ctx.fillStyle = veilGrad;
      ctx.beginPath();
      ctx.roundRect(this.x + 16, this.y + 20, this.w - 32, this.h - 20, [28, 28, 0, 0]);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = this.accentColor;
      ctx.lineWidth = 2.5;
      ctx.fillRect(this.x, this.y + 24, 18, this.h - 24);
      ctx.strokeRect(this.x, this.y + 24, 18, this.h - 24);
      ctx.fillRect(this.x + this.w - 18, this.y + 24, 18, this.h - 24);
      ctx.strokeRect(this.x + this.w - 18, this.y + 24, 18, this.h - 24);

      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(this.x - 10, this.y, this.w + 20, 28, [16, 16, 4, 4]);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = this.accentColor;
      ctx.shadowBlur = 18;
      ctx.fillStyle = this.accentColor;
      ctx.beginPath();
      ctx.moveTo(cx, this.y - 10);
      ctx.lineTo(cx + 12, this.y + 10);
      ctx.lineTo(cx, this.y + 24);
      ctx.lineTo(cx - 12, this.y + 10);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const lx = this.x + 28 + i * 16;
        const offset = Math.sin(time * 4 + i * 1.4) * 8;
        ctx.beginPath();
        ctx.moveTo(lx, this.y + 28);
        ctx.quadraticCurveTo(lx + offset, this.y + 85, lx, this.y + this.h - 4);
        ctx.stroke();
      }

      ctx.font = '800 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(this.title, cx, this.y - 16);
      ctx.restore();
    }
  }

  // ==================== WEAPON PEDESTAL PICKUP ====================
  class WeaponPickup {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = 40;
      this.h = 48;
      this.weaponId = def.weaponId;
      this.collected = false;
    }

    render(ctx, time) {
      if (this.collected) return;
      const wpn = window.VerdantGame.WEAPONS[this.weaponId];
      if (!wpn) return;
      const cx = this.x + this.w / 2;
      const bob = Math.sin(time * 3.8) * 5;

      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = wpn.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.x + 4, this.y + 32, 32, 16, 4);
      ctx.fill();
      ctx.stroke();

      ctx.shadowColor = wpn.color;
      ctx.shadowBlur = 22;
      ctx.fillStyle = wpn.color;
      ctx.globalAlpha = 0.28 + 0.14 * Math.sin(time * 5);
      ctx.beginPath();
      ctx.arc(cx, this.y + 14 + bob, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = wpn.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, this.y + 14 + bob, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.font = '16px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(wpn.icon, cx, this.y + 15 + bob);

      ctx.font = '800 10px Segoe UI, sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`✦ ${wpn.fullName}`, cx, this.y - 10 + bob * 0.4);
      ctx.restore();
    }
  }

  // ==================== CRYSTAL SWITCH & RUNE GATE ====================
  class CrystalSwitch {
    constructor(def) {
      this.id = def.id;
      this.x = def.x;
      this.y = def.y;
      this.w = 34;
      this.h = 40;
      this.activated = false;
      this.targetId = def.targetId;
      this.label = def.label || 'Rune Switch';
    }

    trigger(engine) {
      if (this.activated) return;
      this.activated = true;
      engine.audio.switchTrigger();
      engine.particles.ring(this.x + 17, this.y + 16, 56, '#fde047', 4, 0.36);
      engine.particles.burst(this.x + 17, this.y + 16, 18, {
        colors: ['#fde047', '#5eead4', '#ffffff'],
        speedMin: 60,
        speedMax: 190,
        gravity: 80,
        glow: true,
        shape: 'diamond'
      });
      engine.onSwitchActivated(this);
    }

    render(ctx, time, interactLabel = 'E') {
      const cx = this.x + this.w / 2;
      ctx.save();
      ctx.fillStyle = '#334155';
      ctx.fillRect(this.x + 4, this.y + 26, 26, 14);

      const hover = Math.sin(time * 4) * 3;
      const color = this.activated ? '#4ade9f' : '#f59e0b';
      ctx.shadowColor = color;
      ctx.shadowBlur = this.activated ? 18 : 10;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx, this.y + 2 + hover);
      ctx.lineTo(cx + 11, this.y + 16 + hover);
      ctx.lineTo(cx, this.y + 28 + hover);
      ctx.lineTo(cx - 11, this.y + 16 + hover);
      ctx.closePath();
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.moveTo(cx, this.y + 7 + hover);
      ctx.lineTo(cx + 4, this.y + 16 + hover);
      ctx.lineTo(cx, this.y + 22 + hover);
      ctx.lineTo(cx - 4, this.y + 16 + hover);
      ctx.closePath();
      ctx.fill();

      if (!this.activated) {
        ctx.globalAlpha = 0.9;
        ctx.font = '700 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`[${interactLabel}] or Attack`, cx, this.y - 6);
      }
      ctx.restore();
    }
  }

  class RuneGate {
    constructor(def) {
      this.id = def.id;
      this.x = def.x;
      this.y = def.y;
      this.startY = def.y;
      this.w = def.w || 34;
      this.h = def.h || 140;
      this.open = false;
      this.solid = true;
      this.oneWay = false;
      this.progress = 0;
    }

    update(dt) {
      if (this.open && this.progress < 1) {
        this.progress = Math.min(1, this.progress + dt * 1.4);
        this.y = this.startY - this.h * this.progress;
        if (this.progress > 0.72) this.solid = false;
      }
    }

    render(ctx, time) {
      if (this.progress >= 1) return;
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = this.open ? '#4ade9f' : '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.w, this.h, 5);
      ctx.fill();
      ctx.stroke();

      const pulse = 0.55 + 0.45 * Math.sin(time * 5);
      ctx.fillStyle = this.open ? `rgba(74, 222, 159, ${pulse})` : `rgba(251, 191, 36, ${pulse})`;
      for (let ry = this.y + 18; ry < this.y + this.h - 14; ry += 28) {
        ctx.fillRect(this.x + 8, ry, this.w - 16, 10);
      }
      ctx.restore();
    }
  }

  // ==================== BREAKABLE SECRET WALL ====================
  class BreakableWall {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = def.w || 42;
      this.h = def.h || 96;
      this.hp = def.hp || 2;
      this.solid = true;
      this.oneWay = false;
      this.flash = 0;
    }

    hit(dmg, audio, particles, camera) {
      if (!this.solid) return;
      this.hp -= dmg;
      this.flash = 0.16;
      audio.enemyHit();
      camera.shake(5, 0.15);
      particles.burst(this.x + this.w / 2, this.y + this.h / 2, 12, {
        colors: ['#94a3b8', '#64748b', '#fde047'],
        speedMin: 50,
        speedMax: 180,
        gravity: 380,
        shape: 'square'
      });
      if (this.hp <= 0) {
        this.solid = false;
        audio.gateOpen();
        particles.floatingText(this.x + this.w / 2, this.y, 'SECRET PATH!', '#fde047', 16);
      }
    }

    update(dt) {
      if (this.flash > 0) this.flash -= dt;
    }

    render(ctx) {
      if (!this.solid) return;
      ctx.save();
      ctx.fillStyle = this.flash > 0 ? '#cbd5e1' : '#334155';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.strokeRect(this.x, this.y, this.w, this.h);

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x + 8, this.y + 12);
      ctx.lineTo(this.x + this.w * 0.55, this.y + this.h * 0.42);
      ctx.lineTo(this.x + 14, this.y + this.h * 0.72);
      ctx.lineTo(this.x + this.w - 8, this.y + this.h - 10);
      ctx.stroke();
      ctx.restore();
    }
  }

  // ==================== TREASURE CHEST ====================
  class TreasureChest {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = 48;
      this.h = 36;
      this.requiresKey = def.requiresKey !== false;
      this.opened = false;
      this.hintCooldown = 0;
    }

    tryOpen(player, engine) {
      if (this.opened) return;
      if (this.requiresKey && !player.hasKey) {
        if (this.hintCooldown <= 0) {
          this.hintCooldown = 1.6;
          engine.particles.floatingText(this.x + 24, this.y - 12, 'NEEDS GOLDEN KEY!', '#fbbf24', 14);
        }
        return;
      }
      this.opened = true;
      if (this.requiresKey) player.hasKey = false;
      engine.audio.relic();
      engine.addScore(500, this.x + 24, this.y - 14);
      engine.addGems(25);
      player.heal(2, engine.audio, engine.particles);
      engine.particles.ring(this.x + 24, this.y + 14, 65, '#fde047', 4.5, 0.4);
      engine.particles.burst(this.x + 24, this.y + 10, 28, {
        colors: ['#fde047', '#5eead4', '#34d399', '#ffffff'],
        speedMin: 70,
        speedMax: 240,
        angleMin: Math.PI,
        angleMax: Math.PI * 2,
        gravity: 300,
        glow: true,
        shape: 'diamond'
      });
      engine.onChestOpened(this);
    }

    update(dt) {
      if (this.hintCooldown > 0) this.hintCooldown -= dt;
    }

    render(ctx, time) {
      ctx.save();
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y + 10, this.w, this.h - 10, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = this.opened ? '#451a03' : '#92400e';
      ctx.beginPath();
      ctx.roundRect(this.x - 2, this.opened ? this.y - 4 : this.y + 2, this.w + 4, 12, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.fillRect(this.x + this.w / 2 - 4, this.y + 10, 8, 9);

      if (!this.opened) {
        const glow = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.fillStyle = `rgba(254, 240, 138, ${glow * 0.35})`;
        ctx.beginPath();
        ctx.arc(this.x + this.w / 2, this.y + 14, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ==================== CHECKPOINT SHRINE ====================
  class CheckpointShrine {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.w = 36;
      this.h = 68;
      this.activated = false;
    }

    render(ctx, time) {
      const cx = this.x + this.w / 2;
      ctx.save();
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx - 10, this.y + 24, 20, 44);
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 15, this.y + 58, 30, 10);

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 4;
      ctx.strokeRect(cx - 12, this.y + 4, 24, 22);

      if (this.activated) {
        const flicker = Math.sin(time * 12) * 2;
        ctx.shadowColor = '#34d399';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#4ade9f';
        ctx.beginPath();
        ctx.arc(cx, this.y + 16, 8 + flicker * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ecfdf5';
        ctx.beginPath();
        ctx.arc(cx, this.y + 15, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(cx, this.y + 16, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // ==================== GRAND EXIT DOOR ====================
  class ExitPortal {
    constructor(def) {
      this.x = def.x;
      this.y = def.y - 36;
      this.w = 88;
      this.h = 128;
      this.locked = !!def.lockedByBoss;
      this.nextClimateLabel = def.nextClimateLabel || 'NEXT REALM';
    }

    render(ctx, time) {
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2 + 6;
      ctx.save();

      ctx.fillStyle = '#1e3a34';
      ctx.strokeStyle = this.locked ? '#64748b' : '#f6c967';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(this.x, this.y, this.w, this.h, [44, 44, 6, 6]);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = this.locked ? '#475569' : '#5eead4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(this.x + 9, this.y + 10, this.w - 18, this.h - 10, [36, 36, 4, 4]);
      ctx.stroke();

      if (!this.locked) {
        const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 46);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, '#5eead4');
        grad.addColorStop(0.8, '#059669');
        grad.addColorStop(1, 'rgba(5, 150, 105, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 30, 48, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 24 + Math.sin(time * 4) * 2.5, 42, 0, time * 2, time * 2 + Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.font = '800 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fef08a';
        ctx.fillText(`MAIN DOOR → ${this.nextClimateLabel}`, cx, this.y - 10);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + 4, 28, 46, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = '800 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fca5a5';
        ctx.fillText('DEFEAT LORD MALAKOR', cx, this.y - 10);
      }
      ctx.restore();
    }
  }

  // ==================== COLLECTIBLES ====================
  class Collectible {
    constructor(def) {
      this.x = def.x;
      this.y = def.y;
      this.baseY = def.y;
      this.kind = def.kind || 'gem';
      this.w = this.kind === 'relic' ? 30 : 22;
      this.h = this.kind === 'relic' ? 30 : 22;
      this.collected = false;
      this.phase = Math.random() * Math.PI * 2;
      this.value = def.value || (this.kind === 'gem' ? 1 : 0);
    }

    update(dt, time, player) {
      if (this.collected) return;
      this.y = this.baseY + Math.sin(time * 3.6 + this.phase) * 5;

      if (this.kind === 'gem' && player.magnetTimer > 0) {
        const dx = player.centerX - (this.x + this.w / 2);
        const dy = player.centerY - (this.y + this.h / 2);
        const d = Math.hypot(dx, dy);
        if (d < 250 && d > 1) {
          this.x += (dx / d) * 380 * dt;
          this.baseY += (dy / d) * 380 * dt;
        }
      }
    }

    render(ctx, time) {
      if (this.collected) return;
      const cx = this.x + this.w / 2;
      const cy = this.y + this.h / 2;
      ctx.save();

      if (this.kind === 'gem') {
        ctx.shadowColor = '#5eead4';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#2dd4bf';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 10);
        ctx.lineTo(cx + 8, cy);
        ctx.lineTo(cx, cy + 10);
        ctx.lineTo(cx - 8, cy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ccfbf1';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx + 3.5, cy);
        ctx.lineTo(cx, cy + 5);
        ctx.lineTo(cx - 3.5, cy);
        ctx.closePath();
        ctx.fill();
      } else if (this.kind === 'relic') {
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 20;
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 17 + Math.sin(time * 5) * 2.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = time * 1.4 + (i * Math.PI) / 4;
          const r = i % 2 === 0 ? 13 : 6;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(cx, cy, 4, 0, Math.PI * 2);
        ctx.fill();
      } else if (this.kind === 'key') {
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#fde047';
        ctx.fillStyle = '#f59e0b';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx - 5, cy, 6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillRect(cx + 1, cy - 2, 12, 4);
        ctx.fillRect(cx + 8, cy + 2, 3, 4);
        ctx.fillRect(cx + 12, cy + 2, 3, 5);
      } else if (this.kind === 'heart') {
        ctx.shadowColor = '#fb7185';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(cx, cy + 8);
        ctx.bezierCurveTo(cx - 12, cy, cx - 10, cy - 10, cx, cy - 3);
        ctx.bezierCurveTo(cx + 10, cy - 10, cx + 12, cy, cx, cy + 8);
        ctx.fill();
      } else {
        const map = {
          shield: { bg: '#14b8a6', icon: '🛡' },
          speed: { bg: '#38bdf8', icon: '⚡' },
          magnet: { bg: '#eab308', icon: '✦' }
        };
        const cfg = map[this.kind] || map.shield;
        ctx.shadowColor = cfg.bg;
        ctx.shadowBlur = 14;
        ctx.fillStyle = cfg.bg;
        ctx.beginPath();
        ctx.arc(cx, cy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.font = '14px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(cfg.icon, cx, cy + 1);
      }
      ctx.restore();
    }
  }

  // ==================== HUMANOID WARRIOR ENEMIES ====================
  let nextEntityId = 1;

  function normalizeEnemyKind(k) {
    if (k === 'slime') return 'swordsman';
    if (k === 'beetle') return 'knight';
    if (k === 'wisp') return 'mage';
    return k || 'swordsman';
  }

  class Enemy {
    constructor(def) {
      this.id = nextEntityId++;
      this.kind = normalizeEnemyKind(def.kind); // swordsman, knight, mage
      this.w = this.kind === 'knight' ? 34 : 30;
      this.h = this.kind === 'knight' ? 52 : this.kind === 'mage' ? 48 : 46;
      this.x = def.x;
      // Align humanoid feet cleanly to platform top
      this.y = this.kind === 'mage' ? def.y : def.y - (this.h - 30);
      this.startX = this.x;
      this.startY = this.y;
      this.patrol = def.patrol || 135;
      this.vx = this.kind === 'knight' ? 68 : 60;
      this.vy = 0;
      this.dir = 1;
      this.hp = this.kind === 'knight' ? 4 : this.kind === 'mage' ? 2 : 2;
      this.maxHp = this.hp;
      this.alive = true;
      this.flash = 0;
      this.animTime = Math.random() * 6;
      this.swingTimer = 0;
      this.swingCooldown = 0;
      this.shootTimer = 1.6 + Math.random();
    }

    takeDamage(dmg, knockDir, engine) {
      if (!this.alive) return;
      this.hp -= dmg;
      this.flash = 0.16;
      this.vx = knockDir * 170;
      if (this.kind !== 'mage') this.vy = -150;
      engine.audio.enemyHit();
      engine.particles.burst(this.x + this.w / 2, this.y + this.h / 2, 10, {
        colors: ['#fb7185', '#fef08a', '#ffffff'],
        speedMin: 50,
        speedMax: 165,
        gravity: 240
      });
      if (this.hp <= 0) {
        this.alive = false;
        engine.onEnemyDefeated(this);
      }
    }

    update(dt, time, player, solids, projectiles) {
      if (!this.alive) return;
      this.animTime += dt;
      if (this.flash > 0) this.flash -= dt;
      if (this.swingTimer > 0) this.swingTimer = Math.max(0, this.swingTimer - dt);
      if (this.swingCooldown > 0) this.swingCooldown = Math.max(0, this.swingCooldown - dt);

      // Levitating Hooded Dark Battlemage
      if (this.kind === 'mage') {
        this.x = this.startX + Math.sin(this.animTime * 1.25) * (this.patrol * 0.5);
        this.y = this.startY + Math.cos(this.animTime * 2.0) * 18;
        this.dir = player.centerX >= this.x + this.w / 2 ? 1 : -1;

        const dist = Math.hypot(player.centerX - (this.x + 15), player.centerY - (this.y + 24));
        this.shootTimer -= dt;
        if (dist < 440 && this.shootTimer <= 0) {
          this.shootTimer = 2.45;
          this.swingTimer = 0.32;
          const sx = this.x + this.w / 2 + this.dir * 16;
          const sy = this.y + 20;
          const angle = Math.atan2(player.centerY - sy, player.centerX - sx);
          projectiles.push({
            x: sx,
            y: sy,
            vx: Math.cos(angle) * 195,
            vy: Math.sin(angle) * 195,
            r: 8,
            life: 3.4,
            color: '#c084fc'
          });
        }
        return;
      }

      // Ground Humanoid Fighters: Shadow Swordsman & Heavy Ruin Knight
      const baseSpeed = this.kind === 'knight' ? 72 : 66;
      const dx = player.centerX - (this.x + this.w / 2);
      const dy = Math.abs(player.centerY - (this.y + this.h / 2));

      if (Math.abs(dx) < 230 && dy < 75) {
        this.dir = Math.sign(dx) || this.dir;
        if (Math.abs(dx) < 76 && this.swingCooldown <= 0) {
          this.swingTimer = 0.34;
          this.swingCooldown = this.kind === 'knight' ? 1.45 : 1.15;
          this.vx = this.dir * (this.kind === 'knight' ? 135 : 115);
        } else {
          const chaseMult = this.kind === 'knight' ? 1.28 : 1.22;
          this.vx += (this.dir * baseSpeed * chaseMult - this.vx) * Math.min(1, dt * 5.5);
        }
      } else {
        if (this.x < this.startX - this.patrol) this.dir = 1;
        if (this.x > this.startX + this.patrol) this.dir = -1;
        this.vx += (this.dir * baseSpeed - this.vx) * Math.min(1, dt * 5);
      }

      this.vy = Math.min(this.vy + 1150 * dt, 640);
      this.x += this.vx * dt;
      for (const s of solids) {
        if (!s.solid || s.oneWay) continue;
        if (rectsOverlap(this, s)) {
          if (this.vx > 0) this.x = s.x - this.w;
          else this.x = s.x + s.w;
          this.dir *= -1;
          this.vx = this.dir * baseSpeed;
        }
      }

      this.y += this.vy * dt;
      this.onGround = false;
      for (const s of solids) {
        if (!s.solid) continue;
        if (rectsOverlap(this, s)) {
          if (this.vy >= 0) {
            this.y = s.y - this.h;
            this.vy = 0;
            this.onGround = true;
          }
        }
      }
    }

    render(ctx, time) {
      if (!this.alive) return;
      const cx = this.x + this.w / 2;
      const bottomY = this.y + this.h;

      ctx.save();
      ctx.translate(cx, bottomY);
      ctx.scale(this.dir, 1);

      const isFlash = this.flash > 0;
      const isSwinging = this.swingTimer > 0;
      const stride = this.animTime * (this.kind === 'knight' ? 7.5 : 9.5);
      const moveAmt = Math.min(1, Math.abs(this.vx) / 70);
      const bob = this.kind === 'mage'
        ? Math.sin(time * 4 + this.id) * 3
        : Math.abs(Math.sin(stride)) * -2.2 * moveAmt;

      if (this.kind === 'swordsman') {
        // ===== SHADOW SWORDSMAN (Rival Fighter) =====
        // Ground shadow
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 14, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Fluttering Crimson Scarf/Cape
        const capeWave = Math.sin(time * 7 + this.id) * 4;
        ctx.fillStyle = isFlash ? '#ffffff' : '#be123c';
        ctx.beginPath();
        ctx.moveTo(-4, -30 + bob);
        ctx.quadraticCurveTo(-20, -24 + capeWave, -24, -10 + bob);
        ctx.lineTo(-9, -12 + bob);
        ctx.closePath();
        ctx.fill();

        // Articulated Legs
        const l1 = Math.sin(stride) * 0.58 * moveAmt;
        const l2 = -l1;
        this.drawWarriorLeg(ctx, -3, -15 + bob, l2, 14, '#1e293b', '#0f172a');
        this.drawWarriorLeg(ctx, 3, -15 + bob, l1, 14, '#334155', '#1e293b');

        // Dark Armored Tunic
        ctx.fillStyle = isFlash ? '#ffffff' : '#1e293b';
        ctx.beginPath();
        ctx.roundRect(-8, -33 + bob, 16, 19, 4);
        ctx.fill();
        // Crimson Chest Sash & Steel Belt
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-7, -28 + bob, 14, 3);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-8, -19 + bob, 16, 3);

        // Head & Horned Steel Helm
        ctx.save();
        ctx.translate(0, -40 + bob);
        ctx.fillStyle = isFlash ? '#ffffff' : '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(0, -2, 9.8, Math.PI * 0.9, Math.PI * 2.1);
        ctx.fill();
        // Helm cheek spike
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        ctx.moveTo(-4, -9);
        ctx.lineTo(-10, -15);
        ctx.lineTo(0, -10);
        ctx.closePath();
        ctx.fill();
        // Glowing Crimson Visor Eyes
        ctx.shadowColor = '#fb7185';
        ctx.shadowBlur = 8;
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(3, -2, 5, 2.5);
        ctx.restore();

        // Sword Arm & Crimson Broadsword
        const swAngle = isSwinging ? (-1.8 + (1 - this.swingTimer / 0.34) * 3.1) : (0.35 + Math.sin(stride) * 0.25);
        ctx.save();
        ctx.translate(4, -28 + bob);
        ctx.rotate(swAngle);
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.roundRect(-2.5, 0, 5, 11, 2);
        ctx.fill();
        ctx.translate(0, 11);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(-4, 1, 8, 2.5);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(-2.5, 3);
        ctx.lineTo(2.5, 3);
        ctx.lineTo(1.5, 22);
        ctx.lineTo(0, 26);
        ctx.lineTo(-1.5, 22);
        ctx.closePath();
        ctx.fill();
        ctx.restore();

        if (isSwinging) {
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.72)';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(10, -24 + bob, 26, -1.1, 0.9);
          ctx.stroke();
        }
      } else if (this.kind === 'knight') {
        // ===== HEAVY RUIN KNIGHT (Armored Halberdier) =====
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();

        // Royal Purple Battle Cape
        const capeWave = Math.sin(time * 5.5 + this.id) * 4;
        ctx.fillStyle = isFlash ? '#ffffff' : '#581c87';
        ctx.beginPath();
        ctx.moveTo(-6, -36 + bob);
        ctx.quadraticCurveTo(-24, -26 + capeWave, -26, -6 + bob);
        ctx.lineTo(-8, -9 + bob);
        ctx.closePath();
        ctx.fill();

        // Heavy Greaves Legs
        const l1 = Math.sin(stride) * 0.48 * moveAmt;
        const l2 = -l1;
        this.drawWarriorLeg(ctx, -4, -17 + bob, l2, 16, '#1e1b4b', '#312e81');
        this.drawWarriorLeg(ctx, 4, -17 + bob, l1, 16, '#334155', '#475569');

        // Broad Obsidian & Gold Plate Torso
        ctx.fillStyle = isFlash ? '#ffffff' : '#1e293b';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(-11, -38 + bob, 22, 22, 5);
        ctx.fill();
        ctx.stroke();

        // Armored Shoulder Pauldron
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.arc(-7, -34 + bob, 6.5, 0, Math.PI * 2);
        ctx.arc(7, -34 + bob, 6.5, 0, Math.PI * 2);
        ctx.fill();

        // Plumed Greathelm
        ctx.save();
        ctx.translate(0, -45 + bob);
        // Gold crest plume
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(-6, -10, 9, 4, -0.35, 0, Math.PI * 2);
        ctx.fill();
        // Steel helmet
        ctx.fillStyle = isFlash ? '#ffffff' : '#334155';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-9, -9, 18, 17, 6);
        ctx.fill();
        ctx.stroke();
        // Glowing Amber Visor Slit
        ctx.shadowColor = '#fbbf24';
        ctx.shadowBlur = 9;
        ctx.fillStyle = '#fde047';
        ctx.fillRect(1, -2, 8, 2.8);
        ctx.restore();

        // Towering War Halberd / Battleaxe
        const hAngle = isSwinging ? (-2.0 + (1 - this.swingTimer / 0.34) * 3.2) : (-0.3 + Math.sin(stride) * 0.18);
        ctx.save();
        ctx.translate(6, -30 + bob);
        ctx.rotate(hAngle);
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-2, -10, 4, 42);
        ctx.fillStyle = '#cbd5e1';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(2, 18);
        ctx.quadraticCurveTo(16, 16, 15, 28);
        ctx.lineTo(2, 32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (isSwinging) {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(12, -26 + bob, 32, -1.2, 1.0);
          ctx.stroke();
        }
      } else {
        // ===== HOODED DARK BATTLEMAGE (Levitating Arcane Humanoid) =====
        // Floating shadow glow beneath robe
        ctx.fillStyle = 'rgba(147, 51, 234, 0.32)';
        ctx.beginPath();
        ctx.ellipse(0, -2, 12, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Flowing Layered Mystic Robe
        const hemWave = Math.sin(time * 6 + this.id) * 3;
        ctx.fillStyle = isFlash ? '#ffffff' : '#3b0764';
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-7, -33 + bob);
        ctx.lineTo(7, -33 + bob);
        ctx.lineTo(13 + hemWave * 0.4, -7 + bob);
        ctx.quadraticCurveTo(0, -2 + bob, -13 + hemWave * 0.4, -7 + bob);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Gold Mystic Scarf Trim
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(-3, -31 + bob, 6, 19);

        // Deep Shadow Hood & Glowing Violet Eyes
        ctx.save();
        ctx.translate(0, -39 + bob);
        ctx.fillStyle = isFlash ? '#ffffff' : '#4c1d95';
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        // Pointed wizard hood tip
        ctx.beginPath();
        ctx.moveTo(-4, -9);
        ctx.lineTo(-14, -5);
        ctx.lineTo(-7, 2);
        ctx.closePath();
        ctx.fill();
        // Dark face void inside hood
        ctx.fillStyle = '#090314';
        ctx.beginPath();
        ctx.arc(3, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        // Glowing violet eyes
        ctx.shadowColor = '#e879f9';
        ctx.shadowBlur = 10;
        ctx.fillStyle = '#f0abfc';
        ctx.fillRect(2, -2, 2.5, 2.5);
        ctx.fillRect(6, -2, 2.5, 2.5);
        ctx.restore();

        // Void Staff held in hand
        const staffRaise = isSwinging ? -0.45 : 0;
        ctx.save();
        ctx.translate(10, -24 + bob);
        ctx.rotate(staffRaise);
        ctx.fillStyle = '#1e1b4b';
        ctx.fillRect(-1.5, -16, 3, 32);
        ctx.shadowColor = '#c084fc';
        ctx.shadowBlur = isSwinging ? 22 : 12;
        ctx.fillStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(0, -18, isSwinging ? 7 : 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -18, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();

      // Enemy HP bar when damaged
      if (this.hp < this.maxHp) {
        const bw = 32;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(cx - bw / 2, this.y - 10, bw, 4.5);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(cx - bw / 2, this.y - 10, bw * (this.hp / this.maxHp), 4.5);
      }
    }

    drawWarriorLeg(ctx, x, y, angle, length, legColor, bootColor) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = legColor;
      ctx.beginPath();
      ctx.roundRect(-3, 0, 6, length - 4, 2.5);
      ctx.fill();
      ctx.fillStyle = bootColor;
      ctx.beginPath();
      ctx.roundRect(-3.5, length - 6, 8, 6, 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ==================== BOSS: LORD MALAKOR — FALLEN KNIGHT GUARDIAN ====================
  class ElderMossheart {
    constructor(def) {
      this.id = nextEntityId++;
      this.x = def.x;
      this.y = def.y;
      this.baseX = def.x;
      this.baseY = def.y;
      this.arenaLeft = def.arenaLeft;
      this.arenaRight = def.arenaRight;
      this.floorY = def.floorY;
      this.w = 82;
      this.h = 116;
      this.maxHp = 32;
      this.hp = this.maxHp;
      this.alive = true;
      this.active = false;
      this.phase = 1;
      this.flash = 0;
      this.state = 'hover';
      this.stateTimer = 1.6;
      this.animTime = 0;
      this.targetX = this.x;
      this.attackCycle = 0;
      this.facing = -1;
    }

    get centerX() { return this.x + this.w / 2; }
    get centerY() { return this.y + this.h / 2; }

    takeDamage(dmg, engine) {
      if (!this.alive || !this.active) return;
      this.hp = Math.max(0, this.hp - dmg);
      this.flash = 0.14;
      engine.audio.enemyHit();
      engine.camera.shake(6, 0.16);
      engine.particles.burst(this.centerX, this.centerY, 14, {
        colors: ['#fb923c', '#fde047', '#ffffff'],
        speedMin: 70,
        speedMax: 220,
        gravity: 220,
        glow: true
      });

      if (this.hp <= this.maxHp * 0.5 && this.phase === 1) {
        this.phase = 2;
        engine.showToast('LORD MALAKOR IGNITES HIS BLADE — PHASE II!');
        engine.audio.bossSlam();
        engine.camera.shake(12, 0.45);
      }

      if (this.hp <= 0) {
        this.alive = false;
        engine.onBossDefeated(this);
      }
    }

    update(dt, player, engine) {
      if (!this.alive) return;
      this.animTime += dt;
      if (this.flash > 0) this.flash -= dt;

      if (!this.active) {
        if (player.x > this.arenaLeft - 20) {
          this.active = true;
          engine.showToast('FALLEN WARLORD: LORD MALAKOR!');
          engine.audio.bossSlam();
          engine.camera.shake(8, 0.35);
        }
        return;
      }

      this.facing = player.centerX >= this.centerX ? 1 : -1;
      this.stateTimer -= dt;
      const enraged = this.phase === 2;

      if (this.state === 'hover') {
        const desiredX = Math.max(
          this.arenaLeft + 40,
          Math.min(this.arenaRight - this.w - 40, player.centerX - this.w / 2)
        );
        this.x += (desiredX - this.x) * Math.min(1, dt * (enraged ? 2.1 : 1.45));
        this.y = this.baseY + Math.sin(this.animTime * 2.4) * 16;

        if (this.stateTimer <= 0) {
          const next = this.attackCycle % 3;
          this.attackCycle++;
          if (next === 0) {
            this.state = 'telegraph_slam';
            this.stateTimer = enraged ? 0.65 : 0.85;
            this.targetX = Math.max(
              this.arenaLeft + 40,
              Math.min(this.arenaRight - this.w - 40, player.centerX - this.w / 2)
            );
          } else if (next === 1) {
            this.state = 'boulders';
            this.stateTimer = 1.3;
            this.spawnBoulders(engine, enraged ? 5 : 3);
          } else {
            this.state = 'charge';
            this.stateTimer = 1.45;
            this.chargeDir = player.centerX < this.centerX ? -1 : 1;
          }
        }
      } else if (this.state === 'telegraph_slam') {
        this.x += (this.targetX - this.x) * Math.min(1, dt * 6);
        this.y -= 55 * dt;
        if (this.stateTimer <= 0) {
          this.state = 'slam';
          this.stateTimer = 0.85;
        }
      } else if (this.state === 'slam') {
        const groundTop = this.floorY - this.h;
        if (this.y < groundTop) {
          this.y = Math.min(groundTop, this.y + 1050 * dt);
          if (this.y >= groundTop) {
            engine.audio.bossSlam();
            engine.camera.shake(12, 0.35);
            engine.particles.burst(this.centerX, this.floorY, 24, {
              colors: ['#fb923c', '#94a3b8', '#fde047'],
              speedMin: 80,
              speedMax: 260,
              angleMin: Math.PI,
              angleMax: Math.PI * 2,
              gravity: 340
            });
            const spd = enraged ? 270 : 210;
            engine.projectiles.push(
              { x: this.centerX - 24, y: this.floorY - 16, vx: -spd, vy: 0, r: 14, life: 2.8, color: '#fb923c' },
              { x: this.centerX + 24, y: this.floorY - 16, vx: spd, vy: 0, r: 14, life: 2.8, color: '#fb923c' }
            );
          }
        }
        if (this.stateTimer <= 0) {
          this.state = 'vulnerable';
          this.stateTimer = enraged ? 1.3 : 1.8;
        }
      } else if (this.state === 'boulders') {
        this.y = this.baseY - 20 + Math.sin(this.animTime * 8) * 6;
        if (this.stateTimer <= 0) {
          this.state = 'hover';
          this.stateTimer = enraged ? 1.1 : 1.5;
        }
      } else if (this.state === 'charge') {
        this.facing = this.chargeDir;
        const targetY = this.floorY - this.h - 4;
        this.y += (targetY - this.y) * Math.min(1, dt * 6);
        this.x += this.chargeDir * (enraged ? 285 : 220) * dt;
        if (this.x < this.arenaLeft + 24) {
          this.x = this.arenaLeft + 24;
          this.chargeDir = 1;
        }
        if (this.x > this.arenaRight - this.w - 24) {
          this.x = this.arenaRight - this.w - 24;
          this.chargeDir = -1;
        }
        if (this.stateTimer <= 0) {
          this.state = 'vulnerable';
          this.stateTimer = enraged ? 1.25 : 1.65;
        }
      } else if (this.state === 'vulnerable') {
        const lowY = this.floorY - this.h;
        this.y += (lowY - this.y) * Math.min(1, dt * 5);
        if (this.stateTimer <= 0) {
          this.state = 'hover';
          this.stateTimer = enraged ? 1.1 : 1.5;
        }
      }
    }

    spawnBoulders(engine, count) {
      engine.audio.switchTrigger();
      const span = this.arenaRight - this.arenaLeft - 120;
      for (let i = 0; i < count; i++) {
        const bx = this.arenaLeft + 60 + ((i + 0.5) / count) * span + (Math.random() - 0.5) * 45;
        engine.projectiles.push({
          x: bx,
          y: this.floorY - 460 - i * 40,
          vx: 0,
          vy: 250 + i * 20,
          r: 16,
          life: 3.6,
          color: '#fbbf24'
        });
      }
    }

    render(ctx, time) {
      if (!this.alive) return;
      const cx = this.centerX;
      const bottomY = this.y + this.h;
      const isFlash = this.flash > 0;
      const accent = this.phase === 2 ? '#fb7185' : '#fb923c';

      ctx.save();

      // Telegraph danger beam on floor during slam
      if (this.state === 'telegraph_slam') {
        ctx.fillStyle = 'rgba(251, 113, 133, 0.24)';
        ctx.fillRect(this.x - 10, this.y + this.h, this.w + 20, this.floorY - (this.y + this.h));
      }

      ctx.translate(cx, bottomY);
      ctx.scale(this.facing, 1);

      // Billowing Tattered War Cloak
      const capeWave = Math.sin(time * 5) * 10;
      ctx.fillStyle = isFlash ? '#ffffff' : '#450a0a';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -84);
      ctx.quadraticCurveTo(-56, -60 + capeWave, -64, -8);
      ctx.lineTo(-22, -16);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Heavy Armored Legs
      const kneel = this.state === 'vulnerable' ? 10 : 0;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-20, -36 + kneel, 14, 36 - kneel, 5);
      ctx.roundRect(6, -36 + kneel, 14, 36 - kneel, 5);
      ctx.fill();
      ctx.stroke();

      // Imposing Obsidian & Molten-Gold Breastplate
      ctx.fillStyle = isFlash ? '#ffffff' : '#1e293b';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.roundRect(-25, -86 + kneel, 50, 52, 10);
      ctx.fill();
      ctx.stroke();

      // Spiked Shoulder Pauldrons
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(-26, -78 + kneel, 13, 0, Math.PI * 2);
      ctx.arc(26, -78 + kneel, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Glowing Chest Rune Core
      const coreColor = this.state === 'vulnerable' ? '#fde047' : accent;
      ctx.shadowColor = coreColor;
      ctx.shadowBlur = 18;
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.moveTo(0, -76 + kneel);
      ctx.lineTo(10, -61 + kneel);
      ctx.lineTo(0, -46 + kneel);
      ctx.lineTo(-10, -61 + kneel);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      // Horned Dread Knight Crown & Helm
      ctx.save();
      ctx.translate(0, -98 + kneel);
      ctx.fillStyle = isFlash ? '#ffffff' : '#0f172a';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-14, -14, 28, 26, 8);
      ctx.fill();
      ctx.stroke();
      // Twin Horns
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(-24, -26);
      ctx.lineTo(-5, -14);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(12, -10);
      ctx.lineTo(24, -26);
      ctx.lineTo(5, -14);
      ctx.closePath();
      ctx.fill();
      // Glowing Visor Eyes
      ctx.shadowColor = '#fde047';
      ctx.shadowBlur = 12;
      ctx.fillStyle = this.phase === 2 ? '#fda4af' : '#fde047';
      ctx.fillRect(0, -3, 12, 4);
      ctx.restore();

      // Colossal Flaming Runeblade Greatsword
      let swordRot = -0.35 + Math.sin(time * 3) * 0.1;
      if (this.state === 'telegraph_slam' || this.state === 'boulders') swordRot = -2.35;
      else if (this.state === 'slam') swordRot = 0.9;
      else if (this.state === 'charge') swordRot = 0.05;
      else if (this.state === 'vulnerable') swordRot = 1.1;

      ctx.save();
      ctx.translate(22, -68 + kneel);
      ctx.rotate(swordRot);
      // Crossguard & Hilt
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-4, -10, 8, 22);
      ctx.fillRect(-14, 8, 28, 5);
      // Massive Glowing Blade
      ctx.shadowColor = accent;
      ctx.shadowBlur = 22;
      const bladeGrad = ctx.createLinearGradient(0, 12, 0, 82);
      bladeGrad.addColorStop(0, '#fff7ed');
      bladeGrad.addColorStop(0.5, accent);
      bladeGrad.addColorStop(1, '#fde047');
      ctx.fillStyle = bladeGrad;
      ctx.beginPath();
      ctx.moveTo(-7, 12);
      ctx.lineTo(7, 12);
      ctx.lineTo(5, 72);
      ctx.lineTo(0, 86);
      ctx.lineTo(-5, 72);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }
  }

  window.VerdantGame.Entities = {
    rectsOverlap,
    MovingPlatform,
    CrumblingPlatform,
    BounceMushroom,
    ClimateDoor,
    WeaponPickup,
    CrystalSwitch,
    RuneGate,
    BreakableWall,
    TreasureChest,
    CheckpointShrine,
    ExitPortal,
    Collectible,
    Enemy,
    ElderMossheart
  };
})();
