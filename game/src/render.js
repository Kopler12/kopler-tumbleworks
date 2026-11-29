// TUMBLEWORKS — render.js
// Canvas renderer: sky, hills and ground, textured-looking materials (wood grain,
// brushed metal, rubber, stone), stress colouring on strained sticks, impact dust
// and sparks, shadows, and the trajectory / beam preview line.

import { WORLD_W, GROUND_Y } from './physics.js';

const MAT_FILL = {
  wood: ['#b5773a', '#8a5424'],
  metal: ['#c8ccd4', '#7d838e'],
  rubber: ['#3a3f4a', '#22252c'],
  stone: ['#9a938a', '#6f6960'],
  rope: ['#c9a86a', '#a5854e'],
};

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particlesFx = []; // {x,y,vx,vy,life,maxLife,color,size}
    this.flash = null; // {x,y,r,life} bomb flash
    this.shake = 0;
  }

  burst(x, y, n, color, speed) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.3 + Math.random() * 0.7) * (speed || 160);
      this.particlesFx.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0, maxLife: 0.5 + Math.random() * 0.5,
        color, size: 2 + Math.random() * 4,
      });
    }
  }

  dust(x, y, strength) {
    this.burst(x, y, Math.round(2 + strength * 4), '#d8c9a8', 70);
  }

  draw(world, view) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.save();
    if (this.shake > 0.5) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= 0.86;
    }
    this.drawSky(ctx, W, H);
    this.drawGround(ctx, W, H);
    this.drawGoalFlag(ctx, view);
    this.drawShapes(ctx, world);
    this.drawSticks(ctx, world);
    this.drawPins(ctx, world);
    this.drawFx(ctx);
    this.drawPreview(ctx, view);
    if (this.flash) {
      const f = this.flash;
      const a = Math.max(0, f.life / f.maxLife);
      const g = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.r);
      g.addColorStop(0, `rgba(255,240,170,${0.85 * a})`);
      g.addColorStop(0.5, `rgba(255,140,40,${0.45 * a})`);
      g.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
      f.life -= 0.03;
      if (f.life <= 0) this.flash = null;
    }
    ctx.restore();
  }

  drawSky(ctx, W, H) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7ec8f2');
    g.addColorStop(0.55, '#bfe6f7');
    g.addColorStop(0.78, '#ffe9b8');
    g.addColorStop(1, '#ffd9a0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Sun + drifting clouds
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(1080, 90, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy, s] of [[220, 110, 1], [520, 70, 0.7], [860, 150, 0.85]]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 40 * s, cy + 6, 48 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Distant hills
    ctx.fillStyle = '#8fc97e';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(300, GROUND_Y - 130, 640, GROUND_Y - 40);
    ctx.quadraticCurveTo(980, GROUND_Y - 150, WORLD_W, GROUND_Y - 30);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6db35e';
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.quadraticCurveTo(420, GROUND_Y - 70, 900, GROUND_Y - 20);
    ctx.quadraticCurveTo(1120, GROUND_Y - 60, WORLD_W, GROUND_Y - 10);
    ctx.lineTo(WORLD_W, GROUND_Y);
    ctx.closePath(); ctx.fill();
  }

  drawGround(ctx, W, H) {
    const g = ctx.createLinearGradient(0, GROUND_Y, 0, H);
    g.addColorStop(0, '#8a6a42');
    g.addColorStop(0.12, '#6f5233');
    g.addColorStop(1, '#4e3823');
    ctx.fillStyle = g;
    ctx.fillRect(0, GROUND_Y, W, H - GROUND_Y);
    // Grass strip on top
    ctx.fillStyle = '#5da24a';
    ctx.fillRect(0, GROUND_Y, W, 10);
    ctx.fillStyle = '#79bd63';
    ctx.fillRect(0, GROUND_Y, W, 4);
    // Speckles
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 137.5) % W;
      const y = GROUND_Y + 16 + ((i * 53) % 56);
      ctx.fillRect(x, y, 3, 2);
    }
  }

  drawGoalFlag(ctx, view) {
    if (!view || !view.flagX) return;
    const x = view.flagX, base = GROUND_Y;
    ctx.strokeStyle = '#3a2c1c';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - 130); ctx.stroke();
    ctx.fillStyle = '#2ecc71';
    ctx.beginPath();
    ctx.moveTo(x, base - 130); ctx.lineTo(x + 64, base - 112); ctx.lineTo(x, base - 94);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('GOAL', x + 8, base - 108);
  }

  materialFill(ctx, shape, pts) {
    const [c1, c2] = MAT_FILL[shape.material] || MAT_FILL.wood;
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs);
    const minY = Math.min(...ys), maxY = Math.max(...ys);
    const g = ctx.createLinearGradient(minX, minY, maxX, maxY);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    return g;
  }

  drawShapes(ctx, world) {
    for (const sh of world.shapes) {
      if (sh.kind === 'box' || sh.kind === 'plank' || sh.kind === 'platform') {
        const pts = sh.pts.map((i) => world.particles[i]);
        if (pts.some((p) => !p || p.r === 0)) continue;
        // Soft shadow
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.beginPath();
        pts.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x + 4, p.y + 6) : ctx.lineTo(p.x + 4, p.y + 6)));
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = this.materialFill(ctx, sh, pts);
        ctx.beginPath();
        pts.forEach((p, k) => (k === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
        if (sh.material === 'wood') {
          // Wood grain: a line along the long axis + knots.
          ctx.strokeStyle = 'rgba(90,50,15,0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo((pts[0].x + pts[3].x) / 2, (pts[0].y + pts[3].y) / 2);
          ctx.lineTo((pts[1].x + pts[2].x) / 2, (pts[1].y + pts[2].y) / 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(90,50,15,0.5)';
          ctx.beginPath();
          ctx.arc((pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4, (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (sh.material === 'metal') {
          ctx.strokeStyle = 'rgba(255,255,255,0.5)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y);
          ctx.stroke();
          ctx.fillStyle = 'rgba(0,0,0,0.4)';
          ctx.beginPath(); ctx.arc(pts[0].x, pts[0].y, 3, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(pts[1].x, pts[1].y, 3, 0, Math.PI * 2); ctx.fill();
        }
        if (sh.kind === 'platform') {
          ctx.fillStyle = 'rgba(255,255,255,0.25)';
          ctx.fillRect(Math.min(...pts.map((p) => p.x)), Math.min(...pts.map((p) => p.y)), Math.abs(pts[1].x - pts[0].x), 4);
        }
      } else if (sh.kind === 'ball') {
        const p = world.particles[sh.p];
        if (!p || p.r === 0) continue;
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(p.x, GROUND_Y + 2, p.r * 0.9, 4, 0, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
        const [c1, c2] = sh.material === 'metal' ? MAT_FILL.metal : ['#ff5d5d', '#b31d1d'];
        if (sh.material === 'rubber') { g.addColorStop(0, '#5a6272'); g.addColorStop(1, '#22252c'); }
        else { g.addColorStop(0, c1); g.addColorStop(1, c2); }
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.4)';
        ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.arc(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.22, 0, Math.PI * 2); ctx.fill();
      } else if (sh.kind === 'wheel') {
        const hub = world.particles[sh.hub];
        if (!hub || hub.r === 0) continue;
        const rimPts = sh.rim.map((i) => world.particles[i]).filter(Boolean);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath(); ctx.ellipse(hub.x, GROUND_Y + 2, sh.r * 0.9, 4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#22252c';
        ctx.beginPath(); ctx.arc(hub.x, hub.y, sh.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#3a3f4a';
        ctx.beginPath(); ctx.arc(hub.x, hub.y, sh.r - 7, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#c8ccd4';
        ctx.lineWidth = 3;
        for (const rp of rimPts) {
          ctx.beginPath(); ctx.moveTo(hub.x, hub.y); ctx.lineTo(rp.x, rp.y); ctx.stroke();
        }
        ctx.fillStyle = '#e8b23a';
        ctx.beginPath(); ctx.arc(hub.x, hub.y, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7a5a10'; ctx.lineWidth = 2; ctx.stroke();
      } else if (sh.kind === 'rope') {
        // Rope itself is drawn as sticks; nothing extra here.
      }
    }
  }

  drawSticks(ctx, world) {
    for (const s of world.sticks) {
      if (s.broken) continue;
      const a = world.particles[s.a], b = world.particles[s.b];
      if (!a || !b || a.r === 0 || b.r === 0) continue;
      // Skip sticks that are the edges of a filled shape (they are drawn as faces).
      const inShape = world.shapes.some((sh) => {
        if (!sh.pts || sh.pts.length < 2) return false;
        const idx = sh.pts.indexOf(s.a);
        return idx >= 0 && (sh.pts[(idx + 1) % sh.pts.length] === s.b || sh.pts[(idx - 1 + sh.pts.length) % sh.pts.length] === s.b);
      });
      if (inShape && s.material !== 'rope') continue;
      // Stress colouring: green -> amber -> red as the stick strains.
      const t = s.strain;
      const col = t < 0.4 ? '#7a5230' : t < 0.75 ? '#d98a1f' : '#e03131';
      ctx.strokeStyle = s.material === 'rope' ? '#a5854e' : col;
      ctx.lineWidth = s.material === 'rope' ? 2 : 5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      if (s.material !== 'rope') {
        ctx.fillStyle = '#5d3a1a';
        ctx.beginPath(); ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  drawPins(ctx, world) {
    for (const sh of world.shapes) {
      if (sh.kind !== 'pin') continue;
      const p = world.particles[sh.p];
      if (!p) continue;
      ctx.fillStyle = '#e03131';
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a1010'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.stroke();
    }
  }

  drawFx(ctx) {
    const now = this.particlesFx;
    for (let i = now.length - 1; i >= 0; i--) {
      const f = now[i];
      f.life += 0.016;
      if (f.life >= f.maxLife) { now.splice(i, 1); continue; }
      f.x += f.vx * 0.016; f.y += f.vy * 0.016; f.vy += 300 * 0.016;
      ctx.globalAlpha = 1 - f.life / f.maxLife;
      ctx.fillStyle = f.color;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawPreview(ctx, view) {
    if (!view || !view.preview) return;
    const pv = view.preview;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(pv.x1, pv.y1); ctx.lineTo(pv.x2, pv.y2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`${Math.round(Math.hypot(pv.x2 - pv.x1, pv.y2 - pv.y1))}px`, (pv.x1 + pv.x2) / 2 + 8, (pv.y1 + pv.y2) / 2 - 8);
  }
}
