import { normalize } from './math.js';

function finishGeometry(positions, normals, indices) {
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

export function createBox(width, height, depth) {
  const x = width / 2;
  const y = height / 2;
  const z = depth / 2;
  const positions = [];
  const normals = [];
  const indices = [];

  function quad(corners, normal) {
    const offset = positions.length / 3;
    for (const corner of corners) {
      positions.push(...corner);
      normals.push(...normal);
    }
    indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
  }

  quad([[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]], [0, 0, 1]);
  quad([[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]], [0, 0, -1]);
  quad([[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]], [1, 0, 0]);
  quad([[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]], [-1, 0, 0]);
  quad([[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]], [0, 1, 0]);
  quad([[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]], [0, -1, 0]);

  return finishGeometry(positions, normals, indices);
}

export function createCylinder(radiusTop, radiusBottom, height, segments = 16, caps = true) {
  const positions = [];
  const normals = [];
  const indices = [];
  const slope = (radiusBottom - radiusTop) / Math.max(height, 1e-6);

  for (let index = 0; index <= segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const normal = normalize([cos, slope, sin]);
    positions.push(radiusBottom * cos, -height / 2, radiusBottom * sin);
    normals.push(...normal);
    positions.push(radiusTop * cos, height / 2, radiusTop * sin);
    normals.push(...normal);
  }

  for (let index = 0; index < segments; index += 1) {
    const bottom = index * 2;
    const top = bottom + 1;
    const nextBottom = bottom + 2;
    const nextTop = bottom + 3;
    indices.push(bottom, top, nextBottom, top, nextTop, nextBottom);
  }

  if (caps) {
    for (const isTop of [false, true]) {
      const radius = isTop ? radiusTop : radiusBottom;
      const y = isTop ? height / 2 : -height / 2;
      const normal = isTop ? [0, 1, 0] : [0, -1, 0];
      const center = positions.length / 3;
      positions.push(0, y, 0);
      normals.push(...normal);
      for (let index = 0; index <= segments; index += 1) {
        const angle = (index / segments) * Math.PI * 2;
        positions.push(radius * Math.cos(angle), y, radius * Math.sin(angle));
        normals.push(...normal);
      }
      for (let index = 0; index < segments; index += 1) {
        if (isTop) {
          indices.push(center, center + 1 + index, center + 2 + index);
        } else {
          indices.push(center, center + 2 + index, center + 1 + index);
        }
      }
    }
  }

  return finishGeometry(positions, normals, indices);
}

export function createSphere(radius, widthSegments = 16, heightSegments = 12) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let yIndex = 0; yIndex <= heightSegments; yIndex += 1) {
    const v = yIndex / heightSegments;
    const phi = v * Math.PI;
    for (let xIndex = 0; xIndex <= widthSegments; xIndex += 1) {
      const u = xIndex / widthSegments;
      const theta = u * Math.PI * 2;
      const normal = [
        Math.sin(phi) * Math.cos(theta),
        Math.cos(phi),
        Math.sin(phi) * Math.sin(theta),
      ];
      positions.push(radius * normal[0], radius * normal[1], radius * normal[2]);
      normals.push(...normal);
    }
  }

  for (let yIndex = 0; yIndex < heightSegments; yIndex += 1) {
    for (let xIndex = 0; xIndex < widthSegments; xIndex += 1) {
      const a = yIndex * (widthSegments + 1) + xIndex;
      const b = a + widthSegments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  return finishGeometry(positions, normals, indices);
}

export function createTorus(radius, tubeRadius, radialSegments = 24, tubularSegments = 8) {
  const positions = [];
  const normals = [];
  const indices = [];

  for (let radial = 0; radial <= radialSegments; radial += 1) {
    const u = (radial / radialSegments) * Math.PI * 2;
    const cosU = Math.cos(u);
    const sinU = Math.sin(u);
    for (let tubular = 0; tubular <= tubularSegments; tubular += 1) {
      const v = (tubular / tubularSegments) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      const normal = [cosV * cosU, sinV, cosV * sinU];
      positions.push(
        (radius + tubeRadius * cosV) * cosU,
        tubeRadius * sinV,
        (radius + tubeRadius * cosV) * sinU,
      );
      normals.push(...normal);
    }
  }

  for (let radial = 0; radial < radialSegments; radial += 1) {
    for (let tubular = 0; tubular < tubularSegments; tubular += 1) {
      const a = radial * (tubularSegments + 1) + tubular;
      const b = a + tubularSegments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }

  return finishGeometry(positions, normals, indices);
}
