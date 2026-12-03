import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { TOTAL, shotAt, camAt, dofAt, lightFor, actorsAt, worldAt, overlayAt } from './story.js';

const W = 1080, H = 1920;
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.debug.onShaderError = (gl, program, vs, fs) => { console.log('SHADER_ERROR', JSON.stringify({ lost: gl.isContextLost(), error: gl.getError(), link: gl.getProgramParameter(program, gl.LINK_STATUS), vs: gl.getShaderParameter(vs, gl.COMPILE_STATUS), fs: gl.getShaderParameter(fs, gl.COMPILE_STATUS), plog: gl.getProgramInfoLog(program), vlog: gl.getShaderInfoLog(vs), flog: gl.getShaderInfoLog(fs) })); };
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, W / H, 0.08, 180);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const grad = (() => { const d = new Uint8Array([100, 100, 100, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 2, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, repeatX = 1, repeatY = 1, color = '#ffffff') => toon({ map: P.tex(c, repeatX, repeatY), color });
const M = {
  floor: texM(P.planks(31), 3, 5, '#c79a72'),
  wall: texM(P.plaster(22, 174), 3, 2, '#a9c7c8'),
  wallSide: texM(P.plaster(28, 185), 3, 2, '#92afb9'),
  wood: texM(P.beam(7, [28, 42, 38]), 1, 2, '#aa7950'),
  darkWood: toon({ color: '#5b4036' }),
  trim: toon({ color: '#e8dbc7' }),
  beige: toon({ color: '#c7bda6' }),
  beigeLight: toon({ color: '#e0d5bd' }),
  plasticDark: toon({ color: '#5b5c68' }),
  metal: toon({ color: '#73798b' }),
  ink: toon({ color: '#282236' }),
  paper: toon({ color: '#f4ead7' }),
  cardboard: toon({ color: '#d7b98a' }),
  cardboardEdge: toon({ color: '#aa8359' }),
  crust: toon({ color: '#d99542' }),
  crustLight: toon({ color: '#efbd67' }),
  cheese: toon({ color: '#f4c953' }),
  pepperoni: toon({ color: '#b94b3f' }),
  basil: toon({ color: '#4e7f4c' }),
  pedestal: texM(P.marble(44), 1, 1, '#d9d1cb'),
  pedestalDark: toon({ color: '#575066' }),
  rug: toon({ color: '#7f5161' }),
  blue: toon({ color: '#4e6c9b' }),
};

const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); return c; };
const canvasTex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const textMat = (c) => new THREE.MeshBasicMaterial({ map: canvasTex(c), side: THREE.DoubleSide, toneMapped: false });

// ---------- normal/depth contract ----------
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing)n=-n; gl_FragColor=vec4(n*.5+.5,vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader: `uniform sampler2D map;varying vec2 vUv;varying float vD;void main(){if(texture2D(map,vUv).a<.5)discard;gl_FragColor=vec4(0.,0.,0.,vD);}`,
  side: THREE.DoubleSide,
});

// ---------- geometry helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};
const cyl = (r, h, seg = 24) => new THREE.CylinderGeometry(r, r, h, seg);
const plane = (w, h) => new THREE.PlaneGeometry(w, h);

// ---------- lights and sky ----------
scene.background = new THREE.Color('#778ba7'); scene.fog = new THREE.Fog('#aab8ca', 18, 85);
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1.1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
const practical = new THREE.PointLight('#ffb66d', 16, 7, 2); practical.castShadow = false; scene.add(practical);
const screenGlow = new THREE.PointLight('#80cfff', 3.5, 3, 2); screenGlow.castShadow = false; scene.add(screenGlow);

// ---------- full-scale apartment ----------
const room = new THREE.Group(); scene.add(room);
add(tbox(9, 0.16, 9, 1.4), M.floor, 0, -0.09, 0.45, room, { cast: false });
add(tbox(9, 4.3, 0.18, 2), M.wall, 0, 2.12, -3.35, room, { cast: false });
add(tbox(0.18, 4.3, 8.8, 2), M.wallSide, -4.42, 2.12, 0.45, room, { cast: false });
add(tbox(0.18, 4.3, 8.8, 2), M.wallSide, 4.42, 2.12, 0.45, room, { cast: false });
for (const x of [-4.30, 4.30]) add(box(0.12, 0.18, 8.6), M.trim, x, 0.10, 0.45, room);
add(box(8.7, 0.18, 0.10), M.trim, 0, 0.10, -3.22, room);
const rug = add(box(3.9, 0.025, 3.1), M.rug, 0, 0.015, 1.15, room, { cast: false });
for (const x of [-1.82, 1.82]) add(box(0.06, 0.012, 2.85), M.trim, x, 0.034, 1.15, room, { cast: false });

