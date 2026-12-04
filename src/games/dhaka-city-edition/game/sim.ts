export const FIXED_DT = 1 / 60;
export const CITY_EDGE = 220;
export const WALK_SPEED = 5.2;
export const SPRINT_SPEED = 8.6;
export const VEHICLE_ACCEL = 10.5;
export const VEHICLE_MAX_SPEED = 22;

export type VehicleKind = "cng" | "leguna" | "rickshaw" | "motorcycle" | "bus" | "car" | "police";
export type MissionId = "survival" | "uttara-escape" | "cng-chaos" | "missing-wallet" | "rainy-day" | "old-dhaka";
export type MissionKind = "survive" | "reach" | "collect" | "escape";

export interface District {
  id: string;
  name: string;
  bangla: string;
  x: number;
  z: number;
  style: "old" | "modern" | "market" | "river" | "residential";
  density: number;
}

export const DISTRICTS: District[] = [
  { id: "uttara", name: "Uttara", bangla: "উত্তরা", x: -145, z: 145, style: "residential", density: 1.8 },
  { id: "mirpur", name: "Mirpur", bangla: "মিরপুর", x: 120, z: 145, style: "market", density: 1.4 },
  { id: "farmgate", name: "Farmgate", bangla: "ফার্মগেট", x: 0, z: 55, style: "market", density: 1.7 },
  { id: "dhanmondi", name: "Dhanmondi", bangla: "ধানমন্ডি", x: -135, z: -5, style: "residential", density: 0.8 },
  { id: "gulshan", name: "Gulshan · Banani", bangla: "গুলশান · বনানী", x: 115, z: 5, style: "modern", density: 0.9 },
  { id: "motijheel", name: "Motijheel", bangla: "মতিঝিল", x: 0, z: -85, style: "modern", density: 1.2 },
  { id: "old-dhaka", name: "Old Dhaka", bangla: "পুরান ঢাকা", x: 120, z: -120, style: "old", density: 1.6 },
  { id: "sadarghat", name: "Sadarghat", bangla: "সদরঘাট", x: -110, z: -175, style: "river", density: 1.1 },
];

export interface BuildingPlot {
  id: number;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  districtId: string;
}

function makeBuildings(): BuildingPlot[] {
  const plots: BuildingPlot[] = [];
  let id = 0;
  for (let ix = -4; ix < 4; ix++) {
    for (let iz = -4; iz < 4; iz++) {
      const x = ix * 50 + 25;
      const z = iz * 50 + 25;
      if (z < -185) continue;
      const district = DISTRICTS.reduce((closest, candidate) =>
        Math.hypot(candidate.x - x, candidate.z - z) < Math.hypot(closest.x - x, closest.z - z)
          ? candidate
          : closest,
      DISTRICTS[0]!);
      const seed = Math.abs(ix * 31 + iz * 17);
      const heightBase = district.style === "modern" ? 16 : district.style === "old" ? 7 : 10;
      plots.push({
        id: id++,
        x,
        z,
        width: 23 + (seed % 5),
        depth: 22 + ((seed * 3) % 6),
        height: heightBase + (seed % (district.style === "modern" ? 12 : 7)),
        districtId: district.id,
      });
    }
  }
  return plots;
}

export const CITY_BUILDINGS = makeBuildings();
export const MANHOLES: [number, number][] = [
  [-100, 50], [-50, 0], [0, 100], [100, 50], [-150, -100], [50, -150], [150, -50],
];

export interface MissionDefinition {
  id: MissionId;
  title: string;
  subtitle: string;
  objective: string;
  kind: MissionKind;
  start: [number, number];
  target: [number, number];
  targetName: string;
  duration: number;
  reward: number;
  requiredCount?: number;
  startInCng?: boolean;
  rainy?: boolean;
}

