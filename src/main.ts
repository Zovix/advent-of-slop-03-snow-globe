import './main.css';
import * as THREE from 'three';
import { buildGlobe } from './globe.js';
import { Flakes, FLAKE_GRAVITY } from './flakes.js';

const foundStage = document.querySelector<HTMLElement>('#stage');
const foundCanvas = document.querySelector<HTMLCanvasElement>('#globe');
if (foundStage === null || foundCanvas === null) throw new Error('Missing #stage or #globe in index.html');
const stage: HTMLElement = foundStage;
const canvas: HTMLCanvasElement = foundCanvas;
const fallback = document.querySelector<HTMLElement>('#fallback');
const hint = document.querySelector<HTMLElement>('#hint');
const status = document.querySelector<HTMLElement>('#status');
const shakeButton = document.querySelector<HTMLButtonElement>('#shake');

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const smallScreen = window.innerWidth < 720 || window.matchMedia('(pointer: coarse)').matches;
const FLAKE_COUNT = reducedMotion ? 900 : smallScreen ? 1300 : 2200;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** A message instead of a broken canvas, for no WebGL or a lost context. */
function showFallback(message: string): void {
  canvas.style.display = 'none';
  if (fallback !== null) {
    fallback.textContent = message;
    fallback.hidden = false;
  }
  hint?.classList.add('gone');
}

let renderer: THREE.WebGLRenderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch {
  showFallback('This snow globe needs WebGL, and this browser would not give it a graphics context.');
  throw new Error('WebGL unavailable');
}

renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const FOV = 32;
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
const CAMERA_TARGET = new THREE.Vector3(0, -0.12, 0);
const CAMERA_DISTANCE = 5.05;
camera.position.set(0, 0.1, CAMERA_DISTANCE);
camera.lookAt(CAMERA_TARGET);

const globe = buildGlobe(renderer);
scene.background = globe.background;
if (globe.env !== null) scene.environment = globe.env;
globe.group.rotation.x = 0.06;
scene.add(globe.group);

const flakes = new Flakes(FLAKE_COUNT);
globe.group.add(flakes.points);

// --- the globe is a damped spring the pointer pulls on ---------------------

const target = new THREE.Vector3(0, 0, 0);
const offset = new THREE.Vector3(0, 0, 0);
const velocity = new THREE.Vector3(0, 0, 0);
const prevVelocity = new THREE.Vector3(0, 0, 0);
const accel = new THREE.Vector3(0, 0, 0);
const accelLocal = new THREE.Vector3(0, 0, 0);
const gravityLocal = new THREE.Vector3(0, -FLAKE_GRAVITY, 0);
const worldGravity = new THREE.Vector3(0, -FLAKE_GRAVITY, 0);
const swirlTarget = new THREE.Vector3(0, 0, 0);
const omega = new THREE.Vector3(0, 0, 0);
const spin = new THREE.Vector3(0, 0, 0);
const invQuat = new THREE.Quaternion();
const prevQuat = new THREE.Quaternion();
const dQuat = new THREE.Quaternion();
const spinAxis = new THREE.Vector3();
const parallax = new THREE.Vector2(0, 0);
const parallaxTarget = new THREE.Vector2(0, 0);

const LIMIT_X = 0.11;
const LIMIT_Y = 0.09;
/** Released: loose enough to overshoot a couple of times, like a real rattle. */
const SPRING_K = 150;
const SPRING_C = 7.5;
/** Held: the glass tracks the hand almost exactly. */
const HOLD_K = 320;
const HOLD_C = 34;
const ACCEL_CLAMP = 9;
const ACCEL_COUPLING = 0.28;
const DRAG_COUPLING = 1;

let dragging = false;
let pointerId = -1;
let grabX = 0;
let grabY = 0;
let energy = 0;
let shaken = false;

const worldPerPixel = (): number =>
  (2 * Math.tan((FOV * Math.PI) / 360) * camera.position.length()) / Math.max(1, stage.clientHeight);

