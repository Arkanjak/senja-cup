// Senja Cup — the other eleven players. Teammates drift to support spots and
// press when the other side has it; opponents press the carrier, cover the
// goal, and when they win the ball they shape a move: carry, pass under
// pressure, shoot when the goal is in range. The keeper tracks the ball and
// dives at shots.
import { WALK_SPEED, DRIBBLE_SPEED, PASS_SPEED, SHOT_MIN_SPEED, SHOT_MAX_SPEED } from './config.js';
import {
  CX, CY, attackGoalX, defendGoalX, angleTo, dist, turnTo, clamp,
} from './pitch.js';
import { moveToward, goalkeeper, teamPlayers } from './players.js';
import { kick, ballSpeed } from './ball.js';

export function createAi() {
  return {
    decideAt: 0, // next time the AI may change its mind
    passAt: 0,
    shotAt: 0,
  };
}

// Where a player without the ball should stand: home spot pulled toward the
// ball, and pushed up when their team attacks.
function supportSpot(p, ball, teams, team) {
  const attacking = ball.lastTouch === team || ball.owner?.team === team;
  const shift = clamp((ball.x - CX) / CX, -1, 1) * 130;
  const push = attacking ? (team === 'home' ? 70 : -70) : 0;
  let x = p.homeX + shift + push;
  let y = p.homeY + (ball.y - CY) * 0.22;
  if (p.role === 'GK') {
    const gx = defendGoalX(team);
    x = team === 'home' ? gx + 42 : gx - 42;
    y = CY + (ball.y - CY) * 0.32;
    y = clamp(y, CY - 110, CY + 110);
  }
  return { x, y };
}

// The keeper dives across the goal mouth at a shot on target.
function keeperStep(p, ball, dt, diff) {
  const gx = defendGoalX(p.team);
  const targetX = p.team === 'home' ? gx + 42 : gx - 42;
  const targetY = CY + (ball.y - CY) * 0.32;
  const shotComing = ball.owner === null && ballSpeed(ball) > 480 &&
    Math.abs(ball.vx) > 300 &&
    ((p.team === 'home' && ball.vx < 0) || (p.team === 'away' && ball.vx > 0));
  if (shotComing) {
    // Dive: sprint sideways toward the ball's line, inside the goal area.
    const diveY = clamp(ball.y + ball.vy * 0.12, CY - 105, CY + 105);
    moveToward(p, targetX + (p.team === 'home' ? 26 : -26), diveY, WALK_SPEED * 1.05 * diff.gkReach, dt);
  } else {
    moveToward(p, targetX, clamp(targetY, CY - 110, CY + 110), WALK_SPEED * 0.9, dt);
  }
}

function nearestOpponentToBall(teams, team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of teamPlayers(teams, team)) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// A pass from `from` to `to`, led so the receiver runs onto it.
function doPass(ball, from, to, audio) {
  const leadX = to.x + to.vx * 0.28;
  const leadY = to.y + to.vy * 0.28;
  const d = dist(from.x, from.y, leadX, leadY);
  const speed = Math.max(PASS_SPEED, d * 2.4);
  const a = angleTo(from.x, from.y, leadX, leadY);
  kick(ball, Math.cos(a) * speed, Math.sin(a) * speed, 0);
  ball.lastTouch = from.team;
  from.hasBall = false;
  audio.kick(0.45);
}

// A shot at the goal: aim at the far corner from the shooter, with a little
// error that shrinks as the shooter gets closer.
function doShoot(ball, from, audio, power = 0.85, rand = Math.random) {
  const gx = attackGoalX(from.team);
  const farCorner = CY + (from.y < CY ? 62 : -62) * (rand() < 0.75 ? 1 : -1);
  const a = angleTo(from.x, from.y, gx, farCorner);
  const spread = (rand() - 0.5) * 0.16 * (1.4 - power);
  const speed = SHOT_MIN_SPEED + power * (SHOT_MAX_SPEED - SHOT_MIN_SPEED);
  kick(ball, Math.cos(a + spread) * speed, Math.sin(a + spread) * speed, 170 + power * 130);
  ball.lastTouch = from.team;
  from.hasBall = false;
  audio.kick(1);
}

