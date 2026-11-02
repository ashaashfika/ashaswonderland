export interface PowerDef { id: string; good: boolean; icon: string; name: string; desc: string; weight: number; dur?: number }

export const POWERS: PowerDef[] = [
  { id: "long", good: true, icon: "📏", name: "Long Paddle", desc: "Wider paddle for a while.", weight: 10, dur: 15 },
  { id: "multi", good: true, icon: "🎱", name: "Multiball", desc: "Splits every ball into three.", weight: 8 },
  { id: "burst", good: true, icon: "🎆", name: "10+ Ball Burst", desc: "Fires a fan of ten tiny balls.", weight: 2 },
  { id: "big", good: true, icon: "🟠", name: "Big Ball", desc: "Bigger, easier-to-hit ball.", weight: 6, dur: 12 },
  { id: "fire", good: true, icon: "🔥", name: "Fireball", desc: "Burns straight through bricks.", weight: 4, dur: 8 },
  { id: "explode", good: true, icon: "💣", name: "Explosive Ball", desc: "Every hit blasts nearby bricks.", weight: 4, dur: 10 },
  { id: "laser", good: true, icon: "🔦", name: "Laser Gun", desc: "Paddle auto-fires twin lasers.", weight: 6, dur: 12 },
  { id: "electric", good: true, icon: "⚡", name: "Electric Gun", desc: "Bolts that chain to nearby bricks.", weight: 4, dur: 10 },
  { id: "scatter", good: true, icon: "🎯", name: "Scatter Gun", desc: "Fires a wide spread of pellets.", weight: 4, dur: 10 },
  { id: "rocket", good: true, icon: "🚀", name: "Rockets", desc: "Three rockets that blow up clusters.", weight: 3 },
  { id: "magnet", good: true, icon: "🧲", name: "Magnet Paddle", desc: "Catch the ball, tap to release.", weight: 5, dur: 15 },
  { id: "slow", good: true, icon: "🐢", name: "Slow Motion", desc: "Ball slows right down.", weight: 6, dur: 10 },
  { id: "life", good: true, icon: "❤️", name: "Extra Life", desc: "One more life.", weight: 2 },
  { id: "shield", good: true, icon: "🛡️", name: "Shield", desc: "Saves one missed ball, blocks flowerpots.", weight: 5, dur: 20 },
  { id: "super", good: true, icon: "💪", name: "Super Ball", desc: "Double damage to tough bricks.", weight: 4, dur: 12 },
  { id: "rainbow", good: true, icon: "🌈", name: "Rainbow Ball", desc: "Random elemental power.", weight: 3 },
  { id: "mult", good: true, icon: "⭐", name: "Score x2", desc: "Double points.", weight: 5, dur: 15 },
  { id: "coins", good: true, icon: "🪙", name: "Bonus Rain", desc: "A shower of coins falls.", weight: 4 },
  { id: "freeze", good: true, icon: "🧊", name: "Freeze", desc: "Stops moving bricks & gnome throws.", weight: 3, dur: 8 },
  { id: "pulse", good: true, icon: "💫", name: "Protect Pulse", desc: "Clears all falling hazards.", weight: 3 },
  { id: "lightning", good: true, icon: "🌩️", name: "Lightning Strike", desc: "Zaps six random bricks at once.", weight: 4 },
  { id: "meteor", good: true, icon: "☄️", name: "Meteor Shower", desc: "Meteors blast the board.", weight: 2 },
  { id: "ghost", good: true, icon: "👻", name: "Ghost Ball", desc: "Phases through everything, even metal.", weight: 3, dur: 7 },
  { id: "homing", good: true, icon: "🎯", name: "Homing Ball", desc: "Ball curves toward bricks.", weight: 4, dur: 10 },
  { id: "auto", good: true, icon: "🤖", name: "Auto Paddle", desc: "Paddle follows the ball by itself.", weight: 3, dur: 8 },
  { id: "coinmag", good: true, icon: "🧲", name: "Coin Magnet", desc: "Pulls coins and items to you.", weight: 4, dur: 15 },
  { id: "invisible", good: false, icon: "🫥", name: "Vanishing Ball", desc: "Ball fades in and out.", weight: 3, dur: 7 },
  { id: "zigzag", good: false, icon: "〰️", name: "Ball Confusion", desc: "Ball wobbles as it flies.", weight: 3, dur: 7 },
  { id: "fog", good: false, icon: "🌫️", name: "Fog", desc: "Mist creeps in from the edges.", weight: 3, dur: 8 },
  { id: "grow", good: false, icon: "🌱", name: "Brick Grow", desc: "A few broken bricks grow back.", weight: 3 },
  { id: "wind", good: false, icon: "🌬️", name: "Gust of Wind", desc: "Wind pushes the ball sideways.", weight: 3, dur: 8 },
  { id: "shrink", good: false, icon: "🤏", name: "Shrink Paddle", desc: "Smaller paddle.", weight: 6, dur: 10 },
  { id: "fast", good: false, icon: "🐇", name: "Speed-Up", desc: "Ball goes faster.", weight: 6, dur: 8 },
  { id: "reverse", good: false, icon: "🔄", name: "Reverse Controls", desc: "Left is right!", weight: 3, dur: 6 },
  { id: "slowpad", good: false, icon: "🐌", name: "Heavy Paddle", desc: "Paddle moves sluggishly.", weight: 4, dur: 7 },
  { id: "jam", good: false, icon: "🚫", name: "Weapon Jam", desc: "Guns stop firing.", weight: 3, dur: 7 },
  { id: "drain", good: false, icon: "🪫", name: "Power Drain", desc: "Removes one good power.", weight: 3 },
  { id: "angry", good: false, icon: "💢", name: "Angry Gnomes", desc: "Gnomes throw much more.", weight: 4, dur: 10 },
  { id: "penalty", good: false, icon: "💸", name: "Score Penalty", desc: "Lose a few points.", weight: 3 },
  { id: "fragile", good: false, icon: "💔", name: "Fragile Shield", desc: "Breaks your shield.", weight: 2 },
  { id: "triple", good: true, icon: "✨", name: "Score x3", desc: "Triple points for a while.", weight: 3, dur: 15 },
  { id: "goldrush", good: true, icon: "💰", name: "Gold Rush", desc: "A storm of coins with a magnet.", weight: 3 },
  { id: "orb", good: true, icon: "🔮", name: "Orb Shield", desc: "A bubble bounces balls back up.", weight: 4, dur: 12 },
  { id: "giant", good: true, icon: "🦣", name: "Giant Paddle", desc: "Huge paddle for a while.", weight: 4, dur: 12 },
  { id: "echo", good: true, icon: "👥", name: "Echo Balls", desc: "Three shadow balls join in.", weight: 4 },
  { id: "smallballs", good: false, icon: "🔬", name: "Tiny Balls", desc: "Balls shrink and get harder to see.", weight: 3, dur: 8 },
  { id: "wobble", good: false, icon: "🌀", name: "Wobbly Paddle", desc: "Paddle wobbles side to side.", weight: 3, dur: 8 },
  { id: "blind", good: false, icon: "🕶️", name: "Darkness", desc: "The board goes dark.", weight: 3, dur: 8 },
  { id: "coinleak", good: false, icon: "🕳️", name: "Coin Leak", desc: "Lose coins and points.", weight: 3 },
  { id: "puller", good: false, icon: "🪤", name: "Item Pull", desc: "Bad items drift toward your paddle.", weight: 3, dur: 10 },
];
export const POWER_BY_ID = Object.fromEntries(POWERS.map((p) => [p.id, p]));

export function randomPower(rng: () => number, goodBias = 0.72): PowerDef {
  const wantGood = rng() < goodBias;
  const pool = POWERS.filter((p) => p.good === wantGood);
  const total = pool.reduce((s, p) => s + p.weight, 0);
  let r = rng() * total;
  for (const p of pool) { r -= p.weight; if (r <= 0) return p; }
  return pool[0]!;
}
