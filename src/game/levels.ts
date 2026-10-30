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
  return b.build(true);
}

export const LEVELS: LevelDef[] = [level1(), level2(), level3(), level4(), level5()];
