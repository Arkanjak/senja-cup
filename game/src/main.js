// Senja Cup — boot and the one loop: input every frame, the world advances in
// fixed 1/60 s steps, the renderer paints what is there. Screens: menu,
// play, paused, end. ?shot=start|play|goal|end stages a frozen scene for a
// screenshot and sets window.__shotReady when painted.
import { STEP } from './config.js';
import { createWorld } from './world.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_MUTE } from './input.js';
import { createRenderer, SCREEN_MENU, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_END } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

function announce(message) {
  status.textContent = message;
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(scene.state, scene.screen, input.mousePos(), world.state.now);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_MENU;
  let accumulator = 0;
  let last = performance.now();

  function startMatch() {
    audio.unlock();
    audio.click();
    world.beginPlay();
    screen = SCREEN_PLAY;
    audio.whistleStart();
    announce(`Kick off. Senja FC lawan Bintang FC, ${world.state.difficultyLabel}.`);
  }

  function backToMenu() {
    world.reset(world.state.difficultyKey);
    screen = SCREEN_MENU;
    announce('Senja Cup. Pilih tingkat kesulitan lalu kick off.');
  }

  function handleMenuClick(mouse) {
    const s = world.state;
    for (const b of s.menuButtons) {
      if (mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h) {
        world.setDifficulty(b.key);
        audio.unlock();
        audio.click();
        return true;
      }
    }
    const k = s.kickoffButton;
    if (mouse.x >= k.x && mouse.x <= k.x + k.w && mouse.y >= k.y && mouse.y <= k.y + k.h) {
      startMatch();
      return true;
    }
    return false;
  }

  function handleActions() {
    const actions = input.takeActions();
    const mouse = input.takeMouse();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (screen === SCREEN_MENU) {
      if (actions & 128) world.setDifficulty('santai');
      if (actions & 256) world.setDifficulty('seimbang');
      if (actions & 512) world.setDifficulty('garang');
      if (mouse.clicked) handleMenuClick(mouse);
      else if (actions & ACTION_CONFIRM) startMatch();
      return;
    }
    if (screen === SCREEN_END) {
      if (actions & ACTION_CONFIRM || mouse.clicked) backToMenu();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Lanjut main.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
      return;
    }
    // Feed this frame's actions into the world step below via the queue.
    pendingActions |= actions;
    pendingMouse.clicked = pendingMouse.clicked || mouse.clicked;
    pendingMouse.rightClicked = pendingMouse.rightClicked || mouse.rightClicked;
    pendingMouse.x = mouse.x;
    pendingMouse.y = mouse.y;
    pendingMouse.shootHeld = input.shootHeld();
  }

  let pendingActions = 0;
  let pendingMouse = { x: 0, y: 0, clicked: false, rightClicked: false, shootHeld: false };

  function step() {
    const s = world.state;
    if (s.phase === 'play') {
      world.stepPlay(STEP, input.direction(), input.isSprint(), pendingActions, pendingMouse, audio);
      if (s.phase === 'end') {
        screen = SCREEN_END;
        const h = s.score.home, a = s.score.away;
        announce(h > a ? `Full time. Senja FC menang ${h}-${a}.` : h < a ? `Full time. Bintang FC menang ${a}-${h}.` : `Full time. Imbang ${h}-${a}.`);
      }
    } else {
      world.step(STEP);
    }
    pendingActions = 0;
    pendingMouse.clicked = false;
    pendingMouse.rightClicked = false;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
      if (screen === SCREEN_PAUSED) accumulator = 0;
    } else {
      accumulator = 0;
      world.step(0); // keep particles ageing on menu/end screens
    }
    renderer.draw(world.state, screen, input.mousePos(), world.state.now);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  // Debug/testing hook: the live match state, for play-testing from a console.
  window.__senja = { world, get screen() { return screen; } };
  announce('Senja Cup. Pilih tingkat kesulitan, lalu tekan Enter atau klik Kick Off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
