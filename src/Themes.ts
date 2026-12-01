import { C } from './GameConfig';
/**
 * Scene themes (2.24): the backdrop behind the arena changes with progress. Purely visual: painted once into the
 * cached backdrop layer (redrawn only when the theme or size changes), so a theme costs nothing per frame.
 */
export type ThemeId = 'space' | 'sea' | 'neon';
export interface Theme {
  id: ThemeId; name: string;
  /** Full-screen sky (top, middle, bottom). */
  sky: readonly [string, string, string];
  /** Soft glows: x, y, radius, colour (logical playfield coordinates). */
  glows: readonly (readonly [number, number, number, string])[];
  /** Arena dome fill: centre, middle, edge. */
  dome: readonly [string, string, string];
  grid: string;
  /** Rim glow colour and crisp core. */
  rim: string; rimCore: string;
  /** Star tints (most stars are white). */
  stars: readonly [string, string]; starCount: number;
  /** Colour at the bottom edge of the scene, continued below the play view so there is no seam. */
  floor: string;
}
export const THEMES: Readonly<Record<ThemeId, Theme>> = {
  space: { id: 'space', name: '深空星云', sky: ['#0B0E2E', '#070820', '#03040E'],
    glows: [[130, 200, 420, 'rgba(130,70,255,.26)'], [700, 520, 430, 'rgba(40,150,255,.18)'], [260, 980, 380, 'rgba(255,80,170,.14)']],
    dome: ['rgba(36,46,120,.55)', 'rgba(12,16,48,.78)', 'rgba(5,6,24,.92)'], grid: 'rgba(140,160,255,.06)', rim: '#7FA8FF', rimCore: '#E4ECFF', stars: ['#A9D8FF', '#FFD9F2'], starCount: 240, floor: '#0A0718' },
  sea: { id: 'sea', name: '深海', sky: ['#05324A', '#03203A', '#020C1C'],
    glows: [[400, 60, 520, 'rgba(90,230,255,.22)'], [120, 700, 360, 'rgba(0,200,170,.14)'], [700, 900, 340, 'rgba(40,120,255,.14)']],
    dome: ['rgba(10,90,120,.5)', 'rgba(4,40,70,.78)', 'rgba(2,16,34,.92)'], grid: 'rgba(110,255,230,.06)', rim: '#3FF2D6', rimCore: '#DFFFF8', stars: ['#9FFFF0', '#BFE8FF'], starCount: 70, floor: '#063038' },
  neon: { id: 'neon', name: '霓虹都市', sky: ['#1A0636', '#2A0848', '#12021E'],
    glows: [[400, 1080, 520, 'rgba(255,60,180,.30)'], [90, 260, 340, 'rgba(0,220,255,.16)'], [720, 320, 340, 'rgba(170,60,255,.20)']],
    dome: ['rgba(60,20,110,.5)', 'rgba(26,6,52,.8)', 'rgba(12,2,26,.92)'], grid: 'rgba(255,90,220,.07)', rim: '#FF4FD8', rimCore: '#FFE2F7', stars: ['#9FF3FF', '#FFB8EC'], starCount: 120, floor: '#16002C' },
};
/** Campaign: levels 1–4 space, 5–8 sea, 9–12 neon. Endless: every 10 stages, cycling. */
export function themeFor(mode: 'campaign' | 'endless', level: number): ThemeId {
  const order: ThemeId[] = ['space', 'sea', 'neon'];
  if (mode === 'endless') return order[Math.floor(Math.max(0, level - 1) / 10) % order.length];
  return order[Math.min(order.length - 1, Math.floor(Math.max(0, level - 1) / 4))];
}
type Ctx = CanvasRenderingContext2D;
const A = C.arena;
/** Sky, glows, stars and the theme's scenery, behind the dome. Coordinates are the logical 800×1120 playfield. */
export function paintScene(c: Ctx, t: Theme) {
  const bg = c.createLinearGradient?.(0, 0, 0, C.height);
  if (bg) { bg.addColorStop(0, t.sky[0]); bg.addColorStop(.5, t.sky[1]); bg.addColorStop(1, t.sky[2]); }
  c.fillStyle = bg || t.sky[1]; c.fillRect(0, 0, C.width, C.height);
  for (const [x, y, r, color] of t.glows) { const g = c.createRadialGradient?.(x, y, 0, x, y, r); if (!g) continue; g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, C.width, C.height); }
  let seed = t.id === 'space' ? 20260213 : t.id === 'sea' ? 77031 : 991;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  if (t.id === 'space') space(c, rnd); else if (t.id === 'sea') sea(c, rnd); else neon(c, rnd);
  for (let i = 0; i < t.starCount; i++) { const x = rnd() * C.width, y = rnd() * C.height * (t.id === 'neon' ? .72 : 1), r = rnd() < .9 ? .6 + rnd() * .7 : 1.3 + rnd() * .9, tint = rnd();
    c.globalAlpha = .3 + rnd() * .6; c.fillStyle = tint < .18 ? t.stars[0] : tint < .3 ? t.stars[1] : '#FFFFFF'; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    // A few bright stars get a cross sparkle.
    if (r > 1.9 && t.id !== 'sea') { c.globalAlpha *= .6; c.fillRect(x - r * 4, y - .5, r * 8, 1); c.fillRect(x - .5, y - r * 4, 1, r * 8); } }
  c.globalAlpha = 1;
}
/** Deep space: a ringed planet low on the left, a small moon top right and a milky band. */
function space(c: Ctx, rnd: () => number) {
  // Milky band across the sky.
  c.save(); c.translate(400, 560); c.rotate(-.5);
  const band = c.createLinearGradient?.(0, -160, 0, 160); if (band) { band.addColorStop(0, 'rgba(160,140,255,0)'); band.addColorStop(.5, 'rgba(170,150,255,.10)'); band.addColorStop(1, 'rgba(160,140,255,0)'); c.fillStyle = band; c.fillRect(-900, -160, 1800, 320); }
  c.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 160; i++) { const x = (rnd() - .5) * 1600, y = (rnd() - .5) * (rnd() * 200); c.globalAlpha = rnd() * .5; c.fillRect(x, y, 1.2, 1.2); }
  c.restore(); c.globalAlpha = 1;
  // Ringed planet, bottom left, mostly outside the dome.
  const px = 70, py = 960, pr = 120;
  ring(c, px, py, pr, .35, 'back');
  const body = c.createRadialGradient?.(px - pr * .4, py - pr * .45, pr * .1, px, py, pr);
  if (body) { body.addColorStop(0, '#C9A6FF'); body.addColorStop(.45, '#7A4FD8'); body.addColorStop(1, '#22105A'); }
  c.fillStyle = body || '#6A44C8'; c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill();
  c.save(); c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.clip(); c.globalAlpha = .18; c.fillStyle = '#FFFFFF';
  for (const [dy, h] of [[-50, 10], [-20, 6], [18, 14], [52, 8]]) c.fillRect(px - pr, py + dy, pr * 2, h); c.restore(); c.globalAlpha = 1;
  ring(c, px, py, pr, .35, 'front');
  // Small moon, top right corner.
  const mx = 742, my = 150, mr = 30; const moon = c.createRadialGradient?.(mx - 10, my - 10, 2, mx, my, mr);
  if (moon) { moon.addColorStop(0, '#FFF3D6'); moon.addColorStop(1, '#B48A5A'); } c.fillStyle = moon || '#E8D2A8'; c.beginPath(); c.arc(mx, my, mr, 0, Math.PI * 2); c.fill();
  c.fillStyle = 'rgba(120,80,40,.35)'; for (const [dx, dy, r] of [[-8, 6, 6], [10, -4, 4], [4, 14, 3]]) { c.beginPath(); c.arc(mx + dx, my + dy, r, 0, Math.PI * 2); c.fill(); }
  // A shooting-star streak, frozen mid-flight.
  const st = c.createLinearGradient?.(560, 990, 700, 930); if (st) { st.addColorStop(0, 'rgba(255,255,255,0)'); st.addColorStop(1, 'rgba(220,240,255,.8)'); c.strokeStyle = st; c.lineWidth = 2; c.beginPath(); c.moveTo(560, 990); c.lineTo(700, 930); c.stroke(); }
}
function ring(c: Ctx, x: number, y: number, r: number, tilt: number, half: 'back' | 'front') {
  c.save(); c.translate(x, y); c.rotate(-.35); c.scale(1, tilt);
  c.beginPath(); if (half === 'back') c.arc(0, 0, r * 1.75, Math.PI, Math.PI * 2); else c.arc(0, 0, r * 1.75, 0, Math.PI);
  c.lineWidth = 18; c.strokeStyle = 'rgba(255,214,150,.45)'; c.stroke(); c.lineWidth = 5; c.strokeStyle = 'rgba(255,240,210,.7)'; c.stroke(); c.restore();
}
/** Deep sea: light shafts from the surface, caustic ripples, kelp and coral on the sea floor, two jellyfish. */
function sea(c: Ctx, rnd: () => number) {
  for (const [x, w, a] of [[150, 70, .10], [300, 110, .08], [470, 80, .11], [640, 120, .07], [740, 60, .09]]) {
    const g = c.createLinearGradient?.(0, 0, 0, 900); if (!g) continue; g.addColorStop(0, `rgba(170,255,250,${a})`); g.addColorStop(1, 'rgba(170,255,250,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(x - w * .3, 0); c.lineTo(x + w * .3, 0); c.lineTo(x + w * 1.4 - 120, 900); c.lineTo(x - w * 1.4 - 120, 900); c.closePath(); c.fill(); }
  // Caustic ripples near the surface.
  c.strokeStyle = 'rgba(180,255,245,.10)'; c.lineWidth = 2;
  for (let i = 0; i < 26; i++) { const x = rnd() * C.width, y = 40 + rnd() * 220, w = 30 + rnd() * 50; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w / 2, y - 8, x + w, y); c.stroke(); }
  // Sea floor: dunes, kelp and coral below the dome.
  const floor = c.createLinearGradient?.(0, 960, 0, C.height); if (floor) { floor.addColorStop(0, 'rgba(10,70,80,0)'); floor.addColorStop(1, 'rgba(10,70,80,.65)'); }
  c.fillStyle = floor || 'rgba(10,70,80,.5)'; c.beginPath(); c.moveTo(0, 1030); c.quadraticCurveTo(200, 990, 400, 1040); c.quadraticCurveTo(600, 1080, 800, 1010); c.lineTo(800, C.height); c.lineTo(0, C.height); c.fill();
  for (const [x, h, col] of [[40, 300, 'rgba(30,190,140,.45)'], [78, 220, 'rgba(20,150,120,.40)'], [730, 280, 'rgba(30,190,140,.45)'], [764, 200, 'rgba(20,150,120,.40)']] as const) {
    c.strokeStyle = col; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, C.height);
    for (let y = 0; y <= h; y += 20) c.lineTo(x + Math.sin(y / 40 + x) * 14, C.height - y); c.stroke();
    c.fillStyle = col; for (let y = 40; y < h; y += 46) { const lx = x + Math.sin(y / 40 + x) * 14; c.beginPath(); c.ellipse(lx + 12, C.height - y, 13, 5, -.5, 0, Math.PI * 2); c.fill(); } }
  c.lineCap = 'butt';
  for (const [x, col] of [[170, '#FF7A9C'], [600, '#FFB36B']] as const) { c.strokeStyle = col; c.globalAlpha = .55; c.lineWidth = 7; c.lineCap = 'round';
    for (const [dx, h] of [[-18, 50], [0, 74], [18, 56], [-30, 30], [30, 34]]) { c.beginPath(); c.moveTo(x, C.height); c.quadraticCurveTo(x + dx * .3, C.height - h * .6, x + dx, C.height - h); c.stroke(); } }
  c.globalAlpha = 1; c.lineCap = 'butt';
  // Jellyfish in the top corners.
  for (const [x, y, s, col] of [[60, 230, 1, '255,150,230'], [748, 360, .8, '150,220,255']] as const) {
    const g = c.createRadialGradient?.(x, y, 2, x, y, 34 * s); if (g) { g.addColorStop(0, `rgba(${col},.75)`); g.addColorStop(1, `rgba(${col},.15)`); }
    c.fillStyle = g || `rgba(${col},.5)`; c.beginPath(); c.arc(x, y, 30 * s, Math.PI, 0); c.quadraticCurveTo(x + 15 * s, y + 8 * s, x, y + 4 * s); c.quadraticCurveTo(x - 15 * s, y + 8 * s, x - 30 * s, y); c.fill();
    c.strokeStyle = `rgba(${col},.45)`; c.lineWidth = 2; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(x + k * 9 * s, y + 4 * s); c.quadraticCurveTo(x + k * 9 * s + 8, y + 40 * s, x + k * 9 * s - 4, y + 72 * s); c.stroke(); } }
  // Rising bubbles.
  for (let i = 0; i < 40; i++) { const x = rnd() * C.width, y = rnd() * C.height, r = 1.5 + rnd() * 4; c.strokeStyle = `rgba(200,255,255,${.12 + rnd() * .25})`; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke(); }
}
/** Neon city: a synthwave sun, a skyline with lit windows and a glowing perspective grid at the bottom. */
function neon(c: Ctx, rnd: () => number) {
  const hy = 960;
  // Striped sun sinking behind the skyline.
  const sun = c.createLinearGradient?.(0, hy - 260, 0, hy); if (sun) { sun.addColorStop(0, 'rgba(255,230,120,.55)'); sun.addColorStop(.5, 'rgba(255,110,170,.5)'); sun.addColorStop(1, 'rgba(200,40,200,.35)'); }
  c.save(); c.beginPath(); c.arc(400, hy, 240, Math.PI, 0); c.clip(); c.fillStyle = sun || 'rgba(255,110,170,.45)'; c.fillRect(160, hy - 240, 480, 240);
  c.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 7; k++) { const y = hy - 20 - k * 22, h = 3 + (6 - k) * 1.4; c.fillRect(150, y, 500, h); } c.restore();
  // Skyline silhouettes with windows.
  let x = 0; while (x < C.width) { const w = 36 + rnd() * 54, h = 70 + rnd() * 170, top = hy - h;
    c.fillStyle = 'rgba(16,4,36,.92)'; c.fillRect(x, top, w - 4, h);
    c.fillStyle = 'rgba(255,79,216,.55)'; c.fillRect(x, top, w - 4, 2);
    for (let wy = top + 10; wy < hy - 8; wy += 14) for (let wx = x + 6; wx < x + w - 12; wx += 11) if (rnd() < .28) { c.fillStyle = rnd() < .5 ? 'rgba(0,230,255,.55)' : 'rgba(255,200,120,.5)'; c.fillRect(wx, wy, 5, 6); }
    x += w; }
  // Horizon glow line and the perspective grid floor.
  c.fillStyle = 'rgba(255,79,216,.9)'; c.fillRect(0, hy, C.width, 2);
  const fl = c.createLinearGradient?.(0, hy, 0, C.height); if (fl) { fl.addColorStop(0, 'rgba(60,0,90,.9)'); fl.addColorStop(1, 'rgba(20,0,40,.95)'); } c.fillStyle = fl || 'rgba(40,0,70,.9)'; c.fillRect(0, hy + 2, C.width, C.height - hy);
  c.strokeStyle = 'rgba(0,230,255,.45)'; c.lineWidth = 1.5;
  for (let k = -12; k <= 12; k++) { c.beginPath(); c.moveTo(400 + k * 30, hy + 2); c.lineTo(400 + k * 160, C.height); c.stroke(); }
  for (let k = 1; k < 9; k++) { const y = hy + 2 + Math.pow(k / 8, 2) * (C.height - hy); c.globalAlpha = .25 + k * .07; c.beginPath(); c.moveTo(0, y); c.lineTo(C.width, y); c.stroke(); }
  c.globalAlpha = 1;
}
