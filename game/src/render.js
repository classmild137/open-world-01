// Emberfall Vale — renderer. A hand-written perspective projector paints the
// vale on a 2D canvas: sky and snow peaks, fields, river and lake, roads,
// then every building, tree, neighbour, fox, boat and buggy sorted
// far-to-near. The HUD, minimap, full map, help and victory card are drawn
// here too, so a screenshot always shows the whole game: map, character,
// route, landmarks, task and vehicle.

import { DISTRICTS, ROADS, QUESTS } from './world.js';
import { S, questTarget, contractTarget, SKY_RINGS, THERMALS, CONTRACTS, LANDMARKS,
  EMBER_CACHES, REGATTA_LANTERNS, CHECKPOINT_GATES, UPGRADES, formatRaceTime } from './sim.js';

let ctx, W, H;
export function initRender(canvas) {
  ctx = canvas.getContext('2d');
  const resize = () => { W = canvas.width = innerWidth; H = canvas.height = innerHeight; };
  addEventListener('resize', resize);
  resize();
}

// ---- day/night palette: keyframes around the clock (0.25 dawn, 0.75 dusk)
const SKY = [
  { t: 0.0, top: '#101a38', mid: '#24365e', low: '#3c4a72', ground: '#2e4638', dark: 0.42 },
  { t: 0.22, top: '#2c3e6e', mid: '#7a5a7e', low: '#e8906a', ground: '#4a5f42', dark: 0.22 },
  { t: 0.34, top: '#4a90d9', mid: '#8fc3e8', low: '#d8ecd8', ground: '#6f9a5e', dark: 0 },
  { t: 0.55, top: '#3d86d6', mid: '#87bfe8', low: '#e2f0da', ground: '#74a262', dark: 0 },
  { t: 0.7, top: '#5a6fb8', mid: '#e88a5a', low: '#ffc98a', ground: '#7a8a58', dark: 0.08 },
  { t: 0.8, top: '#2c3468', mid: '#8a4f72', low: '#e87a52', ground: '#44543e', dark: 0.3 },
  { t: 1.0, top: '#101a38', mid: '#24365e', low: '#3c4a72', ground: '#2e4638', dark: 0.42 },
];
function hexRgb(h) { return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]; }
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`;
}
function palette() {
  const t = S.dayT;
  for (let i = 0; i + 1 < SKY.length; i++)
    if (t >= SKY[i].t && t <= SKY[i + 1].t) {
      const f = (t - SKY[i].t) / (SKY[i + 1].t - SKY[i].t);
      const out = { dark: SKY[i].dark + (SKY[i + 1].dark - SKY[i].dark) * f };
      for (const k of ['top', 'mid', 'low', 'ground']) out[k] = mix(SKY[i][k], SKY[i + 1][k], f);
      return out;
    }
  return SKY[0];
}
const isDusk = () => S.dayT > 0.66 || S.dayT < 0.3;

// ---- perspective projector ----
let camX, camY, camH, fwdX, fwdY, rightX, rightY, focal, horizon;
function setupCamera() {
  const focus = S.driving ? S.buggy : S.player;
  fwdX = Math.cos(S.cam.yaw); fwdY = Math.sin(S.cam.yaw);
  rightX = -fwdY; rightY = fwdX;
  camX = focus.x - fwdX * S.cam.dist;
  camY = focus.y - fwdY * S.cam.dist;
  camH = 118 + S.cam.pitch * 145 + (S.gliding ? S.player.z * 0.82 : 0);
  focal = H * 1.02;
  horizon = H * (0.45 - S.cam.pitch * 0.19);
}
function project(x, y, z = 0) {
  const rx = x - camX, ry = y - camY;
  const depth = rx * fwdX + ry * fwdY;
  if (depth < 24) return null;
  const side = rx * rightX + ry * rightY;
  return { x: W / 2 + (side / depth) * focal, y: horizon + ((camH - z) / depth) * focal, s: focal / depth, depth };
}
function poly(points, fill, stroke = null) {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}
function groundQuad(x1, y1, x2, y2, x3, y3, x4, y4, fill) {
  const pts = [project(x1, y1), project(x2, y2), project(x3, y3), project(x4, y4)];
  if (pts.some((p) => !p)) return;
  poly(pts, fill);
}
function shade(colour, f) {
  if (colour[0] !== '#') return colour;
  const [r, g, b] = hexRgb(colour);
  return `rgb(${Math.min(255, r * f) | 0},${Math.min(255, g * f) | 0},${Math.min(255, b * f) | 0})`;
}

// ---- sky, sun, mountains, clouds ----
function drawSky(pal) {
  const grad = ctx.createLinearGradient(0, 0, 0, horizon + 60);
  grad.addColorStop(0, pal.top); grad.addColorStop(0.62, pal.mid); grad.addColorStop(1, pal.low);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, horizon + 62);
  if (pal.dark > 0.18) { // stars fade in at night
    ctx.fillStyle = `rgba(255,255,240,${(pal.dark - 0.15) * 1.6})`;
    for (let i = 0; i < 90; i++) {
      const sx = ((i * 173.3 - S.cam.yaw * 260) % W + W) % W;
      const sy = (i * 97.7) % Math.max(60, horizon * 0.8);
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  // Sun arcs east to west; the moon takes the night shift.
  const sunA = ((S.dayT - 0.25) / 0.5) * Math.PI;
  if (S.dayT > 0.2 && S.dayT < 0.82) {
    const sx = W * 0.5 + Math.cos(sunA) * W * 0.42 - Math.sin(S.cam.yaw) * 120;
    const sy = horizon - Math.sin(sunA) * H * 0.42;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
    glow.addColorStop(0, 'rgba(255,236,170,0.95)');
    glow.addColorStop(0.25, 'rgba(255,190,90,0.55)');
    glow.addColorStop(1, 'rgba(255,160,70,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(sx, sy, 26, 0, 6.29); ctx.fill();
  } else {
    const mx = W * 0.72 - Math.sin(S.cam.yaw) * 120, my = H * 0.16;
    ctx.fillStyle = '#eef2ff';
    ctx.beginPath(); ctx.arc(mx, my, 21, 0, 6.29); ctx.fill();
    ctx.fillStyle = pal.top;
    ctx.beginPath(); ctx.arc(mx + 9, my - 5, 17, 0, 6.29); ctx.fill();
  }
  // Clouds drift slowly, tinted by the hour.
  ctx.fillStyle = S.dayT > 0.66 && S.dayT < 0.84 ? 'rgba(255,190,150,0.55)' : 'rgba(255,255,255,0.62)';
  for (let i = 0; i < 9; i++) {
    const cx = (((i * 331 + S.time * 7 - S.cam.yaw * 420) % (W + 420)) + W + 420) % (W + 420) - 210;
    const cy = 36 + (i * 53) % Math.max(70, horizon * 0.55);
    const cw = 62 + (i % 4) * 24;
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.34, 0.08, 0.24], [0.34, 0.08, 0.26], [0.1, -0.12, 0.24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * cw, cy + oy * cw, r * cw, r * cw * 0.52, 0, 0, 6.29);
      ctx.fill();
    }
  }
  // Two mountain ridges ring the vale; white snow caps on the far peaks.
  for (const [base, amp, colour, snow] of [[horizon + 24, 132, '#6d84a8', true], [horizon + 46, 78, '#55755f', false]]) {
    const peaks = [];
    ctx.beginPath();
    ctx.moveTo(0, base);
    for (let x = 0; x <= W; x += 22) {
      const a = S.cam.yaw + (x / W - 0.5) * 1.5;
      const peak = Math.abs(Math.sin(a * 7.3)) * 0.72 + Math.abs(Math.sin(a * 17.7 + 2)) * 0.28;
      const y = base - peak * amp;
      ctx.lineTo(x, y);
      if (snow && peak > 0.78) peaks.push([x, y, peak]);
    }
    ctx.lineTo(W, base); ctx.closePath();
    ctx.fillStyle = colour; ctx.fill();
    ctx.fillStyle = 'rgba(248,250,255,0.92)';
    for (const [x, y, peak] of peaks) {
      const wCap = 10 + peak * 12;
      poly([{ x: x - wCap, y: y + wCap * 0.95 }, { x, y }, { x: x + wCap, y: y + wCap * 0.95 },
        { x: x + wCap * 0.4, y: y + wCap * 0.7 }, { x, y: y + wCap * 1.05 }, { x: x - wCap * 0.4, y: y + wCap * 0.7 }],
        'rgba(248,250,255,0.92)');
    }
  }
}

// ---- ground tiles, lake, roads ----
const FIELDS = [ // crop fields: striped rectangles between the roads
  { x: 300, y: 760, w: 520, d: 330, c: '#c9b458' }, { x: -760, y: 300, w: 460, d: 320, c: '#8fae4e' },
  { x: 620, y: -420, w: 480, d: 300, c: '#b7a04e' }, { x: -240, y: -1420, w: 620, d: 300, c: '#94b356' },
  { x: -1420, y: -240, w: 340, d: 520, c: '#a8b45c' },
];
const RIVER = [[-40, -470], [300, -640], [640, -820], [920, -980], [1150, -1050]];
function tileColour(x, y, checker) {
  const lakeD = Math.hypot((x + 300) / 1.25, y + 420);
  if (lakeD < 300) return checker ? '#6faec6' : '#79b8ce';
  if (lakeD < 348) return '#dcc691'; // sandy shore
  if (x < -1520 && y > 620) return checker ? '#5f9db8' : '#68a8c2'; // Emberport sea
  if (x < -1580 && y > 560) return '#dcc691';
  for (const d of DISTRICTS) {
    if (d.id === 'lake') continue;
    if (Math.hypot(x - d.x, y - d.y) < d.r) return checker ? shade(d.ground, 0.97) : d.ground;
  }
  // Meadow with a whisper of variation, never a checkerboard.
  const n = Math.sin(x * 0.011 + y * 0.017) * 0.5 + Math.sin(x * 0.003 - y * 0.006) * 0.5;
  return n > 0.25 ? '#76a464' : n < -0.35 ? '#6b975c' : '#71a060';
}
function drawGround(pal) {
  ctx.fillStyle = pal.ground;
  ctx.fillRect(0, horizon + 30, W, H - horizon);
  const focus = S.driving ? S.buggy : S.player;
  const T = 150, R = 2300;
  const tiles = [];
  const x0 = Math.floor((focus.x - R) / T) * T, y0 = Math.floor((focus.y - R) / T) * T;
  for (let x = x0; x < focus.x + R; x += T)
    for (let y = y0; y < focus.y + R; y += T) {
      const cx = x + T / 2, cy = y + T / 2;
      const depth = (cx - camX) * fwdX + (cy - camY) * fwdY;
      if (depth < -80 || depth > 3300) continue;
      if (Math.hypot(cx, cy) > 2450) continue;
      tiles.push({ x, y, depth });
    }
  tiles.sort((a, b) => b.depth - a.depth);
  for (const t of tiles) {
    const checker = ((t.x / T + t.y / T) & 1) === 0;
    groundQuad(t.x, t.y, t.x + T, t.y, t.x + T, t.y + T, t.x, t.y + T, tileColour(t.x + 75, t.y + 75, checker));
  }
  // Crop fields with furrow stripes, then the river to Crystal Hollow.
  for (const f of FIELDS) {
    groundQuad(f.x, f.y, f.x + f.w, f.y, f.x + f.w, f.y + f.d, f.x, f.y + f.d, f.c);
    for (let i = 1; i < 7; i++) {
      const fx = f.x + (f.w / 7) * i;
      groundQuad(fx - 7, f.y, fx + 7, f.y, fx + 7, f.y + f.d, fx - 7, f.y + f.d, 'rgba(90,80,40,0.18)');
    }
  }
  for (let i = 0; i + 1 < RIVER.length; i++) {
    const [ax, ay] = RIVER[i], [bx, by] = RIVER[i + 1];
    const len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len / 80);
    const nx = (-(by - ay) / len), ny = ((bx - ax) / len);
    for (let st = 0; st < steps; st++) {
      const t1 = st / steps, t2 = (st + 1) / steps;
      const px1 = ax + (bx - ax) * t1, py1 = ay + (by - ay) * t1;
      const px2 = ax + (bx - ax) * t2, py2 = ay + (by - ay) * t2;
      groundQuad(px1 + nx * 34, py1 + ny * 34, px2 + nx * 34, py2 + ny * 34,
        px2 - nx * 34, py2 - ny * 34, px1 - nx * 34, py1 - ny * 34, '#6faec6');
      if (st % 2 === 0)
        groundQuad(px1 + nx * 5, py1 + ny * 5, px2 + nx * 5, py2 + ny * 5,
          px2 - nx * 5, py2 - ny * 5, px1 - nx * 5, py1 - ny * 5, 'rgba(230,248,255,0.65)');
    }
  }
  // Roads: subdivided ribbons with pale edges and a dashed centre line.
  for (const road of ROADS)
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len / 95);
      const nx = (-(by - ay) / len), ny = ((bx - ax) / len);
      for (let s = 0; s < steps; s++) {
        const t1 = s / steps, t2 = (s + 1) / steps;
        const px1 = ax + (bx - ax) * t1, py1 = ay + (by - ay) * t1;
        const px2 = ax + (bx - ax) * t2, py2 = ay + (by - ay) * t2;
        groundQuad(px1 + nx * 40, py1 + ny * 40, px2 + nx * 40, py2 + ny * 40,
          px2 - nx * 40, py2 - ny * 40, px1 - nx * 40, py1 - ny * 40, '#a5855c');
        if (s % 2 === 0)
          groundQuad(px1 + nx * 4, py1 + ny * 4, px2 + nx * 4, py2 + ny * 4,
            px2 - nx * 4, py2 - ny * 4, px1 - nx * 4, py1 - ny * 4, '#e8d9ae');
      }
    }
  // District plazas: pale stone discs at each heart.
  for (const d of DISTRICTS) {
    if (d.id === 'lake') continue;
    const pts = [];
    let ok = true;
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * 6.283;
      const p = project(d.x + Math.cos(a) * 105, d.y + Math.sin(a) * 105);
      if (!p) { ok = false; break; }
      pts.push(p);
    }
    if (ok) poly(pts, 'rgba(232,217,174,0.85)');
  }
}

// ---- boxes and scenery ----
function drawBox(o, wall, roof, roofH = 0) {
  const hw = o.w / 2, hd = o.d / 2;
  const corners = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];
  const base = corners.map(([dx, dy]) => project(o.x + dx, o.y + dy, 0));
  const top = corners.map(([dx, dy]) => project(o.x + dx, o.y + dy, o.h));
  if (base.some((p) => !p) || top.some((p) => !p)) return null;
  const faces = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    faces.push({ pts: [base[i], base[j], top[j], top[i]], depth: (base[i].depth + base[j].depth) / 2, side: i });
  }
  faces.sort((a, b) => b.depth - a.depth);
  for (const f of faces.slice(0, 2)) // the two faces turned toward camera
    poly(f.pts, shade(wall, f.side === 2 ? 1 : f.side === 1 ? 0.82 : 0.68));
  if (roofH > 0) {
    const ridge1 = project(o.x - hw * 1.06, o.y, o.h + roofH);
    const ridge2 = project(o.x + hw * 1.06, o.y, o.h + roofH);
    const eave = corners.map(([dx, dy]) => project(o.x + dx * 1.1, o.y + dy * 1.12, o.h));
    if (ridge1 && ridge2 && eave.every(Boolean)) {
      poly([eave[3], eave[2], ridge2, ridge1], shade(roof, 1.05));
      poly([eave[1], eave[0], ridge1, ridge2], shade(roof, 0.78));
      poly([eave[2], eave[1], ridge2], shade(roof, 0.9));
      poly([eave[0], eave[3], ridge1], shade(roof, 0.9));
    }
  } else {
    const eave = corners.map(([dx, dy]) => project(o.x + dx * 1.08, o.y + dy * 1.08, o.h + 4));
    if (eave.every(Boolean)) poly(eave, roof);
  }
  return { base, top };
}

function drawWindows(o) {
  // Lit windows on the south face, glowing harder at dusk.
  const cols = Math.max(2, Math.floor(o.w / 30)), rows = Math.max(1, Math.floor(o.h / 52));
  for (let c = 0; c < cols; c++)
    for (let r = 0; r < rows; r++) {
      if (((o.seed + c * 7 + r * 13) % 5) < 1.6) continue;
      const wx = o.x - o.w / 2 + (c + 0.5) * (o.w / cols);
      const wz = 26 + r * 48;
      const p = project(wx, o.y + o.d / 2 + 1, wz);
      if (!p || p.depth > 1500) continue;
      const s = Math.max(2, 13 * p.s);
      ctx.fillStyle = isDusk() ? 'rgba(255,196,92,0.95)' : 'rgba(120,160,190,0.85)';
      ctx.fillRect(p.x - s / 2, p.y - s * 0.7, s, s * 1.4);
    }
  const door = project(o.x, o.y + o.d / 2 + 1, 0);
  if (door && door.depth < 1300) {
    ctx.fillStyle = '#6b4a2f';
    ctx.fillRect(door.x - 9 * door.s, door.y - 42 * door.s, 18 * door.s, 42 * door.s);
  }
}

function shadow(x, y, rx) {
  const p = project(x, y, 1);
  if (!p) return;
  ctx.fillStyle = 'rgba(30,45,30,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, rx * p.s, rx * p.s * 0.32, 0, 0, 6.29);
  ctx.fill();
}

function drawObject(o) {
  const p = project(o.x, o.y, 0);
  if (!p || p.depth > 2400) return;
  const s = p.s;
  switch (o.kind) {
    case 'house': case 'stall': case 'cabin': {
      shadow(o.x, o.y, o.w * 0.62);
      drawBox(o, o.wall, o.roof, o.h * 0.42);
      drawWindows(o);
      if (o.kind === 'stall') { // striped awning + hanging lanterns
        const a1 = project(o.x - o.w * 0.62, o.y + o.d * 0.72, o.h * 0.78);
        const a2 = project(o.x + o.w * 0.62, o.y + o.d * 0.72, o.h * 0.78);
        if (a1 && a2) {
          ctx.strokeStyle = o.roof; ctx.lineWidth = Math.max(2, 9 * s);
          ctx.beginPath(); ctx.moveTo(a1.x, a1.y); ctx.lineTo(a2.x, a2.y); ctx.stroke();
          for (let i = 0; i <= 4; i++) {
            const lx = a1.x + (a2.x - a1.x) * (i / 4);
            ctx.fillStyle = isDusk() ? '#ffb84e' : '#e87a52';
            ctx.beginPath(); ctx.arc(lx, a1.y + 8 * s, Math.max(1.6, 5 * s), 0, 6.29); ctx.fill();
          }
        }
      }
      break;
    }
    case 'tree': case 'pine': {
      shadow(o.x, o.y, 34);
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.5, 9 * s);
      const trunkTop = project(o.x, o.y, o.h * 0.42);
      if (!trunkTop) break;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(trunkTop.x, trunkTop.y); ctx.stroke();
      if (o.kind === 'pine') {
        for (let i = 0; i < 3; i++) {
          const zBase = o.h * (0.3 + i * 0.24), half = (46 - i * 11) * s;
          const apex = project(o.x, o.y, zBase + o.h * 0.34);
          const bl = project(o.x, o.y, zBase);
          if (!apex || !bl) continue;
          poly([{ x: bl.x - half, y: bl.y }, { x: bl.x + half, y: bl.y }, apex], ['#2f5d3e', '#386b47', '#427a50'][i]);
        }
      } else {
        const greens = ['#4d7d3a', '#5c8f45', '#6da354'];
        for (let i = 0; i < 4; i++) {
          const c = project(o.x + Math.sin(o.seed + i * 1.7) * 24, o.y, o.h * (0.62 + (i % 2) * 0.2));
          if (!c) continue;
          ctx.fillStyle = greens[i % 3];
          ctx.beginPath(); ctx.arc(c.x, c.y, Math.max(3, (34 - i * 4) * s), 0, 6.29); ctx.fill();
        }
      }
      break;
    }
    case 'crystal': {
      shadow(o.x, o.y, 30);
      const hue = 185 + (o.seed % 60);
      const tip = project(o.x, o.y, o.h);
      const l = project(o.x - o.w / 2, o.y, o.h * 0.25);
      const r = project(o.x + o.w / 2, o.y, o.h * 0.25);
      const mid = project(o.x, o.y, o.h * 0.45);
      if (tip && l && r && mid) {
        poly([l, tip, mid], `hsla(${hue},80%,72%,0.92)`);
        poly([mid, tip, r], `hsla(${hue + 30},75%,60%,0.92)`);
        poly([l, mid, p], `hsla(${hue},70%,52%,0.9)`);
        poly([mid, r, p], `hsla(${hue + 30},65%,44%,0.9)`);
        if (isDusk()) {
          const g = ctx.createRadialGradient(mid.x, mid.y, 2, mid.x, mid.y, 46 * s);
          g.addColorStop(0, `hsla(${hue},90%,80%,0.5)`); g.addColorStop(1, 'hsla(200,90%,80%,0)');
          ctx.fillStyle = g; ctx.fillRect(mid.x - 50 * s, mid.y - 50 * s, 100 * s, 100 * s);
        }
      }
      break;
    }
    case 'pillar': case 'rock': {
      shadow(o.x, o.y, o.w * 0.6);
      if (o.kind === 'pillar') {
        drawBox(o, '#d8c9a3', '#c4b28a');
        const cap = project(o.x, o.y, o.h + 8);
        if (cap) { ctx.fillStyle = '#e2d4ae'; ctx.fillRect(cap.x - o.w * 0.62 * s, cap.y, o.w * 1.24 * s, 9 * s); }
      } else {
        const peak = project(o.x, o.y, o.h);
        if (peak) {
          poly([{ x: p.x - o.w * 0.55 * s, y: p.y }, { x: p.x + o.w * 0.55 * s, y: p.y }, peak], '#8d9299');
          poly([{ x: p.x, y: p.y }, { x: p.x + o.w * 0.55 * s, y: p.y }, peak], '#767c84');
        }
      }
      break;
    }
    case 'spire': case 'tower': case 'lighthouse': {
      shadow(o.x, o.y, o.w * 0.7);
      const topW = o.w * (o.kind === 'spire' ? 0.34 : 0.62);
      const bl = project(o.x - o.w / 2, o.y + o.d / 2, 0), br = project(o.x + o.w / 2, o.y + o.d / 2, 0);
      const tl = project(o.x - topW / 2, o.y + o.d / 4, o.h), tr = project(o.x + topW / 2, o.y + o.d / 4, o.h);
      if (bl && br && tl && tr) {
        const body = o.kind === 'spire' ? '#e3cf9e' : o.kind === 'tower' ? '#9a7a52' : '#f2ead8';
        poly([bl, br, tr, tl], body);
        const sideB = project(o.x + o.w / 2, o.y - o.d / 2, 0), sideT = project(o.x + topW / 2, o.y - o.d / 4, o.h);
        if (sideB && sideT) poly([br, sideB, sideT, tr], shade(body, 0.78));
        if (o.kind === 'lighthouse') {
          for (let i = 1; i < 4; i++) {
            const z = (o.h / 4) * i, wAt = o.w / 2 - (o.w - topW) / 2 * (z / o.h);
            const l1 = project(o.x - wAt, o.y + o.d / 2 - (o.d / 4) * (z / o.h), z);
            const r1 = project(o.x + wAt, o.y + o.d / 2 - (o.d / 4) * (z / o.h), z);
            if (l1 && r1) { ctx.strokeStyle = '#c94f4f'; ctx.lineWidth = Math.max(2, 22 * s); ctx.beginPath(); ctx.moveTo(l1.x, l1.y); ctx.lineTo(r1.x, r1.y); ctx.stroke(); }
          }
          const lamp = project(o.x, o.y, o.h + 26);
          if (lamp) {
            ctx.fillStyle = isDusk() ? '#ffe9a3' : '#cfd8dc';
            ctx.beginPath(); ctx.arc(lamp.x, lamp.y, Math.max(3, 17 * s), 0, 6.29); ctx.fill();
            ctx.fillStyle = '#8c4a3c';
            poly([{ x: lamp.x - 24 * s, y: lamp.y - 12 * s }, { x: lamp.x + 24 * s, y: lamp.y - 12 * s }, { x: lamp.x, y: lamp.y - 44 * s }], '#8c4a3c');
            if (isDusk()) { // rotating beam
              const a = S.time * 0.7;
              ctx.fillStyle = 'rgba(255,233,163,0.16)';
              poly([lamp, { x: lamp.x + Math.cos(a) * 340 * s, y: lamp.y + Math.sin(a) * 60 * s - 26 * s },
                { x: lamp.x + Math.cos(a) * 340 * s, y: lamp.y + Math.sin(a) * 60 * s + 26 * s }], 'rgba(255,233,163,0.16)');
            }
          }
        } else {
          const orb = project(o.x, o.y, o.h + (o.kind === 'spire' ? 44 : 30));
          if (orb) {
            const lit = o.kind === 'spire' && (S.won || S.quest >= 5);
            const g = ctx.createRadialGradient(orb.x, orb.y, 2, orb.x, orb.y, (lit ? 90 : 44) * s);
            g.addColorStop(0, lit ? 'rgba(255,220,120,0.95)' : 'rgba(255,200,110,0.55)');
            g.addColorStop(1, 'rgba(255,180,80,0)');
            ctx.fillStyle = g; ctx.fillRect(orb.x - 95 * s, orb.y - 95 * s, 190 * s, 190 * s);
            ctx.fillStyle = lit ? '#ffe9a3' : '#f2c14e';
            ctx.beginPath(); ctx.arc(orb.x, orb.y, Math.max(3, 15 * s), 0, 6.29); ctx.fill();
            if (o.kind === 'tower') poly([{ x: orb.x - 40 * s, y: orb.y + 16 * s }, { x: orb.x + 40 * s, y: orb.y + 16 * s }, { x: orb.x, y: orb.y - 34 * s }], '#5d7a4a');
          }
        }
      }
      if (o.label && p.depth < 1450) label(o.x, o.y, o.h + 96, o.label);
      break;
    }
    case 'arch': {
      for (const side of [-1, 1]) {
        const px = o.x + side * o.w / 2;
        drawBox({ x: px, y: o.y, w: 30, d: 30, h: o.h }, '#cbb28a', '#a5855c');
      }
      const l = project(o.x - o.w / 2, o.y, o.h), r = project(o.x + o.w / 2, o.y, o.h);
      const l2 = project(o.x - o.w / 2, o.y, o.h + 34), r2 = project(o.x + o.w / 2, o.y, o.h + 34);
      if (l && r && l2 && r2) poly([l, r, r2, l2], '#b5523c');
      if (o.label) label(o.x, o.y, o.h + 66, o.label);
      break;
    }
    case 'fountain': {
      ctx.fillStyle = '#b8c4c9';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 52 * s, 17 * s, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#7fbcd2';
      ctx.beginPath(); ctx.ellipse(p.x, p.y - 3 * s, 44 * s, 13 * s, 0, 0, 6.29); ctx.fill();
      const top = project(o.x, o.y, o.h);
      if (top) {
        ctx.strokeStyle = 'rgba(190,230,245,0.9)'; ctx.lineWidth = Math.max(1.4, 3.4 * s);
        for (const dir of [-1, 0, 1]) {
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.quadraticCurveTo(top.x + dir * 26 * s, top.y - 16 * s, top.x + dir * 40 * s, p.y - 4 * s);
          ctx.stroke();
        }
        ctx.fillStyle = '#9fb2ba';
        ctx.fillRect(top.x - 5 * s, top.y, 10 * s, o.h * s);
      }
      break;
    }
    case 'boat': {
      const hull = [project(o.x - o.w / 2, o.y, 8), project(o.x + o.w / 2, o.y, 8), project(o.x + o.w / 3, o.y, 30), project(o.x - o.w / 3, o.y, 30)];
      if (hull.every(Boolean)) poly(hull, o.hue);
      const mast = project(o.x, o.y, o.h + 66), base = project(o.x, o.y, 26);
      const sailTip = project(o.x + o.w * 0.34, o.y, 30);
      if (mast && base && sailTip) {
        poly([mast, base, sailTip], '#f6ecd8');
        ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.4, 4 * s);
        ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(mast.x, mast.y); ctx.stroke();
      }
      break;
    }
    case 'dock': {
      groundQuad(o.x - o.w / 2, o.y - o.d / 2, o.x + o.w / 2, o.y - o.d / 2, o.x + o.w / 2, o.y + o.d / 2, o.x - o.w / 2, o.y + o.d / 2, '#9a7a52');
      break;
    }
    case 'windmill': {
      shadow(o.x, o.y, o.w * 0.7);
      const bl = project(o.x - o.w / 2, o.y + o.d / 2, 0), br = project(o.x + o.w / 2, o.y + o.d / 2, 0);
      const tl = project(o.x - 18, o.y + 16, o.h), tr = project(o.x + 18, o.y + 16, o.h);
      const apex = project(o.x, o.y, o.h + 52);
      if (bl && br && tl && tr && apex) {
        poly([bl, br, tr, tl], '#e8d9b8');
        poly([tl, tr, apex], '#b5523c');
      }
      const hub = project(o.x, o.y + 30, o.h - 26);
      if (hub) {
        ctx.strokeStyle = '#f6ecd8'; ctx.lineWidth = Math.max(2, 10 * s); ctx.lineCap = 'round';
        for (let i = 0; i < 4; i++) {
          const a = S.time * 0.9 + (i * Math.PI) / 2 + o.seed;
          ctx.beginPath(); ctx.moveTo(hub.x, hub.y);
          ctx.lineTo(hub.x + Math.cos(a) * 86 * s, hub.y + Math.sin(a) * 86 * s); ctx.stroke();
        }
        ctx.fillStyle = '#8c4a3c';
        ctx.beginPath(); ctx.arc(hub.x, hub.y, Math.max(2.5, 9 * s), 0, 6.29); ctx.fill();
      }
      break;
    }
    case 'skydock': {
      shadow(o.x, o.y, o.w * 0.7);
      drawBox(o, '#a5855c', '#8c6a42');
      const deck = project(o.x, o.y, o.h + 6);
      if (deck) {
        ctx.fillStyle = '#c96f3b';
        ctx.beginPath(); ctx.ellipse(deck.x, deck.y, 62 * s, 17 * s, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#ffe9b8'; ctx.lineWidth = Math.max(1.6, 4 * s);
        ctx.beginPath(); ctx.ellipse(deck.x, deck.y, 40 * s, 11 * s, 0, 0, 6.29); ctx.stroke();
      }
      if (o.label && p.depth < 780) label(o.x, o.y, o.h + 74, o.label);
      break;
    }
    case 'mountain': {
      const peak = project(o.x, o.y, o.h);
      if (!peak) break;
      const hw = o.w * 0.62 * s;
      poly([{ x: p.x - hw, y: p.y }, { x: p.x, y: p.y }, peak], '#7d8aa0');
      poly([{ x: p.x, y: p.y }, { x: p.x + hw, y: p.y }, peak], '#66758c');
      const capY = peak.y + o.h * 0.24 * s, capW = hw * 0.26;
      poly([{ x: peak.x - capW, y: capY }, peak, { x: peak.x + capW, y: capY },
        { x: peak.x + capW * 0.4, y: capY - 8 * s }, { x: peak.x, y: capY + 6 * s },
        { x: peak.x - capW * 0.4, y: capY - 8 * s }], '#f4f8ff');
      break;
    }
    case 'signpost': {
      const top = project(o.x, o.y, o.h);
      if (!top) break;
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.6, 6 * s); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      for (const [dy, dir, col] of [[0, 1, '#c96f3b'], [22, -1, '#4f7d8c']]) {
        const bx = top.x, by = top.y + dy * s;
        poly([{ x: bx, y: by }, { x: bx + dir * 54 * s, y: by + 7 * s },
          { x: bx + dir * 66 * s, y: by + 13 * s }, { x: bx + dir * 54 * s, y: by + 20 * s },
          { x: bx, y: by + 20 * s }], col);
      }
      if (o.label && p.depth < 620) label(o.x, o.y, o.h + 42, o.label);
      break;
    }
    case 'upgradestall': {
      shadow(o.x, o.y, o.w * 0.66);
      drawBox(o, '#f2e3c2', '#7a4a8c', o.h * 0.34);
      const a1 = project(o.x - o.w * 0.66, o.y + o.d * 0.74, o.h * 0.86);
      const a2 = project(o.x + o.w * 0.66, o.y + o.d * 0.74, o.h * 0.86);
      if (a1 && a2) { // striped awning, gold lanterns, gear sign
        for (let i = 0; i < 6; i++) {
          const x1 = a1.x + (a2.x - a1.x) * (i / 6), x2 = a1.x + (a2.x - a1.x) * ((i + 1) / 6);
          ctx.fillStyle = i % 2 ? '#f6ecd8' : '#7a4a8c';
          ctx.fillRect(x1, a1.y - 4 * s, x2 - x1, 13 * s);
        }
        ctx.fillStyle = '#ffb84e';
        for (let i = 0; i <= 4; i++) {
          ctx.beginPath(); ctx.arc(a1.x + (a2.x - a1.x) * (i / 4), a1.y + 13 * s, Math.max(1.6, 5 * s), 0, 6.29); ctx.fill();
        }
      }
      if (o.label && p.depth < 900) label(o.x, o.y, o.h + 64, '⚙ UPGRADES · E');
      break;
    }
    case 'jetty': {
      groundQuad(o.x - o.w / 2, o.y - o.d / 2, o.x + o.w / 2, o.y - o.d / 2,
        o.x + o.w / 2, o.y + o.d / 2, o.x - o.w / 2, o.y + o.d / 2, '#9a7a52');
      for (const dz of [-46, 0, 46]) {
        const post = project(o.x - o.w / 2, o.y + dz, 34);
        const base = project(o.x - o.w / 2, o.y + dz, 0);
        if (post && base) {
          ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.4, 5 * s);
          ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(post.x, post.y); ctx.stroke();
        }
      }
      if (o.label && p.depth < 640) label(o.x, o.y - 30, 92, o.label);
      break;
    }
    case 'flowers': {
      const cols = ['#e87aa1', '#f2c14e', '#ffffff', '#c94f6d'];
      for (let i = 0; i < 9; i++) {
        const q = project(o.x + Math.sin(o.seed * 3 + i * 2.4) * 30, o.y + Math.cos(o.seed + i * 1.9) * 20, 8);
        if (!q) continue;
        ctx.fillStyle = cols[i % 4];
        ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(1.4, 4.4 * s), 0, 6.29); ctx.fill();
      }
      break;
    }
  }
}

function label(x, y, z, text) {
  const p = project(x, y, z);
  if (!p || p.depth > 1350) return;
  const size = Math.max(11, Math.min(23, 30 * p.s));
  ctx.font = `700 ${size}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(40,30,18,0.55)';
  const w = ctx.measureText(text).width + 18;
  ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - size * 0.85, w, size * 1.35, 8); ctx.fill();
  ctx.fillStyle = '#ffe9b8';
  ctx.fillText(text, p.x, p.y + size * 0.22);
}

