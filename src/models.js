import { createBeveledBox, createBox, createCylinder, createSphere, createTorus } from './geometry.js';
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
import { CRANK_PHASES, CRANK_PIN_OFFSET, ROD_LENGTH, getInitialPositions, rotateX } from './kinematics.js';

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
  hose: [0.10, 0.12, 0.14],
  wire: [0.08, 0.09, 0.11],
  copper: [0.75, 0.45, 0.20],
};

const M = {
  casting: { specular: 0.16, shininess: 16 },
  painted: { specular: 0.28, shininess: 24 },
  steel: { specular: 0.48, shininess: 48 },
  rubber: { specular: 0.05, shininess: 8 },
};

const CYLINDER_X = [-1.65, -0.55, 0.55, 1.65];
const X_AXIS = mat4RotationZ(Math.PI / 2);
const Z_AXIS = mat4RotationX(Math.PI / 2);

function mesh(geometry, color, position = [0, 0, 0], rotation = mat4Identity(), material = M.painted) {
  return { geometry, color, position, rotation, material };
}

function box(width, height, depth, color, position, rotation, material = M.painted) {
  return mesh(createBox(width, height, depth), color, position, rotation, material);
}

function beveledBox(width, height, depth, bevel, color, position, rotation, material = M.casting) {
  return mesh(createBeveledBox(width, height, depth, bevel), color, position, rotation, material);
}

function cylinder(radiusTop, radiusBottom, height, segments, color, position, rotation, caps = true, material = M.steel) {
  return mesh(createCylinder(radiusTop, radiusBottom, height, segments, caps), color, position, rotation, material);
}

function cylinderBetween(start, end, radius, color, segments = 12, material = M.steel) {
  const direction = subtract(end, start);
  const distance = length(direction);
  const midpoint = scale(add(start, end), 0.5);
  return mesh(
    createCylinder(radius, radius, distance, segments),
    color,
    midpoint,
    mat4RotationBetween([0, 1, 0], direction),
    material,
  );
}

function part(id, name, category, description, position, explode, meshes) {
  return { id, name, category, description, position, explode, meshes, visible: true };
}

function createPiston(x, index) {
  const phase = CRANK_PHASES[index];
  const initial = getInitialPositions(x, phase);
  const yOffset = initial.piston[1] - 0.15;
  const piston = part(
    `piston-${index + 1}`,
    `Piston ${index + 1}`,
    'Internal',
    'Illustrative piston with rings and pin, animated using slider-crank kinematics.',
    [0, 0, 0],
    [0, 0.8, 1.8],
    [
      cylinder(0.38, 0.38, 0.55, 24, C.piston, [x, 0.15 + yOffset, 0]),
      cylinder(0.40, 0.40, 0.07, 24, C.darkSteel, [x, 0.36 + yOffset, 0]),
      cylinder(0.40, 0.40, 0.05, 24, C.darkSteel, [x, 0.27 + yOffset, 0]),
      cylinder(0.30, 0.30, 0.08, 20, C.piston, [x, 0.46 + yOffset, 0]),
      cylinder(0.10, 0.10, 0.5, 12, C.darkSteel, [x, 0.15 + yOffset, 0], Z_AXIS),
    ],
  );
  piston.animation = { type: 'piston', x, phase, initialPistonY: initial.piston[1] };
  return piston;
}

function createRod(x, index) {
  const phase = CRANK_PHASES[index];
  const initial = getInitialPositions(x, phase);
  const rod = part(
    `rod-${index + 1}`,
    `Connecting rod ${index + 1}`,
    'Internal',
    'Illustrative connecting rod with big-end and small-end caps, animated to follow the crank and piston pins.',
    [0, 0, 0],
    [0, -0.2, 1.2],
    [
      cylinderBetween(initial.crank, initial.piston, 0.09, C.rod),
      cylinder(0.15, 0.15, 0.50, 12, C.rod, initial.crank, X_AXIS),
      cylinder(0.12, 0.12, 0.3, 12, C.rod, initial.piston, Z_AXIS),
    ],
  );
  rod.animation = {
    type: 'rod',
    x,
    phase,
    initialMidpoint: initial.midpoint,
    initialDirection: initial.direction,
  };
  return rod;
}

