// TUMBLEWORKS — tools.js
// Every build / spawn tool on the toolbar: what a click or drag in the canvas does.
// Tools place parts with an optional grid snap, rotate with R, and delete with
// right-click. All placement goes through the World in physics.js.

export const TOOLS = [
  { id: 'grab', label: 'Grab', icon: '✋', hint: 'Drag parts around — fling them!' },
  { id: 'beam', label: 'Beam', icon: '━', hint: 'Drag to draw a wooden beam' },
  { id: 'plank', label: 'Plank', icon: '▬', hint: 'Click to drop a plank (R rotates)' },
  { id: 'box', label: 'Box', icon: '▣', hint: 'Click to drop a crate' },
  { id: 'ball', label: 'Ball', icon: '●', hint: 'Click to drop a bouncy ball' },
  { id: 'wheel', label: 'Wheel', icon: '◎', hint: 'Click to drop a rolling wheel' },
  { id: 'rope', label: 'Rope', icon: '〰', hint: 'Click to hang a rope from a pin' },
  { id: 'pin', label: 'Pin', icon: '📌', hint: 'Click a part to pin it in place' },
  { id: 'bomb', label: 'Bomb', icon: '💥', hint: 'Click to blast everything nearby' },
  { id: 'wind', label: 'Wind', icon: '💨', hint: 'Click to fire a gust of wind' },
  { id: 'eraser', label: 'Eraser', icon: '⌫', hint: 'Click a part to remove it' },
];

export class Toolbelt {
  constructor(world) {
    this.world = world;
    this.active = 'beam';
    this.angle = 0; // current placement rotation, R cycles it
    this.snap = true;
    this.grid = 20;
    this.dragStart = null; // {x,y} for beam drags
    this.grabbed = -1; // particle index held by the grab tool
    this.preview = null; // {x1,y1,x2,y2} beam preview line
    this.windDir = 1;
  }

  snapPoint(x, y) {
    if (!this.snap) return { x, y };
    return { x: Math.round(x / this.grid) * this.grid, y: Math.round(y / this.grid) * this.grid };
  }

  rotate() {
    this.angle = (this.angle + Math.PI / 8) % Math.PI;
  }

  pointerDown(x, y, button) {
    const p = this.snapPoint(x, y);
    if (button === 2) { // right-click deletes whatever is under the cursor
      this.world.eraseAt(x, y, 34);
      return 'erase';
    }
    switch (this.active) {
      case 'grab': {
        this.grabbed = this.world.nearestParticle(x, y, 60);
        return this.grabbed >= 0 ? 'grab' : null;
      }
      case 'beam':
        this.dragStart = p;
        this.preview = { x1: p.x, y1: p.y, x2: p.x, y2: p.y };
        return 'beam-drag';
      case 'plank':
        this.world.addPlank(p.x, p.y, 130, 16, this.angle, 'wood');
        return 'spawn';
      case 'box':
        this.world.addBox(p.x, p.y, 54, 54, 'wood', undefined);
        return 'spawn';
      case 'ball':
        this.world.addBall(p.x, p.y, 22, 'rubber');
        return 'spawn';
      case 'wheel':
        this.world.addWheel(p.x, p.y, 30, 'rubber');
        return 'spawn';
      case 'rope':
        this.world.addRope(p.x, p.y, 7, 15, true);
        return 'spawn';
      case 'pin': {
        const near = this.world.nearestParticle(x, y, 46);
        if (near >= 0) {
          const pin = this.world.addPin(x, y);
          this.world.pinTo(near, pin.p);
          return 'pin';
        }
        this.world.addPin(p.x, p.y);
        return 'pin';
      }
      case 'bomb':
        this.world.applyImpulse(x, y, 260, 26000);
        return 'bomb';
      case 'wind':
        this.windDir *= -1;
        this.world.applyWind(9000 * this.windDir, 1.2);
        return 'wind';
      case 'eraser':
        this.world.eraseAt(x, y, 40);
        return 'erase';
      default:
        return null;
    }
  }

  pointerMove(x, y) {
    if (this.active === 'beam' && this.dragStart) {
      const p = this.snapPoint(x, y);
      this.preview = { x1: this.dragStart.x, y1: this.dragStart.y, x2: p.x, y2: p.y };
    }
    if (this.active === 'grab' && this.grabbed >= 0) {
      const pt = this.world.particles[this.grabbed];
      if (pt) {
        // Strong spring toward the cursor: drag and fling.
        pt.x += (x - pt.x) * 0.55;
        pt.y += (y - pt.y) * 0.55;
        pt.px = pt.x; pt.py = pt.y;
      }
    }
  }

  pointerUp(x, y) {
    if (this.active === 'beam' && this.dragStart) {
      const p = this.snapPoint(x, y);
      const len = Math.hypot(p.x - this.dragStart.x, p.y - this.dragStart.y);
      if (len > 24) {
        this.world.addBeam(this.dragStart.x, this.dragStart.y, p.x, p.y, 'wood');
      }
      this.dragStart = null;
      this.preview = null;
      return 'beam';
    }
    if (this.active === 'grab') this.grabbed = -1;
    return null;
  }

  // A vehicle: two wheels joined by a plank chassis, with a ball rider on top.
  spawnVehicle(x, y) {
    const w1 = this.world.addWheel(x - 55, y, 28, 'rubber');
    const w2 = this.world.addWheel(x + 55, y, 28, 'rubber');
    const deck = this.world.addPlank(x, y - 34, 150, 14, 0, 'metal');
    const a = this.world.particles[w1.hub], b = this.world.particles[w2.hub];
    const d1 = this.world.particles[deck.pts[0]], d2 = this.world.particles[deck.pts[1]];
    this.world.addStick(w1.hub, deck.pts[0], 'metal', 0.4);
    this.world.addStick(w2.hub, deck.pts[1], 'metal', 0.4);
    void a; void b; void d1; void d2;
    this.world.addBall(x, y - 70, 18, 'rubber');
    return { w1, w2, deck };
  }
}
