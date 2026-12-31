// The opposing skip: reads the house, picks draw / guard / takeout, and
// throws with human error that grows when the shot is ambitious.
import { SHEET, scoreEnd } from './physics.js';

function bestOf(stones, team) {
  let best = null;
  for (const s of stones) {
    if (s.out || s.team !== team) continue;
    const d = Math.hypot(s.x - SHEET.houseX, s.y - SHEET.houseY);
    if (!best || d < best.d) best = { s, d };
  }
  return best;
}

export function planShot(stones, rng) {
  const mine = bestOf(stones, 'red');
  const theirs = bestOf(stones, 'blue');
  const standing = scoreEnd(stones);
  let kind = 'draw';
  if (theirs && theirs.d < 70 && (!mine || mine.d > theirs.d)) kind = 'takeout';
  else if (standing.team === 'red' && stones.length >= 4) kind = 'guard';

  const err = () => (rng() + rng() - 1); // triangular, centred on 0
  if (kind === 'takeout' && theirs) {
    return {
      kind,
      power: 0.86 + err() * 0.05,
      aimY: theirs.s.y + err() * 26,
      spin: err() * 0.4,
      call: 'Takeout called — weight up, hit the blue stone.',
    };
  }
  if (kind === 'guard') {
    return {
      kind,
      power: 0.34 + err() * 0.04,
      aimY: SHEET.houseY + err() * 40,
      spin: err() * 0.8,
      call: 'Guard out front. Make them come around.',
    };
  }
  return {
    kind,
    power: 0.52 + err() * 0.045,
    aimY: SHEET.houseY + err() * 54,
    spin: (rng() < 0.5 ? -1 : 1) * (0.5 + rng() * 0.7),
    call: 'Draw to the button.',
  };
}
