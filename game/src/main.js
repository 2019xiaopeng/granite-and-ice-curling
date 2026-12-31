// Granite & Ice — a complete curling match against an AI skip.
// Mouse aims, drag sets weight, A/D (or Q/E) sets the turn, hold SPACE or
// scrub the mouse ahead of your stone to sweep. Three ends, four stones a
// side each end, hammer to the team that did not score.
import { SHEET, makeStone, step, anyMoving, scoreEnd, shotStone } from './physics.js';
import { planShot } from './ai.js';

const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const W = 1280, H = 720;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed') || 7);
const rng = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const STONES_PER_END = 4, ENDS = 3;
const game = {
  phase: 'title', // title | aim | slide | ai-think | end-done | match-done
  stones: [], thrown: { blue: 0, red: 0 },
  end: 1, score: { blue: 0, red: 0 }, hammer: 'blue',
  turn: 'blue', message: '', sub: '', timer: 0,
  aimY: SHEET.houseY, power: 0.52, spin: 0.8, dragging: false,
  mouse: { x: 640, y: 360 }, brushTrail: [], sweeping: false,
  lastEnd: null, shake: 0,
};

function resetMatch() {
  game.score = { blue: 0, red: 0 }; game.end = 1; game.hammer = 'blue';
  startEnd();
}
function startEnd() {
  game.stones = []; game.thrown = { blue: 0, red: 0 };
  game.turn = game.hammer === 'blue' ? 'red' : 'blue'; // hammer throws last
  game.phase = game.turn === 'blue' ? 'aim' : 'ai-think';
  game.timer = 1.1;
  game.message = `End ${game.end} of ${ENDS}`;
  game.sub = game.hammer === 'blue' ? 'You hold the hammer — last stone is yours.' : 'Red holds the hammer.';
}
function throwStone(team, power, aimY, spin) {
  const s = shotStone(team, power, aimY, spin);
  game.stones.push(s);
  game.thrown[team]++;
  game.phase = 'slide';
  game.brushTrail = [];
}
function afterSlide() {
  game.stones = game.stones.filter(s => !s.out);
  const done = game.thrown.blue >= STONES_PER_END && game.thrown.red >= STONES_PER_END;
  if (done) {
    const r = scoreEnd(game.stones);
    game.lastEnd = r;
    if (r.team) { game.score[r.team] += r.points; game.hammer = r.team === 'blue' ? 'red' : 'blue'; }
    game.phase = game.end >= ENDS ? 'match-done' : 'end-done';
    game.message = r.team ? `${r.team === 'blue' ? 'Blue' : 'Red'} scores ${r.points}` : 'Blank end';
    game.sub = game.phase === 'match-done' ? matchVerdict() : 'Press ENTER for the next end.';
    return;
  }
  game.turn = game.turn === 'blue' ? 'red' : 'blue';
  if (game.thrown[game.turn] >= STONES_PER_END) game.turn = game.turn === 'blue' ? 'red' : 'blue';
  game.phase = game.turn === 'blue' ? 'aim' : 'ai-think';
  game.timer = 1.0;
  game.message = game.turn === 'blue' ? 'Your stone' : 'Red to throw';
  game.sub = game.turn === 'blue'
    ? 'Move mouse to aim · drag back for weight · A/D turn · release to deliver'
    : '';
}
function matchVerdict() {
  if (game.score.blue > game.score.red) return `You win ${game.score.blue}–${game.score.red}. The ice was yours.`;
  if (game.score.red > game.score.blue) return `Red wins ${game.score.red}–${game.score.blue}. Shake hands, run it back.`;
  return `Dead level ${game.score.blue}–${game.score.red}. An extra end would settle it.`;
}