// Window, frames and blinds.
const windowGroup = new THREE.Group(); windowGroup.position.set(2.65, 2.35, -3.23); room.add(windowGroup);
const windowSkyMat = new THREE.MeshBasicMaterial({ color: '#83b9df', toneMapped: false });
add(plane(2.05, 1.58), windowSkyMat, 0, 0, 0.015, windowGroup, { cast: false, receive: false });
for (const x of [-1.08, 1.08]) add(box(0.12, 1.82, 0.12), M.trim, x, 0, 0.09, windowGroup);
for (const y of [-0.85, 0.85]) add(box(2.28, 0.12, 0.12), M.trim, 0, y, 0.09, windowGroup);
add(box(0.07, 1.65, 0.08), M.trim, 0, 0, 0.10, windowGroup);
for (let i = 0; i < 7; i++) { const slat = add(box(2.03, 0.065, 0.08), M.beigeLight, 0, 0.68 - i * 0.22, 0.16, windowGroup); slat.rotation.x = rx(-12); }

// Bookshelf and individual books.
const shelf = new THREE.Group(); shelf.position.set(-3.45, 0, -2.93); room.add(shelf);
for (const x of [-0.53, 0.53]) add(box(0.10, 2.55, 0.46), M.darkWood, x, 1.28, 0, shelf);
for (const y of [0.12, 0.76, 1.40, 2.04, 2.58]) add(box(1.16, 0.10, 0.50), M.wood, 0, y, 0, shelf);
const bookCols = ['#b65d50', '#4c7e8c', '#d2a24e', '#6d5b94', '#76905b'];
for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) {
  const h = 0.33 + ((i * 7 + row * 3) % 5) * 0.035;
  const b = add(box(0.105, h, 0.31), toon({ color: bookCols[(i + row) % bookCols.length] }), -0.40 + i * 0.13, 0.23 + row * 0.64 + h / 2, 0.03, shelf);
  b.rotation.z = rx(i === 5 ? -7 : 0);
}

// Abstract wall print (no logo or channel text).
const artTex = cv(512, 640, (g) => {
  g.fillStyle = '#e9d9bd'; g.fillRect(0, 0, 512, 640);
  g.fillStyle = '#4d777d'; g.beginPath(); g.arc(256, 270, 142, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#e6a84c'; g.beginPath(); g.arc(290, 230, 75, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#393047'; g.lineWidth = 18; g.strokeRect(24, 24, 464, 592);
  g.strokeStyle = '#f7efdf'; g.lineWidth = 9; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(100, 440 + i * 20); g.lineTo(410 - i * 30, 440 + i * 20); g.stroke(); }
});
add(plane(0.82, 1.02), textMat(artTex), 0.05, 2.60, -3.23, room, { cast: false });

// ---------- desk and 2010 computer ----------
const desk = new THREE.Group(); scene.add(desk);
add(tbox(3.15, 0.13, 1.30, 1), M.wood, 0, 0.82, 0, desk);
for (const x of [-1.37, 1.37]) for (const z of [-0.46, 0.46]) add(box(0.13, 0.80, 0.13), M.darkWood, x, 0.40, z, desk);
add(box(0.62, 0.18, 1.00), M.darkWood, 1.14, 0.66, 0, desk);
for (const y of [0.59, 0.72]) add(box(0.54, 0.025, 0.90), M.wood, 1.14, y, 0.03, desk);