function createValvePair(x, index) {
  const pair = part(
    `valve-pair-${index + 1}`,
    `Valves ${index + 1}`,
    'Valvetrain',
    'Illustrative intake and exhaust valves with springs, animated with camshaft-timed lift.',
    [0, 0, 0],
    [0, 2.0, -0.8],
    [-1, 1].flatMap((side) => [
      cylinder(0.05, 0.14, 0.65, 12, C.valve, [x, 1.05, side * 0.35]),
      cylinder(0.08, 0.08, 0.22, 10, C.darkSteel, [x, 1.28, side * 0.35]),
    ]),
  );
  pair.animation = { type: 'valve', phase: CRANK_PHASES[index], speed: 0.5, lift: 0.12 };
  return pair;
}

function createCommonParts() {
  return [
    part(
      'block',
      'Cylinder block',
      'Structure',
      'Main casting with chamfered edges, stiffening ribs, and illustrative core plugs. Geometry is not CAD-accurate.',
      [0, 0, 0],
      [0, 0, -1.8],
      [
        beveledBox(4.6, 1.8, 1.7, 0.12, C.block),
        ...CYLINDER_X.map((x) => box(0.08, 1.5, 1.78, C.blockLight, [x, 0, 0], undefined, M.casting)),
        ...CYLINDER_X.map((x) => cylinder(0.16, 0.16, 0.06, 16, C.darkSteel, [x, 0, 0.91], Z_AXIS, true, M.casting)),
        ...CYLINDER_X.map((x) => cylinder(0.16, 0.16, 0.06, 16, C.darkSteel, [x, 0, -0.91], Z_AXIS, true, M.casting)),
        ...[-1.1, 1.1].map((x) => cylinder(0.08, 0.08, 0.06, 12, C.steel, [x, -0.55, 0.86], Z_AXIS)),
      ],
    ),
    part(
      'liners',
      'Cylinder liners',
      'Internal',
      'Four illustrative cylinder walls with smoother bore surfaces. Hide the block or use the exploded view to inspect them.',
      [0, 0, 0],
      [0, 0.4, 1.8],
      CYLINDER_X.map((x) => cylinder(0.43, 0.43, 1.65, 24, C.liner, [x, 0, 0], undefined, false, M.casting)),
    ),
    part(
      'head',
      'Cylinder head',
      'Structure',
      'Upper chamfered casting with eight illustrative head bolts and variant-specific gas-exchange hardware.',
      [0, 1.15, 0],
      [0, 1.4, 0],
      [
        beveledBox(4.6, 0.55, 1.7, 0.07, C.head),
        ...[-1.9, -0.65, 0.65, 1.9].flatMap((x) => [-0.62, 0.62].map((z) => (
          cylinder(0.07, 0.07, 0.12, 12, C.steel, [x, 0.32, z])
        ))),
      ],
    ),
    part(
      'oil-pan',
      'Oil pan',
      'Lubrication',
      'Lower chamfered sump with a stiffening step and illustrative flange bolts.',
      [0, -1.25, 0],
      [0, -2, 0],
      [
        beveledBox(4.2, 0.8, 1.4, 0.08, C.darkSteel),
        beveledBox(3.8, 0.35, 1.2, 0.06, C.block, [0, -0.55, 0]),
        ...[-1.8, 1.8].flatMap((x) => [-0.55, 0.55].map((z) => (
          cylinder(0.05, 0.05, 0.08, 10, C.steel, [x, 0.43, z])
        ))),
      ],
    ),
    part(
      'crankshaft',
      'Crankshaft and flywheel',
      'Rotating assembly',
      'Illustrative crankshaft, crank pins, front pulley, flywheel, and ring gear with smoother rotating surfaces.',
      [0, -0.65, 0],
      [0, -1.4, 0],
      [
        cylinder(0.14, 0.14, 5.4, 20, C.crank, [0, 0, 0], X_AXIS),
        ...CYLINDER_X.flatMap((x, index) => {
          const phase = CRANK_PHASES[index];
          const offset = rotateX(CRANK_PIN_OFFSET, phase);
          return [
            box(0.18, 0.9, 0.25, C.crank, [x, offset[1] * 0.5, offset[2] * 0.5], mat4RotationX(phase), M.steel),
            cylinder(0.12, 0.12, 0.45, 16, C.crank, [x, offset[1], offset[2]], X_AXIS),
          ];
        }),
        cylinder(0.45, 0.45, 0.18, 28, C.darkSteel, [-2.75, 0, 0], X_AXIS),
        cylinder(0.75, 0.75, 0.18, 32, C.steel, [2.75, 0, 0], X_AXIS),
        mesh(createTorus(0.62, 0.05, 32, 8), C.darkSteel, [2.86, 0, 0], X_AXIS, M.steel),
      ],
    ),
    ...CYLINDER_X.map((x, index) => createPiston(x, index)),
    ...CYLINDER_X.map((x, index) => createRod(x, index)),
    part(
      'intake',
      'Intake manifold',
      'Air system',
      'Illustrative intake plenum, four runners, and bolted runner flanges.',
      [0, 0, 0],
      [0, 0.4, 2],
      [
        beveledBox(4.2, 0.35, 0.35, 0.05, C.intake, [0, 1.25, 1.1], undefined, M.painted),
        ...CYLINDER_X.map((x) => cylinderBetween([x, 1.25, 1.1], [x, 1.1, 0.75], 0.12, C.intake, 12, M.painted)),
        ...CYLINDER_X.map((x) => cylinder(0.16, 0.16, 0.08, 16, C.intake, [x, 1.1, 0.75], Z_AXIS, true, M.painted)),
        cylinder(0.28, 0.28, 0.30, 24, C.intake, [-2.35, 1.25, 1.1], X_AXIS, true, M.painted),
        cylinder(0.32, 0.32, 0.06, 24, C.darkSteel, [-2.52, 1.25, 1.1], X_AXIS),
      ],
    ),
    part(
      'exhaust',
      'Exhaust manifold',
      'Air system',
      'Illustrative exhaust collectors, runners, and heat-resistant flanges. Diesel versions also include turbo hardware.',
      [0, 0, 0],
      [0, 0.4, -2],
      [
        beveledBox(4.2, 0.35, 0.35, 0.05, C.exhaust, [0, 1.25, -1.1], undefined, M.casting),
        ...CYLINDER_X.map((x) => cylinderBetween([x, 1.25, -1.1], [x, 1.1, -0.75], 0.12, C.exhaust, 12, M.casting)),
        ...CYLINDER_X.map((x) => cylinder(0.16, 0.16, 0.08, 16, C.exhaust, [x, 1.1, -0.75], Z_AXIS, true, M.casting)),
      ],
    ),
    part(
      'oil-filter',
      'Oil filter',
      'Lubrication',
      'External lubrication component shown as a serviceable cartridge with a metal end cap.',
      [2.0, -0.8, 1.0],
      [1.2, -0.8, 1.2],
      [
        cylinder(0.28, 0.28, 0.7, 24, C.oil, [0, 0, 0], undefined, true, M.painted),
        cylinder(0.30, 0.30, 0.08, 20, C.darkSteel, [0, 0.39, 0]),
        cylinder(0.22, 0.22, 0.15, 20, C.darkSteel, [0, -0.42, 0]),
      ],
    ),
    part(
      'alternator',
      'Alternator',
      'Electrical',
      'Illustrative charging unit with housing ribs and a front drive pulley.',
      [-2.2, 0.2, 1.1],
      [-1.2, 0.4, 1.2],
      [
        cylinder(0.35, 0.35, 0.5, 24, C.darkSteel, [0, 0, 0], X_AXIS),
        mesh(createTorus(0.36, 0.025, 24, 6), C.steel, [-0.15, 0, 0], X_AXIS),
        mesh(createTorus(0.36, 0.025, 24, 6), C.steel, [0.15, 0, 0], X_AXIS),
        cylinder(0.22, 0.22, 0.12, 20, C.steel, [-0.35, 0, 0], X_AXIS),
      ],
    ),
    part(
      'mounts',
      'Engine mounts',
      'Structure',
      'Illustrative isolation mounts with rubber damping pads around the engine block.',
      [0, 0, 0],
      [0, -0.8, 0],
      [-1.8, 1.8].flatMap((x) => [-1.0, 1.0].map((z) => box(0.45, 0.25, 0.35, C.mount, [x, -0.85, z], undefined, M.rubber))),
    ),
  ];
}

