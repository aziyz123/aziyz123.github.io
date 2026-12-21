/* Jang xaritasi — haqiqiy 3D rejim (three.js, WebGL).
   Ssenariy modeli (model, groupsNow, cam) 2D bilan bir xil; bu modul faqat chizishni almashtiradi.
   Natija J3.cv (WebGL canvas) ko'rinishida 2D canvas'ga ko'chiriladi, shuning uchun yozib olish, yozuvlar va ovoz o'zgarmaydi. */
import * as THREE from './vendor/three.module.min.js';

const J3 = window.J3 = { on: false, ready: false, cv: null };
const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const mixn = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeIO = x => { x = clamp(x, 0, 1); return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };

// ---------- shovqin ----------
function hash(ix, iy){ let h = (ix * 374761393 + iy * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, y){ const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  return mixn(mixn(hash(ix, iy), hash(ix + 1, iy), sx), mixn(hash(ix, iy + 1), hash(ix + 1, iy + 1), sx), sy); }
function fbm(x, y, o){ let a = .5, s = 0, n = 0; for(let i = 0; i < (o || 3); i++){ s += vnoise(x, y) * a; n += a; x *= 2.03; y *= 2.03; a *= .5; } return s / n; }

// ---------- geometriya yordamchilari ----------
function fin(g, x, y, z, c, t, rx, ry, rz){ if(rx) g.rotateX(rx); if(ry) g.rotateY(ry); if(rz) g.rotateZ(rz); g.translate(x, y, z); return { g, c: new THREE.Color(c), t: !!t }; }
const box = (w, h, d, x, y, z, c, t, rx, ry, rz) => fin(new THREE.BoxGeometry(w, h, d), x, y, z, c, t, rx, ry, rz);
const sph = (r, x, y, z, c, t, sx, sy, sz) => { const g = new THREE.SphereGeometry(r, 8, 6); g.scale(sx || 1, sy || 1, sz || 1); return fin(g, x, y, z, c, t); };
const cyl = (rt, rb, h, x, y, z, c, t, rx, ry, rz, seg) => fin(new THREE.CylinderGeometry(rt, rb, h, seg || 6), x, y, z, c, t, rx, ry, rz);
const cone = (r, h, x, y, z, c, t, rx, ry, rz) => fin(new THREE.ConeGeometry(r, h, 6), x, y, z, c, t, rx, ry, rz);
function merge(parts){
  const gs = parts.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g; return g; });
  let n = 0; gs.forEach(g => n += g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  gs.forEach((g, i) => { const c = parts[i].t ? new THREE.Color(1, 1, 1) : parts[i].c, pa = g.attributes.position.array, na = g.attributes.normal.array;
    for(let j = 0; j < g.attributes.position.count; j++){ pos.set(pa.subarray(j * 3, j * 3 + 3), (o + j) * 3); nor.set(na.subarray(j * 3, j * 3 + 3), (o + j) * 3); col[(o + j) * 3] = c.r; col[(o + j) * 3 + 1] = c.g; col[(o + j) * 3 + 2] = c.b; }
    o += g.attributes.position.count; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere();
  return geo;
}
const SKIN = '#d9ad82', STEEL = '#9da3ab', WOOD = '#6b4a24', DARK = '#2b2118';
// har bir tur: tint (tomon rangida) va neutral qismlar; model +x ga qaragan, oyoq y=0
const MODELS = {
  piyoda: () => [box(.2, .55, .18, 0, .28, .11, DARK), box(.2, .55, .18, 0, .28, -.11, DARK), box(.34, .55, .5, 0, .83, 0, 0, 1), sph(.17, 0, 1.28, 0, SKIN), sph(.2, 0, 1.33, 0, STEEL, 0, 1, .6, 1),
    cyl(.025, .025, 1.9, .18, 1.0, -.34, WOOD), cone(.06, .22, .18, 2.05, -.34, STEEL), sph(.3, .26, .85, .22, 0, 1, .22, 1, 1), sph(.07, .36, .85, .22, '#d6c27a', 0, .6, 1, 1)],
  kamonchi: () => [box(.2, .55, .18, 0, .28, .11, DARK), box(.2, .55, .18, 0, .28, -.11, DARK), box(.34, .55, .5, 0, .83, 0, 0, 1), sph(.17, 0, 1.28, 0, SKIN), sph(.2, 0, 1.33, 0, 0, 1, 1, .6, 1),
    fin(new THREE.TorusGeometry(.62, .03, 5, 12, Math.PI), .3, 1.0, .2, WOOD, 0, 0, 0, -Math.PI / 2), cyl(.008, .008, 1.24, .3, 1.0, .2, '#eee', 0), cyl(.07, .07, .5, -.22, 1.05, -.2, '#5a3b1c', 0, 0, 0, .3)],
  miltiqchi: () => [box(.2, .55, .18, 0, .28, .11, DARK), box(.2, .55, .18, 0, .28, -.11, DARK), box(.34, .55, .5, 0, .83, 0, 0, 1), box(.36, .05, .06, 0, .85, 0, '#f2f2f2', 0, .0, 0, .85), box(.36, .05, .06, 0, .85, 0, '#f2f2f2', 0, 0, 0, -.85),
    sph(.17, 0, 1.28, 0, SKIN), cyl(.13, .13, .34, 0, 1.55, 0, '#23232b'), cyl(.135, .135, .08, 0, 1.43, 0, 0, 1), cyl(.022, .022, 1.7, .22, 1.0, .26, '#4a3217', 0, 0, 0, -.25), cone(.03, .2, .5, 1.84, .26, STEEL, 0, 0, 0, -.25)],
  otliq: () => { const B = '#7a512c'; return [sph(.5, 0, .95, 0, B, 0, 1.4, .62, .58), cyl(.14, .21, .75, .62, 1.3, 0, B, 0, 0, 0, -.6), sph(.17, .98, 1.56, 0, B, 0, 1.6, .8, .7),
    cyl(.06, .05, .75, .38, .38, .2, '#3d2814'), cyl(.06, .05, .75, .38, .38, -.2, '#3d2814'), cyl(.06, .05, .75, -.38, .38, .2, '#3d2814'), cyl(.06, .05, .75, -.38, .38, -.2, '#3d2814'),
    cyl(.05, .02, .65, -.78, .86, 0, '#1f150c', 0, 0, 0, .9), box(.55, .07, .6, .05, 1.22, 0, 0, 1), box(.28, .5, .38, .05, 1.5, 0, 0, 1), sph(.14, .07, 1.93, 0, SKIN), sph(.17, .07, 1.97, 0, STEEL, 0, 1, .6, 1),
    cyl(.02, .02, 2.6, .55, 1.85, .32, WOOD, 0, 0, 0, -1.3), cone(.05, .24, 1.7, 2.45, .32, STEEL, 0, 0, 0, -1.3)]; },
  top: () => [box(1.7, .12, .34, 0, .52, 0, '#5a3b1c'), cyl(.17, .21, 1.6, .4, .75, 0, '#2a2c32', 0, 0, 0, -Math.PI / 2 + .12), cyl(.23, .23, .12, 1.18, .83, 0, '#3a3d45', 0, 0, 0, -Math.PI / 2 + .12),
    cyl(.44, .44, .1, 0, .44, .42, '#6b4a24', 0, Math.PI / 2, 0, 0, 10), cyl(.44, .44, .1, 0, .44, -.42, '#6b4a24', 0, Math.PI / 2, 0, 0, 10), box(.6, .16, .4, -.4, .66, 0, 0, 1), box(.5, .2, .3, -.8, .62, 0, '#3a2a14')],
  fil: () => { const G = '#8b8378', G2 = '#756e64'; return [sph(1, 0, 1.9, 0, G, 0, 1.5, 1.0, .95), cyl(.28, .25, 1.3, .9, .65, .5, G), cyl(.28, .25, 1.3, .9, .65, -.5, G), cyl(.28, .25, 1.3, -.9, .65, .5, G), cyl(.28, .25, 1.3, -.9, .65, -.5, G),
    sph(.58, 1.95, 2.25, 0, G), cyl(.2, .3, .9, 2.45, 1.8, 0, G, 0, 0, 0, .55), cyl(.13, .2, .8, 2.85, 1.15, 0, G, 0, 0, 0, .2), sph(.5, 1.55, 2.4, .8, G2, 0, .15, 1, .9), sph(.5, 1.55, 2.4, -.8, G2, 0, .15, 1, .9),
    cone(.07, .8, 2.5, 1.85, .3, '#f4efe0', 0, 0, 0, -1.2), cone(.07, .8, 2.5, 1.85, -.3, '#f4efe0', 0, 0, 0, -1.2), box(1.4, .75, 1.05, 0, 3.3, 0, 0, 1), cone(.95, .55, 0, 3.97, 0, 0, 1, 0, Math.PI / 4), sph(.18, .3, 3.2, 0, SKIN)]; },
  fallen: () => [box(.95, .16, .45, 0, .1, 0, 0, 1), sph(.16, .6, .16, 0, SKIN), cyl(.02, .02, 1.2, -.2, .2, .35, WOOD, 0, 0, 0, Math.PI / 2 - .2)]
};
const KSCALE = { piyoda: 2.0, kamonchi: 2.0, miltiqchi: 2.0, otliq: 1.55, top: 1.9, fil: 1.7, fallen: 1.9 };
const CLUSTER = { piyoda: 3, kamonchi: 3, miltiqchi: 3, otliq: 2, top: 1, fil: 1 };

// ---------- global holat ----------
let R, scene, cam3, sun, sky, fogCol, water = [], dummy, terrainMesh, treeMesh, flagList = [], decals = [], placesGroup, built = null;
let grid = null, GN = 0, G0 = -50, GS = .6;
let meshes = {}, arrowMesh, ballMesh, particles, PCAP = 5000, pbuf = {};
let fall = {}; // d -> {x,z}

function initGL(){
  try{
    J3.cv = document.createElement('canvas'); J3.cv.width = 540; J3.cv.height = 960;
    R = new THREE.WebGLRenderer({ canvas: J3.cv, antialias: true, alpha: false, powerPreference: 'high-performance' });
    if(!R.getContext()) return false;
    R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .92;
    scene = new THREE.Scene(); fogCol = new THREE.Color('#e4d3ad'); scene.fog = new THREE.Fog(fogCol, 200, 600);
    cam3 = new THREE.PerspectiveCamera(40, .5625, 1, 1200);
    scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x7a6a45, .7));
    sun = new THREE.DirectionalLight(0xffe2b0, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 20; sc.far = 330; sun.shadow.bias = -.0006; sun.shadow.normalBias = .15;
    scene.add(sun); scene.add(sun.target);
    // osmon
    const sg = new THREE.SphereGeometry(900, 24, 16), sm = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color('#3f78c4') }, hor: { value: new THREE.Color('#ecdcb6') }, sunDir: { value: new THREE.Vector3(-.5, .6, .4).normalize() } },
      vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; varying vec3 vp; void main(){ float h = clamp(vp.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, .55)); float s = max(dot(normalize(vp), sunDir), 0.0); c += vec3(1.0,.8,.5) * (pow(s, 40.0) * .55 + pow(s, 6.0) * .18); gl_FragColor = vec4(c, 1.0); }' });
    sky = new THREE.Mesh(sg, sm); scene.add(sky);
    dummy = new THREE.Object3D();
    // chang/tutun zarralari
    const pg = new THREE.BufferGeometry();
    pbuf.pos = new Float32Array(PCAP * 3); pbuf.size = new Float32Array(PCAP); pbuf.alpha = new Float32Array(PCAP); pbuf.col = new Float32Array(PCAP * 3);
    pg.setAttribute('position', new THREE.BufferAttribute(pbuf.pos, 3)); pg.setAttribute('size', new THREE.BufferAttribute(pbuf.size, 1)); pg.setAttribute('alpha', new THREE.BufferAttribute(pbuf.alpha, 1)); pg.setAttribute('pcol', new THREE.BufferAttribute(pbuf.col, 3));
    const pm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true,
      uniforms: { scale: { value: 500 }, fogColor: { value: fogCol }, fogNear: { value: 150 }, fogFar: { value: 420 } },
      vertexShader: 'attribute float size; attribute float alpha; attribute vec3 pcol; varying float va; varying vec3 vc; varying float vd; uniform float scale; void main(){ va = alpha; vc = pcol; vec4 mv = modelViewMatrix * vec4(position,1.0); vd = -mv.z; gl_PointSize = size * scale / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float va; varying vec3 vc; varying float vd; uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; void main(){ vec2 p = gl_PointCoord - .5; float d = length(p); if(d > .5) discard; float a = va * smoothstep(.5, .0, d); float f = smoothstep(fogNear, fogFar, vd); gl_FragColor = vec4(mix(vc, fogColor, f), a); }' });
    particles = new THREE.Points(pg, pm); particles.frustumCulled = false; particles.renderOrder = 5; scene.add(particles);
    // o'q va yadro
    const ag = new THREE.CylinderGeometry(.03, .03, 1.2, 4); ag.rotateX(Math.PI / 2);
    arrowMesh = new THREE.InstancedMesh(ag, new THREE.MeshBasicMaterial({ color: 0x3a2a14 }), 700); arrowMesh.frustumCulled = false; arrowMesh.count = 0; scene.add(arrowMesh);
    ballMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshStandardMaterial({ color: 0x181818, roughness: .5 }), 60); ballMesh.frustumCulled = false; ballMesh.count = 0; ballMesh.castShadow = true; scene.add(ballMesh);
    return true;
  }catch(e){ console.warn('3D yoqilmadi:', e); return false; }
}

