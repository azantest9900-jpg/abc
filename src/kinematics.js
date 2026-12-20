import { add, normalize, scale, subtract } from './math.js';

export const CRANK_PHASES = [0, Math.PI, Math.PI, 0];
export const CRANK_CENTER_Y = -0.65;
export const CRANK_PIN_OFFSET = [0, 0.3, 0.42];
export const ROD_LENGTH = 0.9;

export function rotateX(point, angle) {
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return [
    point[0],
    cosine * point[1] - sine * point[2],
    sine * point[1] + cosine * point[2],
  ];
}

export function getCrankPin(x, phase, angle) {
  const offset = rotateX(CRANK_PIN_OFFSET, phase + angle);
  return [x, CRANK_CENTER_Y + offset[1], offset[2]];
}

export function getPistonPin(x, phase, angle, rodLength = ROD_LENGTH) {
  const crank = getCrankPin(x, phase, angle);
  const radicand = rodLength * rodLength - crank[2] * crank[2];
  return [x, crank[1] + Math.sqrt(Math.max(0.0001, radicand)), 0];
}

export function getInitialPositions(x, phase, rodLength = ROD_LENGTH) {
  const crank = getCrankPin(x, phase, 0);
  const piston = getPistonPin(x, phase, 0, rodLength);
  return {
    crank,
    piston,
    midpoint: scale(add(crank, piston), 0.5),
    direction: normalize(subtract(piston, crank)),
  };
}