function createValveCover() {
  return part(
    'valve-cover',
    'Valve cover',
    'Top end',
    'Removable chamfered cover with stiffening ribs, eight cover bolts, and an oil filler cap.',
    [0, 1.7, 0],
    [0, 2.5, 0],
    [
      beveledBox(4.4, 0.45, 1.5, 0.06, C.cover, [0, 0, 0], undefined, M.painted),
      ...CYLINDER_X.map((x) => box(0.08, 0.08, 1.55, C.coverLight, [x, 0.27, 0], undefined, M.painted)),
      ...[-1.9, -0.65, 0.65, 1.9].flatMap((x) => [-0.62, 0.62].map((z) => (
        cylinder(0.055, 0.055, 0.08, 10, C.steel, [x, 0.27, z])
      ))),
      cylinder(0.18, 0.18, 0.12, 20, C.oil, [1.6, 0.3, 0], undefined, true, M.painted),
    ],
  );
}

function createCamshaft() {
  const camshaft = part(
    'camshaft',
    'Camshaft and lobes',
    'Valvetrain',
    'Illustrative overhead camshaft and lobes. Enable animation to rotate the camshaft around its axis.',
    [0, 1.5, -0.45],
    [0, 2.0, -0.8],
    [
      cylinder(0.12, 0.12, 4.8, 20, C.crank, [0, 0, 0], X_AXIS),
      ...CYLINDER_X.map((x) => cylinder(0.22, 0.22, 0.18, 16, C.steel, [x, 0, 0.10], X_AXIS)),
    ],
  );
  camshaft.animation = { axis: 'x', speed: 0.5, pivot: [0, 0, 0] };
  return camshaft;
}

