// Senja Cup — shared tuning numbers. One place to change how the match feels.
export const PITCH_W = 1050;
export const PITCH_H = 680;
export const GOAL_HALF = 95; // half-height of the goal mouth
export const GOAL_DEPTH = 34;
export const PLAYER_R = 15;
export const BALL_R = 9;

// A 2-minute real match is shown as a full 90-minute match clock.
export const MATCH_SECONDS = 120;
export const MATCH_MINUTES = 90;

export const STEP = 1 / 60;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 325;
export const DRIBBLE_SPEED = 215;
export const SPRINT_DRAIN = 32; // stamina per second while sprinting
export const STAMINA_REGEN = 14;
export const STAMINA_MIN_SPRINT = 12; // need at least this much to sprint

export const BALL_FRICTION = 0.92; // ground roll kept per second
export const BALL_STOP = 12; // below this speed the ball rests
export const PASS_SPEED = 560;
export const PASS_LEAD = 0.28; // seconds the receiver's motion is led by
export const SHOT_MIN_SPEED = 660;
export const SHOT_MAX_SPEED = 1050;
export const SHOT_CHARGE_TIME = 0.9; // seconds of hold for a full-power shot
export const SHOT_LIFT = 260; // upward velocity of a full-power shot
export const GRAVITY = 900;

export const CONTROL_RADIUS = 30; // how close a player must be to trap the ball
export const TACKLE_RADIUS = 38;
export const TACKLE_COOLDOWN = 0.9;
export const SWITCH_COOLDOWN = 0.35;

export const GOAL_PAUSE = 2.6; // seconds the goal celebration holds play
export const DEAD_BALL_PAUSE = 0.9; // throw-in / goal-kick / corner setup time

export const DIFFICULTY = {
  santai: { label: 'Santai', aiSpeed: 0.82, aiReact: 0.55, aiShot: 0.5, gkReach: 0.8 },
  seimbang: { label: 'Seimbang', aiSpeed: 0.95, aiReact: 0.35, aiShot: 0.7, gkReach: 1.0 },
  garang: { label: 'Garang', aiSpeed: 1.08, aiReact: 0.18, aiShot: 0.9, gkReach: 1.2 },
};

export const HOME = {
  name: 'SENJA FC',
  short: 'SEN',
  shirt: '#ff8c2e',
  shirtDark: '#c85f00',
  shorts: '#2b2b3a',
  socks: '#ff8c2e',
  text: '#fff3e0',
};
export const AWAY = {
  name: 'BINTANG FC',
  short: 'BIN',
  shirt: '#2ea8ff',
  shirtDark: '#0f6fc4',
  shorts: '#10233a',
  socks: '#2ea8ff',
  text: '#eaf6ff',
};
