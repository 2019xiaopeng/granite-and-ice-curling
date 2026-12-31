// Pure curling physics: friction, curl, sweeping and stone collisions.
// No DOM access here, so the same code runs under Node for the test suite.

export const SHEET = {
  left: 70, right: 1210, top: 96, bottom: 624,
  houseX: 1028, houseY: 360, houseR: 118,
  hackX: 168, stoneR: 17,
};

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, moving: false, out: false, swept: 0 };
}

export function speed(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone one step. `sweeping` is true while the player's brush
// works the ice in front of their own moving stone: it lowers friction and
// straightens the curl, exactly the trade-off a real sweeper makes.
export function step(stones, dt, sweeping, brush) {
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const v = speed(s);
    if (v < 4) { s.vx = 0; s.vy = 0; s.moving = false; continue; }
    const ux = s.vx / v, uy = s.vy / v;
    const beingSwept = sweeping && brush && Math.hypot(s.x - brush.x, s.y - brush.y) < 120;
    if (beingSwept) s.swept += dt;
    const friction = beingSwept ? 84 : 120;               // px/s^2 of drag
    const curl = s.spin * (beingSwept ? 6 : 14) * Math.min(1, v / 160);
    // Curl acts perpendicular to travel; spin sign picks the side.
    s.vx += (-uy * curl - ux * friction) * dt;
    s.vy += (ux * curl - uy * friction) * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 0.9;
    if (s.x < SHEET.left - 30 || s.x > SHEET.right + 26 ||
        s.y < SHEET.top + 6 || s.y > SHEET.bottom - 6) {
      if (s.x > SHEET.right + 26 || s.y < SHEET.top + 6 || s.y > SHEET.bottom - 6) s.out = true;
    }
  }
  collide(stones);
}

export function collide(stones) {
  const R = SHEET.stoneR;
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      const a = stones[i], b = stones[j];
      if (a.out || b.out) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d === 0 || d >= R * 2) continue;
      const nx = dx / d, ny = dy / d;
      const overlap = (R * 2 - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      // Equal-mass elastic exchange along the line of centres, lightly damped.
      const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (rel <= 0) continue;
      const impulse = rel * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      b.spin += a.spin * 0.25;
      a.moving = speed(a) > 4;
      b.moving = true;
    }
  }
}

export function anyMoving(stones) { return stones.some(s => s.moving && !s.out); }

// Curling scoring: only the team with the closest stone scores, one point per
// stone inside the house that beats the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter(s => !s.out && Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) <= SHEET.houseR + SHEET.stoneR * 0.4)
    .map(s => ({ team: s.team, d: Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY) }))
    .sort((p, q) => p.d - q.d);
  if (!inHouse.length) return { team: null, points: 0 };
  const winner = inHouse[0].team;
  let points = 0;
  for (const s of inHouse) {
    if (s.team !== winner) break;
    points++;
  }
  return { team: winner, points };
}

export function shotStone(team, power, aimY, spin) {
  const s = makeStone(team, SHEET.hackX, SHEET.houseY);
  const dx = SHEET.houseX - SHEET.hackX;
  const dy = aimY - SHEET.houseY;
  const len = Math.hypot(dx, dy);
  const v = 260 + power * 380; // power 0..1 -> release speed px/s
  s.vx = (dx / len) * v;
  s.vy = (dy / len) * v;
  s.spin = spin;
  s.moving = true;
  return s;
}
