// Senja Cup — the match itself: score, clock, kickoffs, goals, throw-ins,
// goal kicks and corners, tackles, switching, and the confetti. The renderer
// only paints this state; main.js only feeds it input.
import {
  MATCH_SECONDS, GOAL_PAUSE, DEAD_BALL_PAUSE, TACKLE_RADIUS, TACKLE_COOLDOWN,
  SWITCH_COOLDOWN, SHOT_MIN_SPEED, SHOT_MAX_SPEED, SHOT_CHARGE_TIME, SHOT_LIFT,
  PASS_SPEED, CONTROL_RADIUS, DIFFICULTY, PITCH_W, PITCH_H, GOAL_HALF,
} from './config.js';
import {
  CX, CY, attackGoalX, defendGoalX, crossedGoalLine, crossedSideline,
  crossedGoalLineOutsideMouth, angleTo, dist, clamp, turnTo,
} from './pitch.js';
import { createTeams, resetForKickoff, teamPlayers, goalkeeper, stepControlled, nearestToBall, bestReceiver } from './players.js';
import { createBall, resetBall, stickToOwner, kick, stepBall, tryTrap, ballSpeed } from './ball.js';
import { stepAi, createAi, doPass, doShoot } from './ai.js';
import { ACTION_PASS, ACTION_SHOOT, ACTION_TACKLE, ACTION_SWITCH } from './input.js';

const CONFETTI_COLORS = ['#ffd682', '#ff8c2e', '#ff5d5d', '#2ea8ff', '#7dff9a', '#fff'];

