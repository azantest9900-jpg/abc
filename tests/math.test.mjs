import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mat4LookAt,
  mat4Multiply,
  mat4RotationBetween,
  mat4Translation,
  transformPoint,
} from '../src/math.js';

function closeTo(actual, expected, epsilon = 1e-5) {
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} != ${expected}`);
}

test('translation moves a point in model space', () => {
  const point = transformPoint(mat4Translation([2, 3, 4]), [1, 1, 1]);
  closeTo(point[0], 3);
  closeTo(point[1], 4);
  closeTo(point[2], 5);
});

test('lookAt places the origin in front of the camera', () => {
  const view = mat4LookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
  const point = transformPoint(view, [0, 0, 0]);
  closeTo(point[0], 0);
  closeTo(point[1], 0);
  closeTo(point[2], -5);
});

test('matrix multiplication applies translation after rotation', () => {
  const translation = mat4Translation([1, 2, 3]);
  const rotation = mat4RotationBetween([0, 1, 0], [1, 0, 0]);
  const combined = mat4Multiply(translation, rotation);
  const point = transformPoint(combined, [0, 1, 0]);
  closeTo(point[0], 2);
  closeTo(point[1], 2);
  closeTo(point[2], 3);
});