// ---- characters, deer, buggies ----
function drawPerson(x, y, z, angle, coat, hat, phase, moving, name, isPlayer) {
  const p = project(x, y, z);
  if (!p) return;
  const s = p.s, h = 72 * s;
  shadow(x, y, 20);
  const swing = (isPlayer && S.gliding) ? 0 : moving ? Math.sin(phase) * 13 * s : 0;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a3a52'; ctx.lineWidth = Math.max(2, 7.5 * s);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - h * 0.42); ctx.lineTo(p.x - 7 * s + swing, p.y);
  ctx.moveTo(p.x, p.y - h * 0.42); ctx.lineTo(p.x + 7 * s - swing, p.y);
  ctx.stroke();
  // Coat body with a belt, arms swinging against the legs.
  poly([
    { x: p.x - 13 * s, y: p.y - h * 0.36 }, { x: p.x + 13 * s, y: p.y - h * 0.36 },
    { x: p.x + 10 * s, y: p.y - h * 0.78 }, { x: p.x - 10 * s, y: p.y - h * 0.78 },
  ], coat);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(p.x - 12 * s, p.y - h * 0.52, 24 * s, 5 * s);
  ctx.strokeStyle = shade(coat, 0.85); ctx.lineWidth = Math.max(2, 6.5 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - 10 * s, p.y - h * 0.74); ctx.lineTo(p.x - 16 * s - swing * 0.8, p.y - h * 0.44);
  ctx.moveTo(p.x + 10 * s, p.y - h * 0.74); ctx.lineTo(p.x + 16 * s + swing * 0.8, p.y - h * 0.44);
  ctx.stroke();
  // Facing the camera? Then show a face and coat front; else the backpack.
  const facing = Math.cos(angle - (S.cam.yaw + Math.PI));
  if (facing > 0.18) {
    ctx.strokeStyle = 'rgba(255,246,224,0.85)'; ctx.lineWidth = Math.max(1.2, 2.6 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y - h * 0.78); ctx.lineTo(p.x, p.y - h * 0.4); ctx.stroke();
    ctx.fillStyle = '#ffd94e';
    ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.66, Math.max(1.4, 3 * s), 0, 6.29); ctx.fill();
  }
  if (isPlayer) { // scarf + backpack mark the traveller
    const flut = Math.sin(S.time * 7) * 4 * s;
    poly([{ x: p.x - 7 * s, y: p.y - h * 0.82 }, { x: p.x + 7 * s, y: p.y - h * 0.82 },
      { x: p.x + 3 * s, y: p.y - h * 0.7 }, { x: p.x - 15 * s, y: p.y - h * 0.6 + flut }], '#e86a2b');
    if (facing <= 0.18) {
      ctx.fillStyle = '#a8642f';
      ctx.beginPath(); ctx.roundRect(p.x - 9 * s, p.y - h * 0.74, 18 * s, 19 * s, 4 * s); ctx.fill();
      ctx.fillStyle = '#ffd94e';
      ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.64, Math.max(1.4, 3.4 * s), 0, 6.29); ctx.fill();
    }
  }
  if (isPlayer && S.gliding) { // the Emberwing: scalloped feather sail
    const flap = Math.sin(S.time * 5) * 5 * s;
    const cy = p.y - h * 1.24;
    for (const dir of [-1, 1]) {
      // Sail surface: leading edge arcs to the tip, trailing edge scallops.
      const pts = [{ x: p.x, y: cy - 10 * s }];
      for (let i = 1; i <= 4; i++)
        pts.push({ x: p.x + dir * i * 27 * s, y: cy - (10 - i * 2.2) * s + (i > 2 ? flap * (i - 2) * 0.6 : 0) });
      for (let i = 4; i >= 1; i--)
        pts.push({ x: p.x + dir * (i * 27 - 13) * s, y: cy + (16 - i * 1.5) * s + (i > 2 ? flap * (i - 2) * 0.6 : 0) });
      pts.push({ x: p.x, y: cy + 15 * s });
      poly(pts, dir < 0 ? '#f28a3c' : '#e86a2b');
      // Feather ribs fanning from the heart to the trailing edge.
      ctx.strokeStyle = 'rgba(140,74,27,0.75)'; ctx.lineWidth = Math.max(1.2, 2.4 * s); ctx.lineCap = 'round';
      for (let i = 1; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(p.x, cy - 8 * s);
        ctx.quadraticCurveTo(p.x + dir * i * 15 * s, cy + 2 * s,
          p.x + dir * (i * 27 - 8) * s, cy + (15 - i * 1.5) * s + (i > 2 ? flap * (i - 2) * 0.6 : 0));
        ctx.stroke();
      }
      // Spar along the leading edge.
      ctx.strokeStyle = '#8c4a1b'; ctx.lineWidth = Math.max(1.8, 4 * s);
      ctx.beginPath();
      ctx.moveTo(p.x, cy - 10 * s);
      ctx.quadraticCurveTo(p.x + dir * 58 * s, cy - 12 * s, p.x + dir * 108 * s, cy - 1 * s + flap);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd94e'; // ember crest at the wing's heart
    ctx.beginPath(); ctx.arc(p.x, cy - 9 * s, Math.max(2, 5.5 * s), 0, 6.29); ctx.fill();
    // Harness lines down to the traveller's shoulders.
    ctx.strokeStyle = 'rgba(90,58,32,0.8)'; ctx.lineWidth = Math.max(1.2, 2.6 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - 30 * s, cy + 12 * s); ctx.lineTo(p.x - 9 * s, p.y - h * 0.78);
    ctx.moveTo(p.x + 30 * s, cy + 12 * s); ctx.lineTo(p.x + 9 * s, p.y - h * 0.78);
    ctx.stroke();
  }
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.9, 10.5 * s, 0, 6.29); ctx.fill();
  if (facing > 0.18) { // eyes and a grin when turned to camera
    ctx.fillStyle = '#3a2c22';
    ctx.beginPath(); ctx.arc(p.x - 3.6 * s, p.y - h * 0.905, Math.max(0.9, 1.5 * s), 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + 3.6 * s, p.y - h * 0.905, Math.max(0.9, 1.5 * s), 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#3a2c22'; ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath(); ctx.arc(p.x, p.y - h * 0.875, 3.6 * s, 0.25, Math.PI - 0.25); ctx.stroke();
  }
  ctx.fillStyle = hat;
  ctx.beginPath(); ctx.ellipse(p.x, p.y - h * 0.97, 15 * s, 4.4 * s, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.roundRect(p.x - 8.5 * s, p.y - h * 1.13, 17 * s, 11 * s, 4 * s); ctx.fill();
  if (name && p.depth < 850) {
    ctx.font = `600 ${Math.max(10, Math.min(17, 15 * s))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,24,16,0.55)';
    const w = ctx.measureText(name).width + 12;
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - h * 1.34, w, Math.max(15, 20 * s), 7); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.fillText(name, p.x, p.y - h * 1.34 + Math.max(11, 15 * s));
  }
}

function drawBuggy(b, colour, withDriver) {
  const p = project(b.x, b.y, 0);
  if (!p) return;
  const s = p.s;
  shadow(b.x, b.y, 52);
  const ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  const corner = (along, side, z) => project(b.x + ca * along - sa * side, b.y + sa * along + ca * side, z);
  const body = [corner(-42, -24, 14), corner(42, -24, 14), corner(46, 24, 14), corner(-42, 24, 14)];
  const deck = [corner(-42, -24, 36), corner(42, -24, 36), corner(46, 24, 36), corner(-42, 24, 36)];
  if (body.every(Boolean) && deck.every(Boolean)) {
    poly([body[2], body[3], deck[3], deck[2]], shade(colour, 0.82)); // near side
    poly([body[1], body[2], deck[2], deck[1]], shade(colour, 0.66)); // nose
    poly(deck, shade(colour, 1.12));                                  // top deck
  }
  const cab = [corner(-26, -19, 36), corner(8, -19, 36), corner(8, 19, 36), corner(-26, 19, 36)];
  const cabTop = [corner(-22, -17, 66), corner(4, -17, 66), corner(4, 17, 66), corner(-22, 17, 66)];
  if (cab.every(Boolean) && cabTop.every(Boolean)) {
    poly([cab[2], cab[3], cabTop[3], cabTop[2]], 'rgba(150,205,230,0.75)');
    poly(cabTop, shade(colour, 0.95));
  }
  if (b === S.buggy && S.sailUp) { // Emberwind sail over the buggy
    const mastTop = corner(-16, 0, 150), mastBase = corner(-16, 0, 40);
    const sailTip = corner(38, 0, 52), sailMid = corner(6, 0, 96);
    if (mastTop && mastBase && sailTip && sailMid) {
      poly([mastTop, mastBase, sailTip], '#f6ecd8');
      poly([mastTop, sailTip, sailMid], '#e86a2b');
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.8, 4.5 * s);
      ctx.beginPath(); ctx.moveTo(mastBase.x, mastBase.y); ctx.lineTo(mastTop.x, mastTop.y); ctx.stroke();
    }
  }
  for (const [along, side] of [[30, -25], [30, 25], [-30, -25], [-30, 25]]) {
    const w = corner(along, side, 13);
    if (!w) continue;
    ctx.fillStyle = '#2c2c34';
    ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(2, 12.5 * s), 0, 6.29); ctx.fill();
    ctx.fillStyle = '#c9ccd4';
    ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(1, 4.2 * s), 0, 6.29); ctx.fill();
  }
  const lamp = corner(47, 0, 30);
  if (lamp && isDusk()) {
    const g = ctx.createRadialGradient(lamp.x, lamp.y, 2, lamp.x, lamp.y, 60 * s);
    g.addColorStop(0, 'rgba(255,233,163,0.8)'); g.addColorStop(1, 'rgba(255,233,163,0)');
    ctx.fillStyle = g; ctx.fillRect(lamp.x - 62 * s, lamp.y - 62 * s, 124 * s, 124 * s);
  }
  if (b === S.buggy) { // pennant streaming off the roll bar
    const pole = corner(-30, -18, 104), poleBase = corner(-30, -18, 58);
    if (pole && poleBase) {
      ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.4, 3.4 * s);
      ctx.beginPath(); ctx.moveTo(poleBase.x, poleBase.y); ctx.lineTo(pole.x, pole.y); ctx.stroke();
      const wave = Math.sin(S.time * 9) * 5 * s;
      poly([pole, { x: pole.x - 34 * s, y: pole.y + 7 * s + wave }, { x: pole.x, y: pole.y + 15 * s }], '#e86a2b');
    }
  }
  if (withDriver) {
    const head = corner(-9, 0, 62);
    if (head) {
      ctx.fillStyle = '#f2c49b';
      ctx.beginPath(); ctx.arc(head.x, head.y, Math.max(2.4, 10 * s), 0, 6.29); ctx.fill();
      ctx.fillStyle = '#e86a2b';
      ctx.beginPath(); ctx.ellipse(head.x, head.y - 7 * s, 14 * s, 4 * s, 0, 0, 6.29); ctx.fill();
    }
  }
}

function drawDeer(d) {
  const p = project(d.x, d.y, 0);
  if (!p || p.depth > 1600) return;
  const s = p.s;
  shadow(d.x, d.y, 30);
  const run = d.flee > 0 || Math.hypot(d.tx - d.x, d.ty - d.y) > 16;
  const swing = run ? Math.sin(d.phase) * 10 * s : 0;
  ctx.strokeStyle = '#8a6238'; ctx.lineWidth = Math.max(1.6, 5 * s); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 16 * s, p.y - 26 * s); ctx.lineTo(p.x - 16 * s + swing, p.y);
  ctx.moveTo(p.x + 16 * s, p.y - 26 * s); ctx.lineTo(p.x + 16 * s - swing, p.y);
  ctx.stroke();
  ctx.fillStyle = '#b07a45';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - 34 * s, 26 * s, 14 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#f2e3c2';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(p.x - 14 * s + i * 9 * s, p.y - 38 * s, 2.6 * s, 0, 6.29); ctx.fill(); }
  ctx.strokeStyle = '#b07a45'; ctx.lineWidth = Math.max(2, 8 * s);
  ctx.beginPath(); ctx.moveTo(p.x + 20 * s, p.y - 40 * s); ctx.lineTo(p.x + 32 * s, p.y - 58 * s); ctx.stroke();
  ctx.fillStyle = '#b07a45';
  ctx.beginPath(); ctx.ellipse(p.x + 36 * s, p.y - 60 * s, 9 * s, 6 * s, 0.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#e8d3ac'; ctx.lineWidth = Math.max(1.2, 3 * s);
  ctx.beginPath();
  ctx.moveTo(p.x + 33 * s, p.y - 65 * s); ctx.lineTo(p.x + 28 * s, p.y - 80 * s);
  ctx.moveTo(p.x + 30 * s, p.y - 74 * s); ctx.lineTo(p.x + 22 * s, p.y - 78 * s);
  ctx.stroke();
}


// ---- Ember the fox, sheep, sailboat, race gates, balloon ----
function drawFox(x, y, angle, riding) {
  const p = project(x, y, riding ? 40 : 0);
  if (!p || p.depth > 1700) return;
  const s = p.s * (riding ? 0.52 : 0.92);
  if (!riding) shadow(x, y, 24);
  const trot = riding ? 0 : Math.sin(S.fox.phase) * 7 * s;
  const wag = Math.sin(S.time * 6) * 6 * s;
  ctx.lineCap = 'round';
  // Bushy tail with a white tip, held high.
  ctx.strokeStyle = '#d96a28'; ctx.lineWidth = Math.max(2.4, 11 * s);
  ctx.beginPath(); ctx.moveTo(p.x - 20 * s, p.y - 22 * s);
  ctx.quadraticCurveTo(p.x - 38 * s, p.y - 34 * s + wag, p.x - 42 * s, p.y - 52 * s + wag); ctx.stroke();
  ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = Math.max(2, 9 * s);
  ctx.beginPath(); ctx.moveTo(p.x - 40 * s, p.y - 46 * s + wag);
  ctx.lineTo(p.x - 42 * s, p.y - 54 * s + wag); ctx.stroke();
  if (!riding) { // trotting legs
    ctx.strokeStyle = '#a84e1c'; ctx.lineWidth = Math.max(1.8, 5 * s);
    ctx.beginPath();
    ctx.moveTo(p.x - 13 * s, p.y - 16 * s); ctx.lineTo(p.x - 13 * s + trot, p.y);
    ctx.moveTo(p.x + 13 * s, p.y - 16 * s); ctx.lineTo(p.x + 13 * s - trot, p.y);
    ctx.stroke();
  }
  ctx.fillStyle = '#e87a30'; // body
  ctx.beginPath(); ctx.ellipse(p.x, p.y - 24 * s, 24 * s, 13 * s, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#fff1dc'; // chest
  ctx.beginPath(); ctx.ellipse(p.x + 14 * s, p.y - 20 * s, 10 * s, 8 * s, 0, 0, 6.29); ctx.fill();
  // Head: pointed ears, white muzzle, dark nose.
  const hx = p.x + 26 * s, hy = p.y - 38 * s;
  poly([{ x: hx - 8 * s, y: hy - 6 * s }, { x: hx - 11 * s, y: hy - 22 * s }, { x: hx - 1 * s, y: hy - 12 * s }], '#d96a28');
  poly([{ x: hx + 2 * s, y: hy - 11 * s }, { x: hx + 4 * s, y: hy - 24 * s }, { x: hx + 10 * s, y: hy - 10 * s }], '#d96a28');
  ctx.fillStyle = '#e87a30';
  ctx.beginPath(); ctx.arc(hx, hy, 11 * s, 0, 6.29); ctx.fill();
  poly([{ x: hx + 4 * s, y: hy - 4 * s }, { x: hx + 20 * s, y: hy + 3 * s }, { x: hx + 3 * s, y: hy + 8 * s }], '#fff1dc');
  ctx.fillStyle = '#3a2c22';
  ctx.beginPath(); ctx.arc(hx + 19 * s, hy + 3 * s, Math.max(1.2, 2.6 * s), 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(hx + 3 * s, hy - 3 * s, Math.max(1, 2 * s), 0, 6.29); ctx.fill();
  ctx.fillStyle = '#2b7a8f'; // teal collar with a gold bell
  ctx.fillRect(hx - 11 * s, hy + 7 * s, 13 * s, 4.4 * s);
  ctx.fillStyle = '#ffd94e';
  ctx.beginPath(); ctx.arc(hx - 3 * s, hy + 14 * s, Math.max(1.2, 3 * s), 0, 6.29); ctx.fill();
  if (p.depth < 780 && !riding) {
    ctx.font = `700 ${Math.max(10, Math.min(16, 14 * p.s))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(30,24,16,0.5)';
    const w = ctx.measureText('Ember').width + 12;
    ctx.beginPath(); ctx.roundRect(p.x - w / 2, p.y - 84 * s, w, Math.max(15, Math.min(22, 19 * s)), 7); ctx.fill();
    ctx.fillStyle = '#ffe9b8';
    ctx.fillText('Ember', p.x, p.y - 84 * s + Math.max(11, Math.min(16, 14 * s)));
  }
  void angle;
}

function drawSheep(sh) {
  const p = project(sh.x, sh.y, 0);
  if (!p || p.depth > 1500) return;
  const s = p.s;
  shadow(sh.x, sh.y, 26);
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1.4, 4 * s); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - 12 * s, p.y - 14 * s); ctx.lineTo(p.x - 12 * s, p.y);
  ctx.moveTo(p.x + 12 * s, p.y - 14 * s); ctx.lineTo(p.x + 12 * s, p.y);
  ctx.stroke();
  ctx.fillStyle = '#f6f1e4'; // woolly cloud body
  for (const [ox, oy, r] of [[-14, -24, 13], [0, -30, 16], [14, -24, 13], [0, -20, 15]]) {
    ctx.beginPath(); ctx.arc(p.x + ox * s, p.y + oy * s, r * s, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#4a3a30';
  ctx.beginPath(); ctx.ellipse(p.x + 26 * s, p.y - 28 * s, 7 * s, 6 * s, 0.3, 0, 6.29); ctx.fill();
}

function drawSailboat() {
  const b = S.boat;
  const p = project(b.x, b.y, 0);
  if (!p) return;
  const s = p.s;
  const ca = Math.cos(b.angle), sa = Math.sin(b.angle);
  const corner = (along, side, z) => project(b.x + ca * along - sa * side, b.y + sa * along + ca * side, z);
  // Wake foam trailing the hull.
  ctx.strokeStyle = 'rgba(235,248,255,0.75)'; ctx.lineWidth = Math.max(1.6, 5 * s);
  for (const side of [-16, 16]) {
    const w1 = corner(-46, side, 2), w2 = corner(-118, side * 2.1, 2);
    if (w1 && w2) { ctx.beginPath(); ctx.moveTo(w1.x, w1.y); ctx.lineTo(w2.x, w2.y); ctx.stroke(); }
  }
  const hull = [corner(-52, -22, 10), corner(58, 0, 14), corner(-52, 22, 10), corner(-40, 0, 30)];
  if (hull.every(Boolean)) {
    poly([hull[0], hull[1], hull[3]], '#8c4a3c');
    poly([hull[1], hull[2], hull[3]], '#a85a44');
    poly([hull[0], hull[3], hull[2]], '#c96f3b');
  }
  const mastTop = corner(2, 0, 168), mastBase = corner(2, 0, 28);
  const boom = corner(-50, 0, 42), jib = corner(52, 0, 34);
  if (mastTop && mastBase && boom && jib) {
    const heel = S.boat.heel * 22 * s;
    poly([mastTop, mastBase, { x: boom.x, y: boom.y }], '#fbf4e2'); // mainsail
    poly([mastTop, { x: jib.x + heel, y: jib.y }, mastBase], '#f2dfba'); // jib
    // Ember emblem on the mainsail.
    const ex = (mastTop.x + mastBase.x + boom.x) / 3, ey = (mastTop.y + mastBase.y + boom.y) / 3;
    ctx.fillStyle = '#e86a2b';
    ctx.beginPath(); ctx.arc(ex, ey, Math.max(2.4, 11 * s), 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffd94e';
    ctx.beginPath(); ctx.arc(ex, ey - 3 * s, Math.max(1.4, 5.5 * s), 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1.6, 4.4 * s);
    ctx.beginPath(); ctx.moveTo(mastBase.x, mastBase.y); ctx.lineTo(mastTop.x, mastTop.y); ctx.stroke();
    // Pennant at the masthead.
    const wave = Math.sin(S.time * 8) * 4 * s;
    poly([mastTop, { x: mastTop.x - 30 * s, y: mastTop.y + 6 * s + wave },
      { x: mastTop.x, y: mastTop.y + 13 * s }], '#2b8a8f');
  }
  if (S.sailing) drawPerson(b.x, b.y, 30, b.angle, '#2b7a8f', '#e86a2b', 0, false, null, false);
}

function drawCheckpointGate(gate, i) {
  const p = project(gate.x, gate.y, 0);
  if (!p || p.depth > 2100) return;
  const s = p.s;
  const isNext = S.tour.active && S.tour.gate === i;
  const isStart = i === 0;
  // Posts either side of the road, chequered banner between.
  const dir = i + 1 < CHECKPOINT_GATES.length
    ? Math.atan2(CHECKPOINT_GATES[i + 1].y - gate.y, CHECKPOINT_GATES[i + 1].x - gate.x)
    : Math.atan2(gate.y - CHECKPOINT_GATES[i - 1].y, gate.x - CHECKPOINT_GATES[i - 1].x);
  const px = Math.cos(dir + 1.57), py = Math.sin(dir + 1.57);
  const tops = [];
  for (const side of [-62, 62]) {
    const bx = gate.x + px * side, by = gate.y + py * side;
    const base = project(bx, by, 0), top = project(bx, by, 118);
    if (!base || !top) return;
    tops.push(top);
    ctx.strokeStyle = isNext ? '#ffd94e' : '#8a6a42';
    ctx.lineWidth = Math.max(2, 8 * s); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    ctx.fillStyle = isNext ? '#ffd94e' : '#e86a2b';
    ctx.beginPath(); ctx.arc(top.x, top.y, Math.max(2.4, 7 * s), 0, 6.29); ctx.fill();
  }
  const [l, r] = tops;
  const bannerH = Math.max(6, Math.min(30, 20 * s));
  for (let c = 0; c < 8; c++) {
    const x1 = l.x + (r.x - l.x) * (c / 8), x2 = l.x + (r.x - l.x) * ((c + 1) / 8);
    const y1 = l.y + (r.y - l.y) * (c / 8), y2 = l.y + (r.y - l.y) * ((c + 1) / 8);
    poly([{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x2, y: y2 + bannerH }, { x: x1, y: y1 + bannerH }],
      c % 2 ? '#2c2c34' : '#f6ecd8');
  }
  if ((isNext && p.depth < 1100) || (isStart && !S.tour.active && p.depth < 720))
    label(gate.x, gate.y, 168, isStart && !S.tour.active ? '🏁 GRAND TOUR · drive through' : `🏁 GATE ${i + 1}/8`);
}

function drawBalloon() {
  const p = project(S.balloon.x, S.balloon.y, S.balloon.z);
  if (!p || p.depth > 3200) return;
  const s = p.s, r = Math.max(9, 74 * s);
  const stripes = ['#c94f6d', '#f2c14e', '#2b8a8f', '#e86a2b', '#6b5b95'];
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = stripes[i];
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * (1 - Math.abs(i - 2) * 0.24), r * 1.12, 0, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = '#6b4a2f'; ctx.lineWidth = Math.max(1, 2.6 * s);
  ctx.beginPath();
  ctx.moveTo(p.x - r * 0.5, p.y + r * 0.95); ctx.lineTo(p.x - r * 0.24, p.y + r * 1.5);
  ctx.moveTo(p.x + r * 0.5, p.y + r * 0.95); ctx.lineTo(p.x + r * 0.24, p.y + r * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#8a6238';
  ctx.fillRect(p.x - r * 0.26, p.y + r * 1.48, r * 0.52, r * 0.4);
}

// ---- quest beacon, shards, lanterns, particles ----
function drawBeacon() {
  const target = questTarget();
  if (!target) return;
  const base = project(target.x, target.y, 0);
  if (!base) return;
  const top = project(target.x, target.y, 520);
  if (top) {
    const grad = ctx.createLinearGradient(0, top.y, 0, base.y);
    grad.addColorStop(0, 'rgba(255,214,90,0)');
    grad.addColorStop(1, 'rgba(255,214,90,0.4)');
    ctx.fillStyle = grad;
    const w = Math.max(5, 26 * base.s);
    ctx.fillRect(base.x - w / 2, top.y, w, base.y - top.y);
  }
  const pulse = 1 + Math.sin(S.time * 4) * 0.16;
  ctx.strokeStyle = 'rgba(255,214,90,0.9)';
  ctx.lineWidth = Math.max(2, 5 * base.s);
  ctx.beginPath();
  ctx.ellipse(base.x, base.y, 62 * base.s * pulse, 20 * base.s * pulse, 0, 0, 6.29);
  ctx.stroke();
  const bob = Math.sin(S.time * 3) * 10;
  const mark = project(target.x, target.y, 150 + bob);
  if (mark) {
    const r = Math.max(9, 20 * mark.s);
    poly([{ x: mark.x, y: mark.y - r }, { x: mark.x + r * 0.7, y: mark.y }, { x: mark.x, y: mark.y + r }, { x: mark.x - r * 0.7, y: mark.y }], '#ffd94e', '#a8642f');
    ctx.fillStyle = '#5a3a10';
    ctx.font = `800 ${r}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', mark.x, mark.y + r * 0.36);
  }
}

// Sky rings, thermal columns and the golden route chevrons on the ground —
// the Emberwind systems, readable from across the vale.
function drawSkyRingsThermalsAndRoute() {
  for (const t of THERMALS) {
    const base = project(t.x, t.y, 0);
    if (!base || base.depth > (S.gliding ? 2600 : 1100)) continue;
    ctx.strokeStyle = 'rgba(255,214,140,0.4)';
    ctx.lineWidth = Math.max(1.6, 4 * base.s);
    for (let i = 0; i < 3; i++) {
      const z = ((S.time * 90 + i * 150) % 450);
      const p = project(t.x, t.y, z);
      if (!p) continue;
      const r = (70 - z * 0.06) * p.s;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, 6.29); ctx.stroke();
    }
  }
  let nearestRing = -1, nearestRingD = 1e9;
  SKY_RINGS.forEach((ring, i) => {
    if (S.ringsClaimed.has(i)) return;
    const d = Math.hypot(S.player.x - ring.x, S.player.y - ring.y);
    if (d < nearestRingD) { nearestRingD = d; nearestRing = i; }
  });
  SKY_RINGS.forEach((ring, i) => {
    const p = project(ring.x, ring.y, ring.z);
    if (!p || p.depth > 2800) return;
    const claimed = S.ringsClaimed.has(i);
    const r = Math.max(6, Math.min(62, 88 * p.s));
    ctx.strokeStyle = claimed ? 'rgba(168,230,195,0.55)' : '#ffd94e';
    ctx.lineWidth = Math.max(2.2, 8 * p.s);
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = claimed ? 'rgba(168,230,195,0.3)' : 'rgba(232,106,43,0.85)';
    ctx.lineWidth = Math.max(1.4, 4.5 * p.s);
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, 6.29); ctx.stroke();
    if (!claimed && i === nearestRing && p.depth > 650 && p.depth < 1450)
      label(ring.x, ring.y, ring.z + 128, `SKY RING ${i + 1}/12 · ${ring.route}`);
  });
  // Golden chevrons on the ground point along the quest route.
  const target = questTarget();
  if (target && !S.gliding) {
    const dx = target.x - S.player.x, dy = target.y - S.player.y;
    const dist = Math.hypot(dx, dy);
    const ux = dx / (dist || 1), uy = dy / (dist || 1);
    for (let d = 130; d < Math.min(dist, 1150); d += 150) {
      const cx = S.player.x + ux * d, cy = S.player.y + uy * d;
      const tip = project(cx + ux * 34, cy + uy * 34, 4);
      const left = project(cx - uy * 30 - ux * 20, cy + ux * 30 - uy * 20, 4);
      const right = project(cx + uy * 30 - ux * 20, cy - ux * 30 - uy * 20, 4);
      if (tip && left && right)
        poly([tip, left, right], `rgba(255,217,78,${0.75 - d / 2200})`);
    }
  }
}

function drawEntities() {
  const items = [];
  for (const o of S.world.objects) items.push({ x: o.x, y: o.y, draw: () => drawObject(o) });
  for (const l of S.world.lanterns) items.push({
    x: l.x, y: l.y, draw: () => {
      const p = project(l.x, l.y, 0);
      if (!p || p.depth > 2000) return;
      const s = p.s;
      ctx.strokeStyle = '#5a4632'; ctx.lineWidth = Math.max(1.4, 5 * s);
      const top = project(l.x, l.y, 86);
      if (!top) return;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      if (l.lit && isDusk()) {
        const g = ctx.createRadialGradient(top.x, top.y, 2, top.x, top.y, 52 * s);
        g.addColorStop(0, 'rgba(255,184,78,0.75)'); g.addColorStop(1, 'rgba(255,184,78,0)');
        ctx.fillStyle = g; ctx.fillRect(top.x - 54 * s, top.y - 54 * s, 108 * s, 108 * s);
      }
      ctx.fillStyle = l.lit ? '#ffb84e' : '#7d8791';
      ctx.beginPath(); ctx.roundRect(top.x - 8 * s, top.y - 11 * s, 16 * s, 20 * s, 5 * s); ctx.fill();
      ctx.fillStyle = '#5a4632';
      ctx.fillRect(top.x - 10 * s, top.y - 15 * s, 20 * s, 5 * s);
      if (l.quest && !l.lit && p.depth < 950) label(l.x, l.y, 140, 'cold lantern');
    },
  });
  for (const sh of S.world.shards) if (!sh.taken) items.push({
    x: sh.x, y: sh.y, draw: () => {
      const bob = Math.sin(S.time * 2.6 + sh.bob) * 9;
      const p = project(sh.x, sh.y, 52 + bob);
      if (!p || p.depth > 1900) return;
      const r = Math.max(5, 17 * p.s);
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r * 2.6);
      g.addColorStop(0, 'rgba(255,217,78,0.8)'); g.addColorStop(1, 'rgba(255,217,78,0)');
      ctx.fillStyle = g; ctx.fillRect(p.x - r * 2.6, p.y - r * 2.6, r * 5.2, r * 5.2);
      const spin = Math.abs(Math.cos(S.time * 3 + sh.bob)) * 0.75 + 0.25;
      poly([{ x: p.x, y: p.y - r }, { x: p.x + r * 0.62 * spin, y: p.y }, { x: p.x, y: p.y + r }, { x: p.x - r * 0.62 * spin, y: p.y }], '#ffd94e', '#c98a1b');
    },
  });
  for (const n of S.neighbours) items.push({
    x: n.x, y: n.y, keep: true,
    draw: () => drawPerson(n.x, n.y, 0, n.angle, n.coat, n.hat, n.walkPhase, n.wait <= 0, n.name, false),
  });
  for (const d of S.deer) items.push({ x: d.x, y: d.y, draw: () => drawDeer(d) });
  for (const sh of S.sheep) items.push({ x: sh.x, y: sh.y, draw: () => drawSheep(sh) });
  CHECKPOINT_GATES.forEach((gate, i) =>
    items.push({ x: gate.x, y: gate.y, keep: true, draw: () => drawCheckpointGate(gate, i) }));
  EMBER_CACHES.forEach((cache, i) => {
    if (S.cachesDug.has(i)) return;
    items.push({ x: cache.x, y: cache.y, draw: () => {
      const p = project(cache.x, cache.y, 0);
      if (!p || p.depth > 1100) return;
      const s = p.s;
      ctx.fillStyle = '#8a6a42'; // little dug-earth mound
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 26 * s, 9 * s, 0, 0, 6.29); ctx.fill();
      const sparkle = 0.55 + Math.sin(S.time * 4 + i * 2) * 0.45;
      ctx.fillStyle = `rgba(255,217,78,${sparkle})`;
      ctx.beginPath(); ctx.arc(p.x, p.y - 16 * s, Math.max(1.6, 4.4 * s), 0, 6.29); ctx.fill();
      if (p.depth < 560) label(cache.x, cache.y, 66, '🐾 Ember smells something…');
    } });
  });
  REGATTA_LANTERNS.forEach((lantern, i) => {
    items.push({ x: lantern.x, y: lantern.y, keep: true, draw: () => {
      const bob = Math.sin(S.time * 2 + i * 1.7) * 5;
      const p = project(lantern.x, lantern.y, 20 + bob);
      if (!p || p.depth > 1900) return;
      const s = p.s, lit = S.lanternsLit.has(i);
      if (lit) {
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 54 * s);
        g.addColorStop(0, 'rgba(255,184,78,0.8)'); g.addColorStop(1, 'rgba(255,184,78,0)');
        ctx.fillStyle = g; ctx.fillRect(p.x - 56 * s, p.y - 56 * s, 112 * s, 112 * s);
      }
      ctx.fillStyle = lit ? '#ffb84e' : '#e8d9b8';
      ctx.beginPath(); ctx.roundRect(p.x - 11 * s, p.y - 14 * s, 22 * s, 28 * s, 8 * s); ctx.fill();
      ctx.fillStyle = '#8c4a3c';
      ctx.fillRect(p.x - 12 * s, p.y - 18 * s, 24 * s, 5 * s);
      ctx.fillRect(p.x - 12 * s, p.y + 13 * s, 24 * s, 5 * s);
    } });
  });
  items.push({ x: S.boat.x, y: S.boat.y, keep: true, draw: () => drawSailboat() });
  for (const car of S.traffic) items.push({ x: car.x, y: car.y, keep: true, draw: () => drawBuggy(car, car.colour, true) });
  items.push({ x: S.buggy.x, y: S.buggy.y, keep: true, draw: () => drawBuggy(S.buggy, '#2b8a8f', S.driving) });
  if (!S.driving) items.push({
    x: S.player.x, y: S.player.y, keep: true,
    draw: () => drawPerson(S.player.x, S.player.y, S.player.z, S.player.angle, '#2b7a8f', '#e86a2b', S.player.walkPhase, S.player.moving, null, true),
  });
  // Ember last, so she sits visibly in the buggy / boat beside you.
  items.push({ x: S.fox.x, y: S.fox.y, keep: true,
    draw: () => drawFox(S.fox.x, S.fox.y, S.fox.angle, S.driving || S.sailing) });
  for (const it of items) {
    const rx = it.x - camX, ry = it.y - camY;
    it.depth = rx * fwdX + ry * fwdY;
  }
  items.filter((i) => i.depth > 130 && i.depth < 2500 && (i.keep || i.depth > S.cam.dist * 0.8))
    .sort((a, b) => b.depth - a.depth)
    .forEach((i) => i.draw());
  // Birds cross the sky above it all.
  ctx.strokeStyle = 'rgba(40,48,66,0.85)';
  ctx.lineWidth = 2.4;
  for (const bird of S.birds) {
    const p = project(bird.x, bird.y, bird.z);
    if (!p || p.depth > 2400) continue;
    const flap = Math.sin(bird.phase) * 7 * p.s;
    const w = Math.max(5, 17 * p.s);
    ctx.beginPath();
    ctx.moveTo(p.x - w, p.y - flap);
    ctx.quadraticCurveTo(p.x - w * 0.4, p.y + 3 * p.s, p.x, p.y);
    ctx.quadraticCurveTo(p.x + w * 0.4, p.y + 3 * p.s, p.x + w, p.y - flap);
    ctx.stroke();
  }
  drawBalloon();
  for (const pt of S.particles) {
    const p = project(pt.x, pt.y, pt.z);
    if (!p) continue;
    ctx.globalAlpha = Math.min(1, pt.life * 1.6);
    ctx.fillStyle = pt.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.min(7, Math.max(1.6, 5 * p.s)), 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
  }
  for (const fw of S.fireworks) {
    const p = project(fw.x, fw.y, fw.z);
    if (!p) continue;
    if (!fw.burst) {
      ctx.fillStyle = '#ffe9a3';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.4, 0, 6.29); ctx.fill();
    } else {
      const r = (1.1 - fw.life) * 175 * p.s + 8;
      ctx.strokeStyle = `hsla(${fw.hue},90%,72%,${Math.min(1, Math.max(0, fw.life * 1.9))})`;
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 6.28;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 0.55, p.y + Math.sin(a) * r * 0.55);
        ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        ctx.stroke();
      }
    }
  }
}

// ---- HUD ----
function panel(x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(26,32,28,${alpha})`;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,184,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 14); ctx.stroke();
}
function text(str, x, y, size, colour = '#fff6e0', weight = 600, align = 'left', font = 'system-ui, sans-serif') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
}

function drawMinimap(cx, cy, r, full = false) {
  const scale = r / 2050;
  const mx = (x) => cx + x * scale, my = (y) => cy + y * scale;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.clip();
  ctx.fillStyle = '#87a96b';
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  ctx.fillStyle = '#68a8c2'; // Emberport sea
  ctx.beginPath(); ctx.ellipse(mx(-1750), my(1250), r * 0.34, r * 0.42, 0.5, 0, 6.29); ctx.fill();
  for (const f of FIELDS) { // crop fields
    ctx.globalAlpha = 0.55; ctx.fillStyle = f.c;
    ctx.fillRect(mx(f.x), my(f.y), f.w * scale, f.d * scale);
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = '#6faec6'; // river
  ctx.lineWidth = full ? 6 : 3.4; ctx.lineCap = 'round';
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i ? ctx.lineTo(mx(x), my(y)) : ctx.moveTo(mx(x), my(y))));
  ctx.stroke();
  ctx.fillStyle = 'rgba(47,93,62,0.75)'; // forest clusters
  for (let i = 0; i < 46; i++) {
    const fx = (((i + 1) * 2654435761 >>> 9) % 3000) - 1500, fy = (((i + 7) * 2246822519 >>> 11) % 2800) - 1400;
    if (Math.hypot(fx + 300, fy + 420) < 420) continue;
    ctx.beginPath(); ctx.arc(mx(fx), my(fy), full ? 7 : 4, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = '#8d9bb0'; // edge mountains
  for (const [mxp, myp] of [[-1620, -620], [1620, -420], [1540, 720], [-1560, 260], [620, -1640], [-720, -1620]]) {
    const X = mx(mxp), Y = my(myp), ms = full ? 17 : 10;
    poly([{ x: X - ms, y: Y + ms * 0.7 }, { x: X, y: Y - ms }, { x: X + ms, y: Y + ms * 0.7 }], '#8d9bb0');
    poly([{ x: X - ms * 0.32, y: Y - ms * 0.42 }, { x: X, y: Y - ms }, { x: X + ms * 0.32, y: Y - ms * 0.42 }], '#f4f8ff');
  }
  for (const d of DISTRICTS) {
    ctx.fillStyle = d.id === 'lake' ? '#7fbcd2' : d.ground;
    ctx.beginPath();
    ctx.ellipse(mx(d.x), my(d.y), d.r * scale, d.r * scale * (d.id === 'lake' ? 0.78 : 1), 0, 0, 6.29);
    ctx.fill();
  }
  ctx.strokeStyle = '#c9ab72';
  ctx.lineWidth = full ? 7 : 4;
  ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.beginPath();
    road.forEach(([x, y], i) => (i ? ctx.lineTo(mx(x), my(y)) : ctx.moveTo(mx(x), my(y))));
    ctx.stroke();
  }
  // Route to the quest target: dashed gold, the way the vale wants you to go.
  const target = questTarget();
  if (target) {
    ctx.strokeStyle = S.level >= 4 ? '#ffd94e' : 'rgba(255,217,78,0.75)';
    ctx.lineWidth = full ? 5 : 3;
    ctx.setLineDash([9, 7]);
    ctx.beginPath();
    ctx.moveTo(mx(S.player.x), my(S.player.y));
    ctx.lineTo(mx(target.x), my(target.y));
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 1 + Math.sin(S.time * 5) * 0.25;
    ctx.fillStyle = '#ffd94e';
    ctx.beginPath(); ctx.arc(mx(target.x), my(target.y), (full ? 13 : 8) * pulse, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#5a3a10';
    text('!', mx(target.x), my(target.y) + (full ? 7 : 5), full ? 19 : 13, '#5a3a10', 800, 'center');
  }
  for (const sh of S.world.shards) if (!sh.taken) {
    ctx.fillStyle = 'rgba(255,217,78,0.9)';
    ctx.beginPath(); ctx.arc(mx(sh.x), my(sh.y), full ? 4 : 2.6, 0, 6.29); ctx.fill();
  }
  for (const d of DISTRICTS) {
    ctx.fillStyle = '#fff6e0';
    ctx.beginPath(); ctx.arc(mx(d.x), my(d.y), full ? 6 : 4, 0, 6.29); ctx.fill();
    if (full || r > 95) {
      ctx.font = `700 ${full ? 22 : 12}px Georgia, serif`;
      ctx.textAlign = 'center';
      const name = full ? d.name : d.name.replace('Lantern ','').replace(' Hollow','').replace(' Ruins','').replace(' Mirror','');
      ctx.strokeStyle = 'rgba(246,236,216,0.9)';
      ctx.lineWidth = full ? 4.5 : 3.2;
      ctx.strokeText(name, mx(d.x), my(d.y) + (full ? 26 : 17));
      ctx.fillStyle = '#33402a';
      ctx.fillText(name, mx(d.x), my(d.y) + (full ? 26 : 17));
    }
  }
  SKY_RINGS.forEach((ring, i) => {
    ctx.strokeStyle = S.ringsClaimed.has(i) ? 'rgba(127,224,168,0.8)' : '#e86a2b';
    ctx.lineWidth = full ? 3.4 : 2.2;
    ctx.beginPath(); ctx.arc(mx(ring.x), my(ring.y), full ? 8 : 5, 0, 6.29); ctx.stroke();
  });
  LANDMARKS.forEach((lm, i) => {
    ctx.fillStyle = S.landmarksFound.has(i) ? '#ffd94e' : 'rgba(255,246,224,0.75)';
    const s = full ? 6 : 4;
    poly([{ x: mx(lm.x), y: my(lm.y) - s }, { x: mx(lm.x) + s * 0.7, y: my(lm.y) },
      { x: mx(lm.x), y: my(lm.y) + s }, { x: mx(lm.x) - s * 0.7, y: my(lm.y) }], ctx.fillStyle);
  });
  const ct = contractTarget();
  if (ct) {
    ctx.fillStyle = '#7fd4e0';
    ctx.beginPath(); ctx.arc(mx(ct.x), my(ct.y), full ? 9 : 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#12303a';
    text('C', mx(ct.x), my(ct.y) + (full ? 6 : 4.5), full ? 15 : 10.5, '#12303a', 800, 'center');
  }
  CHECKPOINT_GATES.forEach((gate, i) => { // grand tour gates, numbered
    const X = mx(gate.x), Y = my(gate.y), gs = full ? 11 : 7;
    ctx.fillStyle = S.tour.active && S.tour.gate === i ? '#ffd94e' : '#f6ecd8';
    ctx.beginPath(); ctx.roundRect(X - gs, Y - gs, gs * 2, gs * 2, 3); ctx.fill();
    ctx.strokeStyle = '#2c2c34'; ctx.lineWidth = 1.6; ctx.stroke();
    text(String(i + 1), X, Y + (full ? 5.5 : 4), full ? 14 : 10, '#2c2c34', 800, 'center');
  });
  REGATTA_LANTERNS.forEach((lantern, i) => {
    ctx.fillStyle = S.lanternsLit.has(i) ? '#ffb84e' : 'rgba(255,246,224,0.85)';
    ctx.beginPath(); ctx.arc(mx(lantern.x), my(lantern.y), full ? 5.5 : 3.6, 0, 6.29); ctx.fill();
  });
  EMBER_CACHES.forEach((cache, i) => {
    if (!full) return;
    text(S.cachesDug.has(i) ? '✓' : '🐾', mx(cache.x), my(cache.y) + 5, 13, '#7a4a1b', 800, 'center');
  });
  text('⛵', mx(S.boat.x), my(S.boat.y) + (full ? 7 : 5), full ? 19 : 13, '#12303a', 800, 'center');
  // Buggy marker, then the traveller as a facing arrow.
  ctx.fillStyle = '#2b8a8f';
  ctx.beginPath(); ctx.arc(mx(S.buggy.x), my(S.buggy.y), full ? 8 : 5.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#fff6e0'; ctx.lineWidth = 2; ctx.stroke();
  const pa = S.driving ? S.buggy.angle : S.player.angle;
  const px = mx(S.player.x), py = my(S.player.y);
  poly([
    { x: px + Math.cos(pa) * (full ? 17 : 12), y: py + Math.sin(pa) * (full ? 17 : 12) },
    { x: px + Math.cos(pa + 2.5) * (full ? 12 : 8.5), y: py + Math.sin(pa + 2.5) * (full ? 12 : 8.5) },
    { x: px + Math.cos(pa - 2.5) * (full ? 12 : 8.5), y: py + Math.sin(pa - 2.5) * (full ? 12 : 8.5) },
  ], '#e86a2b', '#fff6e0');
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,233,184,0.8)';
  ctx.lineWidth = full ? 4 : 3;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.stroke();
  if (!full) {
    text('N', cx, cy - r + 17, 15, '#fff6e0', 800, 'center');
    text('VALE MAP · M', cx, cy + r + 20, 12.5, 'rgba(255,246,224,0.9)', 700, 'center');
  }
}

function drawHud() {
  // Title + quest tracker, top-left.
  text('EMBERFALL VALE', 24, 40, 27, '#ffe9b8', 800, 'left', 'Georgia, serif');
  text('glide · sail · race — 6 districts · 12 sky rings · Ember the fox', 25, 62, 14.5, 'rgba(255,246,224,0.95)', 700, 'left', 'Georgia, serif');
  const q = QUESTS[S.quest];
  panel(18, 76, 398, 168);
  if (q) {
    text(`QUEST ${S.quest + 1}/6 · ${q.title}`, 36, 106, 17.5, '#ffd94e', 800);
    wrapText(q.task, 36, 132, 338, 16.5, '#fff6e0');
    const target = questTarget();
    const dist = target ? Math.round(Math.hypot(target.x - S.player.x, target.y - S.player.y) / 10) : 0;
    let extra = `◆ ${dist} m`;
    if (q.need) extra += `   progress ${S.questProgress}/${q.need}`;
    if (q.kind === 'race') extra += `   ⏱ ${Math.max(0, Math.ceil(S.raceT))}s`;
    text(extra, 36, 168, 15.5, '#a8e6c3', 700);
  } else {
    text('✦ The Sunspire burns — free roam ✦', 36, 108, 17.5, '#ffd94e', 800);
    text('Shards, neighbours and roads await.', 36, 134, 15.5, '#fff6e0', 600);
  }
  const contract = CONTRACTS[S.contract];
  if (contract) {
    const ct = contractTarget();
    const cd = ct ? Math.round(Math.hypot(ct.x - S.player.x, ct.y - S.player.y) / 10) : 0;
    text(`CONTRACT ${S.contract + 1}/9 · ${contract.title} · ${cd} m`, 36, 196, 14.5, '#7fd4e0', 800);
  } else {
    text('CONTRACTS 9/9 complete ✦', 36, 196, 14.5, '#7fd4e0', 800);
  }
  text(`🦊 caches ${S.cachesDug.size}/6 · ⛵ lanterns ${S.lanternsLit.size}/5 · 🏁 tour ${S.tour.best ? formatRaceTime(S.tour.best) : '8 gates'} · ⚙ upgrades ${S.upgrades.size}/4`,
    36, 224, 14, '#ffd98a', 700);
  // Compass strip, top-centre.
  const cw = 330, cx = W / 2 - cw / 2;
  panel(cx, 16, cw, 34, 0.55);
  const dirs = [['N', -Math.PI / 2], ['NE', -Math.PI / 4], ['E', 0], ['SE', Math.PI / 4], ['S', Math.PI / 2], ['SW', 3 * Math.PI / 4], ['W', Math.PI], ['NW', -3 * Math.PI / 4]];
  for (const [name, ang] of dirs) {
    let diff = ang - S.cam.yaw;
    while (diff > Math.PI) diff -= 6.283;
    while (diff < -Math.PI) diff += 6.283;
    if (Math.abs(diff) < 1.15)
      text(name, W / 2 + diff * 150, 40, name.length === 1 ? 19 : 14, name === 'N' ? '#ffd94e' : '#fff6e0', 800, 'center');
  }
  poly([{ x: W / 2 - 7, y: 52 }, { x: W / 2 + 7, y: 52 }, { x: W / 2, y: 62 }], '#ffd94e');
  if (S.demo) {
    panel(W / 2 - 168, 60, 336, 32, 0.55);
    text('▶ attract mode — press any key to play', W / 2, 82, 15, '#ffe9b8', 700, 'center');
  }
  if (S.tour.active) {
    panel(W / 2 - 176, 100, 352, 34, 0.72);
    text(`🏁 GRAND TOUR · gate ${Math.min(8, S.tour.gate + 1)}/8 · ${formatRaceTime(S.tour.time)} · next ${CHECKPOINT_GATES[S.tour.gate].name}`,
      W / 2, 123, 15.5, '#ffd94e', 800, 'center');
  } else if (S.sailing) {
    panel(W / 2 - 176, 100, 352, 34, 0.72);
    text(`⛵ SAILING LAKE MIRROR · lanterns ${S.lanternsLit.size}/5 · W/S trim · A/D steer`,
      W / 2, 123, 15.5, '#aee6f5', 800, 'center');
  }
  // Wallet, shards, level, clock — top-right.
  panel(W - 252, 16, 234, 146);
  text(`🪙 ${S.coins}    ◆ ${S.shards}/24 shards`, W - 234, 48, 18, '#fff6e0', 700);
  text(`◎ rings ${S.ringsClaimed.size}/12   ✦ places ${S.landmarksFound.size}/8`, W - 234, 122, 14.5, '#ffd98a', 700);
  text(UPGRADES.map((u) => `${S.upgrades.has(u.id) ? '✓' : '·'}${u.name.replace('Emberwing II','Wing').replace('Turbo Buggy II','Turbo').replace('Trail Boots','Boots').replace("Ember's Bell",'Bell')}`).join('  '),
    W - 234, 146, 12.5, 'rgba(255,246,224,0.85)', 700);
  text(`Level ${S.level}`, W - 234, 76, 16, '#a8e6c3', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.roundRect(W - 160, 64, 128, 11, 5); ctx.fill();
  ctx.fillStyle = '#7fe0a8';
  ctx.beginPath(); ctx.roundRect(W - 160, 64, 128 * Math.min(1, S.xp / (S.level * 100)), 11, 5); ctx.fill();
  const clockH = Math.floor(S.dayT * 24);
  const clockM = Math.floor((S.dayT * 24 % 1) * 60);
  text(`${isDusk() ? '🌙' : '☀'} ${String(clockH).padStart(2, '0')}:${String(clockM).padStart(2, '0')}${S.raining ? '  🌧 rain' : ''}`, W - 234, 100, 15, 'rgba(255,246,224,0.9)', 600);
  // Minimap, bottom-right.
  drawMinimap(W - 134, H - 146, 112);
  // Speedometer while driving.
  if (S.driving) {
    panel(W - 392, H - 92, 128, 66);
    text(`${Math.abs(Math.round(S.buggy.speed * 0.22))}`, W - 328, H - 48, 34, '#fff6e0', 800, 'center');
    text('km/h', W - 328, H - 32, 13, 'rgba(255,246,224,0.8)', 600, 'center');
  }
  // Controls hint, bottom-left.
  panel(18, H - 92, 478, 74, 0.6);
  text(S.gliding
    ? 'GLIDING — A/D steer · SHIFT dive · ride thermals to climb · G land'
    : S.sailing
      ? 'SAILING — W/S trim sail · A/D steer · F come ashore at the jetty'
      : S.driving
        ? 'W/S drive · A/D steer · SPACE handbrake · G sail · F hop out'
        : 'W walk · A/D turn · SHIFT sprint · SPACE jump · E use/buy · F buggy/boat · G glide', 34, H - 60, 14.5, '#fff6e0', 600);
  text('Mouse drag: look · wheel: zoom · M map · H help · N sound', 34, H - 36, 14, 'rgba(255,246,224,0.8)', 600);
  if (S.gliding) { // wind stamina bar under the compass
    panel(W / 2 - 130, 100, 260, 30, 0.62);
    text(S.inThermal ? 'THERMAL LIFT ↑' : 'WIND', W / 2 - 112, 120, 13.5, '#ffd98a', 800);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.roundRect(W / 2 - 30, 108, 140, 12, 6); ctx.fill();
    ctx.fillStyle = S.inThermal ? '#7fe0a8' : '#ffb84e';
    ctx.beginPath(); ctx.roundRect(W / 2 - 30, 108, 140 * (S.windStamina / 100), 12, 6); ctx.fill();
  }
  // District banner.
  if (S.bannerT > 0) {
    const alpha = Math.min(1, S.bannerT);
    ctx.globalAlpha = alpha;
    text(S.banner, W / 2, H * 0.2, 46, '#ffe9b8', 800, 'center', 'Georgia, serif');
    text(S.bannerSub || '', W / 2, H * 0.2 + 32, 18, 'rgba(255,246,224,0.95)', 600, 'center', 'Georgia, serif');
    ctx.globalAlpha = 1;
  }
  // Toast + greeting.
  if (S.toastT > 0) {
    ctx.font = '700 17px system-ui, sans-serif';
    const w = Math.min(W - 80, ctx.measureText(S.toast).width + 44);
    panel(W / 2 - w / 2, H - 158, w, 42, 0.78);
    text(S.toast, W / 2, H - 131, 17, '#ffe9b8', 700, 'center');
  }
  if (S.greetingT > 0) {
    ctx.font = '600 16.5px Georgia, serif';
    const w = Math.min(W - 120, ctx.measureText(S.greeting).width + 44);
    panel(W / 2 - w / 2, H - 214, w, 44, 0.82);
    text(S.greeting, W / 2, H - 186, 16.5, '#fff6e0', 600, 'center', 'Georgia, serif');
  }
}

function wrapText(str, x, y, maxW, size, colour) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', ly = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(line.trim(), x, ly, size, colour, 600);
      line = ''; ly += size + 5;
    }
    line += word + ' ';
  }
  if (line.trim()) text(line.trim(), x, ly, size, colour, 600);
}

function drawMapOverlay() {
  ctx.fillStyle = 'rgba(18,24,20,0.82)';
  ctx.fillRect(0, 0, W, H);
  const r = Math.min(W, H) * 0.40;
  panel(W / 2 - r - 26, H / 2 - r - 58, r * 2 + 52, r * 2 + 140, 0.94);
  text('EMBERFALL VALE — MAP', W / 2, H / 2 - r - 22, 27, '#ffe9b8', 800, 'center', 'Georgia, serif');
  drawMinimap(W / 2, H / 2 + 6, r, true);
  text('— quest route · ◎ 12 sky rings · ✦ 8 landmarks · C contract · ▲ you', W / 2, H / 2 + r + 40, 16, 'rgba(255,246,224,0.95)', 700, 'center');
  text('🏁 8 grand-tour gates · ⛵ sailboat + 5 lanterns · 🐾 6 fox caches · M to close', W / 2, H / 2 + r + 64, 15, '#ffd98a', 700, 'center');
}

function drawHelp() {
  ctx.fillStyle = 'rgba(18,24,20,0.66)';
  ctx.fillRect(0, 0, W, H);
  const w = 680, h = 600, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(x, y, w, h, 0.94);
  text('EMBERFALL VALE', W / 2, y + 52, 34, '#ffe9b8', 800, 'center', 'Georgia, serif');
  text('Foot, buggy, Emberwing or sailboat — with Ember the fox at your heel.', W / 2, y + 82, 16.5, '#fff6e0', 600, 'center', 'Georgia, serif');
  const lines = [
    ['W / S', 'walk · drive / reverse'], ['A / D', 'turn · steer'],
    ['SHIFT', 'sprint (lvl 2) · turbo buggy (lvl 3)'], ['SPACE', 'jump · handbrake drift'],
    ['E', 'talk · light lanterns · buy upgrades at the market stall'],
    ['F', 'enter / leave the buggy · cast off in the sailboat'],
    ['G', 'unfurl the Emberwing and glide · sail on the buggy'],
    ['Mouse', 'drag to look around · wheel to zoom'], ['M / H / N', 'map · help · sound'],
  ];
  lines.forEach(([k, v], i) => {
    text(k, x + 70, y + 128 + i * 32, 16.5, '#ffd94e', 800);
    text(v, x + 230, y + 128 + i * 32, 16.5, '#fff6e0', 600);
  });
  text('THE FIVE EMBER SEALS', x + 70, y + 128 + lines.length * 32 + 26, 17, '#a8e6c3', 800);
  QUESTS.forEach((q, i) => {
    const done = i < S.quest, now = i === S.quest;
    text(`${done ? '✓' : now ? '◆' : '·'} ${i + 1}. ${q.title}`, x + 70, y + 128 + lines.length * 32 + 56 + i * 26,
      15.5, done ? 'rgba(168,230,195,0.75)' : now ? '#ffe9b8' : 'rgba(255,246,224,0.6)', 600);
  });
  text('H to close — the demo plays until you touch a key', W / 2, y + h - 24, 14.5, 'rgba(255,246,224,0.8)', 600, 'center');
}

function drawWinCard() {
  if (!S.won || S.winT > 14) return;
  const w = 560, h = 250, x = W / 2 - w / 2, y = H * 0.16;
  panel(x, y, w, h, 0.88);
  text('✦ THE SUNSPIRE BURNS ✦', W / 2, y + 62, 36, '#ffe9b8', 800, 'center', 'Georgia, serif');
  text('All five Ember Seals are lit. Emberfall Vale is yours.', W / 2, y + 98, 17, '#fff6e0', 600, 'center', 'Georgia, serif');
  text(`◆ ${S.shards}/24 shards    🪙 ${S.coins} coins    Level ${S.level}`, W / 2, y + 142, 20, '#a8e6c3', 800, 'center');
  text('Keep roaming: shards, neighbours, deer and dusk roads await.', W / 2, y + 182, 16, 'rgba(255,246,224,0.9)', 600, 'center');
  text('Press any key to keep exploring', W / 2, y + 218, 14.5, 'rgba(255,246,224,0.75)', 600, 'center');
}

export function draw() {
  const pal = palette();
  setupCamera();
  drawSky(pal);
  drawGround(pal);
  drawBeacon();
  drawSkyRingsThermalsAndRoute();
  drawEntities();
  if (pal.dark > 0.02) {
    ctx.fillStyle = `rgba(16,24,54,${pal.dark * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (S.raining) {
    ctx.strokeStyle = 'rgba(190,220,245,0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const rx = (i * 137.5 + S.time * 620) % W;
      const ry = (i * 89.3 + S.time * 980) % H;
      ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 17);
    }
    ctx.stroke();
  }
  // Soft vignette to frame the distance.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(20,16,10,0.32)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
  drawHud();
  if (S.mapOpen) drawMapOverlay();
  if (S.helpOpen) drawHelp();
  drawWinCard();
}
