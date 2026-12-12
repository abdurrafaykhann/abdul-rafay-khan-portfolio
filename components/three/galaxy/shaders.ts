/** GLSL for the galaxy: star points, planets and stars, rings. */

// ── particles (the disk, the bulge, the backdrop, the dust) ────────────────
export const POINTS_VERT = /* glsl */ `
attribute vec3 aColor;
attribute float aSize;
attribute float aSeed;
uniform float uTime;
uniform float uScale;
uniform float uTwinkle;
varying vec3 vColor;
varying float vAlpha;
void main(){
  vColor = aColor;
  float tw = 1.0 - uTwinkle * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 2.2) + aSeed * 40.0)) * 0.55;
  vAlpha = tw;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uScale * (240.0 / -mv.z), 0.0, 64.0);
}`;

export const POINTS_FRAG = /* glsl */ `
precision highp float;
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;
void main(){
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = pow(clamp(1.0 - d, 0.0, 1.0), 1.7);
  gl_FragColor = vec4(vColor, a * vAlpha * uOpacity);
}`;

// ── planets and stars ───────────────────────────────────────────────────────
export const BODY_VERT = /* glsl */ `
varying vec3 vPos;
varying vec3 vWN;
varying vec3 vWP;
void main(){
  vPos = position;
  vWN = normalize(mat3(modelMatrix) * normal);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const BODY_FRAG = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vWN;
varying vec3 vWP;
uniform float uKind, uSeed, uTime, uHover;
uniform vec3 uC1, uC2, uC3, uGlow, uSun;

float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * n3(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }

void main(){
  vec3 p = normalize(vPos);
  vec3 N = normalize(vWN);
  vec3 V = normalize(cameraPosition - vWP);
  float s = uSeed * 17.0;
  float ndv = clamp(dot(N, V), 0.0, 1.0);

  // stars are pure light
  if (uKind > 4.5) {
    float g = fbm(p * 6.0 + vec3(0.0, uTime * 0.05, s));
    float g2 = fbm(p * 14.0 - vec3(uTime * 0.08, 0.0, s));
    vec3 surf = mix(uC2, uC1, smoothstep(0.2, 0.8, g * 0.7 + g2 * 0.5));
    surf = mix(surf, uC3, smoothstep(0.62, 0.7, fbm(p * 3.0 + s * 5.0)) * 0.65);
    float limb = pow(ndv, 0.45);
    vec3 c = surf * (0.7 + 0.7 * limb) * 0.95 + uGlow * pow(1.0 - ndv, 2.5) * 0.5 + uHover * 0.12;
    gl_FragColor = vec4(c, 1.0);
    return;
  }

  vec3 col = vec3(0.5);
  vec3 emis = vec3(0.0);
  float spec = 0.0;

  if (uKind < 0.5) {                      // gas giant: banded, with a storm
    float lat = p.y;
    float warp = fbm(p * vec3(1.2, 3.5, 1.2) + s) * 0.8;
    float bands = sin((lat * 7.0 + warp * 2.2) * 3.14159 * (1.0 + uSeed));
    float fine = fbm(vec3(p.x * 2.0, lat * 16.0, p.z * 2.0) + s * 1.3);
    col = mix(uC1, uC2, smoothstep(-0.7, 0.7, bands));
    col = mix(col, uC3, smoothstep(0.55, 0.9, fine) * 0.7);
    vec2 q = vec2(atan(p.z, p.x), lat * 1.8);
    vec2 c = vec2((uSeed * 2.0 - 1.0) * 3.14159, (fract(uSeed * 13.0) - 0.5) * 0.9);
    vec2 dq = q - c; dq.x = mod(dq.x + 3.14159, 6.28318) - 3.14159;
    float storm = smoothstep(0.55, 0.0, length(dq * vec2(0.75, 1.6)));
    float swirl = sin(atan(dq.y, dq.x) * 3.0 + length(dq) * 10.0);
    col = mix(col, mix(uC3, uC2, 0.5 + 0.5 * swirl), storm * 0.85);
  } else if (uKind < 1.5) {               // ocean world: land, sea, ice caps, clouds
    float h = fbm(p * 2.6 + s);
    float land = smoothstep(0.5, 0.54, h);
    vec3 sea = mix(uC2 * 0.45, uC2, smoothstep(0.15, 0.5, h));
    vec3 gnd = mix(uC1, uC3, smoothstep(0.55, 0.82, h)) * (0.8 + 0.4 * fbm(p * 14.0 + s));
    col = mix(sea, gnd, land);
    float cap = smoothstep(0.8, 0.93, abs(p.y) + (fbm(p * 6.0 + s) - 0.5) * 0.18);
    col = mix(col, vec3(0.94, 0.97, 1.0), cap);
    float cl = smoothstep(0.5, 0.8, fbm(p * vec3(3.0, 5.0, 3.0) + vec3(uTime * 0.012, 0.0, s * 2.0)));
    col = mix(col, vec3(1.0), cl * 0.6);
    spec = (1.0 - land) * (1.0 - cl * 0.8) * (1.0 - cap);
  } else if (uKind < 2.5) {               // lava world: dark crust, glowing cracks
    float cr = fbm(p * 3.2 + s);
    float ridge = 1.0 - abs(fbm(p * 5.0 + s * 2.0) * 2.0 - 1.0);
    float cracks = pow(ridge, 7.0) * smoothstep(0.35, 0.65, cr);
    col = uC2 * (0.5 + fbm(p * 9.0 + s));
    emis = uC1 * cracks * 2.4 + uC3 * pow(cracks, 3.0) * 1.5;
  } else if (uKind < 3.5) {               // ice world: frost and dark fractures
    float f = fbm(p * 3.0 + s);
    col = mix(uC1, uC3, smoothstep(0.35, 0.75, f));
    float ridge = 1.0 - abs(fbm(p * 6.0 + s * 3.0) * 2.0 - 1.0);
    col = mix(col, uC2 * 0.6, pow(ridge, 10.0) * 0.8);
    spec = 0.6;
  } else {                                // desert world: dunes and highlands
    float d = fbm(vec3(p.x * 1.5, p.y * 5.0, p.z * 1.5) + s);
    col = mix(uC2, uC1, smoothstep(0.3, 0.7, d));
    col = mix(col, uC3, smoothstep(0.62, 0.85, fbm(p * 4.0 + s)));
    col *= 0.85 + 0.3 * fbm(p * 12.0);
  }

  // light from the galaxy's heart: a soft terminator, a glint, a lit atmosphere rim
  vec3 L = normalize(uSun);
  float nl = dot(N, L);
  float diff = smoothstep(-0.12, 0.85, nl);
  vec3 H = normalize(L + V);
  float sp = pow(max(dot(N, H), 0.0), 48.0) * spec * 0.9;
  float fres = pow(1.0 - ndv, 3.0);
  vec3 lit = col * (0.06 + diff * 0.92) + sp * 0.6;
  lit += uGlow * fres * (0.1 + 0.5 * max(nl + 0.25, 0.0));
  lit += emis * (0.55 + 0.25 * (1.0 - diff));
  lit += uGlow * uHover * 0.14 * (0.4 + fres);
  gl_FragColor = vec4(lit, 1.0);
}`;