// ---------- ssenariy → sahna ----------
function clearBuilt(){
  [terrainMesh, treeMesh, placesGroup].forEach(o => { if(o){ scene.remove(o); o.traverse && o.traverse(c => { if(c.geometry) c.geometry.dispose(); }); } });
  water.forEach(w => { scene.remove(w); w.geometry.dispose(); }); water = [];
  Object.keys(meshes).forEach(k => { ['tint', 'neut'].forEach(p => { const m = meshes[k][p]; if(m){ scene.remove(m); m.dispose && m.dispose(); } }); }); meshes = {};
  flagList.forEach(f => scene.remove(f.m)); flagList = []; decals.forEach(d => scene.remove(d.m)); decals = [];
  fall = {};
}
function polySmooth(pts, it){ let p = pts.map(a => [a[0], a[1]]); for(let k = 0; k < it; k++){ const q = [p[0]]; for(let i = 0; i < p.length - 1; i++){ q.push([p[i][0] * .75 + p[i + 1][0] * .25, p[i][1] * .75 + p[i + 1][1] * .25], [p[i][0] * .25 + p[i + 1][0] * .75, p[i][1] * .25 + p[i + 1][1] * .75]); } q.push(p[p.length - 1]); p = q; } return p; }
function distSeg(px, pz, a, b){ const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1, t = clamp(((px - a[0]) * dx + (pz - a[1]) * dz) / l2, 0, 1); return Math.hypot(px - (a[0] + dx * t), pz - (a[1] + dz * t)); }

