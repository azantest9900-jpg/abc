import { add, normalize, scale, subtract } from './math.js';

export const ROD_LENGTH = 0.9;
export const CRANK_PIN_OFFSET = [0, 0.3, 0.42];
export const CYLINDERS = [
  { x: -0.8, bank: 1, phase: 0 },
  { x: 0.8, bank: 1, phase: Math.PI },
  { x: -0.8, bank: -1, phase: Math.PI },
  { x: 0.8, bank: -1, phase: 0 },
];

export function rotateX(point, angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [
    point[0],
    cosine * point[1] - sine * point[2],
    sine * point[1] + cosine * point[2],
  ];
}

export function getCrankPin(cylinder, angle) {
  const offset = rotateX(CRANK_PIN_OFFSET, cylinder.phase + angle);
  return [cylinder.x, offset[1], offset[2]];
}

export function getPistonPin(cylinder, angle, rodLength = ROD_LENGTH) {
  const crank = getCrankPin(cylinder, angle);
  const radicand = rodLength * rodLength - crank[1] * crank[1];
  const z = crank[2] + cylinder.bank * Math.sqrt(Math.max(0.0001, radicand));
  return [cylinder.x, 0, z];
}

export function getInitialPositions(cylinder, rodLength = ROD_LENGTH) {
  const crank = getCrankPin(cylinder, 0);
  const piston = getPistonPin(cylinder, 0, rodLength);
  return {
    crank,
    piston,
    midpoint: scale(add(crank, piston), 0.5),
    direction: normalize(subtract(piston, crank)),
  };
}
