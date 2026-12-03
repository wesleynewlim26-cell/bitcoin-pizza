import { TIMING } from './timing.js';
import { camFromKeys, idle, blinkAt, q, M, clamp, lerp, ramp } from './motion.js';

export const FPS = 30;
export const TOTAL = TIMING.totalFrames;
export const DECK = 0;

const lines = TIMING.lines;
export const SHOTS = lines.map((line, i) => ({
  id: `scene${i + 1}`,
  a: line.startFrame,
  b: i < lines.length - 1 ? lines[i + 1].startFrame - 1 : TIMING.totalFrames - 1,
  line: i + 1,
}));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const local = (S, f) => clamp((f - S.a) / Math.max(1, S.b - S.a));
const at = (S, t) => Math.round(lerp(S.a, S.b, t));
const keys = (S, values) => values.map((v) => ({ ...v, f: at(S, v.t) }));
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export const LIGHTS = {
  morning: { az: 132, el: 48, sky: '#d7e4ff', ground: '#57527d', hemi: 1.25, sun: '#fff0d8', sunI: 2.4, fog: '#b9c6dc', fogNear: 18, fogFar: 80, skyTop: '#668bc5', skyHor: '#e9d9c4', sat: 1.06, gain: '#fff8ef', vig: 0.20, shadowExt: 9 },
  day: { az: 110, el: 54, sky: '#c9dcff', ground: '#4b5180', hemi: 1.20, sun: '#fff3df', sunI: 2.2, fog: '#bacbe0', fogNear: 18, fogFar: 85, skyTop: '#5a8fd0', skyHor: '#d5e5ef', sat: 1.05, vig: 0.20, shadowExt: 9 },
  dusk: { az: 18, el: 20, sky: '#8b91ca', ground: '#3c3d70', hemi: 1.05, sun: '#ffc28a', sunI: 2.0, fog: '#8c84a5', fogNear: 16, fogFar: 70, skyTop: '#424f91', skyHor: '#e3a07d', sat: 1.08, gain: '#fff0e4', vig: 0.24, shadowExt: 9 },
  museum: { az: 80, el: 62, sky: '#e4dcff', ground: '#494168', hemi: 1.10, sun: '#ffe2a8', sunI: 2.6, fog: '#9d8fa8', fogNear: 17, fogFar: 75, skyTop: '#534677', skyHor: '#d7af89', sat: 1.08, gain: '#fff3df', vig: 0.28, shadowExt: 8 },
  night: { az: 145, el: 36, sky: '#8298db', ground: '#282c58', hemi: 0.92, sun: '#b9c9ff', sunI: 1.25, fog: '#4b537a', fogNear: 14, fogFar: 65, skyTop: '#172852', skyHor: '#5c6287', sat: 1.08, gain: '#e5ebff', vig: 0.27, shadowExt: 8 },
  resolve: { az: 36, el: 32, sky: '#d4d8ff', ground: '#50416d', hemi: 1.14, sun: '#ffd69b', sunI: 2.35, fog: '#a893a5', fogNear: 17, fogFar: 78, skyTop: '#66568e', skyHor: '#efb684', sat: 1.07, gain: '#fff1dd', vig: 0.22, shadowExt: 8 },
};
const lightName = (id) => ({ scene1: 'morning', scene2: 'day', scene3: 'dusk', scene4: 'day', scene5: 'museum', scene6: 'night', scene7: 'night', scene8: 'resolve' })[id];
export const lightFor = (S) => ({ ...LIGHTS[lightName(S.id)] });

const CAMS = {
  scene1: [
    { t: 0, pos: [0, 2.38, 5.15], look: [0, 1.08, 1.15], fov: 45 },
    { t: 1, pos: [0.10, 2.10, 4.30], look: [0, 1.08, 1.15], fov: 42, ease: 'easeOut' },
  ],
  scene2: [
    { t: 0, pos: [-1.05, 2.12, 5.55], look: [-0.58, 1.33, -1.15], fov: 55 },
    { t: 1, pos: [0.35, 1.98, 5.30], look: [-0.48, 1.30, -1.15], fov: 53 },
  ],
  scene3: [
    { t: 0, pos: [-3.75, 2.25, 4.20], look: [0, 1.20, -1.10], fov: 52 },
    { t: 1, pos: [3.45, 2.12, 4.45], look: [0.10, 1.20, -1.10], fov: 50 },
  ],
  scene4: [
    { t: 0, pos: [-0.25, 2.25, 5.90], look: [0, 1.28, -0.35], fov: 54 },
    { t: 0.70, pos: [0.30, 2.10, 5.35], look: [0.15, 1.22, 0.10], fov: 51 },
    { t: 1, pos: [0.42, 2.02, 5.05], look: [0.15, 1.20, 0.30], fov: 49 },
  ],
  scene5: [
    { t: 0, pos: [0, 1.42, 6.10], look: [0, 1.36, 0.20], fov: 53 },
    { t: 1, pos: [0.12, 2.72, 5.65], look: [0, 1.62, 0.20], fov: 52 },
  ],
  scene6: [
    { t: 0, pos: [3.90, 2.12, 5.15], look: [0, 1.22, -0.10], fov: 54 },
    { t: 1, pos: [2.85, 2.30, 4.70], look: [0.05, 1.25, -0.05], fov: 51 },
  ],
  scene7: [
    { t: 0, pos: [-2.85, 1.90, 4.40], look: [-0.10, 1.25, -0.15], fov: 56 },
    { t: 1, pos: [2.75, 2.10, 4.55], look: [0.20, 1.28, 0.10], fov: 53 },
  ],
  scene8: [
    { t: 0, pos: [-0.15, 2.32, 4.85], look: [0, 1.08, 1.15], fov: 45 },
    { t: 1, pos: [0, 2.10, 4.30], look: [0, 1.08, 1.15], fov: 42 },
  ],
};