function createValvetrain() {
  return part(
    'valvetrain',
    'Valve guides and bearing caps',
    'Valvetrain',
    'Illustrative camshaft bearing caps and valve guides. Individual valve pairs are animated separately.',
    [0, 0, 0],
    [0, 2.0, -0.8],
    CYLINDER_X.map((x) => beveledBox(0.28, 0.28, 0.35, 0.03, C.head, [x, 1.5, -0.45], undefined, M.casting)),
  );
}

function createSparkPlugs() {
  return part(
    'spark-plugs',
    'Spark plugs',
    'Ignition',
    'Four illustrative spark plugs with ceramic insulators and hex metal bases.',
    [0, 0, 0],
    [0, 2.4, 0],
    CYLINDER_X.flatMap((x) => [
      cylinder(0.09, 0.09, 0.45, 14, C.spark, [x, 1.95, 0], undefined, true, M.painted),
      cylinder(0.12, 0.12, 0.18, 14, C.steel, [x, 1.65, 0]),
      cylinder(0.14, 0.14, 0.10, 6, C.darkSteel, [x, 1.56, 0]),
      cylinder(0.12, 0.12, 0.30, 16, C.darkSteel, [x, 2.15, 0.45]),
      cylinderBetween([x, 2.15, 0.45], [x, 1.95, 0], 0.025, C.wire, 6, M.rubber),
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
      box(0.55, 0.65, 0.06, C.port, [x, 0.05, 0.86], undefined, M.casting),
      box(0.55, 0.45, 0.06, C.port, [x, -0.45, -0.86], undefined, M.casting),
    ]),
  );
}

function createInjectors() {
  return part(
    'injectors',
    'Fuel injectors',
    'Fuel system',
    'Four illustrative direct-injection injectors with metal bodies and service caps.',
    [0, 0, 0],
    [0, 2.4, 0],
    CYLINDER_X.flatMap((x) => [
      cylinder(0.07, 0.07, 0.65, 14, C.injector, [x, 1.75, 0], undefined, true, M.painted),
      cylinder(0.12, 0.12, 0.25, 14, C.steel, [x, 1.45, 0]),
      cylinder(0.09, 0.09, 0.12, 10, C.darkSteel, [x, 2.08, 0]),
    ]),
  );
}

function createTurbo() {
  return part(
    'turbo',
    'Turbocharger',
    'Air system',
    'Illustrative compressor, turbine, center housing, ring detail, wastegate, and connecting pipes.',
    [2.2, 1.4, -1.4],
    [1.5, 1.2, -1.5],
    [
      cylinder(0.45, 0.45, 0.35, 28, C.turbo, [0, 0, 0], Z_AXIS),
      mesh(createSphere(0.35, 24, 16), C.steel, [0, 0, 0.25]),
      mesh(createTorus(0.42, 0.04, 28, 8), C.steel, [0, 0, 0.18], Z_AXIS),
      cylinder(0.38, 0.38, 0.3, 24, C.exhaust, [0.65, 0, 0], X_AXIS, true, M.casting),
      cylinder(0.10, 0.10, 1.0, 16, C.darkSteel, [0.25, 0, 0], X_AXIS),
      cylinderBetween([0, 0, 0.35], [0, 0, 1.1], 0.16, C.turbo, 16, M.painted),
      cylinderBetween([0.65, 0, 0], [1.15, 0, -0.35], 0.14, C.exhaust, 16, M.casting),
      cylinder(0.12, 0.12, 0.35, 12, C.darkSteel, [0.1, 0.45, 0]),
      cylinderBetween([0.65, 0, 0], [1.4, -0.4, -0.6], 0.14, C.exhaust, 16, M.casting),
      cylinderBetween([0.1, 0.45, 0], [0.1, 1.0, 0.2], 0.04, C.fuelLine, 8),
    ],
  );
}

