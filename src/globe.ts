import * as THREE from 'three';

/** Radius of the glass sphere. Everything inside is authored in these units. */
export const GLASS_RADIUS = 1;
/** Height of the snow the town stands on, in globe-local space. */
export const FLOOR_Y = -0.6;
/** Flakes stay inside this radius. */
export const CONTAIN_RADIUS = 0.945;

const SNOW = 0xeef4ff;

const srgb = (hex: number): THREE.Color => new THREE.Color(hex);

/** A pyramid-roofed house with a snow cap on the roof. */
function house(
  width: number,
  depth: number,
  bodyHeight: number,
  roofHeight: number,
  wallColor: number,
  roofColor: number,
): THREE.Group {
  const g = new THREE.Group();

  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(width, bodyHeight, depth),
    new THREE.MeshStandardMaterial({ color: srgb(wallColor), roughness: 0.85 }),
  );
  walls.position.y = bodyHeight / 2;
  walls.castShadow = true;
  walls.receiveShadow = true;
  g.add(walls);

  // Four-sided cone gives the toy-like pyramid roof; the radius is the half-diagonal.
  const roofRadius = Math.hypot(width, depth) / 2;
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(roofRadius, roofHeight, 4),
    new THREE.MeshStandardMaterial({ color: srgb(roofColor), roughness: 0.7 }),
  );
  roof.rotation.y = Math.PI / 4;
  roof.position.y = bodyHeight + roofHeight / 2;
  roof.castShadow = true;
  g.add(roof);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(roofRadius * 0.62, roofHeight * 0.42, 4),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(SNOW), roughness: 0.95 }),
  );
  cap.rotation.y = Math.PI / 4;
  cap.position.y = bodyHeight + roofHeight * 0.79;
  cap.castShadow = true;
  g.add(cap);

  // A lit window or two, so the town looks inhabited at dusk.
  const lit = new THREE.MeshStandardMaterial({
    color: srgb(0x2a2418),
    emissive: srgb(0xffb45c),
    emissiveIntensity: 2.4,
    roughness: 0.6,
  });
  const windowGeo = new THREE.BoxGeometry(width * 0.2, bodyHeight * 0.26, 0.012);
  for (const dx of [-0.22, 0.22]) {
    const w = new THREE.Mesh(windowGeo, lit);
    w.position.set(width * dx, bodyHeight * 0.52, depth / 2 + 0.004);
    g.add(w);
  }
  return g;
}

function conifer(size: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(size * 0.09, size * 0.12, size * 0.3, 6),
    new THREE.MeshStandardMaterial({ color: srgb(0x5b3d27), roughness: 0.9 }),
  );
  trunk.position.y = size * 0.15;
  trunk.castShadow = true;
  g.add(trunk);

  const needle = new THREE.MeshStandardMaterial({ color: srgb(0x1f4a37), roughness: 0.85 });
  const snowCap = new THREE.MeshStandardMaterial({ color: new THREE.Color(SNOW), roughness: 0.95 });
  for (const [i, scale] of [1, 0.74, 0.5].entries()) {
    const h = size * 0.52 * scale;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(size * 0.34 * scale, h, 9), needle);
    cone.position.y = size * 0.3 + size * 0.26 * (2 - i) * 0.55 + h / 2 - size * 0.1 * i;
    cone.castShadow = true;
    g.add(cone);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(size * 0.19 * scale, h * 0.34, 9), snowCap);
    tip.position.y = cone.position.y + h * 0.34;
    g.add(tip);
  }
  return g;
}

function snowman(): THREE.Group {
  const g = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(SNOW), roughness: 0.92 });
  for (const [r, y] of [
    [0.055, 0.052],
    [0.038, 0.118],
  ] as const) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), snowMat);
    b.position.y = y;
    b.castShadow = true;
    g.add(b);
  }
  const dark = new THREE.MeshStandardMaterial({ color: srgb(0x241f1c), roughness: 0.6 });
  for (const dx of [-0.014, 0.014]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5), dark);
    eye.position.set(dx, 0.132, 0.033);
    g.add(eye);
  }
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.007, 0.03, 6),
    new THREE.MeshStandardMaterial({ color: srgb(0xe2661f), roughness: 0.7 }),
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 0.124, 0.042);
  g.add(nose);
  return g;
}