export const flashFrameFor = (S) => S.id === 'scene4' ? at(S, 0.72) : -1000;
export const camAt = (f) => {
  const S = shotAt(f);
  const c = camFromKeys(keys(S, CAMS[S.id]), f, { creep: 0.0007 });
  c.pos[0] += Math.sin(f * 0.037) * 0.012;
  c.pos[1] += Math.sin(f * 0.029 + 0.7) * 0.009;
  const ff = flashFrameFor(S);
  if (S.id === 'scene4' && f >= ff && f < ff + 7) c.flash = f < ff + 2 ? 1 : (1 - (f - ff - 2) / 5) * 0.85;
  else if (S.id === 'scene5' && f < S.a + 6) c.flash = (1 - (f - S.a) / 6) * 0.72;
  else c.flash = 0;
  c.shadowAt = c.look;
  return c;
};

export const dofAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  const targets = {
    scene1: [0, 0.95, 1.25], scene2: [0.30, 1.35, -1.10], scene3: [0.65, 1.15, -1.10],
    scene4: f >= flashFrameFor(S) ? [0.35, 1.0, 1.1] : [0.8, 1.25, -0.2],
    scene5: [0.35, 1.35, 1.0], scene6: [0.55, 1.25, 0.20], scene7: [0, 1.25, 0], scene8: [0, 0.95, 1.25],
  };
  const close = S.id === 'scene1' || S.id === 'scene8';
  return { focus: dist(C.pos, targets[S.id]), cinf: close ? 9 : 5, near: 1 };
};

export const worldAt = (f) => {
  const S = shotAt(f), t = local(S, f), id = S.id;
  const flash = flashFrameFor(S);
  const afterFlash = id === 'scene4' && f >= flash;
  const pizzaShot = id === 'scene1' || id === 'scene5' || id === 'scene6' || id === 'scene7' || id === 'scene8' || afterFlash;
  const pedestalRise = id === 'scene5' ? M.smooth(ramp(t, 0.12, 0.66)) : (id === 'scene6' || id === 'scene7' ? 1 : 0);
  const station = id === 'scene6' || id === 'scene7' ? [1.22, 0, 0.62] : id === 'scene5' ? [0.35, 0, 1.00] : id === 'scene4' ? [0.35, 0, 1.10] : [0, 0, 1.25];
  return {
    id, t, flash, afterFlash,
    pizzaVisible: pizzaShot,
    carryVisible: id === 'scene4' && !afterFlash,
    deskVisible: ['scene2', 'scene3', 'scene4', 'scene6', 'scene7'].includes(id),
    calendarVisible: ['scene2', 'scene4', 'scene5'].includes(id),
    tableVisible: id === 'scene1' || id === 'scene8' || afterFlash,
    pedestalVisible: id === 'scene5' || id === 'scene6' || id === 'scene7',
    pedestalRise,
    pizzaY: id === 'scene5' ? lerp(0.86, 1.30, pedestalRise) : (id === 'scene6' || id === 'scene7' ? 1.30 : 0.86),
    station,
    deskPosition: id === 'scene6' || id === 'scene7' ? [-1.55, 0, -1.00] : [0, 0, -1.15],
    lidOpen: id === 'scene1' ? lerp(38, 112, M.smooth(ramp(t, 0.02, 0.48))) : 112,
    burst: id === 'scene1' ? M.easeOut(ramp(t, 0.10, 0.85)) : 0,
    dimCoins: id === 'scene3',
    transfer: id === 'scene4' && !afterFlash ? M.smooth(ramp(t, 0.22, 0.68)) : 0,
    bridge: id === 'scene6' ? M.smooth(ramp(t, 0.15, 0.95)) : id === 'scene7' ? 1 : 0,
    priceTag: id === 'scene3',
    calendarMode: id === 'scene5' ? '2025' : id === 'scene4' && t > 0.10 ? 'may22' : 'may18',
    calendarFlip: id === 'scene4' ? ramp(t, 0.03, 0.18) : id === 'scene5' ? ramp(t, 0.02, 0.30) : 0,
    photo: afterFlash ? clamp((f - flash) / 10) : 0,
  };
};

