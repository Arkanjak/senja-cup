// Senja Cup — the two squads. A player is a spot on the pitch, a role, a
// stamina tank and a home position to drift back to. Movement, sprinting and
// switching live here; decisions live in ai.js and main.js.
import {
  PLAYER_R, WALK_SPEED, SPRINT_SPEED, DRIBBLE_SPEED, SPRINT_DRAIN,
  STAMINA_REGEN, STAMINA_MIN_SPRINT, HOME, AWAY,
} from './config.js';
import { CX, CY, clamp, clampToPitch, dist } from './pitch.js';

let nextId = 1;

// Formation spots as fractions of the pitch, from the team's own goal.
// 5-a-side: keeper, two defenders, one midfielder, one striker.
const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.24, y: 0.28 },
  { role: 'DF', x: 0.24, y: 0.72 },
  { role: 'MF', x: 0.48, y: 0.5 },
  { role: 'FW', x: 0.72, y: 0.5 },
];
const NUMBERS = [1, 2, 3, 8, 9];

export function createPlayer(team, index, pitchW, pitchH) {
  const spot = FORMATION[index];
  const kit = team === 'home' ? HOME : AWAY;
  // Away spots are mirrored so both teams face the goal they attack.
  const hx = team === 'home' ? spot.x * pitchW : pitchW - spot.x * pitchW;
  return {
    id: nextId++,
    team,
    role: spot.role,
    number: NUMBERS[index],
    kit,
    x: hx,
    y: spot.y * pitchH,
    homeX: hx,
    homeY: spot.y * pitchH,
    vx: 0, vy: 0,
    face: team === 'home' ? 0 : Math.PI, // direction the player is looking
    speed: WALK_SPEED,
    stamina: 100,
    hasBall: false,
    tackleAt: -99,
    switchFlash: 0,
    tired: false,
  };
}

export function createTeams(pitchW, pitchH) {
  const home = FORMATION.map((_, i) => createPlayer('home', i, pitchW, pitchH));
  const away = FORMATION.map((_, i) => createPlayer('away', i, pitchW, pitchH));
  return { home, away };
}

export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}
export function teamPlayers(teams, team) {
  return team === 'home' ? teams.home : teams.away;
}
export function goalkeeper(teams, team) {
  return teamPlayers(teams, team)[0];
}

// Kickoff spots: striker on the centre spot, the rest behind the halfway line.
export function resetForKickoff(teams, kickingTeam, pitchW, pitchH) {
  for (const p of allPlayers(teams)) {
    let x = p.homeX, y = p.homeY;
    if (p.role === 'FW') {
      x = kickingTeam === p.team ? CX - (p.team === 'home' ? 26 : -26) : CX + (p.team === 'home' ? 220 : -220);
      y = CY;
    } else if (p.role === 'MF') {
      x = p.team === kickingTeam ? CX + (p.team === 'home' ? -140 : 140) : CX + (p.team === 'home' ? 190 : -190);
    } else if (p.role === 'DF') {
      const side = p.homeY < CY ? -1 : 1;
      x = CX + (p.team === 'home' ? -190 : 190);
      y = CY + side * 130;
    }
    p.x = x; p.y = y; p.vx = 0; p.vy = 0;
    p.stamina = Math.max(p.stamina, 55);
    p.hasBall = false;
    p.face = p.team === 'home' ? 0 : Math.PI;
  }
  const striker = teamPlayers(teams, kickingTeam).find((p) => p.role === 'FW');
  striker.hasBall = true;
  striker.x = CX;
  striker.y = CY;
  return striker;
}

// Move a player toward a target point at up to `speed`, with a soft arrival.
export function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) { p.vx = 0; p.vy = 0; return; }
  const s = Math.min(speed, d / Math.max(dt, 0.001) * 0.9);
  p.vx = ((tx - p.x) / d) * s;
  p.vy = ((ty - p.y) / d) * s;
  p.face = Math.atan2(p.vy, p.vx);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

export function integrate(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const c = clampToPitch(p.x, p.y, PLAYER_R);
  p.x = c.x; p.y = c.y;
}

// The human's controlled player: WASD/arrows, Shift to sprint (drains the
// tank; an empty tank means walking until it recovers a little).
export function stepControlled(p, dir, sprinting, hasBall, dt) {
  const wantSprint = sprinting && p.stamina > STAMINA_MIN_SPRINT && (dir.x !== 0 || dir.y !== 0);
  const top = hasBall ? DRIBBLE_SPEED : WALK_SPEED;
  const speed = wantSprint ? SPRINT_SPEED : top;
  if (dir.x !== 0 || dir.y !== 0) {
    p.vx = dir.x * speed;
    p.vy = dir.y * speed;
    p.face = Math.atan2(dir.y, dir.x);
  } else {
    p.vx = 0; p.vy = 0;
  }
  if (wantSprint) p.stamina = Math.max(0, p.stamina - SPRINT_DRAIN * dt);
  else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
  p.tired = p.stamina < 25;
  integrate(p, dt);
}

// Pick the teammate best placed to receive the ball next: closest to it,
// biased toward the team's attacking half so control flows forward.
export function bestReceiver(teams, team, ballX, ballY) {
  let best = null;
  let bestScore = Infinity;
  for (const p of teamPlayers(teams, team)) {
    if (p.role === 'GK') continue;
    const d = dist(p.x, p.y, ballX, ballY);
    const forward = team === 'home' ? p.x : (1050 - p.x);
    const score = d - forward * 0.35;
    if (score < bestScore) { bestScore = score; best = p; }
  }
  return best;
}

// The controlled player is whoever on the human team is nearest the ball
// (or already has it); the switch key cycles to the next-nearest instead.
export function nearestToBall(teams, team, ballX, ballY, exclude = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of teamPlayers(teams, team)) {
    if (p === exclude || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ballX, ballY);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best || goalkeeper(teams, team);
}
export function clampStamina(p) {
  p.stamina = clamp(p.stamina, 0, 100);
}
