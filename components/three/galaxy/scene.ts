import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Raycaster,
  RingGeometry,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import {
  KIND_INDEX,
  bodyFor,
  layoutInDisk,
  type Body,
} from "@/lib/galaxy/bodies";
import type { GalaxyNode } from "@/lib/galaxy/nodes";
import { gsap } from "@/lib/gsap";
import {
  BODY_FRAG,
  BODY_VERT,
  METEOR_FRAG,
  METEOR_VERT,
  POINTS_FRAG,
  POINTS_VERT,
  RING_FRAG,
  RING_VERT,
} from "./shaders";

export type GalaxyEvents = {
  onHover: (index: number | null) => void;
  onPick: (index: number) => void;
};

export type GalaxyHandle = {
  /** stop or start the slow auto-rotation (hovering, flying) */
  setPaused(paused: boolean): void;
  /** only draw while the galaxy is on screen */
  setVisible(visible: boolean): void;
  /** fly the camera in on a project, then call back */
  flyTo(index: number, onArrive: () => void): void;
  dispose(): void;
};

// ── tiny helpers ────────────────────────────────────────────────────────────

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(
  size: number,
  draw: (c: CanvasRenderingContext2D, s: number) => void,
): Texture {
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  draw(cv.getContext("2d")!, size);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  return t;
}

const glowTexture = () =>
  canvasTexture(128, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,0.55)");
    g.addColorStop(0.5, "rgba(255,255,255,0.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, s, s);
  });

const spikeTexture = () =>
  canvasTexture(256, (c, s) => {
    c.translate(s / 2, s / 2);
    for (const rot of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) {
      c.save();
      c.rotate(rot);
      const len = rot % (Math.PI / 2) === 0 ? s / 2 : s / 3.4;
      const g = c.createLinearGradient(-len, 0, len, 0);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.9)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(-len, -1.2, len * 2, 2.4);
      c.restore();
    }
  });

type PointSpec = {
  positions: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
};

function pointCloud(
  n: number,
  fill: (i: number, p: number[], c: number[]) => number,
): PointSpec {
  const positions = new Float32Array(n * 3);
  const colors = new Float32Array(n * 3);
  const sizes = new Float32Array(n);
  const seeds = new Float32Array(n);
  const p = [0, 0, 0];
  const c = [1, 1, 1];
  for (let i = 0; i < n; i++) {
    sizes[i] = fill(i, p, c);
    positions.set(p, i * 3);
    colors.set(c, i * 3);
    seeds[i] = (i * 0.6180339887) % 1;
  }
  return { positions, colors, sizes, seeds };
}

// ── the scene ───────────────────────────────────────────────────────────────