export const MISSIONS: MissionDefinition[] = [
  {
    id: "survival",
    title: "The Great Dhaka Survival",
    subtitle: "A monsoon afternoon, and every drain is suspect.",
    objective: "Stay on your feet and avoid the open manholes until the storm eases.",
    kind: "survive",
    start: [-135, -5],
    target: [-135, -5],
    targetName: "Dhanmondi",
    duration: 65,
    reward: 350,
    rainy: true,
  },
  {
    id: "uttara-escape",
    title: "Uttara Traffic Nightmare",
    subtitle: "The jam is moving. Barely.",
    objective: "Drive through the northbound jam and reach the flyover exit.",
    kind: "reach",
    start: [-180, 145],
    target: [170, 145],
    targetName: "Uttara Flyover Exit",
    duration: 95,
    reward: 650,
    startInCng: true,
  },
  {
    id: "cng-chaos",
    title: "CNG Chaos",
    subtitle: "One little three-wheeler. One very big city.",
    objective: "Take the CNG from Farmgate to the Motijheel tea stall.",
    kind: "reach",
    start: [0, 55],
    target: [25, -100],
    targetName: "Motijheel Tea Stall",
    duration: 100,
    reward: 500,
    startInCng: true,
  },
  {
    id: "missing-wallet",
    title: "The Missing Wallet",
    subtitle: "Four clues are scattered through the old lanes.",
    objective: "Find four marked cash bundles around Old Dhaka.",
    kind: "collect",
    start: [120, -120],
    target: [120, -120],
    targetName: "Old Dhaka Market",
    duration: 120,
    reward: 750,
    requiredCount: 4,
  },
  {
    id: "rainy-day",
    title: "Rainy Day Disaster",
    subtitle: "The streets are turning into canals.",
    objective: "Drive from Farmgate to Sadarghat without running out of time.",
    kind: "reach",
    start: [0, 55],
    target: [-110, -175],
    targetName: "Sadarghat Ghat",
    duration: 115,
    reward: 850,
    startInCng: true,
    rainy: true,
  },
  {
    id: "old-dhaka",
    title: "Old Dhaka Escape",
    subtitle: "Wrong turn, narrow lane, police behind you.",
    objective: "Reach the riverfront safe point and lose the patrol.",
    kind: "escape",
    start: [120, -120],
    target: [-110, -175],
    targetName: "Sadarghat Safe Point",
    duration: 110,
    reward: 1100,
    startInCng: true,
  },
];

export interface InputState {
  moveX: number;
  moveY: number;
  lookX: number;
  lookY: number;
  sprint: boolean;
  crouch: boolean;
  jumpPressed: boolean;
  enterPressed: boolean;
  interactPressed: boolean;
  attackPressed: boolean;
  hornPressed: boolean;
  accelerate: boolean;
  brake: boolean;
}

export function createInput(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    lookX: 0,
    lookY: 0,
    sprint: false,
    crouch: false,
    jumpPressed: false,
    enterPressed: false,
    interactPressed: false,
    attackPressed: false,
    hornPressed: false,
    accelerate: false,
    brake: false,
  };
}

export interface VehicleState {
  id: string;
  kind: VehicleKind;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  active: boolean;
}

export interface TrafficUnit extends VehicleState {
  axis: "x" | "z";
  lane: number;
  direction: 1 | -1;
  baseSpeed: number;
}

export interface Pedestrian {
  id: number;
  x: number;
  z: number;
  yaw: number;
  axis: "x" | "z";
  lane: number;
  direction: 1 | -1;
  speed: number;
  fear: number;
}

export interface Pickup {
  id: number;
  x: number;
  z: number;
  taken: boolean;
}

