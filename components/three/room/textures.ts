import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

/** Small canvas-drawn textures for the room (posters, pegboard, facades…). */

export function canvasTex(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb = true,
) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new CanvasTexture(cv);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** deterministic random, so the room looks the same on every visit */
export function rng(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

/** warm-white script neon: crisp tubes, a faint halo, never clipped */
export function neonTexture(text: string) {
  return canvasTex(1200, 380, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const family =
      "'Segoe Script','Brush Script MT','Lucida Handwriting',cursive";
    // shrink the font until the text (plus the halo and italic overhang) fits
    let size = 150;
    c.font = `italic 700 ${size}px ${family}`;
    const maxW = w - 160;
    while (c.measureText(text).width > maxW && size > 40) {
      size -= 4;
      c.font = `italic 700 ${size}px ${family}`;
    }
    c.lineJoin = "round";
    c.lineCap = "round";
    const pass = (lw: number, col: string, blur: number, glow: string) => {
      c.shadowColor = glow;
      c.shadowBlur = blur;
      c.lineWidth = lw;
      c.strokeStyle = col;
      c.strokeText(text, w / 2 - 14, h / 2 + 6);
    };
    pass(13, "rgba(214,120,225,0.14)", 18, "rgba(182,0,168,0.55)");
    pass(7, "rgba(255,228,196,0.75)", 5, "rgba(255,205,150,0.45)");
    pass(4, "#fffaf0", 0, "rgba(0,0,0,0)");
  });
}

