"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  Box3,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  LoadingManager,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  SpotLight,
  SRGBColorSpace,
  Texture,
  TextureLoader,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Material,
} from "three";
import { bootStore } from "@/lib/hero/boot-store";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  blobTexture,
  bookTexture,
  canvasTex,
  facade,
  keyboardTexture,
  neonTexture,
  noteTexture,
  panelTexture,
  pegboardTexture,
  posterTexture,
  reflectionTexture,
  rng,
  rugTexture,
  skyTexture,
  speakerTexture,
  wallpaperTextures,
} from "./textures";

/** the shippable, compressed assets (built by tools/room_assets.py) */
const BASE = "/room";
/** the room: a snug box, back wall at WALL_Z, open towards the camera */
const WALL_Z = -1.2;
const XL = -1.9;
const XR = 2.6;
const ROOM_H = 3.1;
const ROOM_FRONT = 4.6;
const DESK_W = 1.95;
const WIN = { x: 1.42, y: 1.58, w: 1.2, h: 1.2 };
const TILE = 1.0; // metres of wall per wallpaper tile

/**
 * Camera path: the opening shot shows the whole room (like the reference),
 * then dollies in to the desk. Both ends are fitted to the viewport's aspect
 * ratio, so on a phone nothing is cut off at the sides.
 */
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
type Shot = { pos: Vector3; look: Vector3; fov: number };
function shots(aspect: number): { far: Shot; near: Shot } {
  const tanH = (fov: number) => Math.tan((fov * Math.PI) / 360);
  const deg = (r: number) => (r * 180) / Math.PI;
  const w = clamp01((aspect - 0.9) / (1.5 - 0.9)); // 0 = tall screen, 1 = wide
  // Opening: always the whole room, side walls and floor in view. The vertical
  // field of view follows the screen shape (capped), so a squarer or taller
  // window sees the same room, only further back.
  const farFov = Math.min(
    80,
    deg(2 * Math.atan(Math.tan((43 * Math.PI) / 180) / aspect)),
  );
  const farD = Math.max(4.4, 2.15 / (tanH(farFov) * aspect));
  // End: the workspace, from the photo to the window (tighter on narrow screens)
  const nearFov = aspect >= 1.3 ? 40 : 52;
  const nearHalf = lerp(1.15, 2.35, clamp01((aspect - 0.46) / (1.78 - 0.46)));
  const nearD = Math.max(2.2, nearHalf / (tanH(nearFov) * aspect));
  const farCx = lerp(0.1, 0.35, w);
  const nearCx = lerp(0.3, 0.35, w);
  return {
    far: {
      pos: new Vector3(farCx, lerp(1.45, 1.5, w), WALL_Z + farD),
      look: new Vector3(farCx, lerp(1.45, 1.2, w), WALL_Z),
      fov: farFov,
    },
    near: {
      pos: new Vector3(nearCx, lerp(1.15, 1.5, w), WALL_Z + nearD),
      look: new Vector3(nearCx, lerp(1.1, 1.5, w), WALL_Z),
      fov: nearFov,
    },
  };
}

/** a tall screen (a phone held upright) gets the stacked arrangement */
const isPortrait = (aspect: number) => aspect < 0.8;

/**
 * The phone's end shot: the neon sign, the photo and the computer, one above
 * the other. Fitted so it clears the navigation at the top and the buttons at
 * the bottom, and never crops at the sides.
 */
function portraitNear(aspect: number): Shot {
  const FOV = 46;
  const yMin = 0.78; // the desk
  const yMax = 3.08; // the top of the sign
  const free = 0.73; // share of the screen height not under nav or buttons
  const height = Math.max((yMax - yMin) / free, 1.45 / aspect);
  const y = (yMin + yMax) / 2 - 0.045 * height;
  const d = height / 2 / Math.tan((FOV * Math.PI) / 360);
  return {
    pos: new Vector3(0.15, y, WALL_Z + 0.3 + d),
    look: new Vector3(0.15, y, WALL_Z),
    fov: FOV,
  };
}

/**
 * The phone's opening shot: from a little above, looking down into the room, so
 * the screen is filled with the room (wall, desk, table, floor) and not with
 * ceiling. The top of the picture leaves room for the navigation above the sign.
 */
function portraitFar(aspect: number): Shot {
  const FOV = 66;
  const height = 3.0 / aspect; // about 3 m of the back wall across
  const d = height / 2 / Math.tan((FOV * Math.PI) / 360);
  const look = Math.min(1.7, Math.max(0.8, 3.75 - height / 2));
  return {
    pos: new Vector3(0.15, 1.95, WALL_Z + d),
    look: new Vector3(0.15, look, WALL_Z),
    fov: FOV,
  };
}

const ZERO = new Vector2();
const ease = (t: number) => t * t * (3 - 2 * t);
const rbox = (w: number, h: number, d: number, r = 0.008) =>
  new RoundedBoxGeometry(w, h, d, 3, r);

/** world-aligned UVs, so the wallpaper pattern is the same size on every wall */
function worldUV(mesh: Mesh, tile: number) {
  mesh.updateMatrixWorld(true);
  const geo = mesh.geometry as BufferGeometry;
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const uv = geo.attributes.uv;
  const v = new Vector3();
  const n = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    n.fromBufferAttribute(nor, i).transformDirection(mesh.matrixWorld);
    const ax = Math.abs(n.x);
    const ay = Math.abs(n.y);
    const az = Math.abs(n.z);
    if (az >= ax && az >= ay) uv.setXY(i, v.x / tile, v.y / tile);
    else if (ax >= ay) uv.setXY(i, v.z / tile, v.y / tile);
    else uv.setXY(i, v.x / tile, v.z / tile);
  }
  uv.needsUpdate = true;
}

type Pbr = {
  map: Texture;
  normalMap?: Texture;
  roughnessMap?: Texture;
  aoMap?: Texture;
};

export type RoomRig = { p: number };

export type RoomProps = {
  /** shared scroll progress, read every frame: 0 = the whole room, 1 = the desk */
  rig: RefObject<RoomRig>;
  /** 0..1 as the room's files arrive */
  onProgress?: (fraction: number) => void;
  /** called once everything is loaded, on the graphics card and drawn */
  onReady?: () => void;
  /** called if the models could not be loaded (the poster stays) */
  onError?: () => void;
  /** tiny camera drift with the pointer (the photo never moves) */
  drift?: boolean;
  /** typed onto the CRT screen */
  tagline?: string;
};

