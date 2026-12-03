import * as THREE from 'three';
import { CONTAIN_RADIUS, FLOOR_Y } from './globe.js';

const GRID = 24;
const GRID_MIN = -0.82;
const GRID_SPAN = 1.64;
/**
 * How buoyant a flake is: only (1 - BUOYANCY) of gravity acts on it. This is the
 * dial that decides whether a shake can lift snow to the top at all — the upward
 * fluid speed has to beat the terminal fall speed, which is
 * GRAVITY * (1 - BUOYANCY) / DRAG, about 0.06 here.
 */
const BUOYANCY = 0.75;
/**
 * Stokes-ish drag: how fast a flake loses velocity. Every speed in here scales as
 * force / DRAG, so this does not change how well a shake lofts snow relative to how
 * fast it falls — it sets the whole timescale. Lower it and the globe churns and
 * clears faster with the same shape of motion.
 */
const DRAG = 4.2;
const GRAVITY = 1.5;
/**
 * A flake comes to rest when it is on the drift and slower than these. The speed
 * gate sits just above the terminal fall speed (0.15), so a flake drifting down
 * under gravity lands and stays, while one still being shoved around does not.
 */
const SETTLE_SPEED = 0.21;
const SETTLE_DRIFT = 0.17;
/** Above this shake energy nothing is allowed to settle. */
const SETTLE_ENERGY = 0.45;
const PILE_PER_FLAKE = 0.012;
const PILE_MAX = 0.3;

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uScale;
  varying vec3 vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale / max(0.001, -mv.z);
    vTint = aColor;
    gl_Position = projectionMatrix * mv;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vTint;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d) * 2.0;
    float a = smoothstep(1.0, 0.3, r);
    if (a < 0.34) discard;
    gl_FragColor = vec4(vTint, 1.0);
  }
