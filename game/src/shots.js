// Senja Cup — staged scenes for screenshots. ?shot=start|play|goal|end (with
// &seed=N) paints one frozen scene instead of running the loop, then sets
// window.__shotReady so a screenshot tool knows the frame is done.
import { SCREEN_MENU, SCREEN_PLAY, SCREEN_END } from './render.js';
import { createWorld } from './world.js';

export function stageShot(name, world) {
  if (name === 'start') {
    world.reset('seimbang');
    return { screen: SCREEN_MENU, state: world.state };
  }
  if (name === 'play') {
    world.reset('seimbang');
    world.beginPlay();
    // A lively midfield moment: ball loose near the centre, both teams
    // converging, the score already 1-0 and the clock at 34:12.
    const s = world.state;
    s.elapsed = 45.6;
    s.score.home = 1;
    s.ball.owner = null;
    s.ball.x = 560; s.ball.y = 300;
    s.ball.vx = 320; s.ball.vy = -140;
    const h = s.teams.home, a = s.teams.away;
    h[4].x = 540; h[4].y = 330; h[4].hasBall = false;
    h[3].x = 470; h[3].y = 430;
    h[1].x = 380; h[1].y = 240;
    a[4].x = 610; a[4].y = 280;
    a[3].x = 640; a[3].y = 400;
    a[1].x = 700; a[1].y = 220;
    s.controlled = h[4];
    return { screen: SCREEN_PLAY, state: s };
  }
  if (name === 'goal') {
    world.reset('seimbang');
    world.beginPlay();
    const s = world.state;
    s.elapsed = 78.2;
    s.score.home = 2;
    s.score.away = 1;
    s.banner = { text: 'GOOOL!', sub: 'Senja FC — tendangan keras dari luar kotak penalti!', color: '#ffd682', at: 0 };
    s.ball.x = 1020; s.ball.y = 340; s.ball.z = 0;
    s.ball.vx = 0; s.ball.vy = 0;
    const h = s.teams.home;
    h[4].x = 880; h[4].y = 340;
    h[3].x = 820; h[3].y = 420;
    s.controlled = h[4];
    world.spawnConfetti(1020, 340);
    // Let the confetti fly and the banner pop: age the world a little so the
    // staged frame shows the celebration mid-burst, not at its first instant.
    for (let i = 0; i < 40; i++) world.step(0.016);
    return { screen: SCREEN_PLAY, state: s };
  }
  if (name === 'end') {
    world.reset('seimbang');
    world.beginPlay();
    const s = world.state;
    s.elapsed = 120;
    s.score.home = 3;
    s.score.away = 1;
    s.stats.shotsHome = 9; s.stats.shotsAway = 5;
    s.stats.passesHome = 14; s.stats.tackles = 6;
    s.endLine = 'Kemenangan yang pantas di bawah lampu senja. Terima kasih sudah main!';
    return { screen: SCREEN_END, state: s };
  }
  return { screen: SCREEN_MENU, state: world.state };
}

export { createWorld };
