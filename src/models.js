import { createBox, createCylinder, createSphere, createTorus } from './geometry.js';
import {
  add,
  length,
  mat4Identity,
  mat4Multiply,
  mat4RotationBetween,
  mat4RotationX,
  mat4RotationZ,
  mat4Translation,
  scale,
  subtract,
  transformPoint,
} from './math.js';

export const VARIANTS = [
  {
    id: 'two-stroke',
    name: '2-Stroke',
    shortName: '2S',
    description: 'Port-based concept with a simplified valvetrain-free layout.',
    accent: '#f59e0b',
  },
  {
    id: 'four-stroke',
    name: '4-Stroke',
    shortName: '4S',
    description: 'Overhead valvetrain concept with spark ignition.',
    accent: '#38bdf8',
  },
  {
    id: 'diesel',
    name: 'Diesel',
    shortName: 'DSL',
    description: 'Compression-ignition concept with injection and turbo hardware.',
    accent: '#a78bfa',
  },
];

const C = {
  block: [0.30, 0.35, 0.41],
  blockLight: [0.38, 0.43, 0.49],
  head: [0.40, 0.45, 0.51],
  cover: [0.12, 0.18, 0.25],
  coverLight: [0.20, 0.28, 0.36],
  steel: [0.68, 0.72, 0.77],
  darkSteel: [0.35, 0.40, 0.46],
  liner: [0.25, 0.30, 0.36],
  piston: [0.82, 0.84, 0.86],
  rod: [0.58, 0.63, 0.69],
  crank: [0.72, 0.75, 0.79],
  valve: [0.76, 0.79, 0.83],
  spark: [0.94, 0.91, 0.82],
  injector: [0.94, 0.48, 0.20],
  intake: [0.20, 0.45, 0.65],
  exhaust: [0.55, 0.30, 0.22],
  turbo: [0.62, 0.66, 0.71],
  oil: [0.90, 0.58, 0.16],
  port: [0.08, 0.10, 0.14],
  fuelLine: [0.85, 0.65, 0.20],
  mount: [0.16, 0.20, 0.25],
};

const CYLINDER_X = [-1.65, -0.55, 0.55, 1.65];
const X_AXIS = mat4RotationZ(Math.PI / 2);
const Z_AXIS = mat4RotationX(Math.PI / 2);

function mesh(geometry, color, position = [0, 0, 0], rotation = mat4Identity()) {
  return { geometry, color, position, rotation };
}

function box(width, height, depth, color, position, rotation) {
  return mesh(createBox(width, height, depth), color, position, rotation);
}

function cylinder(radiusTop, radiusBottom, height, segments, color, position, rotation, caps = true) {
  return mesh(createCylinder(radiusTop, radiusBottom, height, segments, caps), color, position, rotation);
}

function cylinderBetween(start, end, radius, color, segments = 10) {
  const direction = subtract(end, start);
  const distance = length(direction);
  const midpoint = scale(add(start, end), 0.5);
  return mesh(
    createCylinder(radius, radius, distance, segments),
    color,
    midpoint,
    mat4RotationBetween([0, 1, 0], direction),
  );
}

function part(id, name, category, description, position, explode, meshes) {
  return { id, name, category, description, position, explode, meshes, visible: true };
}

