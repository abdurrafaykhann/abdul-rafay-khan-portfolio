/** Pictures for the card's art window: a project's own image, or a generated one. */

/** the art window is about 1.415 : 1 */
const W = 640;
const H = 452;

function seeded(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++)
    h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  let s = h >>> 0 || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

function initials(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  return (
    words.length > 1 ? words[0][0] + words[1][0] : title.slice(0, 2)
  ).toUpperCase();
}

/** a dusk-lit constellation in the project's colour, with its initials */
export function generateArt(title: string, color: string): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const c = cv.getContext("2d")!;
  const rnd = seeded(title);

  const bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b0714");
  bg.addColorStop(0.6, "#16102a");
  bg.addColorStop(1, "#05070d");
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);

  // a soft glow in the category colour
  const gx = W * (0.3 + rnd() * 0.4);
  const gy = H * (0.35 + rnd() * 0.3);
  const glow = c.createRadialGradient(gx, gy, 10, gx, gy, W * 0.7);
  glow.addColorStop(0, color + "cc");
  glow.addColorStop(0.5, color + "44");
  glow.addColorStop(1, color + "00");
  c.fillStyle = glow;
  c.fillRect(0, 0, W, H);

  // faint grid
  c.strokeStyle = "rgba(215,226,234,0.07)";
  c.lineWidth = 1;
  for (let x = 0; x < W; x += 40) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, H);
    c.stroke();
  }
  for (let y = 0; y < H; y += 40) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
  }

  // the constellation: nodes joined to their nearest neighbours
  const nodes = Array.from({ length: 16 }, () => ({
    x: 40 + rnd() * (W - 80),
    y: 30 + rnd() * (H - 60),
    r: 2 + rnd() * 4.5,
  }));
  c.strokeStyle = "rgba(235,240,255,0.38)";
  c.lineWidth = 1.4;
  nodes.forEach((n, i) => {
    nodes
      .map((m, j) => ({ j, d: (m.x - n.x) ** 2 + (m.y - n.y) ** 2 }))
      .filter((o) => o.j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2)
      .forEach(({ j }) => {
        c.beginPath();
        c.moveTo(n.x, n.y);
        c.lineTo(nodes[j].x, nodes[j].y);
        c.stroke();
      });
  });
  nodes.forEach((n) => {
    c.fillStyle = "rgba(255,250,235,0.95)";
    c.beginPath();
    c.arc(n.x, n.y, n.r, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = color + "55";
    c.beginPath();
    c.arc(n.x, n.y, n.r * 3.2, 0, Math.PI * 2);
    c.fill();
  });

  // the initials, big and see-through
  c.font = "900 250px 'Chakra Petch', Impact, 'Arial Black', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillStyle = "rgba(255,255,255,0.13)";
  c.fillText(initials(title), W / 2, H / 2 + 14);
  c.strokeStyle = "rgba(255,255,255,0.28)";
  c.lineWidth = 3;
  c.strokeText(initials(title), W / 2, H / 2 + 14);
  return cv;
}

/** loads a picture so WebGL may use it (needs CORS headers on other origins) */
export function loadArt(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}
