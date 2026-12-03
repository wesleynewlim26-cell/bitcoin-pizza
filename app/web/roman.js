// One reusable flat 2D character for Laszlo and Jeremy.
// Only cap, shirt colour, expression and pose differ between them.

const PIZZA_BASE = Object.freeze({
  seed: 17,
  skin: "#f4eee8",
  hair: "#403039",
  pants: "#34344d",
  shoes: "#292233",
});

export const PIZZA_CAST = Object.freeze({
  laszlo: Object.freeze({ shirt: "#328b91", cap: null }),
  jeremy: Object.freeze({ shirt: "#c76645", cap: "#e4aa3c" }),
});

const INK = "#282236";
const SH_CLOTH = 0.55;
const SH_SKIN = 0.38;
const rad = (d) => d * Math.PI / 180;
const mul = (c, f) => { const h = parseInt(c.slice(1), 16); const r = (h >> 16) & 255, g = (h >> 8) & 255, b = h & 255; return `rgb(${Math.round(r*f)},${Math.round(g*f)},${Math.round(b*f)})`; };
const mix = (a, b, t) => { const h = parseInt(a.slice(1), 16), h2 = parseInt(b.slice(1), 16); const r = ((h>>16)&255)*(1-t)+((h2>>16)&255)*t, g = ((h>>8)&255)*(1-t)+((h2>>8)&255)*t, b = (h&255)*(1-t)+(h2&255)*t; return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`; };

const curve = (a, b, c) => {
  const ax = a[0], ay = a[1], bx = b[0], by = b[1], cx = c[0], cy = c[1];
  const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t; pts.push([u*u*ax + 2*u*t*bx + t*t*cx, u*u*ay + 2*u*t*by + t*t*cy]); }
  return pts;
};
const thickAngle = (light) => Math.max(1.8, 3.2 - Math.cos(light) * 1.2);

const blobPts = (cx, cy, H) => {
  const { a, b, nTop, nBot, egg, asym, rot, noise, seed } = H;
  const r = H.rng || (() => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const pts = []; for (let i = 0; i <= 32; i++) {
    const t = i / 32 * Math.PI * 2;
    const ra = a + (r() - 0.5) * noise * a;
    const rb = b + (r() - 0.5) * noise * b;
    const nx = cx + ra * Math.cos(t + rot) * (t < Math.PI ? 1 - egg : 1 + egg) + asym * Math.sin(t);
    const ny = cy + rb * Math.sin(t + rot) * (t < Math.PI ? nTop : nBot);
    pts.push([nx, ny]);
  }
  return pts;
};

const hatOn = (p, hat, hp, H, cx, hc, light, seed, facing, force) => {
  // Simplified hair/cap rendering
  if (hat.hat === "hair") {
    p.shadedFill(hp, hat.hair, mul(hat.hair, SH_SKIN), light, H.a);
  } else if (hat.hat === "cap" && hat.cap) {
    p.shadedFill(hp, hat.cap, mul(hat.cap, SH_CLOTH), light, H.a);
  }
};

const faceFront = (p, cx, hc, W, expr, facing, look, blink, hasCap, skin, pupilCol, force) => {
  // Simplified face - just dots for eyes
  const eyeY = hc - 0.05 * W;
  const eyeX = cx + facing * 0.1 * W;
  p.dot(eyeX - 0.04 * W, eyeY, 0.03 * W, INK);
  p.dot(eyeX + 0.04 * W, eyeY, 0.03 * W, INK);
  if (expr === "smile") {
    p.stroke([[cx - 0.06 * W, hc + 0.08 * W], [cx, hc + 0.12 * W], [cx + 0.06 * W, hc + 0.08 * W]], 0.02 * W, INK);
  }
};

const lidOf = (blink) => blink;

const headBlob = (seed, base, facing) => {
  const H = { a: base * 0.5, b: base * 0.6, nTop: 2.15, nBot: 2.55, egg: 0.10, asym: 0.025 * facing, rot: 0, noise: 0.004, seed: seed + 7, rng: () => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }() };
  return H;
};

/** Front card drawn on the kit's 600x1000 design canvas. */
export const pizzaCharacter = (p, who = "laszlo", opts = {}) => {
  const cast = PIZZA_CAST[who] || PIZZA_CAST.laszlo;
  const {
    pose = "stand",
    expr = "neutral",
    blink = 0,
    look = 0,
    facing = 0,
    bob = 0,
    headTilt = 0,
    light = rad(-120),
    step = 0,
  } = opts;

  const H = headBlob(PIZZA_BASE.seed, 126, facing);
  const W = 2 * H.a, HH = 2 * H.b, u = W / 100;
  const sole = 975, sitting = pose === "type";
  const legL = sitting ? 0.62 : 1.05, torsoL = 1.0;
  const torsoBot = sole - legL * HH - bob * HH;
  const chin = torsoBot - torsoL * HH;
  const hc = chin - H.b;
  const hipY = torsoBot - 0.08 * HH;
  const cx = 300, ow = 4.6 * u, thick = thickAngle(light);
  const shirt = cast.shirt;
  const armCol = mix(shirt, INK, 0.48);
  const skin = PIZZA_BASE.skin;
  p.rot = null;

  // Legs: simple lines, round shoes, no fingers or anatomical detail.
  for (const side of [-1, 1]) {
    const hx = cx + side * 14 * u;
    if (sitting) {
      const knee = [cx + side * 27 * u, sole - 0.34 * HH];
      const foot = [cx + side * 48 * u, sole - 0.05 * HH];
      p.stroke(curve([hx, hipY], [cx + side * 34 * u, hipY + 0.18 * HH], knee), 5.3 * u, mix(PIZZA_BASE.pants, INK, 0.35));
      p.stroke([knee, foot], 5.3 * u, mix(PIZZA_BASE.pants, INK, 0.35));
      p.stroke([[foot[0] - 3 * u, foot[1]], [foot[0] + side * 13 * u, foot[1] + u]], 7.2 * u, PIZZA_BASE.shoes);
    } else {
      const lift = Math.max(0, Math.sin(Math.PI * 2 * (step + (side > 0 ? 0.5 : 0)))) * 16 * u * (step ? 1 : 0);
      const fx = cx + side * 21 * u, fy = sole - 4 * u - lift;
      p.stroke(curve([hx, hipY], [cx + side * 17 * u, (hipY + fy) / 2], [fx, fy]), 5.2 * u, mix(PIZZA_BASE.pants, INK, 0.35));
      p.stroke([[fx - side * 3 * u, fy], [fx + side * 12 * u, fy + 0.4 * u]], 7.2 * u, PIZZA_BASE.shoes);
    }
  }

  const T = {
    a: 0.39 * W,
    b: 0.5 * (torsoBot - (chin - 0.18 * HH)),
    nTop: 2.15,
    nBot: 2.55,
    egg: 0.10,
    asym: 0.025 * facing,
    rot: 0,
    noise: 0.004,
    seed: PIZZA_BASE.seed + 7,
  };
  const tcx = cx + 2 * u * facing, tcy = torsoBot - T.b;
  const tp = blobPts(tcx, tcy, T);
  const S = (side) => [tcx + side * 0.82 * T.a, chin + 0.15 * HH];
  const arms = [-1, 1].map((side) => ({ side, pts: armPath(pose, side, S, tcx, chin, torsoBot, HH, u) }));
  for (const a of arms) {
    p.stroke(curve(a.pts[0], a.pts[1], a.pts[2]), 5.0 * u, armCol);
    const [hx, hy] = a.pts[2];
    p.dot(hx, hy, 5.2 * u, skin);
    p.ell(hx, hy, 5.2 * u, 5.2 * u, null, 1.8 * u);
  }

  p.gradFill(tp, shirt, mul(shirt, SH_CLOTH), light);
  p.clip(tp, () => {
    p.band([[tcx - 1.25 * T.a, torsoBot - 0.18 * HH], [tcx + 1.25 * T.a, torsoBot - 0.18 * HH]], mix(shirt, INK, 0.32), 0.045 * HH, 1.1 * u);
    p.stroke([[tcx - 0.17 * T.a, chin + 0.02 * HH], [tcx, chin + 0.15 * HH], [tcx + 0.17 * T.a, chin + 0.02 * HH]], 1.9 * u, mix(shirt, INK, 0.55));
    for (let k = 0; k < 3; k++) p.dot(tcx + 2 * u, chin + (0.33 + k * 0.20) * HH, 1.8 * u, mix(shirt, "#ffffff", 0.50));
  });
  p.inkRing(tp, ow, thick);

  // Head and face: no ears, no nose, dot eyes and tapered wedge brows.
  p.rot = headTilt ? [rad(headTilt), cx, chin] : null;
  const hp = blobPts(cx, hc, H);
  p.shadedFill(hp, skin, mul(skin, SH_SKIN), light, H.a);
  p.inkRing(hp, ow, thick);
  // The same hair is drawn for both men; Jeremy's cap is the only headwear change.
  hatOn(p, { hat: "hair", hair: PIZZA_BASE.hair }, hp, H, cx, hc, light, PIZZA_BASE.seed, facing, false);
  if (cast.cap) hatOn(p, { hat: "cap", cap: cast.cap }, hp, H, cx, hc, light, PIZZA_BASE.seed, facing, false);
  const allowedExpr = expr === "smile" || expr === "neutral" ? expr : "neutral";
  faceFront(p, cx, hc, W, allowedExpr, facing, look, lidOf(blink), !!cast.cap, skin, null, false);
  p.rot = null;
};

const armPath = (pose, side, S, tcx, chin, torsoBot, HH, u) => {
  const s = S(side);
  const X = (v) => tcx + side * v * u;
  switch (pose) {
    case "open":
      return side < 0
        ? [s, [X(43), chin + 0.36 * HH], [X(61), chin + 0.72 * HH]]
        : [s, [X(30), chin + 0.42 * HH], [X(24), chin + 0.82 * HH]];
    case "type":
      return [s, [X(24), chin + 0.38 * HH], [tcx + side * 18 * u, torsoBot - 0.03 * HH]];
    case "shrug":
      return [s, [X(42), chin + 0.20 * HH], [X(58), chin - 0.03 * HH]];
    case "carry":
      return [s, [X(34), chin + 0.34 * HH], [tcx + side * 30 * u, chin + 0.61 * HH]];
    case "point":
      return side > 0
        ? [s, [X(40), chin + 0.12 * HH], [X(70), chin + 0.03 * HH]]
        : [s, [X(16), chin + 0.48 * HH], [X(15), chin + 0.91 * HH]];
    case "history":
      return side < 0
        ? [s, [X(20), chin + 0.40 * HH], [tcx - 5 * u, chin + 0.48 * HH]]
        : [s, [X(34), chin + 0.38 * HH], [X(46), chin + 0.66 * HH]];
    default:
      return [s, [X(17), chin + 0.47 * HH], [X(15), chin + 0.94 * HH]];
  }
};

export const romanFront = pizzaCharacter;