function createCommonParts() {
  return [
    part(
      'block',
      'Cylinder block',
      'Structure',
      'Main casting that supports the cylinder liners, crankcase, and ancillary hardware. Illustrative geometry.',
      [0, 0, 0],
      [0, 0, -1.8],
      [
        box(4.6, 1.8, 1.7, C.block),
        ...CYLINDER_X.map((x) => box(0.08, 1.5, 1.78, C.blockLight, [x, 0, 0])),
      ],
    ),
    part(
      'liners',
      'Cylinder liners',
      'Internal',
      'Four illustrative cylinder walls. Hide the block or use the exploded view to inspect them.',
      [0, 0, 0],
      [0, 0.4, 1.8],
      CYLINDER_X.map((x) => cylinder(0.43, 0.43, 1.65, 16, C.liner, [x, 0, 0], undefined, false)),
    ),
    part(
      'head',
      'Cylinder head',
      'Structure',
      'Upper casting that closes the cylinder bores and carries the variant-specific gas-exchange hardware.',
      [0, 1.15, 0],
      [0, 1.4, 0],
      [box(4.6, 0.55, 1.7, C.head)],
    ),
    part(
      'oil-pan',
      'Oil pan',
      'Lubrication',
      'Lower sump that collects engine oil and connects to the lubrication system.',
      [0, -1.25, 0],
      [0, -2, 0],
      [
        box(4.2, 0.8, 1.4, C.darkSteel),
        box(3.8, 0.35, 1.2, C.block, [0, -0.55, 0]),
      ],
    ),
    part(
      'crankshaft',
      'Crankshaft and flywheel',
      'Rotating assembly',
      'Illustrative crankshaft, crank pins, front pulley, and flywheel. Explode the rotating assembly to inspect it.',
      [0, -0.65, 0],
      [0, -1.4, 0],
      [
        cylinder(0.14, 0.14, 5.4, 12, C.crank, [0, 0, 0], X_AXIS),
        ...CYLINDER_X.flatMap((x, index) => [
          box(0.18, 0.9, 0.25, C.crank, [x, 0, 0.18], mat4RotationX((index % 2 === 0 ? 1 : -1) * 0.45)),
          cylinder(0.12, 0.12, 0.45, 10, C.crank, [x, 0.3, 0.42], X_AXIS),
        ]),
        cylinder(0.45, 0.45, 0.18, 20, C.darkSteel, [-2.75, 0, 0], X_AXIS),
        cylinder(0.75, 0.75, 0.18, 24, C.steel, [2.75, 0, 0], X_AXIS),
        mesh(createTorus(0.62, 0.05, 24, 6), C.darkSteel, [2.86, 0, 0], X_AXIS),
      ],
    ),
    part(
      'pistons',
      'Pistons and rings',
      'Internal',
      'Four illustrative pistons with ring bands. Use component visibility or the exploded slider to reveal them.',
      [0, 0, 0],
      [0, 0.8, 1.8],
      CYLINDER_X.flatMap((x) => [
        cylinder(0.38, 0.38, 0.55, 16, C.piston, [x, 0.15, 0]),
        cylinder(0.40, 0.40, 0.07, 16, C.darkSteel, [x, 0.36, 0]),
      ]),
    ),
    part(
      'rods',
      'Connecting rods',
      'Internal',
      'Illustrative connecting rods linking the piston pins to the crank pins.',
      [0, 0, 0],
      [0, -0.2, 1.2],
      CYLINDER_X.flatMap((x) => [
        cylinderBetween([x, -0.35, 0.42], [x, 0.15, 0], 0.09, C.rod),
        cylinder(0.12, 0.12, 0.3, 10, C.rod, [x, 0.15, 0], Z_AXIS),
      ]),
    ),
    part(
      'intake',
      'Intake manifold',
      'Air system',
      'Illustrative intake plenum and four runners that distribute air to the cylinders.',
      [0, 0, 0],
      [0, 0.4, 2],
      [
        box(4.2, 0.35, 0.35, C.intake, [0, 1.25, 1.1]),
        ...CYLINDER_X.map((x) => cylinderBetween([x, 1.25, 1.1], [x, 1.1, 0.75], 0.12, C.intake)),
      ],
    ),
    part(
      'exhaust',
      'Exhaust manifold',
      'Air system',
      'Illustrative exhaust collectors and runners. Diesel versions also include turbo hardware.',
      [0, 0, 0],
      [0, 0.4, -2],
      [
        box(4.2, 0.35, 0.35, C.exhaust, [0, 1.25, -1.1]),
        ...CYLINDER_X.map((x) => cylinderBetween([x, 1.25, -1.1], [x, 1.1, -0.75], 0.12, C.exhaust)),
      ],
    ),
    part(
      'oil-filter',
      'Oil filter',
      'Lubrication',
      'External lubrication component shown as a serviceable cartridge.',
      [2.0, -0.8, 1.0],
      [1.2, -0.8, 1.2],
      [
        cylinder(0.28, 0.28, 0.7, 16, C.oil),
        cylinder(0.30, 0.30, 0.08, 16, C.darkSteel, [0, 0.39, 0]),
      ],
    ),
    part(
      'alternator',
      'Alternator',
      'Electrical',
      'Illustrative charging unit and front drive pulley.',
      [-2.2, 0.2, 1.1],
      [-1.2, 0.4, 1.2],
      [
        cylinder(0.35, 0.35, 0.5, 16, C.darkSteel, [0, 0, 0], X_AXIS),
        cylinder(0.22, 0.22, 0.12, 16, C.steel, [-0.35, 0, 0], X_AXIS),
      ],
    ),
    part(
      'mounts',
      'Engine mounts',
      'Structure',
      'Illustrative isolation mounts around the engine block.',
      [0, 0, 0],
      [0, -0.8, 0],
      [-1.8, 1.8].flatMap((x) => [-1.0, 1.0].map((z) => box(0.45, 0.25, 0.35, C.mount, [x, -0.85, z]))),
    ),
  ];
}

function createValveCover() {
  return part(
    'valve-cover',
    'Valve cover',
    'Top end',
    'Removable top cover with illustrative stiffening ribs and oil filler cap.',
    [0, 1.7, 0],
    [0, 2.5, 0],
    [
      box(4.4, 0.45, 1.5, C.cover),
      ...CYLINDER_X.map((x) => box(0.08, 0.08, 1.55, C.coverLight, [x, 0.27, 0])),
      cylinder(0.18, 0.18, 0.12, 16, C.oil, [1.6, 0.3, 0]),
    ],
  );
}