function heightRaw(x, z, F){
  let h = (fbm(x * .04, z * .04, 3) - .5) * 1.8 + (fbm(x * .14 + 9, z * .14 + 4, 2) - .5) * .35;
  F.hills.forEach(f => { const r = f.r || 12, d = Math.hypot(x - f.x, z - f.y) / r; h += r * .16 * Math.exp(-d * d * 1.7); });
  F.mts.forEach(f => { const r = f.r || 8, d = Math.hypot(x - f.x, z - f.y) / (r * 1.3), ridge = 1 - Math.abs(fbm(x * .11, z * .11, 3) * 2 - 1); const e = Math.exp(-d * d * 2.1); h += r * 1.35 * e * (.62 + .6 * ridge) + r * .32 * e * (1 - Math.abs(fbm(x * .35 + 3, z * .35, 3) * 2 - 1)); });
  F.rivers.forEach(rv => { let md = 99; for(let i = 0; i < rv.p.length - 1; i++){ const dd = distSeg(x, z, rv.p[i], rv.p[i + 1]); if(dd < md) md = dd; } rv.last = md; const w = 1.9; h -= 1.15 * (1 - smooth(w * .5, w * 2.1, md)); });
  F.seas.forEach(sf => { const lvl = sf.y != null ? sf.y : 12, g = new THREE.PlaneGeometry(220, lvl + 70, 1, 1); g.rotateX(-Math.PI / 2);
    const sm = wmat.clone(); sm.map = wtex.clone(); sm.map.repeat.set(12, 5); sm.map.needsUpdate = true; J3.stex = sm.map;
    const m = new THREE.Mesh(g, sm); m.position.set(50, -.2, (lvl - 70) / 2); scene.add(m); water.push(m); });
  return h;
}
function sampleH(x, z){
  if(!grid) return 0;
  const gx = clamp((x - G0) / GS, 0, GN - 1.001), gz = clamp((z - G0) / GS, 0, GN - 1.001), ix = Math.floor(gx), iz = Math.floor(gz), fx = gx - ix, fz = gz - iz;
  const a = grid[iz * GN + ix], b = grid[iz * GN + ix + 1], c = grid[(iz + 1) * GN + ix], d = grid[(iz + 1) * GN + ix + 1];
  return mixn(mixn(a, b, fx), mixn(c, d, fx), fz);
}

