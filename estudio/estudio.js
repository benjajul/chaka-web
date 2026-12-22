/* CHAKA · Estudio 3D "Visualiza tu diseño"
   Se carga solo al abrir la pestaña #estudio. Usa three.js (r147) desde jsDelivr.
   Productos modelados en código: no necesita archivos 3D externos.
   Medidas en centímetros. */
(function () {
'use strict';
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
const LIBS = [CDN + 'build/three.min.js', CDN + 'examples/js/controls/OrbitControls.js', CDN + 'examples/js/environments/RoomEnvironment.js'];
const cargar = src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
LIBS.reduce((p, src) => p.then(() => cargar(src)), Promise.resolve())
  .then(iniciar)
  .catch(() => { const l = document.getElementById('esLoad'); if (l) l.textContent = 'No se pudo cargar el visor 3D. Revisa tu conexión y recarga la página.'; });

function iniciar() {
const $ = id => document.getElementById(id);
const T = THREE, TAU = Math.PI * 2;
if (T.ColorManagement) T.ColorManagement.legacyMode = false;  // los colores hex del brandbook se leen como sRGB
const C = { verde: '#1D3C34', arena: '#D6D2C4', terracota: '#C07D58', blanco: '#F4F3EF', negro: '#1F2120' };

/* ------------------------------------------------------------------ catálogo */
const ICON = {
  taza: '<path d="M5 6h13v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z"/><path d="M18 9h2a2 2 0 0 1 0 6h-2"/>',
  tazon: '<path d="M4 4h15v14a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z"/><path d="M19 8h1.5a2.5 2.5 0 0 1 0 7H19"/>',
  magica: '<path d="M5 6h13v11a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="currentColor" fill-opacity=".35"/><path d="M18 9h2a2 2 0 0 1 0 6h-2"/><path d="M9 2c0 1.5 1.5 1.5 1.5 3M13 2c0 1.5 1.5 1.5 1.5 3"/>',
  schopero: '<path d="M6 3h11v17a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1z"/><path d="M17 7h2.5a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5H17"/><path d="M6 7h11"/>',
  lienzo: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M8 16l3-4 2 2 3-4"/>',
  chapita: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="5"/>',
  destapador: '<circle cx="12" cy="14" r="7"/><rect x="9" y="13" width="6" height="2" rx="1"/><circle cx="12" cy="4.5" r="2.5"/>',
  espejo: '<circle cx="12" cy="14" r="7"/><path d="M9 11l3-2M10 15l5-4"/><circle cx="12" cy="4.5" r="2.5"/>',
  mousepad: '<rect x="3" y="6" width="18" height="12" rx="3"/><ellipse cx="15" cy="12" rx="2" ry="3"/>',
  funda: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3.5 9h17"/><path d="M18 9v2"/>',
  polera: '<path d="M8 3l-5 3 2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>',
  poleron: '<path d="M9 5a3 3 0 0 1 6 0l5 3-2 9-2-1v5H8v-5l-2 1-2-9z"/><path d="M9 15h6l1 3H8z"/>',
  frasco: '<rect x="6" y="2" width="12" height="4" rx="1"/><path d="M6 6h12v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/><rect x="6" y="10" width="12" height="6"/>'
};
const V3 = { mug: [['Diseño', 0, 1.3], ['3/4', 1, 1.2], ['Asa', Math.PI / 2, 1.3], ['Arriba', .3, .55]] };
const P = {
  taza: { name: 'Taza 11 oz', icon: 'taza', print: () => [20, 8.5], tech: 'Sublimación', front: -Math.PI / 2, bg: 'none', varLabel: 'Color', variants: { 'Blanca': '#F7F6F2', 'Arena': C.arena, 'Verde CHAKA': C.verde, 'Terracota': C.terracota, 'Negra': C.negro }, views: V3.mug, note: 'El diseño envuelve la taza y deja libre la zona del asa.' },
  tazon: { name: 'Tazón 15 oz', icon: 'tazon', print: () => [23, 10], tech: 'Sublimación', front: -Math.PI / 2, bg: 'none', varLabel: 'Color', variants: { 'Blanco': '#F7F6F2', 'Arena': C.arena, 'Verde CHAKA': C.verde, 'Terracota': C.terracota, 'Negro': C.negro }, views: V3.mug, note: 'Más alto y con más área de impresión que la taza clásica.' },
  magica: { name: 'Taza mágica', icon: 'magica', print: () => [20, 8.5], tech: 'Sublimación sobre esmalte termosensible', front: -Math.PI / 2, bg: 'none', varLabel: 'Esmalte', variants: { 'Negro brillante': '#141615' }, views: V3.mug, calor: true, note: 'Negra en frío: con un líquido caliente aparece el diseño. Mueve “Temperatura” para verlo.' },
  schopero: { name: 'Schopero empavonado', icon: 'schopero', print: () => [21, 9], tech: 'Sublimación sobre vidrio esmerilado', front: -Math.PI / 2, bg: 'none', varLabel: 'Contenido', variants: { 'Con cerveza': 'cerveza', 'Vacío': 'vacio' }, views: [['Diseño', 0, 1.35], ['3/4', 1, 1.25], ['Asa', Math.PI / 2, 1.35], ['Arriba', .3, .6]], note: 'La tinta sobre vidrio esmerilado se ve más suave que en cerámica.' },
  lienzo: { name: 'Lienzo bastidor', icon: 'lienzo', print: () => lienzoSize(), tech: 'Impresión giclée', front: 0, bg: 'none', sizes: ['20x20', '30x40', '40x50', '50x70'], varLabel: 'Bastidor', variants: { '3,5 cm (galería)': 3.5, '2 cm (estándar)': 2 }, views: [['Frente', 0, 1.5], ['3/4', .7, 1.4], ['Canto', Math.PI / 2.3, 1.45], ['Pared', -.35, 1.25]], edge: true, note: 'Con bordes en espejo no se pierde nada del diseño en los cantos.' },
  chapita: { name: 'Chapita 58 mm', icon: 'chapita', print: () => [7, 7], tech: 'Papel y film, prensa', front: 0, bg: '#ffffff', varLabel: 'Reverso', variants: { 'Metal plata': '#c9ccd0', 'Metal cobre': '#b9805a', 'Metal dorado': '#c9a75c' }, views: [['Frente', 0, 1.45], ['3/4', .8, 1.2], ['Canto', Math.PI / 2, 1.5], ['Arriba', 0, .6]], note: 'Diseña en 70 mm: el anillo exterior se dobla hacia atrás. Mantén el texto dentro de 45 mm.' },
  destapador: { def: 0, name: 'Chapita llavero destapador', icon: 'destapador', print: () => [7, 7], tech: 'Papel y film, carcasa metálica', front: 0, bg: '#ffffff', flat: true, varLabel: 'Metal', variants: { 'Plata': '#c9ccd0', 'Negro': '#2a2c2b' }, views: [['3/4', .3, .85], ['Arriba', 0, .2], ['Bajo', .6, 1.15], ['Lado', 1.3, 1.0]], note: 'Se muestran dos unidades: el frente con tu diseño y el reverso con el destapador.' },
  espejo: { def: 0, name: 'Chapita llavero espejo', icon: 'espejo', print: () => [7, 7], tech: 'Papel y film, reverso espejo', front: 0, bg: '#ffffff', flat: true, varLabel: 'Carcasa', variants: { 'Blanca': '#F4F3EF', 'Negra': C.negro }, views: [['3/4', .3, .85], ['Arriba', 0, .2], ['Bajo', .6, 1.15], ['Lado', 1.3, 1.0]], note: 'Se muestran dos unidades: el frente con tu diseño y el reverso con espejo.' },
  mousepad: { name: 'Mousepad 22×18', icon: 'mousepad', print: () => [22, 18], tech: 'Sublimación sobre tela', front: 0, bg: '#ffffff', varLabel: 'Base', variants: { 'Goma negra': '#222524', 'Goma verde': C.verde }, views: [['Arriba', 0, .25], ['3/4', .6, .85], ['Escritorio', 0, 1.05], ['Canto', Math.PI / 2, 1.3]], note: 'Deja 5 mm de margen de seguridad: el borde va sellado.' },
  funda: { def: 0, name: 'Funda notebook', icon: 'funda', print: () => fundaSize(), tech: 'Sublimación sobre neopreno', front: 0, bg: '#ffffff', varLabel: 'Tamaño', variants: { '13 pulgadas': '13', '15 pulgadas': '15' }, views: [['3/4', .35, .8], ['Arriba', 0, .2], ['Escritorio', 0, 1.05], ['Canto', 1.2, 1.25]], note: 'El diseño cubre toda la cara frontal; el cierre recorre tres lados.' },
  polera: { name: 'Polera algodón', icon: 'polera', print: () => [30, 40], tech: 'Serigrafía / DTF', front: 0, bg: 'none', varLabel: 'Color tela', variants: { 'Blanca': '#F3F1EC', 'Arena': C.arena, 'Verde CHAKA': C.verde, 'Negra': C.negro, 'Terracota': C.terracota }, views: [['Frente', 0, 1.55], ['3/4', .55, 1.45], ['Detalle', 0, 1.45, .55], ['Costado', 1.1, 1.5]], cloth: true, note: 'Área máxima 30×40 cm. En tela oscura usa fondo transparente y colores claros.' },
  poleron: { name: 'Polerón canguro', icon: 'poleron', print: () => [28, 24], tech: 'Serigrafía / DTF', front: 0, bg: 'none', varLabel: 'Color tela', variants: { 'Verde CHAKA': C.verde, 'Arena': C.arena, 'Blanco': '#F3F1EC', 'Negro': C.negro, 'Terracota': C.terracota }, views: [['Frente', 0, 1.55], ['3/4', .55, 1.45], ['Detalle', 0, 1.45, .5], ['Costado', 1.1, 1.5]], cloth: true, note: 'Estampado de pecho de hasta 28×24 cm, sobre el bolsillo canguro.' },
  frasco: { name: 'Frasco Tierra de Composta', icon: 'frasco', print: () => [22, 7], tech: 'Etiqueta adhesiva', front: 0, bg: '#D6D2C4', varLabel: 'Tapa', variants: { 'Verde CHAKA': C.verde, 'Terracota': C.terracota, 'Madera': '#a07a52' }, views: [['Frente', 0, 1.4], ['3/4', .7, 1.25], ['Lateral', Math.PI / 2, 1.4], ['Arriba', 0, .55]], note: 'La etiqueta cubre ¾ del frasco y deja ver la composta.' }
};
const KEYS = Object.keys(P);
function lienzoSize() { const [a, b] = $('esSize').value.split('x').map(Number); const v = document.querySelector('[name=esOrient]:checked').value === 'v'; return v ? [Math.min(a, b), Math.max(a, b)] : [Math.max(a, b), Math.min(a, b)]; }
function fundaSize() { return curKey === 'funda' && variantValue('funda') === '15' ? [39, 28] : [35, 25]; }

$('esProds').innerHTML = KEYS.map((k, i) => `<label><input type="radio" name="esProd" value="${k}" ${i ? '' : 'checked'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[P[k].icon]}</svg><span>${P[k].name}</span></label>`).join('');
$('esSize').innerHTML = P.lienzo.sizes.map(s => `<option ${s === '30x40' ? 'selected' : ''}>${s}</option>`).join('');

/* ------------------------------------------------------------------ imagen del cliente */
let IMG = null, IMGNAME = 'Diseño de ejemplo', VECTOR = false;
const iso = new Image(); iso.src = 'logos/isotipo_verde_decoracion.png';
const isoClaro = new Image(); isoClaro.src = 'logos/isotipo_claro_decoracion.png';
function demoArt() {
  const c = document.createElement('canvas'); c.width = 2400; c.height = 1600; const x = c.getContext('2d');
  x.fillStyle = C.arena; x.fillRect(0, 0, 2400, 1600);
  x.fillStyle = C.terracota; x.beginPath(); x.arc(1700, 640, 300, 0, TAU); x.fill();
  const hill = (col, y, a) => { x.fillStyle = col; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(600, y - a, 1200, y + a, 1800, y - a * .4); x.bezierCurveTo(2100, y - a * .8, 2300, y, 2400, y - 20); x.lineTo(2400, 1600); x.lineTo(0, 1600); x.fill(); };
  hill('#2c5248', 1040, 160); hill(C.verde, 1180, 120);
  if (iso.complete && iso.naturalWidth) { const h = 820, w = h * iso.naturalWidth / iso.naturalHeight; x.drawImage(iso, 330, 270, w, h); }
  x.fillStyle = C.arena; x.textAlign = 'right'; x.font = '800 150px Raleway, sans-serif'; x.fillText('CHAKA', 2240, 1380);
  x.font = '600 58px Raleway, sans-serif'; x.fillText('VIDAS CONECTADAS', 2240, 1470);
  return c;
}
function setImage(src, name, dims, vector) {
  IMG = src; IMGNAME = name; VECTOR = !!vector; $('esFname').textContent = name; $('esFdims').textContent = dims;
  try { $('esThumb').src = src.toDataURL ? src.toDataURL('image/jpeg', .6) : src.src; } catch (e) { }
  refresh();
}
function loadDemo() { setImage(demoArt(), 'Diseño de ejemplo', '2400 × 1600 px · ejemplo CHAKA'); }
function loadFile(f) {
  if (!f || !/^image\//.test(f.type)) { status('Ese archivo no es una imagen. Usa PNG, JPG o SVG.'); return; }
  const r = new FileReader();
  r.onload = () => { const im = new Image(); im.onload = () => {
    const w = im.naturalWidth || 2000, h = im.naturalHeight || 2000;
    if (/svg/.test(f.type)) { const c = document.createElement('canvas'); const k = 3000 / Math.max(w, h); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); setImage(c, f.name, `${w} × ${h} (vector)`, true); return; }
    setImage(im, f.name, `${w} × ${h} px`);
  }; im.src = r.result; };
  r.readAsDataURL(f);
}
$('esFile').addEventListener('change', e => loadFile(e.target.files[0]));
$('esDemo').addEventListener('click', loadDemo);
const stage = $('esStage');
['dragenter', 'dragover'].forEach(t => stage.addEventListener(t, e => { e.preventDefault(); stage.classList.add('drag'); }));
['dragleave', 'drop'].forEach(t => stage.addEventListener(t, e => { e.preventDefault(); stage.classList.remove('drag'); }));
stage.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));

/* ------------------------------------------------------------------ composición del área de impresión */
const fitMode = () => document.querySelector('[name=esFit]:checked').value;
function compose(key) {
  const [wc, hc] = P[key].print(); const asp = wc / hc; const M = 2048;
  const W = Math.round(asp >= 1 ? M : M * asp), H = Math.round(asp >= 1 ? M / asp : M);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bg = $('esBg').value; if (bg !== 'none') { x.fillStyle = bg; x.fillRect(0, 0, W, H); }
  if (!IMG) return c;
  const iw = IMG.naturalWidth || IMG.width, ih = IMG.naturalHeight || IMG.height;
  const rot = +$('esRot').value, sw = rot % 180 ? ih : iw, sh = rot % 180 ? iw : ih;
  const fit = fitMode(), k = +$('esScale').value / 100;
  let sx, sy; if (fit === 'stretch') { sx = W / sw; sy = H / sh; } else { sx = sy = (fit === 'cover' ? Math.max : Math.min)(W / sw, H / sh); }
  x.save(); x.translate(W / 2 + (+$('esOx').value / 100) * W, H / 2 - (+$('esOy').value / 100) * H); x.rotate(rot * Math.PI / 180);
  const dw = (rot % 180 ? sy : sx) * iw * k, dh = (rot % 180 ? sx : sy) * ih * k;
  x.imageSmoothingQuality = 'high'; x.drawImage(IMG, -dw / 2, -dh / 2, dw, dh); x.restore();
  return c;
}

/* ------------------------------------------------------------------ motor 3D */
const cv = $('esView');
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.LinearToneMapping;
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(); scene.background = new T.Color('#E6E3DA');
const cam = new T.PerspectiveCamera(32, 1, .1, 3000);
const ctl = new T.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.autoRotateSpeed = 1.6;
if (T.RoomEnvironment) { const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(new T.RoomEnvironment(), .04).texture; }
scene.add(new T.HemisphereLight(0xffffff, 0xd6d2c4, .3));
const key = new T.DirectionalLight(0xfff8f0, .95); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; scene.add(key, key.target);
const fill = new T.DirectionalLight(0xe8f0ff, .35); scene.add(fill);
const ground = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShadowMaterial({ opacity: .2 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

const sRGB = t => { t.encoding = T.sRGBEncoding; t.anisotropy = R.capabilities.getMaxAnisotropy(); return t; };
const lin = h => new T.Color(h);
function bumpTex(fn, rep) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); const d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const p = i / 4, u = p % 256, v = p / 256 | 0; const n = fn(u, v); d.data[i] = d.data[i + 1] = d.data[i + 2] = n; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); return t; }
const BUMP = bumpTex((u, v) => 128 + 40 * Math.sin(u * 1.6) * Math.sin(v * 1.6) + Math.random() * 50 - 25, 14);
const RIB = bumpTex(u => 128 + 110 * Math.sin(u * TAU / 8), 1);
const std = o => new T.MeshPhysicalMaterial(Object.assign({ roughness: .5, metalness: 0, envMapIntensity: .32 }, o));
const mesh = (g, m) => new T.Mesh(g, m);
function remapUV(g, w, h, cx = 0, cy = 0) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - cx) / w + .5, (p.getY(i) - cy) / h + .5); uv.needsUpdate = true; }
function rrect(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
const lathe = (pts, n = 96) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n);
const shadowAll = g => g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
function setMap(m, c, fondo) {
  let src = c;
  if (fondo) { src = document.createElement('canvas'); src.width = c.width; src.height = c.height; const x = src.getContext('2d'); x.fillStyle = fondo; x.fillRect(0, 0, src.width, src.height); x.drawImage(c, 0, 0); }
  if (m.map) m.map.dispose(); m.map = sRGB(new T.CanvasTexture(src)); m.needsUpdate = true;
}
const bez = (p0, c, p1, n) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1); return [(1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * c[0] + t * t * p1[0], (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * c[1] + t * t * p1[1]]; });
function shapeFrom(pts) { const s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(p => s.lineTo(p[0], p[1])); s.closePath(); return s; }
function tube(pts, r, m, closed = false) { const cur = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(p[0], p[1], p[2])), closed); return mesh(new T.TubeGeometry(cur, Math.max(24, pts.length * 4), r, 8, closed), m); }

