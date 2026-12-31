import assert from 'node:assert';
import { SHEET, makeStone, step, anyMoving, scoreEnd, shotStone } from '../game/src/physics.js';
import { planShot } from '../game/src/ai.js';

// A draw-weight stone reaches the house and stops.
{
  const s = shotStone('blue', 0.52, SHEET.houseY, 0);
  for (let i = 0; i < 60 * 20 && s.moving; i++) step([s], 1 / 60, false, null);
  assert.equal(s.moving, false);
  assert.ok(Math.abs(s.x - SHEET.houseX) < 190, `draw stopped at x=${s.x}`);
}
// Spin curls the stone sideways; sweeping straightens and extends it.
{
  const plain = shotStone('blue', 0.52, SHEET.houseY, 1.2);
  const swept = shotStone('blue', 0.52, SHEET.houseY, 1.2);
  for (let i = 0; i < 60 * 20; i++) {
    step([plain], 1 / 60, false, null);
    step([swept], 1 / 60, true, { x: swept.x + 40, y: swept.y });
    if (!plain.moving && !swept.moving) break;
  }
  assert.ok(Math.abs(plain.y - SHEET.houseY) > 12, 'spin should curl');
  assert.ok(swept.x > plain.x, 'sweeping should carry farther');
}
// Takeout transfers momentum to the target.
{
  const target = makeStone('red', 900, SHEET.houseY);
  const hitter = shotStone('blue', 0.9, SHEET.houseY, 0);
  const stones = [target, hitter];
  for (let i = 0; i < 60 * 20 && anyMoving(stones); i++) step(stones, 1 / 60, false, null);
  assert.ok(target.x > 930, `target moved to ${target.x}`);
}
// Scoring: closest team counts only stones beating the opponent's best.
{
  const b1 = makeStone('blue', SHEET.houseX + 10, SHEET.houseY);
  const b2 = makeStone('blue', SHEET.houseX - 40, SHEET.houseY);
  const r1 = makeStone('red', SHEET.houseX + 70, SHEET.houseY);
  assert.deepEqual(scoreEnd([b1, b2, r1]), { team: 'blue', points: 2 });
  assert.deepEqual(scoreEnd([]), { team: null, points: 0 });
}
// AI plans a legal shot.
{
  const plan = planShot([], () => 0.5);
  assert.ok(plan.power > 0 && plan.power <= 1);
}
console.log('all physics tests passed');