export function pegboardTexture() {
  return canvasTex(512, 340, (c, w, h) => {
    c.fillStyle = "#3b4558";
    c.fillRect(0, 0, w, h);
    for (let y = 12; y < h; y += 24) {
      for (let x = 12; x < w; x += 24) {
        c.fillStyle = "#12161f";
        c.beginPath();
        c.arc(x, y, 4.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "rgba(255,255,255,0.10)";
        c.beginPath();
        c.arc(x + 0.8, y + 1.4, 4.2, 0.2, Math.PI - 0.2);
        c.fill();
      }
    }
  });
}

export function posterTexture(kind: 0 | 1 | 2) {
  return canvasTex(300, 420, (c, w, h) => {
    if (kind === 0) {
      c.fillStyle = "#0f1c3d";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#f1b24a";
      c.lineWidth = 2;
      for (let r = 40; r < 150; r += 28) {
        c.beginPath();
        c.ellipse(w / 2, 200, r, r * 0.45, -0.4, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = "#f1b24a";
      c.beginPath();
      c.arc(w / 2, 200, 16, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#f7ecd8";
      c.font = "900 54px Impact, 'Arial Black', sans-serif";
      c.textAlign = "left";
      c.fillText("ORBIT", 22, 70);
      c.font = "600 17px 'Arial', sans-serif";
      c.fillText("NEURAL NETWORKS · 2026", 22, 390);
    } else if (kind === 1) {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, "#e86a3a");
      g.addColorStop(1, "#7b2a5a");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.fillStyle = "rgba(255,240,220,0.95)";
      c.font = "900 78px Impact, 'Arial Black', sans-serif";
      c.textAlign = "left";
      c.fillText("DEEP", 24, 130);
      c.fillText("LEARN", 24, 215);
      c.fillRect(24, 250, 90, 8);
      c.font = "600 18px 'Arial', sans-serif";
      c.fillText("MODELS THAT SEE", 24, 300);
    } else {
      c.fillStyle = "#e8e2d2";
      c.fillRect(0, 0, w, h);
      c.strokeStyle = "#1a1a1a";
      c.lineWidth = 2;
      c.strokeRect(24, 24, w - 48, h - 48);
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(24, 70 + i * 40);
        c.lineTo(w - 24, 70 + i * 40);
        c.stroke();
      }
      c.fillStyle = "#c8312b";
      c.beginPath();
      c.arc(w / 2, 210, 54, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#1a1a1a";
      c.beginPath();
      c.arc(w / 2, 210, 22, 0, Math.PI * 2);
      c.fill();
      c.font = "900 30px Impact, 'Arial Black', sans-serif";
      c.textAlign = "center";
      c.fillText("COMPUTER VISION", w / 2, 360);
    }
  });
}

export function noteTexture(text: string, color: string) {
  return canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(0,0,0,0.08)";
    c.fillRect(0, h - 18, w, 18);
    c.fillStyle = "#2a2a2a";
    c.font = "italic 26px 'Segoe Script','Brush Script MT',cursive";
    c.textAlign = "left";
    text.split("\n").forEach((l, i) => c.fillText(l, 12, 42 + i * 30));
  });
}

export function panelTexture() {
  return canvasTex(400, 260, (c, w, h) => {
    c.fillStyle = "#0a0f14";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#7fe3ff";
    c.font = "600 22px 'Courier New', monospace";
    c.fillText("EXPLORATION  04/08", 18, 36);
    c.strokeStyle = "#2b4a5a";
    c.strokeRect(18, 52, w - 36, 120);
    const r = rng(11);
    for (let i = 0; i < 24; i++) {
      c.fillStyle = `rgba(127,227,255,${0.15 + r() * 0.6})`;
      c.fillRect(26 + i * 15, 164 - r() * 100, 9, 8 + r() * 100);
    }
    c.fillStyle = "#ffb45a";
    c.fillText("ML · CV · AGENTS", 18, 218);
    c.fillStyle = "#7fe3ff";
    c.fillRect(18, 232, 150, 6);
  });
}

export function keyboardTexture() {
  return canvasTex(512, 180, (c, w, h) => {
    c.fillStyle = "#cfc6b4";
    c.fillRect(0, 0, w, h);
    const rows = [14, 14, 13, 12, 8];
    rows.forEach((n, r) => {
      const kw = (w - 24) / 15;
      for (let i = 0; i < n; i++) {
        const x = 12 + i * kw + (r === 2 ? 8 : r === 3 ? 14 : 0);
        c.fillStyle = "#ece6d6";
        c.fillRect(
          x + 1.5,
          12 + r * 31,
          r === 4 && i === 3 ? kw * 5 : kw - 3,
          26,
        );
        c.fillStyle = "rgba(0,0,0,0.18)";
        c.fillRect(
          x + 1.5,
          12 + r * 31 + 22,
          r === 4 && i === 3 ? kw * 5 : kw - 3,
          4,
        );
      }
    });
  });
}

export function speakerTexture() {
  return canvasTex(128, 192, (c, w, h) => {
    c.fillStyle = "#1c1f25";
    c.fillRect(0, 0, w, h);
    for (const [y, r] of [
      [54, 34],
      [132, 40],
    ]) {
      c.fillStyle = "#0b0c10";
      c.beginPath();
      c.arc(w / 2, y, r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "#3a3f4a";
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = "#2a2e37";
      c.beginPath();
      c.arc(w / 2, y, r * 0.35, 0, Math.PI * 2);
      c.fill();
    }
  });
}

export function bookTexture(color: string, title: string) {
  return canvasTex(256, 64, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(255,255,255,0.8)";
    c.fillRect(0, 10, w, 3);
    c.fillRect(0, h - 13, w, 3);
    c.fillStyle = "rgba(255,255,255,0.9)";
    c.font = "700 22px Georgia, serif";
    c.textBaseline = "middle";
    c.fillText(title, 14, h / 2);
  });
}

export function blobTexture() {
  return canvasTex(
    128,
    128,
    (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(0,0,0,0.65)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    },
    false,
  );
}

/** a window-lit building facade: `map` (dark wall) and `lights` (emissive) */
export function facade(seed: number, tint: string) {
  const r = rng(seed);
  const W = 256;
  const H = 512;
  const cols = 8;
  const rows = 26;
  const base = canvasTex(W, H, (c) => {
    c.fillStyle = tint;
    c.fillRect(0, 0, W, H);
    // vertical piers and floor slabs give the facade some structure
    c.fillStyle = "rgba(255,255,255,0.05)";
    for (let i = 0; i <= cols; i++) c.fillRect((i * W) / cols - 1, 0, 3, H);
    c.fillStyle = "rgba(0,0,0,0.25)";
    for (let j = 0; j <= rows; j++) c.fillRect(0, (j * H) / rows - 1, W, 3);
  });
  const lights = canvasTex(W, H, (c) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, W, H);
    const cw = W / cols;
    const rh = H / rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const v = r();
        if (v > 0.62) {
          const hue = r();
          c.fillStyle =
            hue > 0.88 ? "#8fd8ff" : hue > 0.45 ? "#ffd9a0" : "#ffb86b";
          c.globalAlpha = 0.45 + r() * 0.55;
          c.fillRect(i * cw + 4, j * rh + 4, cw - 8, rh - 8);
          c.globalAlpha = 1;
        }
      }
    }
  });
  for (const t of [base, lights]) {
    t.wrapS = t.wrapT = RepeatWrapping;
  }
  return { base, lights };
}