export function createWorld() {
  const state = {
    teams: createTeams(PITCH_W, PITCH_H),
    ball: createBall(),
    score: { home: 0, away: 0 },
    elapsed: 0,
    phase: 'menu', // menu | play | goal | deadball | end
    phaseAt: 0,
    banner: null,
    particles: [],
    stats: { shotsHome: 0, shotsAway: 0, passesHome: 0, tackles: 0 },
    difficultyKey: 'seimbang',
    difficulty: DIFFICULTY.seimbang,
    difficultyLabel: DIFFICULTY.seimbang.label,
    controlled: null,
    charge: 0,
    charging: false,
    switchAt: -99,
    tackleAt: -99,
    now: 0,
    endLine: '',
    deadBall: null, // { kind, x, y, team } waiting to resume
    menuButtons: [
      { key: 'santai', label: 'Santai', desc: 'Lawan santai', x: 340, y: 360, w: 180, h: 64, selected: false },
      { key: 'seimbang', label: 'Seimbang', desc: 'Lawan sepadan', x: 550, y: 360, w: 180, h: 64, selected: true },
      { key: 'garang', label: 'Garang', desc: 'Lawan agresif', x: 760, y: 360, w: 180, h: 64, selected: false },
    ],
    kickoffButton: { x: 520, y: 460, w: 240, h: 64 },
  };
  const ai = createAi();

  function spawnConfetti(x, y) {
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 420;
      state.particles.push({
        x: 115 + x, y: 92 + y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 160,
        size: 3 + Math.random() * 5,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        life: 1.4 + Math.random() * 0.9, maxLife: 2.3,
      });
    }
  }

  function stepParticles(dt) {
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.vy += 520 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);
  }

  function setDifficulty(key) {
    state.difficultyKey = key;
    state.difficulty = DIFFICULTY[key];
    state.difficultyLabel = DIFFICULTY[key].label;
    for (const b of state.menuButtons) b.selected = b.key === key;
  }

  function reset(difficultyKey = 'seimbang') {
    setDifficulty(difficultyKey);
    state.teams = createTeams(PITCH_W, PITCH_H);
    state.ball = createBall();
    state.score = { home: 0, away: 0 };
    state.elapsed = 0;
    state.phase = 'menu';
    state.banner = null;
    state.particles = [];
    state.stats = { shotsHome: 0, shotsAway: 0, passesHome: 0, tackles: 0 };
    state.controlled = null;
    state.charge = 0;
    state.charging = false;
    state.deadBall = null;
    state.endLine = '';
    state.now = 0;
  }

  function kickoff(team) {
    const striker = resetForKickoff(state.teams, team, PITCH_W, PITCH_H);
    resetBall(state.ball, CX, CY);
    stickToOwner(state.ball, striker);
    state.controlled = team === 'home' ? striker : nearestToBall(state.teams, 'home', CX, CY);
    state.phase = 'play';
    state.phaseAt = state.now;
  }

  function beginPlay() {
    kickoff('home');
  }

  function onGoal(scoringTeam, audio) {
    state.score[scoringTeam] += 1;
    const scorerName = scoringTeam === 'home' ? 'SENJA FC' : 'BINTANG FC';
    state.banner = {
      text: 'GOOOL!',
      sub: `${scorerName} — ${state.score.home} : ${state.score.away}`,
      color: scoringTeam === 'home' ? '#ffd682' : '#7db8ff',
      at: state.now,
    };
    spawnConfetti(state.ball.x, state.ball.y);
    audio.goalCheer();
    state.phase = 'goal';
    state.phaseAt = state.now;
    state.concededBy = scoringTeam === 'home' ? 'away' : 'home';
  }

  function setupDeadBall(kind, x, y, team) {
    state.deadBall = { kind, x, y, team };
    state.phase = 'deadball';
    state.phaseAt = state.now;
    resetBall(state.ball, x, y);
  }

  function resumeDeadBall() {
    const d = state.deadBall;
    if (!d) { state.phase = 'play'; return; }
    let taker;
    if (d.kind === 'goalkick') taker = goalkeeper(state.teams, d.team);
    else taker = nearestToBall(state.teams, d.team, d.x, d.y);
    taker.x = d.x;
    taker.y = clamp(d.y, 30, PITCH_H - 30);
    stickToOwner(state.ball, taker);
    if (d.team === 'home') state.controlled = taker;
    state.deadBall = null;
    state.phase = 'play';
    state.phaseAt = state.now;
  }

  function checkOutOfBounds(audio) {
    const b = state.ball;
    if (b.owner) return;
    const scored = crossedGoalLine(b.x, b.y);
    if (scored) { onGoal(scored, audio); return; }
    if (crossedSideline(b.y)) {
      const team = b.lastTouch === 'home' ? 'away' : 'home';
      setupDeadBall('throwin', clamp(b.x, 40, PITCH_W - 40), b.y < 0 ? 24 : PITCH_H - 24, team);
      return;
    }
    if (crossedGoalLineOutsideMouth(b.x, b.y)) {
      const attackingRight = b.x > PITCH_W;
      const attackingTeam = attackingRight ? 'home' : 'away';
      const defendingTeam = attackingRight ? 'away' : 'home';
      if (b.lastTouch === attackingTeam) {
        // Attacker's touch last: goal kick for the defence.
        const gx = attackingRight ? PITCH_W - 130 : 130;
        setupDeadBall('goalkick', gx, CY, defendingTeam);
      } else {
        // Defender's touch last: corner for the attack.
        const cx = attackingRight ? PITCH_W - 30 : 30;
        const cy = b.y < CY ? 30 : PITCH_H - 30;
        setupDeadBall('corner', cx, cy, attackingTeam);
      }
    }
  }

  function humanPass(audio, towardX, towardY) {
    const p = state.controlled;
    if (!p || !p.hasBall) return;
    const mates = teamPlayers(state.teams, 'home').filter((m) => m !== p && m.role !== 'GK');
    let best = null;
    let bestScore = -Infinity;
    const wantAngle = towardX !== undefined ? angleTo(p.x, p.y, towardX, towardY) : p.face;
    for (const m of mates) {
      const a = angleTo(p.x, p.y, m.x, m.y);
      const align = Math.cos(turnTo(wantAngle, a));
      if (align < 0.2) continue;
      const d = dist(p.x, p.y, m.x, m.y);
      const score = align * 2 - d / 400;
      if (score > bestScore) { bestScore = score; best = m; }
    }
    // Nobody in the facing cone (e.g. everyone is behind): fall back to the
    // best-placed teammate overall so X always does something useful.
    if (!best) best = bestReceiver(state.teams, 'home', p.x, p.y);
    if (best) {
      doPass(state.ball, p, best, audio);
      state.stats.passesHome += 1;
      state.controlled = best;
    } else if (towardX !== undefined) {
      // No teammate that way: knock it into space as a through ball.
      const d = dist(p.x, p.y, towardX, towardY);
      const speed = Math.max(PASS_SPEED, d * 1.6);
      kick(state.ball, Math.cos(wantAngle) * speed, Math.sin(wantAngle) * speed, 0);
      state.ball.lastTouch = 'home';
      p.hasBall = false;
      audio.kick(0.5);
    }
  }

  function humanShoot(audio, power) {
    const p = state.controlled;
    if (!p || !p.hasBall) return;
    state.stats.shotsHome += 1;
    doShoot(state.ball, p, audio, power);
    // Control passes to the nearest teammate upfield after a shot.
    state.controlled = nearestToBall(state.teams, 'home', state.ball.x, state.ball.y, p);
  }

  function humanTackle(audio) {
    const p = state.controlled;
    if (!p || state.now - state.tackleAt < TACKLE_COOLDOWN) return;
    state.tackleAt = state.now;
    const carrier = state.ball.owner;
    if (carrier && carrier.team === 'away' && dist(p.x, p.y, carrier.x, carrier.y) < TACKLE_RADIUS) {
      const chance = 0.72 + (p.stamina / 100) * 0.2;
      if (Math.random() < chance) {
        carrier.hasBall = false;
        stickToOwner(state.ball, p);
        state.stats.tackles += 1;
        audio.tackle();
      }
    }
  }

  // Defenders can nick the ball off the human carrier when they get tight.
  function aiTackles(dt) {
    const carrier = state.ball.owner;
    if (!carrier || carrier.team !== 'home') return;
    // A fresh kickoff is protected: the defence may not nick the ball for the
    // first 1.5 seconds, so the human always gets a clean start.
    if (state.now - state.phaseAt < 1.5) return;
    const diff = state.difficulty;
    for (const foe of teamPlayers(state.teams, 'away')) {
      if (foe.role === 'GK') continue;
      if (dist(foe.x, foe.y, carrier.x, carrier.y) < 26) {
        const rate = 0.32 * (diff.aiShot + 0.4);
        if (Math.random() < rate * dt) {
          carrier.hasBall = false;
          stickToOwner(state.ball, foe);
          state.controlled = nearestToBall(state.teams, 'home', state.ball.x, state.ball.y);
          break;
        }
      }
    }
  }

  function switchPlayer() {
    if (state.now - state.switchAt < SWITCH_COOLDOWN) return;
    state.switchAt = state.now;
    const b = state.ball;
    const next = nearestToBall(state.teams, 'home', b.x, b.y, state.controlled);
    if (next) {
      state.controlled = next;
      next.switchFlash = 0.4;
    }
  }

  // One fixed step of live play. `move` is a unit vector, `actions` the edge
  // bits from input, `mouse` the latest mouse state.
  function stepPlay(dt, move, sprinting, actions, mouse, audio) {
    state.now += dt;
    state.elapsed += dt;

    // Charge shots while the key is held; release fires.
    if (actions & ACTION_SHOOT) state.charging = true;
    if (state.charging) {
      state.charge = Math.min(1, state.charge + dt / SHOT_CHARGE_TIME);
    }
    if (state.charging && !mouse.shootHeld) {
      const power = 0.3 + state.charge * 0.7;
      humanShoot(audio, power);
      state.charging = false;
      state.charge = 0;
    }
    if (actions & ACTION_PASS) humanPass(audio);
    if (actions & ACTION_TACKLE) humanTackle(audio);
    if (actions & ACTION_SWITCH) switchPlayer();
    if (mouse.clicked) {
      const pt = mouseToPitch(mouse);
      if (state.controlled?.hasBall) humanPass(audio, pt.x, pt.y);
      mouse.clicked = false;
    }
    if (mouse.rightClicked) {
      if (state.controlled?.hasBall) humanShoot(audio, 0.75);
      mouse.rightClicked = false;
    }

    // Move the human's player; the AI moves everyone else.
    const c = state.controlled;
    if (c) {
      stepControlled(c, move, sprinting, c.hasBall, dt);
      if (c.switchFlash > 0) c.switchFlash -= dt;
    }
    stepAi(state.teams, state.ball, c, state.difficulty, state.now, dt, audio);

    // The ball: dribble, roll, bounce, trap.
    stepBall(state.ball, dt);
    const trap = tryTrap(state.ball, [...state.teams.home, ...state.teams.away], state.now);
    if (trap?.trappedBy) {
      const t = trap.trappedBy;
      if (t.team === 'home') state.controlled = t;
      else if (state.controlled?.hasBall === false && !state.ball.owner) state.controlled = nearestToBall(state.teams, 'home', state.ball.x, state.ball.y);
    } else if (trap?.parriedBy) {
      audio.saveCheer();
    }
    aiTackles(dt);
    checkOutOfBounds(audio);

    // Keep the controlled player sensible: if our team has the ball and the
    // carrier is a teammate, control follows the carrier.
    if (state.ball.owner?.team === 'home') state.controlled = state.ball.owner;
    else if (!state.ball.owner) {
      const near = nearestToBall(state.teams, 'home', state.ball.x, state.ball.y);
      if (near && dist(near.x, near.y, state.ball.x, state.ball.y) < 220) state.controlled = near;
    }

    stepParticles(dt);

    // Full time.
    if (state.elapsed >= MATCH_SECONDS) {
      state.phase = 'end';
      state.phaseAt = state.now;
      const h = state.score.home, a = state.score.away;
      state.endLine = h > a
        ? 'Kemenangan yang pantas di bawah lampu senja. Terima kasih sudah main!'
        : h < a
          ? 'Bintang FC lebih tajam hari ini. Balas dendam di laga berikutnya!'
          : 'Skor imbang — kedua tim sama kuatnya malam ini.';
      audio.whistleEnd();
    }
  }

  function step(dt) {
    // Non-play phases still age particles and the banner clock.
    state.now += dt;
    stepParticles(dt);
    if (state.phase === 'goal' && state.now - state.phaseAt >= GOAL_PAUSE) {
      kickoff(state.concededBy || 'away');
    } else if (state.phase === 'deadball' && state.now - state.phaseAt >= DEAD_BALL_PAUSE) {
      resumeDeadBall();
    }
  }

  function mouseToPitch(mouse) {
    // Mouse arrives in canvas pixels; the pitch starts at (115, 92).
    return { x: mouse.x - 115, y: mouse.y - 92 };
  }

  return {
    state, ai,
    reset, beginPlay, kickoff, setDifficulty, spawnConfetti,
    step, stepPlay,
  };
}