function church(): THREE.Group {
  const g = new THREE.Group();

  const stone = new THREE.MeshStandardMaterial({ color: srgb(0xe8e2d4), roughness: 0.85 });
  const nave = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.19, 0.21), stone);
  nave.position.set(0.09, 0.095, 0);
  nave.castShadow = true;
  nave.receiveShadow = true;
  g.add(nave);

  const naveRoof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(0.3, 0.21) / 2, 0.11, 4),
    new THREE.MeshStandardMaterial({ color: srgb(0x3c4653), roughness: 0.7 }),
  );
  naveRoof.rotation.y = Math.PI / 4;
  naveRoof.position.set(0.09, 0.245, 0);
  naveRoof.scale.set(1, 1, 0.72);
  naveRoof.castShadow = true;
  g.add(naveRoof);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.34, 0.13), stone);
  tower.position.set(-0.09, 0.17, 0);
  tower.castShadow = true;
  g.add(tower);

  const spire = new THREE.Mesh(
    new THREE.ConeGeometry(0.107, 0.24, 4),
    new THREE.MeshStandardMaterial({ color: srgb(0x354050), roughness: 0.65 }),
  );
  spire.rotation.y = Math.PI / 4;
  spire.position.set(-0.09, 0.46, 0);
  spire.castShadow = true;
  g.add(spire);

  const finial = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 10, 8),
    new THREE.MeshStandardMaterial({ color: srgb(0xd9a441), metalness: 0.95, roughness: 0.22 }),
  );
  finial.position.set(-0.09, 0.592, 0);
  g.add(finial);

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.028, 20),
    new THREE.MeshStandardMaterial({ color: srgb(0xf7f1e2), emissive: srgb(0x6a5a33), emissiveIntensity: 0.5 }),
  );
  dial.position.set(-0.09, 0.28, 0.066);
  g.add(dial);

  return g;
}

function streetlamp(): THREE.Group {
  const g = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: srgb(0x2b2b33), metalness: 0.6, roughness: 0.5 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.26, 7), iron);
  post.position.y = 0.13;
  post.castShadow = true;
  g.add(post);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.022, 12, 10),
    new THREE.MeshStandardMaterial({ color: srgb(0x3a2c14), emissive: srgb(0xffcb7d), emissiveIntensity: 4 }),
  );
  lamp.position.y = 0.268;
  g.add(lamp);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.02, 8), iron);
  cap.position.y = 0.298;
  g.add(cap);
  const glow = new THREE.PointLight(0xffc27a, 0.5, 0.9, 2);
  glow.position.y = 0.27;
  g.add(glow);
  return g;
}

/** The little town, standing on y = 0 within the returned group. */
function town(): THREE.Group {
  const t = new THREE.Group();

  const place = (obj: THREE.Object3D, x: number, z: number, ry = 0): THREE.Object3D => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    t.add(obj);
    return obj;
  };

  place(church(), -0.06, -0.2, -0.22);
  place(house(0.15, 0.14, 0.14, 0.09, 0xc4553f, 0x37414f), 0.24, -0.24, 0.5);
  place(house(0.13, 0.12, 0.11, 0.08, 0xe0a83c, 0x3d4b52), 0.4, -0.05, -0.7);
  place(house(0.12, 0.12, 0.16, 0.1, 0x6f9e9b, 0x353f4c), -0.42, 0.02, 0.9);
  place(house(0.14, 0.13, 0.12, 0.085, 0xd8cdb8, 0x46505e), -0.28, 0.26, -0.35);
  place(house(0.11, 0.1, 0.1, 0.075, 0xa2647f, 0x39424e), 0.13, 0.32, 0.2);
  place(house(0.1, 0.1, 0.13, 0.09, 0xcbb8a0, 0x3f4a57), 0.3, 0.18, 1.2);

  place(conifer(0.24), -0.5, -0.24);
  place(conifer(0.3), -0.56, 0.24);
  place(conifer(0.2), 0.5, -0.3);
  place(conifer(0.17), 0.02, 0.46);
  place(conifer(0.22), -0.16, 0.44);

  place(streetlamp(), 0.06, 0.12);
  place(snowman(), 0.2, 0.06);

  // Two low ridges behind the town, for depth. Flat and wide: rounder ones read as
  // white arrowheads sticking out of the sides of the globe.
  const hillMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xc3d3ec), roughness: 0.98 });
  for (const [x, z, r] of [
    [-0.16, -0.52, 0.34],
    [0.3, -0.46, 0.26],
  ] as const) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 12), hillMat);
    hill.position.set(x, -r * 0.86, z);
    hill.scale.set(1.5, 0.3, 0.42);
    hill.receiveShadow = true;
    t.add(hill);
  }

  return t;
}