/* tazas */
function mug({ R: r, H, area, color, magic }) {
  const g = new T.Group(); const k = H / 9.5;
  const cer = std({ color: lin(color), roughness: magic ? .12 : .18, clearcoat: 1, clearcoatRoughness: .06, side: T.DoubleSide });
  g.add(mesh(lathe([[0, .5], [r - .9, .52], [r - .5, .62], [r - .34, 1], [r - .3, H - .3], [r - .22, H - .02], [r - .14, H + .02], [r - .06, H - .02], [r, H - .3], [r, .7], [r - .1, .15], [r - .25, .04], [r - .55, 0], [0, 0]], 128), cer));
  const h = mesh(new T.TorusGeometry(2.55 * k, .5 * Math.sqrt(k), 24, 64, Math.PI * 1.15), cer); h.rotation.z = -Math.PI * .575; h.position.set(r + .15, 4.9 * k, 0); h.scale.set(1, 1.05, .85); g.add(h);
  const th = area[0] / (r + .015), ts = Math.PI / 2 + (TAU - th) / 2;
  const pm = std({ transparent: true, roughness: .18, clearcoat: 1, clearcoatRoughness: .06, polygonOffset: true, polygonOffsetFactor: -2 });
  const pr = mesh(new T.CylinderGeometry(r + .015, r + .015, area[1], 160, 1, true, ts, th), pm); pr.position.y = (0.4 + H) / 2; g.add(pr);
  const cafe = mesh(new T.CylinderGeometry(r - .335, r - .335, .2, 64), std({ color: 0x2a1608, roughness: .04, clearcoat: 1 })); cafe.position.y = H - 1.4; cafe.visible = false; g.add(cafe);
  return { group: g, refresh(c) {
    if (magic) { const t = +$('esCalor').value / 100; cafe.visible = t > .02;
      const m = document.createElement('canvas'); m.width = c.width; m.height = c.height; const x = m.getContext('2d'); x.drawImage(c, 0, 0);
      x.globalCompositeOperation = 'destination-in'; const y0 = c.height * (1 - t), f = c.height * .08;
      const gr = x.createLinearGradient(0, y0 - f, 0, y0 + f); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      x.fillStyle = gr; x.fillRect(0, 0, m.width, m.height); c = m; }
    setMap(pm, c);
  } };
}
const BUILD = {
  taza: v => mug({ R: 4.1, H: 9.5, area: [20, 8.5], color: v }),
  tazon: v => mug({ R: 4.35, H: 12, area: [23, 10], color: v }),
  magica: v => mug({ R: 4.1, H: 9.5, area: [20, 8.5], color: v, magic: true }),
  schopero(v) {
    const g = new T.Group(), r = 4.3, H = 14.5;
    const vidrio = std({ color: 0xf2f5f2, roughness: .4, transparent: true, opacity: .62, depthWrite: false, side: T.DoubleSide });
    const vaso = mesh(lathe([[0, 0], [r - .4, 0], [r - .1, .1], [r, .4], [r, H - .2], [r - .08, H], [r - .3, H], [r - .38, H - .2], [r - .38, 1.95], [r - .8, 1.72], [0, 1.66]], 128), vidrio); vaso.renderOrder = 2; g.add(vaso);
    const h = mesh(new T.TorusGeometry(3.1, .72, 24, 64, Math.PI * 1.15), vidrio); h.rotation.z = -Math.PI * .575; h.position.set(r + .2, 7.6, 0); h.scale.set(1, 1.05, .85); h.renderOrder = 2; g.add(h);
    if (v === 'cerveza') {
      const cer = mesh(lathe([[0, 1.7], [r - .8, 1.75], [r - .42, 1.98], [r - .42, H - 2.7], [0, H - 2.7]], 96), std({ color: 0xc8811d, roughness: .08, clearcoat: 1, emissive: 0x3a1e02 })); g.add(cer);
      const esp = mesh(lathe([[0, H - 2.7], [r - .42, H - 2.7], [r - .42, H - .9], [r - 1, H - .55], [r - 2.5, H - .4], [0, H - .38]], 96), std({ color: 0xf6f0e1, roughness: .8, bumpMap: BUMP, bumpScale: .03 })); g.add(esp);
    }
    const th = 21 / (r + .02), ts = Math.PI / 2 + (TAU - th) / 2;
    const pm = std({ transparent: true, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2 });
    const pr = mesh(new T.CylinderGeometry(r + .02, r + .02, 9, 160, 1, true, ts, th), pm); pr.position.y = (1.95 + H) / 2; pr.renderOrder = 3; g.add(pr);
    return { group: g, refresh(c) { setMap(pm, c); } };
  },
  lienzo(v) {
    const g = new T.Group(); const [w, h] = P.lienzo.print(); const d = v;
    const mats = [0, 1, 2, 3].map(() => std({ roughness: .85 }));
    const front = std({ roughness: .8, bumpMap: BUMP, bumpScale: .015 }), back = std({ color: 0xcbbd9f, roughness: .95, bumpMap: BUMP, bumpScale: .02 });
    const box = mesh(new T.BoxGeometry(w, h, d), [mats[0], mats[1], mats[2], mats[3], front, back]); box.position.set(0, h / 2, 0); g.add(box);
    return { group: g, refresh(c) {
      const W = c.width, H = c.height, sw = Math.max(8, Math.round(d / w * W)), sh = Math.max(8, Math.round(d / h * H)); const edge = $('esEdge').value;
      const strip = (cw, ch, fn) => { const s = document.createElement('canvas'); s.width = cw; s.height = ch; const x = s.getContext('2d'); x.fillStyle = '#F4F2EC'; x.fillRect(0, 0, cw, ch); if (edge === 'mirror') fn(x); else { x.fillStyle = edge; x.fillRect(0, 0, cw, ch); } return s; };
      [strip(sw, H, x => { x.translate(sw, 0); x.scale(-1, 1); x.drawImage(c, W - sw, 0, sw, H, 0, 0, sw, H); }),
       strip(sw, H, x => { x.translate(sw, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, sw, H, 0, 0, sw, H); }),
       strip(W, sh, x => { x.translate(0, sh); x.scale(1, -1); x.drawImage(c, 0, 0, W, sh, 0, 0, W, sh); }),
       strip(W, sh, x => { x.translate(0, sh); x.scale(1, -1); x.drawImage(c, 0, H - sh, W, sh, 0, 0, W, sh); })].forEach((s, i) => setMap(mats[i], s));
      setMap(front, c, '#F4F2EC');
    } };
  },
  chapita(v) {
    const g = new T.Group(); const pin = boton(); const back = mesh(new T.CylinderGeometry(2.9 * .97, 2.9 * .97, .06, 96), std({ color: lin(v), metalness: 1, roughness: .3 }));
    back.rotation.x = Math.PI / 2; pin.group.rotation.x = Math.PI / 2; const w = new T.Group(); w.add(pin.group, back); w.position.y = 2.92; g.add(w);
    return { group: g, refresh: pin.refresh };
  },
  destapador: v => llavero('destapador', v),
  espejo: v => llavero('espejo', v),
  mousepad(v) {
    const g = new T.Group(); const s = rrect(22, 18, 1.4);
    const base = mesh(new T.ExtrudeGeometry(s, { depth: .25, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 3, curveSegments: 16 }), std({ color: lin(v), roughness: .9 }));
    const tg = new T.ShapeGeometry(s, 16); remapUV(tg, 22, 18); const pm = std({ roughness: .75, bumpMap: BUMP, bumpScale: .01 }); const top = mesh(tg, pm); top.position.z = .31;
    const m = new T.Group(); m.add(base, top); m.rotation.x = -Math.PI / 2; g.add(m);
    return { group: g, refresh(c) { setMap(pm, c, '#ffffff'); } };
  },
  funda(v) {
    const g = new T.Group(); const [w, h] = v === '15' ? [39, 28] : [35, 25]; const s = rrect(w, h, 2.6);
    const neo = std({ color: 0xf4f3ef, roughness: .75, bumpMap: BUMP, bumpScale: .01, sheen: .4, sheenRoughness: .6 });
    const body = mesh(new T.ExtrudeGeometry(s, { depth: .6, bevelEnabled: true, bevelThickness: .75, bevelSize: .7, bevelSegments: 8, curveSegments: 18 }), neo);
    const tg = new T.ShapeGeometry(s, 18); remapUV(tg, w, h); const pm = std({ roughness: .72, bumpMap: BUMP, bumpScale: .008 }); const top = mesh(tg, pm); top.position.z = .6 + .75 + .01;
    const camino = rrect(w + 1.5, h + 1.5, 3.3).getSpacedPoints(160).filter(p => p.y > -h / 2 + 3).map(p => [p.x, p.y, .3]);
    const cierre = tube(camino, .3, std({ color: 0x1f2120, roughness: .6, bumpMap: RIB, bumpScale: .02 }));
    const metal = std({ color: 0xc9ccd0, metalness: 1, roughness: .2 });
    const carro = mesh(new T.BoxGeometry(1.1, .7, .5), metal); carro.position.set(camino[0][0], camino[0][1] + .5, .3);
    const tir = mesh(new T.TorusGeometry(.55, .1, 10, 32), metal); tir.position.set(camino[0][0] + .9, camino[0][1] + .6, .35); tir.scale.y = 1.6;
    const m = new T.Group(); m.add(body, top, cierre, carro, tir); m.rotation.x = -Math.PI / 2; m.position.y = .75; g.add(m);
    return { group: g, refresh(c) { setMap(pm, c, '#ffffff'); } };
  },
  polera(v) {
    const g = new T.Group(); const s = new T.Shape();
    s.moveTo(-25, -36); s.quadraticCurveTo(0, -37.5, 25, -36); s.lineTo(25.5, 14); s.lineTo(37, 4.5); s.lineTo(46, 19); s.quadraticCurveTo(36, 30, 21, 35.5);
    s.lineTo(9, 37); s.quadraticCurveTo(0, 27, -9, 37); s.lineTo(-21, 35.5); s.quadraticCurveTo(-36, 30, -46, 19); s.lineTo(-37, 4.5); s.lineTo(-25.5, 14); s.lineTo(-25, -36);
    const col = lin(v); const fab = tela(col);
    const body = mesh(new T.ExtrudeGeometry(s, { depth: 1.6, bevelEnabled: true, bevelThickness: 1.4, bevelSize: 1.4, bevelSegments: 6, curveSegments: 32 }), fab);
    const neck = mesh(new T.TorusGeometry(9.4, .55, 12, 48, Math.PI * .9), tela(col.clone().multiplyScalar(.9))); neck.rotation.z = Math.PI * 1.05; neck.position.set(0, 37.6, 2.6); neck.scale.set(1, 1.02, .6);
    const pm = std({ transparent: true, roughness: .92, bumpMap: BUMP, bumpScale: .02, polygonOffset: true, polygonOffsetFactor: -2 });
    const pr = mesh(new T.PlaneGeometry(30, 40), pm); pr.position.set(0, 4, 3.03);
    const sh = new T.Group(); sh.add(body, neck, pr); sh.position.y = 37.5; g.add(sh);
    return { group: g, refresh(c) { setMap(pm, c); } };
  },
  poleron(v) {
    const g = new T.Group(); const col = lin(v);
    const der = [[0, -38.5], ...bez([0, -38.5], [14, -38.8], [28, -38], 10).slice(1), [29.5, 12], [49, -33], [59, -27], ...bez([59, -27], [47, 8], [25, 31], 18).slice(1), [12, 35],
      ...bez([12, 35], [17, 50], [9, 63], 14).slice(1), ...bez([9, 63], [5, 65.5], [0, 65.5], 6).slice(1)];
    const pts = [...der, ...der.slice(1, -1).reverse().map(([x, y]) => [-x, y])];
    const fab = tela(col), oscuro = tela(col.clone().multiplyScalar(.55));
    const body = mesh(new T.ExtrudeGeometry(shapeFrom(pts), { depth: 2, bevelEnabled: true, bevelThickness: 1.4, bevelSize: 1.4, bevelSegments: 6, curveSegments: 24 }), fab);
    const zf = 2 + 1.4;
    const cap = new T.Shape(); cap.absellipse(0, 47, 8, 12.5, 0, TAU); const hood = mesh(new T.ShapeGeometry(cap, 48), oscuro); hood.position.z = zf + .04;
    const ribete = tube(Array.from({ length: 49 }, (_, i) => { const a = -Math.PI + TAU * i / 48; return [8 * Math.sin(a), 47 + 12.5 * Math.cos(a), zf + .1]; }), .5, tela(col.clone().multiplyScalar(.92)), true);
    const pk = [[-18, -31.5], [18, -31.5], [18, -23], ...bez([18, -23], [13.5, -19], [12.5, -12], 10).slice(1), [-12.5, -12], ...bez([-12.5, -12], [-13.5, -19], [-18, -23], 10).slice(1)];
    const bolsillo = mesh(new T.ExtrudeGeometry(shapeFrom(pk), { depth: .2, bevelEnabled: true, bevelThickness: .25, bevelSize: .3, bevelSegments: 3 }), tela(col.clone().multiplyScalar(.96))); bolsillo.position.z = zf;
    const sombra = std({ color: col.clone().multiplyScalar(.35), roughness: .95 });
    const bocas = [1, -1].map(sg => tube(bez([18, -23], [13.5, -19], [12.5, -12], 16).map(([x, y]) => [sg * x, y, zf + .5]), .22, sombra));
    const rib = std({ color: col.clone().multiplyScalar(.9), roughness: .95, bumpMap: RIB, bumpScale: .06 });
    const puño = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); const m = mesh(new T.PlaneGeometry(L + 1, 5.5), rib); const nx = -dy / L, ny = dx / L;
      m.position.set((a[0] + b[0]) / 2 + nx * 2.7, (a[1] + b[1]) / 2 + ny * 2.7, zf + .03); m.rotation.z = Math.atan2(dy, dx); return m; };
    const cintura = mesh(new T.PlaneGeometry(57, 5.5), rib); cintura.position.set(0, -35.6, zf + .03);
    const cordon = tela(col.clone().lerp(new T.Color('#ffffff'), .25)), metal = std({ color: 0xc9ccd0, metalness: 1, roughness: .25 });
    const cords = [1, -1].flatMap(sg => { const p = Array.from({ length: 30 }, (_, i) => { const t = i / 29; return [sg * (4 + 1.2 * Math.sin(t * 2.4)), 35 - 22 * t, zf + .55]; });
      const tip = mesh(new T.CylinderGeometry(.34, .34, 2, 12), metal); tip.position.set(p[29][0], p[29][1] - .8, zf + .55); return [tube(p, .3, cordon), tip]; });
    const pm = std({ transparent: true, roughness: .92, bumpMap: BUMP, bumpScale: .02, polygonOffset: true, polygonOffsetFactor: -2 });
    const pr = mesh(new T.PlaneGeometry(28, 24), pm); pr.position.set(0, 7, zf + .05);
    const sh = new T.Group(); sh.add(body, hood, ribete, bolsillo, ...bocas, puño([49, -33], [59, -27]), puño([-59, -27], [-49, -33]), cintura, ...cords, pr); sh.position.y = 40; g.add(sh);
    return { group: g, refresh(c) { setMap(pm, c); } };
  },
  frasco(v) {
    const g = new T.Group();
    const glass = mesh(lathe([[0, 0], [4.0, 0], [4.2, .3], [4.2, 10], [3.9, 10.8], [3.55, 11.1], [3.55, 12]]), std({ color: 0xf2f6f3, roughness: .04, transmission: .92, thickness: .4, ior: 1.5, transparent: true, opacity: .55, side: T.DoubleSide, depthWrite: false }));
    const sc = document.createElement('canvas'); sc.width = sc.height = 256; const sx = sc.getContext('2d'); sx.fillStyle = '#3b2a1f'; sx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { sx.fillStyle = ['#2a1d15', '#4d3627', '#5b4331', '#22170f', '#6b4f35'][i % 5]; sx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
    const st = sRGB(new T.CanvasTexture(sc)); st.wrapS = st.wrapT = T.RepeatWrapping; st.repeat.set(3, 2);
    const soil = mesh(new T.CylinderGeometry(4.05, 3.95, 9.2, 64), std({ map: st, roughness: 1, bumpMap: st, bumpScale: .05 })); soil.position.y = 4.8;
    const lid = mesh(new T.CylinderGeometry(3.85, 3.85, 1.5, 64), std({ color: lin(v), roughness: .5, metalness: .1, envMapIntensity: .3 })); lid.position.y = 12.2;
    const th = 22 / 4.24, pm = std({ roughness: .55, polygonOffset: true, polygonOffsetFactor: -2 });
    const lab = mesh(new T.CylinderGeometry(4.235, 4.235, 7, 128, 1, true, -th / 2, th), pm); lab.position.y = 5.3;
    g.add(soil, lab, lid, glass);
    return { group: g, refresh(c) { setMap(pm, c, '#F4F2EC'); } };
  }
};
function tela(col) { return std({ color: col, roughness: .95, bumpMap: BUMP, bumpScale: .03, sheen: .5, sheenRoughness: .8, sheenColor: col.clone().lerp(new T.Color(0xffffff), .3) }); }