function build(model){
  clearBuilt(); built = model;
  const sc = model.sc, feats = sc.features || [];
  const F = { hills: feats.filter(f => f.type === 'hill'), mts: feats.filter(f => f.type === 'mountain'), rivers: feats.filter(f => f.type === 'river' && f.pts && f.pts.length > 1).map(f => ({ f, p: polySmooth(f.pts, 2) })), seas: feats.filter(f => f.type === 'sea'), forests: feats.filter(f => f.type === 'forest'), places: feats.filter(f => f.type === 'place') };
  const terr = (sc.terrain || '').toLowerCase(), desert = /cho'l|sahro|qum|desert/.test(terr), snowy = /qor|tog'/.test(terr);
  GN = Math.round(200 / GS) + 1; grid = new Float32Array(GN * GN);
  for(let iz = 0; iz < GN; iz++) for(let ix = 0; ix < GN; ix++) grid[iz * GN + ix] = heightRaw(G0 + ix * GS, G0 + iz * GS, F);
  // relyef geometriyasi
  const pos = new Float32Array(GN * GN * 3), col = new Float32Array(GN * GN * 3), idx = [];
  const grassA = new THREE.Color(desert ? '#c9a964' : '#789638'), grassB = new THREE.Color(desert ? '#b08b4e' : '#9f9448'), rock = new THREE.Color('#756a53'), snow = new THREE.Color('#f1f3f4'), mud = new THREE.Color('#b9a778'), forestC = new THREE.Color('#566b33'), tmp = new THREE.Color();
  for(let iz = 0; iz < GN; iz++) for(let ix = 0; ix < GN; ix++){
    const i = iz * GN + ix, x = G0 + ix * GS, z = G0 + iz * GS, h = grid[i];
    pos[i * 3] = x; pos[i * 3 + 1] = h; pos[i * 3 + 2] = z;
    const hx = grid[iz * GN + Math.min(GN - 1, ix + 1)] - grid[iz * GN + Math.max(0, ix - 1)], hz = grid[Math.min(GN - 1, iz + 1) * GN + ix] - grid[Math.max(0, iz - 1) * GN + ix], slope = Math.hypot(hx, hz) / (2 * GS);
    const n1 = fbm(x * .07, z * .07, 3), n2 = fbm(x * .5, z * .5, 2);
    tmp.copy(grassA).lerp(grassB, smooth(.35, .65, n1)); tmp.multiplyScalar(.92 + n2 * .16);
    F.forests.forEach(f => { const d = Math.hypot(x - f.x, z - f.y) / (f.r || 10); if(d < 1.15) tmp.lerp(forestC, (1 - smooth(.5, 1.15, d)) * .8); });
    if(h < -.35) tmp.lerp(mud, smooth(-.35, -1.0, h) * .9);
    else if(h < .1) tmp.lerp(mud, .4 * smooth(.1, -.35, h));
    if(slope > .3) tmp.lerp(rock, smooth(.3, .75, slope));
    if(h > 6.2 && slope < .95) tmp.lerp(snow, smooth(6.2, 9.5, h + n2 * 1.5) * (snowy ? 1 : .8));
    col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b;
  }
  for(let iz = 0; iz < GN - 1; iz++) for(let ix = 0; ix < GN - 1; ix++){ const a = iz * GN + ix, b = a + 1, c = a + GN, d = c + 1; idx.push(a, c, b, b, c, d); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3)); tg.setIndex(idx); tg.computeVertexNormals();
  terrainMesh = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96, metalness: 0 })); terrainMesh.receiveShadow = true; scene.add(terrainMesh);
  // suv: daryo lentasi va dengiz
  const wtex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#4b88b8'; g.fillRect(0, 0, 128, 128);
    for(let i = 0; i < 70; i++){ g.strokeStyle = 'rgba(255,255,255,' + (.1 + Math.random() * .25) + ')'; g.lineWidth = 1 + Math.random() * 2; const x = Math.random() * 128, y = Math.random() * 128; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 14 + Math.random() * 26, y + (Math.random() - .5) * 3); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  J3.wtex = wtex;
  const wmat = new THREE.MeshStandardMaterial({ map: wtex, color: 0xffffff, transparent: true, opacity: .88, roughness: .25, metalness: .2, emissive: 0x0a2236, emissiveIntensity: .35 });
  F.rivers.forEach(rv => {
    const p = rv.p, n = p.length, v = [], uv = [], id = []; let acc = 0;
    for(let i = 0; i < n; i++){
      const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)]; let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      if(i) acc += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      const w = 1.7; v.push(p[i][0] - dz * w, -.3, p[i][1] + dx * w, p[i][0] + dz * w, -.3, p[i][1] - dx * w); uv.push(0, acc / 5, 1, acc / 5);
      if(i < n - 1){ const q = i * 2; id.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(id); g.computeVertexNormals();
    const m = new THREE.Mesh(g, wmat); m.receiveShadow = true; scene.add(m); water.push(m);
  });
  F.seas.forEach(s => { const lvl = s.y != null ? s.y : 12, g = new THREE.PlaneGeometry(150, lvl + 70, 1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, wmat); m.position.set(50, -.2, (lvl - 70) / 2 + 0); m.position.z = -35 + (lvl) / 2 - 0; m.scale.set(1, 1, 1); g.translate(0, 0, 0); m.position.z = (lvl - (lvl + 70) / 2); scene.add(m); water.push(m); });
  // o'rmonlar
  const tparts = [cyl(.12, .16, .8, 0, .4, 0, '#5a3b1c'), cone(.75, 1.4, 0, 1.4, 0, '#ffffff', 1), cone(.6, 1.2, 0, 2.1, 0, '#ffffff', 1)];
  const tg2 = merge([tparts[0], tparts[1], tparts[2]]); const ntree = F.forests.length * 80;
  if(ntree){ treeMesh = new THREE.InstancedMesh(tg2, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, flatShading: true }), ntree); treeMesh.castShadow = true; treeMesh.receiveShadow = true; let ti = 0; const c = new THREE.Color();
    F.forests.forEach((f, fi) => { const rr = mulb(11 + fi); for(let i = 0; i < 80; i++){ const a = rr() * TAU, d = Math.sqrt(rr()) * (f.r || 10), x = f.x + Math.cos(a) * d, z = f.y + Math.sin(a) * d * .8, s = .8 + rr() * .9;
      dummy.position.set(x, sampleH(x, z), z); dummy.rotation.set(0, rr() * TAU, 0); dummy.scale.set(s, s * (.9 + rr() * .5), s); dummy.updateMatrix(); treeMesh.setMatrixAt(ti, dummy.matrix); c.setHSL(.27 + rr() * .06, .38 + rr() * .1, .26 + rr() * .1); treeMesh.setColorAt(ti++, c); } });
    scene.add(treeMesh); }
  // joylar: qal'a, shahar, qishloq
  placesGroup = new THREE.Group();
  F.places.forEach(f => {
    const g = new THREE.Group(), y0 = sampleH(f.x, f.y), mat = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: .9, flatShading: true }), dome = new THREE.MeshStandardMaterial({ color: 0x3a7ea1, roughness: .5, flatShading: true });
    if(f.kind === 'fort'){ const b = new THREE.Mesh(new THREE.BoxGeometry(5, 2.6, 5), mat); b.position.y = 1.3; g.add(b); [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]].forEach(p => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.7, .8, 3.8, 8), mat); t.position.set(p[0], 1.9, p[1]); g.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(.9, .9, 8), new THREE.MeshStandardMaterial({ color: 0x9a4a2a, flatShading: true })); c.position.set(p[0], 4.2, p[1]); g.add(c); }); }
    else if(f.kind === 'village'){ for(let i = 0; i < 5; i++){ const rr = mulb(i + 5), h = new THREE.Mesh(new THREE.BoxGeometry(1.3, .9, 1.1), mat), r = new THREE.Mesh(new THREE.ConeGeometry(1.05, .8, 4), new THREE.MeshStandardMaterial({ color: 0x8a4a28, flatShading: true })); const x = (rr() - .5) * 5, z = (rr() - .5) * 5; h.position.set(x, .45, z); r.position.set(x, 1.3, z); r.rotation.y = Math.PI / 4; g.add(h, r); } }
    else { for(let i = 0; i < 9; i++){ const rr = mulb(i + 2), w = 1.4 + rr() * 1.2, hh = 1 + rr() * 1.4, b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, w), mat); const x = (rr() - .5) * 7, z = (rr() - .5) * 7; b.position.set(x, hh / 2, z); g.add(b); }
      const d = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8, 0, TAU, 0, Math.PI / 2), dome); d.position.set(0, 2.4, 0); g.add(d); const m = new THREE.Mesh(new THREE.CylinderGeometry(.18, .25, 4, 6), mat); m.position.set(2.2, 2, 1.6); g.add(m); }
    g.position.set(f.x, y0, f.y); g.traverse(o => { if(o.isMesh){ o.castShadow = true; o.receiveShadow = true; } }); placesGroup.add(g);
  });
  scene.add(placesGroup);
  // jangchi turlari (instanced)
  const cnt = {};
  model.order.forEach(id => { const g = model.groups[id]; cnt[g.kind] = (cnt[g.kind] || 0) + g.dots.length * (CLUSTER[g.kind] || 1); cnt.fallen = (cnt.fallen || 0) + g.dots.length * (CLUSTER[g.kind] || 1); });
  Object.keys(cnt).forEach(kind => {
    const parts = (MODELS[kind] || MODELS.piyoda)(), tint = parts.filter(p => p.t), neut = parts.filter(p => !p.t), cap = cnt[kind] + 4;
    const mk = (ps, isTint) => { if(!ps.length) return null; const m = new THREE.InstancedMesh(merge(ps), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, metalness: .04, flatShading: true }), cap); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; if(isTint){ m.setColorAt(0, new THREE.Color(1, 1, 1)); } scene.add(m); return m; };
    meshes[kind] = { tint: mk(tint, true), neut: mk(neut, false) };
  });
  // bayroqlar va zona
  model.order.forEach(id => {
    const g = model.groups[id]; if(SYM[g.kind]) return;
    const geo = new THREE.PlaneGeometry(2.6, 1.5, 8, 3), m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .7 })); m.castShadow = true; m.frustumCulled = false; scene.add(m);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 5, 5), new THREE.MeshStandardMaterial({ color: 0x3a2c10 })); m.userData.pole = pole; scene.add(pole);
    flagList.push({ id, m, pole });
    const xs = g.dots.map(q => q.ox), ys = g.dots.map(q => q.oy), rx = (Math.max(...xs) - Math.min(...xs)) / 2 + 2, ry = (Math.max(...ys) - Math.min(...ys)) / 2 + 2;
    const dg = new THREE.CircleGeometry(1, 28); dg.rotateX(-Math.PI / 2); const dm = new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); dm.scale.set(rx, 1, ry); dm.renderOrder = 1; scene.add(dm);
    decals.push({ id, m: dm });
  });
}
function mulb(a){ return function(){ a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- kamera ----------
let lastYaw = 0;
function setCamera(cam, tm, k, W, H){
  const sts = model.stages, z = cam[2] || 1, cine = window.JV && JV.cine, bump = (window.JV && JV.bump) ? JV.bump(tm) : 0;
  const fov = 40; cam3.fov = fov; cam3.aspect = W / H; cam3.updateProjectionMatrix();
  let yaw = 9 * Math.sin(tm * .13 + 1) , pitch = 50 + 2.5 * Math.sin(tm * .19), dm = 1;
  if(k === -1){ const p = easeIO(tm / 4); yaw = mixn(-42, yaw, p); pitch = mixn(64, pitch, p); dm = mixn(1.18, 1, p); }
  else if(k === sts.length){ const p = easeIO((tm - model.outro.t0) / 6); yaw = mixn(yaw, 36, p); pitch = mixn(pitch, 62, p); dm = mixn(1, 1.3, p); }
  if(cine && bump > 0){ pitch -= 15 * bump; dm *= 1 - .26 * bump; yaw += 8 * bump; }
  const th = pitch * Math.PI / 180, ya = yaw * Math.PI / 180, visH = H / (Math.min(W, H) / 100) / z;
  const D = visH * Math.sin(th) / (2 * Math.tan(fov * Math.PI / 360)) * .62 * dm;
  const tx = cam[0], tz = cam[1], ty = sampleH(tx, tz) * .6 + 1;
  cam3.position.set(tx + Math.sin(ya) * Math.cos(th) * D, ty + Math.sin(th) * D, tz + Math.cos(ya) * Math.cos(th) * D);
  cam3.lookAt(tx, ty, tz); cam3.updateMatrixWorld(); lastYaw = ya;
  sun.position.set(tx - 52, ty + 85, tz + 36); sun.target.position.set(tx, ty, tz); sun.target.updateMatrixWorld();
  const fn = D * 1.5, ff = D * 4.2; scene.fog.near = fn; scene.fog.far = ff; particles.material.uniforms.fogNear.value = fn; particles.material.uniforms.fogFar.value = ff;
  particles.material.uniforms.scale.value = H * .5 / Math.tan(fov * Math.PI / 360);
  return D;
}

// ---------- asosiy chizish ----------
const SYMK = { top: 1, fil: 1 };
function P(i, x, y, z, s, a, r, g, b){ if(i >= PCAP) return i; const j = i * 3; pbuf.pos[j] = x; pbuf.pos[j + 1] = y; pbuf.pos[j + 2] = z; pbuf.size[i] = s; pbuf.alpha[i] = a; pbuf.col[j] = r; pbuf.col[j + 1] = g; pbuf.col[j + 2] = b; return i + 1; }

J3.draw = function(tm, k, cam, gn, W, H){
  if(!R) return;
  if(built !== model) build(model);
  if(J3.cv.width !== W || J3.cv.height !== H) R.setSize(W, H, false);
  const sc = model.sc, sts = model.stages, now = performance.now() / 1000;
  setCamera(cam, tm, k, W, H);
  if(J3.wtex){ J3.wtex.offset.y = -now * .35; }
  // sanoq
  const cc = {}; Object.keys(meshes).forEach(kd => { cc[kd] = 0; });
  if(meshes.fallen){ if(meshes.fallen.neut) meshes.fallen.neut.count = 0; if(meshes.fallen.tint) meshes.fallen.tint.count = 0; }
  sky.position.copy(cam3.position); if(J3.stex) J3.stex.offset.y = -now * .12;
  const col = new THREE.Color(), dcol = new THREE.Color();
  let pi = 0, ai = 0, bi = 0;
  const FXr = FX;
  model.order.forEach(id => {
    const g = model.groups[id], st = gn[id]; if(!st) return;
    const kind = g.kind, sideCol = sc.sides[st.side].color; col.set(sideCol);
    const moving = k >= 0 && k < sts.length && sts[k].to[id] && (sts[k].to[id].x !== sts[k].from[id].x || sts[k].to[id].y !== sts[k].from[id].y);
    const fighting = st.alive < .99 && k >= 0 && k < sts.length && sts[k].to[id].alive < sts[k].from[id].alive;
    const ne = nearestEnemy(id, gn);
    let face = st.side === 0 ? -Math.PI / 2 : Math.PI / 2;
    if(ne && (ne.d < 55 || kind === 'top' || kind === 'miltiqchi' || kind === 'fil')) face = Math.atan2(ne.st.y - st.y, ne.st.x - st.x);
    else if(moving){ const t2 = sts[k].to[id], f2 = sts[k].from[id]; face = Math.atan2(t2.y - f2.y, t2.x - f2.x); }
    if(fighting) FXr.clash = true;
    if(moving && kind === 'otliq') FXr.hoof = true;
    const M = meshes[kind], F = meshes.fallen, cl = CLUSTER[kind] || 1, S = KSCALE[kind] || 1.2, cf = Math.cos(face), sf = Math.sin(face);
    // qo'shin zonasi va bayroq
    const dc = decals.find(d => d.id === id);
    if(dc){ dc.m.visible = st.alive > .03; if(dc.m.visible){ const h = sampleH(st.x, st.y); dc.m.position.set(st.x, h + .22, st.y); dc.m.material.color.copy(col); dc.m.material.opacity = .13 + .1 * st.alive; } }
    const fl = flagList.find(f => f.id === id);
    if(fl){ fl.m.visible = fl.pole.visible = st.alive > .05; if(fl.m.visible){
      const fx = st.x, fz = st.y + g.top - 1.6, fh = sampleH(fx, fz); fl.pole.position.set(fx, fh + 2.5, fz); fl.m.position.set(fx + 1.3, fh + 4.3, fz); fl.m.material.color.copy(col);
      const pa = fl.m.geometry.attributes.position; for(let i = 0; i < pa.count; i++){ const x0 = i % 9; const u = x0 / 8; pa.setZ(i, Math.sin(now * 5 - x0 * .8 + st.x) * .28 * u); } pa.needsUpdate = true; fl.m.geometry.computeVertexNormals(); } }
    // qo'shin tarkibi
    const ext = Math.max.apply(null, g.dots.map(q => Math.abs(q.ox * Math.cos(face) + q.oy * Math.sin(face)))) + 1;
    g.dots.forEach(d => {
      if(d.rn >= st.alive){
        if(!SYMK[kind] && d.dwx == null){ d.dwx = st.x + d.ox; d.dwy = st.y + d.oy; d.dside = col.getHex(); }
        if(!SYMK[kind] && d.dwx != null && F && F.neut){
          for(let j = 0; j < cl; j++){ const a = d.ph + j * 2.1, ox = d.dwx + Math.cos(a) * .55 * (cl > 1), oz = d.dwy + Math.sin(a) * .55 * (cl > 1);
            if(F.neut.count >= F.neut.instanceMatrix.count) break; const i = F.neut.count++; dummy.position.set(ox, sampleH(ox, oz), oz); dummy.rotation.set(0, d.ph + j, 0); dummy.scale.setScalar(S); dummy.updateMatrix(); F.neut.setMatrixAt(i, dummy.matrix);
            if(F.tint){ F.tint.count = F.neut.count; dcol.setHex(d.dside).multiplyScalar(.42); F.tint.setMatrixAt(i, dummy.matrix); F.tint.setColorAt(i, dcol); } }
        }
        return;
      }
      d.dwx = null;
      let jx = 0, jy = 0, lift = 0, lean = 0;
      if(fighting){ jx = Math.sin(now * 9 + d.ph) * .55; jy = Math.cos(now * 8 + d.ph) * .55; lean = Math.sin(now * 8 + d.ph) * .25; lift = Math.max(0, Math.sin(now * 8 + d.ph * 2)) * .12; }
      else if(moving){ lift = Math.abs(Math.sin(now * (kind === 'otliq' ? 9 : 6) + d.ph)) * (kind === 'otliq' ? .22 : .14); }
      for(let j = 0; j < cl; j++){
        const a = d.ph + j * 2.1, rr = cl > 1 ? .55 : 0, wx = st.x + d.ox + jx + Math.cos(a) * rr + cf * lean * .5, wz = st.y + d.oy + jy + Math.sin(a) * rr + sf * lean * .5, h = sampleH(wx, wz);
        const yaw = -face + (hashf(d.ph + j) - .5) * .5, c = Math.cos(yaw), s2 = Math.sin(yaw), sc2 = S * (.93 + hashf(d.ph * 3 + j) * .14);
        const e = dummy.matrix.elements; e[0] = c * sc2; e[1] = 0; e[2] = -s2 * sc2; e[3] = 0; e[4] = 0; e[5] = sc2; e[6] = 0; e[7] = 0; e[8] = s2 * sc2; e[9] = 0; e[10] = c * sc2; e[11] = 0; e[12] = wx; e[13] = h + lift; e[14] = wz; e[15] = 1;
        if(M.neut){ const i = cc[kind]; if(i < M.neut.instanceMatrix.count){ M.neut.setMatrixAt(i, dummy.matrix); } }
        if(M.tint){ const i = cc[kind]; if(i < M.tint.instanceMatrix.count){ M.tint.setMatrixAt(i, dummy.matrix); col.set(sideCol); const vv = .9 + hashf(d.ph * 7 + j) * .2; dcol.copy(col).multiplyScalar(vv); M.tint.setColorAt(i, dcol); } }
        cc[kind]++;
      }
    });
    // --- effektlar ---
    if(moving && !SYMK[kind]){
      const t2 = sts[k].to[id], f2 = sts[k].from[id], ma = Math.atan2(t2.y - f2.y, t2.x - f2.x), dx = Math.cos(ma), dz = Math.sin(ma), cav = kind === 'otliq', n = cav ? 30 : 16;
      for(let i = 0; i < n; i++){ const q = (now * (cav ? .55 : .4) + i / n) % 1, side = Math.sin(i * 12.9 + id.length) * ext * .8, px = st.x - dx * (ext + q * 8) - dz * side, pz = st.y - dz * (ext + q * 8) + dx * side; pi = P(pi, px, sampleH(px, pz) + .5 + q * 2.2, pz, (cav ? 2.6 : 1.8) + q * (cav ? 6 : 4), (cav ? .3 : .2) * (1 - q), .83, .74, .55); }
    }
    if(fighting){ for(let i = 0; i < 14; i++){ const q = (now * .5 + i / 14) % 1, a = hashf(i * 3.1 + st.x) * TAU, rad = hashf(i * 7.7) * ext * .9, px = st.x + Math.cos(a) * rad, pz = st.y + Math.sin(a) * rad * .7; pi = P(pi, px, sampleH(px, pz) + .4 + q * 2.4, pz, 2.2 + q * 4.5, .22 * (1 - q) * st.alive, .72, .62, .44); } }
    if((kind === 'top' || kind === 'miltiqchi' || kind === 'kamonchi') && ne && k >= 0 && k < sts.length && st.alive > .04){
      const gun = kind === 'top', bow = kind === 'kamonchi', range = gun ? 60 : bow ? 40 : 30;
      if(ne.d <= range){
        if(gun) FXr.boom = true; else FXr.volley = true;
        const cyc = gun ? 3.4 : bow ? 2.6 : 2.4;
        g.dots.forEach(d => {
          if(d.rn >= st.alive || (!gun && d.rn > (bow ? .4 : .3))) return;
          const ph = (((tm + (bow ? d.rn * .9 : d.ph * .8)) % cyc) + cyc) % cyc, bx = st.x + d.ox, bz = st.y + d.oy, bh = sampleH(bx, bz), tx = ne.st.x + d.ox * .85, tz = ne.st.y + d.oy * .85, ang2 = Math.atan2(tz - bz, tx - bx);
          if(bow){ if(ph < .95 && ai < 700){ const q = ph / .95, arc = Math.min(14, Math.hypot(tx - bx, tz - bz) * .35), P0 = u => [mixn(bx, tx, u), bh + 1.3 + mixn(0, sampleH(tx, tz) - bh, u) + Math.sin(Math.PI * u) * arc, mixn(bz, tz, u)]; const p = P0(q), p2 = P0(Math.min(1, q + .03));
              dummy.position.set(p[0], p[1], p[2]); dummy.lookAt(p2[0], p2[1], p2[2]); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); arrowMesh.setMatrixAt(ai++, dummy.matrix); } return; }
          const mx = bx + Math.cos(ang2) * (gun ? 1.9 : 1.3), mz = bz + Math.sin(ang2) * (gun ? 1.9 : 1.3), my = bh + (gun ? 1.15 : 1.5);
          if(ph < .14) pi = P(pi, mx, my, mz, gun ? 5 : 2.6, .95, 1, .78, .32);
          if(ph < 1.9){ const q = ph / 1.9; pi = P(pi, mx + Math.cos(ang2) * q * 2.5, my + q * 3, mz + Math.sin(ang2) * q * 2.5, (gun ? 2.2 : 1.4) + q * (gun ? 7 : 4), .5 * (1 - q), .86, .86, .86); }
          if(gun){
            if(ph < .75 && bi < 60){ const q = ph / .75, bxp = mixn(mx, tx, q), bzp = mixn(mz, tz, q); dummy.position.set(bxp, mixn(my, sampleH(tx, tz) + .6, q) + Math.sin(Math.PI * q) * 7, bzp); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); ballMesh.setMatrixAt(bi++, dummy.matrix); }
            else if(ph < 1.15){ const q = (ph - .75) / .4; pi = P(pi, tx, sampleH(tx, tz) + 1 + q * 2, tz, 3 + q * 8, .85 * (1 - q), 1, .55, .18); pi = P(pi, tx, sampleH(tx, tz) + 1.2 + q * 3, tz, 4 + q * 9, .55 * (1 - q), .28, .24, .2); }
            else if(ph < 2.4){ const q = (ph - 1.15) / 1.25; pi = P(pi, tx, sampleH(tx, tz) + 1.5 + q * 5, tz, 5 + q * 9, .38 * (1 - q), .33, .28, .22); }
          }
        });
      }
    }
  });
  // oxirgi sanoq
  Object.keys(meshes).forEach(kd => { const m = meshes[kd], n = kd === 'fallen' ? m.neut && m.neut.count : cc[kd]; ['neut', 'tint'].forEach(p => { const mm = m[p]; if(!mm) return; mm.count = n || 0; mm.instanceMatrix.needsUpdate = true; if(mm.instanceColor) mm.instanceColor.needsUpdate = true; }); });
  arrowMesh.count = ai; arrowMesh.instanceMatrix.needsUpdate = true; ballMesh.count = bi; ballMesh.instanceMatrix.needsUpdate = true;
  // chang zarralari osmonda ham
  for(let i = 0; i < 24; i++){ const q = (now * .03 * (1 + i % 3) + i * .137) % 1, px = cam[0] - 35 + hashf(i * 5.1) * 70 + Math.sin(now * .4 + i) * 2, pz = cam[1] - 35 + hashf(i * 8.3) * 70; pi = P(pi, px, sampleH(px, pz) + 2 + q * 7, pz, .9, .16, 1, .93, .75); }
  const pgeo = particles.geometry; for(let i = pi; i < Math.min(PCAP, pi + 1); i++) pbuf.alpha[i] = 0;
  ['position', 'size', 'alpha', 'pcol'].forEach(a => pgeo.attributes[a].needsUpdate = true); pgeo.setDrawRange(0, pi);
  // fon: osmon rangi daryo uchun
  R.render(scene, cam3);
};
function hashf(x){ const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// ---------- ekran proyeksiyasi ----------
const vtmp = new THREE.Vector3();
J3.proj = function(x, z, lift){ if(!R) return [0, 0]; vtmp.set(x, sampleH(x, z) + (lift || 0), z).project(cam3); if(vtmp.z > 1) return [-9999, -9999]; return [(vtmp.x * .5 + .5) * J3.cv.width, (1 - (vtmp.y * .5 + .5)) * J3.cv.height]; };

// ---------- 2D qatlam: strelkalar, yulduz, nomlar, ramka ----------
J3.hud = function(tm, k, gn, W, H){
  const sc = model.sc, sts = model.stages, u = Math.min(W / 540, H / 960);
  // harakat strelkalari
  if(k >= 0 && k < sts.length && sts[k].arrows){
    const s = sts[k], p = (tm - s.t0) / (s.t1 - s.t0);
    if(p < .75) s.moves.forEach(m => {
      const a = s.from[m.g]; if(!a) return;
      ctx.save(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3.2 * u; ctx.lineCap = 'round'; ctx.setLineDash([9 * u, 7 * u]); ctx.lineDashOffset = -tm * 24;
      ctx.beginPath(); let last = null, prev = null;
      for(let i = 0; i <= 14; i++){ const q = i / 14, pt = J3.proj(mixn(a.x, m.to[0], q), mixn(a.y, m.to[1], q), .5); if(i) ctx.lineTo(pt[0], pt[1]); else ctx.moveTo(pt[0], pt[1]); prev = last; last = pt; }
      ctx.stroke(); ctx.setLineDash([]);
      if(prev){ const ang = Math.atan2(last[1] - prev[1], last[0] - prev[0]); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.moveTo(last[0], last[1]); ctx.lineTo(last[0] - Math.cos(ang - .45) * 16 * u, last[1] - Math.sin(ang - .45) * 16 * u); ctx.lineTo(last[0] - Math.cos(ang + .45) * 16 * u, last[1] - Math.sin(ang + .45) * 16 * u); ctx.closePath(); ctx.fill(); }
      ctx.restore();
    });
  }
  // yulduz va nomlar
  model.order.forEach(id => { const g = model.groups[id], st = gn[id]; if(g.commander && st && st.alive > .05){ const pp = J3.proj(st.x, st.y, 5.2); if(pp[0] > -999 && typeof star === 'function') star(pp[0], pp[1], 11 * u); } });
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  (sc.features || []).forEach(f => {
    if(f.type === 'place' && f.name){ const pp = J3.proj(f.x, f.y, 5.5); ctx.font = '700 ' + Math.max(11, 15 * u) + 'px Georgia,serif'; ctx.lineWidth = 3.5 * u; ctx.strokeStyle = 'rgba(30,20,8,.85)'; ctx.fillStyle = '#fff3d4'; ctx.strokeText(f.name, pp[0], pp[1]); ctx.fillText(f.name, pp[0], pp[1]); }
    else if(f.type === 'river' && f.name && f.pts){ const q = f.pts[Math.floor(f.pts.length / 2)], pp = J3.proj(q[0] - 6, q[1], 1); ctx.font = 'italic ' + Math.max(11, 15 * u) + 'px Georgia'; ctx.lineWidth = 3.5 * u; ctx.strokeStyle = 'rgba(10,30,60,.8)'; ctx.fillStyle = '#d7ecff'; ctx.strokeText(f.name, pp[0], pp[1]); ctx.fillText(f.name, pp[0], pp[1]); }
  });
  ctx.restore();
  // ramka va kompas (kamera burilishiga qarab aylanadi)
  const m = Math.min(W, H) * .018; ctx.save(); ctx.strokeStyle = 'rgba(243,217,138,.8)'; ctx.lineWidth = Math.max(1.5, m * .18); ctx.strokeRect(m, m, W - 2 * m, H - 2 * m); ctx.strokeStyle = 'rgba(243,217,138,.4)'; ctx.strokeRect(m * 1.6, m * 1.6, W - 3.2 * m, H - 3.2 * m);
  const cr = Math.min(W, H) * .05, cx = W - m * 2 - cr * 1.3, cy = H * .27; ctx.translate(cx, cy); ctx.fillStyle = 'rgba(20,14,6,.55)'; ctx.beginPath(); ctx.arc(0, 0, cr * 1.15, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(243,217,138,.85)'; ctx.lineWidth = Math.max(1, cr * .06); ctx.stroke();
  ctx.rotate(-lastYaw); ctx.fillStyle = '#F3D98A'; ctx.beginPath(); ctx.moveTo(0, -cr); ctx.lineTo(cr * .22, 0); ctx.lineTo(-cr * .22, 0); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(243,217,138,.45)'; ctx.beginPath(); ctx.moveTo(0, cr); ctx.lineTo(cr * .22, 0); ctx.lineTo(-cr * .22, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#F3D98A'; ctx.font = '700 ' + cr * .5 + 'px Georgia'; ctx.textAlign = 'center'; ctx.fillText('SH', 0, -cr * 1.35); ctx.restore();
};

// ---------- ishga tushirish ----------
J3.ready = initGL();
if(J3.ready){ window.addEventListener('webglcontextlost', e => { e.preventDefault(); J3.ready = false; J3.on = false; }, false); }
window.dispatchEvent(new Event('j3ready'));