const forumTex = cv(1024, 768, (g) => {
  g.fillStyle = '#d8edf0'; g.fillRect(0, 0, 1024, 768);
  g.fillStyle = '#315a68'; g.fillRect(0, 0, 1024, 116);
  g.fillStyle = '#f4f2df'; g.font = 'bold 54px Arial'; g.textAlign = 'left'; g.fillText('Forum', 58, 76);
  g.fillStyle = '#ffffff'; g.roundRect(52, 158, 920, 510, 24); g.fill();
  g.strokeStyle = '#8aa8ad'; g.lineWidth = 6; g.stroke();
  // Pizza icon.
  g.fillStyle = '#d88c3f'; g.beginPath(); g.arc(220, 342, 116, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f5cb57'; g.beginPath(); g.arc(220, 342, 94, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b84c42'; for (const [x, y] of [[180,300],[250,290],[270,360],[190,390],[225,340]]) { g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#2c3744'; g.font = 'bold 68px Arial'; g.fillText('10,000 BTC', 390, 320);
  g.font = '42px Arial'; g.fillText('Two large pizzas', 390, 395);
  g.fillStyle = '#4d7f77'; g.roundRect(390, 460, 360, 88, 16); g.fill();
  g.fillStyle = '#ffffff'; g.font = 'bold 38px Arial'; g.fillText('Post offer', 475, 518);
  g.fillStyle = '#789096'; g.font = '28px Arial'; g.fillText('May 18, 2010', 390, 606);
});
const monitor = new THREE.Group(); monitor.position.set(0.32, 0.89, -0.12); desk.add(monitor);
add(box(0.76, 0.10, 0.62), M.beige, 0, 0.01, 0.03, monitor);
add(box(0.30, 0.20, 0.28), M.beige, 0, 0.13, -0.03, monitor);
add(box(1.17, 0.84, 0.73), M.beige, 0, 0.57, -0.08, monitor);
add(box(1.04, 0.68, 0.08), M.beigeLight, 0, 0.58, 0.315, monitor);
add(plane(0.88, 0.54), textMat(forumTex), 0, 0.59, 0.361, monitor, { cast: false, receive: false });
add(cyl(0.028, 0.018, 16), M.plasticDark, 0.43, 0.29, 0.366, monitor).rotation.x = Math.PI / 2;

const keyboard = new THREE.Group(); keyboard.position.set(0.32, 0.91, 0.48); desk.add(keyboard);
add(box(1.02, 0.055, 0.36), M.beigeLight, 0, 0, 0, keyboard);
const keyGeo = box(0.066, 0.025, 0.047), keyMat = M.beige;
const keysMesh = new THREE.InstancedMesh(keyGeo, keyMat, 48); keysMesh.castShadow = false; keysMesh.receiveShadow = true; keysMesh.userData.ndSkip = true; keyboard.add(keysMesh);
{ const d = new THREE.Object3D(); let n = 0; for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) { d.position.set(-0.44 + k * 0.08, 0.04, -0.12 + r * 0.075); d.updateMatrix(); keysMesh.setMatrixAt(n++, d.matrix); } }
add(new THREE.SphereGeometry(0.095, 16, 10), M.beigeLight, 1.03, 0.94, 0.48, desk).scale.set(1, 0.45, 1.25);

add(box(0.45, 0.88, 0.67), M.beige, 1.23, 0.46, -0.17, desk);
add(box(0.34, 0.055, 0.025), M.plasticDark, 1.23, 0.72, 0.181, desk);
add(cyl(0.035, 0.02, 16), toon({ color: '#6f9b72' }), 1.23, 0.51, 0.185, desk).rotation.x = Math.PI / 2;
// Chair.
add(box(0.72, 0.13, 0.68), M.blue, 0.62, 0.50, -0.93, desk);
add(box(0.72, 0.78, 0.12), M.blue, 0.62, 0.98, -1.24, desk);
for (const x of [0.34, 0.90]) for (const z of [-1.16, -0.70]) add(box(0.07, 0.48, 0.07), M.metal, x, 0.24, z, desk);
// Lamp, mug and floppy disks.
add(cyl(0.20, 0.045, 24), M.metal, -1.06, 0.91, -0.10, desk);
add(cyl(0.032, 0.60, 12), M.metal, -1.06, 1.20, -0.10, desk);
const shade = add(new THREE.ConeGeometry(0.27, 0.36, 24, 1, true), toon({ color: '#d8844e', side: THREE.DoubleSide }), -1.06, 1.57, -0.10, desk); shade.rotation.x = Math.PI;
add(new THREE.SphereGeometry(0.085, 16, 10), new THREE.MeshBasicMaterial({ color: '#ffd899' }), -1.06, 1.43, -0.10, desk, { cast: false });
add(cyl(0.105, 0.24, 20), toon({ color: '#e5ddd0' }), -0.67, 1.02, 0.26, desk);
for (let i = 0; i < 3; i++) { const d = add(box(0.29, 0.025, 0.29), toon({ color: ['#4a617e', '#855467', '#4e776b'][i] }), -0.76, 0.91 + i * 0.028, -0.40, desk); d.rotation.y = rx(i * 8 - 6); }
// Visible cables.
const cable = (pts) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, 0.016, 6, false), M.ink, 0, 0, 0, desk, { cast: false });
cable([[0.3,0.9,-0.4],[0.1,0.65,-0.7],[0.7,0.2,-0.7],[1.2,0.3,-0.4]]);
cable([[0.3,0.9,0.45],[0.0,0.84,0.68],[-0.3,0.82,0.55],[0.1,0.82,-0.3]]);

