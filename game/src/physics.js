// TUMBLEWORKS — physics.js
// A small original 2D verlet physics engine, written from scratch for this game.
// Particles + distance constraints (sticks) form every solid: boxes and planks are
// particle clusters, balls are single heavy particles, wheels are hub + rim clusters.
// Sticks snap when stretched past their break strain, so structures really collapse.

export const WORLD_W = 1280;
export const WORLD_H = 720;
export const GROUND_Y = 640;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Particle {
  constructor(x, y, radius, invMass) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.fx = 0; this.fy = 0;
    this.r = radius;
    this.invMass = invMass; // 0 = pinned / infinite mass
    this.pinned = invMass === 0;
    this.sleep = 0;
  }
}

export class Stick {
  constructor(a, b, rest, material, breakStrain) {
    this.a = a; this.b = b;
    this.rest = rest;
    this.material = material || 'wood';
    this.breakStrain = breakStrain ?? 0.28; // snap past 28% stretch
    this.broken = false;
    this.strain = 0; // 0..1, updated each step for stress colouring
  }
}

export class World {
  constructor() {
    this.particles = [];
    this.sticks = [];
    this.shapes = []; // renderable bodies: {kind, pts|p, r, material, w, h, ...}
    this.gravity = 1500;
    this.windX = 0;
    this.time = 0;
    this.impacts = []; // {x,y,strength} filled by collisions, drained by render
    this.brokenCount = 0;
    this.iterations = 4;
  }

  addParticle(x, y, radius, invMass) {
    const p = new Particle(x, y, radius, invMass);
    this.particles.push(p);
    return this.particles.length - 1;
  }

