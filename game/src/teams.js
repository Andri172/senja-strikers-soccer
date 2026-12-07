// Senja Strikers — the players: movement, stamina, dribbling, tackling,
// passing, shooting, and the AI that runs the away side and the home side's
// off-ball teammates. Keepers dive; outfielders chase, support and shoot.

import { BALL, PITCH, GOAL, PLAYER, TEAMS, FORMATIONS, clamp, distance } from './config.js';

let nextPlayerId = 1;

export class Player {
  constructor(team, spot, number) {
    this.id = nextPlayerId++;
    this.team = team;
    this.role = spot.role;
    this.homeX = PITCH.x + PITCH.width * spot.x;
    this.homeY = PITCH.y + PITCH.height * spot.y;
    this.x = this.homeX;
    this.y = this.homeY;
    this.vx = 0;
    this.vy = 0;
    this.number = number;
    this.stamina = PLAYER.maxStamina;
    this.sprinting = false;
    this.facing = team.attackDirection > 0 ? 0 : Math.PI;
    this.tackleTimer = 0;
    this.passTimer = 0;
    this.shootTimer = 0;
    this.shieldTimer = 0; // brief tackle immunity right after gaining the ball
    this.hasBall = false;
    this.controlled = false;
  }

  get speed() {
    return this.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  }

  resetToHome() {
    this.x = this.homeX;
    this.y = this.homeY;
    this.vx = 0;
    this.vy = 0;
    this.hasBall = false;
    this.stamina = PLAYER.maxStamina;
    this.tackleTimer = 0;
    this.passTimer = 0;
    this.shootTimer = 0;
    this.shieldTimer = 45; // kickoff: a moment to settle before the press arrives
  }