function createFuelSystem() {
  return part(
    'fuel-system',
    'Injection pump and lines',
    'Fuel system',
    'Illustrative chamfered injection pump, drive pulley, and four high-pressure lines feeding the injectors.',
    [0, 0, 0],
    [-1.5, 1.5, 1.5],
    [
      beveledBox(0.6, 0.7, 0.5, 0.05, C.darkSteel, [-2.0, 0.8, 1.0]),
      cylinder(0.20, 0.20, 0.14, 20, C.steel, [-2.38, 0.8, 1.0], X_AXIS),
      cylinder(0.09, 0.09, 4.4, 20, C.fuelLine, [0, 1.95, 0.35], X_AXIS),
      ...CYLINDER_X.map((x) => cylinderBetween([x, 1.95, 0.35], [x, 1.75, 0], 0.025, C.fuelLine, 8)),
      ...CYLINDER_X.map((x) => cylinderBetween([-2.0, 0.8, 1.0], [x, 1.75, 0], 0.025, C.fuelLine, 8)),
      ...CYLINDER_X.map((x) => cylinder(0.06, 0.06, 0.12, 10, C.fuelLine, [x, 2.02, 0])),
    ],
  );
}

function createGaskets() {
  return part(
    'gaskets',
    'Gaskets and seals',
    'Sealing',
    'Illustrative head gasket, oil-pan gasket, and cylinder-bore seals for exploded assembly inspection.',
    [0, 0, 0],
    [0, 0.6, 0],
    [
      beveledBox(4.55, 0.06, 1.65, 0.02, C.hose, [0, 1.43, 0], undefined, M.rubber),
      beveledBox(4.15, 0.05, 1.35, 0.02, C.hose, [0, -0.82, 0], undefined, M.rubber),
      ...CYLINDER_X.map((x) => mesh(createTorus(0.44, 0.025, 24, 6), C.hose, [x, 1.43, 0], undefined, M.rubber)),
    ],
  );
}

function createTimingDrive() {
  return part(
    'timing',
    'Timing chain and sprockets',
    'Valvetrain',
    'Illustrative front timing drive with crank and cam sprockets, chain runs, and an oil-pump gear.',
    [0, 0, 0],
    [-1.8, 0.5, 0],
    [
      cylinder(0.34, 0.34, 0.14, 28, C.steel, [-2.55, -0.65, 0], X_AXIS),
      cylinder(0.45, 0.45, 0.14, 32, C.steel, [-2.55, 1.5, -0.45], X_AXIS),
      cylinder(0.24, 0.24, 0.12, 20, C.darkSteel, [-2.55, 0.45, 0.55], X_AXIS),
      mesh(createTorus(0.34, 0.035, 28, 6), C.darkSteel, [-2.64, -0.65, 0], X_AXIS),
      mesh(createTorus(0.45, 0.035, 32, 6), C.darkSteel, [-2.64, 1.5, -0.45], X_AXIS),
      cylinderBetween([-2.64, -0.65, 0.34], [-2.64, 1.5, -0.05], 0.035, C.darkSteel, 8),
      cylinderBetween([-2.64, 1.5, -0.85], [-2.64, -0.65, -0.34], 0.035, C.darkSteel, 8),
      cylinderBetween([-2.64, -0.65, -0.34], [-2.64, 0.45, 0.55], 0.035, C.darkSteel, 8),
      cylinderBetween([-2.64, 0.45, 0.55], [-2.64, -0.65, 0.34], 0.035, C.darkSteel, 8),
      cylinder(0.30, 0.30, 0.20, 24, C.darkSteel, [-2.42, -0.65, 0.35], X_AXIS),
    ],
  );
}

