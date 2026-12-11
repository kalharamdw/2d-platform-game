(function () {
  window.VerdantGame = window.VerdantGame || {};

  const BIOMES = {
    emerald_glade: {
      uiTheme: 'emerald',
      climateLabel: '☀ Enchanted Forest',
      weather: 'sunlit',
      customFile: 'assets/backgrounds/bg_emerald.jpg',
      photoTint: 'rgba(6, 24, 18, 0.24)',
      skyStops: ['#0d2e3d', '#1c5a63', '#49987d', '#c7e8b3', '#fae4a8'],
      sunPos: [0.74, 0.24],
      sunColor: '#fff8d6',
      sunHalo: 'rgba(255, 232, 152, 0.45)',
      farMountain: '#205259',
      farSnow: '#9cd8c8',
      midMountain: '#164242',
      citadelColor: '#133838',
      citadelLit: '#fde68a',
      forestFar: '#103630',
      forestNear: '#092420',
      waterColor: 'rgba(134, 239, 172, 0.28)',
      fogColor: 'rgba(195, 240, 200, 0.22)',
      rayColor: 'rgba(255, 246, 198, 0.085)',
      moteColor: '#fef08a',
      leafColors: ['#86efac', '#34d399', '#fde68a', '#bbf7d0'],
      hasStars: false,
      hasAurora: false,
      hasBirds: true,
      hasLava: false
    },
    twilight_ruins: {
      uiTheme: 'twilight',
      climateLabel: '⛈ Twilight Castle',
      weather: 'rain',
      customFile: 'assets/backgrounds/bg_twilight.jpg',
      photoTint: 'rgba(8, 16, 38, 0.26)',
      skyStops: ['#070b1a', '#111b3b', '#1e3263', '#2e5178', '#426b85'],
      sunPos: [0.76, 0.2],
      sunColor: '#e0f2fe',
      sunHalo: 'rgba(96, 165, 250, 0.34)',
      farMountain: '#132042',
      farSnow: '#3c5a8a',
      midMountain: '#0e1933',
      citadelColor: '#0b1429',
      citadelLit: '#fbbf24',
      forestFar: '#0a162b',
      forestNear: '#060e1c',
      waterColor: 'rgba(96, 165, 250, 0.22)',
      fogColor: 'rgba(96, 165, 250, 0.16)',
      rayColor: 'rgba(147, 197, 253, 0.055)',
      moteColor: '#7dd3fc',
      leafColors: ['#60a5fa', '#38bdf8', '#a5b4fc'],
      hasStars: true,
      hasAurora: false,
      hasBirds: false,
      hasLava: false
    },
    moonlit_sanctum: {
      uiTheme: 'sanctum',
      climateLabel: '❄ Aurora Sanctum',
      weather: 'snow',
      customFile: 'assets/backgrounds/bg_sanctum.jpg',
      photoTint: 'rgba(6, 18, 30, 0.22)',
      skyStops: ['#050914', '#091a30', '#10324a', '#1d5669', '#387e8a'],
      sunPos: [0.72, 0.21],
      sunColor: '#ecfeff',
      sunHalo: 'rgba(103, 232, 249, 0.38)',
      farMountain: '#122940',
      farSnow: '#bae6fd',
      midMountain: '#0d2236',
      citadelColor: '#0b1c2e',
      citadelLit: '#67e8f9',
      forestFar: '#0a1e2e',
      forestNear: '#06131f',
      waterColor: 'rgba(165, 243, 252, 0.25)',
      fogColor: 'rgba(186, 230, 253, 0.17)',
      rayColor: 'rgba(165, 243, 252, 0.075)',
      moteColor: '#a5f3fc',
      leafColors: ['#e0f2fe', '#a5f3fc', '#c4b5fd'],
      hasStars: true,
      hasAurora: true,
      hasBirds: false,
      hasLava: false
    },
    ember_ruins: {
      uiTheme: 'ember',
      climateLabel: '🔥 Ember Volcano',
      weather: 'embers',
      customFile: 'assets/backgrounds/bg_ember.jpg',
      photoTint: 'rgba(22, 6, 8, 0.28)',
      skyStops: ['#140508', '#330c10', '#691815', '#a63317', '#e06722'],
      sunPos: [0.7, 0.28],
      sunColor: '#fef08a',
      sunHalo: 'rgba(251, 146, 60, 0.5)',
      farMountain: '#2e0f12',
      farSnow: '#f97316',
      midMountain: '#220b0e',
      citadelColor: '#1a080b',
      citadelLit: '#fb923c',
      forestFar: '#1b090c',
      forestNear: '#100406',
      waterColor: 'rgba(251, 146, 60, 0.35)',
      fogColor: 'rgba(251, 146, 60, 0.2)',
      rayColor: 'rgba(253, 186, 116, 0.09)',
      moteColor: '#fb923c',
      leafColors: ['#fb923c', '#facc15', '#f87171', '#fde047'],
      hasStars: false,
      hasAurora: false,
      hasBirds: false,
      hasLava: true
    }
  };

  // Deterministic pseudo-random helper for rich organic brushstrokes
  function seeded(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function fbm1D(x, seed) {
    return (
      Math.sin(x * 0.8 + seed) * 0.5 +
      Math.sin(x * 1.9 + seed * 2.1) * 0.26 +
      Math.sin(x * 4.1 + seed * 3.7) * 0.14 +
      Math.sin(x * 8.3 + seed * 5.3) * 0.07
    );
  }

  class ParallaxBackground {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.biomeKey = 'emerald_glade';
      this.customImages = {}; // biomeKey -> HTMLImageElement (auto-loaded or user-uploaded)
      this.globalCustomImage = null; // user-picked image via file button
      this.bakedLayers = {}; // Pre-rendered painterly parallax canvases per biome

      this.stars = [];
      this.clouds = [];
      this.motes = [];
      this.leaves = [];
      this.rain = [];
      this.snow = [];
      this.embers = [];
      this.birds = [];
      this.lightningFlash = 0;
      this.lightningBolt = null;
      this.lightningTimer = 3.2;
      this.transitionFlash = 0;

      this.seedAssets();
      this.tryLoadOptionalDiskImages();
      this.bakeBiome(this.biomeKey);
    }

    getBiomeMeta(key) {
      return BIOMES[key || this.biomeKey] || BIOMES.emerald_glade;
    }

    setBiome(key, cinematic = false) {
      const next = BIOMES[key] ? key : 'emerald_glade';
      if (cinematic && next !== this.biomeKey) {
        this.transitionFlash = 0.85;
      }
      this.biomeKey = next;
      if (!this.bakedLayers[next]) this.bakeBiome(next);
    }

    setUserCustomImage(img) {
      this.globalCustomImage = img;
      this.transitionFlash = 0.65;
    }

    clearUserCustomImage() {
      this.globalCustomImage = null;
      this.transitionFlash = 0.45;
    }

    tryLoadOptionalDiskImages() {
      for (const [key, b] of Object.entries(BIOMES)) {
        if (!b.customFile) continue;
        const img = new Image();
        img.onload = () => {
          this.customImages[key] = img;
        };
        img.onerror = () => {};
        img.src = b.customFile;
      }
    }

    seedAssets() {
      for (let i = 0; i < 95; i++) {
        this.stars.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height * 0.52,
          r: 0.7 + Math.random() * 1.8,
          phase: Math.random() * Math.PI * 2,
          speed: 1.5 + Math.random() * 2.5
        });
      }
      for (let i = 0; i < 9; i++) {
        this.clouds.push({
          x: i * 195 + Math.random() * 100,
          y: 45 + Math.random() * 145,
          w: 165 + Math.random() * 175,
          h: 26 + Math.random() * 24,
          speed: 5 + Math.random() * 10
        });
      }
      for (let i = 0; i < 40; i++) {
        this.motes.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 1.4 + Math.random() * 2.6,
          phase: Math.random() * Math.PI * 2,
          vy: -6 - Math.random() * 13,
          vx: (Math.random() - 0.5) * 14
        });
      }
      for (let i = 0; i < 18; i++) {
        this.leaves.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: -16 - Math.random() * 20,
          vy: 13 + Math.random() * 17,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 2.4,
          size: 4 + Math.random() * 4,
          colorIdx: i % 4
        });
      }
      for (let i = 0; i < 120; i++) {
        this.rain.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          len: 14 + Math.random() * 18,
          speed: 490 + Math.random() * 220
        });
      }
      for (let i = 0; i < 85; i++) {
        this.snow.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 1.5 + Math.random() * 3.2,
          speed: 34 + Math.random() * 46,
          phase: Math.random() * Math.PI * 2
        });
      }
      for (let i = 0; i < 70; i++) {
        this.embers.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 1.5 + Math.random() * 2.7,
          vy: -42 - Math.random() * 72,
          vx: -18 + Math.random() * 36,
          phase: Math.random() * Math.PI * 2
        });
      }
      for (let i = 0; i < 6; i++) {
        this.birds.push({
          x: Math.random() * this.width,
          y: 90 + Math.random() * 140,
          speed: 24 + Math.random() * 18,
          wingPhase: Math.random() * Math.PI * 2,
          scale: 0.7 + Math.random() * 0.45
        });
      }
    }

    // ==================== PRE-RENDERED PAINTERLY PANORAMA LAYERS ====================
    bakeBiome(key) {
      const b = BIOMES[key];
      const tileW = 1600;
      const H = this.height;

      // Layer A: Distant Shaded Alpine Mountain Range + Snow Ridges / Lava Veins
      const farCanvas = document.createElement('canvas');
      farCanvas.width = tileW;
      farCanvas.height = H;
      const fctx = farCanvas.getContext('2d');
      this.paintAlpineRange(fctx, tileW, H, b);

      // Layer B: Midground Cliffside Ancient Citadel / Gothic Bridges + Waterfalls
      const midCanvas = document.createElement('canvas');
      midCanvas.width = tileW;
      midCanvas.height = H;
      const mctx = midCanvas.getContext('2d');
      this.paintCitadelAndCliffs(mctx, tileW, H, b, key);

      // Layer C: Painterly Organic Ancient Woods (gnarled trunks + brushstroke foliage)
      const foreCanvas = document.createElement('canvas');
      foreCanvas.width = tileW;
      foreCanvas.height = H;
      const tctx = foreCanvas.getContext('2d');
      this.paintOrganicForest(tctx, tileW, H, b, key);

      this.bakedLayers[key] = { tileW, farCanvas, midCanvas, foreCanvas };
    }

    paintAlpineRange(ctx, W, H, b) {
      // Smooth periodic mountain silhouette using harmonics of 2*PI so it tiles seamlessly!
      const peaks = [];
      const steps = 160;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * Math.PI * 2;
        const h =
          Math.sin(u * 2 + 0.6) * 65 +
          Math.sin(u * 5 + 1.9) * 42 +
          Math.cos(u * 9 + 0.4) * 18 +
          Math.sin(u * 15 + 2.7) * 8;
        peaks.push({ x: (i / steps) * W, y: H * 0.56 - Math.abs(h) - 25 });
      }

      // Main mountain body gradient
      const mGrad = ctx.createLinearGradient(0, H * 0.25, 0, H);
      mGrad.addColorStop(0, b.farMountain);
      mGrad.addColorStop(0.75, b.midMountain);
      mGrad.addColorStop(1, b.forestFar);
      ctx.fillStyle = mGrad;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (const p of peaks) ctx.lineTo(p.x, p.y);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Sunlit / Snow-capped ridge facets on mountain slopes
      ctx.save();
      ctx.globalAlpha = b.hasLava ? 0.45 : 0.34;
      for (let i = 2; i < peaks.length - 2; i++) {
        if (peaks[i].y < peaks[i - 1].y && peaks[i].y <= peaks[i + 1].y) {
          // Local summit -> paint sunlit/snowy right ridge + dark shadow left ridge
          const p = peaks[i];
          ctx.fillStyle = b.farSnow;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 56, p.y + 88);
          ctx.lineTo(p.x + 12, p.y + 72);
          ctx.lineTo(p.x - 10, p.y + 38);
          ctx.closePath();
          ctx.fill();

          if (b.hasLava) {
            // Glowing molten lava fissure snaking down volcanic ridge
            ctx.strokeStyle = '#fb923c';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y + 18);
            ctx.bezierCurveTo(p.x + 14, p.y + 65, p.x - 18, p.y + 120, p.x + 22, H * 0.85);
            ctx.stroke();
          }
        }
      }
      ctx.restore();
    }

    paintCitadelAndCliffs(ctx, W, H, b, key) {
      // Rolling shadowed cliff plateau
      ctx.fillStyle = b.midMountain;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 20) {
        const u = (x / W) * Math.PI * 2;
        const y = H * 0.67 + Math.sin(u * 3 + 1.1) * 34 + Math.cos(u * 7) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // 3 Distinct Grand Landmarks spaced cleanly across the 1600px seamless panorama
      const landmarks = [230, 790, 1320];
      landmarks.forEach((lx, idx) => {
        const baseY = H * 0.64;
        ctx.save();
        ctx.fillStyle = b.citadelColor;

        if (idx === 0) {
          // Cliffside Fairy-Tale / Gothic Citadel Spires
          ctx.fillRect(lx - 45, baseY - 125, 26, 150);
          ctx.fillRect(lx - 14, baseY - 165, 34, 190);
          ctx.fillRect(lx + 24, baseY - 108, 24, 130);
          // Pointed spires
          const spires = [
            [lx - 32, baseY - 178, 17, 54],
            [lx + 3, baseY - 232, 23, 68],
            [lx + 36, baseY - 152, 16, 46]
          ];
          for (const [sx, sy, sw, sh] of spires) {
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + sw, sy + sh);
            ctx.lineTo(sx - sw, sy + sh);
            ctx.closePath();
            ctx.fill();
          }
          // Warm glowing citadel windows
          ctx.fillStyle = b.citadelLit;
          ctx.globalAlpha = 0.78;
          for (let wy = baseY - 145; wy < baseY - 40; wy += 24) {
            ctx.fillRect(lx - 4, wy, 5, 10);
            ctx.fillRect(lx + 6, wy, 5, 10);
          }
          ctx.fillRect(lx - 35, baseY - 105, 5, 9);
          ctx.fillRect(lx + 33, baseY - 88, 5, 9);
        } else if (idx === 1) {
          // Sweeping Ruined Stone Aqueduct Bridge with Arches & Cascading Waterfall
          const bridgeY = baseY - 76;
          ctx.fillRect(lx - 150, bridgeY, 300, 18);
          for (let px = lx - 140; px <= lx + 120; px += 65) {
            ctx.fillRect(px, bridgeY + 14, 24, H - bridgeY);
            // Arch curve between pillars
            ctx.beginPath();
            ctx.moveTo(px + 24, bridgeY + 18);
            ctx.quadraticCurveTo(px + 44, bridgeY + 18, px + 44, bridgeY + 42);
            ctx.lineTo(px + 24, bridgeY + 42);
            ctx.closePath();
            ctx.fill();
          }
          // Glowing waterfall / lavafall cascading through center arch
          const fallGrad = ctx.createLinearGradient(0, bridgeY + 18, 0, H);
          fallGrad.addColorStop(0, b.waterColor);
          fallGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = fallGrad;
          ctx.fillRect(lx - 12, bridgeY + 18, 34, H - bridgeY);
        } else {
          // Ancient Ruined Temple Sanctuary & Floating Monolith
          ctx.fillRect(lx - 64, baseY - 14, 128, 30);
          for (let c = -52; c <= 52; c += 26) {
            const colH = 74 + (c === 0 ? 18 : 0);
            ctx.fillRect(lx + c - 6, baseY - 14 - colH, 12, colH);
          }
          // Broken roof pediment
          ctx.beginPath();
          ctx.moveTo(lx - 72, baseY - 90);
          ctx.lineTo(lx - 4, baseY - 128);
          ctx.lineTo(lx + 68, baseY - 86);
          ctx.lineTo(lx + 68, baseY - 76);
          ctx.lineTo(lx - 72, baseY - 76);
          ctx.closePath();
          ctx.fill();

          // Glowing sanctuary beacon gem
          ctx.fillStyle = b.citadelLit;
          ctx.globalAlpha = 0.72;
          ctx.beginPath();
          ctx.arc(lx, baseY - 68, 7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
    }

    paintOrganicForest(ctx, W, H, b, key) {
      // Soft rolling valley floor silhouette
      ctx.fillStyle = b.forestNear;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 20) {
        const u = (x / W) * Math.PI * 2;
        ctx.lineTo(x, H - 72 + Math.sin(u * 4) * 14);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();

      // Paint organic multi-branched conifers & gnarled ancient fantasy trees
      const treeCount = 26;
      for (let i = 0; i < treeCount; i++) {
        const x = (i / treeCount) * W + (seeded(i * 3.1) - 0.5) * 32;
        const isBack = i % 2 === 0;
        const h = (isBack ? 175 : 135) + seeded(i * 7.3) * 85;
        ctx.fillStyle = isBack ? b.forestFar : b.forestNear;

        if (key === 'moonlit_sanctum' || key === 'twilight_ruins') {
          // Layered painterly alpine pines with jagged feathered boughs
          const base = H - 55;
          const top = base - h;
          ctx.beginPath();
          ctx.moveTo(x, top);
          const tiers = 6;
          for (let t = 1; t <= tiers; t++) {
            const frac = t / tiers;
            const ty = top + frac * h;
            const spread = 14 + frac * 42;
            ctx.lineTo(x + spread, ty - 6);
            ctx.lineTo(x + spread * 0.45, ty + 2);
          }
          ctx.lineTo(x + 8, base + 20);
          ctx.lineTo(x - 8, base + 20);
          for (let t = tiers; t >= 1; t--) {
            const frac = t / tiers;
            const ty = top + frac * h;
            const spread = 14 + frac * 42;
            ctx.lineTo(x - spread * 0.45, ty + 2);
            ctx.lineTo(x - spread, ty - 6);
          }
          ctx.closePath();
          ctx.fill();
        } else {
          // Gnarled ancient fantasy oak/willow with curved trunk + organic brushstroke foliage
          const base = H - 55;
          const top = base - h;
          const lean = (seeded(i * 4.7) - 0.5) * 28;

          ctx.strokeStyle = isBack ? b.forestFar : b.forestNear;
          ctx.lineWidth = isBack ? 10 : 14;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x, base + 20);
          ctx.quadraticCurveTo(x + lean * 0.5, base - h * 0.5, x + lean, top + 34);
          ctx.stroke();

          // Spreading branches
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(x + lean * 0.7, top + 64);
          ctx.lineTo(x + lean - 34, top + 32);
          ctx.moveTo(x + lean * 0.7, top + 58);
          ctx.lineTo(x + lean + 38, top + 28);
          ctx.stroke();

          // Organic irregular brushstroke foliage canopy
          for (let k = 0; k < 14; k++) {
            const ang = (k / 14) * Math.PI * 2;
            const dist = 16 + seeded(i * 19 + k) * 34;
            const rx = 20 + seeded(i * 13 + k) * 20;
            const ry = 11 + seeded(i * 17 + k) * 10;
            ctx.beginPath();
            ctx.ellipse(
              x + lean + Math.cos(ang) * dist,
              top + 28 + Math.sin(ang) * dist * 0.52,
              rx,
              ry,
              (seeded(k * 9) - 0.5) * 0.6,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }

          // Hanging willow moss strands in Emerald Glade
          if (key === 'emerald_glade' && !isBack) {
            ctx.strokeStyle = 'rgba(52, 211, 153, 0.22)';
            ctx.lineWidth = 2;
            for (let v = -28; v <= 28; v += 14) {
              const vLen = 28 + seeded(i * 23 + v) * 44;
              ctx.beginPath();
              ctx.moveTo(x + lean + v, top + 38);
              ctx.lineTo(x + lean + v + 3, top + 38 + vLen);
              ctx.stroke();
            }
          }
        }
      }
    }

    update(dt) {
      const b = BIOMES[this.biomeKey];
      if (this.transitionFlash > 0) {
        this.transitionFlash = Math.max(0, this.transitionFlash - dt * 1.4);
      }

      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x - c.w > this.width + 60) c.x = -c.w - 40;
      }
      for (const m of this.motes) {
        m.phase += dt * 2.1;
        m.x += (m.vx + Math.sin(m.phase) * 8) * dt;
        m.y += m.vy * dt;
        if (m.y < -10) { m.y = this.height + 10; m.x = Math.random() * this.width; }
        if (m.x < -10) m.x = this.width + 10;
        if (m.x > this.width + 10) m.x = -10;
      }
      for (const l of this.leaves) {
        l.rot += l.vrot * dt;
        l.x += (l.vx + Math.sin(l.rot) * 14) * dt;
        l.y += l.vy * dt;
        if (l.y > this.height + 20 || l.x < -20) {
          l.x = Math.random() * (this.width + 200);
          l.y = -16;
        }
      }
      for (const bd of this.birds) {
        bd.wingPhase += dt * 6.5;
        bd.x += bd.speed * dt;
        bd.y += Math.sin(bd.wingPhase * 0.4) * 8 * dt;
        if (bd.x > this.width + 40) {
          bd.x = -40;
          bd.y = 85 + Math.random() * 145;
        }
      }

      if (b.weather === 'rain') {
        for (const r of this.rain) {
          r.x -= r.speed * 0.24 * dt;
          r.y += r.speed * dt;
          if (r.y > this.height + 20 || r.x < -20) {
            r.x = Math.random() * (this.width + 180);
            r.y = -20;
          }
        }
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningFlash = 0.65;
          this.lightningTimer = 4.2 + Math.random() * 5.2;
          // Generate forked lightning bolt path
          const bx = this.width * (0.15 + Math.random() * 0.7);
          const pts = [{ x: bx, y: 0 }];
          let curX = bx;
          for (let y = 40; y < this.height * 0.58; y += 38) {
            curX += (Math.random() - 0.5) * 46;
            pts.push({ x: curX, y });
          }
          this.lightningBolt = pts;
        }
        if (this.lightningFlash > 0) {
          this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.6);
        }
      } else if (b.weather === 'snow') {
        for (const s of this.snow) {
          s.phase += dt * 1.8;
          s.x += (Math.sin(s.phase) * 26 - 14) * dt;
          s.y += s.speed * dt;
          if (s.y > this.height + 10) { s.y = -10; s.x = Math.random() * this.width; }
          if (s.x < -10) s.x = this.width + 10;
        }
      } else if (b.weather === 'embers') {
        for (const e of this.embers) {
          e.phase += dt * 3;
          e.x += (e.vx + Math.sin(e.phase) * 24) * dt;
          e.y += e.vy * dt;
          if (e.y < -10) { e.y = this.height + 12; e.x = Math.random() * this.width; }
          if (e.x < -10) e.x = this.width + 10;
          if (e.x > this.width + 10) e.x = -10;
        }
      }
    }

    drawTiledCanvas(ctx, layerCanvas, scrollX) {
      const tw = layerCanvas.width;
      const offset = ((scrollX % tw) + tw) % tw;
      ctx.drawImage(layerCanvas, -offset, 0);
      if (tw - offset < this.width) {
        ctx.drawImage(layerCanvas, tw - offset, 0);
      }
    }

    render(ctx, camX, camY, time) {
      const b = BIOMES[this.biomeKey];
      const W = this.width;
      const H = this.height;

      // Draw real scenic background photo (or user-uploaded custom BG) with seamless mirrored parallax!
      const customImg = this.globalCustomImage || this.customImages[this.biomeKey];
      if (customImg && customImg.complete && customImg.naturalWidth > 0) {
        const scale = Math.max(H / customImg.naturalHeight, (W * 1.18) / customImg.naturalWidth);
        const dw = Math.ceil(customImg.naturalWidth * scale);
        const dh = Math.ceil(customImg.naturalHeight * scale);
        const dy = Math.round((H - dh) * 0.5);
        const scroll = camX * 0.16;
        const cycle = dw * 2;
        const offset = ((scroll % cycle) + cycle) % cycle;

        // Draw seamless mirrored horizontal strip (normal -> flipped -> normal) so there is zero hard seam
        const startX = -offset;
        for (let tileIdx = 0; tileIdx < 3; tileIdx++) {
          const tx = startX + tileIdx * dw;
          if (tx > W || tx + dw < 0) continue;
          ctx.save();
          if (tileIdx % 2 === 1) {
            ctx.translate(tx + dw, dy);
            ctx.scale(-1, 1);
            ctx.drawImage(customImg, 0, 0, dw, dh);
          } else {
            ctx.drawImage(customImg, tx, dy, dw, dh);
          }
          ctx.restore();
        }

        // Subtle atmospheric climate veil & soft lower gradient so platforms/hero pop cleanly
        ctx.fillStyle = b.photoTint || b.fogColor;
        ctx.fillRect(0, 0, W, H);
        const legibility = ctx.createLinearGradient(0, 0, 0, H);
        legibility.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
        legibility.addColorStop(0.6, 'rgba(0, 0, 0, 0.04)');
        legibility.addColorStop(1, 'rgba(0, 0, 0, 0.34)');
        ctx.fillStyle = legibility;
        ctx.fillRect(0, 0, W, H);

        // Forked lightning flash overlay on Twilight Castle storm photo
        if (b.weather === 'rain' && this.lightningFlash > 0.2 && this.lightningBolt) {
          ctx.save();
          ctx.strokeStyle = `rgba(224, 242, 254, ${this.lightningFlash})`;
          ctx.shadowColor = '#60a5fa';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          this.lightningBolt.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();
          ctx.restore();
        }
      } else {
        // 1. Multi-stop Painterly Sky Gradient
        const sky = ctx.createLinearGradient(0, 0, 0, H);
        b.skyStops.forEach((col, i) => sky.addColorStop(i / (b.skyStops.length - 1), col));
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        // 2. Twinkling Stars & Aurora Borealis
        if (b.hasStars) {
          for (const s of this.stars) {
            const twinkle = 0.45 + 0.55 * Math.sin(time * s.speed + s.phase);
            ctx.fillStyle = `rgba(235, 252, 255, ${twinkle * 0.85})`;
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        if (b.hasAurora) {
          ctx.save();
          for (let band = 0; band < 3; band++) {
            const grad = ctx.createLinearGradient(0, 35 + band * 40, W, 200 + band * 30);
            grad.addColorStop(0, 'rgba(103, 232, 249, 0)');
            grad.addColorStop(0.3, 'rgba(52, 211, 153, 0.2)');
            grad.addColorStop(0.62, 'rgba(167, 139, 250, 0.18)');
            grad.addColorStop(1, 'rgba(165, 243, 252, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, 115 + band * 24);
            for (let x = 0; x <= W; x += 56) {
              const y = 88 + band * 26 + Math.sin(x * 0.005 + time * 0.65 + band) * 34;
              ctx.lineTo(x, y);
            }
            ctx.lineTo(W, 250 + band * 18);
            ctx.lineTo(0, 250 + band * 18);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }

        // 3. Celestial Body (Sun / Crescent Moon / Rune Moon)
        const cx = W * b.sunPos[0] - (camX * 0.015) % 240;
        const cy = H * b.sunPos[1];
        const halo = ctx.createRadialGradient(cx, cy, 18, cx, cy, 240);
        halo.addColorStop(0, b.sunHalo);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, 240, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = b.sunColor;
        ctx.beginPath();
        ctx.arc(cx, cy, this.biomeKey === 'twilight_ruins' ? 36 : 46, 0, Math.PI * 2);
        ctx.fill();
        if (this.biomeKey === 'twilight_ruins') {
          ctx.fillStyle = b.skyStops[1];
          ctx.beginPath();
          ctx.arc(cx + 13, cy - 8, 32, 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. Layered Atmospheric Clouds
        ctx.fillStyle = b.weather === 'rain'
          ? 'rgba(12, 20, 44, 0.48)'
          : b.weather === 'embers'
            ? 'rgba(72, 18, 16, 0.36)'
            : 'rgba(255, 252, 235, 0.16)';
        for (const c of this.clouds) {
          const clx = ((c.x - camX * 0.035) % (W + 340) + (W + 340)) % (W + 340) - 170;
          ctx.beginPath();
          ctx.ellipse(clx, c.y, c.w * 0.52, c.h * 0.45, 0, 0, Math.PI * 2);
          ctx.ellipse(clx - c.w * 0.24, c.y + 6, c.w * 0.35, c.h * 0.38, 0, 0, Math.PI * 2);
          ctx.ellipse(clx + c.w * 0.25, c.y + 5, c.w * 0.34, c.h * 0.36, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // Soaring distant birds in Sunlit Valley
        if (b.hasBirds) {
          ctx.strokeStyle = 'rgba(15, 45, 42, 0.55)';
          ctx.lineWidth = 1.8;
          for (const bd of this.birds) {
            const flap = Math.sin(bd.wingPhase) * 4 * bd.scale;
            const s = 7 * bd.scale;
            ctx.beginPath();
            ctx.moveTo(bd.x - s, bd.y - flap);
            ctx.quadraticCurveTo(bd.x - s * 0.3, bd.y - 3, bd.x, bd.y);
            ctx.quadraticCurveTo(bd.x + s * 0.3, bd.y - 3, bd.x + s, bd.y - flap);
            ctx.stroke();
          }
        }

        // Forked Lightning Bolt behind mountains during Rainstorm
        if (b.weather === 'rain' && this.lightningFlash > 0.2 && this.lightningBolt) {
          ctx.save();
          ctx.strokeStyle = `rgba(224, 242, 254, ${this.lightningFlash})`;
          ctx.shadowColor = '#60a5fa';
          ctx.shadowBlur = 18;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          this.lightningBolt.forEach((pt, idx) => {
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.stroke();
          ctx.restore();
        }

        // 5. Baked Painterly Panorama Layers (Parallax 0.12, 0.24, 0.42)
        const baked = this.bakedLayers[this.biomeKey];
        if (baked) {
          this.drawTiledCanvas(ctx, baked.farCanvas, camX * 0.12);
          // Distant valley mist veil
          const mist = ctx.createLinearGradient(0, H * 0.42, 0, H);
          mist.addColorStop(0, 'rgba(0,0,0,0)');
          mist.addColorStop(0.55, b.fogColor);
          mist.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = mist;
          ctx.fillRect(0, H * 0.42, W, H * 0.58);

          this.drawTiledCanvas(ctx, baked.midCanvas, camX * 0.24);

          // Volumetric Sunbeams / Moonlight Rays
          ctx.save();
          ctx.fillStyle = b.rayColor;
          for (let i = 0; i < 5; i++) {
            const rx = ((i * 310 - camX * 0.14) % (W + 400) + (W + 400)) % (W + 400) - 180;
            const sway = Math.sin(time * 0.45 + i) * 16;
            ctx.beginPath();
            ctx.moveTo(rx + sway, 0);
            ctx.lineTo(rx + 92 + sway, 0);
            ctx.lineTo(rx - 140 + sway, H);
            ctx.lineTo(rx - 250 + sway, H);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();

          this.drawTiledCanvas(ctx, baked.foreCanvas, camX * 0.42);
        }
      }

      // 6. Live Ambient Motes & Weather Overlays (always active even on custom backgrounds!)
      for (const m of this.motes) {
        const pulse = 0.45 + 0.55 * Math.sin(m.phase * 1.5);
        ctx.save();
        ctx.globalAlpha = pulse * 0.72;
        ctx.fillStyle = b.moteColor;
        ctx.shadowColor = b.moteColor;
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (b.weather === 'sunlit') {
        for (const l of this.leaves) {
          ctx.save();
          ctx.globalAlpha = 0.55;
          ctx.translate(l.x, l.y);
          ctx.rotate(l.rot);
          ctx.fillStyle = b.leafColors[l.colorIdx % b.leafColors.length];
          ctx.beginPath();
          ctx.ellipse(0, 0, l.size * 1.4, l.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (b.weather === 'rain') {
        ctx.save();
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.44)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (const r of this.rain) {
          ctx.moveTo(r.x, r.y);
          ctx.lineTo(r.x - r.len * 0.24, r.y + r.len);
        }
        ctx.stroke();
        if (this.lightningFlash > 0) {
          ctx.fillStyle = `rgba(224, 242, 254, ${this.lightningFlash * 0.28})`;
          ctx.fillRect(0, 0, W, H);
        }
        ctx.restore();
      } else if (b.weather === 'snow') {
        ctx.save();
        for (const s of this.snow) {
          ctx.fillStyle = 'rgba(224, 247, 255, 0.8)';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (b.weather === 'embers') {
        ctx.save();
        for (const e of this.embers) {
          const flicker = 0.55 + 0.45 * Math.sin(e.phase * 2.5);
          ctx.globalAlpha = flicker;
          ctx.fillStyle = '#fb923c';
          ctx.shadowColor = '#f97316';
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    renderForegroundEffects(ctx) {
      if (this.transitionFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${this.transitionFlash * 0.45})`;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
      }
    }
  }

  window.VerdantGame.BIOMES = BIOMES;
  window.VerdantGame.ParallaxBackground = ParallaxBackground;
})();