export function skyTexture() {
  return canvasTex(8, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#03050d");
    g.addColorStop(0.7, "#101a38");
    g.addColorStop(1, "#27355f");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

export function reflectionTexture() {
  return canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0.3, "rgba(255,255,255,0)");
    g.addColorStop(0.42, "rgba(190,215,255,0.5)");
    g.addColorStop(0.5, "rgba(255,255,255,0)");
    g.addColorStop(0.62, "rgba(190,215,255,0.3)");
    g.addColorStop(0.7, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
}

/**
 * Warm brown embossed wallpaper: a lattice of rotated square panels, like the
 * reference. Tileable. Returns the colour map and a matching bump map.
 */
export function wallpaperTextures() {
  const SIZE = 512;
  const CELLS = 8;
  const cell = SIZE / CELLS;
  const paint = (c: CanvasRenderingContext2D, bump: boolean) => {
    const r0 = rng(5);
    const tones: number[] = [];
    for (let i = 0; i < CELLS * CELLS * 2; i++) tones.push(r0());
    c.fillStyle = bump ? "#808080" : "#2d3139";
    c.fillRect(0, 0, SIZE, SIZE);
    // diamonds on a rotated grid; wrap around the tile edges so it tiles
    for (let j = -1; j <= CELLS; j++) {
      for (let i = -1; i <= CELLS; i++) {
        for (const half of [0, 1]) {
          const cx = (i + (half ? 0.5 : 0)) * cell;
          const cy = (j + (half ? 0.5 : 0)) * cell;
          const idx =
            (((j % CELLS) + CELLS) % CELLS) * CELLS +
            (((i % CELLS) + CELLS) % CELLS) +
            half * CELLS * CELLS;
          const tone = tones[idx];
          const s = cell * 0.36;
          c.save();
          c.translate(cx, cy);
          c.rotate(Math.PI / 4);
          if (bump) {
            c.fillStyle = `rgb(${138 + tone * 22},${138 + tone * 22},${138 + tone * 22})`;
            c.fillRect(-s, -s, s * 2, s * 2);
          } else {
            const g = c.createLinearGradient(-s, -s, s, s);
            const a = 88 + tone * 14;
            g.addColorStop(0, `rgb(${a * 0.9},${a * 0.97},${a * 1.12})`);
            g.addColorStop(1, `rgb(${a * 0.72},${a * 0.8},${a * 0.95})`);
            c.fillStyle = g;
            c.fillRect(-s, -s, s * 2, s * 2);
            c.strokeStyle = "rgba(225,230,240,0.07)";
            c.lineWidth = 1.5;
            c.beginPath();
            c.moveTo(-s, s);
            c.lineTo(-s, -s);
            c.lineTo(s, -s);
            c.stroke();
            c.strokeStyle = "rgba(0,0,0,0.16)";
            c.beginPath();
            c.moveTo(s, -s);
            c.lineTo(s, s);
            c.lineTo(-s, s);
            c.stroke();
          }
          c.restore();
        }
      }
    }
    // fine vertical streaks, like worn paper
    const r1 = rng(9);
    for (let k = 0; k < 220; k++) {
      c.fillStyle = bump
        ? `rgba(${r1() > 0.5 ? 255 : 0},${r1() > 0.5 ? 255 : 0},0,0.03)`
        : `rgba(${r1() > 0.5 ? 255 : 0},${r1() > 0.5 ? 255 : 0},${r1() > 0.5 ? 255 : 0},0.03)`;
      c.fillRect(r1() * SIZE, 0, 1 + r1() * 2, SIZE);
    }
  };
  const map = canvasTex(SIZE, SIZE, (c) => paint(c, false));
  const bump = canvasTex(SIZE, SIZE, (c) => paint(c, true), false);
  for (const t of [map, bump]) t.wrapS = t.wrapT = RepeatWrapping;
  return { map, bump };
}

/** a woven rug: muted warm field with a patterned border */
export function rugTexture() {
  return canvasTex(512, 384, (c, w, h) => {
    c.fillStyle = "#4a2c20";
    c.fillRect(0, 0, w, h);
    const r = rng(31);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = `rgba(${r() > 0.5 ? 255 : 0},${r() > 0.5 ? 170 : 40},90,0.045)`;
      c.fillRect(r() * w, r() * h, 2 + r() * 8, 1.5);
    }
    // border bands
    c.strokeStyle = "#c9a36a";
    c.lineWidth = 5;
    c.strokeRect(18, 18, w - 36, h - 36);
    c.strokeStyle = "#8a4a32";
    c.lineWidth = 12;
    c.strokeRect(34, 34, w - 68, h - 68);
    // a row of diamonds along the border, and one big central diamond
    c.fillStyle = "#c9a36a";
    for (let x = 60; x < w - 50; x += 36) {
      for (const y of [26, h - 26]) {
        c.beginPath();
        c.moveTo(x, y - 7);
        c.lineTo(x + 7, y);
        c.lineTo(x, y + 7);
        c.lineTo(x - 7, y);
        c.fill();
      }
    }
    c.strokeStyle = "rgba(201,163,106,0.6)";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(w / 2, 80);
    c.lineTo(w / 2 + 120, h / 2);
    c.lineTo(w / 2, h - 80);
    c.lineTo(w / 2 - 120, h / 2);
    c.closePath();
    c.stroke();
  });
}
