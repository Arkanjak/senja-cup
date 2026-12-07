// Senja Cup — keyboard and mouse. Movement keys give a direction vector;
// action keys are edge-triggered (a press is consumed once by the game loop).
export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_TACKLE = 4;
export const ACTION_SWITCH = 8;
export const ACTION_CONFIRM = 16;
export const ACTION_PAUSE = 32;
export const ACTION_MUTE = 64;

const MOVE_KEYS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas) {
  const down = new Set();
  let queued = 0;
  let shootHeld = false;
  let shootHeldTime = 0;
  let mouse = { x: 0, y: 0, clicked: false, rightClicked: false };
  let lastMouseDownAt = 0;

  function isSprint() {
    return down.has('ShiftLeft') || down.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (e.repeat) return;
    down.add(e.code);
    if (e.code === 'KeyX' || e.code === 'KeyJ') queued |= ACTION_PASS;
    if (e.code === 'KeyZ' || e.code === 'KeyK') { queued |= ACTION_SHOOT; shootHeld = true; shootHeldTime = 0; }
    if (e.code === 'Space') { queued |= ACTION_SHOOT; shootHeld = true; shootHeldTime = 0; }
    if (e.code === 'KeyC' || e.code === 'KeyL') queued |= ACTION_TACKLE;
    if (e.code === 'KeyQ' || e.code === 'Tab') { queued |= ACTION_SWITCH; e.preventDefault(); }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') queued |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') queued |= ACTION_PAUSE;
    if (e.code === 'KeyM') queued |= ACTION_MUTE;
    if (e.code === 'Digit1') queued |= 128; // difficulty shortcuts, read by the menu
    if (e.code === 'Digit2') queued |= 256;
    if (e.code === 'Digit3') queued |= 512;
  });
  window.addEventListener('keyup', (e) => {
    down.delete(e.code);
    if (e.code === 'KeyZ' || e.code === 'KeyK' || e.code === 'Space') shootHeld = false;
  });
  window.addEventListener('blur', () => { down.clear(); shootHeld = false; });

  function toGameCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  canvas.addEventListener('mousedown', (e) => {
    const p = toGameCoords(e);
    mouse.x = p.x; mouse.y = p.y;
    lastMouseDownAt = performance.now();
    if (e.button === 0) mouse.clicked = true;
    if (e.button === 2) mouse.rightClicked = true;
  });
  canvas.addEventListener('mousemove', (e) => {
    const p = toGameCoords(e);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    // Unit movement vector from held keys (0,0 when none).
    direction() {
      let x = 0, y = 0;
      for (const code of down) {
        const v = MOVE_KEYS[code];
        if (v) { x += v[0]; y += v[1]; }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    isSprint,
    shootHeld() { return shootHeld; },
    // Seconds the shoot key has been held this press (for charge shots).
    shootCharge(dt) {
      if (shootHeld) shootHeldTime += dt;
      return shootHeldTime;
    },
    takeActions() {
      const a = queued;
      queued = 0;
      return a;
    },
    takeMouse() {
      const m = { ...mouse, justDown: mouse.clicked && performance.now() - lastMouseDownAt < 120 };
      mouse.clicked = false;
      mouse.rightClicked = false;
      return m;
    },
    mousePos() { return { x: mouse.x, y: mouse.y }; },
  };
}
