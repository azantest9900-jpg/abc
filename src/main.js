import { clamp } from './math.js';
import { buildEngine, VARIANTS } from './models.js';
import { EngineRenderer } from './renderer.js';

const byId = (id) => document.getElementById(id);
const canvas = byId('viewport');
const app = byId('app');
const elements = {
  variantList: byId('variant-list'),
  variantBadge: byId('variant-badge'),
  componentList: byId('component-list'),
  componentSearch: byId('component-search'),
  componentCount: byId('component-count'),
  meshCount: byId('mesh-count'),
  componentDetails: byId('component-details'),
  detailDescription: byId('detail-description'),
  detailActions: byId('detail-actions'),
  explodeRange: byId('explode-range'),
  explodeValue: byId('explode-value'),
  qualitySelect: byId('quality-select'),
  qualityBadge: byId('quality-badge'),
  qualityLabel: byId('quality-label'),
  fps: byId('fps'),
  rotateButton: byId('toggle-rotate'),
  animationButton: byId('toggle-animation'),
  cutawayButton: byId('toggle-cutaway'),
  wireframeButton: byId('toggle-wireframe'),
  webglError: byId('webgl-error'),
};

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
}

const storedVariant = readStorage('md550-variant');
const storedQuality = readStorage('md550-quality');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = {
  variantId: VARIANTS.some((variant) => variant.id === storedVariant) ? storedVariant : 'two-stroke',
  quality: ['low', 'medium', 'high'].includes(storedQuality) ? storedQuality : 'medium',
  yaw: 0.75,
  pitch: 0.35,
  distance: 9,
  target: [0, 0.3, 0],
  explode: 0,
  wireframe: false,
  autoRotate: !reducedMotion,
  animate: false,
  animationTime: 0,
  cutaway: false,
  componentFilter: '',
  selectedId: null,
};

const CUTAWAY_PARTS = new Set(['block', 'head', 'valve-cover', 'oil-pan', 'bellhousing']);

let scene = buildEngine(state.variantId);
let renderer = null;
let interacting = false;
const pointers = new Map();
let lastPinchDistance = 0;
let cutawayVisibility = null;

try {
  renderer = new EngineRenderer(canvas);
  renderer.setQuality(state.quality);
  renderer.setScene(scene);
} catch (error) {
  elements.webglError.hidden = false;
  elements.webglError.textContent = `${error.message} Try a browser with WebGL enabled, or use Low render quality.`;
}

function currentVariant() {
  return VARIANTS.find((variant) => variant.id === state.variantId) || VARIANTS[0];
}

function currentPart() {
  return scene.parts.find((part) => part.id === state.selectedId) || null;
}

function buildVariantButtons() {
  elements.variantList.replaceChildren();
  for (const variant of VARIANTS) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'variant-card';
    button.dataset.variant = variant.id;
    button.style.setProperty('--variant-accent', variant.accent);
    button.innerHTML = `
      <span class="variant-code">${variant.shortName}</span>
      <span><strong>${variant.name}</strong><small>${variant.description}</small></span>
    `;
    button.addEventListener('click', () => setVariant(variant.id));
    elements.variantList.append(button);
  }
}