function createValvetrain() {
  const valves = CYLINDER_X.flatMap((x) => [-1, 1].map((side) => (
    cylinder(0.05, 0.14, 0.65, 8, C.valve, [x, 1.05, side * 0.35])
  )));
  return part(
    'valvetrain',
    'Camshaft and valves',
    'Valvetrain',
    'Illustrative overhead camshaft, lobes, and eight valves. Actual valve geometry requires MD 550 specifications.',
    [0, 0, 0],
    [0, 2.0, -0.8],
    [
      cylinder(0.12, 0.12, 4.8, 12, C.crank, [0, 1.5, -0.45], X_AXIS),
      ...CYLINDER_X.map((x) => cylinder(0.22, 0.22, 0.18, 12, C.steel, [x, 1.5, -0.35], X_AXIS)),
      ...valves,
    ],
  );
}

function createSparkPlugs() {
  return part(
    'spark-plugs',
    'Spark plugs',
    'Ignition',
    'Four illustrative spark plugs for the spark-ignition concepts.',
    [0, 0, 0],
    [0, 2.4, 0],
    CYLINDER_X.flatMap((x) => [
      cylinder(0.09, 0.09, 0.45, 10, C.spark, [x, 1.95, 0]),
      cylinder(0.12, 0.12, 0.18, 10, C.steel, [x, 1.65, 0]),
    ]),
  );
}

function createPorts() {
  return part(
    'ports',
    'Port windows',
    'Gas exchange',
    'Illustrative transfer and exhaust port openings for the 2-stroke concept; not a production port design.',
    [0, 0, 0],
    [0, 0, 2.2],
    CYLINDER_X.flatMap((x) => [
      box(0.55, 0.65, 0.06, C.port, [x, 0.05, 0.86]),
      box(0.55, 0.45, 0.06, C.port, [x, -0.45, -0.86]),
    ]),
  );
}

function createInjectors() {
  return part(
    'injectors',
    'Fuel injectors',
    'Fuel system',
    'Four illustrative direct-injection injectors for the diesel concept.',
    [0, 0, 0],
    [0, 2.4, 0],
    CYLINDER_X.flatMap((x) => [
      cylinder(0.07, 0.07, 0.65, 10, C.injector, [x, 1.75, 0]),
      cylinder(0.12, 0.12, 0.25, 10, C.steel, [x, 1.45, 0]),
    ]),
  );
}

function createTurbo() {
  return part(
    'turbo',
    'Turbocharger',
    'Air system',
    'Illustrative compressor, turbine, and center housing for the diesel concept.',
    [2.2, 1.4, -1.4],
    [1.5, 1.2, -1.5],
    [
      cylinder(0.45, 0.45, 0.35, 20, C.turbo, [0, 0, 0], Z_AXIS),
      mesh(createSphere(0.35, 16, 10), C.steel, [0, 0, 0.25]),
      cylinder(0.38, 0.38, 0.3, 16, C.exhaust, [0.65, 0, 0], X_AXIS),
      cylinder(0.10, 0.10, 1.0, 10, C.darkSteel, [0.25, 0, 0], X_AXIS),
    ],
  );
}

function createFuelSystem() {
  return part(
    'fuel-system',
    'Injection pump and lines',
    'Fuel system',
    'Illustrative injection pump and four high-pressure lines feeding the injectors.',
    [0, 0, 0],
    [-1.5, 1.5, 1.5],
    [
      box(0.6, 0.7, 0.5, C.darkSteel, [-2.0, 0.8, 1.0]),
      ...CYLINDER_X.map((x) => cylinderBetween([-2.0, 0.8, 1.0], [x, 1.75, 0], 0.025, C.fuelLine, 6)),
    ],
  );
}

function finalizePart(input) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const partMatrix = mat4Translation(input.position);

  for (const item of input.meshes) {
    const localMatrix = mat4Multiply(mat4Translation(item.position), item.rotation);
    const matrix = mat4Multiply(partMatrix, localMatrix);
    for (let index = 0; index < item.geometry.positions.length; index += 3) {
      const point = transformPoint(matrix, [
        item.geometry.positions[index],
        item.geometry.positions[index + 1],
        item.geometry.positions[index + 2],
      ]);
      for (let axis = 0; axis < 3; axis += 1) {
        min[axis] = Math.min(min[axis], point[axis]);
        max[axis] = Math.max(max[axis], point[axis]);
      }
    }
  }

  const center = scale(add(min, max), 0.5);
  const radius = Math.max(length(subtract(max, center)), 0.5);
  return { ...input, center, radius };
}

export function buildEngine(variantId = 'four-stroke') {
  const variant = VARIANTS.find((item) => item.id === variantId) || VARIANTS[1];
  const parts = createCommonParts();

  if (variant.id === 'two-stroke') {
    parts.push(createPorts(), createSparkPlugs());
  } else {
    parts.push(createValveCover(), createValvetrain());
    if (variant.id === 'diesel') {
      parts.push(createInjectors(), createTurbo(), createFuelSystem());
    } else {
      parts.push(createSparkPlugs());
    }
  }

  return { variant, parts: parts.map(finalizePart) };
}