  addStick(a, b, material, breakStrain) {
    const pa = this.particles[a], pb = this.particles[b];
    const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y);
    const s = new Stick(a, b, rest, material, breakStrain);
    this.sticks.push(s);
    return this.sticks.length - 1;
  }

  // A rectangular rigid-ish cluster: 4 corner particles, 4 edges + 2 diagonals.
  addBox(cx, cy, w, h, material, density) {
    const hw = w / 2, hh = h / 2;
    const r = 7;
    const inv = 1 / (density ?? (w * h / 2600));
    const i0 = this.addParticle(cx - hw, cy - hh, r, inv);
    const i1 = this.addParticle(cx + hw, cy - hh, r, inv);
    const i2 = this.addParticle(cx + hw, cy + hh, r, inv);
    const i3 = this.addParticle(cx - hw, cy + hh, r, inv);
    const pts = [i0, i1, i2, i3];
    for (let k = 0; k < 4; k++) this.addStick(pts[k], pts[(k + 1) % 4], material, 0.35);
    this.addStick(i0, i2, material, 0.35);
    this.addStick(i1, i3, material, 0.35);
    const shape = { kind: 'box', pts, material, w, h, id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // A long thin plank: same cluster, stretched, lighter per area so it flexes.
  addPlank(cx, cy, len, thick, angle, material) {
    const ca = Math.cos(angle), sa = Math.sin(angle);
    const hw = len / 2, hh = thick / 2;
    const corners = [
      [-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh],
    ].map(([lx, ly]) => [cx + lx * ca - ly * sa, cy + lx * sa + ly * ca]);
    const inv = 1 / (len * thick / 2200 + 0.4);
    const pts = corners.map(([x, y]) => this.addParticle(x, y, 6, inv));
    for (let k = 0; k < 4; k++) this.addStick(pts[k], pts[(k + 1) % 4], material, 0.45);
    this.addStick(pts[0], pts[2], material, 0.45);
    this.addStick(pts[1], pts[3], material, 0.45);
    const shape = { kind: 'plank', pts, material, len, thick, id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // A ball: one heavy particle with a radius. Rolls because friction acts on contact.
  addBall(cx, cy, radius, material) {
    const inv = 1 / (radius * radius / 500);
    const p = this.addParticle(cx, cy, radius, inv);
    const shape = { kind: 'ball', p, r: radius, material, spin: 0, id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // A wheel: hub particle + 8 rim particles, spokes + rim sticks. Rolls for real.
  addWheel(cx, cy, radius, material) {
    const hub = this.addParticle(cx, cy, 8, 1 / 3.2);
    const rim = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      rim.push(this.addParticle(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 7, 1 / 1.1));
    }
    for (let k = 0; k < 8; k++) {
      this.addStick(hub, rim[k], 'metal', 0.5);
      this.addStick(rim[k], rim[(k + 1) % 8], 'rubber', 0.45);
    }
    const shape = { kind: 'wheel', hub, rim, r: radius, material, id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // A rope: chain of small particles, first one optionally pinned to a fixed point.
  addRope(x, y, segments, segLen, pinned) {
    const pts = [];
    for (let k = 0; k <= segments; k++) {
      pts.push(this.addParticle(x, y + k * segLen, 4, k === 0 && pinned ? 0 : 1 / 0.35));
    }
    for (let k = 0; k < segments; k++) this.addStick(pts[k], pts[k + 1], 'rope', 0.9);
    const shape = { kind: 'rope', pts, material: 'rope', id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // A fixed anchor pin: an invisible pinned particle other sticks can attach to.
  addPin(x, y) {
    const p = this.addParticle(x, y, 6, 0);
    const shape = { kind: 'pin', p, material: 'metal', id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // A single beam: two particles joined by one stiff stick (the build tool's beam).
  addBeam(x1, y1, x2, y2, material) {
    const a = this.addParticle(x1, y1, 6, 1 / 0.9);
    const b = this.addParticle(x2, y2, 6, 1 / 0.9);
    this.addStick(a, b, material, 0.22);
    const shape = { kind: 'beam', pts: [a, b], material, id: this.shapes.length };
    this.shapes.push(shape);
    return shape;
  }

  // Connect a particle to a pin with a rope stick (used by the pin tool on a body).
  pinTo(pIdx, pinIdx) {
    return this.addStick(pIdx, pinIdx, 'rope', 0.9);
  }

  applyImpulse(x, y, radius, power) {
    for (const p of this.particles) {
      if (p.pinned) continue;
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy);
      if (d < radius && d > 0.01) {
        const fall = 1 - d / radius;
        const push = power * fall;
        p.px -= (dx / d) * push * 0.0016;
        p.py -= (dy / d) * push * 0.0016;
        if (fall > 0.4) this.impacts.push({ x: p.x, y: p.y, strength: fall });
      }
    }
  }

  applyWind(strength, seconds) {
    this.windX = strength;
    this.windUntil = this.time + seconds;
  }

  step(dt) {
    this.time += dt;
    if (this.windUntil !== undefined && this.time > this.windUntil) this.windX = 0;
    const g = this.gravity;
    const damp = 0.999;
    for (const p of this.particles) {
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * damp;
      const vy = (p.y - p.py) * damp;
      p.px = p.x; p.py = p.y;
      p.x += vx + (p.fx + this.windX) * p.invMass * dt * dt;
      p.y += vy + (p.fy + g) * p.invMass * dt * dt;
      p.fx = 0; p.fy = 0;
    }
    for (let it = 0; it < this.iterations; it++) {
      this.solveSticks();
      this.solveCollisions();
      this.solveBounds();
    }
    this.solveBounds();
  }

  solveSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const a = this.particles[s.a], b = this.particles[s.b];
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - s.rest) / d;
      s.strain = Math.min(1, Math.abs(d - s.rest) / (s.rest * s.breakStrain));
      if (Math.abs(d - s.rest) > s.rest * s.breakStrain) {
        s.broken = true; this.brokenCount++;
        this.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: 0.9, snap: true });
        continue;
      }
      const wa = a.invMass, wb = b.invMass;
      const wsum = wa + wb;
      if (wsum === 0) continue;
      dx *= diff; dy *= diff;
      a.x += dx * (wa / wsum); a.y += dy * (wa / wsum);
      b.x -= dx * (wb / wsum); b.y -= dy * (wb / wsum);
    }
  }

  solveCollisions() {
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        const minD = a.r + b.r;
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const overlap = (minD - d) / d;
        const wa = a.invMass, wb = b.invMass;
        const wsum = wa + wb;
        if (wsum === 0) continue;
        const pushX = dx * overlap, pushY = dy * overlap;
        a.x -= pushX * (wa / wsum); a.y -= pushY * (wa / wsum);
        b.x += pushX * (wb / wsum); b.y += pushY * (wb / wsum);
        if (overlap > 0.05) {
          this.impacts.push({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, strength: Math.min(1, overlap * 2) });
        }
      }
    }
  }

  solveBounds() {
    for (const p of this.particles) {
      if (p.pinned) continue;
      if (p.y + p.r > GROUND_Y) {
        p.y = GROUND_Y - p.r;
        // ground friction: drag the previous position toward the current one
        p.px += (p.x - p.px) * 0.12;
        if (Math.abs(p.y - p.py) > 6) this.impacts.push({ x: p.x, y: GROUND_Y, strength: 0.25 });
      }
      if (p.x - p.r < 0) { p.x = p.r; }
      if (p.x + p.r > WORLD_W) { p.x = WORLD_W - p.r; }
      if (p.y - p.r < 0) { p.y = p.r; }
    }
  }

  // Remove every shape touching a point (eraser) — drops its particles/sticks.
  eraseAt(x, y, radius) {
    let removed = 0;
    const deadShapes = this.shapes.filter((sh) => {
      const pts = sh.pts || (sh.p !== undefined ? [sh.p] : (sh.rim ? [sh.hub, ...sh.rim] : []));
      return pts.some((idx) => {
        const p = this.particles[idx];
        return p && Math.hypot(p.x - x, p.y - y) < radius + p.r;
      });
    });
    if (deadShapes.length === 0) return 0;
    const deadPts = new Set();
    for (const sh of deadShapes) {
      const pts = sh.pts || (sh.p !== undefined ? [sh.p] : (sh.rim ? [sh.hub, ...sh.rim] : []));
      for (const idx of pts) deadPts.add(idx);
    }
    // Only delete particles no surviving shape still uses.
    const livePts = new Set();
    for (const sh of this.shapes) {
      if (deadShapes.includes(sh)) continue;
      const pts = sh.pts || (sh.p !== undefined ? [sh.p] : (sh.rim ? [sh.hub, ...sh.rim] : []));
      for (const idx of pts) livePts.add(idx);
    }
    for (const idx of deadPts) if (!livePts.has(idx)) removed++;
    this.shapes = this.shapes.filter((sh) => !deadShapes.includes(sh));
    this.sticks = this.sticks.filter((s) => {
      const aDead = deadPts.has(s.a) && !livePts.has(s.a);
      const bDead = deadPts.has(s.b) && !livePts.has(s.b);
      return !aDead && !bDead;
    });
    // Compact: mark dead particles pinned + invisible instead of reindexing.
    for (const idx of deadPts) {
      if (!livePts.has(idx)) {
        const p = this.particles[idx];
        p.invMass = 0; p.pinned = true; p.r = 0; p.x = -100; p.y = -100; p.px = -100; p.py = -100;
      }
    }
    return removed;
  }

  nearestParticle(x, y, maxDist) {
    let best = -1, bestD = maxDist;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (p.pinned || p.r === 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  clearDynamic() {
    this.particles.length = 0;
    this.sticks.length = 0;
    this.shapes.length = 0;
    this.impacts.length = 0;
    this.brokenCount = 0;
    this.windX = 0;
    this.time = 0;
  }
}
