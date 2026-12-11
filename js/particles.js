(function () {
  window.VerdantGame = window.VerdantGame || {};

  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.texts = [];
      this.afterimages = [];
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.texts.length = 0;
      this.afterimages.length = 0;
    }

    burst(x, y, count, opts = {}) {
      const {
        color = '#7be8b8',
        colors = null,
        speedMin = 40,
        speedMax = 180,
        angleMin = 0,
        angleMax = Math.PI * 2,
        sizeMin = 2.5,
        sizeMax = 6,
        lifeMin = 0.28,
        lifeMax = 0.65,
        gravity = 320,
        glow = false,
        shape = 'circle'
      } = opts;

      for (let i = 0; i < count; i++) {
        const angle = angleMin + Math.random() * (angleMax - angleMin);
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        const life = lifeMin + Math.random() * (lifeMax - lifeMin);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          life,
          maxLife: life,
          gravity,
          color: colors ? colors[Math.floor(Math.random() * colors.length)] : color,
          glow,
          shape,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8
        });
      }
    }

    ring(x, y, maxRadius = 46, color = '#5eead4', lineWidth = 4, life = 0.32, flat = false) {
      this.rings.push({
        x,
        y,
        r: 6,
        maxRadius,
        color,
        lineWidth,
        life,
        maxLife: life,
        flat
      });
    }

    floatingText(x, y, text, color = '#ffe59e', size = 16) {
      this.texts.push({
        x,
        y,
        vy: -52,
        text,
        color,
        size,
        life: 1.05,
        maxLife: 1.05
      });
    }

    afterimage(x, y, facing, color = 'rgba(94, 234, 212, 0.52)') {
      this.afterimages.push({
        x,
        y,
        facing,
        color,
        life: 0.22,
        maxLife: 0.22
      });
    }

    update(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.98;
        p.rot += p.vrot * dt;
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
          continue;
        }
        const t = 1 - r.life / r.maxLife;
        r.r = 6 + (r.maxRadius - 6) * (1 - Math.pow(1 - t, 3));
      }

      for (let i = this.texts.length - 1; i >= 0; i--) {
        const t = this.texts[i];
        t.life -= dt;
        if (t.life <= 0) {
          this.texts.splice(i, 1);
          continue;
        }
        t.y += t.vy * dt;
        t.vy *= 0.95;
      }

      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        const a = this.afterimages[i];
        a.life -= dt;
        if (a.life <= 0) this.afterimages.splice(i, 1);
      }
    }

    render(ctx) {
      // Dash afterimages
      for (const a of this.afterimages) {
        const alpha = (a.life / a.maxLife) * 0.55;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(a.x, a.y);
        ctx.scale(a.facing, 1);
        ctx.fillStyle = a.color;
        ctx.beginPath();
        ctx.ellipse(0, -18, 12, 18, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(2, -39, 9, 0, Math.PI * 2);
        ctx.fill();
        // Flowing cloak silhouette
        ctx.beginPath();
        ctx.moveTo(-4, -30);
        ctx.quadraticCurveTo(-26, -24, -34, -8);
        ctx.lineTo(-10, -10);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Shockwave & air-kick rings
      for (const r of this.rings) {
        const alpha = r.life / r.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth * alpha;
        ctx.beginPath();
        if (r.flat) {
          ctx.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.restore();
      }

      // Particles
      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
        }
        ctx.fillStyle = p.color;
        if (p.shape === 'leaf') {
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size * 1.4, p.size * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === 'diamond') {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.75, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.75, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'square') {
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Floating texts
      for (const t of this.texts) {
        const alpha = Math.min(1, (t.life / t.maxLife) * 1.6);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `800 ${t.size}px 'Segoe UI', system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(5, 18, 16, 0.85)';
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
        ctx.restore();
      }
    }
  }

  window.VerdantGame.ParticleSystem = ParticleSystem;
})();