// ---------- input ----------
function toGame(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
cv.addEventListener('mousemove', e => {
  const p = toGame(e); game.mouse = p;
  if (game.phase === 'aim') game.aimY = Math.max(SHEET.top + 30, Math.min(SHEET.bottom - 30, p.y));
  if (game.dragging) game.power = Math.max(0.12, Math.min(1, (SHEET.hackX + 260 - p.x) / 300 + 0.45));
  if (game.phase === 'slide' && !game.frozen) {
    game.brushTrail.push({ x: p.x, y: p.y, t: performance.now() });
    if (game.brushTrail.length > 26) game.brushTrail.shift();
  }
});
cv.addEventListener('mousedown', e => {
  if (game.phase === 'title') { resetMatch(); return; }
  if (game.phase === 'aim') { game.dragging = true; }
});
addEventListener('mouseup', () => {
  if (game.dragging && game.phase === 'aim') {
    game.dragging = false;
    throwStone('blue', game.power, game.aimY, game.spin);
    game.message = 'Away it goes — sweep with SPACE or scrub ahead of the stone!';
    game.sub = '';
  }
});
const keys = {};
addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') e.preventDefault();
  if (game.phase === 'title' && (e.key === 'Enter' || e.key === ' ')) resetMatch();
  else if (game.phase === 'end-done' && e.key === 'Enter') { game.end++; startEnd(); }
  else if (game.phase === 'match-done' && e.key === 'Enter') resetMatch();
  if (game.phase === 'aim') {
    if (e.key.toLowerCase() === 'a' || e.key.toLowerCase() === 'q') game.spin = Math.max(-1.6, game.spin - 0.4);
    if (e.key.toLowerCase() === 'd' || e.key.toLowerCase() === 'e') game.spin = Math.min(1.6, game.spin + 0.4);
    if (e.key === 'ArrowUp') game.power = Math.min(1, game.power + 0.03);
    if (e.key === 'ArrowDown') game.power = Math.max(0.12, game.power - 0.03);
  }
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

// ---------- update ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (game.phase === 'ai-think') {
    game.timer -= dt;
    if (game.timer <= 0) {
      const plan = planShot(game.stones, rng);
      game.message = plan.call; game.sub = '';
      throwStone('red', plan.power, plan.aimY, plan.spin);
    }
  }
  if (game.phase === 'slide' && !game.frozen) {
    const mine = [...game.stones].reverse().find(s => s.moving);
    const scrubbing = game.brushTrail.length > 3 &&
      performance.now() - game.brushTrail[game.brushTrail.length - 1].t < 90;
    game.sweeping = !!mine && mine.team === 'blue' && (keys[' '] || scrubbing);
    const brush = mine ? { x: mine.x + 46, y: mine.y } : null;
    if (game.sweeping && brush) game.brushTrail.push({ x: brush.x + (rng() - .5) * 30, y: brush.y + (rng() - .5) * 44, t: now });
    step(game.stones, dt, game.sweeping, brush);
    if (!anyMoving(game.stones)) afterSlide();
  }
  draw(now / 1000);
  requestAnimationFrame(frame);
}

