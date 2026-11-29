// TUMBLEWORKS — main.js
// Game loop, input, HUD, toolbar wiring and challenge goals. Boots the world,
// loads a scene (?scene= / ?shot=), steps the physics on a fixed timestep and
// drives the renderer. No network, no libraries — just the modules beside it.

import { World, WORLD_W, WORLD_H } from './physics.js';
import { Toolbelt, TOOLS } from './tools.js';
import { SCENES, BUILDERS, checkGoal } from './scenes.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const sounds = new SoundBank();
const world = new World();
const tools = new Toolbelt(world);

const el = (id) => document.getElementById(id);
const hudScene = el('hud-scene');
const hudGoal = el('hud-goal');
const hudScore = el('hud-score');
const hudParts = el('hud-parts');
const hudTime = el('hud-time');
const banner = el('banner');
const hintBar = el('hint-bar');

let sceneId = 'tower';
let sceneSpec = null;
let score = 0;
let goalDone = false;
let paused = false;
let simTime = 0;
let lastBroken = 0;
let shotMode = false;
let shotFired = false;
let lastFrame = performance.now();
let acc = 0;
const STEP = 1 / 60;

function sceneById(id) {
  return SCENES.find((s) => s.id === id) || SCENES[0];
}

function loadScene(id, seed) {
  sceneId = id;
  world.clearDynamic();
  score = 0;
  goalDone = false;
  simTime = 0;
  lastBroken = 0;
  shotFired = false;
  banner.classList.add('hidden');
  const builder = BUILDERS[id] || BUILDERS.tower;
  sceneSpec = builder(world, seed || 1);
  const sc = sceneById(id);
  hudScene.textContent = sc.name;
  hudGoal.textContent = sc.goal;
  document.querySelectorAll('#scene-bar button').forEach((b) => {
    b.classList.toggle('active', b.dataset.scene === id);
  });
  updateHud();
}

function updateHud() {
  hudScore.textContent = String(score);
  hudParts.textContent = String(world.shapes.length);
  hudTime.textContent = `${simTime.toFixed(1)}s`;
}

function setTool(id) {
  tools.active = id;
  const tool = TOOLS.find((t) => t.id === id);
  hintBar.textContent = tool ? `${tool.label} — ${tool.hint}` : '';
  document.querySelectorAll('#toolbar button').forEach((b) => {
    b.classList.toggle('active', b.dataset.tool === id);
  });
}

function buildToolbar() {
  const bar = el('toolbar');
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.dataset.tool = t.id;
    b.title = `${t.label} — ${t.hint}`;
    b.innerHTML = `<span class="ico">${t.icon}</span><span class="lbl">${t.label}</span>`;
    b.addEventListener('click', () => { setTool(t.id); sounds.pop(); });
    bar.appendChild(b);
  }
  const scenes = el('scene-bar');
  for (const s of SCENES) {
    const b = document.createElement('button');
    b.dataset.scene = s.id;
    b.textContent = s.name;
    b.addEventListener('click', () => { loadScene(s.id, 1); sounds.pop(); });
    scenes.appendChild(b);
  }
}

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  const x = (evt.clientX - rect.left) * (WORLD_W / rect.width);
  const y = (evt.clientY - rect.top) * (WORLD_H / rect.height);
  return { x, y };
}