export function RoomScene({
  rig,
  onProgress,
  onReady,
  onError,
  drift = true,
  tagline = "AI Engineer specializing in Machine Learning, Deep Learning, Computer Vision & full-stack developer",
}: RoomProps) {
  const host = useRef<HTMLDivElement>(null);
  const callbacks = useRef({ onProgress, onReady, onError });
  useEffect(() => {
    callbacks.current = { onProgress, onReady, onError };
  }, [onProgress, onReady, onError]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let W = el.clientWidth;
    let H = el.clientHeight;

    const renderer = new WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    // Two resolutions: a still picture is drawn sharp (up to the screen's own
    // density on a phone), a moving one a little lighter and adapted to the
    // device (see the loop). A still room costs almost nothing to redraw.
    const small = Math.min(window.innerWidth, window.innerHeight) < 768;
    const sharpPr = Math.min(devicePixelRatio, small ? 3 : 1.75);
    const maxPr = Math.min(devicePixelRatio, small ? 2 : 1.5);
    const minPr = Math.min(maxPr, small ? 1.4 : 0.8);
    let pr = maxPr; // used while moving
    let shown = sharpPr; // what the renderer is set to now
    renderer.setPixelRatio(shown);
    renderer.setSize(W, H);
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.45;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFSoftShadowMap;
    // the room is static: shadows are rendered once, not every frame
    renderer.shadowMap.autoUpdate = false;
    renderer.domElement.style.display = "block";
    el.append(renderer.domElement);
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());

    const scene = new Scene();
    scene.background = new Color(0x0c0c0c);
    scene.fog = new Fog(0x18011f, 16, 80);
    const camera = new PerspectiveCamera(56, W / H, 0.05, 120);
    // development only: lets the console inspect the draw calls
    if (process.env.NODE_ENV !== "production")
      (window as unknown as { __room?: unknown }).__room = { renderer, scene };

    // one manager for every file, so loading can be measured and awaited
    const manager = new LoadingManager();
    manager.onProgress = (_url, loaded, total) =>
      callbacks.current.onProgress?.((loaded / total) * 0.9);
    const allLoaded = new Promise<void>((done) => {
      manager.onLoad = () => done();
    });
    const tex = new TextureLoader(manager);
    let redraw = () => {};
    /** Poly Haven PBR set */
    const pbr = (id: string, repeat: [number, number], ao = true): Pbr => {
      const set = (t: Texture, srgb: boolean) => {
        t.wrapS = t.wrapT = RepeatWrapping;
        t.repeat.set(...repeat);
        t.anisotropy = maxAniso;
        if (srgb) t.colorSpace = SRGBColorSpace;
        return t;
      };
      const u = (n: string) => `${BASE}/tex/${id}/${n}.jpg`;
      return {
        map: set(tex.load(u("Diffuse")), true),
        normalMap: set(tex.load(u("nor_gl")), false),
        roughnessMap: set(tex.load(u("Rough")), false),
        aoMap: ao ? set(tex.load(u("AO")), false) : undefined,
      };
    };

    // ── lights: warm and moody. Lamp pool, glowing walls, a cool hint of city ─
    const sky1 = new HemisphereLight(0x6a3a9c, 0x18011f, 0.75);
    const fill = new AmbientLight(0x3a1f5a, 0.65);
    scene.add(sky1, fill);

    const city = new SpotLight(0x9a62e8, 14, 10, 0.85, 0.9, 1.4);
    city.position.set(WIN.x + 0.2, WIN.y + 0.4, WALL_Z + 0.5);
    city.target.position.set(0.1, 0.7, 0.4);
    city.castShadow = true;
    city.shadow.mapSize.set(1024, 1024);
    city.shadow.bias = -0.0005;
    scene.add(city, city.target);

    const lamp = new SpotLight(0xf07a22, 28, 5, 0.9, 0.9, 1.5);
    lamp.castShadow = true;
    lamp.shadow.mapSize.set(1024, 1024);
    lamp.shadow.bias = -0.0004;
    lamp.shadow.radius = 5;
    scene.add(lamp, lamp.target);
    const lampGlow = new PointLight(0xe8701c, 1.0, 2.6, 2);

    const neonLight = new PointLight(0xd25ad0, 0.5, 1.8, 2);
    const screenLight = new PointLight(0x4a7dff, 0.35, 1.6, 2);

    // warm wash over the pegboard wall, and a glow on the right wall
    const wash = new SpotLight(0xc079ee, 4.5, 5, 0.8, 1, 1.5);
    wash.position.set(-0.7, 2.9, WALL_Z + 1.6);
    wash.target.position.set(-0.7, 1.5, WALL_Z);
    scene.add(wash, wash.target);
    const rightGlow = new SpotLight(0xc23cc4, 4.2, 6, 0.8, 1, 1.4);
    rightGlow.position.set(1.7, 2.8, 0.9);
    rightGlow.target.position.set(XR, 1.5, -0.1);
    scene.add(rightGlow, rightGlow.target);

    // the framed photo: a soft light on the frame itself (the picture is unlit)
    const pic = new SpotLight(0xffe2c0, 1.8, 3, 0.7, 1, 1.6);
    pic.position.set(-1.4, 2.8, WALL_Z + 1.2);
    pic.target.position.set(-1.35, 1.55, WALL_Z);

    const room = new Group();
    scene.add(room);
    const add = (o: Object3D, shadow = true) => {
      if (shadow)
        o.traverse((m) => {
          if ((m as Mesh).isMesh) {
            m.castShadow = true;
            m.receiveShadow = true;
          }
        });
      room.add(o);
      return o;
    };

    // ── architecture ────────────────────────────────────────────────────
    const wp = wallpaperTextures();
    wp.map.anisotropy = wp.bump.anisotropy = maxAniso;
    const wallMat = new MeshStandardMaterial({
      map: wp.map,
      bumpMap: wp.bump,
      bumpScale: 0.7,
      color: 0xffffff,
      roughness: 0.92,
    });
    const RW = XR - XL;
    const RD = ROOM_FRONT - WALL_Z;
    const cxRoom = (XL + XR) / 2;
    const czRoom = (WALL_Z + ROOM_FRONT) / 2;

    // back wall as four slabs around the window opening, so it has real depth
    const slab = (x0: number, x1: number, y0: number, y1: number) => {
      const m = new Mesh(new BoxGeometry(x1 - x0, y1 - y0, 0.16), wallMat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, WALL_Z - 0.08);
      worldUV(m, TILE);
      add(m);
    };
    const wl = WIN.x - WIN.w / 2;
    const wr = WIN.x + WIN.w / 2;
    const wb = WIN.y - WIN.h / 2;
    const wt = WIN.y + WIN.h / 2;
    slab(XL, wl, 0, ROOM_H);
    slab(wr, XR, 0, ROOM_H);
    slab(wl, wr, 0, wb);
    slab(wl, wr, wt, ROOM_H);

    // side walls
    const sideWall = (x: number, ry: number) => {
      const m = new Mesh(new PlaneGeometry(RD, ROOM_H), wallMat);
      m.rotation.y = ry;
      m.position.set(x, ROOM_H / 2, czRoom);
      worldUV(m, TILE);
      m.receiveShadow = true;
      room.add(m);
    };
    sideWall(XL, Math.PI / 2);
    sideWall(XR, -Math.PI / 2);

    const trimMat = new MeshStandardMaterial({
      color: 0x1d1f25,
      roughness: 0.5,
    });
    // baseboard and crown moulding all round, with proper depth
    const trim = (
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number,
      ry = 0,
    ) => {
      const m = new Mesh(rbox(w, h, d, Math.min(0.012, d / 3)), trimMat);
      m.position.set(x, y, z);
      m.rotation.y = ry;
      add(m);
    };
    trim(RW, 0.14, 0.035, cxRoom, 0.07, WALL_Z + 0.018);
    trim(RW, 0.1, 0.06, cxRoom, ROOM_H - 0.05, WALL_Z + 0.03);
    trim(RD, 0.14, 0.035, XL + 0.018, 0.07, czRoom, Math.PI / 2);
    trim(RD, 0.14, 0.035, XR - 0.018, 0.07, czRoom, Math.PI / 2);
    trim(RD, 0.1, 0.06, XL + 0.03, ROOM_H - 0.05, czRoom, Math.PI / 2);
    trim(RD, 0.1, 0.06, XR - 0.03, ROOM_H - 0.05, czRoom, Math.PI / 2);

    const ceiling = new Mesh(
      new PlaneGeometry(RW, RD),
      new MeshStandardMaterial({ color: 0x1a0f09, roughness: 1 }),
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(cxRoom, ROOM_H, czRoom);
    room.add(ceiling);

    const floorPbr = pbr("dark_wooden_planks", [3, 3.4], true);
    const floor = new Mesh(
      new PlaneGeometry(RW, RD),
      new MeshStandardMaterial({ ...floorPbr, color: 0xc2a48c, roughness: 1 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cxRoom, 0, czRoom);
    floor.receiveShadow = true;
    room.add(floor);

    // ── bookshelf covering the right wall (instanced books, one draw call) ─
    const SHELF = { z0: -0.72, z1: ROOM_FRONT - 0.15, h: 2.8, d: 0.34 };
    const shLen = SHELF.z1 - SHELF.z0;
    const shCz = (SHELF.z0 + SHELF.z1) / 2;
    const shelfWood = new MeshStandardMaterial({
      color: 0x4a2c18,
      roughness: 0.6,
    });
    const shelfBack = new Mesh(
      new BoxGeometry(0.02, SHELF.h, shLen),
      new MeshStandardMaterial({ color: 0x1c1009, roughness: 0.9 }),
    );
    shelfBack.position.set(XR - 0.012, SHELF.h / 2, shCz);
    room.add(shelfBack);
    const ROWS = 7;
    const rowH = (SHELF.h - 0.06) / ROWS;
    const bookGeo = new BoxGeometry(1, 1, 1);
    const palette = [
      "#6b2a2a",
      "#2a4a6a",
      "#c8a24a",
      "#3a5a42",
      "#8a5a2a",
      "#4a3a5a",
      "#d8d0bc",
      "#2a2a30",
      "#7a3a1a",
      "#a84a3a",
      "#5a6a7a",
      "#9a7a4a",
    ];
    const bookMat = new MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.7,
    });
    const maxBooks = 1500;
    const books = new InstancedMesh(bookGeo, bookMat, maxBooks);
    const bk = new Object3D();
    const brn = rng(1234);
    let bn = 0;
    for (let r = 0; r < ROWS; r++) {
      const boardY = 0.03 + r * rowH;
      const board = new Mesh(new BoxGeometry(SHELF.d, 0.03, shLen), shelfWood);
      board.position.set(XR - SHELF.d / 2, boardY, shCz);
      add(board);
      let z = SHELF.z0 + 0.04;
      while (z < SHELF.z1 - 0.1 && bn < maxBooks) {
        const gap = brn() < 0.05;
        const bw = 0.022 + brn() * 0.034;
        const bh = rowH * (0.55 + brn() * 0.38);
        const bd = 0.2 + brn() * 0.08;
        bk.position.set(
          XR - 0.03 - bd / 2,
          boardY + 0.015 + bh / 2,
          z + bw / 2,
        );
        bk.rotation.set(0, 0, 0);
        if (gap) {
          bk.rotation.x = 0.22; // a book leaning before a small gap
          z += 0.07;
        }
        bk.scale.set(bd, bh, bw);
        bk.updateMatrix();
        books.setMatrixAt(bn, bk.matrix);
        books.setColorAt(
          bn,
          new Color(palette[Math.floor(brn() * palette.length)]),
        );
        bn++;
        z += bw + 0.003 + (gap ? 0.09 : 0);
      }
    }
    books.count = bn;
    books.instanceMatrix.needsUpdate = true;
    if (books.instanceColor) books.instanceColor.needsUpdate = true;
    books.castShadow = true;
    books.receiveShadow = true;
    room.add(books);
    for (let k = 0; k * 1.1 < shLen; k++) {
      const up = new Mesh(new BoxGeometry(SHELF.d, SHELF.h, 0.035), shelfWood);
      up.position.set(XR - SHELF.d / 2, SHELF.h / 2, SHELF.z0 + k * 1.1);
      add(up);
    }
    const topBoard = new Mesh(
      new BoxGeometry(SHELF.d + 0.02, 0.05, shLen),
      shelfWood,
    );
    topBoard.position.set(XR - SHELF.d / 2 - 0.01, SHELF.h, shCz);
    add(topBoard);
    // warm lights along the shelf so the spines read

    // ── left wall: couch, coffee table, rug and a big print ────────────
    const rug = new Mesh(
      new PlaneGeometry(2.1, 1.6),
      new MeshStandardMaterial({ map: rugTexture(), roughness: 1 }),
    );
    rug.rotation.x = -Math.PI / 2;
    rug.rotation.z = Math.PI / 2;
    rug.position.set(-0.85, 0.004, 0.45);
    rug.receiveShadow = true;
    room.add(rug);
    const wallPrint = new Mesh(
      new PlaneGeometry(0.62, 0.86),
      new MeshStandardMaterial({ map: posterTexture(2), roughness: 0.8 }),
    );
    wallPrint.rotation.y = Math.PI / 2;
    wallPrint.position.set(XL + 0.052, 1.55, 0.45);
    room.add(wallPrint);
    const wallPrintFrame = new Mesh(
      rbox(0.04, 0.92, 0.68, 0.008),
      new MeshStandardMaterial({ color: 0x1a0f09, roughness: 0.5 }),
    );
    wallPrintFrame.position.set(XL + 0.02, 1.55, 0.45);
    add(wallPrintFrame);
    const couchLight = new SpotLight(0xc23cc4, 2.6, 6, 0.8, 1, 1.4);
    couchLight.position.set(0.1, 2.8, 1.6);
    couchLight.target.position.set(XL + 0.6, 0.6, 0.45);

    // window: beveled frame, mullions, sill, glass with a faint reflection
    const frameMat = new MeshStandardMaterial({
      color: 0x151922,
      roughness: 0.5,
      metalness: 0.15,
    });
    const fr = (w: number, h: number, x: number, y: number, d = 0.12) => {
      const m = new Mesh(rbox(w, h, d, 0.012), frameMat);
      m.position.set(WIN.x + x, WIN.y + y, WALL_Z - 0.02);
      add(m);
    };
    fr(WIN.w + 0.14, 0.07, 0, WIN.h / 2 + 0.035);
    fr(WIN.w + 0.14, 0.07, 0, -WIN.h / 2 - 0.035);
    fr(0.07, WIN.h, -WIN.w / 2 - 0.035, 0);
    fr(0.07, WIN.h, WIN.w / 2 + 0.035, 0);
    fr(0.05, WIN.h, 0, 0, 0.06);
    fr(WIN.w, 0.04, 0, 0.18, 0.06);
    fr(WIN.w, 0.04, 0, -0.32, 0.06);
    const sill = new Mesh(
      rbox(WIN.w + 0.34, 0.055, 0.26, 0.012),
      new MeshStandardMaterial({ color: 0x3a2314, roughness: 0.6 }),
    );
    sill.position.set(WIN.x, WIN.y - WIN.h / 2 - 0.08, WALL_Z + 0.04);
    add(sill);
    const glass = new Mesh(
      new PlaneGeometry(WIN.w, WIN.h),
      new MeshPhysicalMaterial({
        color: 0xaec0e6,
        transparent: true,
        opacity: 0.07,
        roughness: 0.05,
        metalness: 0,
        depthWrite: false,
      }),
    );
    glass.position.set(WIN.x, WIN.y, WALL_Z - 0.01);
    room.add(glass);
    const refl = new Mesh(
      new PlaneGeometry(WIN.w, WIN.h),
      new MeshBasicMaterial({
        map: reflectionTexture(),
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        opacity: 0.22,
        fog: false,
      }),
    );
    refl.position.set(WIN.x, WIN.y, WALL_Z - 0.005);
    room.add(refl);

    // curtain with real folds, hugging the right of the window
    const curtainGeo = new PlaneGeometry(0.46, 1.7, 36, 1);
    const cp = curtainGeo.attributes.position;
    for (let i = 0; i < cp.count; i++)
      cp.setZ(i, Math.sin(cp.getX(i) * 26) * 0.035);
    curtainGeo.computeVertexNormals();
    const curtain = new Mesh(
      curtainGeo,
      new MeshStandardMaterial({
        color: 0x2a1c1a,
        roughness: 1,
        side: DoubleSide,
      }),
    );
    curtain.position.set(WIN.x + WIN.w / 2 + 0.3, 1.62, WALL_Z + 0.07);
    add(curtain);
    const curtainRod = new Mesh(
      new CylinderGeometry(0.012, 0.012, 1.5, 12),
      new MeshStandardMaterial({
        color: 0x23262e,
        metalness: 0.8,
        roughness: 0.35,
      }),
    );
    curtainRod.rotation.z = Math.PI / 2;
    curtainRod.position.set(WIN.x + 0.2, 2.5, WALL_Z + 0.1);
    add(curtainRod);

    // warm string lights along the top of the window
    const bulbMat = new MeshBasicMaterial({
      color: 0xffd9a0,
      toneMapped: false,
    });
    const bulbGeo = new SphereGeometry(0.014, 8, 8);
    const wirePts: Vector3[] = [];
    const bulbs = 16;
    for (let i = 0; i <= bulbs; i++) {
      const u = i / bulbs;
      const x = lerp(wl - 0.1, wr + 0.1, u);
      const y = WIN.y + WIN.h / 2 + 0.16 - Math.sin(u * Math.PI) * 0.07;
      wirePts.push(new Vector3(x, y, WALL_Z + 0.05));
      if (i > 0 && i < bulbs) {
        const b = new Mesh(bulbGeo, bulbMat);
        b.position.set(x, y - 0.02, WALL_Z + 0.05);
        room.add(b);
      }
    }
    room.add(
      new Mesh(
        new TubeGeometry(new CatmullRomCurve3(wirePts), 40, 0.0025, 4, false),
        new MeshBasicMaterial({ color: 0x14100c }),
      ),
    );
    const stringLight = new PointLight(0xe0a0f0, 0.7, 2.2, 2);
    stringLight.position.set(WIN.x, WIN.y + WIN.h / 2 + 0.1, WALL_Z + 0.4);

    // ── the city: layered 3D buildings with facades, haze and sky ───────
    const cityGroup = new Group();
    scene.add(cityGroup);
    const sky = new Mesh(
      new PlaneGeometry(220, 70),
      new MeshBasicMaterial({ map: skyTexture(), fog: false }),
    );
    sky.position.set(WIN.x, 18, WALL_Z - 70);
    cityGroup.add(sky);
    const facades = [
      facade(3, "#1a2438"),
      facade(8, "#232a3c"),
      facade(21, "#161e2f"),
      facade(34, "#2a2f3f"),
    ];
    const rnd = rng(99);
    const buildingMats = new Map<string, MeshStandardMaterial>();
    const buildingGeos = new Map<string, BufferGeometry[]>();
    const mastGeos: BufferGeometry[] = [];
    const beaconGeos: BufferGeometry[] = [];
    const layers = [
      {
        z: -7,
        n: 11,
        wMin: 1.1,
        wMax: 2.4,
        hMin: 3.5,
        hMax: 8.5,
        span: 16,
        emis: 1.15,
        tint: 0xffffff,
      },
      {
        z: -13,
        n: 14,
        wMin: 1.6,
        wMax: 3.2,
        hMin: 5,
        hMax: 14,
        span: 30,
        emis: 0.95,
        tint: 0xc7d3ff,
      },
      {
        z: -22,
        n: 16,
        wMin: 2.2,
        wMax: 4.2,
        hMin: 8,
        hMax: 24,
        span: 50,
        emis: 0.7,
        tint: 0x9db0ec,
      },
      {
        z: -36,
        n: 18,
        wMin: 3,
        wMax: 6,
        hMin: 12,
        hMax: 34,
        span: 84,
        emis: 0.45,
        tint: 0x7c8fd0,
      },
    ];
    layers.forEach((L, li) => {
      for (let i = 0; i < L.n; i++) {
        const w = L.wMin + rnd() * (L.wMax - L.wMin);
        const h = L.hMin + rnd() * (L.hMax - L.hMin);
        const d = w * (0.8 + rnd() * 0.8);
        const geo = new BoxGeometry(w, h, d);
        const uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k++)
          uv.setXY(k, (uv.getX(k) * w) / 4, (uv.getY(k) * h) / 8);
        const f = facades[(li + i) % facades.length];
        const key = `${li}-${(li + i) % facades.length}`;
        let mat = buildingMats.get(key);
        if (!mat) {
          mat = new MeshStandardMaterial({
            map: f.base,
            emissiveMap: f.lights,
            emissive: new Color(0xffffff),
            emissiveIntensity: L.emis,
            color: L.tint,
            roughness: 0.85,
          });
          buildingMats.set(key, mat);
        }
        const bx = WIN.x + (i / (L.n - 1) - 0.5) * L.span + (rnd() - 0.5) * 2;
        const by = h / 2 - 6;
        const bz = L.z - rnd() * 2;
        geo.translate(bx, by, bz);
        const list = buildingGeos.get(key) ?? [];
        list.push(geo);
        buildingGeos.set(key, list);
        if (h > 11 && rnd() > 0.45) {
          mastGeos.push(
            new CylinderGeometry(0.04, 0.04, 2.2, 6).translate(
              bx,
              by + h / 2 + 1.1,
              bz,
            ),
          );
          beaconGeos.push(
            new SphereGeometry(0.1, 8, 8).translate(bx, by + h / 2 + 2.2, bz),
          );
        }
      }
      const haze = new Mesh(
        new PlaneGeometry(160, 60),
        new MeshBasicMaterial({
          color: 0x1c2b56,
          transparent: true,
          opacity: 0.1 + li * 0.04,
          depthWrite: false,
          fog: false,
        }),
      );
      haze.position.set(WIN.x, 8, L.z - 2.6);
      cityGroup.add(haze);
    });
    // one draw per material instead of one per building
    buildingGeos.forEach((geos, key) => {
      cityGroup.add(new Mesh(mergeGeometries(geos)!, buildingMats.get(key)!));
    });
    cityGroup.add(
      new Mesh(
        mergeGeometries(mastGeos)!,
        new MeshBasicMaterial({ color: 0x20242e }),
      ),
      new Mesh(
        mergeGeometries(beaconGeos)!,
        new MeshBasicMaterial({ color: 0xff3b2f, fog: false }),
      ),
    );

    /** bundles everything added since `from`, so it can be moved as one */
    const grab = (from: number) => {
      const g = new Group();
      room.children.slice(from).forEach((c) => g.add(c));
      room.add(g);
      return g;
    };

    // ── left wall cluster: a big framed photo, then the pegboard ────────
    const FR = { x: -1.36, y: 1.54, w: 0.86, h: 1.06 }; // much bigger frame
    const PB = { x: -0.44, y: 1.5, w: 0.88, h: 0.92 };
    const PZ = WALL_Z + 0.03; // everything pinned to the wall sits on this plane

    const pegStart = room.children.length;
    const pbTex = pegboardTexture();
    pbTex.anisotropy = maxAniso;
    const pegPanel = new Mesh(
      rbox(PB.w, PB.h, 0.022, 0.006),
      new MeshStandardMaterial({
        map: pbTex,
        bumpMap: pbTex,
        bumpScale: 0.6,
        roughness: 0.75,
        metalness: 0.1,
      }),
    );
    pegPanel.position.set(PB.x, PB.y, WALL_Z + 0.012);
    add(pegPanel);
    const border = (w: number, h: number, x: number, y: number) => {
      const m = new Mesh(
        rbox(w, h, 0.034, 0.008),
        new MeshStandardMaterial({
          color: 0x20252f,
          roughness: 0.45,
          metalness: 0.4,
        }),
      );
      m.position.set(PB.x + x, PB.y + y, WALL_Z + 0.018);
      add(m);
    };
    border(PB.w + 0.05, 0.03, 0, PB.h / 2 + 0.01);
    border(PB.w + 0.05, 0.03, 0, -PB.h / 2 - 0.01);
    border(0.03, PB.h, -PB.w / 2 - 0.01, 0);
    border(0.03, PB.h, PB.w / 2 + 0.01, 0);

    const pin = (x: number, y: number, color = 0xd23b3b) => {
      const m = new Mesh(
        new SphereGeometry(0.008, 8, 8),
        new MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.3 }),
      );
      m.position.set(x, y, PZ + 0.012);
      add(m, false);
    };
    const paper = (
      map: Texture,
      w: number,
      h: number,
      x: number,
      y: number,
      rz = 0,
      z = PZ,
    ) => {
      const m = new Mesh(
        new PlaneGeometry(w, h),
        new MeshStandardMaterial({ map, roughness: 0.8 }),
      );
      m.position.set(x, y, z + 0.004);
      m.rotation.z = rz;
      m.receiveShadow = true;
      add(m, false);
      pin(x, y + h / 2 - 0.02);
      return m;
    };
    paper(posterTexture(0), 0.19, 0.27, -0.72, 1.72, 0.03);
    paper(posterTexture(1), 0.17, 0.24, -0.5, 1.7, -0.04, PZ + 0.002);
    paper(posterTexture(2), 0.18, 0.25, -0.27, 1.7, 0.02);
    paper(
      noteTexture("ship\nit.", "#f3d34a"),
      0.07,
      0.07,
      -0.82,
      1.44,
      -0.06,
      PZ + 0.004,
    );
    paper(
      noteTexture("train\nmore", "#f6a3b8"),
      0.065,
      0.065,
      -0.38,
      1.46,
      0.07,
      PZ + 0.004,
    );
    paper(
      noteTexture("v2 !!", "#8fd6ff"),
      0.06,
      0.06,
      -0.07,
      1.8,
      -0.05,
      PZ + 0.006,
    );

    // small illuminated display and a gauge
    const panel = new Mesh(
      rbox(0.3, 0.2, 0.035, 0.01),
      new MeshStandardMaterial({
        color: 0x14181f,
        roughness: 0.5,
        metalness: 0.4,
      }),
    );
    panel.position.set(-0.58, 1.3, PZ + 0.012);
    add(panel);
    const panelFace = new Mesh(
      new PlaneGeometry(0.265, 0.17),
      new MeshBasicMaterial({
        map: panelTexture(),
        toneMapped: false,
        color: 0xcfcfcf,
      }),
    );
    panelFace.position.set(-0.58, 1.3, PZ + 0.0305);
    room.add(panelFace);
    const hookMat = new MeshStandardMaterial({
      color: 0x9aa0aa,
      metalness: 0.9,
      roughness: 0.3,
    });
    const gauge = new Mesh(
      new CylinderGeometry(0.05, 0.05, 0.03, 24),
      new MeshStandardMaterial({
        color: 0xcfd4dc,
        metalness: 0.7,
        roughness: 0.3,
      }),
    );
    gauge.rotation.x = Math.PI / 2;
    gauge.position.set(-0.83, 1.2, PZ + 0.02);
    add(gauge);
    const gaugeFace = new Mesh(
      new PlaneGeometry(0.082, 0.082),
      new MeshBasicMaterial({
        map: canvasTex(128, 128, (c, w, h) => {
          c.fillStyle = "#f3efe3";
          c.beginPath();
          c.arc(w / 2, h / 2, w / 2, 0, 7);
          c.fill();
          c.strokeStyle = "#222";
          c.lineWidth = 3;
          for (let a = -2.4; a <= 2.4; a += 0.4) {
            c.beginPath();
            c.moveTo(
              w / 2 + Math.cos(a - 1.57) * 48,
              h / 2 + Math.sin(a - 1.57) * 48,
            );
            c.lineTo(
              w / 2 + Math.cos(a - 1.57) * 58,
              h / 2 + Math.sin(a - 1.57) * 58,
            );
            c.stroke();
          }
          c.strokeStyle = "#c8312b";
          c.lineWidth = 4;
          c.beginPath();
          c.moveTo(w / 2, h / 2);
          c.lineTo(w / 2 + 36, h / 2 - 22);
          c.stroke();
        }),
        color: 0xbdbdbd,
      }),
    );
    gaugeFace.position.set(-0.83, 1.2, PZ + 0.0355);
    room.add(gaugeFace);

    const pegGroup = grab(pegStart);

    // floating shelf between the pegboard and the window
    const shelfStart = room.children.length;
    const shelf = new Mesh(
      rbox(0.62, 0.035, 0.2, 0.008),
      new MeshStandardMaterial({ color: 0x4a2e1a, roughness: 0.55 }),
    );
    shelf.position.set(0.38, 1.92, WALL_Z + 0.1);
    add(shelf);
    for (const bx of [0.12, 0.6]) {
      const br = new Mesh(
        rbox(0.016, 0.09, 0.14, 0.004),
        new MeshStandardMaterial({
          color: 0x15181f,
          metalness: 0.6,
          roughness: 0.4,
        }),
      );
      br.position.set(bx, 1.88, WALL_Z + 0.08);
      add(br);
    }
    const spines: [string, string, number, number][] = [
      ["#7a2a2a", "ML", 0.036, 0.19],
      ["#2a5a7a", "CV", 0.03, 0.17],
      ["#c8a24a", "LLM", 0.04, 0.2],
      ["#3a6a4a", "PY", 0.03, 0.16],
    ];
    let bx = 0.18;
    spines.forEach(([c, t, w, h]) => {
      const book = new Mesh(
        rbox(w, h, 0.13, 0.003),
        new MeshStandardMaterial({ map: bookTexture(c, t), roughness: 0.7 }),
      );
      book.position.set(bx + w / 2, 1.9375 + h / 2, WALL_Z + 0.1);
      add(book);
      bx += w + 0.004;
    });
    const trinket = new Mesh(
      new SphereGeometry(0.045, 24, 16),
      new MeshStandardMaterial({
        color: 0x2b6a9a,
        roughness: 0.25,
        metalness: 0.2,
      }),
    );
    trinket.position.set(0.52, 1.97, WALL_Z + 0.1);
    add(trinket);

    const shelfGroup = grab(shelfStart);

    // ── neon sign ───────────────────────────────────────────────────────
    const signStart = room.children.length;
    const SIGN = { x: -0.9, y: 2.42, w: 1.62, h: 0.46 };
    const signBoard = new Mesh(
      rbox(SIGN.w, SIGN.h, 0.05, 0.02),
      new MeshStandardMaterial({
        color: 0x0d0f15,
        roughness: 0.45,
        metalness: 0.3,
      }),
    );
    signBoard.position.set(SIGN.x, SIGN.y, WALL_Z + 0.045);
    add(signBoard);
    const signInset = new Mesh(
      rbox(SIGN.w - 0.07, SIGN.h - 0.07, 0.012, 0.012),
      new MeshStandardMaterial({ color: 0x050608, roughness: 0.9 }),
    );
    signInset.position.set(SIGN.x, SIGN.y, WALL_Z + 0.074);
    room.add(signInset);
    const neon = new Mesh(
      new PlaneGeometry(SIGN.w - 0.12, (SIGN.w - 0.12) * (380 / 1200)),
      new MeshBasicMaterial({
        map: neonTexture("Hey, I\u2019m Rafay"),
        transparent: true,
        toneMapped: false,
        color: 0xd2d2d2,
        depthWrite: false,
      }),
    );
    neon.position.set(SIGN.x, SIGN.y, WALL_Z + 0.082);
    room.add(neon);
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const standoff = new Mesh(
        new CylinderGeometry(0.01, 0.01, 0.04, 12),
        hookMat,
      );
      standoff.rotation.x = Math.PI / 2;
      standoff.position.set(
        SIGN.x + sx * (SIGN.w / 2 - 0.05),
        SIGN.y + sy * (SIGN.h / 2 - 0.05),
        WALL_Z + 0.075,
      );
      add(standoff, false);
    }
    neonLight.position.set(SIGN.x, SIGN.y - 0.1, WALL_Z + 0.32);
    const signGroup = grab(signStart);
    const photoStart = room.children.length;

    // ── framed photograph: big, a real frame, shown as a clean HD picture ─
    const frameWood = new MeshStandardMaterial({
      color: 0x2a1a10,
      roughness: 0.4,
      metalness: 0.05,
    });
    const bd = 0.05;
    const fbar = (w: number, h: number, x: number, y: number) => {
      const m = new Mesh(rbox(w, h, 0.04, 0.008), frameWood);
      m.position.set(FR.x + x, FR.y + y, PZ + 0.022);
      add(m);
    };
    fbar(FR.w, bd, 0, FR.h / 2 - bd / 2);
    fbar(FR.w, bd, 0, -FR.h / 2 + bd / 2);
    fbar(bd, FR.h - 2 * bd, -FR.w / 2 + bd / 2, 0);
    fbar(bd, FR.h - 2 * bd, FR.w / 2 - bd / 2, 0);
    const matBoard = new Mesh(
      new PlaneGeometry(FR.w - 2 * bd, FR.h - 2 * bd),
      new MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.95 }),
    );
    matBoard.position.set(FR.x, FR.y, PZ + 0.012);
    room.add(matBoard);
    const PW = FR.w - 2 * bd - 0.06;
    const PH = FR.h - 2 * bd - 0.06;
    tex.load(`${BASE}/photo-frame.webp`, (t) => {
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = maxAniso;
      const img = t.image as { width: number; height: number };
      const pa = PW / PH;
      const ia = img.width / img.height;
      // fill the opening without stretching
      let rx = 1;
      let ry = 1;
      if (ia > pa) rx = pa / ia;
      else ry = ia / pa;
      t.repeat.set(rx, ry);
      t.offset.set((1 - rx) / 2, (1 - ry) / 2);
      // unlit and not tone-mapped: the photo appears exactly as shot, no glow
      const photo = new Mesh(
        new PlaneGeometry(PW, PH),
        new MeshBasicMaterial({ map: t, toneMapped: false, color: 0xeeeeee }),
      );
      photo.position.set(FR.x, FR.y, PZ + 0.017);
      photoGroup.add(photo);
      // the scene's matrices may be frozen already: place it by hand
      photoGroup.updateMatrixWorld(true);
      redraw();
    });
    pin(FR.x, FR.y + FR.h / 2 + 0.03, 0xaaaaaa);
    const photoGroup = grab(photoStart);

    // ── the two arrangements ────────────────────────────────────────────
    // Wide screens: sign and photo left of the computer. Tall screens: sign,
    // photo and a bigger computer in one column, so all of it fits and reads.
    let portrait = isPortrait(W / H);
    /** set once the computer and speakers exist */
    let arrangeDesk: ((tall: boolean) => void) | null = null;
    let crtTop = 1.6;
    /** move a wall group so that `from` lands on `to`, at `scale` */
    const moveTo = (
      g: Group,
      from: { x: number; y: number },
      to: { x: number; y: number },
      scale: number,
    ) => {
      g.scale.set(scale, scale, 1);
      g.position.set(to.x - from.x * scale, to.y - from.y * scale, 0);
    };
    const arrange = () => {
      arrangeDesk?.(portrait);
      // a small screen, often seen in daylight, needs the moody room lifted (the
      // photo and the screen text are not tone-mapped, so they stay as they are)
      renderer.toneMappingExposure = portrait ? 2.4 : 1.45;
      sky1.intensity = portrait ? 2.4 : 0.75;
      fill.intensity = portrait ? 2.2 : 0.65;
      const photoS = 0.8;
      const photoY = crtTop + 0.05 + (FR.h * photoS) / 2;
      const signS = 0.72;
      const signY = photoY + (FR.h * photoS) / 2 + 0.08 + (SIGN.h * signS) / 2;
      moveTo(
        photoGroup,
        FR,
        portrait ? { x: 0.15, y: photoY } : FR,
        portrait ? photoS : 1,
      );
      moveTo(
        signGroup,
        SIGN,
        portrait ? { x: 0.15, y: signY } : SIGN,
        portrait ? signS : 1,
      );
      // the pegboard and the little shelf would sit behind the photo
      pegGroup.position.x = portrait ? -0.95 : 0;
      shelfGroup.visible = !portrait;
      scene.updateMatrixWorld(true);
    };

    // ── models ──────────────────────────────────────────────────────────
    const loader = new GLTFLoader(manager);
    const load = (id: string) =>
      new Promise<Group>((res, rej) =>
        loader.load(
          `${BASE}/models/${id}/${id}_1k.gltf`,
          (g) => res(g.scene),
          undefined,
          rej,
        ),
      );
    const put = (
      o: Group,
      opt: {
        h?: number;
        w?: number;
        x: number;
        y: number;
        z: number;
        ry?: number;
      },
    ) => {
      const b = new Box3().setFromObject(o);
      const s = b.getSize(new Vector3());
      o.scale.setScalar(
        opt.h ? opt.h / s.y : (opt.w as number) / Math.max(s.x, s.z),
      );
      o.rotation.y = opt.ry ?? 0;
      b.setFromObject(o);
      const c = b.getCenter(new Vector3());
      o.position.set(opt.x - c.x, opt.y - b.min.y, opt.z - c.z);
      add(o);
      return new Box3().setFromObject(o);
    };

    let disposed = false;
    const blob = blobTexture();
    const contact = (x: number, y: number, z: number, w: number, d: number) => {
      const m = new Mesh(
        new PlaneGeometry(w, d),
        new MeshBasicMaterial({
          map: blob,
          transparent: true,
          depthWrite: false,
          opacity: 0.9,
          fog: false,
        }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, y + 0.0015, z);
      room.add(m);
    };
    let drawScreen: ((t: number) => void) | null = null;
    let warmed = false; // nothing is drawn until the room is complete
    let modelsReady = false;
    let shadowTicks = 3;

    // the desk's walnut (Poly Haven wood_table_001), fetched with the models
    const deskPbr = pbr("wood_table_001", [1.6, 1]);

    (async () => {
      const [table, tv, lampM, plant, chair, clock, sofa, ctable] =
        await Promise.all([
          load("painted_wooden_table"),
          load("television_02"),
          load("desk_lamp_arm_01"),
          load("potted_plant_02"),
          load("modern_arm_chair_01"),
          load("alarm_clock_01"),
          load("sofa_02"),
          load("modern_coffee_table_01"),
        ]);
      if (disposed) return;

      // desk: a real walnut tabletop
      table.traverse((m) => {
        const mesh = m as Mesh;
        if (!mesh.isMesh) return;
        mesh.material = new MeshStandardMaterial({
          ...deskPbr,
          color: 0xffffff,
          roughness: 0.8,
          normalScale: new Vector2(0.8, 0.8),
        });
      });
      const deskBox = put(table, { w: DESK_W, x: 0.1, y: 0, z: 0 });
      table.position.z += WALL_Z + 0.035 - deskBox.min.z;
      const tb = new Box3().setFromObject(table);
      const top = tb.max.y;
      const back = tb.min.z + 0.14; // z of the back row of objects
      const front = tb.max.z - 0.2; // z of the front row

      // CRT with a live screen
      const tvBox = put(tv, {
        h: 0.85,
        x: 0.15,
        y: top,
        z: back + 0.16,
        ry: 0.0,
      });
      const tw = tvBox.max.x - tvBox.min.x;
      const th = tvBox.max.y - tvBox.min.y;
      const sw = tw * 0.74;
      const sh = th * 0.55;
      const cv = document.createElement("canvas");
      cv.width = 1024;
      cv.height = 768;
      const sctx = cv.getContext("2d")!;
      const screenTex = new CanvasTexture(cv);
      screenTex.colorSpace = SRGBColorSpace;
      screenTex.anisotropy = maxAniso;
      const text = tagline;
      drawScreen = (t) => {
        const W2 = 1024;
        const H2 = 768;
        sctx.fillStyle = "#1534c4";
        sctx.fillRect(0, 0, W2, H2);
        const g = sctx.createRadialGradient(512, 384, 120, 512, 384, 700);
        g.addColorStop(0, "rgba(255,255,255,0.06)");
        g.addColorStop(1, "rgba(0,0,0,0.22)");
        sctx.fillStyle = g;
        sctx.fillRect(0, 0, W2, H2);
        sctx.fillStyle = "#ffffff";
        if (portrait) {
          sctx.font = "900 210px Impact, 'Arial Black', sans-serif";
          sctx.fillText("RAFAY", 40, 205);
          sctx.font = "700 76px 'Courier New', monospace";
        } else {
          sctx.fillStyle = "#cfe0ff";
          sctx.font = "700 40px 'Courier New', monospace";
          sctx.fillText("C:\\> whoami", 48, 84);
          sctx.fillStyle = "#ffffff";
          sctx.font = "900 232px Impact, 'Arial Black', sans-serif";
          sctx.fillText("RAFAY", 44, 300);
          sctx.font = "700 62px 'Courier New', monospace";
        }
        sctx.fillStyle = "#ffe9a8";
        const lead = portrait ? 88 : 78;
        const n = Math.floor(Math.max(0, t - 0.4) * 70);
        const words = text.slice(0, n).split(" ");
        let line = "";
        let y = portrait ? 312 : 392;
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (sctx.measureText(test).width > 940) {
            sctx.fillText(line, 40, y);
            y += lead;
            line = w;
          } else line = test;
        }
        sctx.fillText(line + (Math.floor(t * 2) % 2 ? "\u2588" : " "), 40, y);
        screenTex.needsUpdate = true;
      };
      drawScreen(0);
      const screen = new Mesh(
        new PlaneGeometry(sw, sh),
        new MeshBasicMaterial({
          map: screenTex,
          toneMapped: false,
          color: 0xcfcfcf,
        }),
      );
      screen.position.set(
        (tvBox.min.x + tvBox.max.x) / 2 - tw * 0.005,
        tvBox.max.y - th * (0.105 + 0.285),
        tvBox.max.z + 0.004,
      );
      room.add(screen);
      const crt = new Group();
      crt.add(tv, screen);
      room.add(crt);
      screenLight.position.set(0.15, top + 0.3, tvBox.max.z + 0.5);
      contact(0.15, top, back + 0.16, 0.95, 0.6);

      // lamp: a warm pool over the desk
      put(lampM, { h: 0.5, x: 0.92, y: top, z: back + 0.1, ry: -0.5 });
      lamp.position.set(0.82, top + 0.46, back + 0.18);
      lamp.target.position.set(0.5, top, front - 0.1);
      lampGlow.position.set(0.8, top + 0.42, back + 0.2);
      contact(0.92, top, back + 0.1, 0.24, 0.24);

      put(plant, { h: 0.4, x: -0.74, y: top, z: back + 0.1 });
      contact(-0.74, top, back + 0.1, 0.34, 0.34);
      put(clock, { h: 0.12, x: -0.54, y: top, z: back + 0.2, ry: 0.3 });
      contact(-0.54, top, back + 0.2, 0.16, 0.14);

      // speakers either side of the CRT
      const spk = (x: number, ry: number) => {
        const g = new Group();
        const body = new Mesh(
          rbox(0.11, 0.18, 0.12, 0.012),
          new MeshStandardMaterial({ color: 0x1b1e24, roughness: 0.5 }),
        );
        const face = new Mesh(
          new PlaneGeometry(0.1, 0.17),
          new MeshStandardMaterial({ map: speakerTexture(), roughness: 0.6 }),
        );
        face.position.z = 0.0605;
        g.add(body, face);
        g.position.set(x, top + 0.09, back + 0.16);
        g.rotation.y = ry;
        add(g);
        contact(x, top, back + 0.12, 0.15, 0.16);
      };
      const speakersStart = room.children.length;
      spk(-0.39, 0.18);
      spk(0.7, -0.18);
      const speakers = grab(speakersStart);

      // on a phone the computer is a quarter bigger (scaled about its foot and
      // back, so it stays on the desk); the speakers would be inside it
      arrangeDesk = (tall) => {
        const k = tall ? 1.25 : 1;
        crt.scale.setScalar(k);
        crt.position.set(0.15 * (1 - k), top * (1 - k), tvBox.min.z * (1 - k));
        speakers.visible = !tall;
        crtTop = top + (tvBox.max.y - top) * k;
      };

      // keyboard, mouse, cables
      const kb = new Mesh(
        rbox(0.36, 0.022, 0.125, 0.006),
        new MeshStandardMaterial({ color: 0x8f877a, roughness: 0.7 }),
      );
      kb.position.set(0.18, top + 0.011, front);
      kb.rotation.y = 0.04;
      add(kb);
      const keys = new Mesh(
        new PlaneGeometry(0.34, 0.11),
        new MeshStandardMaterial({
          map: keyboardTexture(),
          roughness: 0.8,
          color: 0xa8a294,
        }),
      );
      keys.rotation.x = -Math.PI / 2;
      keys.rotation.z = -0.04;
      keys.position.set(0.18, top + 0.0225, front);
      room.add(keys);
      contact(0.18, top, front, 0.42, 0.18);
      const mouse = new Mesh(
        rbox(0.045, 0.022, 0.07, 0.01),
        new MeshStandardMaterial({ color: 0x8f877a, roughness: 0.65 }),
      );
      mouse.position.set(0.46, top + 0.011, front + 0.01);
      add(mouse);
      const cable = (pts: [number, number, number][], r = 0.0045) => {
        const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)));
        add(
          new Mesh(
            new TubeGeometry(curve, 40, r, 6, false),
            new MeshStandardMaterial({ color: 0x0c0d11, roughness: 0.6 }),
          ),
        );
      };
      cable([
        [0.18, top + 0.01, front - 0.06],
        [0.2, top + 0.005, front - 0.2],
        [0.14, top + 0.004, back + 0.3],
        [0.22, top + 0.03, back + 0.1],
      ]);
      cable([
        [0.46, top + 0.01, front - 0.03],
        [0.5, top + 0.004, front - 0.18],
        [0.3, top + 0.004, back + 0.34],
        [0.24, top + 0.03, back + 0.12],
      ]);
      cable(
        [
          [0.22, top + 0.1, back - 0.02],
          [0.3, top - 0.02, back - 0.01],
          [0.36, top - 0.35, back],
          [0.4, 0.04, back + 0.02],
        ],
        0.007,
      );

      // books, coffee, pen holder
      const bookStack: [string, string, number][] = [
        ["#2a4a6a", "ATLAS", 0.03],
        ["#7a3a2a", "PYTHON", 0.026],
        ["#3a3a3a", "TORCH", 0.022],
      ];
      let by = top;
      bookStack.forEach(([c, t, h], i) => {
        const b = new Mesh(
          rbox(0.2 - i * 0.012, h, 0.15, 0.004),
          new MeshStandardMaterial({ map: bookTexture(c, t), roughness: 0.7 }),
        );
        b.position.set(-0.46 + i * 0.006, by + h / 2, front - 0.02);
        b.rotation.y = -0.08 + i * 0.07;
        add(b);
        by += h;
      });
      contact(-0.46, top, front - 0.02, 0.26, 0.2);
      const cup = new Group();
      const prof = [
        new Vector2(0.001, 0),
        new Vector2(0.03, 0),
        new Vector2(0.04, 0.03),
        new Vector2(0.042, 0.06),
        new Vector2(0.038, 0.062),
        new Vector2(0.034, 0.03),
        new Vector2(0.001, 0.008),
      ];
      const cm = new Mesh(
        new LatheGeometry(prof, 24),
        new MeshStandardMaterial({
          color: 0xeae3d6,
          roughness: 0.25,
          side: DoubleSide,
        }),
      );
      const saucer = new Mesh(
        new CylinderGeometry(0.07, 0.055, 0.012, 32),
        new MeshStandardMaterial({ color: 0xeae3d6, roughness: 0.25 }),
      );
      saucer.position.y = 0.006;
      cm.position.y = 0.012;
      const coffee = new Mesh(
        new CylinderGeometry(0.036, 0.036, 0.002, 24),
        new MeshStandardMaterial({ color: 0x2b1a10, roughness: 0.2 }),
      );
      coffee.position.y = 0.062;
      cup.add(saucer, cm, coffee);
      cup.position.set(-0.17, top, front + 0.02);
      add(cup);
      contact(-0.17, top, front + 0.02, 0.17, 0.17);

      const holder = new Mesh(
        new CylinderGeometry(0.036, 0.034, 0.09, 20, 1, true),
        new MeshStandardMaterial({
          color: 0x2c313a,
          metalness: 0.6,
          roughness: 0.4,
          side: DoubleSide,
        }),
      );
      holder.position.set(0.95, top + 0.045, front - 0.12);
      add(holder);
      const pr = rng(5);
      ["#d23b3b", "#2b6a9a", "#f1b24a", "#222222", "#3a9a6a"].forEach(
        (col, i) => {
          const pen = new Mesh(
            new CylinderGeometry(0.0035, 0.0035, 0.13, 8),
            new MeshStandardMaterial({ color: col, roughness: 0.4 }),
          );
          pen.position.set(
            0.95 + (pr() - 0.5) * 0.03,
            top + 0.085,
            front - 0.12 + (i - 2) * 0.007,
          );
          pen.rotation.set((pr() - 0.5) * 0.4, 0, (pr() - 0.5) * 0.5);
          add(pen, false);
        },
      );
      contact(0.95, top, front - 0.12, 0.12, 0.12);

      // a small standing photo frame
      const sf = new Group();
      const sfBody = new Mesh(rbox(0.11, 0.12, 0.012, 0.003), frameWood);
      const sfPhoto = new Mesh(
        new PlaneGeometry(0.09, 0.1),
        new MeshStandardMaterial({
          map: noteTexture("me &\nthe\nrig", "#c9d6e6"),
          roughness: 0.7,
        }),
      );
      sfPhoto.position.z = 0.0065;
      sf.add(sfBody, sfPhoto);
      sf.position.set(-0.3, top + 0.06, back + 0.3);
      sf.rotation.set(-0.12, 0.25, 0);
      add(sf);
      contact(-0.3, top, back + 0.3, 0.14, 0.1);

      // a vintage camera
      const camG = new Group();
      const cb = new Mesh(
        rbox(0.12, 0.07, 0.06, 0.008),
        new MeshStandardMaterial({ color: 0x15171c, roughness: 0.55 }),
      );
      const ct = new Mesh(
        rbox(0.12, 0.022, 0.06, 0.006),
        new MeshStandardMaterial({
          color: 0xa8adb6,
          metalness: 0.85,
          roughness: 0.3,
        }),
      );
      ct.position.y = 0.046;
      const lens = new Mesh(
        new CylinderGeometry(0.026, 0.03, 0.05, 24),
        new MeshStandardMaterial({
          color: 0x0a0b0e,
          roughness: 0.25,
          metalness: 0.5,
        }),
      );
      lens.rotation.x = Math.PI / 2;
      lens.position.z = 0.05;
      const glassL = new Mesh(
        new CylinderGeometry(0.02, 0.02, 0.002, 20),
        new MeshPhysicalMaterial({
          color: 0x223355,
          roughness: 0.05,
          clearcoat: 1,
        }),
      );
      glassL.rotation.x = Math.PI / 2;
      glassL.position.z = 0.077;
      camG.add(cb, ct, lens, glassL);
      camG.position.set(0.86, top + 0.04, front + 0.1);
      camG.rotation.y = -0.5;
      add(camG);
      contact(0.86, top, front + 0.1, 0.17, 0.12);

      // notebook with a pen, and loose paper notes
      const nb = new Mesh(
        rbox(0.2, 0.014, 0.15, 0.004),
        new MeshStandardMaterial({ color: 0x23406a, roughness: 0.75 }),
      );
      nb.position.set(-0.62, top + 0.007, front + 0.1);
      nb.rotation.y = 0.2;
      add(nb);
      const npen = new Mesh(
        new CylinderGeometry(0.004, 0.004, 0.14, 8),
        new MeshStandardMaterial({ color: 0xf1b24a, roughness: 0.4 }),
      );
      npen.rotation.set(Math.PI / 2, 0, 0.9);
      npen.position.set(-0.55, top + 0.019, front + 0.12);
      add(npen, false);
      for (const [nx, nz, nr, c, s] of [
        [0.04, front + 0.16, 0.3, "#f3d34a", "call\nmum"],
        [0.62, front + 0.18, -0.2, "#f6a3b8", "gpu \u2192\nrender"],
      ] as const) {
        const n = new Mesh(
          new PlaneGeometry(0.06, 0.06),
          new MeshStandardMaterial({ map: noteTexture(s, c), roughness: 0.9 }),
        );
        n.rotation.set(-Math.PI / 2, 0, nr);
        n.position.set(nx, top + 0.0025, nz);
        room.add(n);
      }

      // couch against the left wall, coffee table in front, with a few things on it
      put(sofa, { w: 1.75, x: XL + 0.45, y: 0, z: 0.45, ry: Math.PI / 2 });
      const tableBox = put(ctable, {
        w: 0.85,
        x: -0.55,
        y: 0,
        z: 0.45,
        ry: Math.PI / 2,
      });
      const ctop = tableBox.max.y;
      // the table's real centre, so the candle sits dead centre
      const tcx = (tableBox.min.x + tableBox.max.x) / 2;
      const tcz = (tableBox.min.z + tableBox.max.z) / 2;
      for (const [cz, col] of [
        [0.12, 0x8a3a2a],
        [0.78, 0x2a4a6a],
      ] as const) {
        const cush = new Mesh(
          rbox(0.12, 0.42, 0.42, 0.05),
          new MeshStandardMaterial({ color: col, roughness: 1 }),
        );
        cush.position.set(XL + 0.6, 0.62, cz);
        cush.rotation.z = 0.15;
        add(cush);
      }
      const tbooks: [number, number, number][] = [
        [0.04, 0.2, 0x2a4a6a],
        [0.03, 0.18, 0x7a3a2a],
      ];
      let ty = ctop;
      tbooks.forEach(([th2, tw2, col], i) => {
        const tbk = new Mesh(
          rbox(tw2, th2, 0.14, 0.004),
          new MeshStandardMaterial({ color: col, roughness: 0.7 }),
        );
        tbk.position.set(tcx, ty + th2 / 2, tcz - 0.26 + i * 0.01);
        tbk.rotation.y = 0.2 * i;
        add(tbk);
        ty += th2;
      });
      const candle = new Mesh(
        new CylinderGeometry(0.03, 0.03, 0.08, 16),
        new MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.7 }),
      );
      candle.position.set(tcx, ctop + 0.04, tcz);
      add(candle);
      const flame = new Mesh(
        new SphereGeometry(0.0065, 8, 8),
        new MeshBasicMaterial({ color: 0xdcae6c, toneMapped: false }),
      );
      flame.position.set(tcx, ctop + 0.09, tcz);
      room.add(flame);
      const candleLight = new PointLight(0xffb060, 0.3, 1.6, 2);
      candleLight.position.set(tcx, ctop + 0.16, tcz);

      // the chair: only its head shows at the bottom right
      put(chair, {
        h: 0.98,
        x: 1.05,
        y: 0,
        z: tb.max.z + 0.2,
        ry: Math.PI + 0.3,
      });
      modelsReady = true;
      arrange();
      // nothing moves any more: stop recomputing every object's matrix per frame
      scene.updateMatrixWorld(true);
      scene.matrixWorldAutoUpdate = false;
      // wait for the last textures (but never for ever), then do all the
      // one-off work now rather than during the visitor's first scroll
      await Promise.race([
        allLoaded,
        new Promise((done) => setTimeout(done, 8000)),
      ]);
      if (disposed) return;
      await warmUp();
      if (disposed) return;
      warmed = true;
      callbacks.current.onProgress?.(1);
      // two frames later the first full picture is on screen: reveal it
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!disposed) callbacks.current.onReady?.();
        }),
      );
    })().catch((e) => {
      console.error("room models failed", e);
      if (!disposed) callbacks.current.onError?.();
    });

    /**
     * Compiles the shaders, sends the textures to the graphics card and draws
     * the whole camera path once, so nothing stalls later.
     */
    async function warmUp() {
      try {
        await renderer.compileAsync(scene, camera);
      } catch {
        /* the first frames compile what is left */
      }
      if (disposed) return;
      scene.traverse((o) => {
        const m = (o as Mesh).material as Material | Material[] | undefined;
        (Array.isArray(m) ? m : m ? [m] : []).forEach((mat) => {
          Object.values(mat).forEach((v) => {
            if ((v as Texture | null)?.isTexture)
              renderer.initTexture(v as Texture);
          });
        });
      });
      const wide = shots(W / H);
      const near = portrait ? portraitNear(W / H) : wide.near;
      const far = portrait ? portraitFar(W / H) : wide.far;
      for (const shot of [near, far]) {
        camera.fov = shot.fov;
        camera.updateProjectionMatrix();
        camera.position.copy(shot.pos);
        camera.lookAt(shot.look);
        renderer.shadowMap.needsUpdate = true;
        renderer.render(scene, camera);
        await new Promise((done) => requestAnimationFrame(done));
        if (disposed) return;
      }
    }

    // ── loop ────────────────────────────────────────────────────────────
    const mouse = new Vector2();
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      mouse.set(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        ((e.clientY - r.top) / r.height) * 2 - 1,
      );
    };
    if (drift)
      window.addEventListener("pointermove", onMove, { passive: true });

    // render on demand: only when the camera, the pointer drift, the screen
    // text or the size changed (an idle room costs the GPU nothing)
    let dirty = 6;
    let still = 0; // seconds since the camera last moved
    redraw = () => {
      shadowTicks = 3;
      dirty = 3;
    };
    const ro = new ResizeObserver(() => {
      W = el.clientWidth;
      H = el.clientHeight;
      if (!W || !H) return;
      renderer.setSize(W, H);
      camera.aspect = W / H;
      camera.updateProjectionMatrix();
      if (isPortrait(W / H) !== portrait) {
        portrait = !portrait;
        arrange();
        lastKey = -1; // the screen text has its own layout per arrangement
        shadowTicks = 3;
      }
      dirty = 3;
    });
    ro.observe(el);
    let visible = true;
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) dirty = 3;
    });
    io.observe(el);

    const pos = new Vector3();
    const look = new Vector3();
    const dr = new Vector2();
    let drX = 0;
    let drY = 0;
    let cur = 0; // smoothed scroll progress: the camera glides, wheel steps never jerk
    let raf = 0;
    let t0 = performance.now();
    let last = t0;
    let lastKey = -1;
    let lastRender = 0;
    const samples: number[] = [];
    /** switch the drawing buffer's density (it must be redrawn afterwards) */
    const density = (next: number) => {
      if (next === shown) return;
      shown = next;
      renderer.setPixelRatio(shown);
      dirty = Math.max(dirty, 2);
    };
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!visible || !warmed) return;
      // the screen starts typing when the visitor can see it
      if (bootStore.covering()) t0 = now;
      const t = (now - t0) / 1000;

      // glide towards the scroll position (about a tenth of a second behind)
      const target = clamp01(rig.current?.p ?? 0);
      const prev = cur;
      cur += (target - cur) * (1 - Math.exp(-dt * 7));
      if (Math.abs(target - cur) < 0.0003) cur = target;
      const moving = cur !== prev;

      dr.lerp(drift ? mouse : ZERO, 1 - Math.exp(-dt * 3));
      const driftMoved = Math.abs(dr.x - drX) + Math.abs(dr.y - drY) > 0.0002;
      drX = dr.x;
      drY = dr.y;

      // the CRT: redraw only when a letter is typed or the cursor blinks
      if (drawScreen) {
        const typed = Math.min(
          tagline.length,
          Math.floor(Math.max(0, t - 0.4) * 70),
        );
        const key = typed * 2 + (Math.floor(t * 2) % 2);
        if (key !== lastKey) {
          lastKey = key;
          drawScreen(t);
          dirty = Math.max(dirty, 1);
        }
      }
      if (moving || driftMoved || !modelsReady || shadowTicks > 0)
        dirty = Math.max(dirty, 1);
      // lighter while the camera moves, sharp again once it has settled
      still = moving ? 0 : still + dt;
      if (moving) density(pr);
      else if (still > 0.18) density(sharpPr);
      if (dirty <= 0) return;
      dirty--;

      const wide = shots(W / H);
      const far = portrait ? portraitFar(W / H) : wide.far;
      const near = portrait ? portraitNear(W / H) : wide.near;
      const p = ease(cur);
      pos.lerpVectors(far.pos, near.pos, p);
      look.lerpVectors(far.look, near.look, p);
      const fov = lerp(far.fov, near.fov, p);
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.position.set(pos.x + dr.x * 0.04, pos.y - dr.y * 0.025, pos.z);
      camera.lookAt(look);

      // shadows are baked once the models are in place
      if (!modelsReady || shadowTicks > 0) {
        renderer.shadowMap.needsUpdate = true;
        if (modelsReady) shadowTicks--;
      }
      renderer.render(scene, camera);

      // adapt the resolution while the camera moves: keep it above ~50 fps
      if (moving) {
        samples.push(now - lastRender);
        if (samples.length >= 12) {
          const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
          samples.length = 0;
          let next = pr;
          // step down quickly when frames miss ~25 fps, creep back up only when
          // there is plenty of headroom (the gap between the two stops flapping)
          if (avg > 42 && pr > minPr) next = Math.max(minPr, pr - 0.2);
          else if (avg < 26 && pr < maxPr) next = Math.min(maxPr, pr + 0.1);
          if (next !== pr) {
            pr = next;
            density(pr);
          }
        }
      } else samples.length = 0;
      lastRender = now;
    };
    raf = requestAnimationFrame(frame);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mt = m.material as Material | Material[] | undefined;
        (Array.isArray(mt) ? mt : mt ? [mt] : []).forEach((x) => x.dispose());
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [drift, tagline, rig]);

  return <div ref={host} className="h-full w-full" />;
}
