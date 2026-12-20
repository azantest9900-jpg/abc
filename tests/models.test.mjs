import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEngine, VARIANTS } from '../src/models.js';

for (const variant of VARIANTS) {
  test(`${variant.id} builds valid opposed-engine geometry and variant-specific parts`, () => {
    const scene = buildEngine(variant.id);
    assert.equal(scene.variant.id, variant.id);
    const ids = new Set(scene.parts.map((part) => part.id));

    for (const id of [
      'crankcase',
      'barrels-right',
      'barrels-left',
      'heads-right',
      'heads-left',
      'crankshaft',
      'oil-pan',
      'manifolds',
      'electrical',
      'starter',
      'gaskets',
      'service',
      'mounts',
      'oil-filter',
      'piston-1',
      'rod-1',
    ]) {
      assert.ok(ids.has(id));
    }

    if (variant.id === 'two-stroke') {
      assert.ok(ids.has('reed-valve'));
      assert.ok(ids.has('spark-plugs'));
      assert.ok(!ids.has('camshaft'));
      assert.ok(!ids.has('valve-pair-1'));
      assert.ok(!ids.has('turbo'));
      assert.ok(!ids.has('injectors'));
    }
    if (variant.id === 'four-stroke') {
      assert.ok(ids.has('camshaft'));
      assert.ok(ids.has('valvetrain'));
      assert.ok(ids.has('valve-pair-1'));
      assert.ok(ids.has('timing'));
      assert.ok(ids.has('spark-plugs'));
      assert.ok(!ids.has('injectors'));
      assert.ok(!ids.has('turbo'));
    }
    if (variant.id === 'diesel') {
      assert.ok(ids.has('camshaft'));
      assert.ok(ids.has('valve-pair-1'));
      assert.ok(ids.has('injectors'));
      assert.ok(ids.has('fuel-system'));
      assert.ok(ids.has('turbo'));
      assert.ok(ids.has('diesel-auxiliary'));
      assert.ok(!ids.has('spark-plugs'));
    }

    assert.ok(scene.parts.find((part) => part.id === 'barrels-right').explode[2] > 0);
    assert.ok(scene.parts.find((part) => part.id === 'barrels-left').explode[2] < 0);

    for (const part of scene.parts) {
      assert.ok(part.center.every(Number.isFinite));
      assert.ok(part.radius > 0);
      assert.ok(part.meshes.length > 0);
      if (part.id === 'crankshaft' || part.id === 'camshaft') {
        assert.equal(part.animation.axis, 'x');
      }
      if (part.id.startsWith('piston-')) {
        assert.equal(part.animation.type, 'piston');
        assert.ok(part.animation.cylinder);
      }
      if (part.id.startsWith('rod-')) {
        assert.equal(part.animation.type, 'rod');
        assert.ok(part.animation.cylinder);
      }
      if (part.id.startsWith('valve-pair-')) {
        assert.equal(part.animation.type, 'valve');
        assert.ok(part.animation.cylinder);
      }
      for (const mesh of part.meshes) {
        const { positions, normals, indices } = mesh.geometry;
        assert.equal(positions.length, normals.length);
        assert.equal(positions.length % 3, 0);
        assert.ok(positions.every(Number.isFinite));
        assert.ok(normals.every(Number.isFinite));
        const vertexCount = positions.length / 3;
        assert.ok(vertexCount <= 65535);
        assert.ok(indices.every((index) => index >= 0 && index < vertexCount));
      }
    }
  });
}
