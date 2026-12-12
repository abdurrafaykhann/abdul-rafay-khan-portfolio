/**
 * What each project looks like in the galaxy: a planet of some kind or a star,
 * with its own size, colours, rings and spin. Pure and deterministic (everything
 * comes from the project's id), so a project keeps its look on every visit and
 * the choices can be tested without a GPU.
 */
import { hash01 } from "./positions";

export type BodyKind = "gas" | "terra" | "lava" | "ice" | "desert" | "star";

export const KIND_INDEX: Record<BodyKind, number> = {
  gas: 0,
  terra: 1,
  lava: 2,
  ice: 3,
  desert: 4,
  star: 5,
};

export type Body = {
  kind: BodyKind;
  /** world radius */
  radius: number;
  /** 0..1, feeds the noise so no two surfaces match */
  seed: number;
  rings: boolean;
  ringTilt: number;
  /** axial spin, radians per second */
  spin: number;
  /** surface colours (hex) */
  c1: string;
  c2: string;
  c3: string;
  /** atmosphere / corona colour (hex) */
  glow: string;
};

// ── small colour helpers ────────────────────────────────────────────────────

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function hexToHsl(hex: string): [number, number, number] {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(hex.trim());
  const [r, g, b] = m
    ? [1, 2, 3].map((i) => parseInt(m[i], 16) / 255)
    : [0.46, 0.13, 0.69];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r
      ? (g - b) / d + (g < b ? 6 : 0)
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return [h / 6, s, l];
}