// ---------- calendar with flipping pages ----------
const calendarCanvases = {};
const calendarCanvas = (mode) => cv(768, 900, (g) => {
  g.fillStyle = '#f7efdd'; g.fillRect(0, 0, 768, 900);
  g.fillStyle = '#a74f49'; g.fillRect(0, 0, 768, 150);
  g.fillStyle = '#ffffff'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.fillText(mode === '2025' ? 'Fifteen years later' : 'Four days later', 384, 98);
  g.fillStyle = '#30283a'; g.font = 'bold 108px Arial';
  const top = mode === 'may18' ? 'May 18,' : 'May 22,'; g.fillText(top, 384, 390);
  g.font = 'bold 150px Arial'; g.fillText(mode === '2025' ? '2025' : '2010', 384, 570);
  g.strokeStyle = '#c5b79e'; g.lineWidth = 5; g.strokeRect(34, 184, 700, 640);
  for (let i = 0; i < 6; i++) { g.fillStyle = '#494352'; g.roundRect(72 + i * 112, -18, 24, 118, 12); g.fill(); }
});
for (const mode of ['may18', 'may22', '2025']) calendarCanvases[mode] = calendarCanvas(mode);
const calendarTextures = Object.fromEntries(Object.entries(calendarCanvases).map(([k, c]) => [k, canvasTex(c)]));
const calendar = new THREE.Group(); calendar.position.set(-1.95, 1.88, -3.19); scene.add(calendar);
add(box(1.14, 1.36, 0.07), M.darkWood, 0, 0, 0, calendar);
const calendarPage = add(plane(1.04, 1.22), textMat(calendarCanvases.may18), 0, 0, 0.045, calendar, { cast: false });
const calendarPages = [];
for (let i = 0; i < 5; i++) {
  const pivot = new THREE.Group(); pivot.position.set(0, 0.57, 0.065 + i * 0.006); calendar.add(pivot);
  const pg = add(plane(1.01, 1.16), M.paper, 0, -0.57, 0, pivot, { cast: false });
  calendarPages.push(pivot);
}