function createCoolingSystem() {
  return part(
    'cooling',
    'Cooling system',
    'Cooling',
    'Illustrative water pump, thermostat housing, and rubber coolant hoses routed around the engine.',
    [0, 0, 0],
    [0, 0.8, 2.4],
    [
      cylinder(0.28, 0.28, 0.25, 24, C.darkSteel, [-2.35, -0.2, 0.65], X_AXIS),
      cylinderBetween([-2.35, -0.2, 0.65], [-1.2, 0.9, 1.0], 0.12, C.hose, 12, M.rubber),
      cylinderBetween([-1.2, 0.9, 1.0], [1.8, 1.0, 1.0], 0.12, C.hose, 12, M.rubber),
      cylinderBetween([1.8, 1.0, 1.0], [2.2, 0.2, 0.8], 0.12, C.hose, 12, M.rubber),
      beveledBox(0.5, 0.35, 0.4, 0.05, C.intake, [0, 1.45, 0.8], undefined, M.painted),
      cylinder(0.16, 0.16, 0.18, 16, C.steel, [0, 1.65, 0.8]),
    ],
  );
}

function createElectricalSystem() {
  return part(
    'electrical',
    'Wiring and sensors',
    'Electrical',
    'Illustrative sensor harness, cylinder sensors, and engine control unit with routed wiring.',
    [0, 0, 0],
    [0, 1.2, 2.2],
    [
      ...CYLINDER_X.map((x) => cylinder(0.08, 0.08, 0.18, 12, C.darkSteel, [x, 0.35, 0.92], Z_AXIS)),
      cylinderBetween([-2.0, 0.55, 1.0], [2.0, 0.55, 1.0], 0.035, C.wire, 8, M.rubber),
      ...CYLINDER_X.map((x) => cylinderBetween([x, 0.35, 0.92], [x, 0.55, 1.0], 0.025, C.wire, 6, M.rubber)),
      beveledBox(0.45, 0.35, 0.25, 0.03, C.darkSteel, [1.9, 0.75, 1.0], undefined, M.painted),
    ],
  );
}

function createStarter() {
  return part(
    'starter',
    'Starter motor',
    'Electrical',
    'Illustrative starter motor, solenoid, and copper terminal.',
    [0, 0, 0],
    [1.2, -0.6, 1.4],
    [
      cylinder(0.22, 0.22, 0.8, 24, C.darkSteel, [1.9, -0.45, 0.95], X_AXIS),
      cylinder(0.12, 0.12, 0.5, 16, C.steel, [1.9, -0.15, 0.95], X_AXIS),
      cylinder(0.10, 0.10, 0.25, 12, C.copper, [2.35, -0.45, 0.95], X_AXIS),
    ],
  );
}

function createBellhousing() {
  return part(
    'bellhousing',
    'Bellhousing and rear plate',
    'Structure',
    'Illustrative open bellhousing shell, rear plate, and flywheel ring interface.',
    [0, 0, 0],
    [1.8, 0, 0],
    [
      cylinder(0.85, 0.85, 0.35, 32, C.block, [2.45, -0.65, 0], X_AXIS, false, M.casting),
      mesh(createTorus(0.78, 0.06, 32, 8), C.darkSteel, [2.65, -0.65, 0], X_AXIS, M.steel),
      beveledBox(0.12, 1.6, 1.5, 0.03, C.head, [2.28, 0, 0], undefined, M.casting),
    ],
  );
}

function createServiceDetails() {
  return part(
    'service',
    'Breather and dipstick',
    'Service',
    'Illustrative crankcase breather, vent hose, dipstick tube, and handle.',
    [0, 0, 0],
    [0, 1.5, -1.5],
    [
      cylinder(0.12, 0.12, 0.35, 16, C.darkSteel, [1.5, 1.0, -0.9]),
      cylinderBetween([1.5, 1.15, -0.9], [1.5, 1.5, -1.2], 0.05, C.hose, 8, M.rubber),
      cylinderBetween([1.8, -0.8, 0.9], [1.8, 0.8, 1.0], 0.025, C.steel, 8),
      mesh(createTorus(0.10, 0.025, 16, 6), C.steel, [1.8, 0.85, 1.0], Z_AXIS),
    ],
  );
}