/* chapitas: cúpula impresa con el film doblado por el canto (cara hacia +Y) */
function boton(a = 2.9, hd = .55, hl = .45, base = 0) {
  const Rs = (a * a + hd * hd) / (2 * hd), cap = Math.asin(a / Rs), sEdge = Rs * cap;
  const geo = new T.SphereGeometry(Rs, 96, 32, 0, TAU, 0, cap); geo.translate(0, base + hl + hd - Rs, 0);
  const uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), s = Rs * Math.asin(Math.min(1, r / Rs)), k = r ? s / r : 0; uv.setXY(i, .5 + x * k / 7, .5 - z * k / 7); }
  const rim = new T.CylinderGeometry(a, a, hl, 96, 1, true); rim.translate(0, base + hl / 2, 0);
  const ru = rim.attributes.uv, rp = rim.attributes.position;
  for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), z = rp.getZ(i), y = rp.getY(i), s = sEdge + (base + hl - y); ru.setXY(i, .5 + s * x / (a * 7), .5 - s * z / (a * 7)); }
  const pm = std({ roughness: .1, clearcoat: 1, clearcoatRoughness: .04 });
  const g = new T.Group(); g.add(mesh(geo, pm), mesh(rim, pm));
  return { group: g, refresh(c) { setMap(pm, c, '#ffffff'); } };
}
function llavero(tipo, v) {
  const g = new T.Group(), a = 2.85, base = .42;
  const metal = std({ color: lin(tipo === 'destapador' ? v : '#c9ccd0'), metalness: 1, roughness: .22 });
  const plast = tipo === 'destapador' ? metal : std({ color: lin(v), roughness: .3, clearcoat: .4 });
  const caras = [];
  const unidad = voltear => {
    const u = new T.Group(); const cara = boton(a, .5, .33, base); caras.push(cara); u.add(cara.group);
    u.add(mesh(lathe([[0.001, .03], [a + .07, 0], [a + .2, .06], [a + .26, .2], [a + .26, .55], [a + .2, .7], [a + .08, .76], [a - .03, .7], [a - .03, .45], [0.001, base]], 128), plast));
    if (tipo === 'espejo') { const e = mesh(new T.CylinderGeometry(a - .12, a - .12, .04, 96), std({ color: 0xeeeeee, metalness: 1, roughness: .02, envMapIntensity: 1.2 })); e.position.y = -.01; u.add(e); }
    else { const pl = mesh(new T.CylinderGeometry(a + .2, a + .2, .2, 96), metal); pl.position.y = -.08; u.add(pl);
      const ran = mesh(new T.BoxGeometry(2.6, .05, .95), std({ color: 0x18191a, roughness: .6 })); ran.position.set(0, -.19, 1.05); u.add(ran);
      const lab = mesh(new T.BoxGeometry(2.2, .12, .35), metal); lab.position.set(0, -.25, .55); lab.rotation.x = .35; u.add(lab); }
    const ojal = mesh(new T.TorusGeometry(.32, .075, 10, 24), metal); ojal.rotation.y = Math.PI / 2; ojal.position.set(0, .38, -(a + .45)); u.add(ojal);
    if (voltear) { u.rotation.z = Math.PI; u.position.y = 1.3; }
    const w = new T.Group(); w.add(u);
    const anillo = mesh(new T.TorusGeometry(1.25, .09, 12, 64), metal); anillo.rotation.x = Math.PI / 2 - .12; anillo.position.set(0, .12, -(a + .45 + 1.2)); w.add(anillo);
    return w;
  };
  const A = unidad(false); A.position.set(-3.7, 0, .6); A.rotation.y = .25;
  const B = unidad(true); B.position.set(4.0, 0, -.8); B.rotation.y = -.4;
  g.add(A, B);
  return { group: g, refresh(c) { caras.forEach(f => f.refresh(c)); } };
}