export function hslToHex(h: number, s: number, l: number): string {
  const hh = ((h % 1) + 1) % 1;
  const ss = clamp01(s);
  const ll = clamp01(l);
  const f = (n: number) => {
    const k = (n + hh * 12) % 12;
    const a = ss * Math.min(ll, 1 - ll);
    const v = ll - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/** colour with its hue turned, then saturation and lightness replaced */
const tone = (base: string, dh: number, s: number, l: number) => {
  const [h] = hexToHsl(base);
  return hslToHex(h + dh, s, l);
};

// ── the choices ─────────────────────────────────────────────────────────────

/** weights: gas giants and ocean worlds are common, stars are rarer */
const KIND_TABLE: [BodyKind, number][] = [
  ["gas", 0.26],
  ["terra", 0.2],
  ["lava", 0.12],
  ["ice", 0.12],
  ["desert", 0.12],
  ["star", 0.18],
];

export function kindFor(id: string): BodyKind {
  const u = hash01(id, 101);
  let acc = 0;
  for (const [kind, w] of KIND_TABLE) {
    acc += w;
    if (u < acc) return kind;
  }
  return "gas";
}

/**
 * The body for a project. `base` is its category colour: it tints the surface
 * and the glow, so a category still reads as a family, while the kind, hue
 * shift, size and rings make every project distinct.
 */
export function bodyFor(id: string, base: string): Body {
  const kind = kindFor(id);
  const shift = (hash01(id, 7) - 0.5) * 0.14; // hue wander within the family
  const seed = hash01(id, 3);
  const big = 1.45 + hash01(id, 5) * 0.55;
  let c1: string;
  let c2: string;
  let c3: string;
  let glow: string;
  switch (kind) {
    case "gas":
      c1 = tone(base, shift, 0.62, 0.62);
      c2 = tone(base, shift + 0.05, 0.58, 0.36);
      c3 = tone(base, shift - 0.04, 0.5, 0.84);
      glow = tone(base, shift, 0.7, 0.7);
      break;
    case "terra":
      c1 = tone(base, 0.32 + shift, 0.45, 0.34); // land
      c2 = tone(base, shift, 0.7, 0.34); // sea
      c3 = tone(base, 0.12 + shift, 0.4, 0.62); // highlands
      glow = tone(base, shift, 0.75, 0.72);
      break;
    case "lava":
      c1 = tone("#BE4C00", shift * 0.5, 0.95, 0.55); // glowing cracks
      c2 = tone(base, shift, 0.25, 0.1); // crust
      c3 = tone("#BE4C00", shift * 0.5 + 0.02, 0.9, 0.7);
      glow = tone("#BE4C00", shift * 0.4, 0.95, 0.55);
      break;
    case "ice":
      c1 = tone(base, shift, 0.3, 0.86);
      c2 = tone(base, shift + 0.06, 0.55, 0.62);
      c3 = tone(base, shift - 0.04, 0.4, 0.95);
      glow = tone(base, shift, 0.6, 0.78);
      break;
    case "desert":
      c1 = hslToHex(0.07 + shift * 0.5, 0.62, 0.5);
      c2 = hslToHex(0.045 + shift * 0.5, 0.6, 0.3);
      c3 = hslToHex(0.11 + shift * 0.5, 0.55, 0.72);
      glow = tone(base, shift, 0.55, 0.6);
      break;
    default: // star
      c1 = tone(base, shift * 0.5, 0.75, 0.82); // hot core (not pure white)
      c2 = tone(base, shift * 0.6, 0.95, 0.58); // cooler rim
      c3 = tone(base, shift * 0.6, 0.9, 0.4); // spots
      glow = tone(base, shift * 0.6, 0.9, 0.62);
  }
  const star = kind === "star";
  return {
    kind,
    radius: star ? big * 0.9 : big,
    seed,
    rings:
      kind === "gas"
        ? hash01(id, 11) < 0.7
        : kind === "desert" && hash01(id, 11) < 0.25,
    ringTilt: 0.25 + hash01(id, 13) * 0.5,
    spin: (hash01(id, 17) < 0.5 ? -1 : 1) * (0.05 + hash01(id, 19) * 0.12),
    c1,
    c2,
    c3,
    glow,
  };
}

// ── layout ──────────────────────────────────────────────────────────────────

export type Placed = { x: number; y: number; z: number };

/**
 * Lay the projects out in the galaxy. The stored positions (which cluster by
 * category and similarity, on a sphere) are turned into positions on the disk:
 * the direction around the galaxy follows the stored position, and the
 * distance from the centre follows its height, so a category stays a family
 * but nothing piles up at the core or at the poles. Then bodies are pushed
 * apart until each has room.
 */
export function layoutInDisk(
  points: Placed[],
  radii: number[],
  { inner = 6.5, outer = 15, gap = 2.6, stretchX = 1.35, squashZ = 0.72 } = {},
): Placed[] {
  const maxY = Math.max(1, ...points.map((q) => Math.abs(q.y)));
  const p = points.map((q, i) => {
    const flat = Math.hypot(q.x, q.z);
    // at the poles the direction is undefined: use a stable spread instead
    const angle = flat > 0.6 ? Math.atan2(q.z, q.x) : i * 2.399963;
    const t = 0.5 + 0.5 * (q.y / maxY);
    const r = inner + (outer - inner) * t;
    return {
      x: Math.cos(angle) * r * stretchX,
      y: (q.y / maxY) * 3.2 + (hash01(`${i}`, 77) - 0.5) * 2.4,
      z: Math.sin(angle) * r * squashZ,
    };
  });
  for (let iter = 0; iter < 120; iter++) {
    let moved = false;
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const min = radii[i] + radii[j] + gap;
        let dx = p[j].x - p[i].x;
        let dy = (p[j].y - p[i].y) * 0.6;
        let dz = p[j].z - p[i].z;
        let d = Math.hypot(dx, dy, dz);
        if (d >= min) continue;
        if (d < 1e-6) {
          dx = Math.cos(i * 2.4);
          dz = Math.sin(i * 2.4);
          dy = 0;
          d = 1;
        }
        const push = (min - d) / 2 / d;
        p[i].x -= dx * push;
        p[i].y -= (dy / 0.6) * push * 0.5;
        p[i].z -= dz * push;
        p[j].x += dx * push;
        p[j].y += (dy / 0.6) * push * 0.5;
        p[j].z += dz * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return p.map((q) => ({
    x: Math.round(q.x * 1000) / 1000,
    y: Math.round(q.y * 1000) / 1000,
    z: Math.round(q.z * 1000) / 1000,
  }));
}