  /** Move toward a point at the player's current speed, facing the way they run. */
  moveToward(tx, ty, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < 2) {
      this.vx = 0;
      this.vy = 0;
      return;
    }
    const wantSprint = sprint && this.stamina > 1;
    this.sprinting = wantSprint;
    const step = Math.min(this.speed, dist);
    this.vx = (dx / dist) * step;
    this.vy = (dy / dist) * step;
    this.facing = Math.atan2(dy, dx);
  }

  stop() {
    this.vx = 0;
    this.vy = 0;
    this.sprinting = false;
  }

  /** Apply velocity, burn or restore stamina, stay on the pitch. */
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.x = clamp(this.x, PITCH.x + 8, PITCH.x + PITCH.width - 8);
    this.y = clamp(this.y, PITCH.y + 8, PITCH.y + PITCH.height - 8);
    if (this.sprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER.sprintDrain);
    } else {
      this.stamina = Math.min(PLAYER.maxStamina, this.stamina + PLAYER.staminaRegen);
    }
    if (this.tackleTimer > 0) this.tackleTimer--;
    if (this.passTimer > 0) this.passTimer--;
    if (this.shootTimer > 0) this.shootTimer--;
    if (this.shieldTimer > 0) this.shieldTimer--;
  }

  /** The ball carrier drags the ball along just ahead of their feet. */
  dribble(ball) {
    if (!this.hasBall) return;
    ball.x = this.x + Math.cos(this.facing) * BALL.dribbleOffset;
    ball.y = this.y + Math.sin(this.facing) * BALL.dribbleOffset;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = this.team.id;
  }

  /** Pass to a teammate: the ball travels with a little lift on long balls. */
  passTo(ball, mate) {
    if (this.passTimer > 0 || !this.hasBall) return false;
    const angle = Math.atan2(mate.y - this.y, mate.x - this.x);
    const dist = distance(this.x, this.y, mate.x, mate.y);
    const power = clamp(BALL.passPower * (0.7 + dist / 500), 5, 12);
    this.hasBall = false;
    this.passTimer = PLAYER.passCooldown;
    ball.strike(angle, power, dist > 260 ? 7 : 2, this.team.id);
    return true;
  }

  /** Shoot at the opponent's goal: power by charge, a rising ball, a slight curl. */
  shoot(ball, charge) {
    if (this.shootTimer > 0 || !this.hasBall) return false;
    const goalX = this.team.attackDirection > 0 ? PITCH.x + PITCH.width : PITCH.x;
    const goalY = PITCH.y + PITCH.height / 2 + (this.y - (PITCH.y + PITCH.height / 2)) * -0.12;
    const angle = Math.atan2(goalY - this.y, goalX - this.x);
    const power = BALL.shotPower * (0.55 + 0.45 * clamp(charge, 0, 1));
    this.hasBall = false;
    this.shootTimer = PLAYER.shootCooldown;
    ball.strike(angle, power, 6 + charge * 9, this.team.id);
    return true;
  }

  /** Try to win a loose or carried ball; a carrier is dispossessed on contact. */
  tryTackle(ball, carrier) {
    if (this.tackleTimer > 0) return false;
    if (distance(this.x, this.y, ball.x, ball.y) > PLAYER.tackleRadius) return false;
    this.tackleTimer = PLAYER.tackleCooldown;
    if (carrier && carrier.team.id !== this.team.id) {
      if (carrier.shieldTimer > 0) return false; // just received: let the move breathe
      carrier.hasBall = false;
      ball.strike(Math.atan2(this.y - carrier.y, this.x - carrier.x), 3.5, 1, this.team.id);
      return true;
    }
    return false;
  }

  draw(ctx) {
    // Stamina ring under a tired player.
    if (this.stamina < 45) {
      ctx.strokeStyle = this.stamina < 20 ? '#ff5a5a' : '#ffd23e';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, PLAYER.radius + 6, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * this.stamina) / 100);
      ctx.stroke();
    }
    // Shadow, body, trim ring, number.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(this.x + 2, this.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = this.team.kit;
    ctx.beginPath();
    ctx.arc(this.x, this.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y, PLAYER.radius, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick so the carrier's direction reads.
    ctx.strokeStyle = this.team.kitDark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.x + Math.cos(this.facing) * 8, this.y + Math.sin(this.facing) * 8);
    ctx.lineTo(this.x + Math.cos(this.facing) * 15, this.y + Math.sin(this.facing) * 15);
    ctx.stroke();
    ctx.fillStyle = this.team.id === 'home' ? '#3a2400' : '#042f2f';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x, this.y + 0.5);
    // The controlled player gets a bright ring and the ball carrier a marker.
    if (this.controlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, PLAYER.radius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (this.hasBall) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(this.x, this.y - PLAYER.radius - 14);
      ctx.lineTo(this.x - 6, this.y - PLAYER.radius - 5);
      ctx.lineTo(this.x + 6, this.y - PLAYER.radius - 5);
      ctx.closePath();
      ctx.fill();
    }
  }
}

/** One side: five players, a formation, and the decisions they make each tick. */
export class Team {
  constructor(teamDef, rng) {
    this.def = teamDef;
    this.rng = rng;
    this.players = FORMATIONS[teamDef.id].map(
      (spot, i) => new Player(teamDef, spot, i + 1),
    );
    this.keeper = this.players.find((p) => p.role === 'keeper');
  }

  get outfield() {
    return this.players.filter((p) => p.role !== 'keeper');
  }

  reset() {
    for (const player of this.players) player.resetToHome();
  }