function bindInput() {
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('pointerdown', (e) => {
    sounds.ensure();
    const { x, y } = canvasPos(e);
    const kind = tools.pointerDown(x, y, e.button);
    if (kind === 'bomb') {
      renderer.flash = { x, y, r: 260, life: 0.5, maxLife: 0.5 };
      renderer.shake = 14;
      renderer.burst(x, y, 26, '#ff9a3c', 320);
      sounds.boom();
    } else if (kind === 'wind') {
      sounds.whoosh();
    } else if (kind === 'spawn' || kind === 'pin') {
      sounds.pop();
    } else if (kind === 'erase') {
      sounds.blip(220, 0.07, 'square', 0.06);
    }
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = canvasPos(e);
    tools.pointerMove(x, y);
  });
  canvas.addEventListener('pointerup', (e) => {
    const { x, y } = canvasPos(e);
    tools.pointerUp(x, y);
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') { tools.rotate(); }
    else if (e.key === ' ') { e.preventDefault(); paused = !paused; el('btn-pause').textContent = paused ? '▶ Resume' : '⏸ Pause'; }
    else if (e.key === 'g' || e.key === 'G') { tools.snap = !tools.snap; el('btn-snap').textContent = tools.snap ? '▦ Snap: ON' : '▦ Snap: OFF'; }
    else if (e.key === 'm' || e.key === 'M') { const m = sounds.toggleMute(); el('btn-mute').textContent = m ? '🔇 Muted' : '🔊 Sound'; }
    else if (e.key === 'c' || e.key === 'C') { loadScene(sceneId, 1); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { world.clearDynamic(); loadScene(sceneId, 1); }
    else if (e.key >= '1' && e.key <= '9') {
      const t = TOOLS[Number(e.key) - 1];
      if (t) setTool(t.id);
    }
  });
  el('btn-clear').addEventListener('click', () => { loadScene(sceneId, 1); });
  el('btn-pause').addEventListener('click', () => {
    paused = !paused;
    el('btn-pause').textContent = paused ? '▶ Resume' : '⏸ Pause';
  });
  el('btn-snap').addEventListener('click', () => {
    tools.snap = !tools.snap;
    el('btn-snap').textContent = tools.snap ? '▦ Snap: ON' : '▦ Snap: OFF';
  });
  el('btn-mute').addEventListener('click', () => {
    const m = sounds.toggleMute();
    el('btn-mute').textContent = m ? '🔇 Muted' : '🔊 Sound';
  });
  el('btn-vehicle').addEventListener('click', () => {
    const { x, y } = { x: 320, y: 300 };
    tools.spawnVehicle(x, y);
    sounds.pop();
  });
  el('btn-gravity').addEventListener('click', () => {
    world.gravity = world.gravity > 0 ? -900 : 1500;
    el('btn-gravity').textContent = world.gravity > 0 ? '🌍 Gravity: Down' : '🌍 Gravity: UP!';
  });
}

function drainImpacts() {
  const list = world.impacts.splice(0, world.impacts.length);
  let loud = 0;
  for (const im of list) {
    if (im.snap) { sounds.snap(); renderer.burst(im.x, im.y, 8, '#d8b25a', 120); }
    else if (im.strength > 0.5) { renderer.dust(im.x, im.y, im.strength); loud = Math.max(loud, im.strength); }
  }
  if (loud > 0.55) sounds.thud(loud);
  if (world.brokenCount > lastBroken) {
    score += (world.brokenCount - lastBroken) * 25;
    lastBroken = world.brokenCount;
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastFrame) / 1000;
  lastFrame = now;
  if (dt > 0.1) dt = 0.1;
  if (!paused) {
    acc += dt;
    while (acc >= STEP) {
      acc -= STEP;
      simTime += STEP;
      world.step(STEP);
      if (sceneSpec && !shotFired && simTime >= sceneSpec.triggerAt) {
        shotFired = true;
        sceneSpec.trigger(world);
        if (sceneId === 'tower' || sceneId === 'sandbox') {
          renderer.shake = 10;
          renderer.flash = { x: 640, y: 320, r: 220, life: 0.4, maxLife: 0.4 };
        }
      }
      drainImpacts();
    }
  }
  const goal = checkGoal(sceneId, world);
  hudGoal.textContent = `${sceneById(sceneId).goal}  ·  ${goal.label}`;
  if (goal.done && !goalDone) {
    goalDone = true;
    score += 500;
    banner.textContent = `★ CHALLENGE COMPLETE — ${sceneById(sceneId).name}! +500 ★`;
    banner.classList.remove('hidden');
    sounds.winFanfare();
  }
  updateHud();
  renderer.draw(world, { preview: tools.preview, flagX: sceneSpec ? sceneSpec.flagX : undefined });
}

// ---- boot: ?shot= / ?scene= presets let screenshots be real live renders ----
// In shot mode the scene is pre-rolled a fixed number of physics steps at boot,
// so a screenshot shows the same moment every time regardless of how the
// browser schedules requestAnimationFrame under a virtual-time budget.
const SHOT_STEPS = { tower: 200, bridge: 260, vehicle: 150, sandbox: 90 };

function runShotPreroll(steps) {
  for (let i = 0; i < steps; i++) {
    simTime += STEP;
    world.step(STEP);
    if (sceneSpec && !shotFired && simTime >= sceneSpec.triggerAt) {
      shotFired = true;
      sceneSpec.trigger(world);
      if (sceneId === 'tower' || sceneId === 'sandbox') {
        renderer.shake = 10;
        renderer.flash = { x: 640, y: 320, r: 220, life: 0.4, maxLife: 0.4 };
      }
    }
    drainImpacts();
  }
  renderer.draw(world, { preview: tools.preview, flagX: sceneSpec ? sceneSpec.flagX : undefined });
}

function boot() {
  canvas.width = WORLD_W;
  canvas.height = WORLD_H;
  buildToolbar();
  bindInput();
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const scene = params.get('scene');
  const seed = Number(params.get('seed') || '1');
  shotMode = Boolean(shot);
  loadScene(shot || scene || 'tower', seed);
  setTool('beam');
  if (shotMode) {
    // Screenshot mode: hide the hint bar text noise, keep toolbar + HUD visible.
    hintBar.textContent = 'TUMBLEWORKS — live physics render';
    const steps = Number(params.get('steps') || '') || SHOT_STEPS[sceneId] || 180;
    runShotPreroll(steps);
    // Freeze the simulation after the preroll: the screenshot then shows
    // exactly the pre-rolled moment, not however far rAF runs afterwards.
    paused = true;
    el('btn-pause').textContent = '▶ Resume';
  }
  requestAnimationFrame(frame);
}

boot();
