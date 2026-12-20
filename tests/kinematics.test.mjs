import test from 'node:test';
import assert from 'node:assert/strict';
import { CYLINDERS, ROD_LENGTH, getCrankPin, getInitialPositions, getPistonPin } from '../src/kinematics.js';
import { length, subtract } from '../src/math.js';

function closeTo(actual, expected, epsilon = 1e-5) {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} != ${expected}`);
}

for (let index = 0; index < CYLINDERS.length; index += 1) {
  test(`opposed cylinder ${index + 1} preserves connecting-rod length through a full cycle`, () => {
    const cylinder = CYLINDERS[index];
    const initial = getInitialPositions(cylinder);
    for (const angle of [0, 0.3, 1.2, Math.PI, 4.5, Math.PI * 2]) {
      const crank = getCrankPin(cylinder, angle);
      const piston = getPistonPin(cylinder, angle);
      closeTo(length(subtract(piston, crank)), ROD_LENGTH);
      closeTo(piston[1], 0);
      assert.equal(Math.sign(piston[2] - crank[2]), cylinder.bank);
    }
    const finalCrank = getCrankPin(cylinder, Math.PI * 2);
    const finalPiston = getPistonPin(cylinder, Math.PI * 2);
    closeTo(finalCrank[1], initial.crank[1]);
    closeTo(finalCrank[2], initial.crank[2]);
    closeTo(finalPiston[2], initial.piston[2]);
  });
}

test('opposed banks place pistons on opposite sides', () => {
  const right = getInitialPositions(CYLINDERS[0]).piston;
  const left = getInitialPositions(CYLINDERS[2]).piston;
  assert.ok(right[2] > 0);
  assert.ok(left[2] < 0);
});