// ---------- drawing ----------
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function draw(t) {
  // arena
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#12283f'); g.addColorStop(1, '#0a1826');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawSheet(t);
  drawStones();
  if (game.phase === 'aim') drawAim();
  if (game.phase === 'slide') drawBrush();
  drawHud();
  if (game.phase === 'title') drawTitle(t);
}
function drawSheet(t) {
  const { left, right, top, bottom, houseX, houseY, houseR } = SHEET;
  ctx.save();
  rr(left - 26, top - 30, right - left + 52, bottom - top + 60, 18);
  const ice = ctx.createLinearGradient(left, top, right, bottom);
  ice.addColorStop(0, '#dceef7'); ice.addColorStop(.55, '#cfe6f2'); ice.addColorStop(1, '#e8f4fa');
  ctx.fillStyle = ice; ctx.fill();
  ctx.clip();
  // pebbled ice speckle (deterministic)
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  for (let i = 0; i < 420; i++) {
    const x = left + ((i * 173) % (right - left));
    const y = top + ((i * 271) % (bottom - top));
    ctx.fillRect(x, y, 2, 2);
  }
  // lane lines
  ctx.strokeStyle = 'rgba(70,120,160,.35)'; ctx.lineWidth = 2;
  line(left, houseY, right, houseY);
  line(houseX, top, houseX, bottom);                       // tee line
  line(houseX - houseR - 92, top, houseX - houseR - 92, bottom); // hog line
  line(SHEET.hackX, top, SHEET.hackX, bottom);
  // house rings
  ring(houseX, houseY, houseR, '#2b6cb0');
  ring(houseX, houseY, houseR * .66, '#f4f8fb');
  ring(houseX, houseY, houseR * .38, '#c53030');
  ring(houseX, houseY, 13, '#f4f8fb');
  // hack
  ctx.fillStyle = '#33475b';
  rr(SHEET.hackX - 8, houseY - 26, 10, 52, 4); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2;
  rr(left - 26, top - 30, right - left + 52, bottom - top + 60, 18); ctx.stroke();
  label('HOG LINE', houseX - houseR - 92, bottom + 46, '#5b7d99', 12);
  label('TEE LINE', houseX, bottom + 46, '#5b7d99', 12);
  label('HACK', SHEET.hackX, bottom + 46, '#5b7d99', 12);
}
function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function ring(x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = fill; ctx.fill(); }
function label(text, x, y, color, size, align = 'center', bold = false) {
  ctx.fillStyle = color; ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align; ctx.fillText(text, x, y);
}
function drawStone(s, ghost = false) {
  const R = SHEET.stoneR;
  ctx.save(); ctx.translate(s.x, s.y);
  ctx.beginPath(); ctx.ellipse(3, 6, R, R * .82, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,40,60,.28)'; ctx.fill();
  const body = ctx.createRadialGradient(-6, -7, 3, 0, 0, R + 2);
  body.addColorStop(0, '#8d99a6'); body.addColorStop(.6, '#5b6773'); body.addColorStop(1, '#39434d');
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.fillStyle = body; ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, R * .78, 0, 7);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.rotate(s.angle || 0);
  ctx.beginPath(); ctx.arc(0, 0, R * .52, 0, 7);
  ctx.fillStyle = s.team === 'blue' ? '#2b6cb0' : '#c53030'; ctx.fill();
  ctx.fillStyle = '#e9eef2'; rr(-R * .52, -3.4, R * 1.04, 6.8, 3.4); ctx.fill();
  ctx.restore();
  if (ghost) { ctx.beginPath(); ctx.arc(s.x, s.y, R + 5, 0, 7); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]); }
}
function drawStones() { for (const s of game.stones) if (!s.out) drawStone(s); }
function drawAim() {
  const from = { x: SHEET.hackX, y: SHEET.houseY };
  drawStone({ ...makeStone('blue', from.x, from.y), angle: 0 }, true);
  // predicted curl path (same integrator, ghost stones)
  const ghost = shotStone('blue', game.power, game.aimY, game.spin);
  ctx.beginPath(); ctx.moveTo(ghost.x, ghost.y);
  for (let i = 0; i < 260 && ghost.moving; i++) {
    step([ghost], 1 / 30, false, null);
    if (i % 3 === 0) ctx.lineTo(ghost.x, ghost.y);
  }
  ctx.strokeStyle = 'rgba(43,108,176,.75)'; ctx.lineWidth = 3; ctx.setLineDash([9, 8]); ctx.stroke(); ctx.setLineDash([]);
  ctx.beginPath(); ctx.arc(ghost.x, ghost.y, 9, 0, 7);
  ctx.strokeStyle = '#2b6cb0'; ctx.lineWidth = 2.5; ctx.stroke();
  // weight meter
  const mx = 92, my = 648;
  label('WEIGHT', mx, my - 10, '#cfe3f2', 13, 'left', true);
  rr(mx, my, 300, 16, 8); ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
  rr(mx, my, 300 * game.power, 16, 8);
  ctx.fillStyle = game.power > .8 ? '#e05a4e' : game.power > .55 ? '#e8b34b' : '#57b06a'; ctx.fill();
  const turn = game.spin > .15 ? 'in-turn ↻' : game.spin < -.15 ? 'out-turn ↺' : 'straight';
  label(`TURN  ${turn}  (${game.spin.toFixed(1)})   A / D`, mx + 330, my + 14, '#cfe3f2', 15, 'left');
}
function drawBrush() {
  const now = performance.now();
  if (game.frozen) for (const p of game.brushTrail) p.t = now;
  game.brushTrail = game.brushTrail.filter(p => now - p.t < 650);
  for (const p of game.brushTrail) {
    const a = 1 - (now - p.t) / 650;
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 26, 12, .5, 0, 7);
    ctx.fillStyle = `rgba(255,255,255,${.34 * a})`; ctx.fill();
  }
  if (game.sweeping) label('SWEEPING!', 640, 94, '#ffe08a', 24, 'center', true);
}
function drawHud() {
  // scoreboard
  rr(392, 14, 496, 52, 12); ctx.fillStyle = 'rgba(8,20,34,.82)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.stroke();
  label('BLUE (YOU)', 452, 47, '#7db8e8', 17, 'center', true);
  label(String(game.score.blue), 548, 50, '#fff', 30, 'center', true);
  label(`END ${game.end}/${ENDS}`, 640, 47, '#cfe3f2', 16, 'center', true);
  label(String(game.score.red), 732, 50, '#fff', 30, 'center', true);
  label('RED (AI SKIP)', 828, 47, '#f0938a', 17, 'center', true);
  if (game.hammer) label('🔨 hammer', game.hammer === 'blue' ? 452 : 828, 62, '#ffe08a', 11);
  // stones remaining pips
  for (const [team, x0] of [['blue', 96], ['red', 1110]]) {
    label(team === 'blue' ? 'YOUR STONES' : 'RED STONES', x0 + 34, 44, '#9fc3dd', 12, 'center', true);
    for (let i = 0; i < STONES_PER_END; i++) {
      ctx.beginPath(); ctx.arc(x0 + i * 24, 62, 9, 0, 7);
      ctx.fillStyle = i < STONES_PER_END - game.thrown[team]
        ? (team === 'blue' ? '#2b6cb0' : '#c53030') : 'rgba(255,255,255,.14)';
      ctx.fill();
    }
  }
  if (game.message) label(game.message, 640, 684, '#f2f7fb', 23, 'center', true);
  if (game.sub) label(game.sub, 640, 708, '#a9c6da', 15);
}
function drawTitle(t) {
  ctx.fillStyle = 'rgba(6,16,28,.62)'; ctx.fillRect(0, 0, W, H);
  label('GRANITE & ICE', 640, 238, '#f4f8fb', 76, 'center', true);
  label('a curling match against the red skip', 640, 282, '#bcd6e8', 22);
  // decorative stones
  drawStone({ ...makeStone('blue', 520, 360), angle: t * .4 });
  drawStone({ ...makeStone('red', 640, 392), angle: -t * .3 });
  drawStone({ ...makeStone('blue', 760, 360), angle: t * .25 });
  label('Mouse aim · drag for weight · A/D turn · SPACE sweep', 640, 478, '#e6f0f7', 20);
  label('Three ends · four stones a side · closest to the button scores', 640, 510, '#a9c6da', 17);
  const pulse = .72 + .28 * Math.sin(t * 3);
  ctx.globalAlpha = pulse;
  label('CLICK OR PRESS ENTER TO PLAY', 640, 584, '#ffe08a', 26, 'center', true);
  ctx.globalAlpha = 1;
}