`;

export interface StepContext {
  /** Gravity in globe-local space, magnitude GRAVITY. */
  gravity: THREE.Vector3;
  /** Fictitious force from the globe's own acceleration, globe-local. */
  accel: THREE.Vector3;
  /** 0 at rest, ~1 while rattling, decays afterwards. */
  energy: number;
  /** Swirl of the water around the globe centre, globe-local. */
  omega: THREE.Vector3;
  time: number;
}

/**
 * The flakes, simulated on the CPU in the globe's own reference frame.
 *
 * Working in the accelerating frame of the glass is what makes a shake read:
 * tipping the globe tips gravity, and its acceleration arrives as a fictitious
 * force that sloshes the whole field, so flakes pile against the downhill side
 * and get left behind when it snaps back.
 */
export class Flakes {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;

  private readonly count: number;
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly size: Float32Array;
  private readonly tint: Float32Array;
  private readonly seed: Float32Array;
  private readonly settled: Uint8Array;
  private readonly pile: Int16Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;

  private readonly tmp = new THREE.Vector3();

  constructor(count: number) {
    this.count = count;
    this.pos = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.size = new Float32Array(count);
    this.tint = new Float32Array(count * 3);
    this.seed = new Float32Array(count);
    this.settled = new Uint8Array(count);
    this.pile = new Int16Array(GRID * GRID);

    const color = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      // Start as a light snowfall filling the upper globe.
      const r = Math.cbrt(Math.random()) * (CONTAIN_RADIUS - 0.06);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      this.pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      this.pos[i * 3 + 1] = Math.abs(r * Math.cos(phi)) * 0.85 + FLOOR_Y * -0.1;
      this.pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      // Squared random: a few large flakes, most quite small.
      this.size[i] = 0.0085 + Math.random() * Math.random() * 0.015;
      this.seed[i] = Math.random() * 100;

      // Nearly white, the odd fleck leaning cool or warm, so the drift is not flat.
      const lean = Math.random();
      const hue = lean < 0.15 ? 0.09 : lean > 0.85 ? 0.58 : 0.62;
      color.setHSL(hue, lean < 0.15 ? 0.18 : 0.12, 0.94 - Math.random() * 0.08);
      this.tint[i * 3] = color.r;
      this.tint[i * 3 + 1] = color.g;
      this.tint[i * 3 + 2] = color.b;
    }

    this.geometry = new THREE.BufferGeometry();
    const position = new THREE.BufferAttribute(this.pos, 3);
    position.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', position);
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.tint, 3));
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), CONTAIN_RADIUS + 0.1);

    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: { uScale: { value: 900 } },
      transparent: false,
      depthWrite: true,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  /** Pixel size of a flake of world size 1 at the current viewport height. */
  setPixelScale(drawingBufferHeight: number, fovDeg: number): void {
    this.material.uniforms['uScale'] = { value: drawingBufferHeight / (2 * Math.tan((fovDeg * Math.PI) / 360)) };
  }

  private cell(x: number, z: number): number {
    const cx = Math.floor(((x - GRID_MIN) / GRID_SPAN) * GRID);
    const cz = Math.floor(((z - GRID_MIN) / GRID_SPAN) * GRID);
    if (cx < 0 || cz < 0 || cx >= GRID || cz >= GRID) return -1;
    return cz * GRID + cx;
  }

  private pileHeight(x: number, z: number): number {
    const c = this.cell(x, z);
    if (c < 0) return 0;
    const h = (this.pile[c] ?? 0) * PILE_PER_FLAKE;
    return h > PILE_MAX ? PILE_MAX : h;
  }

  /** Scatter a share of the flakes with fresh velocity — used by the Shake button. */
  burst(strength: number): void {
    for (let i = 0; i < this.count; i += 1) {
      if (Math.random() > strength * 0.75 && this.settled[i] === 1) continue;
      if (this.settled[i] === 1) {
        const c = this.cell(this.pos[i * 3] ?? 0, this.pos[i * 3 + 2] ?? 0);
        if (c >= 0) this.pile[c] = Math.max(0, (this.pile[c] ?? 0) - 1);
        this.settled[i] = 0;
      }
      // Velocities here are far above terminal speed: drag eats them in a fraction
      // of a second, which is what throws a flake across the globe.
      const s = 1.1 + Math.random() * 2.9 * strength;
      this.vel[i * 3] = (Math.random() - 0.5) * s;
      this.vel[i * 3 + 1] = Math.random() * s * 0.8;
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * s;
    }
  }

  step(dt: number, ctx: StepContext): void {
    const { gravity, accel, energy, omega, time } = ctx;
    const gx = gravity.x * (1 - BUOYANCY) + accel.x;
    const gy = gravity.y * (1 - BUOYANCY) + accel.y;
    const gz = gravity.z * (1 - BUOYANCY) + accel.z;

    const drag = Math.exp(-DRAG * dt);
    // Coherent drafts, in units per second squared. The idle term has to stay well
    // under effective gravity (0.375), or convection holds the snow up forever and
    // the drift never builds; the shake term has to beat the 0.06 fall speed to
    // carry flakes to the top.
    const turb = 0.06 + energy * 1.5;
    const swirl = omega.length();
    const kickRate = energy > 0.5 ? (energy - 0.5) * 6 : 0;
    const kickProb = 1 - Math.exp(-kickRate * dt);
    const wall = CONTAIN_RADIUS;

    for (let i = 0; i < this.count; i += 1) {
      const ix = i * 3;
      const iy = ix + 1;
      const iz = ix + 2;

      if (this.settled[i] === 1) {
        if (kickProb > 0 && Math.random() < kickProb) {
          const c = this.cell(this.pos[ix] ?? 0, this.pos[iz] ?? 0);
          if (c >= 0) this.pile[c] = Math.max(0, (this.pile[c] ?? 0) - 1);
          this.settled[i] = 0;
          const s = 0.7 + Math.random() * 1.9 * energy;
          this.vel[ix] = (Math.random() - 0.5) * s;
          this.vel[iy] = Math.random() * s;
          this.vel[iz] = (Math.random() - 0.5) * s;
        } else {
          continue;
        }
      }

      let px = this.pos[ix] ?? 0;
      let py = this.pos[iy] ?? 0;
      let pz = this.pos[iz] ?? 0;
      let vx = (this.vel[ix] ?? 0) + gx * dt;
      let vy = (this.vel[iy] ?? 0) + gy * dt;
      let vz = (this.vel[iz] ?? 0) + gz * dt;

      // Swirl: rigid-ish rotation of the water about the axis the shake spun it around.
      if (swirl > 1e-4) {
        vx += (omega.y * pz - omega.z * py) * dt;
        vy += (omega.z * px - omega.x * pz) * dt;
        vz += (omega.x * py - omega.y * px) * dt;
      }

      // Turbulence: a cheap divergence-free-ish wiggle field, stronger while shaking.
      const s = this.seed[i] ?? 0;
      const t = time * 0.9 + s;
      const a = 2.7;
      const ax = px * a;
      const ay = py * a;
      const az = pz * a;
      const nScale = turb * dt;
      vx += Math.sin(ay + t) * Math.cos(az - t * 0.8) * nScale;
      vy += Math.sin(az + t * 0.7) * Math.cos(ax - t * 0.6) * nScale * 0.7;
      vz += Math.sin(ax + t * 0.9) * Math.cos(ay - t * 0.7) * nScale;

      vx *= drag;
      vy *= drag;
      vz *= drag;

      px += vx * dt;
      py += vy * dt;
      pz += vz * dt;

      // Glass wall.
      const d2 = px * px + py * py + pz * pz;
      if (d2 > wall * wall) {
        const d = Math.sqrt(d2);
        const nx = px / d;
        const ny = py / d;
        const nz = pz / d;
        px = nx * wall;
        py = ny * wall;
        pz = nz * wall;
        const vn = vx * nx + vy * ny + vz * nz;
        if (vn > 0) {
          const j = vn * 1.3;
          vx -= nx * j;
          vy -= ny * j;
          vz -= nz * j;
          // Light contact friction, scaled by the frame: a hard per-frame multiplier
          // here freezes flakes against the glass, and they hang on the wall instead
          // of sliding down to the floor.
          const friction = Math.exp(-1.2 * dt);
          vx *= friction;
          vy *= friction;
          vz *= friction;
        }
      }

      // The snow floor, rising as flakes collect on it.
      const floorY = FLOOR_Y + this.pileHeight(px, pz);
      if (py <= floorY) {
        py = floorY;
        const speed = Math.hypot(vx, vy, vz);
        const drift = Math.hypot(vx, vz);
        if (energy < SETTLE_ENERGY && speed < SETTLE_SPEED && drift < SETTLE_DRIFT) {
          const c = this.cell(px, pz);
          if (c >= 0) this.pile[c] = Math.min(9999, (this.pile[c] ?? 0) + 1);
          this.settled[i] = 1;
          this.vel[ix] = 0;
          this.vel[iy] = 0;
          this.vel[iz] = 0;
          this.pos[ix] = px;
          this.pos[iy] = py;
          this.pos[iz] = pz;
          continue;
        }
        vy = -vy * 0.18;
        vx *= 0.72;
        vz *= 0.72;
      }

      this.pos[ix] = px;
      this.pos[iy] = py;
      this.pos[iz] = pz;
      this.vel[ix] = vx;
      this.vel[iy] = vy;
      this.vel[iz] = vz;
    }

    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    this.tmp.set(0, 0, 0);
  }

  /** Where the cloud actually sits: used to tune the shake against gravity. */
  stats(): { peak: number; low: number; meanY: number; top: number; mid: number; airborne: number } {
    let peak = -Infinity;
    let low = Infinity;
    let sum = 0;
    let n = 0;
    let top = 0;
    let mid = 0;
    let up = 0;
    for (let i = 0; i < this.count; i += 1) {
      const y = this.pos[i * 3 + 1] ?? 0;
      const settled = this.settled[i] === 1;
      if (!settled) {
        n += 1;
        up += 1;
        sum += y;
        if (y > peak) peak = y;
        if (y < low) low = y;
        if (y > 0.45) top += 1;
        if (y > -0.05) mid += 1;
      }
    }
    return {
      peak: n ? peak : 0,
      low: n ? low : 0,
      meanY: n ? sum / n : 0,
      top: n ? top / n : 0,
      mid: n ? mid / n : 0,
      airborne: up / this.count,
    };
  }

  /** Fraction of flakes still airborne, for the caption. */
  airborne(): number {
    let up = 0;
    for (let i = 0; i < this.count; i += 1) if (this.settled[i] === 0) up += 1;
    return up / this.count;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
  }
}

export const FLAKE_GRAVITY = GRAVITY;