export interface PoliceUnit {
  id: number;
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

export interface MissionRun {
  id: MissionId;
  status: "active" | "complete" | "failed";
  elapsed: number;
  timeLeft: number;
  collected: number;
}

export type CityEvent =
  | { type: "cash"; amount: number }
  | { type: "impact" }
  | { type: "footstep" }
  | { type: "horn" }
  | { type: "attack" }
  | { type: "wanted"; level: number }
  | { type: "mission-complete"; id: MissionId; reward: number }
  | { type: "mission-failed"; id: MissionId }
  | { type: "message"; text: string };

export interface CityGame {
  gameTime: number;
  dayTime: number;
  rain: boolean;
  money: number;
  wanted: number;
  crimeCooldown: number;
  wantedDecay: number;
  cameraYaw: number;
  cameraPitch: number;
  player: {
    x: number;
    z: number;
    y: number;
    yaw: number;
    vx: number;
    vz: number;
    jumpVelocity: number;
    health: number;
    stamina: number;
    crouched: boolean;
    footstepTime: number;
    impactCooldown: number;
    manholeCooldown: number;
    vehicle: VehicleState | null;
  };
  traffic: TrafficUnit[];
  pedestrians: Pedestrian[];
  police: PoliceUnit[];
  pickups: Pickup[];
  activeMission: MissionRun | null;
  completedMissions: MissionId[];
  events: CityEvent[];
  currentDistrict: string;
}

const TRAFFIC_KINDS: VehicleKind[] = [
  "cng", "cng", "rickshaw", "bus", "cng", "motorcycle", "leguna", "car",
  "rickshaw", "cng", "bus", "motorcycle", "car", "cng", "leguna", "rickshaw", "police",
];

function makeTraffic(): TrafficUnit[] {
  return TRAFFIC_KINDS.map((kind, i) => {
    const axis: "x" | "z" = i % 2 === 0 ? "x" : "z";
    const nearUttara = i < 6;
    const lane = nearUttara ? 125 + (i % 3) * 7 : (Math.floor(i / 2) % 7 - 3) * 50 + (i % 2 ? 5 : -5);
    const x = nearUttara ? -190 + i * 18 : (Math.floor(i / 2) % 7 - 3) * 50;
    const z = nearUttara ? lane : (i % 2 ? lane : 0);
    const direction: 1 | -1 = i % 3 === 0 ? -1 : 1;
    const speed = nearUttara ? 2.2 + (i % 3) * 0.45 : 5 + (i % 4) * 0.8;
    return {
      id: `traffic-${i}`,
      kind,
      x,
      z,
      yaw: axis === "x" ? (direction === 1 ? Math.PI / 2 : -Math.PI / 2) : direction === 1 ? 0 : Math.PI,
      speed,
      active: false,
      axis,
      lane,
      direction,
      baseSpeed: speed,
    };
  });
}

function makePedestrians(): Pedestrian[] {
  return Array.from({ length: 18 }, (_, i) => {
    const axis: "x" | "z" = i % 2 === 0 ? "x" : "z";
    const district = DISTRICTS[i % DISTRICTS.length]!;
    const lane = Math.round((axis === "x" ? district.z : district.x) / 50) * 50 + (i % 3 - 1) * 2;
    return {
      id: i,
      x: district.x + ((i * 13) % 27) - 13,
      z: district.z + ((i * 7) % 23) - 11,
      yaw: axis === "x" ? 0 : Math.PI / 2,
      axis,
      lane,
      direction: i % 2 === 0 ? 1 : -1,
      speed: 0.7 + (i % 4) * 0.12,
      fear: 0,
    };
  });
}

const PICKUP_POSITIONS: [number, number][] = [
  [-140, 148], [-92, 48], [123, 143], [-126, -12], [110, 0], [1, -82],
  [134, -117], [-101, -170], [54, -33], [-37, 145],
];

export function createCityGame(): CityGame {
  return {
    gameTime: 0,
    dayTime: 16.4,
    rain: false,
    money: 650,
    wanted: 0,
    crimeCooldown: 0,
    wantedDecay: 0,
    cameraYaw: 0,
    cameraPitch: 0.18,
    player: {
      x: -145,
      z: 115,
      y: 0,
      yaw: 0,
      vx: 0,
      vz: 0,
      jumpVelocity: 0,
      health: 100,
      stamina: 100,
      crouched: false,
      footstepTime: 0,
      impactCooldown: 0,
      manholeCooldown: 0,
      vehicle: null,
    },
    traffic: makeTraffic(),
    pedestrians: makePedestrians(),
    police: [],
    pickups: PICKUP_POSITIONS.map(([x, z], id) => ({ id, x, z, taken: false })),
    activeMission: null,
    completedMissions: [],
    events: [],
    currentDistrict: "Ring Road",
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function distance(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function nearestDistrict(x: number, z: number): string {
  let closest = DISTRICTS[0]!;
  let nearest = distance(x, z, closest.x, closest.z);
  for (const district of DISTRICTS.slice(1)) {
    const d = distance(x, z, district.x, district.z);
    if (d < nearest) {
      closest = district;
      nearest = d;
    }
  }
  return nearest < 70 ? closest.name : "Ring Road";
}

function insideBuilding(x: number, z: number, margin = 1): boolean {
  return CITY_BUILDINGS.some((b) =>
    Math.abs(x - b.x) < b.width * 0.5 + margin && Math.abs(z - b.z) < b.depth * 0.5 + margin,
  );
}

function addWanted(game: CityGame, amount = 1): void {
  const next = clamp(game.wanted + amount, 0, 5);
  if (next !== game.wanted) {
    game.wanted = next;
    game.events.push({ type: "wanted", level: next });
  }
  game.crimeCooldown = 22;
  game.wantedDecay = 0;
}

function setMissionFailed(game: CityGame): void {
  const mission = game.activeMission;
  if (!mission || mission.status !== "active") return;
  mission.status = "failed";
  game.events.push({ type: "mission-failed", id: mission.id });
}

function setMissionComplete(game: CityGame): void {
  const run = game.activeMission;
  if (!run || run.status !== "active") return;
  const definition = MISSIONS.find((item) => item.id === run.id);
  if (!definition) return;
  run.status = "complete";
  game.money += definition.reward;
  if (!game.completedMissions.includes(run.id)) game.completedMissions.push(run.id);
  game.events.push({ type: "mission-complete", id: run.id, reward: definition.reward });
}

function startInVehicle(game: CityGame, kind: VehicleKind, x: number, z: number): void {
  game.player.vehicle = {
    id: `mission-${game.gameTime}`,
    kind,
    x,
    z,
    yaw: 0,
    speed: 0,
    active: true,
  };
  game.player.x = x;
  game.player.z = z;
}

export function startMission(game: CityGame, id: MissionId): void {
  const definition = MISSIONS.find((item) => item.id === id);
  if (!definition) return;
  game.activeMission = {
    id,
    status: "active",
    elapsed: 0,
    timeLeft: definition.duration,
    collected: 0,
  };
  game.player.vehicle = null;
  game.player.x = definition.start[0];
  game.player.z = definition.start[1];
  game.player.y = 0;
  game.player.vx = 0;
  game.player.vz = 0;
  game.player.health = 100;
  game.player.stamina = 100;
  game.wanted = id === "old-dhaka" ? 2 : 0;
  game.police = [];
  game.rain = definition.rainy ?? false;
  if (definition.startInCng) startInVehicle(game, "cng", definition.start[0], definition.start[1]);
  game.events.push({ type: "message", text: `Mission started · ${definition.title}` });
}

export function clearMission(game: CityGame): void {
  game.activeMission = null;
  game.rain = false;
}

function interact(game: CityGame): void {
  if (game.player.vehicle) {
    const mounted = game.player.vehicle;
    const trafficVehicle = game.traffic.find((vehicle) => vehicle.id === mounted.id);
    if (trafficVehicle) {
      trafficVehicle.active = false;
      trafficVehicle.x = mounted.x;
      trafficVehicle.z = mounted.z;
      trafficVehicle.yaw = mounted.yaw;
      trafficVehicle.speed = 0;
    }
    game.player.vehicle = null;
    game.events.push({ type: "message", text: "Back on foot" });
    return;
  }
  const nearest = game.traffic
    .filter((vehicle) => !vehicle.active)
    .sort((a, b) => distance(a.x, a.z, game.player.x, game.player.z) - distance(b.x, b.z, game.player.x, game.player.z))[0];
  if (nearest && distance(nearest.x, nearest.z, game.player.x, game.player.z) < 4.5) {
    nearest.active = true;
    game.player.vehicle = { ...nearest, active: true };
    game.player.x = nearest.x;
    game.player.z = nearest.z;
    game.player.yaw = nearest.yaw;
    game.events.push({ type: "message", text: `You hopped into a ${nearest.kind}` });
    return;
  }
  if (distance(game.player.x, game.player.z, 25, -100) < 8) {
    if (game.money >= 25) {
      game.money -= 25;
      game.player.health = Math.min(100, game.player.health + 20);
      game.player.stamina = Math.min(100, game.player.stamina + 35);
      game.events.push({ type: "message", text: "Cha break · health and stamina restored" });
    } else {
      game.events.push({ type: "message", text: "The tea stall wants ৳25" });
    }
    return;
  }
  game.events.push({ type: "message", text: "No nearby ride or stall" });
}

function updateTraffic(game: CityGame, dt: number): void {
  for (const vehicle of game.traffic) {
    if (vehicle.active) continue;
    const inUttara = vehicle.z > 110 && vehicle.z < 180;
    const jam = inUttara ? 0.26 : 1;
    vehicle.speed += (vehicle.baseSpeed * jam - vehicle.speed) * Math.min(1, dt * 1.4);
    if (vehicle.axis === "x") {
      vehicle.x += vehicle.speed * vehicle.direction * dt;
      vehicle.z = vehicle.lane;
      if (vehicle.x > 205) vehicle.x = -205;
      if (vehicle.x < -205) vehicle.x = 205;
      vehicle.yaw = vehicle.direction === 1 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      vehicle.z += vehicle.speed * vehicle.direction * dt;
      vehicle.x = vehicle.lane;
      if (vehicle.z > 205) vehicle.z = -205;
      if (vehicle.z < -205) vehicle.z = 205;
      vehicle.yaw = vehicle.direction === 1 ? 0 : Math.PI;
    }
  }
}

function updatePedestrians(game: CityGame, dt: number): void {
  for (const person of game.pedestrians) {
    person.fear = Math.max(0, person.fear - dt);
    const nearPlayer = distance(person.x, person.z, game.player.x, game.player.z) < (game.player.vehicle ? 10 : 4);
    if (nearPlayer && (game.player.vehicle?.speed ?? 0) > 8) person.fear = 2.5;
    const speed = person.speed * (person.fear > 0 ? 3.2 : 1);
    if (person.axis === "x") {
      person.x += speed * person.direction * dt;
      person.z = person.lane;
      if (Math.abs(person.x - game.player.x) > 180) person.direction *= -1;
      person.yaw = person.direction === 1 ? Math.PI / 2 : -Math.PI / 2;
    } else {
      person.z += speed * person.direction * dt;
      person.x = person.lane;
      if (Math.abs(person.z - game.player.z) > 180) person.direction *= -1;
      person.yaw = person.direction === 1 ? 0 : Math.PI;
    }
    if (game.player.vehicle && distance(person.x, person.z, game.player.x, game.player.z) < 2.4 && person.fear <= 0) {
      person.fear = 4;
      if ((game.player.vehicle.speed ?? 0) > 9) addWanted(game);
    }
  }
}

function updatePlayer(game: CityGame, input: InputState, dt: number): void {
  const player = game.player;
  game.cameraYaw += input.lookX;
  game.cameraPitch = clamp(game.cameraPitch + input.lookY, -0.02, 0.55);
  if (input.enterPressed || input.interactPressed) interact(game);
  player.crouched = input.crouch;

  if (input.hornPressed) {
    game.events.push({ type: "horn" });
    for (const person of game.pedestrians) {
      if (distance(person.x, person.z, player.x, player.z) < 24) person.fear = 3.2;
    }
    const nearPolice = game.traffic.some((vehicle) =>
      vehicle.kind === "police" && distance(vehicle.x, vehicle.z, player.x, player.z) < 30,
    );
    if (nearPolice) addWanted(game);
  }
  if (input.attackPressed && !player.vehicle) {
    game.events.push({ type: "attack" });
    for (const person of game.pedestrians) {
      if (distance(person.x, person.z, player.x, player.z) < 7) person.fear = 5;
    }
    addWanted(game);
  }

  if (player.vehicle) {
    const vehicle = player.vehicle;
    const axisThrottle = clamp(-input.moveY, -1, 1);
    const throttle = input.accelerate ? 1 : axisThrottle;
    const braking = input.brake || input.moveY > 0.45;
    const wetGrip = game.rain ? 0.72 : 1;
    vehicle.speed += throttle * VEHICLE_ACCEL * dt;
    if (braking) vehicle.speed -= Math.sign(vehicle.speed || 1) * 22 * dt;
    vehicle.speed *= Math.exp(-(braking ? 2.7 : 0.8) * dt);
    vehicle.speed = clamp(vehicle.speed, -7, VEHICLE_MAX_SPEED);
    const steerFactor = clamp(Math.abs(vehicle.speed) / 3, 0.16, 1);
    vehicle.yaw += input.moveX * steerFactor * wetGrip * 1.35 * dt * (vehicle.speed < 0 ? -1 : 1);
    const nextX = vehicle.x + Math.sin(vehicle.yaw) * vehicle.speed * dt;
    const nextZ = vehicle.z + Math.cos(vehicle.yaw) * vehicle.speed * dt;
    if (Math.abs(nextX) < CITY_EDGE && Math.abs(nextZ) < CITY_EDGE && !insideBuilding(nextX, nextZ, 1.5)) {
      vehicle.x = nextX;
      vehicle.z = nextZ;
    } else {
      vehicle.speed *= -0.22;
      player.health = Math.max(0, player.health - Math.min(12, Math.abs(vehicle.speed) * 0.45));
      if (player.impactCooldown <= 0) {
        game.events.push({ type: "impact" });
        player.impactCooldown = 0.7;
      }
    }
    player.x = vehicle.x;
    player.z = vehicle.z;
    player.yaw = vehicle.yaw;
    for (const other of game.traffic) {
      if (!other.active && distance(vehicle.x, vehicle.z, other.x, other.z) < 2.7) {
        vehicle.speed *= 0.68;
        if (Math.abs(vehicle.speed) > 8 && player.impactCooldown <= 0) {
          game.events.push({ type: "impact" });
          player.impactCooldown = 0.7;
          addWanted(game);
        }
      }
    }
    const selected = game.traffic.find((item) => item.id === vehicle.id);
    if (selected) {
      selected.x = vehicle.x;
      selected.z = vehicle.z;
      selected.yaw = vehicle.yaw;
      selected.speed = vehicle.speed;
    }
  } else {
    const fwd = -input.moveY;
    const strafe = input.moveX;
    const mag = Math.hypot(fwd, strafe);
    const amount = mag > 1 ? 1 / mag : 1;
    const forwardX = Math.sin(game.cameraYaw);
    const forwardZ = Math.cos(game.cameraYaw);
    const rightX = Math.cos(game.cameraYaw);
    const rightZ = -Math.sin(game.cameraYaw);
    const dx = (forwardX * fwd + rightX * strafe) * amount;
    const dz = (forwardZ * fwd + rightZ * strafe) * amount;
    const sprinting = input.sprint && player.stamina > 1 && mag > 0.05;
    const maxSpeed = sprinting ? SPRINT_SPEED : WALK_SPEED;
    if (sprinting) player.stamina = Math.max(0, player.stamina - 21 * dt);
    else player.stamina = Math.min(100, player.stamina + 12 * dt);
    const desiredVx = dx * (player.crouched ? 2 : maxSpeed);
    const desiredVz = dz * (player.crouched ? 2 : maxSpeed);
    const blend = 1 - Math.exp(-10 * dt);
    player.vx += (desiredVx - player.vx) * blend;
    player.vz += (desiredVz - player.vz) * blend;
    const nx = player.x + player.vx * dt;
    const nz = player.z + player.vz * dt;
    if (Math.abs(nx) < CITY_EDGE && !insideBuilding(nx, player.z, 0.5)) player.x = nx;
    if (Math.abs(nz) < CITY_EDGE && !insideBuilding(player.x, nz, 0.5)) player.z = nz;
    if (Math.hypot(player.vx, player.vz) > 0.25) {
      player.yaw = Math.atan2(player.vx, player.vz);
      player.footstepTime -= dt;
      if (player.footstepTime <= 0) {
        game.events.push({ type: "footstep" });
        player.footstepTime = sprinting ? 0.34 : 0.54;
      }
    }
    if (input.jumpPressed && player.y <= 0.01) player.jumpVelocity = 5.5;
    player.y += player.jumpVelocity * dt;
    player.jumpVelocity -= 14 * dt;
    if (player.y < 0) {
      player.y = 0;
      player.jumpVelocity = 0;
    }
  }

  player.impactCooldown = Math.max(0, player.impactCooldown - dt);
  player.manholeCooldown = Math.max(0, player.manholeCooldown - dt);
  if (!player.vehicle && player.y <= 0.01 && player.manholeCooldown <= 0) {
    const openManhole = MANHOLES.find(([x, z]) => distance(player.x, player.z, x, z) < 1.25);
    if (openManhole) {
      player.health = Math.max(0, player.health - 28);
      player.manholeCooldown = 1.2;
      game.events.push({ type: "impact" });
      game.events.push({ type: "message", text: "Careful—open manhole!" });
    }
  }
  if (player.health <= 0) {
    player.health = 100;
    player.vehicle = null;
    player.x = -145;
    player.z = 115;
    game.money = Math.max(0, game.money - 100);
    setMissionFailed(game);
    game.events.push({ type: "message", text: "You got caught in the chaos. Back to the ring road." });
  }
}

function updatePolice(game: CityGame, dt: number): void {
  while (game.wanted > 0 && game.police.length < Math.min(game.wanted, 3)) {
    const id = game.police.length;
    game.police.push({
      id,
      x: game.player.x + (id % 2 ? -1 : 1) * (27 + id * 8),
      z: game.player.z - 34 - id * 11,
      yaw: 0,
      speed: 0,
    });
  }
  for (const officer of game.police) {
    const d = distance(officer.x, officer.z, game.player.x, game.player.z);
    if (game.wanted > 0) {
      const targetYaw = Math.atan2(game.player.x - officer.x, game.player.z - officer.z);
      const turn = Math.atan2(Math.sin(targetYaw - officer.yaw), Math.cos(targetYaw - officer.yaw));
      officer.yaw += clamp(turn, -2.2 * dt, 2.2 * dt);
      officer.speed += ((d > 12 ? 10 + game.wanted * 1.3 : 0) - officer.speed) * Math.min(1, dt * 2.4);
      officer.x += Math.sin(officer.yaw) * officer.speed * dt;
      officer.z += Math.cos(officer.yaw) * officer.speed * dt;
      if (d < 3.8) game.player.health = Math.max(0, game.player.health - 5 * dt);
    } else {
      officer.speed *= Math.exp(-2 * dt);
      officer.x += Math.sin(officer.yaw) * officer.speed * dt;
      officer.z += Math.cos(officer.yaw) * officer.speed * dt;
    }
  }
  if (game.wanted > 0) {
    game.crimeCooldown = Math.max(0, game.crimeCooldown - dt);
    const nearest = game.police.reduce((best, officer) => Math.min(best, distance(officer.x, officer.z, game.player.x, game.player.z)), Infinity);
    if (game.crimeCooldown <= 0 && nearest > 44) {
      game.wantedDecay += dt;
      if (game.wantedDecay >= 16) {
        game.wanted = Math.max(0, game.wanted - 1);
        game.wantedDecay = 0;
        game.events.push({ type: "wanted", level: game.wanted });
      }
    } else {
      game.wantedDecay = 0;
    }
  } else {
    game.police.length = 0;
  }
}

function updatePickups(game: CityGame): void {
  for (const pickup of game.pickups) {
    if (pickup.taken || distance(game.player.x, game.player.z, pickup.x, pickup.z) > 2.2) continue;
    pickup.taken = true;
    game.money += 100;
    const run = game.activeMission;
    if (run?.status === "active" && run.id === "missing-wallet") run.collected++;
    game.events.push({ type: "cash", amount: 100 });
  }
}

function updateMission(game: CityGame, dt: number): void {
  const run = game.activeMission;
  if (!run || run.status !== "active") return;
  const definition = MISSIONS.find((item) => item.id === run.id);
  if (!definition) return;
  run.elapsed += dt;
  run.timeLeft = Math.max(0, definition.duration - run.elapsed);
  const targetDistance = distance(game.player.x, game.player.z, definition.target[0], definition.target[1]);
  if (run.id === "survival" && run.elapsed >= definition.duration) setMissionComplete(game);
  if (run.id === "missing-wallet" && run.collected >= (definition.requiredCount ?? 4)) setMissionComplete(game);
  if (run.id === "old-dhaka" && targetDistance < 9 && game.wanted === 0) setMissionComplete(game);
  if (run.id !== "survival" && run.id !== "missing-wallet" && run.id !== "old-dhaka" && targetDistance < 9) {
    setMissionComplete(game);
  }
  if (run.timeLeft <= 0 && run.status === "active") setMissionFailed(game);
}

export function stepCityGame(game: CityGame, rawDt: number, input: InputState): void {
  const dt = clamp(rawDt, 0, 0.05);
  if (dt === 0) return;
  game.gameTime += dt;
  game.dayTime = (game.dayTime + dt * 0.012) % 24;
  game.currentDistrict = nearestDistrict(game.player.x, game.player.z);
  updateTraffic(game, dt);
  updatePlayer(game, input, dt);
  updatePedestrians(game, dt);
  updatePolice(game, dt);
  updatePickups(game);
  updateMission(game, dt);
  if (game.activeMission?.status === "active" && game.activeMission.id === "old-dhaka" && game.activeMission.timeLeft <= 0) {
    setMissionFailed(game);
  }
}