// ── rings (they take the planet's shadow) ───────────────────────────────────
export const RING_VERT = /* glsl */ `
uniform float uInner;
uniform float uOuter;
varying float vR;
varying vec3 vWP;
void main(){
  vR = (length(position.xy) - uInner) / (uOuter - uInner);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const RING_FRAG = /* glsl */ `
precision highp float;
varying float vR;
varying vec3 vWP;
uniform vec3 uC1, uC3, uSun, uCenter;
uniform float uPR, uSeed;
float h1(float x){ return fract(sin(x * 127.1 + uSeed * 311.7) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
void main(){
  float r = vR;
  float bands = n1(r * 26.0) * 0.6 + n1(r * 90.0) * 0.4;
  float gap = smoothstep(0.5, 0.54, r) * (1.0 - smoothstep(0.58, 0.62, r));
  float a = smoothstep(0.0, 0.07, r) * (1.0 - smoothstep(0.9, 1.0, r));
  a *= (0.3 + 0.7 * bands) * (1.0 - gap * 0.85);
  vec3 col = mix(uC1, uC3, bands);
  vec3 rel = vWP - uCenter;
  float t = dot(rel, uSun);
  float d2 = dot(rel, rel) - t * t;
  float shadow = (t < 0.0 && d2 < uPR * uPR) ? 0.12 : 1.0;
  gl_FragColor = vec4(col * (0.45 + 0.75 * bands) * shadow, a * 0.92);
}`;

// ── meteors: thin streaks, billboarded along their path ─────────────────────
export const METEOR_VERT = /* glsl */ `
attribute vec3 aStart;
attribute vec3 aVel;
attribute vec3 aColor;
attribute vec4 aParams; // life, offset, tail length, width in px
uniform float uTime;
uniform vec2 uRes;
varying float vU;
varying float vV;
varying float vFade;
varying vec3 vColor;
void main(){
  float life = aParams.x;
  float t = mod(uTime + aParams.y, life);
  vec3 head = aStart + aVel * t;
  vec3 tail = head - normalize(aVel) * aParams.z;
  vec4 ch = projectionMatrix * viewMatrix * vec4(head, 1.0);
  vec4 ct = projectionMatrix * viewMatrix * vec4(tail, 1.0);
  vec2 nh = ch.xy / ch.w;
  vec2 nt = ct.xy / ct.w;
  vec2 d = (nh - nt) * uRes * 0.5;
  float len = max(length(d), 1e-3);
  vec2 dirPx = d / len;
  vec2 perpPx = vec2(-dirPx.y, dirPx.x);
  float u = position.x + 0.5;
  vec2 posPx = mix(nt, nh, u) * uRes * 0.5 + perpPx * position.y * aParams.w * 2.0;
  vec2 ndc = posPx / (uRes * 0.5);
  float w = mix(ct.w, ch.w, u);
  gl_Position = vec4(ndc * w, mix(ct.z, ch.z, u), w);
  float p = t / life;
  vFade = smoothstep(0.0, 0.12, p) * (1.0 - smoothstep(0.82, 1.0, p));
  if (ch.w < 0.5 || ct.w < 0.5) vFade = 0.0;
  vU = u;
  vV = position.y * 2.0;
  vColor = aColor;
}`;

export const METEOR_FRAG = /* glsl */ `
precision highp float;
varying float vU;
varying float vV;
varying float vFade;
varying vec3 vColor;
void main(){
  float side = 1.0 - vV * vV;
  float tail = pow(vU, 3.0) * side;
  float head = smoothstep(0.92, 1.0, vU) * side;
  vec3 col = mix(vColor, vec3(1.0), head * 0.7);
  gl_FragColor = vec4(col, (tail * 0.7 + head * 0.7) * vFade);
}`;
