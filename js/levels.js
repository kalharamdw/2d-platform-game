(function () {
  window.VerdantGame = window.VerdantGame || {};

  function gemArc(startX, y, count, spacing = 36, arcHeight = 26) {
    const out = [];
    for (let i = 0; i < count; i++) {
      const t = count > 1 ? i / (count - 1) : 0.5;
      const arc = Math.sin(t * Math.PI) * arcHeight;
      out.push({ kind: 'gem', x: startX + i * spacing, y: y - arc });
    }
    return out;
  }

  const LEVELS = [
    // ==================== LEVEL 1: SUNLIT EMERALD GLADE -> STORMY RAIN ====================
    {
      id: 0,
      name: '1. Sunlit Emerald Glade',
      shortName: 'Emerald Glade',
      subtitle: 'Sunlit forest trails, Starlight Bow & Wind Spear, and the Twilight Castle Door.',
      biome: 'emerald_glade',
      width: 3750,
      height: 860,
      parTime: 115,
      spawn: { x: 90, y: 580 },
      quests: [
        { id: 'relics', label: 'Collect 3 Sun Relics', type: 'relics', target: 3 },
        { id: 'enemies', label: 'Defeat 4 Shadow Warriors', type: 'enemies', target: 4 },
        { id: 'chest', label: 'Unlock the Ancient Chest', type: 'chests', target: 1 }
      ],
      platforms: [
        // Starting meadow floor
        { x: 0, y: 660, w: 920, h: 200, style: 'grass' },
        // Introductory canopy steps
        { x: 260, y: 560, w: 150, h: 26, style: 'moss', oneWay: true },
        { x: 465, y: 470, w: 170, h: 26, style: 'moss', oneWay: true },
        { x: 680, y: 395, w: 150, h: 26, style: 'ruin', oneWay: true },

        // Second island + secret chamber underneath
        { x: 1020, y: 660, w: 700, h: 200, style: 'grass' },
        { x: 1060, y: 490, w: 220, h: 28, style: 'ruin' },
        { x: 1360, y: 385, w: 260, h: 28, style: 'ruin' },
        // Secret room ceiling & back wall on right side of island 2
        { x: 1510, y: 530, w: 210, h: 28, style: 'ruin' },
        { x: 1692, y: 558, w: 28, h: 102, style: 'ruin' },

        // River crossing islands
        { x: 1830, y: 620, w: 220, h: 240, style: 'grass' },
        { x: 2410, y: 660, w: 1340, h: 200, style: 'grass' },

        // Ancient Moss Gate housing & switch tower
        { x: 2620, y: 540, w: 170, h: 26, style: 'moss', oneWay: true },
        { x: 2450, y: 420, w: 170, h: 26, style: 'ruin', oneWay: true },
        { x: 2740, y: 350, w: 210, h: 28, style: 'ruin' },
        { x: 2910, y: 350, w: 46, h: 170, style: 'ruin' },

        // Storm Zone tower on right (after passing Main Big Door!)
        { x: 3170, y: 530, w: 155, h: 26, style: 'ruin', oneWay: true },
        { x: 3330, y: 425, w: 180, h: 26, style: 'ruin', oneWay: true }
      ],
      movingPlatforms: [
        { x: 2080, y: 590, w: 125, h: 22, dx: 165, dy: -55, speed: 1.15 },
        { x: 1730, y: 430, w: 110, h: 22, dx: 0, dy: -100, speed: 1.3 }
      ],
      crumblingPlatforms: [
        { x: 922, y: 640, w: 96, h: 22 },
        { x: 2270, y: 548, w: 110, h: 22 }
      ],
      bounceMushrooms: [
        { x: 1090, y: 630, power: 710 },
        { x: 2680, y: 630, power: 725 },
        { x: 3205, y: 630, power: 710 }
      ],
      // MAIN BIG DOOR: Stepping past the Moss Gate shifts climate & UI from Sunlit Glade -> Stormy Twilight Rain!
      climateDoors: [
        {
          x: 2975,
          y: 508,
          leftBiome: 'emerald_glade',
          rightBiome: 'twilight_ruins',
          title: 'STORMGATE DOOR',
          accentColor: '#60a5fa'
        }
      ],
      weaponPickups: [
        { weaponId: 'bow', x: 525, y: 422 },
        { weaponId: 'spear', x: 2475, y: 612 }
      ],
      switches: [
        { id: 'sw_gate1', x: 2820, y: 310, targetId: 'gate_1', label: 'Moss Gate Switch' }
      ],
      gates: [
        { id: 'gate_1', x: 2916, y: 520, w: 34, h: 140 }
      ],
      breakableWalls: [
        { x: 1510, y: 558, w: 36, h: 102, hp: 2 }
      ],
      chests: [
        { x: 3095, y: 624, requiresKey: true }
      ],
      checkpoints: [
        { x: 1925, y: 552 }
      ],
      hazards: [
        { x: 1320, y: 642, w: 92, h: 18, kind: 'spikes' },
        { x: 2545, y: 642, w: 76, h: 18, kind: 'spikes' }
      ],
      portal: { x: 3590, y: 568, nextClimateLabel: 'SUNKEN RUINS' },
      enemies: [
        { kind: 'swordsman', x: 520, y: 625, patrol: 130 },
        { kind: 'swordsman', x: 1180, y: 625, patrol: 110 },
        { kind: 'knight', x: 1450, y: 355, patrol: 90 },
        { kind: 'swordsman', x: 2560, y: 625, patrol: 95 },
        { kind: 'knight', x: 3250, y: 625, patrol: 120 },
        { kind: 'mage', x: 3380, y: 500, patrol: 110 }
      ],
      collectibles: [
        ...gemArc(250, 520, 4, 38, 22),
        ...gemArc(475, 430, 4, 38, 20),
        { kind: 'relic', x: 740, y: 342 },
        { kind: 'magnet', x: 840, y: 615 },
        ...gemArc(1110, 445, 5, 36, 18),
        // Secret room loot behind breakable wall!
        { kind: 'relic', x: 1612, y: 610 },
        { kind: 'heart', x: 1656, y: 615 },
        // Golden key on upper platform
        { kind: 'key', x: 1515, y: 342 },
        ...gemArc(2100, 515, 5, 40, 30),
        { kind: 'shield', x: 1875, y: 575 },
        ...gemArc(2760, 300, 4, 38, 16),
        { kind: 'speed', x: 2495, y: 378 },
        { kind: 'relic', x: 3405, y: 372 },
        ...gemArc(3320, 595, 5, 38, 18)
      ]
    },

    // ==================== LEVEL 2: TWILIGHT SUNKEN RUINS -> FROSTED AURORA ====================
    {
      id: 1,
      name: '2. Twilight Sunken Ruins',
      shortName: 'Sunken Ruins',
      subtitle: 'Twilight castle ruins, Titan Greataxe & Stormfang Crossbow, and the Frostpeak Door.',
      biome: 'twilight_ruins',
      width: 3980,
      height: 920,
      parTime: 130,
      spawn: { x: 85, y: 620 },
      quests: [
        { id: 'relics', label: 'Recover 3 Moon Relics', type: 'relics', target: 3 },
        { id: 'switch', label: 'Activate the Rune Switch', type: 'switches', target: 1 },
        { id: 'enemies', label: 'Defeat 5 Ruin Knights', type: 'enemies', target: 5 }
      ],
      platforms: [
        { x: 0, y: 700, w: 860, h: 220, style: 'ruin' },
        { x: 310, y: 590, w: 155, h: 24, style: 'ruin', oneWay: true },
        { x: 540, y: 500, w: 165, h: 24, style: 'ruin', oneWay: true },

        // Wall-jump chimney shaft
        { x: 955, y: 700, w: 645, h: 220, style: 'ruin' },
        { x: 1020, y: 310, w: 36, h: 280, style: 'ruin' },
        { x: 1200, y: 270, w: 36, h: 320, style: 'ruin' },
        { x: 1200, y: 270, w: 340, h: 28, style: 'ruin' },
        { x: 820, y: 310, w: 236, h: 28, style: 'ruin' },
        { x: 1520, y: 390, w: 46, h: 170, style: 'ruin' },

        // Checkpoint terrace + Frostpeak Main Big Door!
        { x: 1685, y: 650, w: 345, h: 270, style: 'ruin' },

        // Mid-aqueduct pillars (Frosted Snow Zone!)
        { x: 2310, y: 600, w: 220, h: 320, style: 'sanctum' },
        { x: 2790, y: 540, w: 210, h: 380, style: 'sanctum' },

        // Temple Vault Finale
        { x: 3125, y: 680, w: 855, h: 240, style: 'sanctum' },
        { x: 3260, y: 545, w: 180, h: 24, style: 'sanctum', oneWay: true },
        { x: 3490, y: 435, w: 210, h: 26, style: 'sanctum', oneWay: true }
      ],
      movingPlatforms: [
        { x: 2050, y: 610, w: 120, h: 22, dx: 135, dy: -40, speed: 1.25 },
        { x: 2560, y: 560, w: 120, h: 22, dx: 105, dy: -75, speed: 1.3 }
      ],
      crumblingPlatforms: [
        { x: 862, y: 682, w: 92, h: 22 },
        { x: 1592, y: 675, w: 94, h: 22 },
        { x: 3015, y: 590, w: 102, h: 22 }
      ],
      bounceMushrooms: [
        { x: 1100, y: 670, power: 715 },
        { x: 1920, y: 620, power: 720 },
        { x: 3200, y: 650, power: 725 }
      ],
      // MAIN BIG DOOR: Stepping through shifts Stormy Rain -> Frosted Moonlit Aurora + Frost UI!
      climateDoors: [
        {
          x: 1825,
          y: 498,
          leftBiome: 'twilight_ruins',
          rightBiome: 'moonlit_sanctum',
          title: 'FROSTPEAK DOOR',
          accentColor: '#67e8f9'
        }
      ],
      weaponPickups: [
        { weaponId: 'axe', x: 365, y: 542 },
        { weaponId: 'crossbow', x: 1295, y: 222 }
      ],
      switches: [
        { id: 'sw_ruins', x: 1430, y: 230, targetId: 'gate_ruins', label: 'Sunken Gate Switch' }
      ],
      gates: [
        { id: 'gate_ruins', x: 1526, y: 560, w: 34, h: 140 }
      ],
      breakableWalls: [
        { x: 1020, y: 210, w: 36, h: 100, hp: 2 }
      ],
      chests: [
        { x: 3620, y: 644, requiresKey: true }
      ],
      checkpoints: [
        { x: 1745, y: 582 }
      ],
      hazards: [
        { x: 460, y: 682, w: 88, h: 18, kind: 'spikes' },
        { x: 1310, y: 682, w: 84, h: 18, kind: 'spikes' },
        { x: 3410, y: 662, w: 84, h: 18, kind: 'spikes' }
      ],
      portal: { x: 3830, y: 588, nextClimateLabel: 'SANCTUM' },
      enemies: [
        { kind: 'knight', x: 640, y: 665, patrol: 120 },
        { kind: 'mage', x: 600, y: 400, patrol: 110 },
        { kind: 'swordsman', x: 1360, y: 235, patrol: 80 },
        { kind: 'mage', x: 2160, y: 460, patrol: 120 },
        { kind: 'knight', x: 2400, y: 565, patrol: 75 },
        { kind: 'mage', x: 2880, y: 410, patrol: 110 },
        { kind: 'knight', x: 3300, y: 645, patrol: 100 }
      ],
      collectibles: [
        ...gemArc(315, 550, 4, 36, 18),
        { kind: 'speed', x: 210, y: 655 },
        { kind: 'relic', x: 605, y: 450 },
        { kind: 'gem', x: 1120, y: 530 },
        { kind: 'gem', x: 1120, y: 455 },
        { kind: 'gem', x: 1120, y: 380 },
        { kind: 'relic', x: 870, y: 256 },
        { kind: 'key', x: 940, y: 266 },
        { kind: 'shield', x: 1705, y: 605 },
        { kind: 'heart', x: 1965, y: 605 },
        ...gemArc(2320, 540, 5, 38, 22),
        { kind: 'magnet', x: 2875, y: 495 },
        ...gemArc(3280, 495, 4, 38, 16),
        { kind: 'relic', x: 3580, y: 380 },
        ...gemArc(3500, 620, 4, 38, 16)
      ]
    },

    // ==================== LEVEL 3: MOONLIT SANCTUM -> EMBER BOSS CHAMBER ====================
    {
      id: 2,
      name: '3. Moonlit Guardian Sanctum',
      shortName: 'Guardian Sanctum',
      subtitle: 'Aurora bridges, Frostfire Staff & Solar Ember Greathammer, and Lord Malakor.',
      biome: 'moonlit_sanctum',
      width: 3480,
      height: 900,
      parTime: 150,
      spawn: { x: 80, y: 590 },
      quests: [
        { id: 'relics', label: 'Gather 3 Star Relics', type: 'relics', target: 3 },
        { id: 'switch', label: 'Activate Sanctum Bridge', type: 'switches', target: 1 },
        { id: 'boss', label: 'Defeat Lord Malakor', type: 'boss', target: 1 }
      ],
      platforms: [
        { x: 0, y: 680, w: 620, h: 220, style: 'sanctum' },
        { x: 260, y: 565, w: 160, h: 24, style: 'sanctum', oneWay: true },
        { x: 470, y: 455, w: 160, h: 24, style: 'sanctum', oneWay: true },

        { x: 920, y: 620, w: 410, h: 280, style: 'sanctum' },
        { x: 1030, y: 460, w: 210, h: 26, style: 'sanctum', oneWay: true },

        { x: 1785, y: 680, w: 425, h: 220, style: 'sanctum' },
        // Secret room above shrine terrace
        { x: 1840, y: 510, w: 220, h: 26, style: 'sanctum' },
        { x: 2040, y: 536, w: 20, h: 144, style: 'sanctum' },

        // BOSS AMPHITHEATER ARENA
        { x: 2210, y: 680, w: 1270, h: 220, style: 'sanctum' },
        { x: 2340, y: 540, w: 170, h: 24, style: 'sanctum', oneWay: true },
        { x: 2940, y: 540, w: 170, h: 24, style: 'sanctum', oneWay: true },
        { x: 3440, y: 200, w: 40, h: 480, style: 'sanctum' }
      ],
      movingPlatforms: [
        { x: 640, y: 620, w: 125, h: 22, dx: 135, dy: -50, speed: 1.2 },
        { x: 1365, y: 640, w: 145, h: 24, dx: 260, dy: 0, speed: 1.15, requiresSwitch: 'sw_bridge' }
      ],
      crumblingPlatforms: [
        { x: 1390, y: 505, w: 105, h: 22 },
        { x: 1580, y: 540, w: 105, h: 22 }
      ],
      bounceMushrooms: [
        { x: 520, y: 650, power: 720 },
        { x: 960, y: 590, power: 720 },
        { x: 2255, y: 650, power: 710 },
        { x: 3150, y: 650, power: 710 }
      ],
      // MAIN BIG DOOR: Entering the Boss Arena shifts Frosted Aurora -> Volcanic Ember Ruins + Molten Gold UI!
      climateDoors: [
        {
          x: 2145,
          y: 528,
          leftBiome: 'moonlit_sanctum',
          rightBiome: 'ember_ruins',
          title: 'EMBER SANCTUM DOOR',
          accentColor: '#fb923c'
        }
      ],
      weaponPickups: [
        { weaponId: 'staff', x: 315, y: 517 },
        { weaponId: 'hammer', x: 1090, y: 572 }
      ],
      switches: [
        { id: 'sw_bridge', x: 1120, y: 420, targetId: 'bridge_sanctum', label: 'Sanctum Bridge Switch' }
      ],
      gates: [],
      breakableWalls: [
        { x: 1840, y: 536, w: 36, h: 144, hp: 2 }
      ],
      chests: [],
      checkpoints: [
        { x: 2088, y: 612 }
      ],
      hazards: [
        { x: 1140, y: 602, w: 80, h: 18, kind: 'spikes' }
      ],
      portal: { x: 3320, y: 588, lockedByBoss: true, nextClimateLabel: 'VICTORY' },
      boss: {
        x: 2740,
        y: 380,
        arenaLeft: 2245,
        arenaRight: 3340,
        floorY: 680
      },
      enemies: [
        { kind: 'knight', x: 340, y: 645, patrol: 110 },
        { kind: 'mage', x: 760, y: 450, patrol: 110 },
        { kind: 'swordsman', x: 1020, y: 585, patrol: 80 },
        { kind: 'mage', x: 1530, y: 395, patrol: 120 }
      ],
      collectibles: [
        ...gemArc(265, 525, 4, 38, 18),
        { kind: 'relic', x: 535, y: 400 },
        { kind: 'speed', x: 180, y: 635 },
        ...gemArc(1030, 410, 4, 38, 16),
        { kind: 'relic', x: 1435, y: 450 },
        { kind: 'relic', x: 1920, y: 625 },
        { kind: 'shield', x: 1980, y: 635 },
        { kind: 'heart', x: 2020, y: 635 },
        { kind: 'heart', x: 2415, y: 500 },
        { kind: 'heart', x: 3015, y: 500 }
      ]
    }
  ];

  const UPGRADE_DEFS = [
    {
      id: 'boots',
      name: 'Swiftleaf Boots',
      desc: 'Gently increases movement pace and shortens Dash recharge.',
      costs: [15, 30, 50],
      max: 3
    },
    {
      id: 'vitality',
      name: 'Heartwood Vitality',
      desc: 'Permanently adds +1 Max Heart to your Guardian health bar.',
      costs: [20, 35, 55],
      max: 3
    },
    {
      id: 'blade',
      name: 'Arcane Mastery',
      desc: 'Boosts attack power and reach across ALL discovered weapons & Shockwave.',
      costs: [20, 40, 65],
      max: 3
    },
    {
      id: 'cape',
      name: 'Zephyr Canopy Cape',
      desc: 'Higher jumps + hold Jump in midair to glide gracefully over wide chasms.',
      costs: [15, 30, 50],
      max: 3
    }
  ];

  window.VerdantGame.LEVELS = LEVELS;
  window.VerdantGame.UPGRADE_DEFS = UPGRADE_DEFS;
})();
