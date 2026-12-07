// Senja Strikers — the ball: position, velocity, height above the turf,
// friction, post bounces and the goal-line test.

import { BALL, PITCH, GOAL, clamp } from './config.js';

/** The match ball. x/y live on the pitch, z is height above the turf. */
export class Ball {
  constructor() {
    this.trail = [];
    this.resetToCentre();
  }

  resetToCentre() {
    this.x = PITCH.x + PITCH.width / 2;
    this.y = PITCH.y + PITCH.height / 2;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.lastTouch = null; // 'home' | 'away' | null
    this.trail.length = 0;
  }

  /** Place the ball for a kickoff after a goal: centre spot, dead still. */
  placeForKickoff() {
    this.resetToCentre();
  }

  get speed() {
    return Math.sqrt(this.vx * this.vx + this.vy * this.vy);
  }

  /** Strike the ball in a direction, with optional lift for a shot. */
  strike(angle, power, lift, teamId) {
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    this.vz = lift;
    this.lastTouch = teamId;
  }

  /** One tick of flight: friction, gravity, walls and the goal posts. */
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.z += this.vz;
    if (this.z > 0) this.vz -= BALL.gravity;
    if (this.z <= 0) {
      // Back on the turf: a ball below ground level is pinned, never buried.
      this.z = 0;
      this.vz = 0;
    }
    const friction = this.z > 0 ? BALL.airFriction : BALL.friction;
    this.vx *= friction;
    this.vy *= friction;
    if (this.speed > BALL.maxSpeed) {
      const scale = BALL.maxSpeed / this.speed;
      this.vx *= scale;
      this.vy *= scale;
    }
    this.keepInsidePitch();
    this.bounceOffPosts();
    this.recordTrail();
  }

  /** The ball stays on the pitch except through a goal mouth. */
  keepInsidePitch() {
    const top = PITCH.y;
    const bottom = PITCH.y + PITCH.height;
    const left = PITCH.x;
    const right = PITCH.x + PITCH.width;
    const midY = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(this.y - midY) < GOAL.mouth / 2 - BALL.radius;
    if (this.y < top + BALL.radius) {
      this.y = top + BALL.radius;
      this.vy = Math.abs(this.vy) * 0.6;
    }
    if (this.y > bottom - BALL.radius) {
      this.y = bottom - BALL.radius;
      this.vy = -Math.abs(this.vy) * 0.6;
    }
    if (!inMouth) {
      if (this.x < left + BALL.radius) {
        this.x = left + BALL.radius;
        this.vx = Math.abs(this.vx) * 0.6;
      }
      if (this.x > right - BALL.radius) {
        this.x = right - BALL.radius;
        this.vx = -Math.abs(this.vx) * 0.6;
      }
    }
  }

  /** The four goal posts are hard little circles the ball bounces off. */
  bounceOffPosts() {
    const posts = goalPostPositions();
    for (const post of posts) {
      const dx = this.x - post.x;
      const dy = this.y - post.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const minDist = BALL.radius + GOAL.postRadius;
      if (dist > 0 && dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        this.x = post.x + nx * minDist;
        this.y = post.y + ny * minDist;
        const dot = this.vx * nx + this.vy * ny;
        if (dot < 0) {
          this.vx -= 2 * dot * nx * BALL.bounce;
          this.vy -= 2 * dot * ny * BALL.bounce;
        }
      }
    }
  }

  /** Has the ball crossed a goal line inside the mouth, low enough to count? */
  crossedGoalLine() {
    const midY = PITCH.y + PITCH.height / 2;
    if (Math.abs(this.y - midY) >= GOAL.mouth / 2 - 2) return null;
    if (this.z > 34) return null; // a ball sailing over the bar is no goal
    if (this.x < PITCH.x - 2) return 'away'; // into the left goal: away scores
    if (this.x > PITCH.x + PITCH.width + 2) return 'home';
    return null;
  }

  /** Keep a short fading trail so passes and shots read at speed. */
  recordTrail() {
    this.trail.push({ x: this.x, y: this.y, z: this.z });
    if (this.trail.length > 14) this.trail.shift();
  }

  draw(ctx) {
    // Trail first, oldest faintest.
    for (let i = 0; i < this.trail.length; i++) {
      const point = this.trail[i];
      const alpha = (i / this.trail.length) * 0.35;
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y - point.z, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow on the turf, shrinking as the ball rises.
    const shadowScale = clamp(1 - this.z / 120, 0.4, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y, BALL.radius * shadowScale, BALL.radius * 0.55 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // The ball itself, lifted by its height above the turf.
    const by = this.y - this.z;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(this.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222233';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(this.x, by, BALL.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#222233';
    ctx.beginPath();
    ctx.arc(this.x, by, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(this.x - 5, by - 4, 1.8, 0, Math.PI * 2);
    ctx.arc(this.x + 5, by - 3, 1.8, 0, Math.PI * 2);
    ctx.arc(this.x + 1, by + 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The four post centres, used by the bounce and by the keeper AI. */
export function goalPostPositions() {
  const midY = PITCH.y + PITCH.height / 2;
  const top = midY - GOAL.mouth / 2;
  const bottom = midY + GOAL.mouth / 2;
  return [
    { x: PITCH.x, y: top },
    { x: PITCH.x, y: bottom },
    { x: PITCH.x + PITCH.width, y: top },
    { x: PITCH.x + PITCH.width, y: bottom },
  ];
}
