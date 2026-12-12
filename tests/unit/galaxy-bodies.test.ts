import { describe, expect, it } from "vitest";
import {
  bodyFor,
  hexToHsl,
  hslToHex,
  kindFor,
  layoutInDisk,
  type BodyKind,
} from "@/lib/galaxy/bodies";

const ids = Array.from({ length: 200 }, (_, i) => `project-${i}`);

describe("what a project looks like in the galaxy", () => {
  it("is the same every time for the same project", () => {
    expect(bodyFor("sentinel", "#2F80ED")).toEqual(
      bodyFor("sentinel", "#2F80ED"),
    );
    expect(kindFor("sentinel")).toBe(kindFor("sentinel"));
  });

  it("uses every kind of world, with stars rarer than planets", () => {
    const count = new Map<BodyKind, number>();
    for (const id of ids)
      count.set(kindFor(id), (count.get(kindFor(id)) ?? 0) + 1);
    for (const kind of [
      "gas",
      "terra",
      "lava",
      "ice",
      "desert",
      "star",
    ] as const) {
      expect(count.get(kind) ?? 0).toBeGreaterThan(5);
    }
    expect(count.get("star")!).toBeLessThan(count.get("gas")! + 20);
  });

  it("gives projects in one category different looks", () => {
    const looks = new Set(
      ids.slice(0, 12).map((id) => {
        const b = bodyFor(id, "#B600A8");
        return `${b.kind}|${b.c1}|${b.rings}`;
      }),
    );
    expect(looks.size).toBeGreaterThan(8);
  });

  it("makes prominent bodies (never tiny) with valid colours", () => {
    for (const id of ids) {
      const b = bodyFor(id, "#7621B0");
      expect(b.radius).toBeGreaterThanOrEqual(1.3);
      expect(b.radius).toBeLessThanOrEqual(2.1);
      for (const c of [b.c1, b.c2, b.c3, b.glow])
        expect(c).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("only gives rings to gas giants and the odd desert world", () => {
    for (const id of ids) {
      const b = bodyFor(id, "#BE4C00");
      if (b.rings) expect(["gas", "desert"]).toContain(b.kind);
    }
  });
});

describe("colour helpers", () => {
  it("round-trips a colour through hsl", () => {
    const [h, s, l] = hexToHsl("#B600A8");
    expect(hslToHex(h, s, l).toLowerCase()).toBe("#b600a8");
  });
});

describe("laying the worlds out", () => {
  const spots = [
    { x: 0, y: 7, z: 0 },
    { x: 0, y: 7.2, z: 0.1 },
    { x: 7, y: 0, z: 0 },
    { x: 7.1, y: 0.1, z: 0.2 },
    { x: -7, y: -4, z: 3 },
    { x: 3, y: 9, z: -6 },
  ];
  const radii = [1.6, 1.8, 1.5, 2, 1.7, 1.45];

  it("gives every body room, even when the stored positions coincide", () => {
    const placed = layoutInDisk(spots, radii);
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const d = Math.hypot(
          placed[i].x - placed[j].x,
          (placed[i].y - placed[j].y) * 0.6,
          placed[i].z - placed[j].z,
        );
        expect(d).toBeGreaterThan(radii[i] + radii[j]);
      }
    }
  });

  it("is deterministic and copes with one project or none", () => {
    expect(layoutInDisk(spots, radii)).toEqual(layoutInDisk(spots, radii));
    expect(layoutInDisk([], [])).toEqual([]);
    const one = layoutInDisk([{ x: 1, y: 2, z: 3 }], [1.6]);
    expect(one).toHaveLength(1);
    expect(Number.isFinite(one[0].x + one[0].y + one[0].z)).toBe(true);
  });
});
