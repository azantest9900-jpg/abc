import test from 'node:test';
import assert from 'node:assert/strict';
import { CRANK_PHASES, ROD_LENGTH, getCrankPin, getInitialPositions, getPistonPin } from '../src/kinematics.js';
import { length, subtract } from '../src/math.js';

const cylinderX = [-1.65, -0.55, 0.55, 1.65];

function closeTo(actual, expected, epsilon = 1e-5) {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} != ${expected}`);
}

for (let index = 0; index < CRANK_PHASES.length; index += 1) {
  test(`cylinder ${index + 1} preserves connecting-rod length through a full cycle`, () => {
    const x = cylinderX[index];
    const phase = CRANK_PHASES[index];
    const initial = getInitialPositions(x, phase);
    for (const angle of [0, 0.3, 1.2, Math.PI, 4.5, Math.PI * 2]) {
      const crank = getCrankPin(x, phase, angle);
      const piston = getPistonPin(x, phase, angle);
      closeTo(length(subtract(piston, crank)), ROD_LENGTH);
      closeTo(piston[2], 0);
    }
    const finalCrank = getCrankPin(x, phase, Math.PI * 2);
    const finalPiston = getPistonPin(x, phase, Math.PI * 2);
    closeTo(finalCrank[1], initial.crank[1]);
    closeTo(finalCrank[2], initial.crank[2]);
    closeTo(finalPiston[1], initial.piston[1]);
  });
}

test('crank phases produce different initial piston positions', () => {
  const first = getInitialPositions(cylinderX[0], CRANK_PHASES[0]);
  const second = getInitialPositions(cylinderX[1], CRANK_PHASES[1]);
  assert.ok(Math.abs(first.piston[1] - second.piston[1]) > 0.1);
});