// ---------- exactly two detailed pizzas and their unbranded boxes ----------
const makePizza = (seed) => {
  const g = new THREE.Group();
  add(cyl(0.325, 0.045, 48), M.cheese, 0, 0.055, 0, g);
  const crust = add(new THREE.TorusGeometry(0.303, 0.052, 12, 48), M.crustLight, 0, 0.074, 0, g); crust.rotation.x = Math.PI / 2;
  const spots = [[-.15,-.12],[.02,-.18],[.17,-.09],[-.19,.06],[-.02,.03],[.15,.10],[-.08,.19],[.09,.22]];
  for (const [x, z] of spots) add(cyl(0.036, 0.012, 18), M.pepperoni, x, 0.087, z, g);
  for (const [x, z] of [[-.08,-.08],[.10,.02],[.0,.16]]) { const b = add(new THREE.SphereGeometry(0.035, 10, 6), M.basil, x, 0.096, z, g); b.scale.set(1.4, 0.12, 0.65); b.rotation.y = (x + z) * 8; }
  const r = P.rng(seed); for (let i = 0; i < 14; i++) { const a = r() * Math.PI * 2; add(new THREE.SphereGeometry(0.012 + r() * 0.007, 8, 5), M.crust, Math.cos(a) * 0.305, 0.112, Math.sin(a) * 0.305, g).scale.y = 0.45; }
  return g;
};
const makePizzaBox = (seed) => {
  const g = new THREE.Group();
  add(box(0.78, 0.045, 0.78), M.cardboard, 0, 0, 0, g);
  for (const x of [-0.38, 0.38]) add(box(0.025, 0.10, 0.78), M.cardboardEdge, x, 0.06, 0, g);
  for (const z of [-0.38, 0.38]) add(box(0.78, 0.10, 0.025), M.cardboardEdge, 0, 0.06, z, g);
  g.add(makePizza(seed)); const pizza = g.children[g.children.length - 1]; pizza.position.y = 0.055;
  const lid = new THREE.Group(); lid.position.set(0, 0.105, -0.39); g.add(lid);
  add(box(0.78, 0.026, 0.78), M.cardboard, 0, 0, 0.39, lid);
  // Simple embossed inner ribs, still completely unbranded.
  for (const x of [-0.29, 0.29]) add(box(0.018, 0.009, 0.64), M.cardboardEdge, x, 0.018, 0.39, lid, { cast: false });
  return { group: g, lid };
};
const pizzaStation = new THREE.Group(); scene.add(pizzaStation);
const pizzaTable = new THREE.Group(); pizzaStation.add(pizzaTable);
add(tbox(2.15, 0.13, 1.25, 1), M.wood, 0, 0.79, 0, pizzaTable);
for (const x of [-0.90, 0.90]) for (const z of [-0.45, 0.45]) add(box(0.12, 0.76, 0.12), M.darkWood, x, 0.38, z, pizzaTable);
const pizzaBoxes = new THREE.Group(); pizzaStation.add(pizzaBoxes);
const pizzaA = makePizzaBox(81), pizzaB = makePizzaBox(93);
pizzaA.group.position.x = -0.43; pizzaB.group.position.x = 0.43; pizzaBoxes.add(pizzaA.group, pizzaB.group);
const pedestal = new THREE.Group(); pizzaStation.add(pedestal);
add(box(1.95, 0.16, 1.35), M.pedestalDark, 0, 0.08, 0, pedestal);
add(box(1.60, 0.94, 1.05), M.pedestal, 0, 0.61, 0, pedestal);
add(box(1.90, 0.14, 1.30), M.pedestalDark, 0, 1.15, 0, pedestal);
add(box(1.98, 0.08, 1.38), M.pedestal, 0, 1.25, 0, pedestal);

// Jeremy's exactly two closed carry boxes.
const carryBoxes = new THREE.Group(); scene.add(carryBoxes);
for (let i = 0; i < 2; i++) {
  add(box(0.86, 0.085, 0.78), M.cardboard, 0, i * 0.095, 0, carryBoxes);
  add(box(0.80, 0.012, 0.70), M.cardboardEdge, 0, i * 0.095 + 0.049, 0, carryBoxes, { cast: false });
}

// Tiny price tag beside the desk.
const priceCanvas = cv(768, 320, (g) => {
  g.fillStyle = '#f3e7c8'; g.roundRect(12, 12, 744, 296, 38); g.fill();
  g.strokeStyle = '#5b4653'; g.lineWidth = 12; g.stroke();
  g.fillStyle = '#3c3043'; g.font = 'bold 104px Arial'; g.textAlign = 'center'; g.fillText('about $41', 384, 202);
});
const priceTag = add(plane(0.78, 0.325), textMat(priceCanvas), -0.95, 1.17, -0.35, scene, { cast: false });
const tagString = add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-1.18,1.31,-0.36),new THREE.Vector3(-1.27,1.43,-0.39)]), 4, 0.008, 5), M.ink, 0, 0, 0, scene, { cast: false });

