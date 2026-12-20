# MD 550 Engine Explorer

A dependency-free WebGL viewer for the reference-based horizontally opposed four-cylinder, air-cooled MD 550 two-stroke layout, plus 4-stroke and diesel concept derivatives. The app uses procedural low-polygon geometry and includes the uploaded reference drawings, so it has no external model, font, or network dependencies.

## Run locally

```bash
npm start
```

Open [http://127.0.0.1:8080](http://127.0.0.1:8080). Node.js 18 or newer is only needed for the local static server; there is no install or build step.

## Features

- Switch between the reference-based MD 550 2-stroke layout and 4-stroke/diesel concept derivatives.
- Open the uploaded side, front, orthographic, and composite reference drawings in the in-app gallery.
- Download the Sculta-generated opposed-engine GLB with 67 strict watertight parts, its four-view studio preview, and an SVG blueprint.
- Inspect chamfered castings, gaskets, timing drive, cooling hoses, wiring, starter, bellhousing, fasteners, internal rotating parts, valve springs, 2-stroke reed valves, and diesel EGR/intercooler plumbing.
- Orbit, zoom, auto-rotate, reset the camera, and toggle wireframe rendering.
- Animate the crankshaft, camshaft, pistons, connecting rods, and valves with phased slider-crank kinematics; use cutaway mode, filter components, and export PNG snapshots.
- Explode the assembly to inspect internal and external components.
- Select, focus, isolate, show, or hide individual component groups.
- Low, medium, and high pixel-ratio quality settings for older hardware.
- Keyboard shortcuts: `1` / `2` / `3` switch versions, `R` resets the view, `E` toggles the exploded view, `W` toggles wireframe, `A` toggles animation, `C` toggles cutaway mode, and `Space` toggles auto-rotation.

## Performance notes

The renderer uses raw WebGL, indexed meshes merged by material to limit draw calls, material-aware lighting, a ground grid, no shadow maps, no post-processing, and no runtime downloads. Start with **Low · older hardware** on an i3-2100 class machine with 8GB DDR3, then raise the pixel ratio if the GPU keeps up.

## Accuracy note

This is a concept visualization, not a CAD or engineering model. The opposed four-cylinder two-stroke layout is guided by the uploaded reference drawings; 4-stroke and diesel variants remain conceptual derivatives. Do not use this app for manufacturing, repair, or safety decisions.

## Verification

```bash
npm run check
npm test
```
