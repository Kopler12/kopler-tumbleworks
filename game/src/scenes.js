// TUMBLEWORKS — scenes.js
// Preset demo scenes + challenge goals. Each scene builds a starting layout in the
// world and declares a goal the player can complete; ?shot=<scene>&seed=1 auto-builds
// a scene and lets it run so screenshots are real renders of the live simulation.

import { WORLD_W, GROUND_Y, mulberry32 } from './physics.js';

export const SCENES = [
  { id: 'tower', name: 'Tower Siege', goal: 'Knock the tower down — topple 8+ blocks!' },
  { id: 'bridge', name: 'Bridge Test', goal: 'Get the crate across the gap to the green flag!' },
  { id: 'vehicle', name: 'Catapult Run', goal: 'Launch the rider ball past the 1000px line!' },
  { id: 'sandbox', name: 'Free Sandbox', goal: 'Build anything — then blow it up!' },
];

function groundPlatform(world, x, y, w, h) {
  // A static platform: pinned box cluster that never moves. Extra pinned stud
  // particles along the top edge give sliding bodies a real surface to rest
  // on (the engine collides particles, not stick segments).
  const hw = w / 2, hh = h / 2;
  const i0 = world.addParticle(x - hw, y - hh, 6, 0);
  const i1 = world.addParticle(x + hw, y - hh, 6, 0);
  const i2 = world.addParticle(x + hw, y + hh, 6, 0);
  const i3 = world.addParticle(x - hw, y + hh, 6, 0);
  const pts = [i0, i1, i2, i3];
  for (let k = 0; k < 4; k++) world.addStick(pts[k], pts[(k + 1) % 4], 'stone', 10);
  world.addStick(i0, i2, 'stone', 10);
  world.addStick(i1, i3, 'stone', 10);
  const top = [i0];
  const n = Math.max(2, Math.round(w / 12));
  for (let k = 1; k < n; k++) {
    top.push(world.addParticle(x - hw + (k * w) / n, y - hh, 7, 0));
  }
  top.push(i1);
  for (let k = 0; k < top.length - 1; k++) world.addStick(top[k], top[k + 1], 'stone', 10);
  const shape = { kind: 'platform', pts, material: 'stone', w, h, id: world.shapes.length };
  world.shapes.push(shape);
  return shape;
}

export function buildTower(world, seed) {
  const rnd = mulberry32(seed);
  const cx = 640;
  // A tall Jenga-style tower: alternating rows of boxes and planks, 7 layers high.
  let y = GROUND_Y - 27;
  for (let layer = 0; layer < 7; layer++) {
    if (layer % 2 === 0) {
      world.addBox(cx - 58, y, 54, 54, 'wood');
      world.addBox(cx, y, 54, 54, 'wood');
      world.addBox(cx + 58, y, 54, 54, 'wood');
    } else {
      world.addPlank(cx, y, 190, 16, 0, 'wood');
      world.addBox(cx - 40, y - 42, 46, 46, 'metal');
      world.addBox(cx + 40, y - 42, 46, 46, 'metal');
      y -= 42;
    }
    y -= 54;
    if (layer % 3 === 2) {
      // A wobbly ball perched on the side for extra chaos.
      world.addBall(cx + 130 + rnd() * 20, y + 60, 16, 'rubber');
    }
  }
  // A stone base so the tower reads as a built structure, not a pile.
  groundPlatform(world, cx, GROUND_Y - 8, 260, 16);
  return { triggerAt: 1.4, trigger: (w) => w.applyImpulse(cx - 260, GROUND_Y - 320, 320, 30000) };
}

export function buildBridge(world, seed) {
  void seed;
  const gapL = 430, gapR = 850;
  groundPlatform(world, 215, GROUND_Y - 60, 430, 120);
  groundPlatform(world, 1065, GROUND_Y - 60, 430, 120);
  // A centre pillar splits the gap into two short spans the deck can hold.
  groundPlatform(world, 640, GROUND_Y - 60, 64, 120);
  // A pre-built plank bridge across the gap, held by two rope pins.
  // Neighbouring planks are stitched together so the deck holds as one span,
  // and every plank is bolted to a support pin at deck level so the span
  // stays level instead of sagging into a hammock.
  const deckY = GROUND_Y - 120;
  const deckPlanks = [];
  for (let i = 0; i < 5; i++) {
    const x = gapL + 40 + i * 84;
    deckPlanks.push(world.addPlank(x, deckY, 92, 14, 0, 'wood'));
  }
  for (let i = 0; i < deckPlanks.length - 1; i++) {
    const a = deckPlanks[i], b = deckPlanks[i + 1];
    // Long-span stitches (rest ~84px) so the deck flexes instead of snapping.
    world.addStick(a.pts[1], b.pts[1], 'wood', 0.5);
    world.addStick(a.pts[2], b.pts[2], 'wood', 0.5);
  }
  for (const plank of deckPlanks) {
    const cx = (world.particles[plank.pts[0]].x + world.particles[plank.pts[1]].x) / 2;
    const bolt = world.addPin(cx, deckY + 7);
    world.pinTo(plank.pts[3], bolt.p);
    world.pinTo(plank.pts[2], bolt.p);
  }
  // The crate that must cross, with a wheel beside it to help push it along.
  const crate = world.addBox(150, GROUND_Y - 160, 56, 56, 'wood');
  const wheel = world.addWheel(215, GROUND_Y - 160, 26, 'rubber');
  // Shove crate + wheel onto their way once the scene settles, then keep a
  // steady tail-wind behind them so the crate rides over the plank seams.
  return {
    triggerAt: 0.8,
    trigger: (w) => {
      for (const idx of crate.pts) {
        const p = w.particles[idx];
        if (p) { p.px -= 10; }
      }
      const hub = w.particles[wheel.hub];
      if (hub) { hub.px -= 10; }
      w.applyWind(4200, 2.6);
    },
    flagX: 1065,
  };
}