// ---------- reusable instanced Bitcoin coins ----------
const coinFace = cv(256, 256, (g) => {
  const gr = g.createRadialGradient(92, 72, 12, 128, 128, 128); gr.addColorStop(0, '#fff2a6'); gr.addColorStop(0.55, '#f4bd3e'); gr.addColorStop(1, '#b87519');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#9c5e16'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 108, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#9c5e16'; g.font = 'bold 154px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u20BF', 128, 137);
});
const coinSideMat = new THREE.MeshStandardMaterial({ color: '#c48220', roughness: 0.35, metalness: 0.55 });
const coinFaceMat = new THREE.MeshStandardMaterial({ map: canvasTex(coinFace), color: '#ffd75d', roughness: 0.30, metalness: 0.42 });
const coinGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.026, 24);
const MAX_COINS = 42, coins = new THREE.InstancedMesh(coinGeo, [coinSideMat, coinFaceMat, coinFaceMat], MAX_COINS);
coins.castShadow = true; coins.receiveShadow = true; coins.userData.ndSkip = true; scene.add(coins);
const coinDummy = new THREE.Object3D(), coinSeeds = Array.from({ length: MAX_COINS }, (_, i) => ({ a: ((i * 37) % 101) / 101, b: ((i * 61 + 13) % 103) / 103 }));
const setCoin = (i, x, y, z, s, f, dim = false) => {
  coinDummy.position.set(x, y, z); coinDummy.rotation.set(Math.PI / 2 + Math.sin(f * 0.06 + i) * 0.35, f * 0.035 + i * 0.7, f * 0.025 + i);
  coinDummy.scale.setScalar(s); coinDummy.updateMatrix(); coins.setMatrixAt(i, coinDummy.matrix);
};
const hideCoins = () => { for (let i = 0; i < MAX_COINS; i++) setCoin(i, 0, -20, 0, 0, 0); };

// ---------- 2D cards with contact shadows and cast shadows ----------
const CW = 1200, CH = 2000, CM = 2.25;
const cardGeo = plane(CM * 0.6, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = canvasTex(P.radial('32,25,62', 0.62));
class Card {
  constructor() {
    this.c = document.createElement('canvas'); this.c.width = CW; this.c.height = CH; this.g = this.c.getContext('2d');
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(plane(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh, this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key; const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    fn(new T.Pen(g)); this.t.needsUpdate = true;
  }
}
const cards = [];
function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = cards[i] || (cards[i] = new Card()); c.draw(a.key, a.draw); c.mesh.visible = true;
    c.mesh.position.set(a.x, a.y, a.z); const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff'); c.mat.opacity = a.alpha ?? 1; c.mesh.castShadow = a.shadow !== false; c.mesh.renderOrder = a.order || 2;
    c.blob.visible = a.blob !== false; c.blob.position.set(a.x, (a.ground ?? 0) + 0.022, a.z); c.blob.scale.set(0.85 * s, 0.55 * s, 1);
  });
}

