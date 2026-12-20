/**
 * El bosque de EDHUCO: una escena Three.js que vive detrás de todas las páginas.
 *
 *  - journey: la cámara recorre un sendero según el scroll (bosque → jaguar →
 *             vuelo del cóndor → suelo de la serpiente → claro)
 *  - ritual:  la cámara se queda en el claro, frente al círculo, que respira
 *             y late con el sonido
 *  - quiz:    deriva lenta entre los árboles
 */
import * as THREE from 'three';

export type SceneMode = 'journey' | 'ritual' | 'quiz';

export interface Forest {
  setProgress(p: number): void;
  setMode(m: SceneMode): void;
  setAccent(hex: string): void;
  setLevelSource(fn: () => number): void;
  setBreath(startMs: number | null): void;
}

let instance: Forest | null = null;
export const getForest = () => instance;

/** Ciclo de respiración compartido con la interfaz: 4 s inhalar, 6 s exhalar. */
export const BREATH_IN = 4000;
export const BREATH_OUT = 6000;
export function breathValue(startMs: number, now = performance.now()) {
  const t = (now - startMs) % (BREATH_IN + BREATH_OUT);
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x);
  return t < BREATH_IN ? ease(t / BREATH_IN) : 1 - ease((t - BREATH_IN) / BREATH_OUT);
}

const pathX = (z: number) => Math.sin(z * 0.035) * 6 + Math.sin(z * 0.011) * 4;
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
function groundHeight(x: number, z: number) {
  const d = Math.abs(x - pathX(z));
  const hills = Math.sin(x * 0.05) * Math.cos(z * 0.043) * 3.2 + Math.sin(x * 0.13 + z * 0.07) * 1.1;
  const rim = Math.max(0, Math.abs(x) - 55) * 0.35;
  return (hills + rim) * smooth(3, 20, d);
}

// Un generador pseudoaleatorio con semilla, para que el bosque sea siempre el mismo.
function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

const CLEARING_Z = -134;

