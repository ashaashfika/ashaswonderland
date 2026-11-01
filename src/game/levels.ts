import type { DecoDef, DecoKind, Form, LevelDef, SolidKind, Theme } from "./types";

/** Ground surface height used by every level. */
export const GY = 760;
/** World height of every level. */
export const LH = 900;

/** What the ground is made of in each world. */
export const THEME_KIND: Record<Theme, SolidKind> = {
  field: "grass",
  forest: "grass",
  hills: "grass",
  river: "grass",
  cave: "rock",
  desert: "sand",
  ruins: "brick",
  castle: "brick",
  mountain: "rock",
  snow: "snow",
  factory: "metal",
  temple: "brick",
};

function seeded(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

class LevelBuilder {
  l: LevelDef;
  private defaultKind: SolidKind;

  constructor(
    id: number,
    name: string,
    subtitle: string,
    theme: Theme,
    width: number,
    height = LH,
  ) {
    this.defaultKind = THEME_KIND[theme];
    this.l = {
      id,
      name,
      subtitle,
      theme,
      width,
      height,
      start: { x: 120, y: GY },
      flag: { x: width - 200, y: GY },
      solids: [],
      moving: [],
      swings: [],
      stones: [],
      crushers: [],
      thorns: [],
      water: [],
      waterfalls: [],
      enemies: [],
      springs: [],
      eggs: [],
      stars: [],
      checkpoints: [],
      stations: [],
      signs: [],
      decos: [],
      breakables: [],
      secrets: [],
      gates: [],
      buttons: [],
      rockfalls: [],
      requiredEggs: 0,
    };
  }

  /** Solid block hanging from above the top of the world down to `bottom`. */
  ceiling(x1: number, x2: number, bottom: number, kind?: SolidKind) {
    return this.block(x1, -80, x2 - x1, bottom + 80, kind);
  }
  /** Cracked block. Red Ball smashes it by speed; `strong` ones need the Stone Ball. */
  crack(x: number, y: number, w: number, h: number, strong = false) {
    this.l.breakables.push(strong ? { x, y, w, h, strong } : { x, y, w, h });
    return this;
  }
  /** Fake wall: looks like solid ground, but the ball passes through into a secret. */
  secret(x: number, y: number, w: number, h: number) {
    this.l.secrets.push({ x, y, w, h });
    return this;
  }
  /** Gate that sinks into the floor when a button pointing at it is pressed. */
  gate(x: number, y: number, w: number, h: number) {
    this.l.gates.push({ x, y, w, h });
    return this;
  }
  button(x: number, gate: number, y = GY) {
    this.l.buttons.push({ x, y, gate });
    return this;
  }
  rockfall(x: number, y: number) {
    this.l.rockfalls.push({ x, y });
    return this;
  }
  /** Conveyor-belt floor from x to x+w that pushes at `speed` (+ right, − left). */
  belt(x: number, y: number, w: number, speed: number) {
    this.l.solids.push({ x, y, w, h: this.l.height - y + 80, kind: "metal", belt: speed });
    return this;
  }

  ground(x1: number, x2: number, top = GY, kind?: SolidKind) {
    this.l.solids.push({
      x: x1,
      y: top,
      w: x2 - x1,
      h: this.l.height - top + 80,
      kind: kind ?? this.defaultKind,
    });
    return this;
  }
  block(x: number, y: number, w: number, h: number, kind?: SolidKind) {
    this.l.solids.push({ x, y, w, h, kind: kind ?? this.defaultKind });
    return this;
  }
  /** Solid floating ledge. */
  ledge(x: number, y: number, w: number, kind?: SolidKind) {
    this.l.solids.push({ x, y, w, h: 26, kind: kind ?? this.defaultKind });
    return this;
  }
  /** Wooden plank you can jump up through. */
  plank(x: number, y: number, w: number) {
    this.l.solids.push({ x, y, w, h: 18, kind: "wood", oneWay: true });
    return this;
  }
  egg(x: number, y: number, hidden = false) {
    this.l.eggs.push({ x, y, hidden });
    return this;
  }
  star(x: number, y: number, hidden = false) {
    this.l.stars.push({ x, y, hidden });
    return this;
  }
  thorns(x: number, w: number, y = GY, dir: "up" | "down" = "up") {
    this.l.thorns.push({ x, y, w, dir });
    return this;
  }
  spring(x: number, power: 1 | 2 | 3, y = GY) {
    this.l.springs.push({ x, y, power });
    return this;
  }
  checkpoint(x: number, y = GY) {
    this.l.checkpoints.push({ x, y });
    return this;
  }
  station(x: number, form: Form, y = GY) {
    this.l.stations.push({ x, y, form });
    return this;
  }
  sign(x: number, text: string, y = GY) {
    this.l.signs.push({ x, y, text });
    return this;
  }
  enemy(kind: "bug" | "bouncer" | "spiky", minX: number, maxX: number, y = GY) {
    this.l.enemies.push({ kind, x: (minX + maxX) / 2, y, minX, maxX });
    return this;
  }
  stone(
    x: number,
    w: number,
    h: number,
    dx: number,
    dy: number,
    period: number,
    y = GY,
    phase = 0,
  ) {
    this.l.stones.push({ x, y: y - h, w, h, dx, dy, period, phase });
    return this;
  }
  crusher(x: number, w: number, offset = 0, groundY = GY) {
    const h = 70;
    const drop = 190;
    this.l.crushers.push({ x, y: groundY - h - drop, w, h, drop, wait: 1.3, offset });
    return this;
  }
  moving(x: number, y: number, w: number, dx: number, dy: number, period: number, phase = 0) {
    this.l.moving.push({ x, y, w, dx, dy, period, phase });
    return this;
  }
  swing(px: number, py: number, len: number, amp: number, period: number, w = 110, phase = 0) {
    this.l.swings.push(phase ? { px, py, len, amp, period, w, phase } : { px, py, len, amp, period, w });
    return this;
  }
  water(x: number, y: number, w: number, h: number, deep: boolean) {
    this.l.water.push({ x, y, w, h, deep });
    return this;
  }
  waterfall(x: number, y: number, w: number, h: number) {
    this.l.waterfalls.push({ x, y, w, h });
    return this;
  }
  start(x: number, y = GY) {
    this.l.start = { x, y };
    return this;
  }
  flag(x: number, y = GY) {
    this.l.flag = { x, y };
    return this;
  }

  build(final = false): LevelDef {
    const l = this.l;
    l.final = final;
    l.requiredEggs = l.eggs.filter((e) => !e.hidden).length;
    l.decos = decorate(l);
    return l;
  }
}

const DECO_SETS: Record<Theme, DecoKind[]> = {
  field: ["flower", "flower", "flower", "bush", "tree", "grass", "mushroom", "rock"],
  forest: ["pine", "tree", "pine", "bush", "mushroom", "mushroom", "flower", "grass"],
  hills: ["flower", "flower", "tree", "bush", "grass", "rock", "flower"],
  river: ["reed", "reed", "flower", "bush", "tree", "rock", "grass"],
  cave: ["crystal", "rock", "mushroom", "crystal", "rock", "mushroom"],
  desert: ["cactus", "cactus", "rock", "urn", "cactus", "rock"],
  ruins: ["pillar", "bush", "flower", "grass", "urn", "tree", "flower"],
  castle: ["torch", "barrel", "rock", "torch", "bush", "barrel"],
  mountain: ["pine", "rock", "flower", "grass", "bush", "rock", "pine"],
  snow: ["snowpine", "snowpine", "rock", "snowpine", "crystal"],
  factory: ["gear", "barrel", "barrel", "gear", "rock"],
  temple: ["torch", "urn", "pillar", "crystal", "torch", "urn"],
};

function decorate(l: LevelDef): DecoDef[] {
  const rand = seeded(l.id * 977 + 13);
  const set = DECO_SETS[l.theme];
  const decos: DecoDef[] = [];
  const busy: number[][] = [
    ...l.thorns.map((t) => [t.x - 10, t.x + t.w + 10]),
    ...l.springs.map((s) => [s.x - 40, s.x + 40]),
    ...l.stations.map((s) => [s.x - 40, s.x + 40]),
    ...l.checkpoints.map((s) => [s.x - 30, s.x + 30]),
    ...l.buttons.map((s) => [s.x - 30, s.x + 30]),
    ...l.gates.map((g) => [g.x - 20, g.x + g.w + 20]),
    ...l.breakables.map((g) => [g.x - 10, g.x + g.w + 10]),
    [l.flag.x - 40, l.flag.x + 80],
  ];
  for (const s of l.solids) {
    if (s.oneWay || s.kind === "ice" || s.w < 70 || s.belt || s.y < 0) continue;
    let x = s.x + 20 + rand() * 40;
    while (x < s.x + s.w - 20) {
      const kind = set[Math.floor(rand() * set.length)] ?? "flower";
      const big = kind === "tree" || kind === "pine" || kind === "snowpine";
      const blocked = busy.some(([a = 0, b = 0]) => x > a && x < b);
      const tall = big && (s.w < 220 || s.h < 100);
      if (!blocked && !tall) {
        decos.push({ kind, x, y: s.y, s: 0.75 + rand() * 0.5, c: Math.floor(rand() * 5) });
      }
      x += big ? 140 + rand() * 120 : 45 + rand() * 80;
    }
  }
  // Big trees in the back first so small things draw in front of them.
  const order: Record<DecoKind, number> = {
    tree: 0,
    pine: 0,
    snowpine: 0,
    pillar: 0,
    bush: 1,
    gear: 1,
    rock: 2,
    crystal: 2,
    barrel: 2,
    urn: 2,
    cactus: 2,
    mushroom: 3,
    reed: 3,
    torch: 3,
    flower: 4,
    grass: 4,
  };
  return decos.sort((a, b) => order[a.kind] - order[b.kind]);
}

// ---------------------------------------------------------------------------
// Level 1 – a peaceful field: move, jump, eggs, stars, flag.
function level1() {
  const b = new LevelBuilder(1, "Sunny Meadow", "Roll, jump and gather eggs", "field", 4300);
  b.start(140)
    .sign(260, "Move & Jump!")
    .ground(0, 900)
    .egg(420, GY - 40)
    .star(560, GY - 150)
    .egg(760, GY - 40)
    .ground(1020, 1800)
    .egg(1110, GY - 110)
    .ledge(1200, GY - 100, 160)
    .egg(1280, GY - 140)
    .ledge(1450, GY - 90, 120)
    .ledge(1620, GY - 180, 140)
    .star(1690, GY - 230)
    .ground(1940, 2700)
    .egg(2100, GY - 40)
    .block(2300, GY - 60, 200, 60)
    .egg(2400, GY - 100)
    .plank(2560, GY - 110, 100)
    .plank(2720, GY - 220, 120)
    .egg(2780, GY - 260, true)
    .star(2780, GY - 330, true)
    .ground(2840, 4300)
    .checkpoint(2960)
    .egg(3200, GY - 40)
    .ledge(3380, GY - 90, 160)
    .egg(3460, GY - 130)
    .egg(3700, GY - 40)
    .flag(4050);
  return b.build();
}

// Level 2 – thorns, small gaps, moving stones, crushers and bugs.
function level2() {
  const b = new LevelBuilder(2, "Thorny Trail", "Mind the thorns and stones", "forest", 4900);
  b.start(120)
    .ground(0, 1000)
    .egg(360, GY - 40)
    .sign(440, "Jump over thorns!")
    .thorns(540, 80)
    .egg(580, GY - 130)
    .egg(720, GY - 40)
    .enemy("bug", 760, 960)
    .ground(1120, 2000)
    .checkpoint(1170)
    .stone(1300, 60, 60, 300, 0, 4.5)
    .egg(1480, GY - 140)
    .thorns(1760, 60)
    .egg(1920, GY - 40)
    .ledge(2120, GY - 40, 80)
    .ground(2300, 3400)
    .checkpoint(2360)
    .enemy("bug", 2440, 2720)
    .egg(2600, GY - 40)
    .enemy("bug", 2820, 3100)
    .egg(3000, GY - 130)
    .thorns(3200, 80)
    .egg(3240, GY - 140)
    .ground(3400, 4900)
    .stone(3520, 60, 60, 360, 0, 3.6, GY, 0.5)
    .plank(3600, GY - 110, 90)
    .plank(3760, GY - 220, 110)
    .egg(3815, GY - 260, true)
    .star(3815, GY - 330, true)
    .star(1550, GY - 220)
    .checkpoint(4000)
    .sign(4080, "Heavy stone ahead!")
    .crusher(4200, 90)
    .egg(4245, GY - 40)
    .enemy("bouncer", 4420, 4420)
    .egg(4560, GY - 40)
    .flag(4700);
  return b.build();
}

// Level 3 – springs, swinging platforms, checkpoints, ice.
function level3() {
  const b = new LevelBuilder(3, "Spring Hills", "Bounce high and swing across", "hills", 5300);
  b.start(120)
    .ground(0, 900)
    .egg(300, GY - 40)
    .sign(380, "Springs launch you!")
    .spring(340, 1)
    .ledge(420, GY - 190, 200)
    .egg(520, GY - 230)
    .spring(820, 2)
    .block(900, GY - 220, 400, 220)
    .egg(1050, GY - 260)
    .checkpoint(1170, GY - 220)
    .swing(1560, GY - 480, 240, 0.7, 3.4)
    .egg(1560, GY - 285)
    .ground(1800, 2400)
    .checkpoint(1860)
    .thorns(2000, 120)
    .egg(2060, GY - 150)
    .enemy("bug", 2160, 2380)
    .egg(2250, GY - 40)
    .ground(2400, 2600, GY, "ice")
    .egg(2520, GY - 40)
    .moving(2640, GY - 20, 120, 220, 0, 4.2)
    .egg(2820, GY - 90)
    .ground(3000, 3800)
    .checkpoint(3060)
    .spring(3200, 3)
    .plank(3120, GY - 460, 170)
    .egg(3200, GY - 500, true)
    .star(3260, GY - 520, true)
    .thorns(3420, 80)
    .star(3460, GY - 170)
    .egg(3600, GY - 40)
    .block(3650, GY - 100, 150, 100)
    .swing(4000, GY - 380, 220, 0.8, 3.2)
    .egg(4000, GY - 210)
    .ground(4200, 5300)
    .checkpoint(4260)
    .egg(4500, GY - 40)
    .enemy("bouncer", 4700, 4700)
    .egg(4880, GY - 40)
    .flag(5060);
  return b.build();
}

// Level 4 – shallow & deep water, stone ball, underwater paths.
function level4() {
  const b = new LevelBuilder(
    4,
    "Riverbend Falls",
    "Become stone to cross deep water",
    "river",
    5100,
    1120,
  );
  b.start(120)
    .ground(0, 400)
    .egg(250, GY - 40)
    .sign(330, "Shallow water is safe")
    .ground(400, 620, GY + 22)
    .water(400, GY, 220, 22, false)
    .egg(510, GY - 10)
    .ground(620, 950)
    .egg(700, GY - 40)
    .checkpoint(760)
    .station(860, "stone")
    .sign(660, "Deep water? Turn to stone!")
    .waterfall(1080, 0, 90, GY + 14)
    // Deep pool 1 with underwater path.
    .water(950, GY + 14, 600, 266, true)
    .block(950, GY + 280, 600, 200)
    .block(1180, GY + 220, 80, 60)
    .egg(1100, GY + 240)
    .egg(1320, GY + 240)
    .star(1220, GY + 180)
    .block(1400, GY + 200, 150, 80)
    .block(1460, GY + 130, 90, 70)
    .block(1500, GY + 70, 50, 60)
    .ground(1550, 1900)
    .station(1630, "normal")
    .checkpoint(1720)
    .egg(1820, GY - 40)
    .water(1900, GY + 50, 150, 1120 - GY, true)
    .egg(1975, GY - 130)
    .ground(2050, 2600)
    .enemy("bug", 2200, 2450)
    .egg(2330, GY - 40)
    .water(2600, GY + 40, 400, 1120 - GY, true)
    .moving(2620, GY - 10, 120, 240, 0, 4.2)
    .egg(2800, GY - 70)
    .ground(3000, 3400)
    .checkpoint(3060)
    .station(3300, "stone")
    // Deep pool 2 with underwater thorns.
    .water(3400, GY + 14, 700, 266, true)
    .block(3400, GY + 280, 700, 200)
    .egg(3560, GY + 240)
    .thorns(3700, 70, GY + 280)
    .egg(3735, GY + 160)
    .egg(3900, GY + 240)
    .block(3960, GY + 200, 140, 80)
    .block(4020, GY + 130, 80, 70)
    .block(4060, GY + 70, 40, 60)
    .ground(4100, 5100)
    .station(4180, "normal")
    .checkpoint(4260)
    .spring(4360, 2)
    .plank(4400, GY - 300, 140)
    .egg(4470, GY - 340, true)
    .star(4470, GY - 410, true)
    .enemy("bug", 4500, 4700)
    .egg(4650, GY - 40)
    .flag(4880);
  return b.build();
}

// Level 5 – everything combined plus the balloon form.
function level5() {
  const b = new LevelBuilder(5, "Crystal Caverns", "The grand finale", "cave", 6300);
  b.start(120)
    .ground(0, 900)
    .egg(300, GY - 40)
    .thorns(450, 60)
    .egg(650, GY - 40)
    .crusher(770, 80)
    .ground(1040, 1700)
    .checkpoint(1090)
    .stone(1180, 60, 60, 240, 0, 4)
    .egg(1420, GY - 140)
    .ledge(1480, GY - 330, 140)
    .thorns(1480, 140, GY - 304, "down")
    .egg(1550, GY - 370, true)
    .checkpoint(1560)
    .sign(1580, "Float with the balloon!")
    .station(1650, "balloon")
    .egg(1660, GY - 260)
    .block(1700, GY - 460, 100, 460)
    .egg(1950, GY - 470)
    .ledge(2120, GY - 640, 100)
    .thorns(2120, 100, GY - 614, "down")
    .egg(2250, GY - 420)
    .thorns(1800, 700, LH - 30)
    .block(1800, LH - 30, 700, 120)
    .block(2500, GY - 300, 400, 300)
    .station(2560, "normal", GY - 300)
    .checkpoint(2660, GY - 300)
    .star(2800, GY - 360)
    .ground(2900, 3800)
    .checkpoint(2960)
    .enemy("bug", 3020, 3260)
    .egg(3200, GY - 130)
    .enemy("spiky", 3360, 3580)
    .egg(3470, GY - 150)
    .block(3650, GY - 100, 150, 100)
    .swing(4000, GY - 380, 220, 0.8, 3.0)
    .egg(4000, GY - 210)
    .ground(4200, 5000)
    .checkpoint(4260)
    .crusher(4450, 80, 0)
    .egg(4580, GY - 40)
    .crusher(4680, 80, 1.1)
    .thorns(4840, 60)
    .ground(5000, 5400, GY, "ice")
    .enemy("bouncer", 5200, 5200)
    .egg(5100, GY - 40)
    .moving(5440, GY - 10, 110, 0, -230, 4.4)
    .ground(5600, 6300, GY - 200)
    .checkpoint(5660, GY - 200)
    .spring(5760, 3, GY - 200)
    .plank(5700, GY - 660, 160)
    .egg(5780, GY - 700, true)
    .star(5800, GY - 740, true)
    .egg(5900, GY - 240)
    .flag(6080, GY - 200);
  // Level 5 used to end the game; the adventure now continues to level 20.
  return b.build();
}

// ===========================================================================
// World 2 – levels 6 to 20. New tricks: cracked blocks (smash them; eggs hide inside),
// fake walls with secret rooms, buttons + gates, falling rocks and conveyor belts.

// Level 6 – desert pyramids: learn to smash cracked sandstone.
function level6() {
  const b = new LevelBuilder(6, "Pyramid Sands", "Smash the cracked sandstone", "desert", 4800, 1000);
  b.start(140)
    .ground(0, 1100)
    .sign(260, "Roll fast to smash cracks!")
    .egg(420, GY - 40)
    .crack(620, GY - 150, 70, 150)
    .egg(655, GY - 50)
    .egg(800, GY - 40)
    .block(880, GY - 60, 220, 60, "brick")
    .block(940, GY - 120, 160, 60, "brick")
    .egg(1020, GY - 160)
    .star(1020, GY - 250)
    .ground(1260, 2300)
    .checkpoint(1320)
    // Sandstone tomb: smash in, smash out.
    .block(1500, GY - 200, 400, 40, "brick")
    .crack(1500, GY - 160, 50, 160)
    .crack(1850, GY - 160, 50, 160)
    .egg(1640, GY - 40)
    .egg(1720, GY - 40)
    .star(1690, GY - 110)
    .enemy("bug", 1960, 2200)
    .egg(2080, GY - 40)
    .ground(2480, 3500)
    .spring(2580, 2)
    .block(2640, GY - 300, 200, 300, "brick")
    .egg(2740, GY - 340)
    // The big block hides a secret room on its left side.
    .block(2960, GY - 270, 320, 40, "brick")
    .block(3240, GY - 230, 40, 230, "brick")
    .secret(2960, GY - 230, 280, 230)
    .egg(3060, GY - 40, true)
    .star(3160, GY - 70, true)
    .egg(3380, GY - 40)
    .ground(3660, 3960)
    .checkpoint(3720)
    .sign(3840, "Jump on cracked floors!")
    .crack(3960, GY, 120, 36)
    .block(3960, GY + 130, 120, 200)
    .spring(4020, 1, GY + 130)
    .egg(4020, GY + 70, true)
    .ground(4080, 4800)
    .thorns(4160, 60)
    .egg(4190, GY - 140)
    .egg(4300, GY - 40)
    .enemy("bouncer", 4420, 4420)
    .egg(4530, GY - 40)
    .flag(4620);
  return b.build();
}

// Level 7 – inside the pyramid: buttons, gates, falling rocks and a strong wall.
function level7() {
  const b = new LevelBuilder(7, "Pharaoh's Tomb", "Press buttons, dodge falling rocks", "temple", 5200);
  b.start(140)
    .ceiling(0, 2200, 430)
    .ceiling(2200, 2400, 250)
    .ceiling(2400, 5200, 430)
    .ground(0, 1300)
    .sign(300, "Buttons open gates")
    .egg(420, GY - 40)
    .ledge(500, GY - 120, 140)
    .button(570, 0, GY - 120)
    .egg(600, GY - 160)
    .gate(720, 430, 30, GY - 430)
    .sign(860, "Falling rocks! Keep rolling")
    .rockfall(1000, 450)
    .rockfall(1150, 450)
    .egg(1075, GY - 40)
    .ground(1460, 2600)
    .checkpoint(1520)
    .sign(1620, "Strong wall? Turn to stone!")
    .station(1730, "stone")
    .crack(1880, 430, 60, GY - 430, true)
    .egg(1990, GY - 40)
    .station(2100, "normal")
    // A spring under the "ceiling" leads into a hidden chamber.
    .ledge(2240, GY - 120, 120)
    .spring(2300, 1, GY - 120)
    .secret(2200, 250, 200, 180)
    .egg(2300, 420, true)
    .star(2300, 360, true)
    .moving(2610, GY - 30, 100, 90, 0, 3.2)
    .star(2700, GY - 150)
    .ground(2800, 5200)
    .checkpoint(2860)
    .sign(2980, "Find the hidden button!")
    .block(3150, GY - 200, 300, 110)
    .crack(3150, GY - 90, 40, 90)
    .egg(3240, GY - 40)
    .button(3340, 1)
    .enemy("bug", 3480, 3640)
    .gate(3700, 430, 30, GY - 430)
    .checkpoint(3780)
    .rockfall(3950, 450)
    .rockfall(4070, 450)
    .rockfall(4190, 450)
    .egg(4130, GY - 40)
    .star(4010, GY - 130)
    .crusher(4400, 80)
    .egg(4440, GY - 40)
    .enemy("bug", 4560, 4800)
    .egg(4700, GY - 40)
    .flag(5000);
  return b.build();
}

// Level 8 – crumbling ruins: a fake floor, swinging platforms over thorns, sealed eggs.
function level8() {
  const b = new LevelBuilder(8, "Crumbling Ruins", "Not everything is what it seems", "ruins", 5400, 1100);
  b.start(120)
    .ground(0, 1400)
    .sign(260, "Explore every corner!")
    .egg(330, GY - 40)
    .block(480, GY - 100, 80, 100)
    .egg(520, GY - 140)
    .spring(650, 2)
    .block(760, GY - 240, 240, 240)
    .egg(880, GY - 280)
    .star(880, GY - 400)
    // This bit of floor is fake: drop into a hidden cellar.
    .secret(1400, GY, 160, 190)
    .block(1400, GY + 190, 160, 200)
    .spring(1480, 2, GY + 190)
    .egg(1425, GY + 150, true)
    .star(1535, GY + 150, true)
    .ground(1560, 2300)
    .checkpoint(1640)
    .egg(1800, GY - 40)
    .crusher(1950, 90)
    .egg(1995, GY - 40)
    .enemy("bug", 2080, 2190)
    .block(2220, GY - 120, 80, 120)
    .block(2300, GY + 60, 700, 300)
    .thorns(2300, 700, GY + 60)
    .swing(2480, GY - 400, 270, 0.7, 3.4)
    .swing(2780, GY - 400, 270, 0.7, 3.4, 110, 0.5)
    .egg(2480, GY - 170)
    .egg(2780, GY - 170)
    .ground(3000, 5400)
    .block(3000, GY - 120, 80, 120)
    .checkpoint(3140)
    .moving(3300, GY - 20, 100, 0, -220, 4)
    .ledge(3420, GY - 240, 200)
    .egg(3480, GY - 280)
    .star(3560, GY - 300)
    .block(3700, GY - 260, 320, 40)
    .block(3980, GY - 220, 40, 220)
    .secret(3700, GY - 220, 280, 220)
    .egg(3800, GY - 40, true)
    .egg(4150, GY - 40)
    .checkpoint(4250)
    .crusher(4400, 80, 0)
    .egg(4520, GY - 40)
    .crusher(4560, 80, 0.9)
    .enemy("bouncer", 4800, 4800)
    .crack(4950, GY - 160, 70, 160)
    .egg(4985, GY - 60)
    .egg(5080, GY - 40)
    .flag(5200);
  return b.build();
}

// Level 9 – deep forest: crates, a secret treetop path, bouncers and a hollow hill.
function level9() {
  const b = new LevelBuilder(9, "Whispering Woods", "Smash crates, take the treetops", "forest", 5600);
  b.start(120)
    .ground(0, 1200)
    .egg(350, GY - 40)
    .enemy("bug", 480, 760)
    .egg(640, GY - 130)
    .crack(880, GY - 150, 80, 150)
    .egg(920, GY - 50)
    .egg(1100, GY - 40)
    .ground(1380, 2600)
    .checkpoint(1430)
    .egg(1520, GY - 40)
    // Treetop route (bonus) above the spiky guard.
    .plank(1580, GY - 120, 110)
    .plank(1720, GY - 240, 110)
    .plank(1880, GY - 360, 130)
    .star(1945, GY - 420)
    .plank(2060, GY - 360, 130)
    .crack(2090, GY - 420, 60, 60)
    .egg(2120, GY - 390, true)
    .plank(2240, GY - 300, 120)
    .enemy("spiky", 1650, 1950)
    .crack(2100, GY - 150, 70, 150)
    .egg(2135, GY - 50, true)
    .egg(2420, GY - 40)
    .moving(2620, GY - 40, 110, 220, 0, 4)
    .egg(2780, GY - 120)
    .ground(2950, 5600)
    .checkpoint(3010)
    .enemy("bouncer", 3200, 3200)
    .egg(3320, GY - 40)
    .enemy("bouncer", 3450, 3450)
    // Hollow hill: jump hard on the cracked lid.
    .block(3520, GY - 80, 80, 80)
    .block(3600, GY - 160, 100, 160)
    .crack(3700, GY - 160, 120, 30)
    .block(3820, GY - 160, 80, 160)
    .spring(3760, 1)
    .egg(3730, GY - 60)
    .star(3790, GY - 90)
    .egg(4050, GY - 40)
    .thorns(4250, 80)
    .egg(4290, GY - 150)
    .enemy("spiky", 4450, 4700)
    .egg(4580, GY - 150)
    .block(4850, GY - 100, 120, 100)
    .block(4970, GY - 200, 120, 200)
    .egg(5030, GY - 240)
    .flag(5350);
  return b.build();
}

// Level 10 – underground caves: stone dives, a flooded grotto, a rockfall gallery.
function level10() {
  const b = new LevelBuilder(10, "Echo Caverns", "Dive deep as the Stone Ball", "cave", 6000, 1200);
  b.start(120)
    .ground(0, 1500)
    .egg(300, GY - 40)
    .ceiling(450, 900, 430)
    .rockfall(600, 450)
    .rockfall(760, 450)
    .egg(680, GY - 40)
    .egg(980, GY - 130)
    .checkpoint(1040)
    .sign(1110, "Stone smashes iron cracks!")
    .station(1250, "stone")
    .crack(1500, GY, 120, 40, true)
    .block(1620, GY - 420, 380, 460)
    .block(1500, GY + 160, 700, 300)
    .egg(1650, GY + 130)
    .sign(1700, "Springs need the Red Ball", GY + 160)
    .station(1860, "normal", GY + 160)
    .spring(2050, 2, GY + 160)
    .star(2050, GY - 200)
    .ground(2100, 2600)
    .checkpoint(2180)
    .station(2480, "stone")
    .water(2600, GY + 14, 800, 266, true)
    .block(2600, GY + 280, 800, 200)
    .egg(2720, GY + 240)
    .star(2800, GY + 200)
    .crack(2880, GY + 80, 50, 200)
    .egg(2905, GY + 140)
    .thorns(3040, 70, GY + 280)
    .egg(3075, GY + 160)
    .egg(3180, GY + 240)
    .block(3260, GY + 200, 140, 80)
    .block(3320, GY + 130, 80, 70)
    .block(3360, GY + 70, 40, 60)
    .ground(3400, 4600)
    .station(3480, "normal")
    .checkpoint(3560)
    .ceiling(3700, 4300, 420)
    .rockfall(3800, 440)
    .rockfall(3930, 440)
    .rockfall(4060, 440)
    .rockfall(4190, 440)
    .egg(3995, GY - 40)
    .spring(4400, 3)
    .ledge(4560, GY - 460, 200)
    .egg(4600, GY - 500, true)
    .star(4680, GY - 520, true)
    .moving(4620, GY - 20, 110, 270, 0, 4.5)
    .ground(5000, 6000)
    .checkpoint(5060)
    .enemy("spiky", 5200, 5450)
    .egg(5320, GY - 150)
    .crack(5550, GY - 150, 70, 150)
    .egg(5585, GY - 50)
    .egg(5700, GY - 40)
    .flag(5850);
  return b.build();
}

// Level 11 – a tall mountain climb over deep chasms.
function level11() {
  const G = 1560;
  const b = new LevelBuilder(11, "Eagle Peak", "Climb all the way to the summit", "mountain", 4600, 1700);
  b.start(120, G)
    .ground(0, 1600, G)
    .egg(300, G - 40)
    .sign(400, "Climb to the summit!", G)
    .enemy("bug", 520, 800, G)
    .block(900, G - 120, 400, 120)
    .egg(1000, G - 160)
    .block(1300, G - 240, 300, 240)
    .egg(1380, G - 280)
    .star(1450, G - 330)
    .checkpoint(1520, G - 240)
    .moving(1620, G - 250, 110, 0, -260, 4)
    .ledge(1760, G - 520, 340)
    .egg(1900, G - 560)
    .thorns(1980, 50, G - 520)
    .swing(2300, G - 780, 260, 0.75, 3.4)
    .egg(2300, G - 560)
    .ground(2560, 2960, G - 640)
    .checkpoint(2620, G - 640)
    .block(2660, G - 1000, 220, 40)
    .rockfall(2720, G - 940)
    .rockfall(2840, G - 940)
    .egg(2780, G - 680)
    .spring(2930, 3, G - 640)
    .ground(2960, 3220, G - 1100)
    .star(3110, G - 1180)
    .moving(3260, G - 1100, 110, 240, 0, 4)
    .egg(3400, G - 1140)
    .ground(3640, 4600, G - 1160)
    .checkpoint(3700, G - 1160)
    .egg(3800, G - 1200)
    // A summit boulder with a hidden hollow.
    .block(3880, G - 1290, 240, 40)
    .block(4080, G - 1250, 40, 90)
    .secret(3880, G - 1250, 200, 90)
    .egg(3960, G - 1200, true)
    .star(4030, G - 1210, true)
    .egg(4200, G - 1200)
    .enemy("bouncer", 4300, 4300, G - 1160)
    .flag(4420, G - 1160);
  return b.build();
}

// Level 12 – icy fjord: slippery ice, icicles and a frozen underwater path.
function level12() {
  const b = new LevelBuilder(12, "Frosty Fjord", "Slide, sink and smash the ice", "snow", 5800, 1150);
  b.start(120)
    .ground(0, 800)
    .egg(300, GY - 40)
    .sign(420, "Slippery ice ahead!")
    .ground(800, 1200, GY, "ice")
    .egg(1000, GY - 40)
    .ground(1200, 1900)
    .thorns(1290, 60)
    .egg(1320, GY - 140)
    .spring(1400, 3)
    .block(1520, GY - 360, 280, 40, "ice")
    .egg(1650, GY - 400, true)
    .star(1740, GY - 430, true)
    .rockfall(1580, GY - 300)
    .rockfall(1720, GY - 300)
    .egg(1650, GY - 40)
    .checkpoint(1770)
    .station(1860, "stone")
    .water(1900, GY + 14, 900, 266, true)
    .block(1900, GY + 280, 900, 200)
    .egg(2050, GY + 240)
    .crack(2250, GY + 80, 50, 200)
    .egg(2275, GY + 150)
    .egg(2400, GY + 240)
    .thorns(2500, 70, GY + 280)
    .egg(2535, GY + 160)
    .star(2620, GY + 200)
    .block(2660, GY + 200, 140, 80)
    .block(2720, GY + 130, 80, 70)
    .block(2760, GY + 70, 40, 60)
    .ground(2800, 3100)
    .station(2880, "normal")
    .checkpoint(2960)
    .ground(3100, 3500, GY, "ice")
    .egg(3300, GY - 40)
    .egg(3590, GY - 130)
    .ground(3680, 5800)
    .enemy("bug", 3800, 4100)
    .egg(3950, GY - 40)
    // Snow fort: smash in through one wall and out through the other.
    .block(4300, GY - 200, 360, 40)
    .crack(4300, GY - 160, 50, 160)
    .crack(4610, GY - 160, 50, 160)
    .egg(4450, GY - 40)
    .spring(4760, 1)
    .star(4480, GY - 260)
    .checkpoint(4840)
    .block(4900, GY - 380, 400, 40, "ice")
    .rockfall(4960, GY - 320)
    .rockfall(5080, GY - 320)
    .rockfall(5200, GY - 320)
    .egg(5140, GY - 40)
    .enemy("bouncer", 5450, 5450)
    .flag(5600);
  return b.build();
}

// Level 13 – castle ramparts: moat, tower button, secret cellar switch.
function level13() {
  const b = new LevelBuilder(13, "Castle Ramparts", "Open the castle gates", "castle", 6000, 1000);
  b.start(420)
    .ground(0, 1000)
    // Hidden room behind the wall at the very start – roll left!
    .block(0, GY - 300, 300, 60)
    .secret(0, GY - 240, 300, 240)
    .egg(120, GY - 40, true)
    .star(200, GY - 120, true)
    .sign(560, "Open the castle gates!")
    .egg(700, GY - 40)
    .water(1000, GY + 50, 300, 1000 - GY - 50, true)
    .moving(1020, GY - 30, 110, 170, 0, 3.6)
    .egg(1150, GY - 100)
    .ground(1300, 2400)
    .checkpoint(1360)
    .spring(1420, 2)
    .block(1480, GY - 260, 140, 260)
    .button(1530, 0, GY - 260)
    .egg(1590, GY - 300)
    .block(1720, GY - 460, 100, 340)
    .gate(1720, GY - 120, 100, 120)
    .egg(1900, GY - 40)
    .enemy("spiky", 1950, 2200)
    .egg(2080, GY - 150)
    .crusher(2260, 90)
    .egg(2305, GY - 40)
    // Rampart walkway with a secret cellar under a cracked floor.
    .ground(2400, 2500, GY - 100)
    .ground(2500, 3200, GY - 200)
    .checkpoint(2560, GY - 200)
    .block(2700, GY - 240, 40, 40)
    .egg(2830, GY - 240)
    .star(2850, GY - 330)
    .enemy("bug", 2760, 2930, GY - 200)
    .block(2950, GY - 240, 40, 40)
    .egg(3080, GY - 240)
    .sign(3120, "Something's under the floor...", GY - 200)
    .crack(3200, GY - 200, 120, 30)
    .ground(3200, 3320)
    .button(3235, 1)
    .spring(3290, 2)
    .ground(3320, 3700, GY - 200)
    .block(3600, -80, 100, GY - 320 + 80)
    .gate(3600, GY - 320, 100, 120)
    .ground(3700, 4700)
    .checkpoint(3780)
    .crusher(3950, 80, 0)
    .crusher(4100, 80, 0.8)
    .egg(4065, GY - 40)
    .enemy("spiky", 4300, 4550)
    .egg(4420, GY - 150)
    .block(4700, GY + 60, 500, 200)
    .thorns(4700, 500, GY + 60)
    .moving(4720, GY - 40, 110, 370, 0, 4.4)
    .egg(4960, GY - 110)
    .ground(5200, 6000)
    .checkpoint(5260)
    .enemy("bouncer", 5450, 5450)
    .egg(5600, GY - 40)
    .flag(5800);
  return b.build();
}

// Level 14 – inside the keep: balloon hall, upper corridor, two-gate puzzle.
function level14() {
  const b = new LevelBuilder(14, "Dungeon Keep", "Float, smash and unlock", "castle", 5600, 1000);
  b.start(120)
    .ceiling(0, 1000, 400)
    .ground(0, 1000)
    .egg(300, GY - 40)
    .rockfall(520, 420)
    .rockfall(660, 420)
    .egg(590, GY - 40)
    .sign(800, "Float up the tall hall!")
    .station(920, "balloon")
    .ground(1000, 1550)
    .thorns(1040, 510)
    .ledge(1200, 250, 100)
    .thorns(1200, 100, 276, "down")
    .egg(1250, 210)
    .egg(1420, 320)
    .egg(1060, 60, true)
    .star(1500, 70, true)
    .ground(1550, 2600, 380)
    .ceiling(1550, 2600, 100)
    .station(1620, "normal", 380)
    .egg(1720, 340)
    .station(1800, "stone", 380)
    .crack(1950, 100, 60, 280, true)
    .egg(2060, 340)
    .station(2160, "normal", 380)
    .rockfall(2300, 120)
    .rockfall(2420, 120)
    .egg(2360, 340)
    .ground(2600, 5600)
    .ceiling(2800, 5600, 400)
    .checkpoint(2700)
    .spring(2800, 1)
    .ledge(2900, GY - 200, 120)
    .button(2960, 0, GY - 200)
    .star(3010, GY - 260)
    .gate(3300, 400, 30, GY - 400)
    .egg(3400, GY - 40)
    .thorns(3450, 200)
    .ledge(3520, GY - 100, 60)
    .button(3550, 1, GY - 100)
    .egg(3550, GY - 150)
    .gate(3700, 400, 30, GY - 400)
    .checkpoint(3780)
    .rockfall(3900, 420)
    .rockfall(4000, 420)
    .rockfall(4100, 420)
    .egg(4050, GY - 40)
    .enemy("spiky", 4300, 4500)
    .egg(4400, GY - 150)
    .crusher(4650, 80)
    .egg(4690, GY - 40)
    .crack(4900, GY - 150, 70, 150)
    .egg(4935, GY - 60)
    .enemy("bug", 5000, 5200)
    .flag(5300);
  return b.build();
}

// Level 15 – factory floor: conveyor belts, presses and a gate button up a tower.
function level15() {
  const b = new LevelBuilder(15, "Gearworks Factory", "Ride the belts, beat the presses", "factory", 5800, 1000);
  b.start(120)
    .ground(0, 700)
    .egg(300, GY - 40)
    .sign(420, "Conveyor belts push you!")
    .belt(700, GY, 400, 140)
    .egg(900, GY - 40)
    .ground(1100, 1500)
    .thorns(1180, 60)
    .egg(1210, GY - 140)
    .crusher(1330, 90)
    .egg(1375, GY - 40)
    .moving(1520, GY - 60, 100, 0, -140, 3)
    .moving(1700, GY - 60, 100, 0, -140, 3, 0.5)
    .egg(1660, GY - 200)
    .ground(1900, 2100)
    .checkpoint(1960)
    .belt(2100, GY, 500, -150)
    .egg(2350, GY - 130)
    .ground(2600, 4400)
    .crack(2700, GY - 150, 60, 150)
    .egg(2730, GY - 50)
    .egg(2830, GY - 40)
    .moving(2880, GY - 20, 100, 0, -240, 4)
    .block(3000, GY - 260, 120, 260)
    .button(3060, 0, GY - 260)
    .star(3060, GY - 380)
    .block(3240, -80, 40, GY - 400 + 80)
    .gate(3240, GY - 400, 40, 400)
    .checkpoint(3320)
    .crusher(3400, 80, 0)
    .egg(3515, GY - 40)
    .crusher(3550, 80, 0.6)
    .egg(3665, GY - 40)
    .crusher(3700, 80, 1.2)
    .spring(3900, 2)
    .plank(3960, GY - 330, 300)
    .egg(4000, GY - 370, true)
    .star(4200, GY - 380, true)
    .enemy("spiky", 4050, 4300)
    .egg(4180, GY - 150)
    .belt(4400, GY, 300, 160)
    .ground(4700, 5800)
    .checkpoint(4760)
    .spring(4850, 2)
    .block(5000, GY - 240, 300, 40)
    .block(5260, GY - 200, 40, 200)
    .secret(5000, GY - 200, 260, 200)
    .egg(5100, GY - 40, true)
    .egg(5450, GY - 40)
    .flag(5620);
  return b.build();
}

// Level 16 – glacier caves: icicles, an ice wall, a balloon chasm and a frozen pool.
function level16() {
  const b = new LevelBuilder(16, "Glacier Caves", "Icicles, chasms and frozen pools", "snow", 6000, 1100);
  b.start(120)
    .ground(0, 900)
    .ceiling(300, 1900, 400, "ice")
    .egg(250, GY - 40)
    .rockfall(450, 420)
    .rockfall(560, 420)
    .rockfall(670, 420)
    .egg(615, GY - 40)
    .ground(900, 1500, GY, "ice")
    .thorns(1180, 60)
    .egg(1210, GY - 140)
    .ground(1500, 2000)
    .checkpoint(1560)
    .crack(1700, 400, 60, GY - 400)
    .egg(1730, GY - 60)
    .sign(1830, "Float over the chasm!")
    .station(1940, "balloon")
    .block(2000, GY + 200, 900, 200)
    .thorns(2000, 900, GY + 200)
    .ledge(2250, 300, 120, "ice")
    .thorns(2250, 120, 326, "down")
    .egg(2310, 260)
    .egg(2450, 500)
    .ledge(2550, 220, 120, "ice")
    .thorns(2550, 120, 246, "down")
    .egg(2610, 180)
    .star(2760, 120)
    .ground(2900, 3600, GY - 100)
    .station(2960, "normal", GY - 100)
    .checkpoint(3040, GY - 100)
    .sign(3180, "Bump blocks from below!", GY - 100)
    .crack(3300, GY - 260, 80, 80)
    .egg(3340, GY - 220, true)
    .ground(3600, 3800)
    .station(3700, "stone")
    // Iron-cracked floor: the Stone Ball dives into a frozen pool.
    .crack(3800, GY, 140, 40, true)
    .block(3940, GY - 400, 360, 440)
    .water(3800, GY + 40, 600, 240, true)
    .block(3800, GY + 280, 600, 200)
    .egg(3880, GY + 240)
    .thorns(4000, 70, GY + 280)
    .egg(4035, GY + 160)
    .egg(4150, GY + 240)
    .star(4100, GY + 200)
    .block(4220, GY + 200, 180, 80)
    .block(4300, GY + 130, 100, 70)
    .block(4350, GY + 70, 50, 60)
    .ground(4400, 4700)
    .station(4480, "normal")
    .checkpoint(4560)
    .ground(4700, 5100, GY, "ice")
    .enemy("bug", 4750, 5050)
    .egg(4900, GY - 130)
    .ground(5100, 5150)
    .block(5150, GY + 60, 300, 200)
    .thorns(5150, 300, GY + 60)
    .swing(5300, GY - 330, 280, 0.7, 3.2)
    .egg(5300, GY - 90)
    .star(5300, GY - 180)
    .ground(5450, 6000)
    .checkpoint(5520)
    .ceiling(5600, 5900, 380, "ice")
    .rockfall(5650, 400)
    .rockfall(5760, 400)
    .egg(5705, GY - 40)
    .flag(5850);
  return b.build();
}

// Level 17 – steamworks: belts against you, a two-gate lock and a balloon slalom.
function level17() {
  const b = new LevelBuilder(17, "Steamworks", "Two gates, one balloon ride", "factory", 6200, 1000);
  b.start(120)
    .ground(0, 600)
    .egg(300, GY - 40)
    .belt(600, GY, 360, 180)
    .egg(780, GY - 40)
    .egg(1030, GY - 120)
    .ground(1100, 1500)
    .checkpoint(1160)
    .belt(1500, GY, 500, -120)
    .crusher(1600, 80, 0)
    .egg(1720, GY - 40)
    .crusher(1800, 80, 0.7)
    .ground(2000, 3200)
    .checkpoint(2060)
    .moving(2130, GY - 20, 100, 0, -280, 4)
    .block(2250, GY - 300, 100, 300)
    .button(2300, 0, GY - 300)
    .egg(2300, GY - 340)
    .star(2300, GY - 430)
    .block(2480, -80, 40, GY - 400 + 80)
    .gate(2480, GY - 400, 40, 400)
    .crack(2600, GY - 100, 50, 100)
    .block(2600, GY - 160, 200, 60)
    .egg(2680, GY - 40)
    .button(2740, 1)
    .block(2900, -80, 40, GY - 400 + 80)
    .gate(2900, GY - 400, 40, 400)
    .checkpoint(3000)
    .station(3120, "balloon")
    .block(3200, GY + 60, 700, 200)
    .thorns(3200, 700, GY + 60)
    .block(3400, -80, 60, 460)
    .thorns(3400, 60, 380, "down")
    .block(3650, 470, 60, 400)
    .thorns(3650, 60, 470)
    .egg(3300, 500)
    .egg(3430, 520)
    .star(3550, 250)
    .egg(3680, 360)
    .egg(3820, 300)
    .ground(3900, 4200)
    .station(3960, "normal")
    .checkpoint(4040)
    .belt(4200, GY, 400, -160)
    .enemy("spiky", 4250, 4550)
    .egg(4400, GY - 150)
    .ground(4600, 5100)
    .crusher(4750, 80, 0)
    .egg(4865, GY - 40)
    .crusher(4900, 80, 0.6)
    .moving(5110, GY - 40, 100, 0, -200, 3.4)
    .moving(5280, GY - 240, 100, 0, 200, 3.4)
    .moving(5450, GY - 40, 100, 0, -200, 3.4, 0.5)
    .egg(5330, GY - 300)
    .star(5330, GY - 380)
    .ground(5600, 6200)
    .checkpoint(5660)
    .crack(5800, GY - 100, 80, 100)
    .egg(5840, GY - 50, true)
    .flag(6000);
  return b.build();
}

// Level 18 – stormy summit: swings over the abyss, rockfalls, ice and a hidden hollow.
function level18() {
  const G = 1360;
  const b = new LevelBuilder(18, "Summit Storm", "Swing across the abyss", "mountain", 5200, 1500);
  b.start(120, G)
    .ground(0, 700, G)
    .egg(300, G - 40)
    .ground(700, 1000, G - 100, "ice")
    .egg(850, G - 140)
    .ground(1000, 1400, G - 200)
    .checkpoint(1060, G - 200)
    .egg(1180, G - 240)
    .enemy("bouncer", 1280, 1280, G - 200)
    .swing(1600, G - 480, 260, 0.75, 3.0)
    .swing(1900, G - 520, 260, 0.75, 3.0, 110, 0.5)
    .egg(1600, G - 250)
    .egg(1900, G - 290)
    .ground(2100, 2200, G - 320)
    .checkpoint(2140, G - 320)
    // Fake ground: a hidden hollow under the path.
    .secret(2200, G - 320, 120, 180)
    .block(2200, G - 140, 120, 300)
    .spring(2260, 2, G - 140)
    .egg(2225, G - 180, true)
    .star(2295, G - 180, true)
    .ground(2320, 2600, G - 320)
    .block(2380, G - 700, 220, 40)
    .rockfall(2430, G - 640)
    .rockfall(2540, G - 640)
    .egg(2485, G - 360)
    .ground(2600, 2900, G - 320, "ice")
    .thorns(2760, 60, G - 320)
    .egg(2790, G - 460)
    .ground(2900, 3100, G - 320)
    .spring(3000, 3, G - 320)
    .ground(3100, 3240, G - 780)
    .egg(3170, G - 820)
    .moving(3280, G - 790, 100, 300, 0, 4.2)
    .star(3480, G - 900)
    .ground(3700, 4300, G - 860)
    .checkpoint(3760, G - 860)
    .enemy("spiky", 3850, 4100, G - 860)
    .egg(3975, G - 1000)
    .crack(4180, G - 1010, 60, 150)
    .egg(4210, G - 920)
    .ground(4450, 5200, G - 980)
    .checkpoint(4500, G - 980)
    .enemy("bouncer", 4700, 4700, G - 980)
    .egg(4800, G - 1020)
    .flag(5000, G - 980);
  return b.build();
}

// Level 19 – the hidden temple: a fake wall, a stone vault, a balloon shaft, secret cellars.
function level19() {
  const b = new LevelBuilder(19, "Hidden Temple", "Not every wall is real", "temple", 6000, 1100);
  b.start(120)
    .ceiling(0, 1400, 380)
    .ground(0, 1400)
    .egg(300, GY - 40)
    .sign(440, "Not every wall is real...")
    // The bottom of this wall is fake – just roll through.
    .block(700, 380, 60, 280)
    .secret(700, GY - 100, 60, 100)
    .egg(850, GY - 40)
    .rockfall(950, 400)
    .rockfall(1070, 400)
    .egg(1010, GY - 40)
    .crusher(1200, 80)
    .egg(1240, GY - 40)
    .ground(1400, 1700)
    .ceiling(1400, 2600, 380)
    .checkpoint(1460)
    .station(1580, "stone")
    .crack(1700, GY, 140, 40, true)
    .block(1700, GY + 200, 140, 200)
    .button(1725, 0, GY + 200)
    .station(1770, "normal", GY + 200)
    .spring(1815, 2, GY + 200)
    .egg(1770, GY + 160)
    .ground(1840, 2600)
    .gate(2200, 380, 30, GY - 380)
    .egg(2300, GY - 40)
    .checkpoint(2420)
    .station(2540, "balloon")
    // Balloon shaft up to the upper gallery.
    .ground(2600, 3000)
    .thorns(2640, 360)
    .ledge(2700, 450, 100)
    .thorns(2700, 100, 476, "down")
    .egg(2750, 410)
    .egg(2900, 600)
    .egg(2850, 200)
    .star(2650, 120)
    .ground(3000, 3400, 300)
    .ceiling(3000, 4200, 20)
    .station(3060, "normal", 300)
    .checkpoint(3140, 300)
    .egg(3250, 260)
    // Fake floor: drop into a hidden cellar.
    .secret(3400, 300, 120, 200)
    .block(3400, 500, 120, 700)
    .spring(3460, 2, 500)
    .egg(3425, 460, true)
    .star(3495, 460, true)
    .ground(3520, 4200, 300)
    .rockfall(3700, 40)
    .rockfall(3820, 40)
    .egg(3760, 260)
    .enemy("bug", 3900, 4150, 300)
    .ground(4200, 6000)
    .ceiling(4400, 6000, 380)
    .checkpoint(4300)
    .station(4420, "stone")
    .crack(4560, 380, 50, GY - 380, true)
    .egg(4660, GY - 40)
    .station(4700, "normal")
    .spring(4800, 1)
    .ledge(4900, GY - 200, 120)
    .button(4960, 1, GY - 200)
    .egg(4960, GY - 240)
    .gate(5100, 380, 30, GY - 380)
    .enemy("spiky", 5200, 5400)
    .egg(5300, GY - 150)
    .crusher(5500, 80)
    .egg(5540, GY - 40)
    .flag(5800);
  return b.build();
}

// Level 20 – the grand finale: every trick in one temple.
function level20() {
  const b = new LevelBuilder(20, "Heart of the Temple", "The grand finale", "temple", 7000, 1100);
  b.start(120)
    .ceiling(0, 1200, 380)
    .ground(0, 1300)
    .sign(260, "The final adventure!")
    .egg(380, GY - 40)
    .stone(520, 60, 60, 200, 0, 4)
    .egg(700, GY - 140)
    .crack(860, GY - 160, 70, 160)
    .egg(895, GY - 60)
    .rockfall(1020, 400)
    .rockfall(1130, 400)
    .egg(1075, GY - 40)
    .block(1220, GY - 120, 80, 120)
    .block(1300, GY + 60, 700, 300)
    .thorns(1300, 700, GY + 60)
    .swing(1500, GY - 400, 270, 0.7, 3.4)
    .swing(1800, GY - 400, 270, 0.7, 3.4, 110, 0.5)
    .egg(1500, GY - 170)
    .egg(1800, GY - 170)
    .star(1650, GY - 300)
    .ground(2000, 2400)
    .block(2000, GY - 120, 80, 120)
    .checkpoint(2140)
    .station(2300, "stone")
    .water(2400, GY + 14, 700, 266, true)
    .block(2400, GY + 280, 700, 200)
    .egg(2520, GY + 240)
    .crack(2650, GY + 80, 50, 200, true)
    .egg(2675, GY + 140)
    .thorns(2780, 70, GY + 280)
    .egg(2815, GY + 160)
    .crack(2890, GY + 200, 60, 80)
    .star(2920, GY + 240)
    .block(2950, GY + 200, 150, 80)
    .block(3020, GY + 130, 80, 70)
    .block(3060, GY + 70, 40, 60)
    .ground(3100, 4900)
    .ceiling(3100, 4200, 380)
    .station(3180, "normal")
    .checkpoint(3240)
    .spring(3300, 1)
    .ledge(3400, GY - 200, 140)
    .button(3470, 0, GY - 200)
    .rockfall(3470, 400)
    .egg(3420, GY - 240)
    .station(3640, "stone")
    .crack(3780, 380, 50, GY - 380, true)
    .egg(3880, GY - 40)
    .station(3960, "normal")
    .gate(4080, 380, 30, GY - 380)
    .checkpoint(4150)
    .station(4250, "balloon")
    .thorns(4320, 580)
    .ledge(4450, 470, 110)
    .thorns(4450, 110, 496, "down")
    .egg(4505, 430)
    .egg(4600, 600)
    .ledge(4700, 330, 110)
    .thorns(4700, 110, 356, "down")
    .egg(4755, 290)
    .egg(4400, 150, true)
    .ground(4900, 5420, 300)
    .ceiling(4900, 5800, 20)
    .station(4960, "normal", 300)
    .checkpoint(5040, 300)
    .egg(5150, 260)
    .enemy("bug", 5100, 5300, 300)
    .rockfall(5250, 40)
    .crack(5420, 300, 120, 40)
    .block(5420, 500, 120, 700)
    .spring(5480, 2, 500)
    .egg(5450, 460, true)
    .star(5510, 440, true)
    .ground(5540, 5800, 300)
    .egg(5650, 260)
    .ground(5800, 7000)
    .ceiling(6000, 7000, 380)
    .checkpoint(5900)
    .egg(5960, GY - 40)
    .enemy("bouncer", 6060, 6060)
    .spring(6180, 2)
    .block(6300, GY - 260, 320, 40)
    .block(6580, GY - 220, 40, 220)
    .secret(6300, GY - 220, 280, 220)
    .egg(6400, GY - 40, true)
    .star(6480, GY - 120, true)
    .crusher(6650, 80)
    .egg(6770, GY - 40)
    .flag(6860);
  return b.build(true);
}

export const LEVELS: LevelDef[] = [
  level1(),
  level2(),
  level3(),
  level4(),
  level5(),
  level6(),
  level7(),
  level8(),
  level9(),
  level10(),
  level11(),
  level12(),
  level13(),
  level14(),
  level15(),
  level16(),
  level17(),
  level18(),
  level19(),
  level20(),
];