/* ------------------------------------------------------------------ estado y montaje */
let cur = null, curKey = null, fitR = 10;
const prodKey = () => document.querySelector('[name=esProd]:checked').value;
function disposeGroup(g) { g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); } }); }
function variantValue(k) { const vals = Object.values(P[k].variants); const s = $('esVariant'); return (curKey === k && s.value !== '') ? (vals[+s.value] ?? vals[0]) : vals[0]; }
function mount(k) {
  if (cur) { scene.remove(cur.group); disposeGroup(cur.group); }
  cur = BUILD[k](variantValue(k)); shadowAll(cur.group); scene.add(cur.group); cur.refresh(compose(k));
  const box = new T.Box3().setFromObject(cur.group), sph = box.getBoundingSphere(new T.Sphere()); fitR = sph.radius;
  ground.scale.set(fitR * 30, fitR * 30, 1); ground.position.y = box.min.y; ground.visible = !P[k].cloth;
  key.position.set(sph.center.x + fitR * 1.1, sph.center.y + fitR * 3.4, sph.center.z + fitR * 1.6); key.target.position.copy(sph.center);
  const sc = key.shadow.camera; sc.left = sc.bottom = -fitR * 1.6; sc.right = sc.top = fitR * 1.6; sc.near = .1; sc.far = fitR * 8; sc.updateProjectionMatrix();
  fill.position.set(-fitR * 2, fitR, fitR);
  ctl.target.copy(sph.center); ctl.minDistance = fitR * 1.1; ctl.maxDistance = fitR * 7;
}
function setView(k, i, c = cam) {
  const p = P[k], [, az, pol, zoom = 1] = p.views[i], vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
  const a = p.front + az, d = fitR / Math.sin(Math.min(vf, hf) / 2) * 1.22 * zoom, t = ctl.target;
  c.position.set(t.x + d * Math.sin(pol) * Math.sin(a), t.y + d * Math.cos(pol), t.z + d * Math.sin(pol) * Math.cos(a)); c.lookAt(t); ctl.update();
}
function fillVariants(k) {
  const p = P[k]; $('esVarLabel').textContent = p.varLabel;
  $('esVariant').innerHTML = Object.keys(p.variants).map((n, i) => `<option value="${i}">${n}</option>`).join('');
  $('esVarRow').hidden = Object.keys(p.variants).length < 2;
  $('esSizeRow').hidden = $('esOrientRow').hidden = $('esEdgeRow').hidden = k !== 'lienzo';
  $('esCalorRow').hidden = !p.calor;
  $('esBg').value = p.bg;
  $('esViews').innerHTML = p.views.map((v, i) => `<button type="button" data-v="${i}" class="${i === (p.def ?? 1) ? 'on' : ''}">${v[0]}</button>`).join('');
}
function selectProduct() {
  const k = prodKey(); if (k !== curKey) { curKey = null; fillVariants(k); curKey = k; }
  mount(k); setView(k, P[k].def ?? 1); updateSpec(); $('esTitle').textContent = P[k].name;
}
function refresh() { if (!cur) return; cur.refresh(compose(curKey)); updateSpec(); }
function remount(keepCam) { const pos = cam.position.clone(); mount(curKey); if (keepCam) { cam.position.copy(pos); ctl.update(); } else setView(curKey, P[curKey].def ?? 1); updateSpec(); }