const R = (T, who, o, pos, extra = {}) => ({
  key: `${who}:${JSON.stringify(o)}`,
  draw: (p) => T.pizzaCharacter(p, who, o),
  x: pos[0], y: pos[1], z: pos[2], ground: 0,
  ...extra,
});
const tintFor = (id) => id === 'scene3' ? '#e4ddff' : id === 'scene6' || id === 'scene7' ? '#b8c8ff' : id === 'scene5' ? '#fff0d6' : '#fff7ed';

export const actorsAt = (f, T) => {
  const S = shotAt(f), id = S.id, t = local(S, f), out = [];
  const tint = tintFor(id), I = idle(f, 17), blink = blinkAt(f, 17);
  const L = (pose, expr, pos, more = {}) => out.push(R(T, 'laszlo', { pose, expr, blink, look: 0.1, bob: q(I.bob, 3), headTilt: q(I.headTilt, 1), ...more }, pos, { tint, s: more.s || 0.84, roll: q(I.tilt * 0.002, 4) }));
  const J = (pose, expr, pos, more = {}) => out.push(R(T, 'jeremy', { pose, expr, blink: blinkAt(f, 17), look: -0.1, bob: q(I.bob, 3), headTilt: q(-I.headTilt, 1), ...more }, pos, { tint, s: more.s || 0.84, roll: q(-I.tilt * 0.002, 4) }));
  if (id === 'scene1') L('open', 'smile', [0, 0, 0.18], { look: -0.2 });
  else if (id === 'scene2') L('type', 'neutral', [0.62, 0, -2.02], { look: -0.25, headTilt: q(-3 + I.headTilt, 1) });
  else if (id === 'scene3') L('shrug', 'smile', [1.35, 0, -1.42], { look: 0.25 });
  else if (id === 'scene4') {
    const W = worldAt(f);
    if (!W.afterFlash) {
      L('point', 'neutral', [-1.18, 0, -1.78], { look: 0.4 });
      const walkT = M.smooth(ramp(t, 0.08, 0.53));
      J('carry', 'smile', [lerp(2.65, 1.28, walkT), 0, lerp(0.65, 0.05, walkT)], { step: q((f * 0.035) % 1, 2) });
    } else {
      L('stand', 'smile', [-0.90, 0, 0.10], { look: 0.35 });
      J('stand', 'smile', [1.55, 0, 0.05], { look: -0.35 });
    }
  } else if (id === 'scene6') L('stand', 'neutral', [0.02, 0, 0.08], { look: 0.35 });
  else if (id === 'scene7') L('history', 'smile', [0.02, 0, 0.08], { look: 0.35 });
  else if (id === 'scene8') L('open', 'smile', [0, 0, 0.18], { look: -0.2 });
  return out;
};

export const fxAt = () => [];

const chunksFor = (line) => line.chunks || line.captions || line.subtitles || [];
const activeCaption = (f) => {
  for (const line of lines) for (const chunk of chunksFor(line)) {
    const end = chunk.endFrame ?? chunk.end ?? line.endFrame;
    if (f >= chunk.startFrame && f <= end) return chunk;
  }
  return null;
};

export const overlayAt = (f) => {
  const S = shotAt(f), t = local(S, f), out = [];
  const cap = activeCaption(f);
  if (cap) out.push({ kind: 'caption', key: `cap-${cap.startFrame}`, text: cap.text, words: cap.words || [], x: 540, y: 1478, font: 76 });
  if (S.id === 'scene1') out.push({ kind: 'title', key: 'btc-title', text: '10,000 BTC', x: 540, y: 285, font: 112, color: '#ffd45f', scale: M.back(ramp(t, 0, 0.16)) });
  if (S.id === 'scene5') {
    out.push({ kind: 'title', key: `counter-${t > 0.60 ? 'above' : 'at'}`, text: t > 0.60 ? 'above $111,000' : '$111,000', x: 540, y: 250, font: t > 0.60 ? 82 : 102, color: '#ffd45f', scale: 1 + 0.035 * Math.sin(f * 0.16) });
    out.push({ kind: 'small', key: 'counter-date', text: 'May 22, 2025', x: 540, y: 342, font: 48, color: '#ffffff' });
    if (t > 0.20) out.push({ kind: 'title', key: 'billion', text: 'more than $1.1B', x: 540, y: 475, font: 88, color: '#ffffff', scale: M.back(ramp(t, 0.20, 0.42)) });
  }
  if (S.id === 'scene8') {
    const chunks = chunksFor(lines[7]);
    const regret = chunks.find((c) => /regret/i.test(c.text));
    const start = regret ? regret.startFrame : at(S, 0.72);
    if (f >= start) out.push({ kind: 'title', key: 'regret-title', text: 'Regret or legend?', x: 540, y: 292, font: 88, color: '#ffd45f', scale: M.back(ramp(f, start, start + 12)) });
  }
  return out;
};