function markShaken(): void {
  if (shaken) return;
  shaken = true;
  hint?.classList.add('gone');
}

canvas.addEventListener('pointerdown', (e) => {
  dragging = true;
  pointerId = e.pointerId;
  grabX = e.clientX;
  grabY = e.clientY;
  canvas.setPointerCapture(pointerId);
  canvas.classList.add('grabbing');
  e.preventDefault();
});

window.addEventListener(
  'pointermove',
  (e) => {
    if (dragging && e.pointerId === pointerId) {
      const s = worldPerPixel();
      target.x = clamp((e.clientX - grabX) * s * DRAG_COUPLING, -LIMIT_X, LIMIT_X);
      target.y = clamp(-(e.clientY - grabY) * s * DRAG_COUPLING, -LIMIT_Y, LIMIT_Y);
    } else if (!reducedMotion) {
      parallaxTarget.set((e.clientX / window.innerWidth - 0.5) * 2, (e.clientY / window.innerHeight - 0.5) * 2);
    }
  },
  { passive: true },
);

const release = (e: PointerEvent): void => {
  if (!dragging || e.pointerId !== pointerId) return;
  dragging = false;
  pointerId = -1;
  target.set(0, 0, 0);
  canvas.classList.remove('grabbing');
  // Letting go fast is the best shake there is: hand the impulse straight to the water.
  const fling = velocity.length();
  if (fling > 0.12) {
    flakes.burst(Math.min(1, fling * 0.8));
    energy = Math.max(energy, Math.min(3, fling * 1.5));
    markShaken();
  }
};

window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);

function pulse(): void {
  const a = Math.random() * Math.PI * 2;
  const s = 0.9 + Math.random() * 0.9;
  velocity.x += Math.cos(a) * s;
  velocity.y += Math.sin(a) * s * 0.7;
  energy = Math.max(energy, 2.4);
  flakes.burst(0.9);
  markShaken();
}

shakeButton?.addEventListener('click', pulse);
canvas.addEventListener('keydown', (e) => {
  if (e.key === ' ' || e.key === 'Enter') {
    e.preventDefault();
    pulse();
  }
});

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  renderer.setAnimationLoop(null);
  showFallback('The graphics context went away. Reload the page to get the globe back.');
});

// --- sizing ---------------------------------------------------------------

function resize(): void {
  const w = stage.clientWidth;
  const h = stage.clientHeight;
  if (w === 0 || h === 0) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Pull back on narrow screens so the whole globe plus its base stays in frame.
  const fit = clamp(1.25 / Math.max(0.4, Math.min(1.25, w / h)), 0.9, 1.75);
  camera.position.z = CAMERA_DISTANCE * fit;
  camera.updateProjectionMatrix();
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  flakes.setPixelScale(size.y, FOV);
}

new ResizeObserver(resize).observe(stage);
resize();

// --- frame ----------------------------------------------------------------

// ?debug=1 hands the scene to the console, for tuning the glass by eye.
if (new URLSearchParams(window.location.search).has('debug')) {
  (window as unknown as Record<string, unknown>).__globe = {
    THREE,
    scene,
    camera,
    renderer,
    glass: globe.glass,
    flakes,
    // Live read-out of the shake, so the physics can be tuned against numbers.
    get telemetry() {
      return {
        energy: Number(energy.toFixed(3)),
        dragging,
        offset: Number(offset.length().toFixed(4)),
        vel: Number(velocity.length().toFixed(4)),
        accelLen: Number(accel.length().toFixed(3)),
        omega: Number(omega.length().toFixed(3)),
      };
    },
  };
}

const timer = new THREE.Timer();
timer.connect(document);
let statusTimer = 0;