export function buildVehicle(world, seed) {
  const rnd = mulberry32(seed);
  void rnd;
  // A launch ramp on the left, a long flat run, and a flag line at x = 1000.
  groundPlatform(world, 180, GROUND_Y - 40, 360, 80);
  world.addPlank(340, GROUND_Y - 95, 260, 16, -0.30, 'wood');
  // The vehicle: two wheels + metal deck + rider ball, parked on the ramp.
  const w1 = world.addWheel(300, GROUND_Y - 119, 28, 'rubber');
  const w2 = world.addWheel(390, GROUND_Y - 147, 28, 'rubber');
  const deck = world.addPlank(345, GROUND_Y - 161, 150, 14, -0.30, 'metal');
  world.addStick(w1.hub, deck.pts[0], 'metal', 0.6);
  world.addStick(w2.hub, deck.pts[1], 'metal', 0.6);
  const rider = world.addBall(345, GROUND_Y - 201, 18, 'rubber');
  // Strap the rider to the deck so it rides instead of rolling off the back.
  world.addStick(rider.p, deck.pts[0], 'rope', 0.5);
  world.addStick(rider.p, deck.pts[1], 'rope', 0.5);
  // A bomb under the ramp fires once, launching the vehicle down the slope.
  return {
    triggerAt: 1.0,
    trigger: (w) => {
      w.applyImpulse(300, GROUND_Y - 140, 170, 9000);
      const p = w.particles[rider.p];
      if (p) { p.px -= 6; p.py -= 4; }
    },
    flagX: 1000,
  };
}

export function buildSandbox(world, seed) {
  const rnd = mulberry32(seed);
  // A messy starter pile: boxes, planks, balls and wheels scattered mid-air.
  const mats = ['wood', 'metal', 'rubber'];
  for (let i = 0; i < 7; i++) {
    const x = 300 + rnd() * 680;
    const y = 120 + rnd() * 260;
    const pick = i % 4;
    if (pick === 0) world.addBox(x, y, 50 + rnd() * 20, 50 + rnd() * 20, mats[i % 3]);
    else if (pick === 1) world.addPlank(x, y, 120 + rnd() * 60, 15, (rnd() - 0.5) * 1.2, 'wood');
    else if (pick === 2) world.addBall(x, y, 16 + rnd() * 14, 'rubber');
    else world.addWheel(x, y, 24 + rnd() * 10, 'rubber');
  }
  // A rope swing hanging from the top of the frame.
  world.addRope(980, 40, 8, 15, true);
  world.addBall(980, 200, 20, 'metal');
  // A wobbly tower on the right for the player to knock over.
  let y = GROUND_Y - 27;
  for (let l = 0; l < 4; l++) {
    world.addBox(1120, y, 54, 54, 'wood');
    y -= 54;
  }
  return {
    triggerAt: 1.2,
    trigger: (w) => {
      w.applyImpulse(640, 300, 300, 26000);
      w.applyWind(7000, 1.0);
    },
  };
}

export const BUILDERS = { tower: buildTower, bridge: buildBridge, vehicle: buildVehicle, sandbox: buildSandbox };

// ---- goals: checked every frame by main.js, feeding score + banner ----

export function checkGoal(sceneId, world) {
  if (sceneId === 'tower') {
    // Count box particles that have slid far sideways out of the tower column.
    let fallen = 0;
    for (const sh of world.shapes) {
      if (sh.kind !== 'box') continue;
      const c = world.particles[sh.pts[0]];
      if (!c) continue;
      if (Math.abs(c.x - 640) > 150) fallen++;
    }
    return { done: fallen >= 8 || world.brokenCount >= 6, progress: Math.min(1, fallen / 8), label: `Blocks toppled: ${fallen}/8` };
  }
  if (sceneId === 'bridge') {
    let bestX = 0;
    for (const sh of world.shapes) {
      if (sh.kind !== 'box') continue;
      for (const idx of sh.pts) {
        const p = world.particles[idx];
        if (p) bestX = Math.max(bestX, p.x);
      }
    }
    return { done: bestX >= 1000, progress: Math.min(1, bestX / 1065), label: `Crate progress: ${Math.round((bestX / 1065) * 100)}%` };
  }
  if (sceneId === 'vehicle') {
    let bestX = 0;
    for (const sh of world.shapes) {
      if (sh.kind === 'ball' || sh.kind === 'wheel') {
        const idxs = sh.rim ? [sh.hub, ...sh.rim] : [sh.p];
        for (const idx of idxs) {
          const p = world.particles[idx];
          if (p) bestX = Math.max(bestX, p.x);
        }
      }
    }
    return { done: bestX >= 1000, progress: Math.min(1, bestX / 1000), label: `Distance: ${Math.round(bestX)}px / 1000px` };
  }
  return { done: false, progress: Math.min(1, world.brokenCount / 10), label: `Parts broken: ${world.brokenCount}` };
}