$('esProds').addEventListener('change', selectProduct);
$('esVariant').addEventListener('change', () => remount(curKey !== 'funda'));
$('esSize').addEventListener('change', () => remount(false));
document.querySelectorAll('[name=esOrient]').forEach(e => e.addEventListener('change', () => remount(false)));
['esScale', 'esOx', 'esOy', 'esCalor'].forEach(id => $(id).addEventListener('input', refresh));
['esRot', 'esBg', 'esEdge'].forEach(id => $(id).addEventListener('change', refresh));
document.querySelectorAll('[name=esFit]').forEach(e => e.addEventListener('change', refresh));
$('esScene').addEventListener('change', () => { const c = $('esScene').value; scene.background = new T.Color(c); stage.style.background = c; });
$('esViews').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $('esViews').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); setView(curKey, +b.dataset.v); });
$('esSpin').addEventListener('click', () => { ctl.autoRotate = !ctl.autoRotate; $('esSpin').classList.toggle('on', ctl.autoRotate); $('esSpin').setAttribute('aria-pressed', ctl.autoRotate); });

/* ------------------------------------------------------------------ ficha de impresión */
function updateSpec() {
  const k = curKey, [wc, hc] = P[k].print(), px = c => Math.round(c / 2.54 * 300);
  const rows = [['Área de impresión', `${wc} × ${hc} cm`], ['Ideal a 300 ppp', `${px(wc)} × ${px(hc)} px`], ['Técnica', P[k].tech]];
  let badge = '';
  if (IMG && VECTOR) { rows.push(['Resolución', 'vector']); badge = '<span class="es-badge ok">Óptima</span>'; }
  else if (IMG && IMGNAME !== 'Diseño de ejemplo') {
    const iw = IMG.naturalWidth || IMG.width, ih = IMG.naturalHeight || IMG.height, rot = +$('esRot').value; const [a, b] = rot % 180 ? [ih, iw] : [iw, ih];
    const ppiW = a / (wc / 2.54), ppiH = b / (hc / 2.54), sc = +$('esScale').value / 100;
    const ppi = Math.round((fitMode() === 'contain' ? Math.max(ppiW, ppiH) : Math.min(ppiW, ppiH)) / sc);
    const cls = ppi >= 250 ? 'ok' : ppi >= 150 ? 'mid' : 'low', lbl = ppi >= 250 ? 'Óptima' : ppi >= 150 ? 'Aceptable' : 'Baja: puede verse pixelada';
    rows.push(['Resolución efectiva', `${ppi} ppp`]); badge = `<span class="es-badge ${cls}">${lbl}</span>`;
    if (Math.abs((a / b) / (wc / hc) - 1) > .08 && fitMode() === 'cover') rows.push(['Proporción', 'la imagen se recorta para llenar el área']);
  }
  $('esSpec').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('') + (badge ? `<dt>Calidad</dt><dd>${badge}</dd>` : '');
  $('esNote').textContent = P[k].note;
}

