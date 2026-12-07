// Senja Strikers — everything drawn that is not a player or the ball:
// the twilight sky, the stands and crowd, the marked pitch, the goals,
// the scoreboard, the banners and the overlays for each match state.

import { VIEW, PITCH, GOAL, TEAMS, clamp } from './config.js';

const STRIPES = 12;

/** Paint the twilight gradient sky and the floodlit stands behind the pitch. */
export function drawBackdrop(ctx, crowd, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#2b1a4e');
  sky.addColorStop(0.45, '#7a2d5e');
  sky.addColorStop(0.75, '#e2703a');
  sky.addColorStop(1, '#f7b733');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Low sun sinking behind the far stand.
  const sun = ctx.createRadialGradient(1050, 92, 6, 1050, 92, 90);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 190, 90, 0.55)');
  sun.addColorStop(1, 'rgba(255, 190, 90, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(940, 0, 240, 200);

  // Stands: dark bands top and bottom, dotted with crowd heads.
  ctx.fillStyle = '#241533';
  ctx.fillRect(0, 0, VIEW.width, 74);
  ctx.fillRect(0, VIEW.height - 52, VIEW.width, 52);
  for (let i = 0; i < crowd.length; i++) {
    const fan = crowd[i];
    const bob = fan.excited > 0 ? Math.sin(time * 0.35 + fan.phase) * 4 * fan.excited : 0;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y + bob, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paint the grass with mow stripes, every line, the boxes and the goals. */
export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379144';
    ctx.fillRect(x + (width / STRIPES) * i, y, width / STRIPES + 1, height);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = PITCH.lineWidth;

  // Outer boundary.
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();

  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + width - 150, y + 105, 150, height - 210);
    ctx.strokeRect(side === 0 ? x : x + width - 62, y + 175, 62, height - 350);
    ctx.beginPath();
    ctx.arc(gx + dir * 104, y + height / 2, 3, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 104, y + height / 2, 52, dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + height]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawGoals(ctx);
}

/** Draw both goals: white posts, a net mesh, and a depth shadow. */
export function drawGoals(ctx) {
  const { x, y, height } = PITCH;
  const top = y + height / 2 - GOAL.mouth / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + PITCH.width;
    const outward = side === 0 ? -1 : 1;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(
      side === 0 ? gx - GOAL.width : gx,
      top,
      GOAL.width,
      GOAL.mouth,
    );
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(side === 0 ? gx - GOAL.width : gx, top + (GOAL.mouth / 5) * i);
      ctx.lineTo(side === 0 ? gx : gx + GOAL.width, top + (GOAL.mouth / 5) * i);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo((side === 0 ? gx - GOAL.width : gx) + (GOAL.width / 3) * i, top);
      ctx.lineTo((side === 0 ? gx - GOAL.width : gx) + (GOAL.width / 3) * i, top + GOAL.mouth);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, top, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx, top + GOAL.mouth, GOAL.postRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(gx - 2, top, 4, GOAL.mouth);
    void outward;
  }
}

/** Format seconds as M:SS for the clock. */
export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Draw the big top-centre scoreboard: kits, names, score, clock, half. */
export function drawScoreboard(ctx, score, clockSeconds, stateLabel) {
  const w = 420;
  const h = 64;
  const x = (VIEW.width - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(12, 8, 28, 0.88)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawKitChip(ctx, x + 34, y + h / 2, TEAMS.home.kit);
  drawKitChip(ctx, x + w - 34, y + h / 2, TEAMS.away.kit);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(TEAMS.home.short, x + 78, y + h / 2 + 1);
  ctx.fillText(TEAMS.away.short, x + w - 78, y + h / 2 + 1);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${score.home}  -  ${score.away}`, x + w / 2, y + h / 2 - 6);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`${formatClock(clockSeconds)}   ${stateLabel}`, x + w / 2, y + h - 15);
}

function drawKitChip(ctx, cx, cy, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.stroke();
}

/** A centred banner line, used for goals, saves and the crowd's reaction. */
export function drawBanner(ctx, text, subtext, progress) {
  const alpha = clamp(progress * 2, 0, 1) * clamp((1 - progress) * 4, 0, 1);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 8, 40, 0.9)';
  ctx.strokeText(text, VIEW.width / 2, 300);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(text, VIEW.width / 2, 300);
  if (subtext) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(subtext, VIEW.width / 2, 352);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(subtext, VIEW.width / 2, 352);
  }
  ctx.restore();
}

/** Title screen over a dimmed pitch. */
export function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(16, 8, 34, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('SENJA STRIKERS', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('The Twilight Derby  —  SENJA FC vs OMBAK FC', VIEW.width / 2, 305);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d8c8ff';
  ctx.fillText('WASD / Arrows — move     SPACE — pass     SHIFT or J — shoot (hold to charge)', VIEW.width / 2, 380);
  ctx.fillText('E — sprint (stamina)     TAB or click a player — switch     Click a teammate — pass to them', VIEW.width / 2, 412);
  ctx.fillText('First to the final whistle wins. 2:00 on the clock. Click or press ENTER to kick off.', VIEW.width / 2, 444);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText('▶  KICK OFF', VIEW.width / 2, 500);
}

/** Full-time overlay with the result and the restart prompt. */
export function drawFulltime(ctx, score) {
  ctx.fillStyle = 'rgba(16, 8, 34, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  const result =
    score.home > score.away
      ? 'SENJA FC WIN THE DERBY!'
      : score.away > score.home
        ? 'OMBAK FC WIN THE DERBY!'
        : 'THE DERBY ENDS LEVEL!';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(result, VIEW.width / 2, 315);
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(`SENJA FC  ${score.home}  —  ${score.away}  OMBAK FC`, VIEW.width / 2, 385);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d8c8ff';
  ctx.fillText('Press R or click to play the derby again.', VIEW.width / 2, 445);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