export function createGalaxy(
  host: HTMLElement,
  nodes: GalaxyNode[],
  labelEls: () => (HTMLElement | null)[],
  events: GalaxyEvents,
): GalaxyHandle {
  let W = host.clientWidth || 800;
  let H = host.clientHeight || 500;

  const renderer = new WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  const maxPr = Math.min(devicePixelRatio, 1.5);
  renderer.setPixelRatio(maxPr);
  renderer.setSize(W, H);
  renderer.setClearColor(0x05030a, 1);
  renderer.domElement.style.display = "block";
  renderer.domElement.style.touchAction = "none";
  host.prepend(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, W / H, 0.1, 700);
  camera.position.set(0, 14, 31);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.minDistance = 7;
  controls.maxDistance = 90;
  controls.minPolarAngle = 0.2;
  controls.maxPolarAngle = Math.PI - 0.2;

  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(o: T): T => {
    disposables.push(o);
    return o;
  };
  const timeUniforms: { value: number }[] = [];
  const scaleUniforms: { value: number }[] = [];

  const pointsMaterial = (opts: {
    additive: boolean;
    opacity: number;
    twinkle: number;
  }) => {
    const uTime = { value: 0 };
    const uScale = { value: renderer.getPixelRatio() };
    timeUniforms.push(uTime);
    scaleUniforms.push(uScale);
    return track(
      new ShaderMaterial({
        vertexShader: POINTS_VERT,
        fragmentShader: POINTS_FRAG,
        transparent: true,
        depthWrite: false,
        blending: opts.additive ? AdditiveBlending : NormalBlending,
        uniforms: {
          uTime,
          uScale,
          uTwinkle: { value: opts.twinkle },
          uOpacity: { value: opts.opacity },
        },
      }),
    );
  };

  const addPoints = (
    parent: Object3D,
    spec: PointSpec,
    material: ShaderMaterial,
    order: number,
  ) => {
    const g = track(new BufferGeometry());
    g.setAttribute("position", new BufferAttribute(spec.positions, 3));
    g.setAttribute("aColor", new BufferAttribute(spec.colors, 3));
    g.setAttribute("aSize", new BufferAttribute(spec.sizes, 1));
    g.setAttribute("aSeed", new BufferAttribute(spec.seeds, 1));
    const pts = new Points(g, material);
    pts.frustumCulled = false;
    pts.renderOrder = order;
    parent.add(pts);
    return pts;
  };

  const tint = new Color();
  const rgb = (hex: string, out: number[], mul = 1) => {
    tint.set(hex);
    out[0] = tint.r * mul;
    out[1] = tint.g * mul;
    out[2] = tint.b * mul;
  };

  // ── the backdrop: very few, very faint stars ───────────────────────────
  const rndBack = mulberry32(90210);
  addPoints(
    scene,
    pointCloud(260, (_, p, c) => {
      const r = 90 + rndBack() * 90;
      const th = rndBack() * Math.PI * 2;
      const ph = Math.acos(2 * rndBack() - 1);
      p[0] = r * Math.sin(ph) * Math.cos(th);
      p[1] = r * Math.cos(ph);
      p[2] = r * Math.sin(ph) * Math.sin(th);
      const t = rndBack();
      rgb(
        t < 0.7 ? "#cfd8ee" : t < 0.88 ? "#e3d3ff" : "#ffdcc0",
        c,
        0.28 + rndBack() * 0.3,
      );
      return 1.1 + rndBack() * 1.2;
    }),
    pointsMaterial({ additive: true, opacity: 0.6, twinkle: 0.7 }),
    -10,
  );

  // ── meteors: thin streaks that cross the scene, over and over ───────────
  const METEORS = 22;
  const rndMet = mulberry32(31337);
  const meteorGeo = track(new InstancedBufferGeometry());
  const quad = new PlaneGeometry(1, 1);
  meteorGeo.index = quad.index;
  meteorGeo.setAttribute("position", quad.getAttribute("position"));
  meteorGeo.instanceCount = METEORS;
  const mStart = new Float32Array(METEORS * 3);
  const mVel = new Float32Array(METEORS * 3);
  const mCol = new Float32Array(METEORS * 3);
  const mPar = new Float32Array(METEORS * 4); // life, offset, tail length, width (px)
  const meteorColours = ["#d7e2ea", "#d7e2ea", "#e0b8ff", "#ffc79a"];
  for (let i = 0; i < METEORS; i++) {
    const speed = 5 + rndMet() * 8;
    const life = 6 + rndMet() * 7;
    const a = (0.25 + rndMet() * 0.55) * (rndMet() < 0.5 ? -1 : 1);
    const dir = new Vector3(
      Math.cos(a),
      -Math.abs(Math.sin(a)) * 0.9,
      (rndMet() - 0.5) * 0.6,
    ).normalize();
    const centre = new Vector3(
      (rndMet() * 2 - 1) * 26,
      (rndMet() * 2 - 1) * 11,
      (rndMet() * 2 - 1) * 9,
    );
    const start = centre.clone().addScaledVector(dir, -speed * life * 0.5);
    mStart.set([start.x, start.y, start.z], i * 3);
    mVel.set([dir.x * speed, dir.y * speed, dir.z * speed], i * 3);
    const col = new Color(meteorColours[i % meteorColours.length]);
    mCol.set([col.r, col.g, col.b], i * 3);
    mPar.set(
      [life, rndMet() * life, 2.4 + rndMet() * 3.6, 1.1 + rndMet() * 1.3],
      i * 4,
    );
  }
  meteorGeo.setAttribute("aStart", new InstancedBufferAttribute(mStart, 3));
  meteorGeo.setAttribute("aVel", new InstancedBufferAttribute(mVel, 3));
  meteorGeo.setAttribute("aColor", new InstancedBufferAttribute(mCol, 3));
  meteorGeo.setAttribute("aParams", new InstancedBufferAttribute(mPar, 4));
  const uMeteorTime = { value: 0 };
  timeUniforms.push(uMeteorTime);
  const uRes = { value: new Vector2(W * maxPr, H * maxPr) };
  const meteors = new Mesh(
    meteorGeo,
    track(
      new ShaderMaterial({
        vertexShader: METEOR_VERT,
        fragmentShader: METEOR_FRAG,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uTime: uMeteorTime, uRes },
      }),
    ),
  );
  meteors.frustumCulled = false;
  meteors.renderOrder = 6;
  scene.add(meteors);

  const glowTex = track(glowTexture());

  // ── one body per project ────────────────────────────────────────────────
  const bodies = new Group();
  scene.add(bodies);
  const spikeTex = track(spikeTexture());

  type Placed = {
    node: GalaxyNode;
    body: Body;
    group: Group;
    sphere: Mesh;
    hit: Mesh;
    uniforms: {
      uHover: { value: number };
      uTime: { value: number };
      uSun: { value: Vector3 };
    };
    corona: Sprite | null;
    spikes: Sprite | null;
    hover: number;
  };

  const radii = nodes.map((n) => bodyFor(n.id, n.color).radius);
  // a tall screen (a phone) gets a deeper, narrower arrangement, seen from higher up
  const portrait = W / H < 0.9;
  const laid = layoutInDisk(
    nodes,
    radii,
    portrait ? { inner: 4.5, outer: 12, stretchX: 0.8, squashZ: 1.35 } : {},
  );
  const sphereGeo = track(new SphereGeometry(1, 64, 48));
  const placed: Placed[] = nodes.map((node, i) => {
    const body = bodyFor(node.id, node.color);
    const pos = new Vector3(laid[i].x, laid[i].y, laid[i].z);
    const sun = new Vector3(0, 0.15, 0).sub(pos);
    if (sun.lengthSq() < 1) sun.set(1, 0.3, 0.2);
    sun.normalize();

    const group = new Group();
    group.position.copy(pos);
    bodies.add(group);

    const uniforms = {
      uKind: { value: KIND_INDEX[body.kind] },
      uSeed: { value: body.seed },
      uTime: { value: 0 },
      uHover: { value: 0 },
      uC1: { value: new Color(body.c1) },
      uC2: { value: new Color(body.c2) },
      uC3: { value: new Color(body.c3) },
      uGlow: { value: new Color(body.glow) },
      uSun: { value: sun },
    };
    timeUniforms.push(uniforms.uTime);
    const sphere = new Mesh(
      sphereGeo,
      track(
        new ShaderMaterial({
          vertexShader: BODY_VERT,
          fragmentShader: BODY_FRAG,
          uniforms,
        }),
      ),
    );
    sphere.scale.setScalar(body.radius);
    sphere.rotation.z = (body.seed - 0.5) * 0.7; // axial tilt
    group.add(sphere);

    // an invisible, slightly larger sphere makes the body easy to hit
    const hit = new Mesh(
      sphereGeo,
      track(new MeshBasicMaterial({ visible: false })),
    );
    hit.scale.setScalar(body.radius * 1.2);
    hit.userData.index = i;
    group.add(hit);

    // atmosphere haze (planets) or corona and flares (stars)
    const star = body.kind === "star";
    const haze = new Sprite(
      track(
        new SpriteMaterial({
          map: glowTex,
          color: body.glow,
          transparent: true,
          opacity: star ? 0.34 : 0.2,
          depthWrite: false,
          blending: AdditiveBlending,
        }),
      ),
    );
    haze.scale.setScalar(body.radius * (star ? 4 : 2.7));
    haze.renderOrder = 4;
    group.add(haze);
    let spikes: Sprite | null = null;
    if (star) {
      spikes = new Sprite(
        track(
          new SpriteMaterial({
            map: spikeTex,
            color: body.glow,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
            blending: AdditiveBlending,
          }),
        ),
      );
      spikes.scale.setScalar(body.radius * 4.6);
      spikes.renderOrder = 5;
      group.add(spikes);
    }

    // rings that take the planet's shadow
    if (body.rings) {
      const inner = body.radius * 1.45;
      const outer = body.radius * 2.45;
      const ringGeo = track(new RingGeometry(inner, outer, 160, 1));
      const ring = new Mesh(
        ringGeo,
        track(
          new ShaderMaterial({
            vertexShader: RING_VERT,
            fragmentShader: RING_FRAG,
            transparent: true,
            depthWrite: false,
            side: DoubleSide,
            uniforms: {
              uInner: { value: inner },
              uOuter: { value: outer },
              uC1: { value: new Color(body.c1) },
              uC3: { value: new Color(body.c3) },
              uSun: { value: sun },
              uCenter: { value: pos.clone() },
              uPR: { value: body.radius },
              uSeed: { value: body.seed },
            },
          }),
        ),
      );
      ring.rotation.x = Math.PI / 2 - body.ringTilt;
      ring.rotation.y = body.seed * 2;
      ring.renderOrder = 2;
      group.add(ring);
    }

    return {
      node,
      body,
      group,
      sphere,
      hit,
      uniforms,
      corona: haze,
      spikes,
      hover: 0,
    };
  });

  // frame every world, at any screen shape, until the visitor moves the camera
  let userMoved = false;
  controls.addEventListener("start", () => {
    userMoved = true;
  });
  const extentX = Math.max(
    8,
    ...placed.map(
      (p) =>
        Math.abs(p.group.position.x) +
        p.body.radius * (p.body.rings ? 2.5 : 1.3),
    ),
  );
  const extentY = Math.max(
    5,
    ...placed.map(
      (p) =>
        Math.abs(p.group.position.y) * 0.5 +
        p.body.radius * (p.body.rings ? 2.0 : 1.3) +
        3,
    ),
  );
  const extentZ =
    Math.max(0, ...placed.map((p) => Math.abs(p.group.position.z))) * 0.8;
  const framing = new Vector3(0, portrait ? 1.1 : 0.42, 1).normalize();
  let fitDistance = 30;
  const applyFit = () => {
    const t = Math.tan((camera.fov * Math.PI) / 360);
    fitDistance = Math.max(
      20,
      (extentX * 1.15) / (t * camera.aspect) + extentZ,
      (extentY * 1.2) / t + extentZ * 0.5,
    );
    if (!userMoved) camera.position.copy(framing).multiplyScalar(fitDistance);
  };
  applyFit();

  // ── interaction ─────────────────────────────────────────────────────────
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  let pointer: { x: number; y: number } | null = null;
  let hovered: number | null = null;
  let down: { x: number; y: number } | null = null;
  let flying = false;
  let paused = false;

  const setHovered = (i: number | null) => {
    if (i === hovered) return;
    hovered = i;
    host.style.cursor = i !== null ? "pointer" : "grab";
    events.onHover(i);
  };
  const onMove = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const onLeave = () => {
    pointer = null;
    setHovered(null);
  };
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onClick = (e: MouseEvent) => {
    const moved = down ? Math.hypot(e.clientX - down.x, e.clientY - down.y) : 0;
    if (moved > 6 || flying) return;
    // look up what is under the pointer right now: a tap has no hover first
    const r = dom.getBoundingClientRect();
    pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    pick();
    if (hovered === null) return;
    events.onPick(hovered);
  };
  const dom = renderer.domElement;
  dom.addEventListener("pointermove", onMove, { passive: true });
  dom.addEventListener("pointerleave", onLeave);
  dom.addEventListener("pointerdown", onDown, { passive: true });
  dom.addEventListener("click", onClick);

  const hitList = placed.map((p) => p.hit);
  const pick = () => {
    if (!pointer || flying) return;
    const r = dom.getBoundingClientRect();
    ndc.set((pointer.x / r.width) * 2 - 1, -(pointer.y / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(hitList, false)[0];
    setHovered(hit ? (hit.object.userData.index as number) : null);
  };

  // every world is lit by the galaxy's heart and by a soft light from the viewer,
  // so its surface reads from any angle (a real terminator, never a black disc)
  const toCam = new Vector3();
  const toHeart = new Vector3();
  const keyLight = () => {
    for (const p of placed) {
      toHeart.set(0, 0.15, 0).sub(p.group.position).normalize();
      toCam.copy(camera.position).sub(p.group.position).normalize();
      const sun = p.uniforms.uSun.value;
      sun.copy(toHeart).multiplyScalar(0.55).addScaledVector(toCam, 0.8);
      sun.x += toCam.z * 0.35;
      sun.z -= toCam.x * 0.35;
      sun.y += 0.25;
      sun.normalize();
    }
  };

  // ── the loop ────────────────────────────────────────────────────────────
  const projected = new Vector3();
  let visible = true;
  let raf = 0;
  let last = performance.now();
  let elapsed = 0;
  let pr = maxPr;
  const samples: number[] = [];

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible || document.hidden) return;
    elapsed += dt;

    for (const u of timeUniforms) u.value = elapsed;
    // until the visitor takes the camera, it sways gently so every world stays in view
    if (!userMoved && !flying && !paused && hovered === null) {
      const a = Math.sin(elapsed * 0.13) * 0.32;
      camera.position.set(
        Math.sin(a) * framing.z * fitDistance,
        framing.y * fitDistance,
        Math.cos(a) * framing.z * fitDistance,
      );
    }
    controls.update(dt);

    const lerpK = 1 - Math.exp(-dt * 9);
    placed.forEach((p, i) => {
      p.sphere.rotation.y += dt * p.body.spin;
      p.hover += ((hovered === i ? 1 : 0) - p.hover) * lerpK;
      p.uniforms.uHover.value = p.hover;
      p.group.scale.setScalar(1 + p.hover * 0.1);
      if (p.spikes) {
        p.spikes.material.rotation = elapsed * 0.05 + p.body.seed * 6;
        const pulse = 1 + Math.sin(elapsed * 1.3 + p.body.seed * 9) * 0.05;
        p.corona?.scale.setScalar(p.body.radius * 4 * pulse);
      }
    });
    pick();
    keyLight();

    // names sit under their planet; the nearest world keeps its name where
    // two would overlap, the farther one's name fades out
    const els = labelEls();
    const halfH = H / 2;
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    const order = placed
      .map((p, i) => ({
        p,
        i,
        d: camera.position.distanceTo(p.group.position),
      }))
      .sort((a, b) => a.d - b.d);
    const taken: { x: number; y: number; w: number }[] = [];
    for (const { p, i, d } of order) {
      const el = els[i];
      if (!el) continue;
      projected.copy(p.group.position).project(camera);
      if (projected.z > 1 || projected.z < -1) {
        el.style.opacity = "0";
        continue;
      }
      const rpx = (p.body.radius / (d * tanHalf)) * halfH;
      const x = (projected.x * 0.5 + 0.5) * W;
      const y =
        (-projected.y * 0.5 + 0.5) * H + rpx * (p.body.rings ? 1.25 : 1.0) + 8;
      const w = p.node.title.length * 8.2 + 12;
      const clash = taken.some(
        (t) => Math.abs(t.x - x) < (t.w + w) / 2 && Math.abs(t.y - y) < 16,
      );
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateX(-50%)`;
      el.style.opacity = hovered === i ? "1" : clash ? "0" : "0.8";
      if (!clash || hovered === i) taken.push({ x, y, w });
    }

    renderer.render(scene, camera);

    // keep it smooth: lower the resolution a little only if frames are slow
    samples.push(dt * 1000);
    if (samples.length >= 40) {
      const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
      samples.length = 0;
      let next = pr;
      if (avg > 42 && pr > 0.75) next = Math.max(0.75, pr - 0.2);
      else if (avg < 24 && pr < maxPr) next = Math.min(maxPr, pr + 0.1);
      if (next !== pr) {
        pr = next;
        renderer.setPixelRatio(pr);
        renderer.setSize(W, H);
        uRes.value.set(W * pr, H * pr);
        for (const u of scaleUniforms) u.value = pr;
      }
    }
  };
  raf = requestAnimationFrame(frame);

  const ro = new ResizeObserver(() => {
    W = host.clientWidth;
    H = host.clientHeight;
    if (!W || !H) return;
    renderer.setSize(W, H);
    uRes.value.set(W * pr, H * pr);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    applyFit();
  });
  ro.observe(host);

  return {
    setPaused(p) {
      paused = p;
    },
    setVisible(v) {
      visible = v;
      if (v) last = performance.now();
    },
    flyTo(index, onArrive) {
      const p = placed[index];
      if (!p || flying) return;
      flying = true;
      controls.enabled = false;
      const target = p.group.position.clone();
      const dir = camera.position.clone().sub(target).normalize();
      const to = target
        .clone()
        .add(dir.multiplyScalar(p.body.radius * 3.4 + 1.5));
      const tl = gsap.timeline({ onComplete: onArrive });
      tl.to(
        camera.position,
        { x: to.x, y: to.y, z: to.z, duration: 1.1, ease: "power2.inOut" },
        0,
      );
      tl.to(
        controls.target,
        {
          x: target.x,
          y: target.y,
          z: target.z,
          duration: 1.1,
          ease: "power2.inOut",
        },
        0,
      );
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerleave", onLeave);
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("click", onClick);
      controls.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
      dom.remove();
    },
  };
}
