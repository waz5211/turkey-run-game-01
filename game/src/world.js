// Gobble Run's rules and state, with no drawing and no browser in it: the
// turkey, the farmer chasing it, the obstacles and knives, the pickups, the
// four stages from farmyard to forest, score, lives and distance. step()
// advances one fixed step and returns what happened as bit flags, so the
// caller can react (sound, announcements) without the world knowing about
// screens or sound. Nothing here allocates after createWorld returns.

import {
  ESCAPE_METRES, FARMER, FIELD, LIVES, PX_PER_METRE, SCORES, SPEED, SPAWN,
  STAGES, STEP, TURKEY,
} from './config.js';

export const KIND_FENCE = 0;
export const KIND_BALE = 1;
export const KIND_PUDDLE = 2;
export const KIND_LINE = 3;
export const KIND_OVEN = 4;
export const KIND_PUMPKIN = 5;
export const KIND_PAN = 6;

export const PICK_CORN = 0;
export const PICK_FEATHER = 1;
export const PICK_PIE = 2;

export const EVENT_PICKUP = 1;
export const EVENT_FEATHER = 2;
export const EVENT_PIE = 4;
export const EVENT_STUMBLE = 8;
export const EVENT_HIT = 16;
export const EVENT_KNIFE = 32;
export const EVENT_STAGE = 64;
export const EVENT_CAUGHT = 128;
export const EVENT_ESCAPED = 256;
export const EVENT_NEAR_MISS = 512;
export const EVENT_SPOTTED = 1024;

const POOL_OBSTACLES = 24;
const POOL_KNIVES = 8;
const POOL_PICKUPS = 32;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/** Which hazards each stage throws at the turkey, with their weights. */
const STAGE_HAZARDS = [
  [KIND_FENCE, KIND_FENCE, KIND_BALE, KIND_PUDDLE, KIND_PUMPKIN, KIND_LINE],
  [KIND_FENCE, KIND_BALE, KIND_BALE, KIND_PUMPKIN, KIND_LINE, KIND_PUDDLE],
  [KIND_OVEN, KIND_OVEN, KIND_PAN, KIND_PUMPKIN, KIND_LINE, KIND_FENCE],
  [KIND_FENCE, KIND_BALE, KIND_PUMPKIN, KIND_PUMPKIN, KIND_LINE, KIND_PUDDLE],
];

const HAZARD_SIZE = {
  [KIND_FENCE]: { width: 46, height: 72 },
  [KIND_BALE]: { width: 74, height: 96 },
  [KIND_PUDDLE]: { width: 110, height: 10 },
  [KIND_LINE]: { width: 40, height: 58 },
  [KIND_OVEN]: { width: 96, height: 104 },
  [KIND_PUMPKIN]: { width: 54, height: 54 },
  [KIND_PAN]: { width: 60, height: 82 },
};

