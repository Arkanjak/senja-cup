// Senja Cup — the ball. Ground roll with friction, a height axis so shots
// rise and bounce, and capture rules: a loose ball is trapped by the first
// player close enough while it is low and slow enough.
import {
  BALL_R, BALL_FRICTION, BALL_STOP, GRAVITY, CONTROL_RADIUS, PITCH_W, PITCH_H,
} from './config.js';
import { CX, CY, dist } from './pitch.js';

export function createBall() {
  return {
    x: CX, y: CY, z: 0,
    vx: 0, vy: 0, vz: 0,
    owner: null, // the player dribbling it, or null when loose
    lastTouch: null, // team that last touched it (for throw-ins / corners)
    spin: 0,
  };
}

export function resetBall(ball, x = CX, y = CY) {
  ball.x = x; ball.y = y; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = null;
  ball.spin = 0;
}

// A player dribbling keeps the ball glued a step ahead of their boots.
export function stickToOwner(ball, owner) {
  const ahead = 20;
  ball.x = owner.x + Math.cos(owner.face) * ahead;
  ball.y = owner.y + Math.sin(owner.face) * ahead;
  ball.z = 0;
  ball.vx = owner.vx;
  ball.vy = owner.vy;
  ball.vz = 0;
  ball.owner = owner;
  ball.lastTouch = owner.team;
}

export function kick(ball, vx, vy, vz = 0) {
  ball.owner = null;
  ball.vx = vx; ball.vy = vy; ball.vz = vz;
  ball.spin += Math.hypot(vx, vy) * 0.0004;
}

export function stepBall(ball, dt) {
  if (ball.owner) {
    stickToOwner(ball, ball.owner);
    return;
  }
  const fr = Math.pow(BALL_FRICTION, dt * 60);
  ball.vx *= fr;
  ball.vy *= fr;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 140) {
        ball.vz = -ball.vz * 0.42; // bounce
        ball.vx *= 0.7; ball.vy *= 0.7;
      } else {
        ball.vz = 0;
      }
    }
  }
  if (Math.hypot(ball.vx, ball.vy) < BALL_STOP && ball.z === 0) {
    ball.vx = 0; ball.vy = 0;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
}

// Try to trap a loose ball. A high ball can only be trapped once it drops;
// a fast ball needs the player almost on top of it.
export function tryTrap(ball, players, now) {
  if (ball.owner || ball.z > 46) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  const reach = speed > 420 ? CONTROL_RADIUS * 0.7 : CONTROL_RADIUS;
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < reach && d < bestD) { bestD = d; best = p; }
  }
  if (!best) return null;
  // A goalkeeper parries a fast shot instead of trapping it cleanly — but
  // only if he is right on the ball's line; a well-placed shot beats him.
  if (best.role === 'GK' && speed > 500) {
    if (bestD > CONTROL_RADIUS * 0.55) return null; // beaten — the ball flies on
    const away = Math.atan2(ball.y - CY, ball.x - (best.team === 'home' ? 0 : PITCH_W));
    kick(ball, Math.cos(away) * 380, Math.sin(away) * 380, 130);
    ball.lastTouch = best.team;
    return { parriedBy: best };
  }
  stickToOwner(ball, best);
  return { trappedBy: best };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}
export { BALL_R, PITCH_W, PITCH_H };
