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
import { CYLINDERS, getInitialPositions } from './kinematics.js';
import { VARIANTS } from './variants.js';

const C = {
  block: [0.30, 0.35, 0.41],
  blockLight: [0.38, 0.43, 0.49],
  head: [0.40, 0.45, 0.51],
  steel: [0.68, 0.72, 0.77],
  darkSteel: [0.35, 0.40, 0.46],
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
  hose: [0.10, 0.12, 0.14],
  wire: [0.08, 0.09, 0.11],
  copper: [0.75, 0.45, 0.20],
  fuelLine: [0.85, 0.65, 0.20],
  mount: [0.16, 0.20, 0.25],
};

const M = {
  casting: { specular: 0.16, shininess: 16 },
  painted: { specular: 0.28, shininess: 24 },
  steel: { specular: 0.48, shininess: 48 },
  rubber: { specular: 0.05, shininess: 8 },
};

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

function cylinderMesh(radiusTop, radiusBottom, height, segments, color, position, rotation, caps = true, material = M.steel) {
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

function bankName(bank) {
  return bank > 0 ? 'Right' : 'Left';
}

function createCrankcase() {
  return part(
    'crankcase',
    'Crankcase',
    'Structure',
    'Central chamfered crankcase for the horizontally opposed cylinder banks.',
    [0, 0, 0],
    [0, 0, -1.8],
    [
      beveledBox(3.2, 1.4, 1.2, 0.12, C.block),
      ...[-1.2, -0.4, 0.4, 1.2].map((x) => box(0.08, 1.2, 1.28, C.blockLight, [x, 0, 0], undefined, M.casting)),
      ...[-1.2, -0.4, 0.4, 1.2].flatMap((x) => [-1, 1].map((bank) => (
        cylinderMesh(0.14, 0.14, 0.05, 16, C.darkSteel, [x, 0, bank * 0.62], Z_AXIS, true, M.casting)
      ))),
    ],
  );
}

function createBarrels(bank) {
  const cylinders = CYLINDERS.filter((cylinder) => cylinder.bank === bank);
  return part(
    `barrels-${bank > 0 ? 'right' : 'left'}`,
    `${bankName(bank)} cylinder bank`,
    'Air cooling',
    `Illustrative ${bankName(bank).toLowerCase()}-bank cylinder barrels with air-cooling fins.`,
    [0, 0, 0],
    [0, 0, bank * 1.8],
    cylinders.flatMap((cylinder) => [
      cylinderMesh(0.34, 0.34, 0.9, 20, C.block, [cylinder.x, 0, bank * 0.95], Z_AXIS, false, M.casting),
      ...Array.from({ length: 7 }, (_, index) => cylinderMesh(
        0.46,
        0.46,
        0.035,
        16,
        C.darkSteel,
        [cylinder.x, 0, bank * (0.55 + index * 0.12)],
        Z_AXIS,
        true,
        M.casting,
      )),
    ]),
  );
}

function createHeads(bank) {
  const cylinders = CYLINDERS.filter((cylinder) => cylinder.bank === bank);
  return part(
    `heads-${bank > 0 ? 'right' : 'left'}`,
    `${bankName(bank)} cylinder heads`,
    'Structure',
    `Illustrative ${bankName(bank).toLowerCase()}-bank cylinder heads with bolt detail.`,
    [0, 0, 0],
    [0, 0, bank * 2.4],
    cylinders.flatMap((cylinder) => [
      beveledBox(0.78, 0.68, 0.32, 0.05, C.head, [cylinder.x, 0, bank * 1.52]),
      ...[-0.25, 0.25].flatMap((offsetX) => [-0.22, 0.22].map((offsetY) => (
        cylinderMesh(0.05, 0.05, 0.08, 10, C.steel, [cylinder.x + offsetX, offsetY, bank * 1.70], Z_AXIS)
      ))),
    ]),
  );
}

function createPiston(cylinder, index) {
  const initial = getInitialPositions(cylinder);
  const piston = part(
    `piston-${index + 1}`,
    `Piston ${index + 1}`,
    'Internal',
    'Illustrative opposed piston with rings and pin, animated using slider-crank kinematics.',
    [0, 0, 0],
    [0, 0, cylinder.bank * 1.2],
    [
      cylinderMesh(0.30, 0.30, 0.42, 20, C.piston, initial.piston, Z_AXIS),
      cylinderMesh(0.32, 0.32, 0.05, 20, C.darkSteel, [cylinder.x, 0, initial.piston[2] + cylinder.bank * 0.12], Z_AXIS),
      cylinderMesh(0.32, 0.32, 0.05, 20, C.darkSteel, [cylinder.x, 0, initial.piston[2] + cylinder.bank * 0.18], Z_AXIS),
      cylinderMesh(0.09, 0.09, 0.45, 12, C.darkSteel, initial.piston),
    ],
  );
  piston.animation = { type: 'piston', cylinder, initialPistonZ: initial.piston[2] };
  return piston;
}

function createRod(cylinder, index) {
  const initial = getInitialPositions(cylinder);
  const rod = part(
    `rod-${index + 1}`,
    `Connecting rod ${index + 1}`,
    'Internal',
    'Illustrative opposed connecting rod with big-end and small-end caps.',
    [0, 0, 0],
    [0, 0, cylinder.bank * 0.8],
    [
      cylinderBetween(initial.crank, initial.piston, 0.08, C.rod),
      cylinderMesh(0.14, 0.14, 0.42, 12, C.rod, initial.crank, X_AXIS),
      cylinderMesh(0.11, 0.11, 0.45, 12, C.rod, initial.piston),
    ],
  );
  rod.animation = {
    type: 'rod',
    cylinder,
    initialMidpoint: initial.midpoint,
    initialDirection: initial.direction,
  };
  return rod;
}

function createCrankshaft() {
  const crankshaft = part(
    'crankshaft',
    'Crankshaft and propeller hub',
    'Rotating assembly',
    'Illustrative opposed-engine crankshaft, crank pins, flywheel, and propeller hub.',
    [0, 0, 0],
    [0, -1.2, 0],
    [
      cylinderMesh(0.13, 0.13, 4.4, 20, C.crank, [0, 0, 0], X_AXIS),
      ...CYLINDERS.flatMap((cylinder) => {
        const initial = getInitialPositions(cylinder);
        return [
          box(0.16, 0.7, 0.22, C.crank, [cylinder.x, initial.crank[1] * 0.5, initial.crank[2] * 0.5], mat4RotationX(cylinder.phase), M.steel),
          cylinderMesh(0.11, 0.11, 0.35, 16, C.crank, initial.crank, X_AXIS),
        ];
      }),
      cylinderMesh(0.75, 0.75, 0.18, 32, C.steel, [1.9, 0, 0], X_AXIS),
      mesh(createTorus(0.62, 0.05, 32, 8), C.darkSteel, [2.0, 0, 0], X_AXIS, M.steel),
      cylinderMesh(0.35, 0.35, 0.4, 24, C.darkSteel, [-2.0, 0, 0], X_AXIS),
      ...[0, 1, 2].map((index) => box(0.12, 0.65, 0.12, C.steel, [-2.22, 0, 0], mat4RotationX(index * Math.PI * 2 / 3), M.steel)),
    ],
  );
  crankshaft.animation = { axis: 'x', speed: 1, pivot: [0, 0, 0] };
  return crankshaft;
}

function createOilPan() {
  return part(
    'oil-pan',
    'Oil sump',
    'Lubrication',
    'Illustrative oil sump and drain plug for the opposed engine.',
    [0, -0.85, 0],
    [0, -1.8, 0],
    [
      beveledBox(3.0, 0.6, 1.0, 0.08, C.darkSteel),
      cylinderMesh(0.10, 0.10, 0.12, 12, C.steel, [0, -0.36, 0]),
    ],
  );
}

function createManifolds() {
  return part(
    'manifolds',
    'Intake and exhaust manifolds',
    'Air system',
    'Illustrative intake rails, runners, exhaust pipes, and collectors for both cylinder banks.',
    [0, 0, 0],
    [0, 0.8, 0],
    [
      ...[1, -1].flatMap((bank) => [
        box(2.4, 0.25, 0.25, C.intake, [0, 0.65, bank * 1.1], undefined, M.painted),
        ...[-0.8, 0.8].map((x) => cylinderBetween([x, 0.65, bank * 1.1], [x, 0.2, bank * 1.45], 0.09, C.intake, 10, M.painted)),
        ...[-0.8, 0.8].map((x) => cylinderBetween([x, -0.2, bank * 1.45], [x, -1.1, bank * 1.0], 0.09, C.exhaust, 10, M.casting)),
        cylinderBetween([-1.2, -1.1, bank * 1.0], [1.2, -1.1, bank * 1.0], 0.12, C.exhaust, 12, M.casting),
      ]),
    ],
  );
}

function createSparkPlugs() {
  return part(
    'spark-plugs',
    'Spark plugs and coils',
    'Ignition',
    'Illustrative spark plugs, coils, and wires for the opposed cylinders.',
    [0, 0, 0],
    [0, 1.5, 0],
    CYLINDERS.flatMap((cylinder) => [
      cylinderMesh(0.07, 0.07, 0.35, 12, C.spark, [cylinder.x, 0, cylinder.bank * 1.78], Z_AXIS, true, M.painted),
      cylinderMesh(0.10, 0.10, 0.15, 12, C.steel, [cylinder.x, 0, cylinder.bank * 1.62], Z_AXIS),
      cylinderMesh(0.11, 0.11, 0.25, 12, C.darkSteel, [cylinder.x, 0.35, cylinder.bank * 1.55]),
      cylinderBetween([cylinder.x, 0.35, cylinder.bank * 1.55], [cylinder.x, 0, cylinder.bank * 1.78], 0.025, C.wire, 6, M.rubber),
    ]),
  );
}

function createReedValve() {
  return part(
    'reed-valve',
    'Reed valve block',
    'Gas exchange',
    'Illustrative 2-stroke reed-valve blocks for crankcase induction.',
    [0, 0, 0],
    [0, 0.5, 2.0],
    [1, -1].flatMap((bank) => [
      beveledBox(2.2, 0.35, 0.20, 0.03, C.darkSteel, [0, 0.4, bank * 0.75], undefined, M.casting),
      ...[-0.8, 0.8].map((x) => box(0.45, 0.25, 0.05, C.steel, [x, 0.4, bank * 0.87], undefined, M.steel)),
    ]),
  );
}

function createCamshaft() {
  const camshaft = part(
    'camshaft',
    'Camshaft and lobes',
    'Valvetrain',
    'Illustrative overhead camshaft for the 4-stroke and diesel concepts.',
    [0, 0.65, 0],
    [0, 1.8, 0],
    [
      cylinderMesh(0.10, 0.10, 3.4, 20, C.crank, [0, 0, 0], X_AXIS),
      ...[-0.8, 0.8].map((x) => cylinderMesh(0.20, 0.20, 0.16, 16, C.steel, [x, 0, 0.10], X_AXIS)),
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
    'Illustrative camshaft bearing caps for the opposed valvetrain concept.',
    [0, 0, 0],
    [0, 1.8, 0],
    [-0.8, 0.8].map((x) => beveledBox(0.26, 0.26, 0.32, 0.03, C.head, [x, 0.65, 0])),
  );
}

function createValvePair(cylinder, index) {
  const pair = part(
    `valve-pair-${index + 1}`,
    `Valves ${index + 1}`,
    'Valvetrain',
    'Illustrative opposed valves and springs with camshaft-timed lift.',
    [0, 0, 0],
    [0, 0, cylinder.bank * 1.5],
    [-1, 1].flatMap((side) => [
      cylinderMesh(0.04, 0.11, 0.45, 10, C.valve, [cylinder.x, side * 0.18, cylinder.bank * 1.62], Z_AXIS),
      cylinderMesh(0.07, 0.07, 0.18, 10, C.darkSteel, [cylinder.x, side * 0.18, cylinder.bank * 1.45], Z_AXIS),
    ]),
  );
  pair.animation = { type: 'valve', cylinder, speed: 0.5, lift: 0.10 };
  return pair;
}

function createTimingDrive() {
  return part(
    'timing',
    'Timing chain and sprockets',
    'Valvetrain',
    'Illustrative front timing drive for the overhead-valvetrain concepts.',
    [0, 0, 0],
    [-1.5, 0.5, 0],
    [
      cylinderMesh(0.30, 0.30, 0.14, 28, C.steel, [-1.8, 0, 0], X_AXIS),
      cylinderMesh(0.40, 0.40, 0.14, 32, C.steel, [-1.8, 0.65, 0], X_AXIS),
      mesh(createTorus(0.30, 0.035, 28, 6), C.darkSteel, [-1.9, 0, 0], X_AXIS),
      mesh(createTorus(0.40, 0.035, 32, 6), C.darkSteel, [-1.9, 0.65, 0], X_AXIS),
      cylinderBetween([-1.9, 0, 0.30], [-1.9, 0.65, 0.40], 0.035, C.darkSteel, 8),
      cylinderBetween([-1.9, 0.65, -0.40], [-1.9, 0, -0.30], 0.035, C.darkSteel, 8),
    ],
  );
}

function createInjectors() {
  return part(
    'injectors',
    'Fuel injectors',
    'Fuel system',
    'Illustrative direct-injection injectors for the diesel concept.',
    [0, 0, 0],
    [0, 1.5, 0],
    CYLINDERS.flatMap((cylinder) => [
      cylinderMesh(0.06, 0.06, 0.40, 12, C.injector, [cylinder.x, 0, cylinder.bank * 1.80], Z_AXIS, true, M.painted),
      cylinderMesh(0.10, 0.10, 0.18, 12, C.steel, [cylinder.x, 0, cylinder.bank * 1.62], Z_AXIS),
    ]),
  );
}

function createFuelSystem() {
  return part(
    'fuel-system',
    'Injection pump and rail',
    'Fuel system',
    'Illustrative injection pump, rail, and high-pressure lines for the diesel concept.',
    [0, 0, 0],
    [-1.2, 1.2, 1.2],
    [
      beveledBox(0.55, 0.60, 0.45, 0.05, C.darkSteel, [-1.5, 0.5, 0.8]),
      cylinderMesh(0.08, 0.08, 3.0, 20, C.fuelLine, [0, 0.9, 0.4], X_AXIS),
      ...CYLINDERS.map((cylinder) => cylinderBetween([cylinder.x, 0.9, 0.4], [cylinder.x, 0, cylinder.bank * 1.75], 0.025, C.fuelLine, 8)),
    ],
  );
}

function createTurbo() {
  return part(
    'turbo',
    'Turbocharger',
    'Air system',
    'Illustrative diesel turbocharger with compressor, turbine, bearing housing, wastegate, and pipes.',
    [1.5, 0.8, -1.2],
    [1.2, 1.0, -1.2],
    [
      cylinderMesh(0.42, 0.42, 0.32, 28, C.turbo, [0, 0, 0], Z_AXIS),
      mesh(createSphere(0.32, 24, 16), C.steel, [0, 0, 0.23]),
      mesh(createTorus(0.39, 0.04, 28, 8), C.steel, [0, 0, 0.17], Z_AXIS),
      cylinderMesh(0.35, 0.35, 0.28, 24, C.exhaust, [0.60, 0, 0], X_AXIS, true, M.casting),
      cylinderMesh(0.09, 0.09, 0.9, 16, C.darkSteel, [0.22, 0, 0], X_AXIS),
      cylinderBetween([0, 0, 0.32], [0, 0, 1.0], 0.14, C.turbo, 16, M.painted),
      cylinderBetween([0.60, 0, 0], [1.1, -0.35, -0.5], 0.13, C.exhaust, 16, M.casting),
      cylinderMesh(0.11, 0.11, 0.30, 12, C.darkSteel, [0.1, 0.40, 0]),
      cylinderBetween([0.1, 0.40, 0], [0.1, 0.90, 0.2], 0.035, C.fuelLine, 8),
    ],
  );
}

function createDieselAuxiliary() {
  return part(
    'diesel-auxiliary',
    'EGR and intercooler pipes',
    'Air system',
    'Illustrative diesel EGR and intercooler piping.',
    [0, 0, 0],
    [1.0, 1.0, -1.5],
    [
      cylinderMesh(0.18, 0.18, 0.30, 20, C.darkSteel, [1.2, 0.6, -0.9], Z_AXIS),
      cylinderBetween([1.2, 0.6, -0.9], [1.2, 1.0, -0.2], 0.09, C.exhaust, 12, M.casting),
      cylinderBetween([1.2, 1.0, -0.2], [0.8, 0.65, 1.1], 0.09, C.intake, 12, M.painted),
      cylinderBetween([1.5, 0.8, -1.2], [2.2, 0.4, 0.6], 0.12, C.turbo, 16, M.painted),
      cylinderBetween([2.2, 0.4, 0.6], [-1.5, 0.65, 1.1], 0.12, C.intake, 16, M.painted),
    ],
  );
}

function createElectrical() {
  return part(
    'electrical',
    'Wiring and sensors',
    'Electrical',
    'Illustrative sensor harness and engine control unit.',
    [0, 0, 0],
    [0, 1.0, 1.8],
    [
      cylinderBetween([-1.4, 0.4, 0.7], [1.4, 0.4, 0.7], 0.03, C.wire, 8, M.rubber),
      ...CYLINDERS.map((cylinder) => cylinderBetween([cylinder.x, 0.4, 0.7], [cylinder.x, 0.2, cylinder.bank * 0.7], 0.022, C.wire, 6, M.rubber)),
      beveledBox(0.40, 0.30, 0.22, 0.03, C.darkSteel, [1.3, 0.6, 0.7], undefined, M.painted),
    ],
  );
}

function createStarter() {
  return part(
    'starter',
    'Starter motor',
    'Electrical',
    'Illustrative starter motor and solenoid.',
    [0, 0, 0],
    [1.0, -0.5, 1.0],
    [
      cylinderMesh(0.20, 0.20, 0.70, 24, C.darkSteel, [1.2, -0.4, 0.7], X_AXIS),
      cylinderMesh(0.11, 0.11, 0.45, 16, C.steel, [1.2, -0.1, 0.7], X_AXIS),
      cylinderMesh(0.09, 0.09, 0.22, 12, C.copper, [1.60, -0.4, 0.7], X_AXIS),
    ],
  );
}

function createGaskets() {
  return part(
    'gaskets',
    'Gaskets and seals',
    'Sealing',
    'Illustrative cylinder-base gaskets and bore seals.',
    [0, 0, 0],
    [0, 0.5, 0],
    CYLINDERS.flatMap((cylinder) => [
      beveledBox(0.75, 0.65, 0.05, 0.02, C.hose, [cylinder.x, 0, cylinder.bank * 0.52], undefined, M.rubber),
      mesh(createTorus(0.35, 0.025, 20, 6), C.hose, [cylinder.x, 0, cylinder.bank * 0.52], Z_AXIS, M.rubber),
    ]),
  );
}

function createService() {
  return part(
    'service',
    'Breather and dipstick',
    'Service',
    'Illustrative crankcase breather and dipstick.',
    [0, 0, 0],
    [0, 1.2, -1.2],
    [
      cylinderMesh(0.10, 0.10, 0.30, 16, C.darkSteel, [1.2, 0.5, -0.6]),
      cylinderBetween([1.2, 0.65, -0.6], [1.2, 1.0, -0.9], 0.04, C.hose, 8, M.rubber),
      cylinderBetween([1.4, -0.7, 0.6], [1.4, 0.5, 0.7], 0.022, C.steel, 8),
    ],
  );
}

function createMounts() {
  return part(
    'mounts',
    'Engine mounts',
    'Structure',
    'Illustrative isolation mounts around the crankcase.',
    [0, 0, 0],
    [0, -0.8, 0],
    [-1.2, 1.2].flatMap((x) => [-0.7, 0.7].map((z) => box(0.40, 0.22, 0.32, C.mount, [x, -0.75, z], undefined, M.rubber))),
  );
}

function createOilFilter() {
  return part(
    'oil-filter',
    'Oil filter',
    'Lubrication',
    'Illustrative external oil filter cartridge.',
    [1.4, -0.6, 0.8],
    [1.0, -0.6, 1.0],
    [
      cylinderMesh(0.24, 0.24, 0.60, 20, C.oil, [0, 0, 0], undefined, true, M.painted),
      cylinderMesh(0.26, 0.26, 0.07, 16, C.darkSteel, [0, 0.34, 0]),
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

export function buildOpposedEngine(variantId = 'two-stroke') {
  const variant = VARIANTS.find((item) => item.id === variantId) || VARIANTS[0];
  const parts = [
    createCrankcase(),
    createBarrels(1),
    createBarrels(-1),
    createHeads(1),
    createHeads(-1),
    createCrankshaft(),
    createOilPan(),
    createManifolds(),
    createElectrical(),
    createStarter(),
    createGaskets(),
    createService(),
    createMounts(),
    createOilFilter(),
    ...CYLINDERS.map((cylinder, index) => createPiston(cylinder, index)),
    ...CYLINDERS.map((cylinder, index) => createRod(cylinder, index)),
  ];

  if (variant.id === 'two-stroke') {
    parts.push(createReedValve(), createSparkPlugs());
  } else {
    parts.push(
      createCamshaft(),
      createValvetrain(),
      ...CYLINDERS.map((cylinder, index) => createValvePair(cylinder, index)),
      createTimingDrive(),
    );
    if (variant.id === 'diesel') {
      parts.push(createInjectors(), createFuelSystem(), createTurbo(), createDieselAuxiliary());
    } else {
      parts.push(createSparkPlugs());
    }
  }

  return { variant, parts: parts.map(finalizePart) };
}