export function stepAi(teams, ball, controlled, diff, now, dt, audio, rand = Math.random) {
  const carrier = ball.owner;
  for (const team of ['home', 'away']) {
    const mates = teamPlayers(teams, team);
    const presser = nearestOpponentToBall(teams, team, ball);
    for (const p of mates) {
      if (p === controlled) continue;
      if (p.role === 'GK') { keeperStep(p, ball, dt, diff); continue; }

      if (carrier && carrier.team === team && carrier === p) {
        // --- on the ball: carry toward goal, pass if pressed, shoot in range.
        const gx = attackGoalX(team);
        const goalD = dist(p.x, p.y, gx, CY);
        const nearestFoe = nearestOpponentToBall(teams, team === 'home' ? 'away' : 'home', ball);
        const pressed = nearestFoe && dist(p.x, p.y, nearestFoe.x, nearestFoe.y) < 95;
        const inRange = goalD < 330;
        if (team === 'away') {
          if (inRange && now > 0 && rand() < diff.aiShot * dt * 2.2) {
            doShoot(ball, p, audio, 0.65 + rand() * 0.35, rand);
            continue;
          }
          if (pressed && now > 0 && rand() < dt * 2.4) {
            // Pass to the most open teammate up the pitch.
            let best = null; let bestScore = -Infinity;
            for (const m of mates) {
              if (m === p || m.role === 'GK') continue;
              const foeD = nearestOpponentToBall(teams, team === 'home' ? 'away' : 'home', { x: m.x, y: m.y });
              const open = foeD ? dist(m.x, m.y, foeD.x, foeD.y) : 999;
              const forward = team === 'home' ? m.x : 1050 - m.x;
              const score = open + forward * 0.5;
              if (score > bestScore) { bestScore = score; best = m; }
            }
            if (best) { doPass(ball, p, best, audio); continue; }
          }
          // Carry: head for the goal, veering away from the nearest defender.
          let tx = gx, ty = CY;
          if (nearestFoe) {
            const away = angleTo(nearestFoe.x, nearestFoe.y, p.x, p.y);
            tx = p.x + Math.cos(away) * 60 + (team === 'home' ? 90 : -90);
            ty = p.y + Math.sin(away) * 60;
          }
          const speed = DRIBBLE_SPEED * diff.aiSpeed;
          moveToward(p, tx, clamp(ty, 30, 650), speed, dt);
          p.stamina = Math.max(0, p.stamina - 4 * dt);
        } else {
          // Home teammates without the ball never carry it (the human does);
          // they just hold their support spot.
          const spot = supportSpot(p, ball, teams, team);
          moveToward(p, spot.x, spot.y, WALK_SPEED * 0.85, dt);
        }
        continue;
      }

      if (carrier && carrier.team !== team) {
        // --- defending: the nearest outfield player presses, the rest cover.
        if (p === presser) {
          const speed = WALK_SPEED * 1.12 * diff.aiSpeed;
          moveToward(p, ball.x, ball.y, speed, dt);
          p.stamina = Math.max(0, p.stamina - 6 * dt);
        } else {
          const spot = supportSpot(p, ball, teams, team);
          // Drop between the ball and our goal.
          const gx = defendGoalX(team);
          const mx = (spot.x + gx) / 2 + (ball.x - spot.x) * 0.15;
          moveToward(p, mx, spot.y, WALK_SPEED * 0.9, dt);
        }
        continue;
      }

      // --- loose ball: the nearest player on each side chases it.
      if (!carrier) {
        if (p === presser) {
          moveToward(p, ball.x, ball.y, WALK_SPEED * 1.15 * diff.aiSpeed, dt);
        } else {
          const spot = supportSpot(p, ball, teams, team);
          moveToward(p, spot.x, spot.y, WALK_SPEED * 0.8, dt);
        }
        continue;
      }

      // --- teammate has it: support.
      const spot = supportSpot(p, ball, teams, team);
      moveToward(p, spot.x, spot.y, WALK_SPEED * 0.85, dt);
    }
  }
  // Everyone recovers a little stamina when not sprinting.
  for (const p of [...teams.home, ...teams.away]) {
    if (p !== controlled) p.stamina = Math.min(100, p.stamina + 5 * dt);
  }
}

export { doPass, doShoot };