// ---------- screenshot scenes (deterministic, real renders) ----------
function setupShot() {
  game.score = { blue: 2, red: 1 }; game.end = 2; game.hammer = 'blue';
  game.thrown = { blue: 2, red: 2 };
  const place = (team, x, y, angle) => { const s = makeStone(team, x, y); s.angle = angle; game.stones.push(s); };
  place('red', SHEET.houseX - 34, SHEET.houseY - 28, .7);
  place('blue', SHEET.houseX + 18, SHEET.houseY + 12, 2.1);
  place('red', SHEET.houseX - 150, SHEET.houseY + 6, 1.2);   // guard
  place('blue', SHEET.houseX - 62, SHEET.houseY + 74, 3.4);
  if (shot === 'start') { game.phase = 'title'; game.stones = []; game.thrown = { blue: 0, red: 0 }; }
  if (shot === 'play') {
    game.phase = 'slide'; game.frozen = true;
    const s = shotStone('blue', .52, SHEET.houseY - 40, .9);
    s.x = 700; s.y = SHEET.houseY - 58; s.angle = 1.4; s.moving = false;
    game.stones.push(s); game.thrown.blue = 3;
    game.sweeping = true;
    for (let i = 0; i < 16; i++)
      game.brushTrail.push({ x: 716 + i * 7, y: s.y + Math.sin(i) * 16, t: performance.now() });
    game.message = 'Draw around the guard — sweep it home!';
  }
  if (shot === 'end') {
    game.phase = 'end-done'; game.thrown = { blue: 4, red: 4 };
    place('blue', SHEET.houseX - 8, SHEET.houseY - 44, .4);
    place('red', SHEET.houseX + 84, SHEET.houseY - 60, 2.8);
    game.message = 'Blue scores 2'; game.sub = 'Press ENTER for the next end.';
  }
}
if (shot) setupShot();
requestAnimationFrame(frame);