  /** The closest player to a point, usually the ball. */
  nearestTo(x, y, exclude) {
    let best = null;
    let bestDist = Infinity;
    for (const player of this.players) {
      if (player === exclude) continue;
      const d = distance(player.x, player.y, x, y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  /** Each tick, every player who is not human-controlled picks a job. */
  updateAI(ball, carrier, opponents, isHumanSide, controlledPlayer) {
    const goalX = this.def.attackDirection > 0 ? PITCH.x + PITCH.width : PITCH.x;
    const ownGoalX = this.def.attackDirection > 0 ? PITCH.x : PITCH.x + PITCH.width;
    const midY = PITCH.y + PITCH.height / 2;
    for (const player of this.players) {
      if (player === controlledPlayer) continue;
      if (player.role === 'keeper') {
        this.updateKeeper(player, ball, ownGoalX, midY);
        continue;
      }
      if (carrier === player) {
        this.updateCarrier(player, ball, opponents, goalX, midY);
        continue;
      }
      if (!carrier) {
        // Loose ball: the nearest player chases it, the rest hold shape.
        const chaser = this.nearestTo(ball.x, ball.y);
        if (player === chaser) {
          player.moveToward(ball.x, ball.y, player.stamina > 25);
        } else {
          this.updateSupport(player, ball, carrier);
        }
        continue;
      }
      if (carrier.team.id === this.def.id) {
        // Our ball (or loose): support the carrier, hold a shifted formation.
        this.updateSupport(player, ball, carrier);
      } else {
        // Their ball: the nearest presses, the rest fall back goal-side.
        const chaser = this.nearestTo(ball.x, ball.y);
        if (player === chaser) {
          player.moveToward(ball.x, ball.y, player.stamina > 25);
          player.tryTackle(ball, carrier);
        } else {
          const gx = player.homeX + (ball.x - player.homeX) * 0.25;
          const gy = player.homeY + (ball.y - player.homeY) * 0.3;
          const guardX = this.def.attackDirection > 0 ? Math.min(gx, ball.x) : Math.max(gx, ball.x);
          player.moveToward(guardX, gy, false);
        }
      }
    }
  }

  /** The keeper shuffles along the goal line and dives at driven shots. */
  updateKeeper(player, ball, ownGoalX, midY) {
    const diving = ball.lastTouch !== this.def.id && ball.speed > 6 &&
      Math.abs(ball.x - ownGoalX) < 320;
    if (diving) {
      player.moveToward(ball.x, ball.y, true);
    } else {
      const trackY = midY + (ball.y - midY) * 0.32;
      const standX = ownGoalX + (this.def.attackDirection > 0 ? 26 : -26);
      player.moveToward(standX, trackY, false);
    }
  }

  /** The carrier dribbles upfield, passes when pressed, shoots in range. */
  updateCarrier(player, ball, opponents, goalX, midY) {
    const distToGoal = distance(player.x, player.y, goalX, midY);
    const nearestFoe = opponents.nearestTo(player.x, player.y);
    const foeDist = nearestFoe ? distance(player.x, player.y, nearestFoe.x, nearestFoe.y) : 999;
    // Shoot when close and roughly central.
    if (distToGoal < 300 && Math.abs(player.y - midY) < 170 && player.shootTimer === 0) {
      if (this.rng() < 0.75) {
        player.shoot(ball, 0.55 + this.rng() * 0.45);
        return;
      }
    }
    // Pass when a defender is breathing down the carrier's neck.
    if (foeDist < 55 && player.passTimer === 0) {
      const mate = this.bestPassTarget(player, opponents);
      if (mate && this.rng() < 0.8) {
        player.passTo(ball, mate);
        return;
      }
    }
    // Otherwise dribble toward goal, veering away from the nearest foe.
    // Sprint only while there is stamina to spare, so the carrier does not
    // arrive at the box exhausted.
    let tx = goalX;
    let ty = midY + (player.y - midY) * 0.4;
    if (nearestFoe && foeDist < 90) {
      const away = Math.atan2(player.y - nearestFoe.y, player.x - nearestFoe.x);
      tx = player.x + Math.cos(away) * 60 + (goalX - player.x) * 0.3;
      ty = player.y + Math.sin(away) * 60;
    }
    player.moveToward(tx, ty, foeDist > 120 && player.stamina > 40);
  }

  /** Support runners push upfield of the carrier, spread across the pitch. */
  updateSupport(player, ball, carrier) {
    const push = carrier ? (ball.x - player.homeX) * 0.35 : 0;
    const tx = clamp(player.homeX + push, PITCH.x + 30, PITCH.x + PITCH.width - 30);
    const ty = clamp(player.homeY + (ball.y - player.homeY) * 0.25, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    player.moveToward(tx, ty, false);
  }

  /** The best pass: the teammate furthest upfield who is not marked tight. */
  bestPassTarget(carrier, opponents) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of this.outfield) {
      if (mate === carrier) continue;
      const upfield = (mate.x - carrier.x) * this.def.attackDirection;
      const foe = opponents.nearestTo(mate.x, mate.y);
      const foeDist = foe ? distance(mate.x, mate.y, foe.x, foe.y) : 200;
      const open = Math.min(foeDist, 160);
      const score = upfield * 0.9 + open;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }
}

export { TEAMS };
