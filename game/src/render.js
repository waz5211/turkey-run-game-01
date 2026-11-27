// Every pixel of Gobble Run, drawn on one canvas with no images: the turkey,
// the farmer, the farmyard, barn, kitchen and forest, the hazards, the HUD
// and the title and end screens. The renderer only reads the world state and
// paints it; it never changes a rule.

import { ESCAPE_METRES, FARMER, FIELD, FONT, FONT_DISPLAY, PALETTE, STAGES } from './config.js';
import {
  KIND_BALE, KIND_FENCE, KIND_LINE, KIND_OVEN, KIND_PAN, KIND_PUDDLE, KIND_PUMPKIN,
  PICK_CORN, PICK_FEATHER, PICK_PIE,
} from './world.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const BUTTONS = {
  title: [{ id: 'start', label: '▶  START THE ESCAPE', x: 440, y: 540, w: 400, h: 64 }],
  over: [
    { id: 'again', label: '↻  RUN AGAIN', x: 440, y: 520, w: 400, h: 64 },
    { id: 'menu', label: 'TITLE SCREEN', x: 490, y: 600, w: 300, h: 44 },
  ],
  paused: [{ id: 'resume', label: '▶  RESUME', x: 440, y: 420, w: 400, h: 64 }],
};

/** The clickable buttons for a screen, in logical coordinates. */
export function buttonsFor(screen) {
  if (screen === SCREEN_TITLE) return BUTTONS.title;
  if (screen === SCREEN_OVER) return BUTTONS.over;
  if (screen === SCREEN_PAUSED) return BUTTONS.paused;
  return [];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let viewWidth = FIELD.width;
  let viewHeight = FIELD.height;
  let lastScore = 0;
  let scoreFlash = 0;
  let warningPulse = 0;

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = canvas.getBoundingClientRect();
    viewWidth = Math.max(320, rect.width);
    viewHeight = Math.max(240, rect.height);
    canvas.width = Math.round(viewWidth * dpr);
    canvas.height = Math.round(viewHeight * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function drawBackground(state, time) {
    const stage = STAGES[state.stage];
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.groundY);
    grad.addColorStop(0, stage.sky[0]);
    grad.addColorStop(1, stage.sky[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Sun and drifting clouds.
    ctx.fillStyle = '#fff2b0';
    circle(ctx, 1080, 110, 52);
    ctx.fillStyle = '#ffdf6b';
    circle(ctx, 1080, 110, 40);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (let i = 0; i < 4; i += 1) {
      const cx = ((time * 12 + i * 340) % (FIELD.width + 300)) - 150;
      const cy = 70 + i * 42;
      ellipse(ctx, cx, cy, 70, 22);
      ellipse(ctx, cx + 44, cy + 8, 48, 18);
    }

    // Distant hills and the stage's skyline.
    ctx.fillStyle = stage.far;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    for (let x = 0; x <= FIELD.width; x += 80) {
      ctx.lineTo(x, FIELD.groundY - 90 - Math.sin(x * 0.008 + state.stage * 2) * 46);
    }
    ctx.lineTo(FIELD.width, FIELD.groundY);
    ctx.closePath();
    ctx.fill();

    if (state.stage === 0) drawFarmhouse(150, FIELD.groundY - 150, 1);
    if (state.stage === 1) drawBarn(180, FIELD.groundY - 170, 1.1);
    if (state.stage === 2) drawKitchenWall();
    if (state.stage === 3) drawForestEdge();

    // Ground.
    const groundGrad = ctx.createLinearGradient(0, FIELD.groundY, 0, FIELD.height);
    groundGrad.addColorStop(0, stage.hill);
    groundGrad.addColorStop(1, '#5d3a17');
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (let x = 0; x < FIELD.width; x += 46) {
      ctx.fillRect(x, FIELD.groundY + 34, 26, 4);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(0, FIELD.groundY, FIELD.width, 3);

    // Mid-ground scenery: fence posts, pumpkins, corn stalks, saplings.
    for (const s of state.scenery) {
      const y = FIELD.groundY + 8;
      if (s.kind === 0) drawFencePost(s.x, y, s.scale);
      else if (s.kind === 1) drawPumpkin(s.x, y - 6, 22 * s.scale);
      else if (s.kind === 2) drawCornStalk(s.x, y, s.scale);
      else drawSapling(s.x, y, s.scale);
    }
  }

  function drawFarmhouse(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#f3e3c2';
    ctx.fillRect(0, 30, 190, 110);
    ctx.fillStyle = '#a34d2c';
    ctx.beginPath();
    ctx.moveTo(-14, 34);
    ctx.lineTo(95, -30);
    ctx.lineTo(204, 34);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#6e3a1e';
    ctx.fillRect(80, 84, 34, 56);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(20, 56, 34, 30);
    ctx.fillRect(136, 56, 34, 30);
    ctx.fillStyle = '#8a5a22';
    ctx.fillRect(150, -12, 18, 46);
    ctx.restore();
  }

  function drawBarn(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#9c3d24';
    ctx.fillRect(0, 20, 220, 130);
    ctx.fillStyle = '#7d2f1a';
    ctx.beginPath();
    ctx.moveTo(-16, 26);
    ctx.lineTo(110, -52);
    ctx.lineTo(236, 26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f3e3c2';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(20, 150);
    ctx.lineTo(110, 60);
    ctx.lineTo(200, 150);
    ctx.moveTo(20, 60);
    ctx.lineTo(110, 150);
    ctx.lineTo(200, 60);
    ctx.stroke();
    ctx.fillStyle = '#5d3418';
    ctx.fillRect(88, 84, 44, 66);
    ctx.restore();
  }

  function drawKitchenWall() {
    // Inside the farmhouse kitchen: a window, hanging pans and a checked floor line.
    ctx.fillStyle = '#c98a5a';
    ctx.fillRect(0, 0, FIELD.width, FIELD.groundY);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(880, 90, 220, 150);
    ctx.fillStyle = '#7fb2d9';
    ctx.fillRect(896, 106, 188, 118);
    ctx.fillStyle = '#5d3418';
    ctx.fillRect(976, 106, 12, 118);
    ctx.fillRect(896, 158, 188, 12);
    ctx.fillStyle = '#3a3f4a';
    for (let i = 0; i < 4; i += 1) {
      circle(ctx, 220 + i * 90, 150, 26);
      ctx.fillRect(214 + i * 90, 118, 12, 34);
    }
  }

  function drawForestEdge() {
    for (let i = 0; i < 9; i += 1) {
      const x = 60 + i * 150;
      const h = 190 + ((i * 37) % 60);
      ctx.fillStyle = '#2c4f26';
      ctx.fillRect(x - 8, FIELD.groundY - h * 0.45, 16, h * 0.45);
      ctx.fillStyle = '#3f6b34';
      ctx.beginPath();
      ctx.moveTo(x - 62, FIELD.groundY - h * 0.4);
      ctx.lineTo(x, FIELD.groundY - h);
      ctx.lineTo(x + 62, FIELD.groundY - h * 0.4);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawFencePost(x, y, scale) {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(x - 3 * scale, y - 44 * scale, 6 * scale, 44 * scale);
    ctx.fillRect(x - 26 * scale, y - 38 * scale, 52 * scale, 5 * scale);
    ctx.fillRect(x - 26 * scale, y - 22 * scale, 52 * scale, 5 * scale);
  }

  function drawPumpkin(x, y, r) {
    ctx.fillStyle = '#e07b28';
    ellipse(ctx, x, y, r, r * 0.82);
    ctx.fillStyle = '#c95f1a';
    ellipse(ctx, x - r * 0.4, y, r * 0.32, r * 0.7);
    ellipse(ctx, x + r * 0.4, y, r * 0.32, r * 0.7);
    ctx.fillStyle = '#3f6b34';
    ctx.fillRect(x - 3, y - r * 0.95, 6, 12);
  }

  function drawCornStalk(x, y, scale) {
    ctx.strokeStyle = '#5d8a4a';
    ctx.lineWidth = 5 * scale;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4 * scale, y - 74 * scale);
    ctx.stroke();
    ctx.fillStyle = '#7fae56';
    ellipse(ctx, x - 14 * scale, y - 40 * scale, 18 * scale, 7 * scale);
    ellipse(ctx, x + 16 * scale, y - 56 * scale, 18 * scale, 7 * scale);
    ctx.fillStyle = '#f2c94c';
    ellipse(ctx, x + 4 * scale, y - 58 * scale, 7 * scale, 14 * scale);
  }

  function drawSapling(x, y, scale) {
    ctx.fillStyle = '#5d4a26';
    ctx.fillRect(x - 3 * scale, y - 30 * scale, 6 * scale, 30 * scale);
    ctx.fillStyle = '#4a7a3a';
    circle(ctx, x, y - 44 * scale, 20 * scale);
    circle(ctx, x - 14 * scale, y - 32 * scale, 13 * scale);
    circle(ctx, x + 14 * scale, y - 32 * scale, 13 * scale);
  }

  function drawFence(o) {
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(o.x, o.y, 6, o.height);
    ctx.fillRect(o.x + o.width - 6, o.y, 6, o.height);
    ctx.fillRect(o.x - 4, o.y + 12, o.width + 8, 7);
    ctx.fillRect(o.x - 4, o.y + 38, o.width + 8, 7);
    ctx.fillStyle = '#a8825a';
    ctx.fillRect(o.x, o.y, o.width, 5);
  }

  function drawBale(o) {
    ctx.fillStyle = '#d9a83c';
    ellipse(ctx, o.x + o.width / 2, o.y + o.height / 2, o.width / 2, o.height / 2);
    ctx.strokeStyle = '#a8825a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.ellipse(o.x + o.width / 2, o.y + o.height / 2, o.width / 2 - 6 - i * 7, o.height / 2 - 6 - i * 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPuddle(o) {
    ctx.fillStyle = '#6fb2d9';
    ellipse(ctx, o.x + o.width / 2, o.y + 4, o.width / 2, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ellipse(ctx, o.x + o.width / 2 - 14, o.y + 2, 18, 3);
  }

  function drawClothesline(o, time) {
    ctx.strokeStyle = '#3a2a18';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(o.x - 10, o.y);
    ctx.lineTo(o.x + o.width + 10, o.y);
    ctx.stroke();
    // A shirt and a sock flap on the line, low enough to duck under: the
    // shirt hangs to the bottom of the line's reach, so a standing turkey
    // is caught and a sliding one slips beneath it.
    const flap = Math.sin(time * 5 + o.x) * 4;
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(o.x + 2, o.y + 2, 22, 52 + flap);
    ctx.fillStyle = '#c96f3a';
    ctx.fillRect(o.x + o.width - 20, o.y + 2, 14, 40 - flap);
  }

  function drawOven(o, time) {
    const flicker = Math.sin(time * 11) * 4;
    ctx.fillStyle = PALETTE.ovenBody;
    roundRect(ctx, o.x, o.y, o.width, o.height, 10);
    ctx.fill();
    ctx.fillStyle = '#23262e';
    ctx.fillRect(o.x + 10, o.y + 12, o.width - 20, 18);
    // The open oven door glows with fire: jump clean over it.
    const fire = ctx.createLinearGradient(0, o.y + 40, 0, o.y + o.height);
    fire.addColorStop(0, '#ffd94a');
    fire.addColorStop(0.5, PALETTE.ovenFire);
    fire.addColorStop(1, '#c92a12');
    ctx.fillStyle = fire;
    roundRect(ctx, o.x + 12, o.y + 40, o.width - 24, o.height - 52, 8);
    ctx.fill();
    ctx.fillStyle = '#ffdf6b';
    for (let i = 0; i < 3; i += 1) {
      const fx = o.x + 30 + i * 30;
      ctx.beginPath();
      ctx.moveTo(fx, o.y + 46 + flicker);
      ctx.quadraticCurveTo(fx + 10, o.y + 66, fx, o.y + 84);
      ctx.quadraticCurveTo(fx - 10, o.y + 66, fx, o.y + 46 + flicker);
      ctx.fill();
    }
    ctx.fillStyle = '#dfe5ec';
    circle(ctx, o.x + 18, o.y + 21, 4);
    circle(ctx, o.x + 34, o.y + 21, 4);
    circle(ctx, o.x + 50, o.y + 21, 4);
  }

  function drawPumpkinObstacle(o) {
    drawPumpkin(o.x + o.width / 2, o.y + o.height / 2 + 4, o.width / 2);
    ctx.fillStyle = '#3a2a18';
    circle(ctx, o.x + o.width / 2 - 10, o.y + 18, 3);
    circle(ctx, o.x + o.width / 2 + 10, o.y + 18, 3);
  }

  function drawPanStack(o) {
    for (let i = 0; i < 3; i += 1) {
      const y = o.y + o.height - (i + 1) * 26;
      ctx.fillStyle = i % 2 ? '#5a606e' : '#3a3f4a';
      ellipse(ctx, o.x + o.width / 2, y, 30 - i * 3, 11);
      ctx.fillRect(o.x + o.width / 2 + 22, y - 3, 22, 5);
    }
  }

  function drawKnife(k, time) {
    ctx.save();
    ctx.translate(k.x + k.width / 2, k.y + k.height / 2);
    ctx.rotate(Math.sin(time * 9 + k.x * 0.02) * 0.25);
    ctx.fillStyle = PALETTE.knifeBlade;
    ctx.beginPath();
    ctx.moveTo(-23, -7);
    ctx.lineTo(8, -7);
    ctx.lineTo(23, 0);
    ctx.lineTo(8, 7);
    ctx.lineTo(-23, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.knifeHandle;
    ctx.fillRect(-23, -8, 12, 16);
    ctx.restore();
  }

  function drawCorn(p) {
    const bob = Math.sin(p.bob) * 4;
    ctx.save();
    ctx.translate(p.x + p.width / 2, p.y + p.height / 2 + bob);
    ctx.rotate(0.5);
    ctx.fillStyle = PALETTE.corn;
    ellipse(ctx, 0, 0, 9, 15);
    ctx.fillStyle = '#d9a83c';
    for (let i = -1; i <= 1; i += 1) ctx.fillRect(i * 5 - 1, -11, 2, 22);
    ctx.fillStyle = '#7fae56';
    ctx.beginPath();
    ctx.moveTo(-8, 12);
    ctx.lineTo(0, 22);
    ctx.lineTo(8, 12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawFeather(p) {
    const bob = Math.sin(p.bob) * 4;
    ctx.save();
    ctx.translate(p.x + p.width / 2, p.y + p.height / 2 + bob);
    ctx.rotate(-0.4);
    ctx.fillStyle = PALETTE.feather;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b5773f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(0, 20);
    ctx.stroke();
    ctx.restore();
  }

  function drawPie(p) {
    const bob = Math.sin(p.bob) * 4;
    ctx.save();
    ctx.translate(p.x + p.width / 2, p.y + p.height / 2 + bob);
    ctx.fillStyle = '#d98a3a';
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(16, 10);
    ctx.lineTo(0, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f3d9a8';
    ctx.beginPath();
    ctx.moveTo(-13, 8);
    ctx.lineTo(13, 8);
    ctx.lineTo(0, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c95f2e';
    circle(ctx, -3, 2, 3);
    circle(ctx, 5, 4, 3);
    ctx.restore();
  }

  /** The turkey, drawn from circles and ellipses: fanned tail, round body, head with beak and wattle, running legs. */
  function drawTurkey(turkey, time) {
    const x = turkey.x;
    const feetY = turkey.y;
    const sliding = turkey.sliding;
    const flashing = turkey.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    const legSwing = Math.sin(turkey.runPhase) * 10;
    const bodyY = feetY - (sliding ? 18 : 34);

    ctx.save();
    if (flashing) ctx.globalAlpha = 0.35;

    if (sliding) {
      // Flat out, tail up, beak first: the low slide.
      ctx.fillStyle = PALETTE.turkeyBody;
      ellipse(ctx, x + 30, bodyY + 6, 34, 13);
      drawTailFan(x + 2, bodyY + 2, 0.9, time);
      drawHead(x + 58, bodyY - 2, 1);
      ctx.strokeStyle = PALETTE.turkeyDark;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 14, bodyY + 14);
      ctx.lineTo(x + 2, feetY);
      ctx.moveTo(x + 26, bodyY + 14);
      ctx.lineTo(x + 40, feetY);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Fanned tail behind the body.
    drawTailFan(x + 8, bodyY - 6, 1, time);
    // Body.
    ctx.fillStyle = PALETTE.turkeyBody;
    ellipse(ctx, x + 32, bodyY, 30, 26);
    ctx.fillStyle = PALETTE.turkeyLight;
    ellipse(ctx, x + 38, bodyY + 8, 20, 14);
    // Wing.
    ctx.fillStyle = PALETTE.turkeyDark;
    ctx.beginPath();
    ctx.ellipse(x + 28, bodyY + 2, 16, 10, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Legs, running.
    ctx.strokeStyle = '#f2a93b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x + 24, bodyY + 20);
    ctx.lineTo(x + 20 + legSwing, feetY);
    ctx.moveTo(x + 38, bodyY + 20);
    ctx.lineTo(x + 42 - legSwing, feetY);
    ctx.stroke();
    // Head and neck.
    drawHead(x + 56, bodyY - 22, 1);
    ctx.restore();
  }

  function drawTailFan(x, y, scale, time) {
    const wag = Math.sin(time * 6) * 0.06;
    for (let i = 0; i < 5; i += 1) {
      const angle = -Math.PI / 2 + (i - 2) * 0.42 + wag;
      const len = 34 * scale;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = PALETTE.tail[i];
      ctx.beginPath();
      ctx.ellipse(0, -len / 2, 9 * scale, len / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c94c';
      circle(ctx, 0, -len + 8 * scale, 3 * scale);
      ctx.restore();
    }
  }

  function drawHead(x, y, scale) {
    // Neck.
    ctx.strokeStyle = PALETTE.turkeyBody;
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    ctx.moveTo(x - 6 * scale, y + 16 * scale);
    ctx.lineTo(x, y + 2 * scale);
    ctx.stroke();
    // Head.
    ctx.fillStyle = PALETTE.head;
    circle(ctx, x, y, 12 * scale);
    // Beak.
    ctx.fillStyle = PALETTE.beak;
    ctx.beginPath();
    ctx.moveTo(x + 8 * scale, y - 2 * scale);
    ctx.lineTo(x + 22 * scale, y + 2 * scale);
    ctx.lineTo(x + 8 * scale, y + 6 * scale);
    ctx.closePath();
    ctx.fill();
    // Wattle and eye.
    ctx.fillStyle = PALETTE.wattle;
    circle(ctx, x + 8 * scale, y + 8 * scale, 5 * scale);
    ctx.fillStyle = '#1d1d1d';
    circle(ctx, x + 4 * scale, y - 3 * scale, 2.5 * scale);
  }

  /** The farmer, chasing from the left with his pitchfork, closing in as the gap shrinks. */
  function drawFarmer(gap, time, speed) {
    // The farmer's on-screen x follows the gap: 14m back is off screen, 0m is on the turkey.
    const x = 300 - gap * 26;
    if (x < -140) return;
    const feetY = FIELD.groundY;
    const bob = Math.abs(Math.sin(time * 9)) * 6;
    const legSwing = Math.sin(time * 9) * 12;
    const reaching = gap < FARMER.closeGap;

    ctx.save();
    // Legs.
    ctx.strokeStyle = PALETTE.farmerOveralls;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(x + 30, feetY - 52);
    ctx.lineTo(x + 22 + legSwing, feetY);
    ctx.moveTo(x + 42, feetY - 52);
    ctx.lineTo(x + 50 - legSwing, feetY);
    ctx.stroke();
    // Body: overalls and shirt.
    ctx.fillStyle = PALETTE.farmerOveralls;
    roundRect(ctx, x + 18, feetY - 96 - bob, 44, 48, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.farmerShirt;
    roundRect(ctx, x + 14, feetY - 118 - bob, 52, 30, 8);
    ctx.fill();
    // Head with straw hat.
    ctx.fillStyle = PALETTE.farmerSkin;
    circle(ctx, x + 40, feetY - 132 - bob, 16);
    ctx.fillStyle = PALETTE.farmerHat;
    ellipse(ctx, x + 40, feetY - 144 - bob, 26, 7);
    ctx.fillRect(x + 26, feetY - 160 - bob, 28, 16);
    // Angry eyes and moustache.
    ctx.fillStyle = '#1d1d1d';
    ctx.fillRect(x + 44, feetY - 138 - bob, 5, 3);
    ctx.fillRect(x + 54, feetY - 138 - bob, 5, 3);
    ctx.fillStyle = '#5d3a17';
    ctx.fillRect(x + 44, feetY - 126 - bob, 16, 4);
    // Pitchfork, or a reaching arm when he is close.
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 5;
    if (reaching) {
      ctx.beginPath();
      ctx.moveTo(x + 60, feetY - 108 - bob);
      ctx.lineTo(x + 96, feetY - 96 - bob);
      ctx.stroke();
      ctx.fillStyle = PALETTE.farmerSkin;
      circle(ctx, x + 98, feetY - 96 - bob, 7);
    } else {
      ctx.beginPath();
      ctx.moveTo(x + 8, feetY - 150 - bob);
      ctx.lineTo(x - 6, feetY - 60);
      ctx.stroke();
      ctx.strokeStyle = '#dfe5ec';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + 8, feetY - 150 - bob);
      ctx.lineTo(x + 2, feetY - 164 - bob);
      ctx.moveTo(x + 8, feetY - 150 - bob);
      ctx.lineTo(x + 14, feetY - 164 - bob);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHeart(x, y, filled) {
    ctx.fillStyle = filled ? '#ff5a6e' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.bezierCurveTo(x - 12, y - 2, x - 7, y - 12, x, y - 5);
    ctx.bezierCurveTo(x + 7, y - 12, x + 12, y - 2, x, y + 8);
    ctx.fill();
  }

  function drawHud(state, screen, time) {
    const stage = STAGES[state.stage];
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, 12, FIELD.width - 32, 64, 12);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, 16, 12, FIELD.width - 32, 64, 12);
    ctx.stroke();

    // Score.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`SCORE ${Math.floor(state.score)}`, 34, 34);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`BEST ${Math.floor(state.best || 0)}`, 34, 60);

    // Distance to freedom, centre.
    const progress = Math.min(1, state.distance / ESCAPE_METRES);
    const barX = 420;
    const barW = 440;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(`${stage.name}  ·  ${Math.floor(state.distance)}m / ${ESCAPE_METRES}m TO FREEDOM`, barX + barW / 2, 30);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, barX, 46, barW, 14, 7);
    ctx.fill();
    ctx.fillStyle = state.stage === 3 ? PALETTE.good : PALETTE.panelEdge;
    roundRect(ctx, barX, 46, barW * progress, 14, 7);
    ctx.fill();
    // A little turkey marker rides the progress bar.
    ctx.fillStyle = PALETTE.turkeyBody;
    circle(ctx, barX + barW * progress, 53, 9);
    ctx.fillStyle = PALETTE.wattle;
    circle(ctx, barX + barW * progress + 6, 50, 3);

    // Lives, right.
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('LIVES', 1090, 30);
    for (let i = 0; i < 3; i += 1) drawHeart(1112 + i * 34, 46, i < state.lives);

    // Farmer gap meter, bottom left: how far behind the farmer is.
    const gapW = 260;
    const gapRatio = Math.max(0, Math.min(1, state.gap / FARMER.maxGap));
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, 16, FIELD.height - 52, gapW + 120, 36, 10);
    ctx.fill();
    ctx.fillStyle = state.gap < FARMER.closeGap ? PALETTE.danger : PALETTE.text;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('FARMER', 30, FIELD.height - 34);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, 116, FIELD.height - 42, gapW, 12, 6);
    ctx.fill();
    ctx.fillStyle = state.gap < FARMER.closeGap ? PALETTE.danger : PALETTE.good;
    roundRect(ctx, 116, FIELD.height - 42, gapW * gapRatio, 12, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`${state.gap.toFixed(1)}m`, 116 + gapW + 10, FIELD.height - 34);

    // Dash readiness, bottom right.
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, FIELD.width - 236, FIELD.height - 52, 220, 36, 10);
    ctx.fill();
    ctx.fillStyle = state.dashReady ? PALETTE.good : PALETTE.muted;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(state.dashReady ? 'DASH READY  [SHIFT]' : 'DASH …', FIELD.width - 222, FIELD.height - 34);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText('M mute · P pause', FIELD.width - 16, FIELD.height - 62);

    // Score flash and the farmer-close warning.
    if (scoreFlash > 0) {
      ctx.fillStyle = `rgba(242, 201, 76, ${scoreFlash})`;
      ctx.font = `bold 26px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText('+', 300, 110);
    }
    if (screen === SCREEN_PLAY && state.gap < FARMER.closeGap && !state.caught) {
      warningPulse += 0.06;
      const alpha = 0.25 + Math.sin(warningPulse * 6) * 0.15;
      ctx.fillStyle = `rgba(255, 60, 40, ${alpha})`;
      ctx.font = `bold 34px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      ctx.fillText("HE'S RIGHT BEHIND YOU!", FIELD.width / 2, 130);
      const edge = ctx.createLinearGradient(0, 0, 60, 0);
      edge.addColorStop(0, `rgba(255, 40, 30, ${alpha * 0.8})`);
      edge.addColorStop(1, 'rgba(255, 40, 30, 0)');
      ctx.fillStyle = edge;
      ctx.fillRect(0, 0, 60, FIELD.height);
      const edgeR = ctx.createLinearGradient(FIELD.width, 0, FIELD.width - 60, 0);
      edgeR.addColorStop(0, `rgba(255, 40, 30, ${alpha * 0.8})`);
      edgeR.addColorStop(1, 'rgba(255, 40, 30, 0)');
      ctx.fillStyle = edgeR;
      ctx.fillRect(FIELD.width - 60, 0, 60, FIELD.height);
    }
  }

  function drawButton(button, hover) {
    ctx.fillStyle = hover ? '#f2c94c' : '#e8a33c';
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 3;
    roundRect(ctx, button.x, button.y, button.w, button.h, 12);
    ctx.stroke();
    ctx.fillStyle = '#3a2408';
    ctx.font = `bold 26px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  }

  function drawTitle(state, mouse) {
    ctx.fillStyle = 'rgba(30, 16, 6, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3d6';
    ctx.font = `bold 84px ${FONT_DISPLAY}`;
    ctx.fillText('GOBBLE RUN', FIELD.width / 2, 150);
    ctx.fillStyle = '#f2c94c';
    ctx.font = `bold 34px ${FONT_DISPLAY}`;
    ctx.fillText('THE GREAT THANKSGIVING ESCAPE', FIELD.width / 2, 205);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('The farmer wants you for dinner. Outrun him from the farmyard,', FIELD.width / 2, 268);
    ctx.fillText('through the barn and the kitchen, all the way to the forest.', FIELD.width / 2, 298);
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillStyle = '#f2c94c';
    ctx.fillText('SPACE / CLICK — jump      ↓ / S — slide      SHIFT — dash', FIELD.width / 2, 350);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `19px ${FONT}`;
    ctx.fillText('Grab corn, dodge fences, hay bales and ovens, slide under clotheslines,', FIELD.width / 2, 388);
    ctx.fillText('and duck the carving knives the farmer throws. Reach 1500m to be free!', FIELD.width / 2, 414);
    if (state.best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `20px ${FONT}`;
      ctx.fillText(`Best escape so far: ${Math.floor(state.best)} points · ${Math.floor(state.bestDistance || 0)}m`, FIELD.width / 2, 452);
    }
    for (const button of BUTTONS.title) {
      const hover = mouse.x >= button.x && mouse.x <= button.x + button.w
        && mouse.y >= button.y && mouse.y <= button.y + button.h;
      drawButton(button, hover);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('An original game: art, music and sound drawn and synthesized in code.', FIELD.width / 2, 640);
  }

  function drawPaused(mouse) {
    ctx.fillStyle = 'rgba(20, 12, 4, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = '#fff3d6';
    ctx.font = `bold 56px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', FIELD.width / 2, 300);
    ctx.font = `20px ${FONT}`;
    ctx.fillText('The turkey catches its breath. The farmer waits.', FIELD.width / 2, 348);
    for (const button of BUTTONS.paused) {
      const hover = mouse.x >= button.x && mouse.x <= button.x + button.w
        && mouse.y >= button.y && mouse.y <= button.y + button.h;
      drawButton(button, hover);
    }
  }

  function drawOver(state, mouse) {
    ctx.fillStyle = state.escaped ? 'rgba(24, 60, 20, 0.55)' : 'rgba(50, 12, 6, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    if (state.escaped) {
      ctx.fillStyle = '#8fe388';
      ctx.font = `bold 76px ${FONT_DISPLAY}`;
      ctx.fillText('ESCAPED!', FIELD.width / 2, 170);
      ctx.fillStyle = '#fff3d6';
      ctx.font = `26px ${FONT}`;
      ctx.fillText('You made it to the forest. No Thanksgiving dinner for you —', FIELD.width / 2, 232);
      ctx.fillText('just pine cones, freedom, and all the corn you can eat.', FIELD.width / 2, 266);
    } else {
      ctx.fillStyle = '#ff8a7a';
      ctx.font = `bold 76px ${FONT_DISPLAY}`;
      ctx.fillText('CAUGHT!', FIELD.width / 2, 170);
      ctx.fillStyle = '#fff3d6';
      ctx.font = `26px ${FONT}`;
      ctx.fillText('The farmer got you. The oven was already warming up…', FIELD.width / 2, 232);
      ctx.fillText('Shake off those feathers and run again — faster this time.', FIELD.width / 2, 266);
    }
    ctx.fillStyle = '#f2c94c';
    ctx.font = `bold 30px ${FONT_DISPLAY}`;
    ctx.fillText(`SCORE ${Math.floor(state.score)}   ·   ${Math.floor(state.distance)}m RUN`, FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`Best: ${Math.floor(state.best)} points · ${Math.floor(state.bestDistance || 0)}m`, FIELD.width / 2, 372);
    ctx.fillText(state.escaped ? 'The forest is yours. Gobble gobble!' : 'Tip: slide under high knives, jump the low ones.', FIELD.width / 2, 404);
    for (const button of BUTTONS.over) {
      const hover = mouse.x >= button.x && mouse.x <= button.x + button.w
        && mouse.y >= button.y && mouse.y <= button.y + button.h;
      drawButton(button, hover);
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('or press SPACE to run again', FIELD.width / 2, 668);
  }

  function draw(state, screen, mouse, time) {
    resize();
    if (Math.floor(state.score) !== lastScore) {
      if (Math.floor(state.score) > lastScore) scoreFlash = 1;
      lastScore = Math.floor(state.score);
    }
    if (scoreFlash > 0) scoreFlash = Math.max(0, scoreFlash - 0.03);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);

    drawBackground(state, time);
    for (const o of state.obstacles) {
      if (!o.active) continue;
      if (o.kind === KIND_FENCE) drawFence(o);
      else if (o.kind === KIND_BALE) drawBale(o);
      else if (o.kind === KIND_PUDDLE) drawPuddle(o);
      else if (o.kind === KIND_LINE) drawClothesline(o, time);
      else if (o.kind === KIND_OVEN) drawOven(o, time);
      else if (o.kind === KIND_PUMPKIN) drawPumpkinObstacle(o);
      else if (o.kind === KIND_PAN) drawPanStack(o);
    }
    for (const k of state.knives) if (k.active) drawKnife(k, time);
    for (const p of state.pickups) {
      if (!p.active) continue;
      if (p.kind === PICK_CORN) drawCorn(p);
      else if (p.kind === PICK_FEATHER) drawFeather(p);
      else if (p.kind === PICK_PIE) drawPie(p);
    }
    drawFarmer(state.gap, time, state.speed);
    drawTurkey(state.turkey, time);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, screen, time);
    if (screen === SCREEN_TITLE) drawTitle(state, mouse);
    else if (screen === SCREEN_PAUSED) drawPaused(mouse);
    else if (screen === SCREEN_OVER) drawOver(state, mouse);
  }

  return { draw, resize };
}
