export type Form = "normal" | "stone" | "balloon";
export type Theme = "field" | "forest" | "hills" | "river" | "cave";
export type SolidKind = "grass" | "rock" | "ice" | "wood";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SolidDef extends Rect {
  kind: SolidKind;
  oneWay?: boolean;
}

/** Platform that glides between (x,y) and (x+dx, y+dy). One-way (land from above). */
export interface MovingDef {
  x: number;
  y: number;
  w: number;
  dx: number;
  dy: number;
  period: number;
  phase?: number;
}

/** Platform hanging from a rope that swings around a pivot. */
export interface SwingDef {
  px: number;
  py: number;
  len: number;
  amp: number;
  period: number;
  w: number;
  phase?: number;
}

/** Solid stone that slides back and forth. It pushes (and can crush) the ball. */
export interface StoneDef extends Rect {
  dx: number;
  dy: number;
  period: number;
  phase?: number;
}

/** Heavy stone that waits, shakes as a warning, slams down, then rises. */
export interface CrusherDef extends Rect {
  drop: number;
  wait: number;
  offset?: number;
}

export interface ThornDef {
  x: number;
  y: number;
  w: number;
  dir?: "up" | "down";
}

export interface WaterDef extends Rect {
  deep: boolean;
}

export interface EnemyDef {
  kind: "bug" | "bouncer" | "spiky";
  x: number;
  y: number;
  minX: number;
  maxX: number;
}

export interface SpringDef {
  x: number;
  y: number;
  power: 1 | 2 | 3;
}

export interface ItemDef {
  x: number;
  y: number;
  hidden?: boolean;
}

export interface PointDef {
  x: number;
  y: number;
}

export interface StationDef extends PointDef {
  form: Form;
}

export interface SignDef extends PointDef {
  text: string;
}

export type DecoKind =
  "tree" | "pine" | "bush" | "flower" | "mushroom" | "rock" | "crystal" | "reed" | "grass";

export interface DecoDef {
  kind: DecoKind;
  x: number;
  y: number;
  s: number;
  c: number;
}

export interface LevelDef {
  id: number;
  name: string;
  subtitle: string;
  theme: Theme;
  width: number;
  height: number;
  start: PointDef;
  flag: PointDef;
  solids: SolidDef[];
  moving: MovingDef[];
  swings: SwingDef[];
  stones: StoneDef[];
  crushers: CrusherDef[];
  thorns: ThornDef[];
  water: WaterDef[];
  waterfalls: Rect[];
  enemies: EnemyDef[];
  springs: SpringDef[];
  eggs: ItemDef[];
  stars: ItemDef[];
  checkpoints: PointDef[];
  stations: StationDef[];
  signs: SignDef[];
  decos: DecoDef[];
  requiredEggs: number;
  final?: boolean;
}

export interface HudState {
  lives: number;
  eggs: number;
  eggsRequired: number;
  eggsTotal: number;
  stars: number;
  starsTotal: number;
  score: number;
  form: Form;
  stationForm: Form | null;
}

export interface LevelResult {
  levelId: number;
  eggs: number;
  eggsTotal: number;
  stars: number;
  starsTotal: number;
  score: number;
  lives: number;
  final: boolean;
}

export type Trail = "none" | "sparkle" | "rainbow";

export type EngineEvent =
  | { type: "complete"; result: LevelResult }
  | { type: "gameover"; score: number }
  | { type: "pause" }
  | { type: "toast"; text: string };
