// Senja Cup — pitch geometry: where the lines, boxes and goals live, and the
// questions the rules ask about a point on the pitch.
import { PITCH_W, PITCH_H, GOAL_HALF, GOAL_DEPTH } from './config.js';

export const CX = PITCH_W / 2;
export const CY = PITCH_H / 2;

// Attacking direction: home attacks the right-hand goal, away the left.
export function attackGoalX(team) {
  return team === 'home' ? PITCH_W : 0;
}
export function defendGoalX(team) {
  return team === 'home' ? 0 : PITCH_W;
}
export function goalCenterY() {
  return CY;
}

export function inPitch(x, y, margin = 0) {
  return x >= -margin && x <= PITCH_W + margin && y >= -margin && y <= PITCH_H + margin;
}
export function inGoalMouth(y) {
  return Math.abs(y - CY) <= GOAL_HALF;
}

// The ball has crossed a goal line. Returns 'home' | 'away' | null:
// the team that SCORED (away scores in the left goal, home in the right).
export function crossedGoalLine(x, y) {
  if (!inGoalMouth(y)) return null;
  if (x < -GOAL_DEPTH * 0.4) return 'away';
  if (x > PITCH_W + GOAL_DEPTH * 0.4) return 'home';
  return null;
}
export function crossedSideline(y) {
  return y < 0 || y > PITCH_H;
}
export function crossedGoalLineOutsideMouth(x, y) {
  if (inGoalMouth(y)) return false;
  return x < 0 || x > PITCH_W;
}

export function clampToPitch(x, y, r = 0) {
  return {
    x: Math.max(r, Math.min(PITCH_W - r, x)),
    y: Math.max(r, Math.min(PITCH_H - r, y)),
  };
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}
// Smallest signed turn from angle a to angle b, in (-PI, PI].
export function turnTo(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d <= -Math.PI) d += Math.PI * 2;
  return d;
}
export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
