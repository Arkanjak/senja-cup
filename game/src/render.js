// Senja Cup — everything on screen: the dusk stadium, the marked pitch, the
// two kits, the ball with its shadow, the scoreboard and clock, and the menu,
// goal and full-time screens. Canvas is fixed 1280x800 and scaled by CSS.
import { PITCH_W, PITCH_H, GOAL_HALF, GOAL_DEPTH, PLAYER_R, BALL_R, MATCH_MINUTES } from './config.js';
import { CX, CY } from './pitch.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_END = 'end';

const VW = 1280;
const VH = 800;
const HUD_H = 64;
// The pitch sits in this rectangle on the canvas (1:1 with pitch units).
const PX = 115, PY = 92;

export function toScreen(x, y) {
  return { x: PX + x, y: PY + y };
}
export function toPitch(sx, sy) {
  return { x: sx - PX, y: sy - PY };
}
export function pitchRect() {
  return { x: PX, y: PY, w: PITCH_W, h: PITCH_H };
}

// Deterministic crowd dots: a cheap hash of the seat index so the stands
// don't shimmer between frames.
function seatHash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
const CROWD_COLORS = ['#f5e6c8', '#ffd9a0', '#cfe8ff', '#ffb3b3', '#d8ffd8', '#e8d8ff', '#fff', '#9fb8d8'];