function createTwoStrokeAuxiliary() {
  return part(
    'reed-valve',
    'Reed valve block',
    'Gas exchange',
    'Illustrative 2-stroke reed-valve block and intake tube for crankcase induction.',
    [0, 0, 0],
    [0, 0.5, 2.4],
    [
      beveledBox(3.8, 0.45, 0.25, 0.04, C.darkSteel, [0, 0.9, 1.25], undefined, M.casting),
      ...CYLINDER_X.map((x) => box(0.45, 0.28, 0.05, C.steel, [x, 0.9, 1.39], undefined, M.steel)),
      cylinderBetween([-2.0, 0.9, 1.25], [2.0, 0.9, 1.25], 0.08, C.intake, 12, M.painted),
    ],
  );
}

function createDieselAuxiliary() {
  return part(
    'diesel-auxiliary',
    'EGR and intercooler pipes',
    'Air system',
    'Illustrative diesel EGR valve and intercooler piping routed between the turbo and intake system.',
    [0, 0, 0],
    [1.0, 1.0, -2.0],
    [
      cylinder(0.20, 0.20, 0.35, 20, C.darkSteel, [1.4, 0.8, -1.0], Z_AXIS),
      cylinderBetween([1.4, 0.8, -1.0], [1.4, 1.2, -0.2], 0.10, C.exhaust, 12, M.casting),
      cylinderBetween([1.4, 1.2, -0.2], [0.8, 1.25, 1.1], 0.10, C.intake, 12, M.painted),
      cylinderBetween([2.2, 1.4, -1.4], [2.8, 1.0, 0.8], 0.14, C.turbo, 16, M.painted),
      cylinderBetween([2.8, 1.0, 0.8], [-2.35, 1.25, 1.1], 0.14, C.intake, 16, M.painted),
    ],
  );
}

function mergePartMeshes(meshes) {
  const groups = new Map();
  for (const item of meshes) {
    const key = [...item.color, item.material.specular, item.material.shininess].join(',');
    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key).push(item);
  }

  return [...groups.values()].map((group) => {
    const positions = [];
    const normals = [];
    const indices = [];
    for (const item of group) {
      const matrix = mat4Multiply(mat4Translation(item.position), item.rotation);
      const offset = positions.length / 3;
      for (let index = 0; index < item.geometry.positions.length; index += 3) {
        const point = transformPoint(matrix, [
          item.geometry.positions[index],
          item.geometry.positions[index + 1],
          item.geometry.positions[index + 2],
        ]);
        const normal = transformPoint(item.rotation, [
          item.geometry.normals[index],
          item.geometry.normals[index + 1],
          item.geometry.normals[index + 2],
        ]);
        const magnitude = length(normal);
        positions.push(...point);
        normals.push(...(magnitude > 1e-8 ? scale(normal, 1 / magnitude) : [0, 1, 0]));
      }
      for (const index of item.geometry.indices) {
        indices.push(offset + index);
      }
    }
    const first = group[0];
    return {
      geometry: {
        positions: new Float32Array(positions),
        normals: new Float32Array(normals),
        indices: new Uint16Array(indices),
      },
      color: first.color,
      position: [0, 0, 0],
      rotation: mat4Identity(),
      material: first.material,
    };
  });
}

function finalizePart(input) {
  const meshes = mergePartMeshes(input.meshes);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const partMatrix = mat4Translation(input.position);

  for (const item of meshes) {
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
  return { ...input, meshes, center, radius };
}

export function buildEngine(variantId = 'four-stroke') {
  const variant = VARIANTS.find((item) => item.id === variantId) || VARIANTS[1];
  const parts = [
    ...createCommonParts(),
    createGaskets(),
    createCoolingSystem(),
    createElectricalSystem(),
    createStarter(),
    createBellhousing(),
    createServiceDetails(),
  ];

  const crankshaft = parts.find((item) => item.id === 'crankshaft');
  if (crankshaft) {
    crankshaft.animation = { axis: 'x', speed: 1, pivot: [0, 0, 0] };
  }

  if (variant.id === 'two-stroke') {
    parts.push(createPorts(), createSparkPlugs(), createTwoStrokeAuxiliary());
  } else {
    parts.push(
      createValveCover(),
      createCamshaft(),
      createValvetrain(),
      ...CYLINDER_X.map((x, index) => createValvePair(x, index)),
      createTimingDrive(),
    );
    if (variant.id === 'diesel') {
      parts.push(createInjectors(), createTurbo(), createFuelSystem(), createDieselAuxiliary());
    } else {
      parts.push(createSparkPlugs());
    }
  }

  return { variant, parts: parts.map(finalizePart) };
}
