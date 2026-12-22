/* ==========================================================================
   NovaStudio Pro — Real-Time 3D WebGL Hero & Scroll Story (Three.js)
   Zero AI raster photos · Native retina sharpness · GPU-paused offscreen
   ========================================================================== */

import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/* --------------------------------------------------------------------------
   Shared Procedural Studio Softbox Environment (crisp physical glass speculars)
   -------------------------------------------------------------------------- */
function createStudioEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x040508);

  const addPanel = (w, h, color, pos, rot) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.rotation.set(rot[0], rot[1], rot[2]);
    envScene.add(mesh);
  };

  // Overhead cinema softbox strip
  addPanel(16, 4.5, new THREE.Color(2.6, 2.8, 3.2), [0, 9, 1], [Math.PI / 2, 0, 0]);
  // Left cool-white key rim
  addPanel(5, 11, new THREE.Color(2.4, 2.6, 3.0), [-10, 2, 4], [0, Math.PI / 2.6, 0]);
  // Right prismatic spectral bounce strips
  addPanel(5, 8, new THREE.Color(1.4, 2.2, 3.1), [10, 3, 2], [0, -Math.PI / 2.4, 0]);
  addPanel(4, 5, new THREE.Color(2.6, 1.3, 1.8), [9, -1, 5], [0, -Math.PI / 2.2, 0]);
  // Subtle front-top highlight bar
  addPanel(10, 1.4, new THREE.Color(1.8, 2.0, 2.4), [0, 5, 10], [0.35, 0, 0]);
  // Back cool-blue rim
  addPanel(14, 3, new THREE.Color(0.9, 1.4, 2.2), [0, 2, -10], [0, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

/* --------------------------------------------------------------------------
   Shared Beveled Equilateral Glass Prism Builder
   -------------------------------------------------------------------------- */
function createBeveledPrism(size = 2.05, depth = 1.45, envMap = null) {
  const group = new THREE.Group();

  const h = size * Math.sqrt(3) * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(0, h * 0.64);
  shape.lineTo(-size * 0.5, -h * 0.36);
  shape.lineTo(size * 0.5, -h * 0.36);
  shape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 8,
    curveSegments: 16,
    steps: 1,
    bevelSize: 0.068,
    bevelThickness: 0.078,
  });
  extrudeGeo.center();

  // Crystal-clear dark smoked optical glass body (works cleanly on transparent alpha canvas)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(0x0c1526),
    metalness: 0.1,
    roughness: 0.025,
    ior: 1.62,
    iridescence: 1.0,
    iridescenceIOR: 1.44,
    iridescenceThicknessRange: [200, 700],
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    envMap,
    envMapIntensity: 3.4,
    transparent: true,
    opacity: 0.42,
    reflectivity: 1.0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const prismMesh = new THREE.Mesh(extrudeGeo, glassMat);
  prismMesh.renderOrder = 2;
  group.add(prismMesh);

  // Chromatic-dispersion Fresnel specular shell so beveled crystal facets catch real optical glass highlights
  const fresnelMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewDir);
        float ndv = clamp(abs(dot(n, v)), 0.0, 1.0);
        // Subtle RGB chromatic dispersion at grazing crystal angles
        float frR = pow(1.0 - ndv, 2.5);
        float frG = pow(1.0 - ndv, 2.9);
        float frB = pow(1.0 - ndv, 2.2);
        float keySpec = pow(max(0.0, dot(n, normalize(vec3(-0.42, 0.78, 0.52)))), 14.0) * 0.55;
        float rimSpec = pow(max(0.0, dot(n, normalize(vec3(0.65, 0.35, 0.45)))), 10.0) * 0.32;
        vec3 col = vec3(frR * 0.78, frG * 0.9, frB * 1.05) + vec3(1.0) * (keySpec + rimSpec);
        float alpha = clamp((frG * 0.62) + keySpec + rimSpec, 0.0, 0.9);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const fresnelMesh = new THREE.Mesh(extrudeGeo, fresnelMat);
  fresnelMesh.renderOrder = 3;
  group.add(fresnelMesh);

  // Crisp optical edge highlights
  const edgesGeo = new THREE.EdgesGeometry(extrudeGeo, 28);
  const edgesMat = new THREE.LineBasicMaterial({
    color: 0xeaf4ff,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
  });
  const edgeLines = new THREE.LineSegments(edgesGeo, edgesMat);
  edgeLines.renderOrder = 4;
  group.add(edgeLines);

  // Internal diagonal dispersion ribbon visible INSIDE the crystal glass
  const internalBeamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      vec3 spectrum(float t) {
        vec3 c1 = vec3(0.55, 0.35, 1.0);
        vec3 c2 = vec3(0.18, 0.78, 1.0);
        vec3 c3 = vec3(0.22, 0.92, 0.58);
        vec3 c4 = vec3(1.0, 0.82, 0.25);
        vec3 c5 = vec3(1.0, 0.32, 0.36);
        if (t < 0.25) return mix(c1, c2, t / 0.25);
        if (t < 0.50) return mix(c2, c3, (t - 0.25) / 0.25);
        if (t < 0.75) return mix(c3, c4, (t - 0.50) / 0.25);
        return mix(c4, c5, (t - 0.75) / 0.25);
      }
      void main() {
        float width = mix(0.055, 0.34, vUv.x);
        float d = abs(vUv.y - 0.5) / width;
        float core = exp(-d * d * 2.2);
        float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        vec3 col = mix(vec3(1.0), spectrum(clamp((vUv.y - 0.12) / 0.76, 0.0, 1.0)), smoothstep(0.18, 0.92, vUv.x));
        float pulse = 0.94 + 0.06 * sin(uTime * 1.8 - vUv.x * 5.0);
        gl_FragColor = vec4(col * 1.45 * pulse, core * edgeFade * 0.92);
      }
    `,
  });
  const internalBeam = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.68, size * 0.44), internalBeamMat);
  internalBeam.position.set(0.02, -0.04, 0.0);
  internalBeam.rotation.z = -0.02;
  internalBeam.renderOrder = 1;
  group.add(internalBeam);

  return { group, internalBeamMat };
}

/* --------------------------------------------------------------------------
   Crisp Optical White Input Ray (ZERO outer glow / ZERO halo / Razor clean edges)
   -------------------------------------------------------------------------- */
function createInputBeam(length = 14, height = 0.22) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;
      void main() {
        float y = abs(vUv.y - 0.5) * 2.0;
        // Crisp anti-aliased optical beam with ZERO outer glow halo
        float aa = max(fwidth(y) * 1.5, 0.04);
        float beam = 1.0 - smoothstep(0.26 - aa, 0.26 + aa, y);
        float xFade = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.96, vUv.x);
        float alpha = clamp(beam * xFade * uIntensity, 0.0, 1.0);
        vec3 col = vec3(0.97, 0.99, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(length, height), mat);
  return { mesh, mat };
}

/* --------------------------------------------------------------------------
   Full-Spectrum Volumetric Rainbow Dispersion Fan Shader
   -------------------------------------------------------------------------- */
function createRainbowFan(length = 16, startHalfH = 0.14, endHalfH = 3.2) {
  // Custom trapezoid geometry that fans cleanly from prism facet to far right edge
  const geo = new THREE.BufferGeometry();
  const segsX = 32;
  const segsY = 24;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let ix = 0; ix <= segsX; ix++) {
    const u = ix / segsX;
    const x = u * length;
    const halfH = lerp(startHalfH, endHalfH, Math.pow(u, 0.92));
    // Slight natural downward refraction droop
    const yCenter = -u * 0.65;
    for (let iy = 0; iy <= segsY; iy++) {
      const v = iy / segsY;
      const y = yCenter + (v - 0.5) * 2 * halfH;
      positions.push(x, y, 0);
      uvs.push(u, v);
    }
  }

  for (let ix = 0; ix < segsX; ix++) {
    for (let iy = 0; iy < segsY; iy++) {
      const a = ix * (segsY + 1) + iy;
      const b = (ix + 1) * (segsY + 1) + iy;
      const c = (ix + 1) * (segsY + 1) + (iy + 1);
      const d = ix * (segsY + 1) + (iy + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform float uIntensity;

      vec3 spectralColor(float t) {
        // Bottom (0.0) = deep violet -> blue -> cyan -> emerald -> gold -> orange -> red (1.0)
        vec3 v0 = vec3(0.46, 0.24, 1.00); // violet
        vec3 v1 = vec3(0.14, 0.56, 1.00); // cobalt/blue
        vec3 v2 = vec3(0.10, 0.90, 0.92); // cyan
        vec3 v3 = vec3(0.22, 0.94, 0.52); // emerald
        vec3 v4 = vec3(1.00, 0.84, 0.22); // gold
        vec3 v5 = vec3(1.00, 0.48, 0.16); // orange
        vec3 v6 = vec3(0.98, 0.22, 0.34); // crimson
        float s = clamp(t, 0.0, 1.0) * 6.0;
        if (s < 1.0) return mix(v0, v1, s);
        if (s < 2.0) return mix(v1, v2, s - 1.0);
        if (s < 3.0) return mix(v2, v3, s - 2.0);
        if (s < 4.0) return mix(v3, v4, s - 3.0);
        if (s < 5.0) return mix(v4, v5, s - 4.0);
        return mix(v5, v6, s - 5.0);
      }

      void main() {
        // Soft vertical envelope so top & bottom edges feather cleanly
        float envY = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.84, vUv.y);
        // Subtle distinct optical ray striations inside the spectrum
        float rays = 0.72 + 0.28 * pow(0.5 + 0.5 * sin(vUv.y * 44.0 + sin(vUv.x * 3.0 - uTime * 0.9) * 0.6), 2.0);
        float fineRays = 0.86 + 0.14 * sin(vUv.y * 110.0 - uTime * 0.6);
        // Distance attenuation: seamless soft emergence from inside prism, sweeping to viewport edge
        float distFade = mix(1.25, 0.56, pow(vUv.x, 0.55));
        float startBlend = smoothstep(0.0, 0.09, vUv.x);
        float shimmer = 0.92 + 0.08 * sin(vUv.x * 12.0 - uTime * 2.4 + vUv.y * 4.0);

        vec3 col = spectralColor(vUv.y);
        // Hot white-silver convergence right at the exit facet
        col = mix(vec3(1.0, 0.99, 1.0), col, smoothstep(0.0, 0.14, vUv.x));

        float alpha = envY * rays * fineRays * distFade * startBlend * shimmer * 0.64 * uIntensity;
        gl_FragColor = vec4(col * 1.15, clamp(alpha, 0.0, 1.0));
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, mat };
}

/* --------------------------------------------------------------------------
   Soft Additive Glow Sprite (prism impact flare & optical dust)
   -------------------------------------------------------------------------- */
function createGlowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(220,242,255,0.75)');
  g.addColorStop(0.45, 'rgba(148,197,255,0.22)');
  g.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/* --------------------------------------------------------------------------
   Architectural Perspective Obsidian Floor Grid (fades cleanly to transparent)
   -------------------------------------------------------------------------- */
function createStudioFloor(width = 48, depth = 26, gridScale = 1.6, chromaticGlow = true) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uGridScale: { value: gridScale },
      uChromatic: { value: chromaticGlow ? 1.0 : 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform float uGridScale;
      uniform float uChromatic;

      void main() {
        // Crisp anti-aliased architectural grid
        vec2 coord = vWorldPos.xz / uGridScale;
        vec2 grid = abs(fract(coord - 0.5) - 0.5) / fwidth(coord);
        float line = 1.0 - min(min(grid.x, grid.y), 1.0);

        // Radial distance fade from center
        float dist = length(vUv - vec2(0.5, 0.5)) * 2.0;
        float radial = 1.0 - smoothstep(0.15, 0.98, dist);

        vec3 baseCol = vec3(0.55, 0.72, 0.86) * line * 0.16;

        // Subtle chromatic caustic reflection on the floor to the right of the prism
        vec3 caustic = vec3(0.0);
        if (uChromatic > 0.5) {
          float rightMask = smoothstep(-0.5, 2.2, vWorldPos.x) * exp(-abs(vWorldPos.z) * 0.22) * exp(-max(0.0, vWorldPos.x - 1.0) * 0.12);
          float band = clamp((vWorldPos.z + 3.2) / 6.4, 0.0, 1.0);
          vec3 spec = mix(vec3(0.32, 0.48, 1.0), vec3(0.18, 0.9, 0.72), smoothstep(0.0, 0.5, band));
          spec = mix(spec, vec3(1.0, 0.42, 0.28), smoothstep(0.5, 1.0, band));
          caustic = spec * rightMask * (0.13 + line * 0.22);
        }

        vec3 col = (baseCol + caustic) * radial;
        float alpha = clamp((line * 0.18 + length(caustic) * 0.9) * radial, 0.0, 0.85);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* --------------------------------------------------------------------------
   High-DPI Procedural Texture for 3D 9:16 Vertical Glass Clip Cards (Act 03)
   -------------------------------------------------------------------------- */
function createClipCardTexture(index, accentHex, scoreText, durText, tagText) {
  const w = 360;
  const h = 640;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Deep smoked obsidian glass base
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, '#0d1118');
  bg.addColorStop(0.5, '#090c12');
  bg.addColorStop(1, '#06080c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle colored spectral sheen at top
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.14, 10, w * 0.5, h * 0.14, w * 0.78);
  glow.addColorStop(0, accentHex + '38');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Subtle dual-cam split framing mockup inside the 9:16 card
  const pad = 22;
  // Top facecam split panes
  const camH = 148;
  const camW = (w - pad * 2 - 10) / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.035)';
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 1.5;
  ctx.fillRect(pad, 68, camW, camH);
  ctx.strokeRect(pad, 68, camW, camH);
  ctx.fillRect(pad + camW + 10, 68, camW, camH);
  ctx.strokeRect(pad + camW + 10, 68, camW, camH);

  // Subtle face tracking brackets inside cam panes
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 2;
  const drawBracket = (bx, by, bw, bh) => {
    const s = 14;
    ctx.beginPath();
    ctx.moveTo(bx, by + s); ctx.lineTo(bx, by); ctx.lineTo(bx + s, by);
    ctx.moveTo(bx + bw - s, by); ctx.lineTo(bx + bw, by); ctx.lineTo(bx + bw, by + s);
    ctx.moveTo(bx, by + bh - s); ctx.lineTo(bx, by + bh); ctx.lineTo(bx + s, by + bh);
    ctx.moveTo(bx + bw - s, by + bh); ctx.lineTo(bx + bw, by + bh); ctx.lineTo(bx + bw, by + bh - s);
    ctx.stroke();
  };
  drawBracket(pad + 34, 96, 84, 88);
  drawBracket(pad + camW + 44, 96, 84, 88);

  // Main 9:16 gameplay / stage viewport area
  const stageY = 228;
  const stageH = 220;
  const stageGrad = ctx.createLinearGradient(pad, stageY, w - pad, stageY + stageH);
  stageGrad.addColorStop(0, 'rgba(255,255,255,0.045)');
  stageGrad.addColorStop(1, 'rgba(255,255,255,0.015)');
  ctx.fillStyle = stageGrad;
  ctx.fillRect(pad, stageY, w - pad * 2, stageH);
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(pad, stageY, w - pad * 2, stageH);

  // Subtle kinetic caption pill bars in center-lower stage
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(w * 0.22, stageY + stageH - 54, w * 0.34, 14);
  ctx.fillStyle = accentHex;
  ctx.fillRect(w * 0.58, stageY + stageH - 54, w * 0.20, 14);
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(w * 0.28, stageY + stageH - 32, w * 0.44, 10);

  // Crisp audio waveform bars near bottom
  const waveY = 486;
  const bars = 28;
  const barW = (w - pad * 2) / bars;
  for (let i = 0; i < bars; i++) {
    const seed = Math.sin(i * 0.72 + index * 1.9) * 0.5 + 0.5;
    const bh = 10 + seed * 42;
    ctx.fillStyle = i % 5 === 0 ? accentHex : 'rgba(226,232,240,0.42)';
    ctx.fillRect(pad + i * barW + 2, waveY + (52 - bh) * 0.5, Math.max(barW - 4, 3), bh);
  }

  // Top telemetry header (clean crisp monospace)
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText(tagText, pad, 42);

  // Viral score badge top right
  ctx.fillStyle = accentHex + '28';
  ctx.fillRect(w - pad - 76, 22, 76, 28);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(w - pad - 76, 22, 76, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(scoreText, w - pad - 38, 41);
  ctx.textAlign = 'left';

  // Bottom bar: 4K 9:16 + duration
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '500 15px "JetBrains Mono", monospace';
  ctx.fillText('4K · 9:16 SHORT', pad, h - 30);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(durText, w - pad, h - 30);
  ctx.textAlign = 'left';

  // Crisp outer 1px glass rim
  ctx.strokeStyle = accentHex + 'aa';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, w - 3, h - 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/* ==========================================================================
   1. HERO 3D SCENE (#hero-3d) — Sandwiched Glass Prism + Optical Beam
   ========================================================================== */
function initHero3D() {
  const canvas = document.getElementById('hero-3d');
  const heroEl = document.getElementById('hero');
  if (!canvas || !heroEl) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0.45, 9.2);

  const envMap = createStudioEnvMap(renderer);
  scene.environment = envMap;

  // Lighting rig
  const keyLight = new THREE.DirectionalLight(0xeef6ff, 2.2);
  keyLight.position.set(-5, 6, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x93c5fd, 1.8);
  rimLight.position.set(6, 3, -4);
  scene.add(rimLight);

  const prismPoint = new THREE.PointLight(0xbae6fd, 3.2, 12);
  prismPoint.position.set(0.4, -0.2, 2.2);
  scene.add(prismPoint);

  // Architectural floor grid + chromatic caustic reflection
  const floor = createStudioFloor(38, 22, 1.45, true);
  floor.position.set(0, -1.95, 0);
  scene.add(floor);

  // Master rig for prism + beams so scroll/mouse feels cohesive
  const stageGroup = new THREE.Group();
  stageGroup.position.set(0, -0.35, 0);
  scene.add(stageGroup);

  // Main beveled 3D optical glass prism
  const { group: prism, internalBeamMat } = createBeveledPrism(2.3, 1.62, envMap);
  prism.position.set(0, -0.14, 0);
  prism.rotation.set(0.08, -0.36, 0);
  stageGroup.add(prism);

  // Crisp white input ray entering left facet from far left edge (ZERO glow halo, ZERO flare smudge)
  const { mesh: inBeam, mat: inBeamMat } = createInputBeam(16, 0.22);
  inBeam.position.set(-8.35, -0.80, 0.08);
  inBeam.rotation.z = 0.09;
  stageGroup.add(inBeam);

  const glowTex = createGlowTexture();

  // Full-spectrum rainbow dispersion fan sweeping all the way to far right edge
  const { mesh: rainbowFan, mat: rainbowMat } = createRainbowFan(16.5, 0.22, 3.45);
  rainbowFan.position.set(0.18, -0.14, 0.02);
  rainbowFan.rotation.z = 0.04;
  stageGroup.add(rainbowFan);

  // Subtle optical dust motes drifting through the studio light
  const moteCount = 90;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (Math.random() - 0.5) * 18;
    motePos[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
    motePos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1.0;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const moteMat = new THREE.PointsMaterial({
    map: glowTex,
    color: 0xdbeafe,
    size: 0.14,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const motes = new THREE.Points(moteGeo, moteMat);
  stageGroup.add(motes);

  // Pointer & scroll state
  let targetMX = 0;
  let targetMY = 0;
  let mx = 0;
  let my = 0;
  let isVisible = true;

  if (!prefersReducedMotion && !isCoarsePointer) {
    window.addEventListener('pointermove', (e) => {
      targetMX = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
      targetMY = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
    }, { passive: true });
  }

  let lastW = 0;
  let lastH = 0;
  let lastDPR = 0;

  function resize() {
    // Guard against pre-CSS default <canvas> 300x150 intrinsic dimensions!
    const sticky = canvas.parentElement;
    let w = (sticky && sticky.clientWidth > 300) ? sticky.clientWidth : (window.innerWidth || 1440);
    let h = (sticky && sticky.clientHeight > 200) ? sticky.clientHeight : (window.innerHeight || 900);
    if (canvas.clientWidth > 300 && canvas.clientHeight > 200) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (w === lastW && h === lastH && dpr === lastDPR) return;
    lastW = w;
    lastH = h;
    lastDPR = dpr;

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);

    // Responsive framing: only use portrait scale on true narrow screens (< 768px)
    const isPortrait = w < 768;
    camera.fov = isPortrait ? 48 : 38;
    camera.updateProjectionMatrix();
    stageGroup.position.y = isPortrait ? -0.15 : -0.32;
    stageGroup.scale.setScalar(isPortrait ? 0.82 : 1.0);
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('load', resize, { once: true });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement || heroEl);
  }

  const io = new IntersectionObserver((entries) => {
    isVisible = entries[0]?.isIntersecting ?? true;
  }, { rootMargin: '120px' });
  io.observe(heroEl);

  const clock = new THREE.Clock();
  let smoothP = 0;
  let elapsed = 0;

  function renderHero() {
    requestAnimationFrame(renderHero);
    if (!isVisible) {
      clock.getDelta();
      return;
    }
    resize();

    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += prefersReducedMotion ? 0 : dt;
    const t = elapsed;

    mx = damp(mx, targetMX, 6.5, dt);
    my = damp(my, targetMY, 6.5, dt);

    const vh = window.innerHeight || 900;
    const rect = heroEl.getBoundingClientRect();
    const total = Math.max(heroEl.offsetHeight - vh, 1);
    const rawP = prefersReducedMotion ? 0 : clamp(-rect.top / total, 0, 1);
    smoothP = prefersReducedMotion ? rawP : damp(smoothP, rawP, 9.0, dt);
    const p = smoothP;

    // Smooth camera dolly-in on scroll + subtle mouse orbit
    const baseZ = (window.innerWidth < 768) ? 10.6 : 8.9;
    camera.position.x = mx * 0.55;
    camera.position.y = 0.45 - my * 0.32 - p * 0.25;
    camera.position.z = baseZ - p * 2.7;
    camera.lookAt(0, -0.32, 0);

    // Subtle prism breathing & light-catching rotation
    prism.rotation.y = -0.36 + mx * 0.24 + p * 0.52 + Math.sin(t * 0.45) * 0.04;
    prism.rotation.x = 0.08 + my * 0.14 + Math.cos(t * 0.35) * 0.02;
    prism.position.y = -0.15 + Math.sin(t * 0.8) * 0.04;

    // Update shaders
    inBeamMat.uniforms.uTime.value = t;
    rainbowMat.uniforms.uTime.value = t;
    internalBeamMat.uniforms.uTime.value = t;

    motes.rotation.y = t * 0.018;

    renderer.render(scene, camera);
  }

  renderHero();
}

/* ==========================================================================
   2. SCROLL STORY 3D SCENE (#story-3d) — 3-Act Camera Pan
      Act 01: 3-Hour VOD Optical Waveform Ribbon (left)
      Act 02: Local AI Glass Prism & Scanner Rings (center)
      Act 03: Rising 3D 9:16 Vertical Viral Short Glass Cards (right)
   ========================================================================== */
function initStory3D() {
  const canvas = document.getElementById('story-3d');
  const storyEl = document.getElementById('story');
  if (!canvas || !storyEl) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x060709, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060709, 0.032);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120);
  const envMap = createStudioEnvMap(renderer);
  scene.environment = envMap;

  // Lighting
  const dir1 = new THREE.DirectionalLight(0xeef6ff, 2.0);
  dir1.position.set(-6, 8, 8);
  scene.add(dir1);

  const dir2 = new THREE.DirectionalLight(0x93c5fd, 1.5);
  dir2.position.set(12, 5, -5);
  scene.add(dir2);

  const centerLight = new THREE.PointLight(0xbae6fd, 3.6, 18);
  centerLight.position.set(0, 0.5, 3);
  scene.add(centerLight);

  const rightLight = new THREE.PointLight(0xa78bfa, 2.8, 22);
  rightLight.position.set(10, 2.5, 4);
  scene.add(rightLight);

  // Continuous obsidian architectural grid floor across all 3 acts
  const floor = createStudioFloor(66, 28, 1.5, true);
  floor.position.set(2, -2.35, 0);
  scene.add(floor);

  /* --- ACT 01 (Left: x = -12 .. -2): 3-Hour VOD 3D Audio Waveform Monolith --- */
  const act1Group = new THREE.Group();
  scene.add(act1Group);

  const barCount = 46;
  const barGeo = new THREE.BoxGeometry(0.11, 1, 0.14);
  const barMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    emissive: 0x1e3a5f,
    emissiveIntensity: 0.45,
    metalness: 0.25,
    roughness: 0.14,
    clearcoat: 1.0,
    envMap,
    envMapIntensity: 2.0,
  });
  const waveBars = [];
  for (let i = 0; i < barCount; i++) {
    const u = i / (barCount - 1);
    const x = lerp(-13.5, -1.6, u);
    const bar = new THREE.Mesh(barGeo, barMat);
    const baseH = 0.35 + Math.pow(Math.sin(u * Math.PI), 0.7) * (0.6 + 1.45 * Math.abs(Math.sin(i * 0.65) * Math.cos(i * 0.27)));
    bar.position.set(x, 0.15, (Math.sin(i * 0.4) * 0.25));
    bar.scale.y = baseH;
    act1Group.add(bar);
    waveBars.push({ mesh: bar, baseH, idx: i });
  }

  // White VOD optical beam piercing through the waveform straight into the prism
  const { mesh: storyInBeam, mat: storyInBeamMat } = createInputBeam(16, 0.22);
  storyInBeam.position.set(-8.3, 0.15, 0.05);
  act1Group.add(storyInBeam);

  /* --- ACT 02 (Center: x = 0): Local AI Glass Prism + Orbital Scanner Rings --- */
  const { group: storyPrism, internalBeamMat: storyInternalMat } = createBeveledPrism(2.35, 1.65, envMap);
  storyPrism.position.set(0, 0.2, 0);
  storyPrism.rotation.set(0.08, -0.35, 0);
  scene.add(storyPrism);

  // Delicate architectural scanner rings orbiting the prism
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.012, 8, 96), ringMat);
  ring1.position.set(0, 0.2, 0);
  ring1.rotation.set(Math.PI * 0.38, 0.3, 0);
  scene.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.009, 8, 96), ringMat.clone());
  ring2.material.opacity = 0.18;
  ring2.position.set(0, 0.2, 0);
  ring2.rotation.set(-Math.PI * 0.32, -0.45, 0.2);
  scene.add(ring2);

  // Full-spectrum rainbow fan shooting across Act 02 → Act 03
  const { mesh: storyRainbow, mat: storyRainbowMat } = createRainbowFan(18.5, 0.26, 3.8);
  storyRainbow.position.set(0.35, 0.2, -0.15);
  storyRainbow.rotation.z = 0.03;
  scene.add(storyRainbow);

  /* --- ACT 03 (Right: x = +3.5 .. +15.5): 14 Rising 3D 9:16 Vertical Glass Clip Cards --- */
  const clipCards = [];
  const cardConfigs = [
    { x: 4.5,  y: 0.65, z: 0.8,  ry: -0.22, accent: '#38bdf8', score: '9.8/10', dur: '00:34', tag: 'CLIP 01 · HOOK' },
    { x: 6.2,  y: 1.55, z: -0.9, ry: -0.18, accent: '#34d399', score: '9.6/10', dur: '00:42', tag: 'CLIP 02 · ARC' },
    { x: 7.4,  y: 0.45, z: 1.4,  ry: -0.22, accent: '#a78bfa', score: '9.5/10', dur: '00:28', tag: 'CLIP 03 · DUAL' },
    { x: 8.8,  y: 1.05, z: 0.2,  ry: -0.14, accent: '#fbbf24', score: '9.7/10', dur: '00:51', tag: 'CLIP 04 · VIRAL' },
    { x: 9.5,  y: -0.55, z: -1.3, ry: -0.10, accent: '#f472b6', score: '9.4/10', dur: '00:39', tag: 'CLIP 05 · REACT' },
    { x: 10.6, y: 1.65, z: -0.3, ry: -0.16, accent: '#22d3ee', score: '9.9/10', dur: '00:46', tag: 'CLIP 06 · 4K' },
    { x: 11.1, y: -0.05, z: 1.5, ry: -0.22, accent: '#4ade80', score: '9.3/10', dur: '00:31', tag: 'CLIP 07 · HOOK' },
    { x: 12.4, y: 0.95, z: 0.5,  ry: -0.12, accent: '#fb923c', score: '9.6/10', dur: '00:54', tag: 'CLIP 08 · ARC' },
    { x: 13.1, y: -0.65, z: -0.9, ry: -0.08, accent: '#818cf8', score: '9.2/10', dur: '00:37', tag: 'CLIP 09 · DUAL' },
    { x: 14.2, y: 1.35, z: -0.1, ry: -0.15, accent: '#f87171', score: '9.7/10', dur: '00:44', tag: 'CLIP 10 · 4K' },
  ];

  const cardGeo = new THREE.BoxGeometry(1.18, 2.08, 0.045);
  const sideGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    metalness: 0.55,
    roughness: 0.15,
    envMap,
    envMapIntensity: 2.0,
  });

  cardConfigs.forEach((cfg, i) => {
    const tex = createClipCardTexture(i, cfg.accent, cfg.score, cfg.dur, cfg.tag);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.22,
      metalness: 0.18,
      emissive: new THREE.Color(cfg.accent),
      emissiveMap: tex,
      emissiveIntensity: 0.32,
    });
    const mats = [sideGlassMat, sideGlassMat, sideGlassMat, sideGlassMat, faceMat, faceMat];
    const card = new THREE.Mesh(cardGeo, mats);
    card.position.set(cfg.x, cfg.y, cfg.z);
    card.rotation.y = cfg.ry;
    scene.add(card);
    clipCards.push({ mesh: card, cfg, phase: i * 0.85 });
  });

  // Ambient optical dust across the entire panoramic stage
  const glowTex = createGlowTexture();
  const dustCount = 150;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = lerp(-15, 17, Math.random());
    dustPos[i * 3 + 1] = (Math.random() - 0.5) * 8;
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * 8 - 1.5;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    map: glowTex,
    color: 0xdbeafe,
    size: 0.15,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  scene.add(dust);

  let isVisible = false;
  let smoothSP = 0;
  let mx = 0;
  let my = 0;
  let targetMX = 0;
  let targetMY = 0;

  if (!prefersReducedMotion && !isCoarsePointer) {
    window.addEventListener('pointermove', (e) => {
      targetMX = (e.clientX / (window.innerWidth || 1) - 0.5) * 2;
      targetMY = (e.clientY / (window.innerHeight || 1) - 0.5) * 2;
    }, { passive: true });
  }

  let lastW = 0;
  let lastH = 0;
  let lastDPR = 0;

  function resize() {
    const sticky = canvas.parentElement;
    let w = (sticky && sticky.clientWidth > 300) ? sticky.clientWidth : (window.innerWidth || 1440);
    let h = (sticky && sticky.clientHeight > 200) ? sticky.clientHeight : (window.innerHeight || 900);
    if (canvas.clientWidth > 300 && canvas.clientHeight > 200) {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    if (w === lastW && h === lastH && dpr === lastDPR) return;
    lastW = w;
    lastH = h;
    lastDPR = dpr;

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.fov = w < 768 ? 54 : 40;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('load', resize, { once: true });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resize);
    ro.observe(canvas.parentElement || storyEl);
  }

  const io = new IntersectionObserver((entries) => {
    isVisible = entries[0]?.isIntersecting ?? false;
  }, { rootMargin: '200px' });
  io.observe(storyEl);

  const clock = new THREE.Clock();
  let elapsed = 0;

  function renderStory() {
    requestAnimationFrame(renderStory);
    if (!isVisible) {
      clock.getDelta();
      return;
    }
    resize();

    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += prefersReducedMotion ? 0 : dt;
    const t = elapsed;

    mx = damp(mx, targetMX, 5.5, dt);
    my = damp(my, targetMY, 5.5, dt);

    const vh = window.innerHeight || 900;
    const rect = storyEl.getBoundingClientRect();
    const total = Math.max(storyEl.offsetHeight - vh, 1);
    const rawSP = clamp(-rect.top / total, 0, 1);
    smoothSP = prefersReducedMotion ? rawSP : damp(smoothSP, rawSP, 7.5, dt);

    // Smooth camera pan across Act 01 (x=-7.6) -> Act 02 (x=0.3) -> Act 03 (x=9.6)
    const camX = lerp(-7.6, 9.6, smoothSP) + mx * 0.45;
    const isPortrait = window.innerWidth < 768;
    const camZ = (isPortrait ? 11.4 : 8.8) + Math.sin(smoothSP * Math.PI) * 1.1;
    const camY = 0.65 - my * 0.25 + smoothSP * 0.25;

    camera.position.set(camX, camY, camZ);
    camera.lookAt(camX + 0.65, 0.15, 0);

    // Animate Act 01 waveform bars smoothly
    for (let i = 0; i < waveBars.length; i++) {
      const b = waveBars[i];
      const pulse = 0.85 + 0.28 * Math.sin(t * 2.4 + b.idx * 0.42);
      b.mesh.scale.y = b.baseH * pulse;
    }

    // Animate Act 02 prism & scanner rings
    storyPrism.rotation.y = -0.35 + smoothSP * 1.1 + Math.sin(t * 0.5) * 0.06;
    ring1.rotation.z = t * 0.28;
    ring2.rotation.z = -t * 0.22;

    // Animate Act 03 rising 9:16 clip cards (rise smoothly as user scrolls into Act 03)
    const riseProgress = smoothstep(0.32, 0.88, smoothSP);
    for (let i = 0; i < clipCards.length; i++) {
      const c = clipCards[i];
      const delay = i * 0.035;
      const localRise = smoothstep(delay, Math.min(1, delay + 0.55), riseProgress);
      const yOffset = (1 - localRise) * -2.2 + Math.sin(t * 1.05 + c.phase) * 0.1;
      c.mesh.position.y = c.cfg.y + yOffset;
      c.mesh.rotation.y = c.cfg.ry + Math.sin(t * 0.5 + c.phase) * 0.05 + mx * 0.06;
    }

    storyInBeamMat.uniforms.uTime.value = t;
    storyRainbowMat.uniforms.uTime.value = t;
    storyInternalMat.uniforms.uTime.value = t;

    renderer.render(scene, camera);
  }

  renderStory();
}

/* ==========================================================================
   3. CLOSING FINALE 3D SCENE (#finale-3d) — Horizon Spectrum & Glass Monolith
   ========================================================================== */
function initFinale3D() {
  const canvas = document.getElementById('finale-3d');
  const finaleEl = document.getElementById('finale');
  if (!canvas || !finaleEl) return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (e) {
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
  camera.position.set(0, 0.5, 9.2);

  const envMap = createStudioEnvMap(renderer);
  scene.environment = envMap;

  const key = new THREE.DirectionalLight(0xeef6ff, 1.9);
  key.position.set(-4, 6, 5);
  scene.add(key);

  const rim = new THREE.PointLight(0x93c5fd, 3.0, 16);
  rim.position.set(0, -0.5, 3);
  scene.add(rim);

  // Perspective obsidian horizon grid with chromatic sheen
  const floor = createStudioFloor(38, 22, 1.4, true);
  floor.position.set(0, -1.75, 0);
  scene.add(floor);

  // Slow-rotating smoked-crystal prism silhouette anchored on the lower horizon behind the CTA
  const { group: fPrism, internalBeamMat: fInternal } = createBeveledPrism(2.55, 1.75, envMap);
  fPrism.position.set(0, -1.65, -1.8);
  fPrism.rotation.set(0.14, 0.4, 0);
  scene.add(fPrism);

  // Subtle horizontal spectrum ribbon sweeping across the lower horizon
  const { mesh: fRainbow, mat: fRainbowMat } = createRainbowFan(18, 0.32, 2.8);
  fRainbow.position.set(-0.2, -1.65, -2.0);
  fRainbow.rotation.z = 0.02;
  fRainbowMat.uniforms.uIntensity.value = 0.45;
  scene.add(fRainbow);

  const { mesh: fBeam, mat: fBeamMat } = createInputBeam(14, 0.22);
  fBeam.position.set(-7.4, -1.75, -1.9);
  fBeam.rotation.z = 0.02;
  fBeamMat.uniforms.uIntensity.value = 0.45;
  scene.add(fBeam);

  let isVisible = false;
  let lastW = 0;
  let lastH = 0;
  let lastDPR = 0;
  function resize() {
    let w = (finaleEl.clientWidth > 300) ? finaleEl.clientWidth : (window.innerWidth || 1440);
    let h = (finaleEl.clientHeight > 200) ? finaleEl.clientHeight : 520;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.2);
    if (w === lastW && h === lastH && dpr === lastDPR) return;
    lastW = w;
    lastH = h;
    lastDPR = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.fov = w < 768 ? 52 : 40;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(resize);
    ro.observe(finaleEl);
  }

  const io = new IntersectionObserver((entries) => {
    isVisible = entries[0]?.isIntersecting ?? false;
  }, { rootMargin: '160px' });
  io.observe(finaleEl);

  const clock = new THREE.Clock();
  function renderFinale() {
    requestAnimationFrame(renderFinale);
    if (!isVisible) return;
    const t = prefersReducedMotion ? 0 : clock.getElapsedTime();
    fPrism.rotation.y = 0.4 + t * 0.16;
    fPrism.rotation.x = 0.14 + Math.sin(t * 0.4) * 0.05;
    fInternal.uniforms.uTime.value = t;
    fRainbowMat.uniforms.uTime.value = t;
    fBeamMat.uniforms.uTime.value = t;
    camera.lookAt(0, -0.35, 0);
    renderer.render(scene, camera);
  }
  renderFinale();
}

// Boot all real-time 3D stages
initHero3D();
initStory3D();
initFinale3D();