export function createWorld(random) {
  const turkey = {
    x: TURKEY.x, y: FIELD.groundY, width: TURKEY.width, height: TURKEY.runHeight,
    vy: 0, onGround: true, sliding: false, slideTimer: 0, stumbleTimer: 0,
    invulnerable: 0, dashTimer: 0, dashCooldown: 0, runPhase: 0,
  };
  const obstacles = [];
  for (let i = 0; i < POOL_OBSTACLES; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, passed: false });
  }
  const knives = [];
  for (let i = 0; i < POOL_KNIVES; i += 1) {
    knives.push({ active: false, x: 0, y: 0, width: 0, height: 0, speed: 0, high: true });
  }
  const pickups = [];
  for (let i = 0; i < POOL_PICKUPS; i += 1) {
    pickups.push({ active: false, kind: PICK_CORN, x: 0, y: 0, width: 0, height: 0, bob: 0 });
  }
  // Scenery the renderer places: fence posts, pumpkins, stalks, trees, ovens.
  const scenery = [];
  for (let i = 0; i < 40; i += 1) {
    scenery.push({ x: 0, kind: 0, scale: 1 });
  }

  const state = {
    turkey, obstacles, knives, pickups, scenery,
    score: 0, lives: LIVES, distance: 0, stage: 0, elapsed: 0,
    gap: FARMER.startGap, speed: SPEED.base, spawnTimer: 0.8, cornTimer: 1.2,
    knifeTimer: 5, dashReady: true, escaped: false, caught: false,
    sceneryCursor: 0, nearMissStreak: 0,
  };

  function stageFor(distance) {
    let stage = 0;
    for (let i = 0; i < STAGES.length; i += 1) {
      if (distance >= STAGES[i].from) stage = i;
    }
    return stage;
  }

  function currentSpeed() {
    if (turkey.stumbleTimer > 0) return SPEED.stumble;
    if (turkey.dashTimer > 0) return SPEED.dash;
    return Math.min(
      SPEED.max,
      SPEED.base + SPEED.perStage * state.stage + SPEED.perMetre * state.distance,
    );
  }

  function reset() {
    turkey.y = FIELD.groundY;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.sliding = false;
    turkey.slideTimer = 0;
    turkey.stumbleTimer = 0;
    turkey.invulnerable = 0;
    turkey.dashTimer = 0;
    turkey.dashCooldown = 0;
    turkey.runPhase = 0;
    for (const o of obstacles) o.active = false;
    for (const k of knives) k.active = false;
    for (const p of pickups) p.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.distance = 0;
    state.stage = 0;
    state.elapsed = 0;
    state.gap = FARMER.startGap;
    state.speed = SPEED.base;
    state.spawnTimer = 0.9;
    state.cornTimer = 1.4;
    state.knifeTimer = 6;
    state.dashReady = true;
    state.escaped = false;
    state.caught = false;
    state.nearMissStreak = 0;
    // Scatter the opening scenery so the title screen is already a farmyard.
    for (let i = 0; i < scenery.length; i += 1) {
      scenery[i].x = (i / scenery.length) * FIELD.width * 1.6;
      scenery[i].kind = i % 4;
      scenery[i].scale = 0.7 + random() * 0.7;
    }
    state.sceneryCursor = FIELD.width * 1.6;
  }

  function free(list) {
    for (let i = 0; i < list.length; i += 1) if (!list[i].active) return list[i];
    return null;
  }

  function spawnHazard() {
    const item = free(obstacles);
    if (item === null) return;
    const table = STAGE_HAZARDS[state.stage];
    const kind = table[Math.floor(random() * table.length)];
    // A clothesline must never arrive on the turkey's heels right after a
    // jump: the turkey cannot jump a fence and slide a line in one breath.
    // If the last hazard has not travelled far enough yet, skip this spawn
    // and let the timer try again, which widens the gap.
    if (kind === KIND_LINE) {
      for (const o of obstacles) {
        if (o.active && o.x > FIELD.width - 430) return;
      }
    }
    const size = HAZARD_SIZE[kind];
    item.active = true;
    item.kind = kind;
    item.width = size.width;
    item.height = size.height;
    item.x = FIELD.width + 80;
    // Clotheslines hang above the ground; everything else stands on it.
    item.y = kind === KIND_LINE ? FIELD.groundY - 102 : FIELD.groundY - size.height;
    item.passed = false;
  }

  function spawnKnife() {
    const item = free(knives);
    if (item === null) return;
    const high = random() < 0.5;
    item.active = true;
    item.high = high;
    item.width = 46;
    item.height = 16;
    item.x = FIELD.width + 40;
    // A high knife sails at head height: slide under it. A low one skims the
    // ground: jump over it.
    item.y = high ? FIELD.groundY - 108 : FIELD.groundY - 26;
    item.speed = state.speed + 260 + random() * 120;
  }

  function spawnCornLine() {
    const roll = random();
    const kind = roll < SPAWN.featherChance
      ? PICK_FEATHER
      : (state.lives < LIVES && roll < SPAWN.featherChance + SPAWN.pieChance ? PICK_PIE : PICK_CORN);
    const high = random() < 0.45;
    const count = kind === PICK_CORN ? 3 + Math.floor(random() * 3) : 1;
    const baseX = FIELD.width + 60;
    for (let i = 0; i < count; i += 1) {
      const item = free(pickups);
      if (item === null) return;
      item.active = true;
      item.kind = kind;
      item.width = kind === PICK_CORN ? 26 : 34;
      item.height = item.width;
      item.x = baseX + i * 44;
      item.y = high ? FIELD.groundY - 150 : FIELD.groundY - 34;
      item.bob = random() * Math.PI * 2;
    }
  }

  function turkeyBox() {
    const height = turkey.sliding ? TURKEY.slideHeight : TURKEY.runHeight;
    return { x: turkey.x, y: turkey.y - height, width: turkey.width, height };
  }

  function hurt(events, gapCost, loseLife) {
    if (turkey.invulnerable > 0) return events;
    turkey.invulnerable = TURKEY.invulnerable;
    turkey.stumbleTimer = TURKEY.stumbleTime;
    state.gap = Math.max(0, state.gap - gapCost);
    // A breath after a hit: no new hazard for a moment, so the turkey can recover.
    state.spawnTimer = Math.max(state.spawnTimer, 0.9);
    if (loseLife) {
      state.lives -= 1;
      events |= EVENT_HIT;
    } else {
      events |= EVENT_STUMBLE;
    }
    return events;
  }

  /**
   * One fixed step. `move` is { jump, slide, dash } pressed this step (jump and
   * dash are edges; slide is held). With `harmless` set (the title screen's
   * backdrop) the turkey runs, things scroll, and nothing touches it.
   */
  function step(dt, move, harmless) {
    let events = 0;
    if (state.caught || state.escaped) return events;
    state.elapsed += dt;

    // --- the turkey ---
    if (move.jump && turkey.onGround && turkey.stumbleTimer <= 0) {
      turkey.vy = -TURKEY.jumpVelocity;
      turkey.onGround = false;
      turkey.sliding = false;
    }
    if (move.slide && turkey.onGround && turkey.stumbleTimer <= 0) {
      turkey.sliding = true;
      turkey.slideTimer = TURKEY.slideTime;
    }
    if (move.dash && turkey.dashCooldown <= 0 && turkey.stumbleTimer <= 0) {
      turkey.dashTimer = SPEED.dashTime;
      turkey.dashCooldown = SPEED.dashCooldown;
    }
    if (turkey.dashCooldown > 0) turkey.dashCooldown = Math.max(0, turkey.dashCooldown - dt);
    if (turkey.dashTimer > 0) turkey.dashTimer = Math.max(0, turkey.dashTimer - dt);
    if (turkey.slideTimer > 0) {
      turkey.slideTimer -= dt;
      if (turkey.slideTimer <= 0) turkey.sliding = false;
    }
    if (!turkey.onGround) {
      turkey.vy += TURKEY.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= FIELD.groundY) {
        turkey.y = FIELD.groundY;
        turkey.vy = 0;
        turkey.onGround = true;
      }
    }
    if (turkey.stumbleTimer > 0) turkey.stumbleTimer = Math.max(0, turkey.stumbleTimer - dt);
    if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    turkey.runPhase += dt * (turkey.onGround ? state.speed / 60 : 4);
    state.dashReady = turkey.dashCooldown <= 0;

    // --- the world scrolls ---
    const speed = currentSpeed();
    state.speed = speed;
    const scroll = speed * dt;
    state.distance += scroll / PX_PER_METRE;
    state.score += (scroll / PX_PER_METRE) * SCORES.metre;
    const newStage = stageFor(state.distance);
    if (newStage !== state.stage) {
      state.stage = newStage;
      events |= EVENT_STAGE;
    }

    // The farmer gains on a stumbling turkey and falls back when it runs clean.
    if (!harmless) {
      if (turkey.stumbleTimer <= 0) state.gap = Math.min(FARMER.maxGap, state.gap + FARMER.recoverPerSecond * dt);
      if (state.gap < FARMER.closeGap && state.gap > 0) events |= EVENT_SPOTTED;
    }

    // --- spawning ---
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnHazard();
      const interval = Math.max(
        SPAWN.minInterval,
        SPAWN.interval - SPAWN.intervalPerStage * state.stage - state.distance * 0.00012,
      );
      state.spawnTimer += interval * (0.85 + random() * 0.4);
    }
    state.cornTimer -= dt;
    if (state.cornTimer <= 0) {
      spawnCornLine();
      state.cornTimer += SPAWN.cornInterval * (0.8 + random() * 0.5);
    }
    // From the barn on, the farmer hurls carving knives at the turkey — but
    // never while a fence or bale is already in the turkey's way: a knife
    // and a jump at once would be no choice at all, only a hit.
    if (state.stage >= 1 && !harmless) {
      state.knifeTimer -= dt;
      if (state.knifeTimer <= 0) {
        const blocked = state.obstacles.some((o) => o.active && o.x < 800);
        if (!blocked) {
          spawnKnife();
          state.knifeTimer += (2.6 - state.stage * 0.35) * (0.8 + random() * 0.5);
          events |= EVENT_KNIFE;
        } else {
          state.knifeTimer = 0.6;
        }
      }
    }

    // --- move everything left ---
    const box = turkeyBox();
    for (const o of obstacles) {
      if (!o.active) continue;
      o.x -= scroll;
      if (o.x + o.width < -40) {
        o.active = false;
        continue;
      }
      if (harmless) continue;
      if (!o.passed && o.x + o.width < turkey.x) {
        o.passed = true;
        if (!turkey.onGround) {
          state.score += SCORES.nearMiss;
          events |= EVENT_NEAR_MISS;
        }
      }
      if (!overlaps(o, box)) continue;
      if (o.kind === KIND_PUDDLE) {
        // A puddle only slows the turkey and lets the farmer close in.
        o.active = false;
        events = hurt(events, 1.5, false);
        continue;
      }
      if (turkey.invulnerable > 0) continue;
      o.active = false;
      events = hurt(events, FARMER.stumbleCost, true);
      if (state.lives <= 0) {
        state.caught = true;
        events |= EVENT_CAUGHT;
        return events;
      }
    }
    for (const k of knives) {
      if (!k.active) continue;
      k.x -= k.speed * dt;
      if (k.x + k.width < -60) {
        k.active = false;
        continue;
      }
      if (harmless || turkey.invulnerable > 0) continue;
      const knifeBox = { x: k.x, y: k.y, width: k.width, height: k.height };
      if (!overlaps(knifeBox, box)) continue;
      k.active = false;
      events = hurt(events, FARMER.knifeCost, true);
      if (state.lives <= 0) {
        state.caught = true;
        events |= EVENT_CAUGHT;
        return events;
      }
    }
    for (const p of pickups) {
      if (!p.active) continue;
      p.x -= scroll;
      p.bob += dt * 5;
      if (p.x + p.width < -40) {
        p.active = false;
        continue;
      }
      if (harmless) continue;
      const pickBox = { x: p.x - 8, y: p.y - 8 + Math.sin(p.bob) * 4, width: p.width + 16, height: p.height + 16 };
      if (!overlaps(pickBox, box)) continue;
      p.active = false;
      if (p.kind === PICK_CORN) {
        state.score += SCORES.corn;
        state.gap = Math.min(FARMER.maxGap, state.gap + 0.4);
        events |= EVENT_PICKUP;
      } else if (p.kind === PICK_FEATHER) {
        state.score += SCORES.feather;
        events |= EVENT_FEATHER;
      } else {
        state.lives = Math.min(LIVES, state.lives + 1);
        state.score += SCORES.pie;
        events |= EVENT_PIE;
      }
    }

    // Scenery drifts with the world, slower than the foreground.
    for (const s of scenery) {
      s.x -= scroll * 0.35;
      if (s.x < -80) {
        s.x = state.sceneryCursor;
        state.sceneryCursor += 140 + random() * 220;
        s.kind = Math.floor(random() * 4);
        s.scale = 0.7 + random() * 0.7;
      }
    }

    // --- caught or escaped? ---
    if (!harmless && state.gap <= 0) {
      state.caught = true;
      events |= EVENT_CAUGHT;
      return events;
    }
    if (state.distance >= ESCAPE_METRES) {
      state.escaped = true;
      events |= EVENT_ESCAPED;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