export function initForest(canvas: HTMLCanvasElement): Forest | null {
  if (instance) return instance;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const small = matchMedia('(max-width: 720px)').matches;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;

  const scene = new THREE.Scene();
  const fogColor = new THREE.Color('#2a2b22');
  scene.background = fogColor;
  scene.fog = new THREE.FogExp2(fogColor, 0.02);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 600);

  // ── Cielo ────────────────────────────────────────────────
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color('#050c0b') },
      mid: { value: new THREE.Color('#1b2722') },
      horizon: { value: new THREE.Color('#8a5428') },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 top; uniform vec3 mid; uniform vec3 horizon;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = mix(horizon, mid, smoothstep(-0.02, 0.16, h));
        c = mix(c, top, smoothstep(0.14, 0.55, h));
        float sun = pow(max(0.0, dot(normalize(vec3(vDir.x, 0.0, vDir.z)), vec3(0.0, 0.0, -1.0))), 8.0);
        c += vec3(1.0, 0.55, 0.22) * sun * (1.0 - smoothstep(0.0, 0.3, abs(h))) * 0.45;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);

  // ── Luz ──────────────────────────────────────────────────
  scene.add(new THREE.HemisphereLight('#9db3a6', '#1b120a', 0.75));
  const sun = new THREE.DirectionalLight('#ffad6b', 1.6);
  sun.position.set(-30, 25, -160);
  scene.add(sun);

  // ── Suelo ────────────────────────────────────────────────
  const groundGeo = new THREE.PlaneGeometry(260, 300, small ? 90 : 150, small ? 100 : 170);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(0, 0, -60);
  const pos = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i)));
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ color: '#2b2a1c', roughness: 1, flatShading: true }),
  );
  scene.add(ground);

  // ── Árboles ──────────────────────────────────────────────
  const rand = rng(7);
  const treeCount = small ? 900 : 1700;
  const coneGeo = new THREE.ConeGeometry(1, 1, 7);
  coneGeo.translate(0, 0.5, 0);
  const trees = new THREE.InstancedMesh(
    coneGeo,
    new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, flatShading: true }),
    treeCount * 2,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();
  let placed = 0;
  let guard = 0;
  while (placed < treeCount && guard++ < treeCount * 20) {
    const x = (rand() - 0.5) * 230;
    const z = 75 - rand() * 280;
    const dPath = Math.abs(x - pathX(z));
    if (dPath < 3.5 + rand() * 4) continue;
    const dClear = Math.hypot(x - pathX(CLEARING_Z), z - CLEARING_Z);
    if (dClear < 16) continue;
    const h = 7 + rand() * 10 + Math.min(6, dPath * 0.05);
    const r = h * (0.18 + rand() * 0.06);
    const y = groundHeight(x, z) - 0.5;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI);
    col.setHSL(0.3 + rand() * 0.08, 0.25 + rand() * 0.15, 0.09 + rand() * 0.06);
    // tronco + copa en dos pisos
    sc.set(r, h * 0.62, r);
    p.set(x, y + h * 0.12, z);
    trees.setMatrixAt(placed * 2, m.compose(p, q, sc));
    trees.setColorAt(placed * 2, col);
    sc.set(r * 0.72, h * 0.55, r * 0.72);
    p.set(x, y + h * 0.45, z);
    trees.setMatrixAt(placed * 2 + 1, m.compose(p, q, sc));
    trees.setColorAt(placed * 2 + 1, col.offsetHSL(0, 0, 0.015));
    placed++;
  }
  trees.count = placed * 2;
  trees.instanceMatrix.needsUpdate = true;
  if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
  scene.add(trees);

  // ── Montañas (siluetas sin niebla) ───────────────────────
  const mountMat = new THREE.MeshBasicMaterial({ color: '#191d18', fog: false });
  const mountains = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const h = 50 + rand() * 70;
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(h * 0.9, h, 5 + Math.floor(rand() * 3)), mountMat);
    const a = -Math.PI / 2 + (rand() - 0.5) * 2.4;
    const d = 300 + rand() * 60;
    mesh.position.set(Math.cos(a) * d, h / 2 - 12, -60 + Math.sin(a) * d);
    mesh.rotation.y = rand() * Math.PI;
    mountains.add(mesh);
  }
  scene.add(mountains);

  // ── Luciérnagas ──────────────────────────────────────────
  const fireCount = small ? 380 : 650;
  const fPos = new Float32Array(fireCount * 3);
  const fPhase = new Float32Array(fireCount);
  for (let i = 0; i < fireCount; i++) {
    const z = 60 - rand() * 210;
    fPos[i * 3] = pathX(z) + (rand() - 0.5) * 50;
    fPos[i * 3 + 1] = 0.4 + rand() * 9 + (z < -25 && z > -60 ? rand() * 22 : 0);
    fPos[i * 3 + 2] = z;
    fPhase[i] = rand();
  }
  const fireGeo = new THREE.BufferGeometry();
  fireGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  fireGeo.setAttribute('phase', new THREE.BufferAttribute(fPhase, 1));
  const fireMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uLevel: { value: 0 },
      uColor: { value: new THREE.Color('#f1c97a') },
      uScale: { value: renderer.getPixelRatio() * (small ? 1.2 : 1) },
      uMotion: { value: reduceMotion ? 0.15 : 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uLevel; uniform float uScale; uniform float uMotion;
      attribute float phase;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        float t = uTime * uMotion;
        p += vec3(sin(t * 0.31 + phase * 6.3) * 0.9, sin(t * 0.47 + phase * 4.1) * 0.6, cos(t * 0.23 + phase * 5.7) * 0.9);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uScale * (5.0 + uLevel * 9.0) * (14.0 / max(1.0, -mv.z));
        float flick = sin(t * 1.6 + phase * 40.0);
        vAlpha = (0.35 + 0.65 * flick * flick) * smoothstep(120.0, 20.0, -mv.z);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uLevel;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uColor, a * a * vAlpha * (0.75 + uLevel));
      }`,
  });
  scene.add(new THREE.Points(fireGeo, fireMat));

  // ── El círculo (brújula) en el claro ─────────────────────
  const ringColor = new THREE.Color('#d6b56d');
  const ringMat = new THREE.MeshBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const lineMat = new THREE.LineBasicMaterial({ color: ringColor, transparent: true, opacity: 0.55, fog: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const ring = new THREE.Group();
  ring.add(new THREE.Mesh(new THREE.RingGeometry(3.0, 3.045, 160), ringMat));
  ring.add(new THREE.Mesh(new THREE.RingGeometry(2.55, 2.565, 160), ringMat));
  const ticks: number[] = [];
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    const len = i % 10 === 0 ? 0.32 : 0.14;
    ticks.push(Math.cos(a) * 3.12, Math.sin(a) * 3.12, 0, Math.cos(a) * (3.12 + len), Math.sin(a) * (3.12 + len), 0);
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
  const tickRing = new THREE.LineSegments(tickGeo, lineMat);
  ring.add(tickRing);
  const diamondGeo = new THREE.OctahedronGeometry(0.16, 0);
  for (let i = 0; i < 4; i++) {
    const d = new THREE.Mesh(diamondGeo, ringMat);
    const a = (i / 4) * Math.PI * 2 + Math.PI / 2;
    d.position.set(Math.cos(a) * 3.65, Math.sin(a) * 3.65, 0);
    d.scale.set(0.8, i % 2 === 0 ? 2.4 : 1.4, 0.8);
    d.rotation.z = a - Math.PI / 2;
    ring.add(d);
  }
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(4.5, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: { uColor: { value: ringColor }, uLevel: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uLevel; varying vec2 vUv;
        void main(){ float d = length(vUv - 0.5) * 2.0; float a = smoothstep(1.0, 0.55, d) * (0.10 + uLevel * 0.35); gl_FragColor = vec4(uColor, a); }`,
    }),
  );
  ring.add(glow);
  const ringBase = new THREE.Vector3(pathX(CLEARING_Z), 4.2, CLEARING_Z);
  ring.position.copy(ringBase);
  scene.add(ring);

  // ── Sendero de la cámara ─────────────────────────────────
  // 13 puntos; los pares (0,2,4…12) coinciden con los capítulos del viaje.
  const keys: [number, number][] = [
    [48, 3.4], [36, 2.7], [22, 2.1], [8, 1.8], [-8, 1.4], [-22, 6], [-40, 24],
    [-58, 11], [-74, 0.75], [-88, 1.2], [-102, 2], [-112, 2.3], [-119, 2.5],
  ];
  const curve = new THREE.CatmullRomCurve3(
    keys.map(([z, y]) => new THREE.Vector3(pathX(z), groundHeight(pathX(z), z) + y, z)),
    false,
    'catmullrom',
    0.4,
  );

  // ── Estado ───────────────────────────────────────────────
  let mode: SceneMode = 'journey';
  let target = 0;
  let progress = 0;
  let levelFn: () => number = () => 0;
  let breathStart: number | null = null;
  const accent = new THREE.Color('#d6b56d');
  const camPos = curve.getPoint(0);
  const camLook = curve.getPoint(0.03);
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 68 : 58;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    const level = levelFn();

    if (mode === 'journey') {
      progress += (target - progress) * (1 - Math.exp(-dt * 3.2));
      curve.getPoint(Math.min(1, progress), wantPos);
      const ahead = Math.min(1, progress + 0.035);
      curve.getPoint(ahead, wantLook);
      // al final, la mirada se va hacia el círculo
      wantLook.lerp(ringBase, smooth(0.88, 1, progress));
    } else if (mode === 'ritual') {
      wantPos.set(ringBase.x + Math.sin(t * 0.07) * 0.4, ringBase.y - 1.5 + Math.sin(t * 0.11) * 0.15, CLEARING_Z + 13.5);
      wantLook.copy(ringBase);
    } else {
      const z = 14 + Math.sin(t * 0.03) * 10;
      wantPos.set(pathX(z) + Math.sin(t * 0.05) * 1.5, groundHeight(pathX(z), z) + 2.2, z);
      wantLook.set(pathX(z - 12), 3.2 + Math.sin(t * 0.08) * 0.6, z - 12);
    }
    const k = 1 - Math.exp(-dt * (mode === 'journey' ? 6 : 1.4));
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    sky.position.copy(camera.position);

    // color de acento
    ringColor.lerp(accent, 1 - Math.exp(-dt * 1.5));
    fireMat.uniforms.uColor.value.copy(ringColor).lerp(new THREE.Color('#ffe3a3'), 0.35);
    fireMat.uniforms.uTime.value = t;
    fireMat.uniforms.uLevel.value = level;
    (glow.material as THREE.ShaderMaterial).uniforms.uLevel.value = level;

    // el círculo respira y late
    const breath = breathStart !== null ? breathValue(breathStart) : 0;
    const s = 1 + breath * 0.14 + level * 0.12;
    ring.scale.setScalar(s);
    ring.lookAt(camera.position);
    if (!reduceMotion) tickRing.rotation.z = t * 0.02;
    ringMat.opacity = 0.55 + level * 0.45 + breath * 0.15;

    renderer.render(scene, camera);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) cancelAnimationFrame(raf);
    else {
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    }
  });
  raf = requestAnimationFrame(frame);

  instance = {
    setProgress(v) {
      target = Math.min(1, Math.max(0, v));
    },
    setMode(m2) {
      mode = m2;
    },
    setAccent(hex) {
      accent.set(hex);
    },
    setLevelSource(fn) {
      levelFn = fn;
    },
    setBreath(start) {
      breathStart = start;
    },
  };
  return instance;
}