/* ------------------------------------------------------------------ render */
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
function loop() { if (!document.querySelector('[data-view=estudio]').hidden) { ctl.update(); R.render(scene, cam); } requestAnimationFrame(loop); }

/* ------------------------------------------------------------------ acciones */
function status(t) { $('esStatus').textContent = t; }
function exportar() {
  const w = stage.clientWidth, h = stage.clientHeight, k = 2400 / Math.max(w, h), old = R.getPixelRatio();
  R.setPixelRatio(k); R.setSize(w, h, false); R.render(scene, cam);
  const c = document.createElement('canvas'); c.width = R.domElement.width; c.height = R.domElement.height; const x = c.getContext('2d'); x.drawImage(R.domElement, 0, 0);
  R.setPixelRatio(old); resize();
  const oscuro = new T.Color(scene.background).getHSL({}).l < .4, im = oscuro ? isoClaro : iso;
  if (im.complete && im.naturalWidth) { const s = c.height * .07, ww = s * im.naturalWidth / im.naturalHeight, m = c.height * .035; x.globalAlpha = .9; x.drawImage(im, c.width - ww - m, c.height - s - m, ww, s); x.globalAlpha = 1;
    x.font = `600 ${Math.round(s * .26)}px Raleway, sans-serif`; x.fillStyle = oscuro ? C.arena : C.verde; x.textAlign = 'right'; x.fillText(P[curKey].name.toUpperCase(), c.width - ww - m * 1.5, c.height - m - s * .12); }
  return c;
}
const slug = s => s.normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase();
function descargar(c, nombre) { c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png'); }
$('esShot').addEventListener('click', () => { descargar(exportar(), `chaka-${slug(P[curKey].name)}.png`); status('Imagen descargada.'); });
$('esTpl').addEventListener('click', () => {
  const k = curKey, [wc, hc] = P[k].print(), px = c => Math.round(c / 2.54 * 300), W = px(wc), H = px(hc), f = Math.min(1, 6000 / Math.max(W, H));
  const c = document.createElement('canvas'); c.width = W * f; c.height = H * f; const x = c.getContext('2d'), u = c.width / wc;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.setLineDash([u * .4, u * .25]); x.lineWidth = Math.max(2, u * .06);
  const circ = ['chapita', 'destapador', 'espejo'].includes(k);
  if (circ) { x.strokeStyle = C.terracota; x.beginPath(); x.arc(c.width / 2, c.height / 2, u * 2.9, 0, TAU); x.stroke(); x.strokeStyle = C.verde; x.beginPath(); x.arc(c.width / 2, c.height / 2, u * 2.25, 0, TAU); x.stroke(); }
  else { x.strokeStyle = C.verde; x.strokeRect(u * .5, u * .5, c.width - u, c.height - u); }
  x.setLineDash([]); x.fillStyle = C.verde; x.textAlign = 'center'; x.font = `700 ${u * 1.1}px Raleway, sans-serif`; x.fillText(P[k].name, c.width / 2, c.height / 2 - u * .4);
  x.font = `500 ${u * .6}px Poppins, sans-serif`; x.fillStyle = '#46594F'; x.fillText(`${wc} × ${hc} cm · ${W} × ${H} px a 300 ppp`, c.width / 2, c.height / 2 + u * .6);
  x.font = `400 ${u * .42}px Poppins, sans-serif`; x.fillText(circ ? 'Naranjo: borde visible · Verde: zona segura para texto' : 'Línea punteada: zona segura (5 mm)', c.width / 2, c.height / 2 + u * 1.4);
  descargar(c, `chaka-plantilla-${slug(P[k].name)}-${W}x${H}.png`); status('Plantilla descargada. Diseña dentro de la zona segura.');
});
$('esAdd').addEventListener('click', () => {
  const v = Object.keys(P[curKey].variants)[+$('esVariant').value || 0];
  const n = `${P[curKey].name}${Object.keys(P[curKey].variants).length > 1 ? ' (' + v + ')' : ''} · diseño propio${IMGNAME !== 'Diseño de ejemplo' ? ': ' + IMGNAME.replace(/[<>"'&`]/g, '') : ''}`;
  if (window.chakaPedido) { window.chakaPedido.agregar(n); status('Agregado a tu pedido. Al enviarnos el mensaje, adjunta tu archivo en el mismo chat de WhatsApp.'); }
});

/* ------------------------------------------------------------------ arranque */
Promise.all([document.fonts.ready, new Promise(r => { if (iso.complete) r(); else iso.onload = iso.onerror = r; })]).then(() => {
  const l = $('esLoad'); if (l) l.remove();
  selectProduct(); resize(); loop(); loadDemo();
  window.__estudio = { R, scene, cam, P, setView, get key() { return curKey; } };
});
}
})();
