// Gobble Run: boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps (several in a slow frame, none in a fast
// one), and the renderer paints what is there. The game moves between four
// screens: title, play, paused and game over.
//
// ?seed=N fixes the run's random pattern. ?shot=start|play|kitchen|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import {
  EVENT_CAUGHT, EVENT_ESCAPED, EVENT_FEATHER, EVENT_HIT, EVENT_PICKUP,
  EVENT_PIE, EVENT_SPOTTED, EVENT_STAGE, EVENT_STUMBLE, createWorld,
} from './world.js';
import {
  ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_MUTE, ACTION_PAUSE,
  createInput,
} from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, buttonsFor, createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}');
    return { score: Number(raw.score) || 0, distance: Number(raw.distance) || 0 };
  } catch {
    return { score: 0, distance: 0 };
  }
}

function saveBest(score, distance) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify({ score, distance }));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  world.state.best = scene.best;
  world.state.bestDistance = scene.bestDistance;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, { x: -100, y: -100 }, 4.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;
  let spottedAnnounced = false;
  world.state.best = best.score;
  world.state.bestDistance = best.distance;

  // Any gesture unlocks the synthesized sound.
  window.addEventListener('pointerdown', () => audio.unlock(), { passive: true });
  window.addEventListener('keydown', () => audio.unlock());

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    world.state.best = best.score;
    world.state.bestDistance = best.distance;
    accumulator = 0;
    spottedAnnounced = false;
    screen = SCREEN_PLAY;
    audio.gobble();
    announce('Playing. Outrun the farmer: 1500 metres to the forest.');
  }

  function endGame(escaped) {
    screen = SCREEN_OVER;
    const score = Math.floor(world.state.score);
    const distance = Math.floor(world.state.distance);
    if (score > best.score || distance > best.distance) {
      best = { score: Math.max(score, best.score), distance: Math.max(distance, best.distance) };
      saveBest(best.score, best.distance);
    }
    world.state.best = best.score;
    world.state.bestDistance = best.distance;
    if (escaped) {
      audio.fanfare();
      announce(`Escaped! Score ${score}. Best ${best.score}.`);
    } else {
      audio.caught();
      announce(`Caught. Score ${score}. Best ${best.score}.`);
    }
  }

  function react(events) {
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_FEATHER) audio.feather();
    if (events & EVENT_PIE) audio.pie();
    if (events & EVENT_STUMBLE) {
      audio.thud();
      announce('Stumble! The farmer is closing in.');
    }
    if (events & EVENT_HIT) {
      audio.thud();
      announce(world.state.lives === 1 ? 'Hit. 1 life left.' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_STAGE) {
      audio.gobble();
      announce(`Now entering ${['the farmyard', 'the barn', 'the kitchen', 'the forest'][world.state.stage]}.`);
    }
    if (events & EVENT_SPOTTED) {
      if (!spottedAnnounced) {
        spottedAnnounced = true;
        audio.shout();
        announce("The farmer is right behind you!");
      }
    } else if (world.state.gap > 6) {
      spottedAnnounced = false;
    }
    if (events & EVENT_CAUGHT) endGame(false);
    else if (events & EVENT_ESCAPED) endGame(true);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
      return { jump: false, slide: false, dash: false };
    }
    if (input.takeClick()) {
      const mouse = input.mouse;
      for (const button of buttonsFor(screen)) {
        if (mouse.x >= button.x && mouse.x <= button.x + button.w
          && mouse.y >= button.y && mouse.y <= button.y + button.h) {
          if (button.id === 'start' || button.id === 'again' || button.id === 'resume') {
            startGame();
            return { jump: false, slide: false, dash: false };
          }
          if (button.id === 'menu') {
            screen = SCREEN_TITLE;
            announce('Gobble Run. Press Space or click to start.');
            return { jump: false, slide: false, dash: false };
          }
        }
      }
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
      return { jump: false, slide: false, dash: false };
    }
    const jump = Boolean(actions & ACTION_JUMP) && screen === SCREEN_PLAY && world.state.turkey.onGround;
    const dash = Boolean(actions & ACTION_DASH) && screen === SCREEN_PLAY && world.state.dashReady;
    if (jump) audio.jump();
    if (dash) audio.dash();
    return { jump, slide: input.slideHeld, dash };
  }

  function step(move) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { jump: false, slide: false, dash: false }, true);
      return;
    }
    const events = world.step(STEP, move, false);
    react(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    time += dt;
    accumulator += dt;
    const move = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(move);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, input.mouse, time);
  }

  // Leaving the tab pauses a running game rather than letting the farmer catch the turkey unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Gobble Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