function frame(): void {
  timer.update();
  const dt = clamp(timer.getDelta(), 1 / 240, 1 / 30);
  const group = globe.group;

  prevVelocity.copy(velocity);
  const k = dragging ? HOLD_K : SPRING_K;
  const c = dragging ? HOLD_C : SPRING_C;
  velocity.x += ((target.x - offset.x) * k - velocity.x * c) * dt;
  velocity.y += ((target.y - offset.y) * k - velocity.y * c) * dt;
  velocity.z = 0;
  offset.x += velocity.x * dt;
  offset.y += velocity.y * dt;

  prevQuat.copy(group.quaternion);
  group.position.set(offset.x, offset.y, 0);
  group.rotation.set(0.06 + offset.y * 2.6, 0, -offset.x * 3.1);

  accel.copy(velocity).sub(prevVelocity).multiplyScalar(1 / dt);
  if (accel.length() > ACCEL_CLAMP) accel.setLength(ACCEL_CLAMP);

  // What the water feels, in the glass's own frame: tipped gravity, plus the
  // fictitious force of the glass accelerating through the fluid.
  invQuat.copy(group.quaternion).invert();
  gravityLocal.copy(worldGravity).applyQuaternion(invQuat);
  accelLocal.copy(accel).multiplyScalar(-ACCEL_COUPLING).applyQuaternion(invQuat);

  const energyTarget = Math.min(3, accel.length() / 5);
  energy += (energyTarget - energy) * (1 - Math.exp(-(energyTarget > energy ? 22 : 2.1) * dt));
  if (energy > 0.3) markShaken();

  // Circulation: tipping the globe rolls the water about gravity × push, and
  // twisting the glass drags the water around with the walls.
  swirlTarget.crossVectors(gravityLocal, accelLocal).multiplyScalar(0.85);
  // Local angular velocity of the glass, from the rotation it took this frame.
  dQuat.copy(invQuat).multiply(prevQuat);
  if (dQuat.w < 0) dQuat.set(-dQuat.x, -dQuat.y, -dQuat.z, -dQuat.w);
  const halfAngle = Math.acos(clamp(dQuat.w, -1, 1));
  const sinHalf = Math.sin(halfAngle);
  if (sinHalf > 1e-6) spinAxis.set(dQuat.x / sinHalf, dQuat.y / sinHalf, dQuat.z / sinHalf);
  else spinAxis.set(0, 0, 0);
  const angle = halfAngle * 2;
  spin.copy(spinAxis).multiplyScalar((angle / dt) * 0.45);
  if (!Number.isFinite(spin.x)) spin.set(0, 0, 0);
  // The water has angular momentum: the shake spins it up fast, but it keeps
  // circulating for seconds after the glass is still — which is what carries snow
  // to the top of the globe once the shake itself is over.
  swirlTarget.add(spin);
  const swirlRate = swirlTarget.lengthSq() > omega.lengthSq() ? 6 : 0.22;
  omega.lerp(swirlTarget, 1 - Math.exp(-swirlRate * dt));
  if (omega.length() > 3) omega.setLength(3);

  flakes.step(dt, { gravity: gravityLocal, accel: accelLocal, energy, omega, time: timer.getElapsed() });

  if (!reducedMotion) {
    parallax.lerp(parallaxTarget, 1 - Math.exp(-3 * dt));
    camera.position.x = parallax.x * 0.16;
    camera.position.y = 0.1 - parallax.y * 0.1;
    camera.lookAt(CAMERA_TARGET);
  }

  if (status !== null && (dragging || energy > 0.02)) {
    statusTimer += dt;
    if (statusTimer > 0.25) {
      statusTimer = 0;
      const up = flakes.airborne();
      status.textContent =
        up > 0.96 ? 'every flake is up' : `${Math.round(up * 100)}% of the snow is still drifting`;
    }
  } else if (status !== null && status.textContent !== '') {
    status.textContent = '';
  }

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(frame);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    renderer.setAnimationLoop(null);
  } else {
    renderer.setAnimationLoop(frame);
  }
});