/** Equirectangular night-dusk panorama, painted on a canvas, used only for reflections. */
function environment(renderer: THREE.WebGLRenderer): THREE.Texture | null {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return null;

  // Kept dark on purpose: a bright panorama is what turns the glass into a milky ball.
  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, '#101a33');
  sky.addColorStop(0.42, '#1b2545');
  sky.addColorStop(0.55, '#33283d');
  sky.addColorStop(0.62, '#1d1725');
  sky.addColorStop(1, '#080711');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Cool key light high on one side, warm fill on the other: the two highlights the glass catches.
  const blob = (x: number, y: number, r: number, color: string): void => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(150, 54, 62, 'rgba(196,216,255,0.8)');
  blob(402, 92, 46, 'rgba(255,190,120,0.55)');
  blob(286, 30, 30, 'rgba(140,170,235,0.35)');

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  try {
    return pmrem.fromEquirectangular(tex).texture;
  } finally {
    pmrem.dispose();
    tex.dispose();
  }
}

/** Soft dark ellipse under the base, so the globe sits on something. */
function contactShadow(): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx !== null) {
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.62)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.26)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9 }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.335;
  return mesh;
}

/**
 * Night sky, painted on a canvas and used as a screen-space background.
 *
 * This has to exist: with a transparent canvas, three clears its transmission
 * target with white at half alpha, so a glass sphere with nothing behind it
 * refracts a milky veil across the whole globe. Give it a dark sky and the
 * glass goes properly clear.
 */
