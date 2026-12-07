// Senja Strikers — shared tuning and team definitions.
// Every number that shapes the match lives here so gameplay can be tuned
// in one place. No other file hard-codes a speed, size or colour.

export const VIEW = { width: 1280, height: 720 };

// The pitch, in world coordinates. The canvas draws the pitch with a
// margin around it for the crowd, the stands and the scoreboard strip.
export const PITCH = {
  x: 90,
  y: 110,
  width: 1100,
  height: 500,
  lineWidth: 3,
};

export const GOAL = {
  width: 14, // depth of the goal mouth drawn past the line
  mouth: 150, // height of the opening along the goal line
  postRadius: 5,
};

// A full match lasts two minutes of playing time. The clock only runs
// while the ball is live, never during a goal celebration.
export const MATCH_SECONDS = 120;

export const BALL = {
  radius: 9,
  friction: 0.985, // per tick at 60fps, on the ground
  airFriction: 0.995,
  maxSpeed: 13,
  gravity: 0.45, // pulls a risen shot back to the turf
  bounce: 0.62, // off the goal posts
  kickPower: 7.5,
  passPower: 8.5,
  shotPower: 14.5,
  dribbleOffset: 16, // ball sits this far ahead of its carrier
};

export const PLAYER = {
  radius: 15,
  walkSpeed: 2.6,
  sprintSpeed: 3.9,
  sprintDrain: 0.55, // stamina points per tick while sprinting
  staminaRegen: 0.22, // per tick while not sprinting
  maxStamina: 100,
  tackleRadius: 24,
  tackleCooldown: 45, // ticks before the same player can tackle again
  passCooldown: 25,
  shootCooldown: 35,
};

// 5v5: one keeper and four outfield players per side. Formation spots are
// fractions of the pitch, measured from the team's own goal.
export const FORMATIONS = {
  home: [
    { role: 'keeper', x: 0.04, y: 0.5 },
    { role: 'defender', x: 0.26, y: 0.22 },
    { role: 'defender', x: 0.26, y: 0.78 },
    { role: 'midfield', x: 0.48, y: 0.35 },
    { role: 'forward', x: 0.48, y: 0.65 },
  ],
  away: [
    { role: 'keeper', x: 0.96, y: 0.5 },
    { role: 'defender', x: 0.74, y: 0.22 },
    { role: 'defender', x: 0.74, y: 0.78 },
    { role: 'midfield', x: 0.52, y: 0.35 },
    { role: 'forward', x: 0.52, y: 0.65 },
  ],
};

export const TEAMS = {
  home: {
    id: 'home',
    name: 'SENJA FC',
    short: 'SEN',
    kit: '#f5a623', // amber shirts under the twilight sky
    kitDark: '#b97a0e',
    trim: '#fff3d6',
    attackDirection: 1, // attacks the right-hand goal
  },
  away: {
    id: 'away',
    name: 'OMBAK FC',
    short: 'OMB',
    kit: '#17a2a2', // teal shirts, the colour of the evening sea
    kitDark: '#0d6b6b',
    trim: '#d6fff6',
    attackDirection: -1, // attacks the left-hand goal
  },
};

// Crowd lines the announcer cycles through. The crowd only ever reacts
// to what actually happened on the pitch.
export const CROWD_LINES = {
  goal: ['GOOOL!', 'WHAT A STRIKE!', 'SENJA STRIKERS!', 'THE CROWD GOES WILD!'],
  save: ['WHAT A SAVE!', 'THE KEEPER DENIES THEM!', 'OFF THE GLOVES!'],
  nearMiss: ['SO CLOSE!', 'INCHES WIDE!', 'OOOH!'],
  kickoff: ['WELCOME TO THE TWILIGHT DERBY!', 'SENJA FC vs OMBAK FC'],
  fulltime: ['FULL TIME!', 'THANK YOU, TWILIGHT DERBY!'],
};

/** A small deterministic random source so screenshot scenes replay the same way. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clamp a value into a range. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