// ---------- post: ink, grade, lens ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 2 });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = plane(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const inkU = { col: { value: rtColor.texture }, res: { value: new THREE.Vector2(W, H) }, sat: { value: 1.06 }, gain: { value: new THREE.Color(1,1,1) }, vig: { value: 0.22 }, flash: { value: 0 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader: `uniform sampler2D col;uniform vec2 res;uniform float sat,vig,flash;uniform vec3 gain;varying vec2 vUv;
  void main(){vec3 c=texture2D(col,vUv).rgb;float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);c*=gain;vec2 q=vUv-.5;c*=1.-vig*dot(q*vec2(1.,.75),q*vec2(1.,.75))*2.2;c=mix(c,vec3(1.),flash);gl_FragColor=vec4(c,1.);}` }));

// ---------- deterministic text/caption overlay ----------
const overlayScene = new THREE.Scene(), overlayCam = new THREE.OrthographicCamera(-W/2,W/2,H/2,-H/2,-10,10);
const overlayItems = [];
const overlayCanvas = (item) => {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 300; const g = c.getContext('2d');
  g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.shadowColor = 'rgba(25,16,38,.45)'; g.shadowBlur = 12; g.shadowOffsetY = 7;
  let font = item.font || 76; const family = `900 ${font}px Arial, sans-serif`; g.font = family;
  if (item.kind === 'caption' && item.words.length) {
    const words = item.words.map((w) => typeof w === 'string' ? w : w.text);
    const widths = words.map((w) => g.measureText(w + ' ').width), total = widths.reduce((a,b) => a+b, 0);
    if (total > 1060) { font *= 1060 / total; g.font = `900 ${font}px Arial, sans-serif`; }
    const widths2 = words.map((w) => g.measureText(w + ' ').width), total2 = widths2.reduce((a,b) => a+b, 0);
    let x = 600 - total2 / 2;
    words.forEach((word, i) => { g.lineWidth = Math.max(7, font * 0.12); g.strokeStyle = '#241726'; g.strokeText(word, x, 150); g.fillStyle = i === item.activeWord ? '#ffd45f' : '#ffffff'; g.fillText(word, x, 150); x += widths2[i]; });
  } else {
    let text = item.text; if (g.measureText(text).width > 1080) { font *= 1080 / g.measureText(text).width; g.font = `900 ${font}px Arial, sans-serif`; }
    g.lineWidth = Math.max(7, font * 0.105); g.strokeStyle = '#241726'; const x = 600 - g.measureText(text).width / 2;
    g.strokeText(text, x, 150); g.fillStyle = item.color || '#ffffff'; g.fillText(text, x, 150);
  }
  return canvasTex(c);
};
function drawOverlay(list, f) {
  overlayItems.forEach((m) => { m.visible = false; });
  list.forEach((item, i) => {
    let mesh = overlayItems[i];
    if (!mesh) { const mat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }); mesh = new THREE.Mesh(plane(1,1), mat); mesh.renderOrder = 100 + i; overlayScene.add(mesh); overlayItems.push(mesh); }
    const activeWord = item.kind === 'caption' ? item.words.findIndex((w) => typeof w !== 'string' && f >= w.startFrame && f <= (w.endFrame ?? w.end ?? f)) : -1;
    const key = `${item.key}:${activeWord}`;
    if (mesh.userData.key !== key) { if (mesh.material.map) mesh.material.map.dispose(); mesh.material.map = overlayCanvas({ ...item, activeWord }); mesh.material.needsUpdate = true; mesh.userData.key = key; }
    mesh.visible = true; const s = item.scale ?? 1; mesh.scale.set(1100 * s, 275 * s, 1); mesh.position.set(item.x - W/2, H/2 - item.y, 0);
  });
}

// ---------- frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI; scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  scene.background.set(L.fog); inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.vig.value = L.vig;
  windowSkyMat.color.set(L.skyTop);
}
function placeSun(L, focus) {
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el)*Math.cos(az),Math.sin(el),Math.cos(el)*Math.sin(az));
  sun.position.copy(focus).addScaledVector(tmpV, 35); sun.target.position.copy(focus);
  const ext = L.shadowExt || 9, sc = sun.shadow.camera; sc.left=-ext;sc.right=ext;sc.top=ext;sc.bottom=-ext;sc.near=1;sc.far=100;sc.updateProjectionMatrix();
}
function worldState(S, f) {
  desk.visible = S.deskVisible; desk.position.set(...S.deskPosition);
  calendar.visible = S.calendarVisible; calendarPage.material.map = calendarTextures[S.calendarMode]; calendarPage.material.needsUpdate = true;
  calendarPages.forEach((p, i) => { const t = Math.max(0, Math.min(1, S.calendarFlip * 1.45 - i * 0.10)); p.visible = t > 0 && t < 1; p.rotation.x = -t * Math.PI * 1.12; p.position.z = 0.07 + i * 0.006 + Math.sin(t * Math.PI) * 0.45; });
  pizzaStation.visible = S.pizzaVisible || S.tableVisible || S.pedestalVisible; pizzaStation.position.set(...S.station);
  pizzaBoxes.visible = S.pizzaVisible; pizzaBoxes.position.y = S.pizzaY;
  pizzaTable.visible = S.tableVisible; pedestal.visible = S.pedestalVisible; pedestal.scale.y = Math.max(0.001, S.pedestalRise);
  pizzaA.lid.rotation.x = -rx(S.lidOpen); pizzaB.lid.rotation.x = -rx(112);
  carryBoxes.visible = S.carryVisible;
  if (S.carryVisible) { const u = Msmooth((S.t-0.08)/0.45); carryBoxes.position.set(1.28 + (1-u)*1.37, 1.05, 0.34 + (1-u)*0.55); carryBoxes.rotation.y = rx(-8); }
  priceTag.visible = S.priceTag; tagString.visible = S.priceTag; if (S.priceTag) priceTag.lookAt(camera.position);
  practical.position.set(S.deskPosition[0]-1.06,1.48,S.deskPosition[2]-0.10); practical.intensity = S.id === 'scene6' || S.id === 'scene7' ? 24 : 14;
  screenGlow.position.set(S.deskPosition[0]+0.32,1.48,S.deskPosition[2]+0.32); screenGlow.visible = S.deskVisible;
  hideCoins();
  if (S.id === 'scene1') {
    coinFaceMat.color.set('#ffd75d'); coinSideMat.color.set('#c48220');
    for (let i = 0; i < 18; i++) { const r = coinSeeds[i], t = Math.max(0, Math.min(1, S.burst * 1.25 - i * 0.012)); const ang = r.a * Math.PI * 2;
      setCoin(i, S.station[0] + Math.cos(ang)*(0.35+t*(0.65+r.b*0.45)), 0.98 + t*(1.25+r.a*1.25) - t*t*0.18, S.station[2]-0.30 + Math.sin(ang)*0.50, 0.78+r.b*0.45, f+i*7); }
  } else if (S.dimCoins) {
    coinFaceMat.color.set('#8e7b51'); coinSideMat.color.set('#796238');
    for (let i = 0; i < 5; i++) setCoin(i, -0.85+i*0.16, 0.96+i%2*0.035, -0.58+(i%2)*0.10, 0.42, 0);
  } else if (S.id === 'scene4' && !S.afterFlash) {
    coinFaceMat.color.set('#ffd75d'); coinSideMat.color.set('#c48220');
    for (let i = 0; i < 12; i++) { const u = Math.max(0, Math.min(1, S.transfer*1.45-i*0.035)); setCoin(i, 0.32+(1.28-0.32)*u, 1.40+Math.sin(u*Math.PI)*0.55-0.22*u, -0.70+(0.34+0.70)*u, 0.65, f+i*5); }
  } else if (S.bridge > 0) {
    coinFaceMat.color.set('#ffd75d'); coinSideMat.color.set('#c48220');
    const start = [S.deskPosition[0]+0.32,1.50,S.deskPosition[2]+0.37], end = [S.station[0],1.52,S.station[2]];
    for (let i = 0; i < 22; i++) { const u = i/21, show = Math.max(0, Math.min(1, S.bridge*1.35-u*0.35)); if (show <= 0) continue;
      setCoin(i, start[0]+(end[0]-start[0])*u, start[1]+(end[1]-start[1])*u+Math.sin(u*Math.PI)*0.82+Math.sin(f*.08+i)*0.018, start[2]+(end[2]-start[2])*u, (0.62+0.15*Math.sin(u*Math.PI))*show, f+i*3); }
  }
  coins.instanceMatrix.needsUpdate = true;
}
const Msmooth = (t) => { t=Math.max(0,Math.min(1,t));return t*t*(3-2*t); };
const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0=o.visible;o.visible=false;return; }
      o.material = o.userData.nd || ndMat;
    } else { o.material=o.userData.mat0;if(o.userData.vis0!==undefined){o.visible=o.userData.vis0;delete o.userData.vis0;} }
  });
};

window.renderFrame = (f) => {
  const S0 = shotAt(f), L = lightFor(S0), C = camAt(f); applyLight(L);
  camera.position.set(...C.pos); camera.up.set(0,1,0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll||0)); camera.fov=C.fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  const S = worldAt(f); worldState(S,f); placeSun(L,new THREE.Vector3(...(C.shadowAt||C.look)));
  drawActors(actorsAt(f,T),camera);
  renderer.setRenderTarget(rtColor);renderer.setClearColor(0x000000,1);renderer.clear();renderer.render(scene,camera);
  inkU.flash.value=C.flash||0;inkU.sat.value=L.sat;inkU.gain.value.set(L.gain||'#ffffff');inkU.vig.value=L.vig;
  renderer.setRenderTarget(null);renderer.render(inkScene,fsCam);
  drawOverlay(overlayAt(f),f);renderer.autoClear=false;renderer.clearDepth();renderer.render(overlayScene,overlayCam);renderer.autoClear=true;
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;