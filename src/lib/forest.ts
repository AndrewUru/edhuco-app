/**
 * El bosque de EDHUCO: una escena Three.js que vive detrás de todas las páginas.
 *
 *  - journey: la cámara recorre un sendero según el scroll (bosque → jaguar →
 *             vuelo del cóndor → suelo de la serpiente → claro)
 *  - ritual:  la cámara se queda en el claro, frente al círculo, que respira
 *             y late con el sonido
 *  - quiz:    deriva lenta entre los árboles
 */
import { air, woodland } from './woodland';
import * as THREE from 'three';

export type SceneMode = 'journey' | 'ritual' | 'quiz';

/** Atmósfera de una fase del ritual: velocidad de las luciérnagas y cuánto responde la escena al sonido. */
export interface Mood {
  motion: number;
  pulse: number;
}
export const CALM: Mood = { motion: 1, pulse: 1 };

export interface Forest {
  setProgress(p: number): void;
  setMode(m: SceneMode): void;
  setAccent(hex: string): void;
  setLevelSource(fn: () => number): void;
  setBreath(startMs: number | null): void;
  setMood(m: Mood): void;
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
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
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
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${air}
      varying vec3 vDir;
      void main() {
        vec3 ray=normalize(vDir);
        float d=length(ray-sunDir);
        vec3 c=mist(ray)+vec3(1.,.79,.49)*(exp(-d*19.)*.7+1.-smoothstep(.026,.028,d));
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(450, 32, 16), skyMat);
  sky.renderOrder = -1;
  scene.add(sky);

  const rand = rng(7);
  woodland(scene, small, rand, pathX, groundHeight, CLEARING_Z);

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
        vAlpha = (0.35 + 0.65 * flick * flick) * (1.0 - smoothstep(20.0, 85.0, -mv.z));
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uLevel;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = (1.0 - smoothstep(0.0, 0.5, d));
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
        void main(){ float d = length(vUv - 0.5) * 2.0; float a = (1.0 - smoothstep(0.55, 1.0, d)) * (0.10 + uLevel * 0.35); gl_FragColor = vec4(uColor, a); }`,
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
  const mood: Mood = { ...CALM };
  const moodNow: Mood = { ...CALM };
  let fireTime = 0;
  let ringSize = 1;
  const accent = new THREE.Color('#d6b56d');
  const camPos = curve.getPoint(0);
  const camLook = curve.getPoint(0.03);
  const wantPos = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  camera.position.copy(camPos);
  camera.lookAt(camLook);

  let dirty = true;
  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    dirty = true;
    camera.aspect = w / h;
    camera.fov = w / h < 0.8 ? 68 : 58;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const fireTint = new THREE.Color("#ffe3a3");
  const clock = new THREE.Clock();
  let raf = 0;
  function frame() {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, clock.getDelta());
    const t = reduceMotion ? 0 : clock.elapsedTime;
    const rawLevel = levelFn();
    // With reduced motion the background only changes on input or during the ritual.
    if (reduceMotion && !dirty && !rawLevel && !breathStart && ringColor.equals(accent)) return;
    dirty = false;
    // La atmósfera cambia despacio entre fases.
    const km = reduceMotion ? 1 : 1 - Math.exp(-dt * 0.8);
    moodNow.motion += (mood.motion - moodNow.motion) * km;
    moodNow.pulse += (mood.pulse - moodNow.pulse) * km;
    const level = Math.min(1, rawLevel * moodNow.pulse);
    if (!reduceMotion) fireTime += dt * moodNow.motion;

    if (mode === 'journey') {
      progress += reduceMotion ? target - progress : (target - progress) * (1 - Math.exp(-dt * 3.2));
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
    const k = reduceMotion ? 1 : 1 - Math.exp(-dt * (mode === 'journey' ? 6 : 1.4));
    camPos.lerp(wantPos, k);
    camLook.lerp(wantLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    sky.position.copy(camera.position);

    // color de acento
    if (reduceMotion) ringColor.copy(accent);
    else ringColor.lerp(accent, 1 - Math.exp(-dt * 1.5));
    fireMat.uniforms.uColor.value.copy(ringColor).lerp(fireTint, 0.35);
    // El tiempo de las luciérnagas se acumula: cambiar su velocidad no las hace saltar.
    fireMat.uniforms.uTime.value = fireTime;
    fireMat.uniforms.uLevel.value = level;
    (glow.material as THREE.ShaderMaterial).uniforms.uLevel.value = level;

    // el círculo respira y late
    const breath = breathStart !== null ? breathValue(breathStart) : 0;
    // En el ritual el círculo es algo menor, para que el texto quepa alrededor sin pisarlo.
    ringSize += ((mode === 'ritual' ? 0.78 : 1) - ringSize) * (reduceMotion ? 1 : 1 - Math.exp(-dt * 1.5));
    const s = (1 + breath * 0.2 + level * 0.12) * ringSize;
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
      dirty = true;
      target = Math.min(1, Math.max(0, v));
    },
    setMode(m2) {
      dirty = true;
      mode = m2;
    },
    setAccent(hex) {
      dirty = true;
      accent.set(hex);
    },
    setLevelSource(fn) {
      levelFn = fn;
    },
    setBreath(start) {
      dirty = true;
      breathStart = start;
    },
    setMood(m) {
      dirty = true;
      Object.assign(mood, m);
    },
  };
  return instance;
}