function updateVariantUI() {
  const variant = currentVariant();
  elements.variantBadge.textContent = variant.name;
  elements.variantBadge.style.borderColor = variant.accent;
  elements.variantBadge.style.color = variant.accent;
  document.title = `${variant.name} · MD 550 Engine Explorer`;
  for (const button of elements.variantList.querySelectorAll('.variant-card')) {
    const active = button.dataset.variant === state.variantId;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function buildComponentList() {
  elements.componentList.replaceChildren();
  elements.componentCount.textContent = String(scene.parts.length);
  elements.meshCount.textContent = String(scene.parts.length);

  for (const part of scene.parts) {
    const row = document.createElement('div');
    row.className = 'component-row';
    row.dataset.id = part.id;

    const focusButton = document.createElement('button');
    focusButton.type = 'button';
    focusButton.className = 'component-focus';
    focusButton.dataset.id = part.id;
    focusButton.innerHTML = `<strong>${part.name}</strong><small>${part.category}</small>`;
    focusButton.addEventListener('click', () => selectPart(part.id, true));

    const visibilityButton = document.createElement('button');
    visibilityButton.type = 'button';
    visibilityButton.className = 'visibility-toggle';
    visibilityButton.dataset.id = part.id;
    visibilityButton.title = `Show or hide ${part.name}`;
    visibilityButton.setAttribute('aria-label', `Show or hide ${part.name}`);
    visibilityButton.addEventListener('click', () => {
      part.visible = !part.visible;
      updateComponentList();
    });

    row.append(focusButton, visibilityButton);
    elements.componentList.append(row);
  }
  updateComponentList();
}

function updateComponentList() {
  let visibleCount = 0;
  for (const row of elements.componentList.querySelectorAll('.component-row')) {
    const part = scene.parts.find((item) => item.id === row.dataset.id);
    if (!part) {
      continue;
    }
    const matches = !state.componentFilter || `${part.name} ${part.category}`.toLowerCase().includes(state.componentFilter);
    row.hidden = !matches;
    if (matches) {
      visibleCount += 1;
    }
    row.querySelector('.component-focus').classList.toggle('selected', part.id === state.selectedId);
    const visibilityButton = row.querySelector('.visibility-toggle');
    visibilityButton.classList.toggle('hidden-part', part.visible === false);
    visibilityButton.textContent = part.visible === false ? '○' : '●';
    visibilityButton.setAttribute('aria-pressed', String(part.visible !== false));
  }
  elements.componentCount.textContent = state.componentFilter
    ? `${visibleCount}/${scene.parts.length}`
    : String(scene.parts.length);
}

function updateDetails() {
  const part = currentPart();
  const heading = elements.componentDetails.querySelector('h3');
  if (!part) {
    heading.textContent = 'Inspect a component';
    elements.detailDescription.textContent = 'Select a component to highlight it and view its description.';
    elements.detailActions.hidden = true;
    return;
  }
  heading.textContent = part.name;
  elements.detailDescription.textContent = `${part.category} · ${part.description}`;
  elements.detailActions.hidden = false;
}

function selectPart(id, focus = false) {
  state.selectedId = id;
  updateComponentList();
  updateDetails();
  if (focus) {
    const part = currentPart();
    if (part) {
      state.target = [...part.center];
      state.distance = clamp(part.radius * 3.4, 2.8, 14);
    }
  }
}

function resetView() {
  state.yaw = 0.75;
  state.pitch = 0.35;
  state.distance = 9;
  state.target = [0, 0.3, 0];
}

function setVariant(id) {
  if (!VARIANTS.some((variant) => variant.id === id)) {
    return;
  }
  state.variantId = id;
  state.selectedId = null;
  state.cutaway = false;
  state.animationTime = 0;
  state.componentFilter = '';
  cutawayVisibility = null;
  elements.componentSearch.value = '';
  state.explode = 0;
  elements.explodeRange.value = '0';
  elements.explodeValue.textContent = '0%';
  scene = buildEngine(id);
  if (renderer) {
    renderer.setScene(scene);
  }
  resetView();
  writeStorage('md550-variant', id);
  buildVariantButtons();
  buildComponentList();
  updateVariantUI();
  updateDetails();
  updateToolbar();
}

function showAllParts() {
  state.cutaway = false;
  cutawayVisibility = null;
  for (const part of scene.parts) {
    part.visible = true;
  }
  updateComponentList();
  updateToolbar();
}

function isolateSelectedPart() {
  if (!state.selectedId) {
    return;
  }
  for (const part of scene.parts) {
    part.visible = part.id === state.selectedId;
  }
  updateComponentList();
}

function toggleAnimation() {
  state.animate = !state.animate;
  updateToolbar();
}

function toggleCutaway() {
  state.cutaway = !state.cutaway;
  if (state.cutaway) {
    cutawayVisibility = new Map(scene.parts.map((part) => [part.id, part.visible]));
    for (const part of scene.parts) {
      if (CUTAWAY_PARTS.has(part.id)) {
        part.visible = false;
      }
    }
  } else {
    for (const part of scene.parts) {
      part.visible = cutawayVisibility?.get(part.id) ?? true;
    }
    cutawayVisibility = null;
  }
  updateComponentList();
  updateToolbar();
}

function takeSnapshot() {
  if (!renderer) {
    return;
  }
  renderer.render(state);
  const link = document.createElement('a');
  link.download = `md-550-${state.variantId}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function updateToolbar() {
  elements.rotateButton.textContent = `Auto-rotate: ${state.autoRotate ? 'On' : 'Off'}`;
  elements.rotateButton.classList.toggle('active', state.autoRotate);
  elements.animationButton.textContent = `Animate: ${state.animate ? 'On' : 'Off'}`;
  elements.animationButton.classList.toggle('active', state.animate);
  elements.cutawayButton.classList.toggle('active', state.cutaway);
  elements.wireframeButton.classList.toggle('active', state.wireframe);
}

function setQuality(quality) {
  state.quality = quality;
  if (renderer) {
    renderer.setQuality(quality);
  }
  const label = quality.charAt(0).toUpperCase() + quality.slice(1);
  elements.qualitySelect.value = quality;
  elements.qualityBadge.textContent = label;
  elements.qualityLabel.textContent = `Quality: ${label}`;
  writeStorage('md550-quality', quality);
}

byId('reset-view').addEventListener('click', resetView);
byId('show-all').addEventListener('click', showAllParts);
byId('focus-component').addEventListener('click', () => selectPart(state.selectedId, true));
byId('isolate-component').addEventListener('click', isolateSelectedPart);
elements.rotateButton.addEventListener('click', () => {
  state.autoRotate = !state.autoRotate;
  updateToolbar();
});
elements.animationButton.addEventListener('click', toggleAnimation);
elements.cutawayButton.addEventListener('click', toggleCutaway);
byId('snapshot').addEventListener('click', takeSnapshot);
elements.componentSearch.addEventListener('input', (event) => {
  state.componentFilter = event.target.value.trim().toLowerCase();
  updateComponentList();
});
elements.wireframeButton.addEventListener('click', () => {
  state.wireframe = !state.wireframe;
  updateToolbar();
});
elements.explodeRange.addEventListener('input', (event) => {
  const value = Number(event.target.value);
  state.explode = value / 100;
  elements.explodeValue.textContent = `${value}%`;
});
elements.qualitySelect.addEventListener('change', (event) => setQuality(event.target.value));
byId('fullscreen-button').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else {
      await app.requestFullscreen();
    }
  } catch {
    return;
  }
});

const referenceModal = byId('reference-modal');
byId('references-button').addEventListener('click', () => {
  referenceModal.hidden = false;
});
byId('close-references').addEventListener('click', () => {
  referenceModal.hidden = true;
});
referenceModal.addEventListener('click', (event) => {
  if (event.target === referenceModal) {
    referenceModal.hidden = true;
  }
});
window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    referenceModal.hidden = true;
  }
});

canvas.addEventListener('pointerdown', (event) => {
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  interacting = true;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    lastPinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
  }
});

canvas.addEventListener('pointermove', (event) => {
  const previous = pointers.get(event.pointerId);
  if (!previous) {
    return;
  }
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  if (pointers.size === 1) {
    state.yaw -= (event.clientX - previous.x) * 0.006;
    state.pitch = clamp(state.pitch + (event.clientY - previous.y) * 0.006, -0.15, 1.45);
  } else if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const pinchDistance = Math.hypot(a.x - b.x, a.y - b.y);
    if (lastPinchDistance > 0 && pinchDistance > 0) {
      state.distance = clamp(state.distance * (lastPinchDistance / pinchDistance), 3, 25);
    }
    lastPinchDistance = pinchDistance;
  }
});

function endPointer(event) {
  pointers.delete(event.pointerId);
  lastPinchDistance = 0;
  interacting = pointers.size > 0;
}

canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.distance = clamp(state.distance * Math.exp(event.deltaY * 0.001), 3, 25);
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target.tagName)) {
    return;
  }
  const key = event.key.toLowerCase();
  if (key === '1') setVariant('two-stroke');
  if (key === '2') setVariant('four-stroke');
  if (key === '3') setVariant('diesel');
  if (key === 'r') resetView();
  if (key === 'w') {
    state.wireframe = !state.wireframe;
    updateToolbar();
  }
  if (key === 'a') toggleAnimation();
  if (key === 'c') toggleCutaway();
  if (key === 'e') {
    const value = state.explode > 0 ? 0 : 65;
    state.explode = value / 100;
    elements.explodeRange.value = String(value);
    elements.explodeValue.textContent = `${value}%`;
  }
  if (event.code === 'Space') {
    event.preventDefault();
    state.autoRotate = !state.autoRotate;
    updateToolbar();
  }
});

if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(() => renderer?.resize());
  observer.observe(canvas.parentElement);
}

let previousTime = performance.now();
let previousFpsTime = previousTime;
let frameCount = 0;

function frame(now) {
  const delta = Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;
  if (renderer) {
    if (state.animate) {
      state.animationTime += delta;
    }
    if (state.autoRotate && !interacting) {
      state.yaw += delta * 0.18;
    }
    renderer.render(state);
    frameCount += 1;
    if (now - previousFpsTime >= 500) {
      elements.fps.textContent = String(Math.round((frameCount * 1000) / (now - previousFpsTime)));
      frameCount = 0;
      previousFpsTime = now;
    }
  }
  window.requestAnimationFrame(frame);
}

buildVariantButtons();
buildComponentList();
updateVariantUI();
updateDetails();
updateToolbar();
setQuality(state.quality);
window.requestAnimationFrame(frame);
