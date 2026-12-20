import {
  add,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  mat4RotationBetween,
  mat4RotationX,
  mat4RotationY,
  mat4RotationZ,
  mat4Translation,
  normalize,
  scale,
  subtract,
} from './math.js';
import { getCrankPin, getPistonPin } from './kinematics.js';

const VERTEX_SHADER = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  uniform mat4 uProjection;
  uniform mat4 uView;
  uniform mat4 uModel;
  uniform mat3 uNormalMatrix;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPosition = uModel * vec4(aPosition, 1.0);
    vWorldPosition = worldPosition.xyz;
    vNormal = normalize(uNormalMatrix * aNormal);
    gl_Position = uProjection * uView * worldPosition;
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec3 vNormal;
  varying vec3 vWorldPosition;
  uniform vec3 uColor;
  uniform vec3 uCameraPosition;
  uniform float uSelected;
  uniform float uUnlit;
  uniform vec2 uMaterial;

  void main() {
    if (uUnlit > 0.5) {
      gl_FragColor = vec4(uColor, 1.0);
    } else {
      vec3 normal = normalize(vNormal);
      vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
      vec3 keyDirection = normalize(vec3(-0.4, 0.8, 0.6));
      vec3 fillDirection = normalize(vec3(0.6, 0.2, -0.5));
      float diffuse = max(dot(normal, keyDirection), 0.0);
      float fill = max(dot(normal, fillDirection), 0.0);
      vec3 halfDirection = normalize(keyDirection + viewDirection);
      float specular = pow(max(dot(normal, halfDirection), 0.0), uMaterial.y) * uMaterial.x;
      float rim = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.0) * 0.18;
      vec3 base = uColor;
      if (uSelected > 0.5) {
        base = mix(base, vec3(1.0, 0.55, 0.12), 0.55);
      }
      vec3 color = base * (0.32 + 0.68 * diffuse + 0.22 * fill) + vec3(specular) + vec3(0.25, 0.45, 0.75) * rim;
      if (uSelected > 0.5) {
        color += vec3(0.12, 0.06, 0.0);
      }
      float fog = smoothstep(14.0, 32.0, length(uCameraPosition - vWorldPosition)) * 0.35;
      color = mix(color, vec3(0.025, 0.035, 0.055), fog);
      gl_FragColor = vec4(color, 1.0);
    }
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compilation failed: ${message}`);
  }
  return shader;
}

function createProgram(gl) {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);
  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const message = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error(`Shader linking failed: ${message}`);
  }
  return program;
}

function createWireIndices(indices) {
  const wire = [];
  for (let index = 0; index < indices.length; index += 3) {
    const a = indices[index];
    const b = indices[index + 1];
    const c = indices[index + 2];
    wire.push(a, b, b, c, c, a);
  }
  return new Uint16Array(wire);
}

function createGridGeometry() {
  const positions = [];
  const normals = [];
  const indices = [];
  const size = 12;
  const divisions = 12;
  const y = -2.1;

  for (let index = 0; index <= divisions; index += 1) {
    const offset = -size / 2 + (index * size) / divisions;
    const horizontal = positions.length / 3;
    positions.push(-size / 2, y, offset, size / 2, y, offset);
    normals.push(0, 1, 0, 0, 1, 0);
    indices.push(horizontal, horizontal + 1);

    const vertical = positions.length / 3;
    positions.push(offset, y, -size / 2, offset, y, size / 2);
    normals.push(0, 1, 0, 0, 1, 0);
    indices.push(vertical, vertical + 1);
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    indices: new Uint16Array(indices),
  };
}

export class EngineRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    const options = {
      alpha: false,
      antialias: true,
      depth: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    };
    this.gl = canvas.getContext('webgl', options) || canvas.getContext('experimental-webgl', options);
    if (!this.gl) {
      throw new Error('WebGL is not available in this browser.');
    }

    const gl = this.gl;
    this.program = createProgram(gl);
    this.locations = {
      position: gl.getAttribLocation(this.program, 'aPosition'),
      normal: gl.getAttribLocation(this.program, 'aNormal'),
      projection: gl.getUniformLocation(this.program, 'uProjection'),
      view: gl.getUniformLocation(this.program, 'uView'),
      model: gl.getUniformLocation(this.program, 'uModel'),
      normalMatrix: gl.getUniformLocation(this.program, 'uNormalMatrix'),
      color: gl.getUniformLocation(this.program, 'uColor'),
      material: gl.getUniformLocation(this.program, 'uMaterial'),
      cameraPosition: gl.getUniformLocation(this.program, 'uCameraPosition'),
      selected: gl.getUniformLocation(this.program, 'uSelected'),
      unlit: gl.getUniformLocation(this.program, 'uUnlit'),
    };
    gl.enableVertexAttribArray(this.locations.position);
    gl.enableVertexAttribArray(this.locations.normal);
    this.gpuMeshes = [];
    this.grid = this.uploadLineGeometry(createGridGeometry());
    this.quality = 'medium';
    this.pixelRatio = 1;
    this.setQuality('medium');
  }

  setQuality(quality) {
    this.quality = quality;
    const deviceRatio = typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1;
    if (quality === 'low') {
      this.pixelRatio = 0.75;
    } else if (quality === 'high') {
      this.pixelRatio = Math.min(deviceRatio, 1.5);
    } else {
      this.pixelRatio = 1;
    }
    this.resize();
  }

  resize() {
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * this.pixelRatio));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * this.pixelRatio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  }

  uploadGeometry(geometry) {
    const gl = this.gl;
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.positions, gl.STATIC_DRAW);

    const normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.normals, gl.STATIC_DRAW);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);

    const wire = createWireIndices(geometry.indices);
    const wireBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wireBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, wire, gl.STATIC_DRAW);

    return {
      positionBuffer,
      normalBuffer,
      indexBuffer,
      wireBuffer,
      indexCount: geometry.indices.length,
      wireIndexCount: wire.length,
    };
  }

  uploadLineGeometry(geometry) {
    const gl = this.gl;
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.positions, gl.STATIC_DRAW);

    const normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, geometry.normals, gl.STATIC_DRAW);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW);

    return {
      positionBuffer,
      normalBuffer,
      indexBuffer,
      indexCount: geometry.indices.length,
    };
  }

  setScene(scene) {
    this.disposeScene();
    this.scene = scene;
    for (const part of scene.parts) {
      for (const item of part.meshes) {
        this.gpuMeshes.push({
          part,
          mesh: item,
          ...this.uploadGeometry(item.geometry),
        });
      }
    }
  }

  disposeScene() {
    const gl = this.gl;
    for (const item of this.gpuMeshes) {
      gl.deleteBuffer(item.positionBuffer);
      gl.deleteBuffer(item.normalBuffer);
      gl.deleteBuffer(item.indexBuffer);
      gl.deleteBuffer(item.wireBuffer);
    }
    this.gpuMeshes = [];
  }

  bindGeometry(item) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, item.positionBuffer);
    gl.vertexAttribPointer(this.locations.position, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, item.normalBuffer);
    gl.vertexAttribPointer(this.locations.normal, 3, gl.FLOAT, false, 0, 0);
  }

  render(state) {
    this.resize();
    const gl = this.gl;
    const locations = this.locations;
    const width = this.canvas.width;
    const height = this.canvas.height;

    gl.viewport(0, 0, width, height);
    gl.clearColor(0.025, 0.035, 0.055, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(this.program);

    const projection = mat4Perspective(Math.PI / 4, width / height, 0.1, 100);
    const cosPitch = Math.cos(state.pitch);
    const eye = [
      state.target[0] + state.distance * cosPitch * Math.sin(state.yaw),
      state.target[1] + state.distance * Math.sin(state.pitch),
      state.target[2] + state.distance * cosPitch * Math.cos(state.yaw),
    ];
    const view = mat4LookAt(eye, state.target, [0, 1, 0]);
    gl.uniformMatrix4fv(locations.projection, false, projection);
    gl.uniformMatrix4fv(locations.view, false, view);
    gl.uniform3fv(locations.cameraPosition, eye);

    gl.uniformMatrix4fv(locations.model, false, mat4Translation([0, 0, 0]));
    gl.uniformMatrix3fv(locations.normalMatrix, false, new Float32Array([
      1, 0, 0,
      0, 1, 0,
      0, 0, 1,
    ]));
    gl.uniform3fv(locations.color, [0.12, 0.18, 0.26]);
    gl.uniform1f(locations.selected, 0);
    gl.uniform1f(locations.unlit, 1);
    this.bindGeometry(this.grid);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.grid.indexBuffer);
    gl.drawElements(gl.LINES, this.grid.indexCount, gl.UNSIGNED_SHORT, 0);

    for (const item of this.gpuMeshes) {
      const { part, mesh } = item;
      if (part.visible === false) {
        continue;
      }
      const position = part.position.map((value, axis) => value + part.explode[axis] * state.explode);
      const localModel = mat4Multiply(mat4Translation(mesh.position), mesh.rotation);
      let partTransform = mat4Translation(position);
      if (state.animate && part.animation) {
        const animation = part.animation;
        const time = state.animationTime || 0;
        if (animation.type === 'piston') {
          const piston = getPistonPin(animation.x, animation.phase, time);
          position[1] += piston[1] - animation.initialPistonY;
          partTransform = mat4Translation(position);
        } else if (animation.type === 'rod') {
          const crank = getCrankPin(animation.x, animation.phase, time);
          const piston = getPistonPin(animation.x, animation.phase, time);
          const midpoint = scale(add(crank, piston), 0.5);
          const direction = normalize(subtract(piston, crank));
          const deltaRotation = mat4RotationBetween(animation.initialDirection, direction);
          const rodTransform = mat4Multiply(
            mat4Translation(midpoint),
            mat4Multiply(deltaRotation, mat4Translation(animation.initialMidpoint.map((value) => -value))),
          );
          partTransform = mat4Multiply(mat4Translation(part.explode.map((value) => value * state.explode)), rodTransform);
        } else if (animation.type === 'valve') {
          const valveAngle = time * (animation.speed || 0.5) + (animation.phase || 0);
          position[1] -= Math.max(0, Math.sin(valveAngle)) * (animation.lift || 0.12);
          partTransform = mat4Translation(position);
        } else {
          const angle = time * animation.speed + (animation.phase || 0);
          const rotations = { x: mat4RotationX, y: mat4RotationY, z: mat4RotationZ };
          const rotate = rotations[animation.axis] || mat4RotationX;
          const pivot = animation.pivot || [0, 0, 0];
          const pivotTransform = mat4Multiply(
            mat4Translation(pivot),
            mat4Multiply(rotate(angle), mat4Translation(pivot.map((value) => -value))),
          );
          partTransform = mat4Multiply(mat4Translation(position), pivotTransform);
        }
      }
      const model = mat4Multiply(partTransform, localModel);
      const normalMatrix = new Float32Array([
        model[0], model[1], model[2],
        model[4], model[5], model[6],
        model[8], model[9], model[10],
      ]);

      gl.uniformMatrix4fv(locations.model, false, model);
      gl.uniformMatrix3fv(locations.normalMatrix, false, normalMatrix);
      gl.uniform3fv(locations.color, mesh.color);
      const material = mesh.material || { specular: 0.35, shininess: 32 };
      gl.uniform2fv(locations.material, [material.specular, material.shininess]);
      gl.uniform1f(locations.selected, part.id === state.selectedId ? 1 : 0);
      gl.uniform1f(locations.unlit, 0);
      this.bindGeometry(item);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.indexBuffer);
      gl.drawElements(gl.TRIANGLES, item.indexCount, gl.UNSIGNED_SHORT, 0);

      if (state.wireframe) {
        gl.uniform1f(locations.unlit, 1);
        gl.uniform3fv(locations.color, [0.02, 0.03, 0.05]);
        gl.uniform1f(locations.selected, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, item.wireBuffer);
        gl.drawElements(gl.LINES, item.wireIndexCount, gl.UNSIGNED_SHORT, 0);
      }
    }
  }

  dispose() {
    const gl = this.gl;
    gl.deleteBuffer(this.grid.positionBuffer);
    gl.deleteBuffer(this.grid.normalBuffer);
    gl.deleteBuffer(this.grid.indexBuffer);
    this.disposeScene();
    gl.deleteProgram(this.program);
  }
}
