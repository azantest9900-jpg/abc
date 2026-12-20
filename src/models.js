import { buildOpposedEngine } from './opposed.js';

export { VARIANTS } from './variants.js';

export function buildEngine(variantId = 'two-stroke') {
  return buildOpposedEngine(variantId);
}
