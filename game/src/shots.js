// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays
// the real rules forward from a fresh world for a fixed stretch, steered by a
// simple autopilot (jump the fences and ovens, slide under the clotheslines
// and high knives, jump the low knives), so the frame is what a real game
// looks like and the same seed always gives the same frame.

import { ESCAPE_METRES, FIELD, STEP } from './config.js';
import {
  EVENT_CAUGHT, EVENT_ESCAPED, KIND_BALE, KIND_LINE, KIND_OVEN, KIND_PUDDLE,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 20;
const KITCHEN_EXTRA_SECONDS = 8;
const END_LIMIT_SECONDS = 240;

/** How far ahead, in seconds of travel, the autopilot reacts to a hazard. The
 * jump is timed so the turkey is near the top of its arc as the hazard passes
 * under it: jumping any later lands the turkey on a wide puddle or into a
 * tall bale, and any earlier wastes the arc. */
const JUMP_AHEAD = 0.32;
const JUMP_AHEAD_TALL = 0.28;
const SLIDE_AHEAD = 0.36;

function nearestObstacle(state) {
  const turkey = state.turkey;
  let best = null;
  let bestD = Infinity;
  for (const o of state.obstacles) {
    if (!o.active) continue;
    const d = o.x - (turkey.x + turkey.width);
    if (d < -o.width) continue;
    if (d < bestD) {
      bestD = d;
      best = o;
    }
  }
  return { obstacle: best, distance: bestD };
}

function nearestKnife(state) {
  const turkey = state.turkey;
  let best = null;
  let bestD = Infinity;
  for (const k of state.knives) {
    if (!k.active) continue;
    const d = k.x - (turkey.x + turkey.width);
    if (d < -k.width) continue;
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return { knife: best, distance: bestD };
}

/** One autopilot decision for this step: jump, slide, or run on. */
export function autopilot(state) {
  const turkey = state.turkey;
  const move = { jump: false, slide: false, dash: false };
  if (!turkey.onGround || turkey.stumbleTimer > 0) return move;
  const speed = state.speed;
  const { obstacle, distance } = nearestObstacle(state);
  const { knife, distance: knifeD } = nearestKnife(state);

  // Knives first: they arrive faster than the ground scrolls, so judge them
  // by their own closing speed, not the scroll speed.
  if (knife) {
    if (knife.high && knifeD < knife.speed * SLIDE_AHEAD) {
      move.slide = true;
      return move;
    }
    if (!knife.high && knifeD < knife.speed * JUMP_AHEAD * 0.7) {
      move.jump = true;
      return move;
    }
  }
  if (!obstacle) return move;
  if (obstacle.kind === KIND_LINE) {
    if (distance < speed * SLIDE_AHEAD) move.slide = true;
    return move;
  }
  // Puddles are harmless to jump over, and jumping keeps the farmer back.
  const tall = obstacle.kind === KIND_OVEN || obstacle.kind === KIND_BALE;
  const ahead = tall ? JUMP_AHEAD_TALL : JUMP_AHEAD;
  if (distance < speed * ahead && distance > -10) move.jump = true;
  return move;
}

/** Play the world forward for `seconds` (or until it ends) with the autopilot. */
function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events = world.step(STEP, autopilot(world.state), false);
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    // The title screen shows the farmyard backdrop scrolling by, with the
    // farmer already in sight behind the turkey.
    for (let i = 0; i < START_SECONDS / STEP; i += 1) {
      world.step(STEP, { jump: false, slide: false, dash: false }, true);
    }
    world.state.gap = 7;
    return { screen: SCREEN_TITLE, best: 0, bestDistance: 0 };
  }
  if (name === 'play') {
    playForward(world, PLAY_SECONDS);
    const over = world.state.lives === 0 || world.state.caught;
    return {
      screen: over ? SCREEN_OVER : SCREEN_PLAY,
      best: Math.floor(world.state.score),
      bestDistance: Math.floor(world.state.distance),
    };
  }
  if (name === 'kitchen') {
    // Run until the kitchen, then a little further so an oven is on screen.
    let seconds = 0;
    while (world.state.stage < 2 && seconds < END_LIMIT_SECONDS) {
      world.step(STEP, autopilot(world.state), false);
      seconds += STEP;
      if (world.state.caught || world.state.escaped) break;
    }
    playForward(world, KITCHEN_EXTRA_SECONDS);
    const over = world.state.caught;
    return {
      screen: over ? SCREEN_OVER : SCREEN_PLAY,
      best: Math.floor(world.state.score),
      bestDistance: Math.floor(world.state.distance),
    };
  }
  // end: play the whole escape, well enough to reach the forest.
  let seconds = 0;
  while (seconds < END_LIMIT_SECONDS) {
    const events = world.step(STEP, autopilot(world.state), false);
    seconds += STEP;
    if (events & (EVENT_CAUGHT | EVENT_ESCAPED)) break;
  }
  // The turkey stands proud on the end screen, feathers unruffled.
  world.state.turkey.sliding = false;
  world.state.turkey.slideTimer = 0;
  return {
    screen: SCREEN_OVER,
    best: Math.floor(world.state.score),
    bestDistance: Math.floor(world.state.distance),
  };
}
