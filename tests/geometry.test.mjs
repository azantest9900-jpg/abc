import test from 'node:test';
import assert from 'node:assert/strict';
import { createBeveledBox, createBox } from '../src/geometry.js';

test('beveled boxes add chamfer geometry while preserving valid indices', () => {
  const box = createBox(2, 1, 1);
  const beveled = createBeveledBox(2, 1, 1, 0.1);
  assert.ok(beveled.positions.length > box.positions.length);
  assert.equal(beveled.positions.length, beveled.normals.length);
  assert.ok(beveled.positions.every(Number.isFinite));
  assert.ok(beveled.normals.every(Number.isFinite));
  const vertexCount = beveled.positions.length / 3;
  assert.ok(beveled.indices.every((index) => index >= 0 && index < vertexCount));
});
