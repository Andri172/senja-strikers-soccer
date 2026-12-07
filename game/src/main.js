// Senja Strikers — the match itself: the loop, the states (title, play,
// goal celebration, full time), possession and switching, the clock, the
// crowd's reactions, screen shake, and the ?scene= hooks the screenshots use.

import { VIEW, MATCH_SECONDS, CROWD_LINES, makeRng, clamp, distance } from './config.js';
import { Ball } from './ball.js';
import { Team } from './teams.js';
import { TEAMS } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import {
  drawBackdrop,
  drawPitch,
  drawScoreboard,
  drawBanner,
  drawTitle,
  drawFulltime,
} from './pitch.js';

const GOAL_CELEBRATION_TICKS = 150; // 2.5 seconds of crowd noise
const TICK_MS = 1000 / 60;

export class Match {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sounds = new SoundBank();
    this.rng = makeRng(20261207);
    this.ball = new Ball();
    this.home = new Team(TEAMS.home, this.rng);
    this.away = new Team(TEAMS.away, this.rng);
    this.state = 'title'; // title | play | goal | fulltime
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.controlled = null;
    this.carrier = null;
    this.crowd = this.buildCrowd();
    this.banner = null; // { text, subtext, progress }
    this.shake = 0;
    this.time = 0;
    this.tick = 0;
    this.crowdExcite = 0;
    this.lastTime = 0;
    this.debug = { goalsScored: 0, passesMade: 0, shotsTaken: 0, tacklesMade: 0 };
    this.sceneReady = false;
    this.applySceneParams(new URLSearchParams(window.location.search));
  }

  /** Screenshot scenes: ?scene=kickoff|play|goal|fulltime (and ?seed=). */
  applySceneParams(params) {
    const scene = params.get('scene');
    const seed = Number(params.get('seed') || '7');
    if (!Number.isNaN(seed)) this.rng = makeRng(seed);
    if (!scene) return;
    this.scene = scene;
    if (scene === 'kickoff') {
      this.state = 'play';
      this.clock = MATCH_SECONDS;
      this.resetPositions('home');
    } else if (scene === 'play') {
      this.state = 'play';
      this.clock = 63;
      this.resetPositions('home');
      this.fastForward(360); // ~6s of AI football so the ball is in play
    } else if (scene === 'goal') {
      this.state = 'goal';
      this.score = { home: 1, away: 0 };
      this.clock = 71;
      this.resetPositions('home');
      this.ball.x = 1130;
      this.ball.y = 340;
      this.showBanner('GOOOL!', 'SENJA FC LEAD THE DERBY 1-0');
      this.banner.progress = 0.45; // the banner is already mid-flash for the shot
      this.crowdExcite = 1;
      this.shake = 10;
    } else if (scene === 'fulltime') {
      this.state = 'fulltime';
      this.score = { home: 2, away: 1 };
      this.clock = 0;
      this.resetPositions('home');
    }
    this.sceneReady = true;
  }

  /** Run the simulation forward without rendering, for staged scenes. */
  fastForward(ticks) {
    for (let i = 0; i < ticks; i++) {
      if (this.state !== 'play') break; // a staged goal ends the fast-forward
      this.updatePlay(true);
    }
  }

  buildCrowd() {
    const crowd = [];
    const rng = makeRng(99);
    const colors = ['#ffd23e', '#ff8a5c', '#7ee0d2', '#ffffff', '#ff5a7a', '#9db8ff'];
    for (let i = 0; i < 260; i++) {
      const top = i < 130;
      crowd.push({
        x: 20 + rng() * (VIEW.width - 40),
        y: top ? 14 + rng() * 44 : VIEW.height - 40 + rng() * 30,
        color: colors[Math.floor(rng() * colors.length)],
        phase: rng() * Math.PI * 2,
        excited: 0,
      });
    }
    return crowd;
  }

  resetPositions(kickoffTeam) {
    this.home.reset();
    this.away.reset();
    this.ball.placeForKickoff();
    // Kickoff possession: the nearest home player starts with the ball,
    // so the match (and any fast-forwarded scene) actually develops.
    const kickoffPlayer = this.home.nearestTo(this.ball.x, this.ball.y);
    kickoffPlayer.hasBall = true;
    this.carrier = kickoffPlayer;
    this.controlled = kickoffPlayer;
    this.controlled.controlled = true;
    void kickoffTeam;
  }

  startMatch() {
    this.score = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.state = 'play';
    this.banner = null;
    this.debug = { goalsScored: 0, passesMade: 0, shotsTaken: 0, tacklesMade: 0 };
    this.resetPositions('home');
    this.showBanner('KICK OFF!', 'SENJA FC vs OMBAK FC');
    this.sounds.ensure();
    this.sounds.whistle(false);
  }

  showBanner(text, subtext) {
    this.banner = { text, subtext, progress: 0 };
  }

  /** One frame: advance the state machine, then draw everything. */
  frame(now) {
    const delta = Math.min(100, now - this.lastTime || TICK_MS);
    this.lastTime = now;
    this.time += delta;
    if (this.state === 'play') this.updatePlay(false);
    else if (this.state === 'goal') this.updateGoal();
    else if (this.state === 'title') this.updateTitle();
    else if (this.state === 'fulltime') this.updateFulltime();
    this.updateCrowd();
    this.draw();
    this.input.endTick();
    // The page is ready to capture only after a frame has actually painted.
    if (!this.shotReadySignalled) {
      this.shotReadySignalled = true;
      window.__shotReady = true;
    }
  }

  updateTitle() {
    if (this.input.wasPressed('Enter') || this.input.takeClick()) {
      this.sounds.click();
      this.startMatch();
    }
  }

  updateFulltime() {
    if (this.input.wasPressed('KeyR') || this.input.takeClick()) {
      this.sounds.click();
      this.startMatch();
    }
  }

  updateGoal() {
    this.tick++;
    if (this.banner) this.banner.progress = Math.min(1, this.banner.progress + 1 / GOAL_CELEBRATION_TICKS);
    if (this.tick > GOAL_CELEBRATION_TICKS) {
      this.tick = 0;
      this.state = 'play';
      this.resetPositions(this.score.home > this.score.away ? 'away' : 'home');
      this.showBanner('KICK OFF!', null);
    }
  }

  /** The live match: control, AI, physics, possession, goals, the clock. */
  updatePlay(silent) {
    this.tick++;
    // The clock only runs while the ball is live.
    this.clock -= 1 / 60;
    if (this.clock <= 0) {
      this.clock = 0;
      this.state = 'fulltime';
      this.showBanner('FULL TIME!', null);
      if (!silent) {
        this.sounds.whistle(true);
        this.crowdExcite = 1;
      }
      return;
    }

    if (silent) {
      // Staged scenes fast-forward with no human at the keys: the whole
      // home side, carrier included, plays itself for those ticks.
      this.home.updateAI(this.ball, this.carrier, this.away, true, null);
    } else {
      this.updateControlledPlayer();
      this.home.updateAI(this.ball, this.carrier, this.away, true, this.controlled);
    }
    this.away.updateAI(this.ball, this.carrier, this.home, false, null);
    for (const player of [...this.home.players, ...this.away.players]) player.update();

    // Possession: a slow ball near a player is theirs to dribble.
    this.updatePossession();
    if (this.carrier) this.carrier.dribble(this.ball);
    else this.ball.update();

    // Tackles from the chasing AI.
    for (const player of [...this.home.players, ...this.away.players]) {
      if (player !== this.carrier && player !== this.controlled) {
        if (player.tryTackle(this.ball, this.carrier)) {
          if (this.carrier) this.carrier = null;
          this.debug.tacklesMade++;
        }
      }
    }

    // A goal ends the live phase and starts the celebration.
    const scorer = this.ball.crossedGoalLine();
    if (scorer) this.onGoal(scorer, silent);
  }

  /** The human player: move, sprint, pass, shoot, switch, click. */
  updateControlledPlayer() {
    const player = this.controlled;
    if (!player) return;
    const move = this.input.moveVector();
    if (move) {
      player.moveToward(
        player.x + move.x * 100,
        player.y + move.y * 100,
        this.input.sprinting(),
      );
    } else {
      player.stop();
    }

    if (this.input.wasPressed('Tab')) this.switchPlayer();
    if (this.input.wasPressed('Space')) this.tryPass(player);
    const shoot = this.input.updateShoot();
    if (shoot === 'release') this.tryShoot(player);

    const click = this.input.takeClick();
    if (click) this.handleClick(player, click);
  }

  /** Switch control to the teammate closest to the ball. */
  switchPlayer() {
    const next = this.home.nearestTo(this.ball.x, this.ball.y, this.controlled);
    if (!next) return;
    this.controlled.controlled = false;
    this.controlled = next;
    this.controlled.controlled = true;
  }

  tryPass(player) {
    if (!player.hasBall) return;
    const move = this.input.moveVector();
    let target = null;
    if (move) {
      // Pass toward the direction the player is moving in.
      let best = -Infinity;
      for (const mate of this.home.outfield) {
        if (mate === player) continue;
        const angle = Math.atan2(mate.y - player.y, mate.x - player.x);
        const facing = Math.atan2(move.y, move.x);
        const alignment = Math.cos(angle - facing);
        const score = alignment * 200 - distance(player.x, player.y, mate.x, mate.y) * 0.1;
        if (score > best) {
          best = score;
          target = mate;
        }
      }
    }
    if (!target) target = this.home.bestPassTarget(player, this.away);
    if (target && player.passTo(this.ball, target)) {
      this.debug.passesMade++;
      this.sounds.kick(0.5);
    }
  }

  tryShoot(player) {
    if (!player.hasBall) return;
    if (player.shoot(this.ball, this.input.shootCharge)) {
      this.debug.shotsTaken++;
      this.sounds.kick(1);
    }
  }

  /** A click passes to a clicked teammate, shoots toward a clicked goal, or switches. */
  handleClick(player, click) {
    const mate = this.home.players.find(
      (p) => p !== player && distance(p.x, p.y, click.x, click.y) < 34,
    );
    if (mate && player.hasBall) {
      if (player.passTo(this.ball, mate)) {
        this.debug.passesMade++;
        this.sounds.kick(0.5);
      }
      return;
    }
    const foe = this.away.players.find((p) => distance(p.x, p.y, click.x, click.y) < 30);
    if (foe) {
      this.controlled.controlled = false;
      this.controlled = this.home.nearestTo(foe.x, foe.y);
      this.controlled.controlled = true;
      return;
    }
    if (player.hasBall) {
      // Click toward the goal to shoot: aim at the click point.
      const angle = Math.atan2(click.y - player.y, click.x - player.x);
      const goalX = TEAMS.home.attackDirection > 0 ? 1190 : 90;
      const towardGoal = Math.abs(angle - (TEAMS.home.attackDirection > 0 ? 0 : Math.PI)) < 1.1;
      if (towardGoal || click.x > goalX - 120) {
        if (player.shoot(this.ball, 0.7)) {
          this.debug.shotsTaken++;
          this.sounds.kick(1);
        }
      }
    }
  }

  /** Work out who, if anyone, has the ball right now. */
  updatePossession() {
    if (this.carrier) {
      // The carrier keeps the ball unless a tackle took it.
      if (!this.carrier.hasBall) this.carrier = null;
      return;
    }
    if (this.ball.speed > 4.5 || this.ball.z > 12) return;
    let best = null;
    let bestDist = 30;
    for (const player of [...this.home.players, ...this.away.players]) {
      const d = distance(player.x, player.y, this.ball.x, this.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best) {
      best.hasBall = true;
      best.shieldTimer = 45; // a moment to control it before the press arrives
      this.carrier = best;
      // Control follows the ball onto the home side.
      if (best.team.id === 'home') {
        if (this.controlled) this.controlled.controlled = false;
        this.controlled = best;
        this.controlled.controlled = true;
      }
    }
  }

  /** A goal: score, banner, crowd, shake, horn — then the celebration state. */
  onGoal(scorer, silent) {
    this.score[scorer]++;
    this.debug.goalsScored++;
    this.state = 'goal';
    this.tick = 0;
    this.shake = 12;
    this.crowdExcite = 1;
    const scorerName = scorer === 'home' ? 'SENJA FC' : 'OMBAK FC';
    this.showBanner('GOOOL!', `${scorerName} SCORE — ${this.score.home} : ${this.score.away}`);
    if (!silent) {
      this.sounds.cheer();
      this.sounds.goalHorn();
    }
    // The crowd remembers the goal for a while.
    for (const fan of this.crowd) fan.excited = 1;
  }

  /** Crowd excitement decays; a near miss or a save earns a gasp too. */
  updateCrowd() {
    this.crowdExcite = Math.max(0, this.crowdExcite - 0.004);
    for (const fan of this.crowd) {
      fan.excited = Math.max(0, fan.excited - 0.01);
    }
    if (this.banner) this.banner.progress = Math.min(1, this.banner.progress + 1 / 240);
    if (this.shake > 0) this.shake *= 0.88;
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0.4) {
      ctx.translate((this.rng() - 0.5) * this.shake, (this.rng() - 0.5) * this.shake);
    }
    drawBackdrop(ctx, this.crowd, this.time);
    drawPitch(ctx);
    for (const player of [...this.away.players, ...this.home.players]) player.draw(ctx);
    this.ball.draw(ctx);
    const stateLabel =
      this.state === 'goal' ? 'GOAL!' : this.state === 'fulltime' ? 'FULL TIME' : this.state === 'title' ? 'DERBY' : '1ST HALF';
    drawScoreboard(ctx, this.score, this.clock, stateLabel);
    this.drawHints(ctx);
    if (this.banner && this.state !== 'title') {
      drawBanner(ctx, this.banner.text, this.banner.subtext, this.banner.progress);
    }
    if (this.state === 'title') drawTitle(ctx);
    if (this.state === 'fulltime') drawFulltime(ctx, this.score);
    ctx.restore();
  }

  /** Small control hints along the bottom, and the shoot charge bar. */
  drawHints(ctx) {
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('WASD move · SPACE pass · SHIFT/J shoot (hold to charge) · E sprint · TAB switch', 24, VIEW.height - 26);
    if (this.input.shootHeld && this.controlled && this.controlled.hasBall) {
      const w = 160;
      const x = this.controlled.x - w / 2;
      const y = this.controlled.y - 44;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - 2, y - 2, w + 4, 12);
      ctx.fillStyle = this.input.shootCharge > 0.66 ? '#ff5a5a' : '#ffd23e';
      ctx.fillRect(x, y, w * this.input.shootCharge, 8);
    }
    // Stamina bar for the controlled player, top-left in the sky strip.
    if (this.controlled) {
      const w = 120;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(24, 88, w + 4, 10);
      ctx.fillStyle = '#7ee0d2';
      ctx.fillRect(26, 90, w * clamp(this.controlled.stamina / 100, 0, 1), 6);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText('STAMINA', 152, 93);
    }
  }

  /** Start the animation loop. */
  run() {
    const loop = (now) => {
      this.frame(now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

// Boot the match when the page loads.
const canvas = document.getElementById('pitch');
const match = new Match(canvas);
match.run();

// Debug handle for automated tests: state, score, clock, and a way to
// force the scenes the tests need without playing by hand.
window.__game = match;
window.__shotReady = false;