export function createRenderer(canvas) {
  canvas.width = VW;
  canvas.height = VH;
  const ctx = canvas.getContext('2d');

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawStands(t, celebrating) {
    // Dusk sky.
    const sky = ctx.createLinearGradient(0, 0, 0, VH);
    sky.addColorStop(0, '#1b2340');
    sky.addColorStop(0.45, '#4a2b52');
    sky.addColorStop(0.75, '#8a3d4d');
    sky.addColorStop(1, '#c96a3f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VW, VH);
    // Setting sun.
    const sun = ctx.createRadialGradient(1060, 130, 8, 1060, 130, 90);
    sun.addColorStop(0, 'rgba(255, 214, 130, 0.95)');
    sun.addColorStop(0.5, 'rgba(255, 150, 80, 0.45)');
    sun.addColorStop(1, 'rgba(255, 150, 80, 0)');
    ctx.fillStyle = sun;
    ctx.fillRect(940, 10, 240, 240);
    ctx.fillStyle = '#ffd682';
    ctx.beginPath(); ctx.arc(1060, 130, 34, 0, Math.PI * 2); ctx.fill();
    // Floodlight towers.
    for (const fx of [150, 1130]) {
      ctx.strokeStyle = '#2a2f45';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, 62); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.arc(fx + i * 16, 66, 5, 0, Math.PI * 2); ctx.fill();
      }
      const beam = ctx.createLinearGradient(fx, 70, fx, 240);
      beam.addColorStop(0, 'rgba(255, 233, 168, 0.20)');
      beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(fx - 24, 70); ctx.lineTo(fx + 24, 70); ctx.lineTo(fx + 120, 260); ctx.lineTo(fx - 120, 260); ctx.closePath(); ctx.fill();
    }
    // Crowd stands: two bands of seated dots, top and bottom.
    for (const band of [{ y0: 0, y1: 78 }, { y0: 786, y1: 800 }]) {
      ctx.fillStyle = '#232742';
      ctx.fillRect(0, band.y0, VW, band.y1 - band.y0);
      const rows = Math.floor((band.y1 - band.y0) / 11);
      for (let r = 0; r < rows; r++) {
        const y = band.y0 + 6 + r * 11;
        for (let i = 0; i < 150; i++) {
          const x = 8 + i * 8.4 + (r % 2) * 4;
          const h = seatHash(i * 31 + r * 7);
          const jump = celebrating && h > 0.86 ? -Math.abs(Math.sin(t * 9 + i)) * 7 : 0;
          ctx.fillStyle = CROWD_COLORS[Math.floor(h * CROWD_COLORS.length)];
          ctx.globalAlpha = 0.55 + h * 0.45;
          ctx.fillRect(x, y + jump, 4, 4);
        }
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawPitch(t) {
    // Mown stripes.
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(PX + i * (PITCH_W / 10), PY, PITCH_W / 10 + 1, PITCH_H);
    }
    // Surround.
    ctx.fillStyle = '#1f7a3c';
    ctx.fillRect(PX - 14, PY - 14, PITCH_W + 28, PITCH_H + 28);
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#2f9e4f' : '#2a8f47';
      ctx.fillRect(PX + i * (PITCH_W / 10), PY, PITCH_W / 10 + 1, PITCH_H);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    // Boundary.
    ctx.strokeRect(PX, PY, PITCH_W, PITCH_H);
    // Halfway line + centre circle + spot.
    ctx.beginPath(); ctx.moveTo(PX + CX, PY); ctx.lineTo(PX + CX, PY + PITCH_H); ctx.stroke();
    ctx.beginPath(); ctx.arc(PX + CX, PY + CY, 92, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(PX + CX, PY + CY, 4, 0, Math.PI * 2); ctx.fill();
    // Boxes, six-yard boxes, penalty spots and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PX : PX + PITCH_W;
      const dir = left ? 1 : -1;
      ctx.strokeRect(left ? PX : PX + PITCH_W - 165, PY + CY - 200, 165, 400);
      ctx.strokeRect(left ? PX : PX + PITCH_W - 62, PY + CY - 110, 62, 220);
      ctx.beginPath(); ctx.arc(gx + dir * 118, PY + CY, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.arc(gx + dir * 118, PY + CY, 72, left ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1, left ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1);
      ctx.stroke();
      // Corner arcs.
      for (const cy of [PY, PY + PITCH_H]) {
        ctx.beginPath(); ctx.arc(gx, cy, 14, 0, Math.PI * 2); ctx.stroke();
      }
    }
    // Goals: net box behind each line, posts in front.
    for (const side of [0, 1]) {
      const left = side === 0;
      const gx = left ? PX : PX + PITCH_W;
      const nx = left ? gx - GOAL_DEPTH : gx;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(nx, PY + CY - GOAL_HALF, GOAL_DEPTH, GOAL_HALF * 2);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(nx + (GOAL_DEPTH / 4) * i, PY + CY - GOAL_HALF); ctx.lineTo(nx + (GOAL_DEPTH / 4) * i, PY + CY + GOAL_HALF); ctx.stroke();
      }
      for (let i = 1; i < 8; i++) {
        ctx.beginPath(); ctx.moveTo(nx, PY + CY - GOAL_HALF + (GOAL_HALF * 2 / 8) * i); ctx.lineTo(nx + GOAL_DEPTH, PY + CY - GOAL_HALF + (GOAL_HALF * 2 / 8) * i); ctx.stroke();
      }
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(gx, PY + CY - GOAL_HALF); ctx.lineTo(gx, PY + CY + GOAL_HALF); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(gx, PY + CY - GOAL_HALF, 5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(gx, PY + CY + GOAL_HALF, 5, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawPlayer(p, isControlled, t) {
    const sx = PX + p.x, sy = PY + p.y;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 12, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    // Body: shirt circle, shorts arc, head.
    ctx.fillStyle = p.kit.shirt;
    ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = p.kit.shorts;
    ctx.beginPath(); ctx.arc(sx, sy + 6, 9, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath(); ctx.arc(sx + Math.cos(p.face) * 3, sy - 4 + Math.sin(p.face) * 3, 5.5, 0, Math.PI * 2); ctx.fill();
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx + Math.cos(p.face) * 10, sy + Math.sin(p.face) * 10); ctx.lineTo(sx + Math.cos(p.face) * 17, sy + Math.sin(p.face) * 17); ctx.stroke();
    // Number.
    ctx.fillStyle = p.kit.text;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), sx, sy + 2);
    if (isControlled) {
      // White ring + name tag so the human always finds their player.
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R + 5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      rr(sx - 34, sy - 34, 68, 16, 8); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText(p.team === 'home' ? 'KAMU' : 'KAMU', sx, sy - 26);
      // Stamina arc under the controlled player.
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = p.stamina > 25 ? '#7dff9a' : '#ff5d5d';
      ctx.beginPath(); ctx.arc(sx, sy, PLAYER_R + 10, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2); ctx.stroke();
    }
    if (p.tired) {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText('…', sx + 14, sy - 14);
    }
  }

  function drawBall(ball) {
    const sx = PX + ball.x, sy = PY + ball.y;
    const lift = ball.z * 0.55;
    // Shadow shrinks and fades as the ball rises.
    const shScale = Math.max(0.4, 1 - ball.z / 420);
    ctx.fillStyle = `rgba(0,0,0,${0.32 * shScale})`;
    ctx.beginPath(); ctx.ellipse(sx, sy + 8, 10 * shScale + 2, 4 * shScale + 1, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(sx, sy - lift);
    ctx.rotate(ball.spin);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 6.5, Math.sin(a) * 6.5, 1.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x, pt.y, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function clockText(elapsed) {
    const mins = Math.floor((elapsed / 120) * MATCH_MINUTES);
    const secs = Math.floor(((elapsed / 120) * MATCH_MINUTES * 60) % 60);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function drawHud(state) {
    // Scoreboard pill.
    ctx.fillStyle = 'rgba(10, 14, 30, 0.82)';
    rr(VW / 2 - 210, 10, 420, 44, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    rr(VW / 2 - 210, 10, 420, 44, 12); ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillStyle = '#ff8c2e';
    ctx.fillText('SENJA', VW / 2 - 152, 33);
    ctx.fillStyle = '#fff';
    ctx.fillText(`${state.score.home}  -  ${state.score.away}`, VW / 2, 33);
    ctx.fillStyle = '#2ea8ff';
    ctx.fillText('BINTANG', VW / 2 + 152, 33);
    ctx.fillStyle = '#ffd682';
    ctx.font = 'bold 15px system-ui, sans-serif';
    // Clock pill, right of the scoreboard.
    ctx.fillStyle = 'rgba(10, 14, 30, 0.82)';
    rr(VW / 2 + 222, 10, 92, 44, 12); ctx.fill();
    ctx.fillStyle = '#ffd682';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(clockText(state.elapsed), VW / 2 + 268, 33);
    // Difficulty tag, left of the scoreboard.
    ctx.fillStyle = 'rgba(10, 14, 30, 0.82)';
    rr(VW / 2 - 318, 10, 96, 44, 12); ctx.fill();
    ctx.fillStyle = '#cfd8ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(state.difficultyLabel.toUpperCase(), VW / 2 - 270, 33);
    // Bottom hint bar.
    ctx.fillStyle = 'rgba(10, 14, 30, 0.6)';
    rr(12, VH - 30, 560, 22, 10); ctx.fill();
    ctx.fillStyle = '#dfe6ff';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD gerak · Shift sprint · X umpan · Z / Spasi tembak (tahan) · C tekel · Q ganti pemain · P jeda', 22, VH - 19);
    ctx.textAlign = 'right';
    ctx.fillText('Klik: umpan ke arah klik · Klik kanan: tembak', VW - 22, VH - 19);
    // Shot charge bar above the controlled player.
    if (state.charge > 0.02) {
      const p = state.controlled;
      if (p) {
        const sx = PX + p.x, sy = PY + p.y;
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        rr(sx - 30, sy - 52, 60, 8, 4); ctx.fill();
        ctx.fillStyle = state.charge > 0.8 ? '#ff5d5d' : '#ffd682';
        rr(sx - 28, sy - 50, 56 * state.charge, 4, 2); ctx.fill();
      }
    }
  }

  function drawBanner(state, t) {
    if (!state.banner) return;
    const age = t - state.banner.at;
    if (age > 2.4) return;
    const pop = age < 0.18 ? age / 0.18 : 1;
    const alpha = age > 1.9 ? Math.max(0, (2.4 - age) / 0.5) : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(VW / 2, 300);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 84px system-ui, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(state.banner.text, 0, 0);
    ctx.fillStyle = state.banner.color;
    ctx.fillText(state.banner.text, 0, 0);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    if (state.banner.sub) ctx.fillText(state.banner.sub, 0, 62);
    ctx.restore();
  }

  function drawMenu(state, mouse, t) {
    ctx.fillStyle = 'rgba(8, 10, 26, 0.62)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Title with sunset glow.
    ctx.font = '900 92px system-ui, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(20, 8, 0, 0.8)';
    ctx.strokeText('SENJA CUP', VW / 2, 210);
    const grad = ctx.createLinearGradient(VW / 2 - 260, 150, VW / 2 + 260, 260);
    grad.addColorStop(0, '#ffd682');
    grad.addColorStop(0.5, '#ff8c2e');
    grad.addColorStop(1, '#ff5d5d');
    ctx.fillStyle = grad;
    ctx.fillText('SENJA CUP', VW / 2, 210);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('Sepak bola 5 lawan 5 di bawah lampu stadion senja', VW / 2, 272);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8ff';
    ctx.fillText('Senja FC (oranye, kamu) vs Bintang FC (biru) — 90 menit, siapa paling banyak gol menang.', VW / 2, 304);
    // Difficulty buttons.
    const buttons = state.menuButtons;
    for (const b of buttons) {
      const hover = mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
      ctx.fillStyle = b.selected ? '#ff8c2e' : hover ? '#3a4066' : 'rgba(16, 20, 44, 0.9)';
      rr(b.x, b.y, b.w, b.h, 12); ctx.fill();
      ctx.strokeStyle = b.selected ? '#ffd682' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2;
      rr(b.x, b.y, b.w, b.h, 12); ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 - 10);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = '#cfd8ff';
      ctx.fillText(b.desc, b.x + b.w / 2, b.y + b.h / 2 + 14);
    }
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd682';
    const pulse = 0.7 + Math.sin(t * 4) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('Tekan ENTER atau klik KICK OFF untuk mulai', VW / 2, 640);
    ctx.globalAlpha = 1;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = '#dfe6ff';
    ctx.fillText('WASD / panah gerak · Shift sprint (pakai stamina) · X umpan · Z atau Spasi tembak (tahan = lebih keras)', VW / 2, 678);
    ctx.fillText('C tekel · Q ganti pemain · Klik kiri umpan ke arah klik · Klik kanan tembak · P jeda · M bisu', VW / 2, 702);
    // Kick-off button.
    const k = state.kickoffButton;
    const hover = mouse.x >= k.x && mouse.x <= k.x + k.w && mouse.y >= k.y && mouse.y <= k.y + k.h;
    ctx.fillStyle = hover ? '#ffb35c' : '#ff8c2e';
    rr(k.x, k.y, k.w, k.h, 14); ctx.fill();
    ctx.fillStyle = '#1c1206';
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.fillText('⚽  KICK OFF', k.x + k.w / 2, k.y + k.h / 2);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8, 10, 26, 0.66)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText('JEDA', VW / 2, 340);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cfd8ff';
    ctx.fillText('Tekan P atau Enter untuk lanjut main', VW / 2, 400);
  }

  function drawEnd(state) {
    ctx.fillStyle = 'rgba(8, 10, 26, 0.72)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const home = state.score.home, away = state.score.away;
    const result = home > away ? 'SENJA FC MENANG!' : home < away ? 'BINTANG FC MENANG' : 'IMBANG!';
    const color = home > away ? '#ffd682' : home < away ? '#7db8ff' : '#fff';
    ctx.font = '900 64px system-ui, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(result, VW / 2, 250);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`SENJA ${home}  —  ${away} BINTANG`, VW / 2, 330);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#dfe6ff';
    ctx.fillText(`Tembakan: ${state.stats.shotsHome} – ${state.stats.shotsAway}    Umpan sukses: ${state.stats.passesHome}    Tekel: ${state.stats.tackles}`, VW / 2, 396);
    ctx.fillText(state.endLine, VW / 2, 430);
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffd682';
    const pulse = 0.7 + Math.sin(performance.now() / 300) * 0.3;
    ctx.globalAlpha = pulse;
    ctx.fillText('Tekan ENTER untuk main lagi', VW / 2, 500);
    ctx.globalAlpha = 1;
  }

  return {
    draw(state, screen, mouse, t) {
      drawStands(t, state.banner && state.banner.text.startsWith('GOOOL'));
      drawPitch(t);
      // Players: draw away first, then home, then the ball on top.
      const players = [...state.teams.away, ...state.teams.home];
      for (const p of players) drawPlayer(p, p === state.controlled, t);
      drawBall(state.ball);
      drawParticles(state.particles);
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state);
      drawBanner(state, t);
      if (screen === SCREEN_MENU) drawMenu(state, mouse, t);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_END) drawEnd(state);
    },
  };
}