function skyBackground(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx !== null) {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#070c1e');
    grad.addColorStop(0.42, '#141d3c');
    grad.addColorStop(0.72, '#241c33');
    grad.addColorStop(1, '#140f1d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // The glow the globe sits in, and a warmer one under the base.
    const glow = (x: number, y: number, r: number, color: string): void => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    glow(512, 470, 430, 'rgba(96, 134, 190, 0.30)');
    glow(512, 880, 340, 'rgba(226, 171, 47, 0.12)');
    glow(512, 720, 250, 'rgba(184, 35, 47, 0.12)');

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 190; i += 1) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height * 0.62;
      const r = Math.random() * 1.5 + 0.3;
      ctx.globalAlpha = 0.15 + Math.random() * 0.7;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface GlobeScene {
  /** Everything that rattles: glass, base, town. Flakes are added by the caller. */
  group: THREE.Group;
  /** The glass shell, kept for the "refraction off" fallback. */
  glass: THREE.Mesh<THREE.SphereGeometry, THREE.MeshPhysicalMaterial>;
  /** Reflection panorama: assign to scene.environment. */
  env: THREE.Texture | null;
  /** Night sky: assign to scene.background. */
  background: THREE.CanvasTexture;
  dispose: () => void;
}

export function buildGlobe(renderer: THREE.WebGLRenderer): GlobeScene {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const env = environment(renderer);
  if (env !== null) disposables.push(env);
  const background = track(skyBackground());

  // --- glass -------------------------------------------------------------
  const glass = new THREE.Mesh(
    track(new THREE.SphereGeometry(GLASS_RADIUS, 64, 48)),
    track(
      new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(0xffffff),
        metalness: 0,
        roughness: 0.03,
        transmission: 1,
        thickness: 0.25,
        ior: 1.42,
        attenuationColor: new THREE.Color(0x8fb4e0),
        attenuationDistance: 2.6,
        clearcoat: 0.25,
        clearcoatRoughness: 0.1,
        envMapIntensity: 0.55,
      }),
    ),
  );
  group.add(glass);

  // A fresnel rim: without it the sphere disappears against a dark background.
  const rim = new THREE.Mesh(
    track(new THREE.SphereGeometry(GLASS_RADIUS * 1.004, 48, 32)),
    track(
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.FrontSide,
        uniforms: {},
        vertexShader: /* glsl */ `
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            vN = normalize(normalMatrix * normal);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vV = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vN;
          varying vec3 vV;
          void main() {
            float f = pow(1.0 - clamp(dot(vN, vV), 0.0, 1.0), 3.6);
            gl_FragColor = vec4(vec3(0.6, 0.72, 0.95) * f * 0.5, f * 0.5);
          }
        `,
      }),
    ),
  );
  group.add(rim);

  // --- pedestal ----------------------------------------------------------
  const profile = [
    [0, -1.34],
    [0.6, -1.34],
    [0.63, -1.3],
    [0.64, -1.2],
    [0.7, -1.04],
    [0.81, -0.86],
    [0.9, -0.72],
    [0.93, -0.66],
    [0.93, -0.638],
    [0.79, -0.638],
    [0, -0.674],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const pedestal = new THREE.Mesh(
    track(new THREE.LatheGeometry(profile, 72)),
    track(
      new THREE.MeshStandardMaterial({
        color: srgb(0x8f2530),
        metalness: 0.2,
        roughness: 0.38,
        envMapIntensity: 1.35,
      }),
    ),
  );
  pedestal.castShadow = true;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  const brass = new THREE.MeshStandardMaterial({
    color: srgb(0xd9a441),
    metalness: 0.95,
    roughness: 0.24,
    envMapIntensity: 1.3,
  });
  // Both collars sit proud of the turned pedestal, or the pedestal swallows them.
  const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.94, 0.028, 14, 90)), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.662;
  ring.castShadow = true;
  group.add(ring);

  const footRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.645, 0.022, 12, 72)), brass);
  footRing.rotation.x = Math.PI / 2;
  footRing.position.y = -1.3;
  group.add(footRing);

  // Nameplate: a curved band on the pedestal, so its edges cannot sink into the turn.
  const plateCanvas = document.createElement('canvas');
  plateCanvas.width = 320;
  plateCanvas.height = 88;
  const pctx = plateCanvas.getContext('2d');
  if (pctx !== null) {
    pctx.fillStyle = '#c9963a';
    pctx.fillRect(0, 0, 320, 88);
    pctx.fillStyle = '#4a3312';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    // Shrink the lettering until it fits the band with margin, whatever font got used.
    let size = 40;
    do {
      pctx.font = `600 ${size}px ui-sans-serif, system-ui, sans-serif`;
      size -= 2;
    } while (pctx.measureText('MY HOMETOWN').width > 288 && size > 10);
    pctx.fillText('MY HOMETOWN', 160, 46);
  }
  const plateTex = track(new THREE.CanvasTexture(plateCanvas));
  plateTex.colorSpace = THREE.SRGBColorSpace;
  plateTex.anisotropy = 4;
  const plate = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.766, 0.766, 0.105, 48, 1, true, -0.33, 0.66)),
    track(
      new THREE.MeshStandardMaterial({
        map: plateTex,
        metalness: 0.85,
        roughness: 0.32,
        envMapIntensity: 1.1,
      }),
    ),
  );
  plate.position.y = -0.95;
  group.add(plate);

  // --- inside ------------------------------------------------------------
  const snowMat = track(new THREE.MeshStandardMaterial({ color: new THREE.Color(SNOW), roughness: 0.94 }));

  const floor = new THREE.Mesh(track(new THREE.CircleGeometry(0.805, 64)), snowMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR_Y;
  floor.receiveShadow = true;
  group.add(floor);

  for (const [x, z, s] of [
    [-0.44, 0.24, 0.16],
    [0.36, 0.32, 0.13],
    [-0.1, 0.5, 0.18],
    [0.55, -0.12, 0.11],
    [-0.62, -0.14, 0.12],
  ] as const) {
    const drift = new THREE.Mesh(track(new THREE.SphereGeometry(s, 18, 12)), snowMat);
    drift.position.set(x, FLOOR_Y - s * 0.55, z);
    drift.scale.set(1, 0.36, 1);
    drift.receiveShadow = true;
    group.add(drift);
  }

  const village = town();
  village.position.y = FLOOR_Y;
  group.add(village);

  group.add(contactShadow());

  // --- lights ------------------------------------------------------------
  group.add(new THREE.HemisphereLight(0x8aa8e0, 0x241c33, 0.62));

  const key = new THREE.DirectionalLight(0xfff1d6, 1.45);
  key.position.set(2.4, 3.2, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 3;
  key.shadow.bias = -0.0012;
  const sc = key.shadow.camera;
  sc.near = 0.5;
  sc.far = 14;
  sc.left = -1.8;
  sc.right = 1.8;
  sc.top = 1.8;
  sc.bottom = -1.8;
  sc.updateProjectionMatrix();
  group.add(key);

  const rimLight = new THREE.DirectionalLight(0x8fb0ff, 0.5);
  rimLight.position.set(-2.6, 1.4, -2.2);
  group.add(rimLight);

  return {
    group,
    glass,
    env,
    background,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
