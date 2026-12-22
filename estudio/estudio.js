/* CHAKA · Estudio creativo 3D — pestaña «Visualiza tu diseño» (#estudio)
   ─────────────────────────────────────────────────────────────────────
   • Se carga solo al abrir la pestaña. three.js r147 desde jsDelivr.
   • Los productos usan los mismos modelos 3D de los renders fotorrealistas
     (estudio/modelos/*.glb, exportados con herramientas/generador-mockups/exportar_modelos_web.py).
     Lienzo y mousepad se construyen en código.
   • Flujo guiado: 1 Producto → 2 Diseño → 3 Ajustes → 4 Confirmar.
   • Medidas en centímetros. Para agregar o cambiar productos: objeto P. */
(function () {
'use strict';
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.147.0/';
const LIBS = ['build/three.min.js', 'examples/js/controls/OrbitControls.js', 'examples/js/loaders/GLTFLoader.js', 'examples/js/loaders/DRACOLoader.js'];
const cargar = src => new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
LIBS.reduce((p, f) => p.then(() => cargar(CDN + f)), Promise.resolve())
  .then(iniciar)
  .catch(e => { console.error('Estudio CHAKA:', e); const l = document.getElementById('esLoad'); if (l) l.textContent = 'No se pudo cargar el visor 3D. Revisa tu conexión y recarga la página.'; });

function iniciar() {
const $ = id => document.getElementById(id);
const VER = window.CHAKA_V ? '?v=' + encodeURIComponent(window.CHAKA_V) : '';   // evita archivos viejos en caché
const T = THREE, TAU = Math.PI * 2;
if (T.ColorManagement) T.ColorManagement.legacyMode = false;   // los colores del brandbook se leen como sRGB
const C = { verde: '#1D3C34', arena: '#D6D2C4', terracota: '#C07D58', blanco: '#F4F3EF', negro: '#1F2120' };

/* ================================================================ catálogo */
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
const VT = [['Diseño', 0, 1.32], ['3/4', 1.0, 1.22], ['Asa', Math.PI / 2, 1.3], ['Arriba', .3, .6]];          // tazas
const VP = [['3/4', .3, .62], ['Arriba', 0, .05], ['Rasante', .45, 1.12], ['Detalle', .2, .55, .5]];      // piezas apoyadas
const P = {
  taza:      { name: 'Taza 11 oz', glb: 'taza', print: () => [20, 8.5], tech: 'Sublimación', bg: 'none', varLabel: 'Color', variants: { 'Blanca': '#F7F6F2', 'Arena': C.arena, 'Verde CHAKA': C.verde, 'Terracota': C.terracota, 'Negra': C.negro }, views: VT, def: 1, note: 'El diseño envuelve la taza y deja libre la zona del asa.' },
  tazon:     { name: 'Tazón 15 oz', glb: 'tazon', print: () => [23, 10], tech: 'Sublimación', bg: 'none', varLabel: 'Color', variants: { 'Blanco': '#F7F6F2', 'Arena': C.arena, 'Verde CHAKA': C.verde, 'Terracota': C.terracota, 'Negro': C.negro }, views: VT, def: 1, note: 'Más alto y con más área de impresión que la taza clásica.' },
  magica:    { name: 'Taza mágica', glb: 'magica', print: () => [20, 8.5], tech: 'Sublimación, esmalte termosensible', bg: 'none', varLabel: 'Esmalte', variants: { 'Negro brillante': '#141615' }, views: VT, def: 1, calor: true, note: 'Negra en frío: con un líquido caliente aparece el diseño. Prueba el control «Temperatura».' },
  schopero:  { name: 'Schopero empavonado', glb: 'schopero', print: () => [21, 9], tech: 'Sublimación sobre vidrio esmerilado', bg: 'none', varLabel: 'Contenido', variants: { 'Con cerveza': 'cerveza', 'Vacío': 'vacio' }, views: VT, def: 1, note: 'Sobre vidrio esmerilado la tinta se ve más suave que en cerámica.' },
  lienzo:    { name: 'Lienzo bastidor', print: () => lienzoSize(), tech: 'Impresión giclée', bg: 'none', sizes: ['20x20', '30x40', '40x50', '50x70'], varLabel: 'Bastidor', variants: { '3,5 cm (galería)': 3.5, '2 cm (estándar)': 2 }, views: [['Frente', 0, 1.5], ['3/4', .7, 1.4], ['Canto', Math.PI / 2.3, 1.45], ['Pared', -.35, 1.25]], def: 1, edge: true, note: 'Con bordes en espejo no se pierde nada del diseño en los cantos.' },
  chapita:   { name: 'Chapita 58 mm', glb: 'chapita', print: () => [7, 7], tech: 'Papel y film, prensa', bg: '#ffffff', varLabel: 'Reverso', variants: { 'Metal plata': '#c9ccd0', 'Metal cobre': '#b9805a', 'Metal dorado': '#c9a75c' }, views: VP, def: 0, note: 'Diseña en 70 mm: el anillo exterior se dobla hacia atrás. Mantén el texto dentro de 45 mm.' },
  destapador:{ name: 'Chapita llavero destapador', glb: 'destapador', print: () => [7, 7], tech: 'Papel y film, carcasa metálica', bg: '#ffffff', varLabel: 'Metal', variants: { 'Plata': '#c9ccd0', 'Negro': '#2a2c2b' }, views: VP, def: 0, note: 'Se muestran dos unidades: el frente con tu diseño y el reverso con el destapador.' },
  espejo:    { name: 'Chapita llavero espejo', glb: 'espejo', print: () => [7, 7], tech: 'Papel y film, reverso espejo', bg: '#ffffff', varLabel: 'Carcasa', variants: { 'Blanca': '#F4F3EF', 'Negra': C.negro }, views: VP, def: 0, note: 'Se muestran dos unidades: el frente con tu diseño y el reverso con espejo.' },
  mousepad:  { name: 'Mousepad 22×18', print: () => [22, 18], tech: 'Sublimación sobre tela', bg: '#ffffff', varLabel: 'Base', variants: { 'Goma negra': '#222524', 'Goma verde': C.verde }, views: VP, def: 0, note: 'Deja 5 mm de margen de seguridad: el borde va sellado.' },
  funda:     { name: 'Funda notebook', glb: v => v === '15' ? 'funda15' : 'funda13', print: () => fundaSize(), tech: 'Sublimación sobre neopreno', bg: '#ffffff', varLabel: 'Tamaño', variants: { '13 pulgadas': '13', '15 pulgadas': '15' }, views: VP, def: 0, note: 'El diseño cubre toda la cara frontal; el cierre recorre tres lados.' },
  polera:    { name: 'Polera algodón', glb: 'polera', print: () => [30, 40], tech: 'Serigrafía / DTF', bg: 'none', varLabel: 'Color tela', variants: { 'Blanca': '#F3F1EC', 'Arena': C.arena, 'Verde CHAKA': C.verde, 'Negra': C.negro, 'Terracota': C.terracota }, views: VP, def: 0, note: 'Área máxima 30×40 cm. En tela oscura usa fondo transparente y colores claros.' },
  poleron:   { name: 'Polerón canguro', glb: 'poleron', print: () => [28, 24], tech: 'Serigrafía / DTF', bg: 'none', varLabel: 'Color tela', variants: { 'Verde CHAKA': C.verde, 'Arena': C.arena, 'Blanco': '#F3F1EC', 'Negro': C.negro, 'Terracota': C.terracota }, views: VP, def: 0, note: 'Estampado de pecho de hasta 28×24 cm, sobre el bolsillo canguro.' },
  frasco:    { name: 'Frasco Tierra de Composta', glb: 'frasco', print: () => [22, 7], tech: 'Etiqueta adhesiva', bg: '#D6D2C4', varLabel: 'Tapa', variants: { 'Verde CHAKA': C.verde, 'Terracota': C.terracota, 'Madera': '#a07a52' }, views: [['Frente', 0, 1.38], ['3/4', .6, 1.25], ['Lateral', Math.PI / 2, 1.38], ['Arriba', 0, .55]], def: 1, note: 'La etiqueta cubre ¾ del frasco y deja ver la composta.' }
};
const KEYS = Object.keys(P);
let curKey = null;   // producto activo
const fmt = n => String(n).replace('.', ',');
function lienzoSize() { const [a, b] = $('esSize').value.split('x').map(Number); const v = document.querySelector('[name=esOrient]:checked').value === 'v'; return v ? [Math.min(a, b), Math.max(a, b)] : [Math.max(a, b), Math.min(a, b)]; }
function fundaSize() { return variantValue('funda') === '15' ? [39, 28] : [35, 25]; }

$('esProds').innerHTML = KEYS.map((k, i) => { const [w, h] = P[k].print(); return `<label><input type="radio" name="esProd" value="${k}" ${i ? '' : 'checked'}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg><span><b>${P[k].name}</b><small>${k === 'lienzo' ? 'Desde 20×20 cm' : fmt(w) + ' × ' + fmt(h) + ' cm'} · ${P[k].tech.split(/[,/]/)[0].trim()}</small></span></label>`; }).join('');
$('esSize').innerHTML = P.lienzo.sizes.map(s => `<option ${s === '30x40' ? 'selected' : ''}>${s}</option>`).join('');

/* ================================================================ imagen del cliente */
let IMG = null, IMGNAME = 'Diseño de ejemplo', VECTOR = false, PROPIO = false;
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
function setImage(src, name, dims, opts = {}) {
  IMG = src; IMGNAME = name; VECTOR = !!opts.vector; PROPIO = !!opts.propio;
  $('esFname').textContent = name; $('esFdims').textContent = dims;
  try { $('esThumb').src = src.toDataURL ? src.toDataURL('image/jpeg', .6) : src.src; } catch (e) { }
  refresh(); if (!opts.silencio) guardar(); galeriaPendiente();
}
function loadDemo(silencio) { setImage(demoArt(), 'Diseño de ejemplo', '2400 × 1600 px · ejemplo CHAKA', { silencio }); }
function leerArchivo(f) {
  if (!f || !/^image\//.test(f.type)) { status('Ese archivo no es una imagen. Usa PNG, JPG o SVG.'); return; }
  const r = new FileReader();
  r.onload = () => abrirDataURL(r.result, f.name, /svg/.test(f.type));
  r.readAsDataURL(f);
}
function abrirDataURL(url, nombre, vector, silencio) {
  const im = new Image();
  im.onload = () => {
    const w = im.naturalWidth || 2000, h = im.naturalHeight || 2000;
    if (vector) { const c = document.createElement('canvas'); const k = 3000 / Math.max(w, h); c.width = w * k; c.height = h * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.dataURL = url; setImage(c, nombre, `${w} × ${h} (vector)`, { vector: true, propio: true, silencio }); }
    else { im.dataURL = url; setImage(im, nombre, `${w} × ${h} px`, { propio: true, silencio }); }
    if (!silencio) { status('Diseño cargado. Revisa la calidad en la ficha y sigue a Ajustes.'); }
  };
  im.src = url;
}
$('esFile').addEventListener('change', e => leerArchivo(e.target.files[0]));
$('esDemo').addEventListener('click', () => loadDemo());
const stage = $('esStage');
['dragenter', 'dragover'].forEach(t => stage.addEventListener(t, e => { e.preventDefault(); stage.classList.add('drag'); }));
['dragleave', 'drop'].forEach(t => stage.addEventListener(t, e => { e.preventDefault(); stage.classList.remove('drag'); }));
stage.addEventListener('drop', e => { leerArchivo(e.dataTransfer.files[0]); irPaso(Math.max(paso, 3)); });

/* ================================================================ área de impresión (canvas) */
const fitMode = () => document.querySelector('[name=esFit]:checked').value;
let zona = false;
function compose(key, o = {}) {
  const [wc, hc] = o.area || P[key].print(), asp = wc / hc, M = o.max || 2048;
  const W = Math.round(asp >= 1 ? M : M * asp), H = Math.round(asp >= 1 ? M / asp : M);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const bg = o.bg || $('esBg').value; if (bg !== 'none') { x.fillStyle = bg; x.fillRect(0, 0, W, H); }
  if (IMG) {
    const iw = IMG.naturalWidth || IMG.width, ih = IMG.naturalHeight || IMG.height;
    const rot = +$('esRot').value, sw = rot % 180 ? ih : iw, sh = rot % 180 ? iw : ih, fit = fitMode(), k = +$('esScale').value / 100;
    let sx, sy; if (fit === 'stretch') { sx = W / sw; sy = H / sh; } else { sx = sy = (fit === 'cover' ? Math.max : Math.min)(W / sw, H / sh); }
    x.save(); x.translate(W / 2 + (+$('esOx').value / 100) * W, H / 2 - (+$('esOy').value / 100) * H); x.rotate(rot * Math.PI / 180);
    const dw = (rot % 180 ? sy : sx) * iw * k, dh = (rot % 180 ? sx : sy) * ih * k;
    x.imageSmoothingQuality = 'high'; x.drawImage(IMG, -dw / 2, -dh / 2, dw, dh); x.restore();
  }
  if (zona && !o.sinZona) {   // borde del área imprimible y zona segura (5 mm)
    const u = W / wc, circ = ['chapita', 'destapador', 'espejo'].includes(key);
    const lw = Math.max(6, W * .008); x.save();
    x.fillStyle = 'rgba(192,125,88,.16)'; if (circ) { x.beginPath(); x.arc(W / 2, H / 2, u * 3.45, 0, TAU); x.fill(); } else x.fillRect(0, 0, W, H);
    x.lineWidth = lw; x.strokeStyle = C.terracota; x.setLineDash([lw * 3, lw * 2]);
    if (circ) { x.beginPath(); x.arc(W / 2, H / 2, u * 2.9, 0, TAU); x.stroke(); x.setLineDash([]); x.strokeStyle = '#ffffff'; x.beginPath(); x.arc(W / 2, H / 2, u * 2.25, 0, TAU); x.stroke(); }
    else { x.strokeRect(u * .5, u * .5, W - u, H - u); x.setLineDash([]); x.strokeStyle = C.terracota; x.lineWidth = lw * 1.3; x.strokeRect(lw, lw, W - lw * 2, H - lw * 2); }
    x.restore();
  }
  return c;
}

/* ================================================================ motor 3D */
const cv = $('esView');
const R = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.setClearColor(0x000000, 0);
const scene = new T.Scene();
const cam = new T.PerspectiveCamera(30, 1, .5, 3000);
const ctl = new T.OrbitControls(cam, cv); ctl.enableDamping = true; ctl.dampingFactor = .08; ctl.autoRotateSpeed = 1.4; ctl.enablePan = false;
const pmrem = new T.PMREMGenerator(R);

/* entorno de estudio fotográfico: sala neutra con softboxes (dan los brillos de producto) */
(function entorno() {
  const s = new T.Scene();
  const sala = new T.Mesh(new T.BoxGeometry(40, 20, 40), new T.MeshBasicMaterial({ color: new T.Color('#5a5650'), side: T.BackSide })); sala.position.y = 8; s.add(sala);
  const piso = new T.Mesh(new T.PlaneGeometry(40, 40), new T.MeshBasicMaterial({ color: new T.Color('#b9b2a3') })); piso.rotation.x = -Math.PI / 2; piso.position.y = -1.9; s.add(piso);
  const panel = (w, h, k, pos, col = '#ffffff') => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(col).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...pos); m.lookAt(0, 1, 0); s.add(m); };
  panel(9, 6, 5.5, [-9, 8, 7]);                 // softbox principal
  panel(1.6, 11, 7, [11, 4, 3]);                // tira lateral (brillo vertical)
  panel(14, 14, 1.8, [0, 17, 0], '#fff8ee');    // cenital
  panel(7, 4, 2.2, [3, 5, -12], '#eef3ff');     // contraluz
  scene.environment = pmrem.fromScene(s, .035).texture;
})();
const sol = new T.DirectionalLight(0xfff6ea, .55); scene.add(sol, sol.target);

/* sombra de contacto suave (técnica de three.js: profundidad vista desde el piso + desenfoque) */
const SH = { res: 512, grupo: new T.Group() };
SH.rt = new T.WebGLRenderTarget(SH.res, SH.res); SH.rt.texture.generateMipmaps = false;
SH.rt2 = new T.WebGLRenderTarget(SH.res, SH.res); SH.rt2.texture.generateMipmaps = false;
SH.plano = new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ map: SH.rt.texture, transparent: true, opacity: .62, depthWrite: false }));
SH.plano.renderOrder = -1; SH.plano.scale.y = -1;
SH.cam = new T.OrthographicCamera(-.5, .5, .5, -.5, 0, 1); SH.cam.rotation.x = Math.PI / 2;
SH.grupo.add(SH.plano, SH.cam); scene.add(SH.grupo);
SH.depth = new T.MeshDepthMaterial(); SH.depth.depthTest = SH.depth.depthWrite = false;
SH.depth.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );', 'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * 1.25 );'); };
SH.blur = new T.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new T.Vector2() } }, depthTest: false,
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
  fragmentShader: 'uniform sampler2D t;uniform vec2 d;varying vec2 vUv;void main(){vec4 s=texture2D(t,vUv)*0.1633;s+=(texture2D(t,vUv-d)+texture2D(t,vUv+d))*0.1531;s+=(texture2D(t,vUv-2.0*d)+texture2D(t,vUv+2.0*d))*0.12245;s+=(texture2D(t,vUv-3.0*d)+texture2D(t,vUv+3.0*d))*0.0918;s+=(texture2D(t,vUv-4.0*d)+texture2D(t,vUv+4.0*d))*0.051;gl_FragColor=s;}' });
SH.quad = new T.Mesh(new T.PlaneGeometry(2, 2), SH.blur); SH.qs = new T.Scene(); SH.qs.add(SH.quad); SH.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
function pasada(src, dst, dx, dy) { SH.blur.uniforms.t.value = src.texture; SH.blur.uniforms.d.value.set(dx / SH.res, dy / SH.res); R.setRenderTarget(dst); R.render(SH.qs, SH.qc); }
function sombraContacto(box) {
  const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 1.9 + 2, alto = Math.max(2, (box.max.y - box.min.y) * .9);
  SH.grupo.position.set((box.min.x + box.max.x) / 2, box.min.y + .02, (box.min.z + box.max.z) / 2);
  SH.plano.scale.set(size, -1, size);
  Object.assign(SH.cam, { left: -size / 2, right: size / 2, top: size / 2, bottom: -size / 2, far: alto }); SH.cam.updateProjectionMatrix();
  const vis = SH.plano.visible; SH.plano.visible = false;
  scene.overrideMaterial = SH.depth; const cc = R.getClearAlpha(); R.setClearAlpha(0);
  R.setRenderTarget(SH.rt); R.clear(); R.render(scene, SH.cam); scene.overrideMaterial = null;
  const b = 3.2; pasada(SH.rt, SH.rt2, b, 0); pasada(SH.rt2, SH.rt, 0, b); pasada(SH.rt, SH.rt2, b * .45, 0); pasada(SH.rt2, SH.rt, 0, b * .45);
  R.setRenderTarget(null); R.setClearAlpha(cc); SH.plano.visible = vis;
}

/* materiales */
const sRGB = t => { t.encoding = T.sRGBEncoding; t.anisotropy = R.capabilities.getMaxAnisotropy(); return t; };
const col = h => new T.Color(h);
function ruido(fn, rep) { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const p = i / 4, n = fn(p % 256, p / 256 | 0); d.data[i] = d.data[i + 1] = d.data[i + 2] = n; d.data[i + 3] = 255; }
  x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep, rep); return t; }
const TEJIDO = ruido((u, v) => 128 + 40 * Math.sin(u * 1.6) * Math.sin(v * 1.6) + Math.random() * 50 - 25, 14);
const GRANO = ruido(() => 128 + Math.random() * 70 - 35, 6);
const std = o => new T.MeshPhysicalMaterial(Object.assign({ roughness: .5, metalness: 0, envMapIntensity: 1 }, o));
/* material que mezcla el diseño sobre el color del producto según la transparencia del PNG */
function conDiseno(m, vidrio) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
      vec4 tx = texture2D( map, vUv );
      tx.a *= step( 0.0, vUv.x ) * step( vUv.x, 1.0 ) * step( 0.0, vUv.y ) * step( vUv.y, 1.0 );   // fuera del área: sin diseño
      diffuseColor.rgb = mix( diffuseColor.rgb, tx.rgb, tx.a );
      ${vidrio ? 'diffuseColor.a = mix( diffuseColor.a, 0.97, tx.a );' : ''}
    #endif`);
  };
  m.userData.diseno = true; return m;
}
function ponerDiseno(m, c, fondo) {
  const t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const x = t.getContext('2d');
  if (fondo) { x.fillStyle = fondo; x.fillRect(0, 0, t.width, t.height); }
  x.drawImage(c, 0, 0); x.clearRect(0, 0, t.width, 1); x.clearRect(0, t.height - 1, t.width, 1); x.clearRect(0, 0, 1, t.height); x.clearRect(t.width - 1, 0, 1, t.height);
  if (m.map) m.map.dispose(); m.map = sRGB(new T.CanvasTexture(t));
  if (m.userData.glb) m.map.flipY = false;   // glTF guarda las UV con el origen arriba
  m.needsUpdate = true;
}
function ceramica(c) { return std({ color: col(c), roughness: .1, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide }); }
function tela(c, vc) { return std({ color: col(c), roughness: .93, bumpMap: TEJIDO, bumpScale: .025, sheen: .6, sheenRoughness: .7, sheenColor: col(c).lerp(new T.Color(1, 1, 1), .35), vertexColors: !!vc, envMapIntensity: .7 }); }
const metal = c => std({ color: col(c), metalness: 1, roughness: .22 });
function materialGLB(nombre, k, v, vc) {
  const n = nombre.replace(/\.\d+$/, '');
  const base = /^#/.test(v) ? v : '#F7F6F2';
  switch (n) {
    case 'impresion':
      if (k === 'funda') return conDiseno(std({ color: col('#F4F3EF'), roughness: .78, bumpMap: GRANO, bumpScale: .01, sheen: .3 }));
      if (['chapita', 'destapador', 'espejo'].includes(k)) return conDiseno(std({ color: col('#ffffff'), roughness: .08, clearcoat: 1, clearcoatRoughness: .03 }));
      return conDiseno(ceramica(k === 'magica' ? '#141615' : base));
    case 'impresion_vidrio': return conDiseno(std({ color: col('#EEF2EF'), roughness: .38, transparent: true, opacity: .7, depthWrite: false, side: T.DoubleSide }), true);
    case 'vidrio_esmerilado': return std({ color: col('#EEF2EF'), roughness: .38, transparent: true, opacity: .7, depthWrite: false, side: T.DoubleSide });
    case 'impresion_tela': return conDiseno(tela(v, vc));
    case 'impresion_papel': return conDiseno(std({ color: col('#F4F2EC'), roughness: .62, bumpMap: GRANO, bumpScale: .006 }));
    case 'base_ceramica': return ceramica(k === 'magica' ? '#141615' : base);
    case 'base_metal': return metal(v);
    case 'base_plastico': return std({ color: col(v), roughness: .32, clearcoat: .5 });
    case 'base_tela': return tela(col(v).multiplyScalar(.94).getStyle(), vc);
    case 'base_tela_costura': return tela(col(v).multiplyScalar(.72).getStyle());
    case 'base_tela_cordon': return tela(col(v).lerp(new T.Color(1, 1, 1), .2).getStyle());
    case 'sombra': return std({ color: col(v).multiplyScalar(.3), roughness: .95 });
    case 'base_tapa': return std({ color: col(v), roughness: v === '#a07a52' ? .6 : .38, clearcoat: .5, bumpMap: v === '#a07a52' ? GRANO : null, bumpScale: .02 });
    case 'metal': return metal('#c9ccd0');
    case 'espejo': return std({ color: col('#eef0f2'), metalness: 1, roughness: .02 });
    case 'cinta': return std({ color: col('#1f2120'), roughness: .7, bumpMap: GRANO, bumpScale: .02 });
    case 'dientes': return std({ color: col('#2b2d2c'), roughness: .35, clearcoat: .5 });
    case 'cafe': return std({ color: col('#2a1608'), roughness: .03, clearcoat: 1 });
    case 'cerveza': return std({ color: col('#b8701a'), roughness: .05, clearcoat: 1, emissive: col('#3a1c03') });
    case 'espuma': return std({ color: col('#f7f1e2'), roughness: .85, bumpMap: GRANO, bumpScale: .03 });
    case 'vidrio': return std({ color: col('#f2f6f3'), roughness: .03, transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide, envMapIntensity: 1.3 });
    case 'composta': { const sc = document.createElement('canvas'); sc.width = sc.height = 256; const sx = sc.getContext('2d'); sx.fillStyle = '#3b2a1f'; sx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 2600; i++) { sx.fillStyle = ['#2a1d15', '#4d3627', '#5b4331', '#22170f', '#6b4f35'][i % 5]; sx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
      const st = sRGB(new T.CanvasTexture(sc)); st.wrapS = st.wrapT = T.RepeatWrapping; st.repeat.set(3, 3); return std({ map: st, roughness: 1, bumpMap: st, bumpScale: .05 }); }
    default: return std({ color: col('#cccccc') });
  }
}

/* modelos GLB (se descargan una vez y quedan en memoria) */
const draco = new T.DRACOLoader(); draco.setDecoderPath(CDN + 'examples/js/libs/draco/');
const gltf = new T.GLTFLoader(); gltf.setDRACOLoader(draco);
const cacheGLB = {};
const cargarGLB = n => cacheGLB[n] || (cacheGLB[n] = new Promise((ok, mal) => gltf.load(`estudio/modelos/${n}.glb${VER}`, g => ok(g.scene), undefined, mal)));
async function desdeGLB(k, v) {
  const nombre = typeof P[k].glb === 'function' ? P[k].glb(v) : P[k].glb;
  const src = await cargarGLB(nombre); const g = new T.Group(); const m = src.clone(true); m.scale.setScalar(100); g.add(m);
  const conDis = []; let cafe = null;
  m.traverse(o => {
    if (!o.isMesh) return;
    const n = (o.material.name || '').replace(/\.\d+$/, '');
    o.material = materialGLB(n, k, v, !!o.geometry.attributes.color);
    if (o.material.userData.diseno) { o.material.userData.glb = true; conDis.push(o.material); }
    if (n === 'cafe') cafe = o;
    if (/^(cerveza|espuma)$/.test(n)) o.visible = v !== 'vacio';
    if (o.material.transparent) o.renderOrder = 2;
  });
  return { group: g, refresh(c) {
    if (cafe || k === 'magica') {   // taza mágica: el diseño aparece de abajo hacia arriba con el calor
      const t = +$('esCalor').value / 100; if (cafe) cafe.visible = t > .02;
      const mk = document.createElement('canvas'); mk.width = c.width; mk.height = c.height; const x = mk.getContext('2d'); x.drawImage(c, 0, 0);
      x.globalCompositeOperation = 'destination-in'; const y0 = c.height * (1 - t), f = c.height * .08;
      const gr = x.createLinearGradient(0, y0 - f, 0, y0 + f); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = gr; x.fillRect(0, 0, mk.width, mk.height); c = mk;
    }
    conDis.forEach(mt => ponerDiseno(mt, c, k === 'frasco' ? '#F4F2EC' : null));
  } };
}

/* productos construidos en código */
const mesh = (g, m) => { const o = new T.Mesh(g, m); o.userData.propia = true; return o; };
function rrect(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; }
function remapUV(g, w, h) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5); uv.needsUpdate = true; }
const CODIGO = {
  lienzo(v) {
    const g = new T.Group(), [w, h] = P.lienzo.print(), d = v;
    const lados = [0, 1, 2, 3].map(() => std({ roughness: .85, bumpMap: TEJIDO, bumpScale: .012 }));
    const frente = std({ roughness: .8, bumpMap: TEJIDO, bumpScale: .015 }), dorso = std({ color: col('#cbbd9f'), roughness: .95, bumpMap: TEJIDO, bumpScale: .02 });
    const box = mesh(new T.BoxGeometry(w, h, d), [...lados, frente, dorso]); box.position.set(0, h / 2, 0); g.add(box);
    return { group: g, refresh(c) {
      const W = c.width, H = c.height, sw = Math.max(8, Math.round(d / w * W)), sh = Math.max(8, Math.round(d / h * H)), edge = $('esEdge').value;
      const tira = (cw, ch, fn) => { const s = document.createElement('canvas'); s.width = cw; s.height = ch; const x = s.getContext('2d'); x.fillStyle = '#F4F2EC'; x.fillRect(0, 0, cw, ch); if (edge === 'mirror') fn(x); else { x.fillStyle = edge; x.fillRect(0, 0, cw, ch); } return s; };
      const set = (m, s) => { if (m.map) m.map.dispose(); m.map = sRGB(new T.CanvasTexture(s)); m.needsUpdate = true; };
      [tira(sw, H, x => { x.translate(sw, 0); x.scale(-1, 1); x.drawImage(c, W - sw, 0, sw, H, 0, 0, sw, H); }),
       tira(sw, H, x => { x.translate(sw, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, sw, H, 0, 0, sw, H); }),
       tira(W, sh, x => { x.translate(0, sh); x.scale(1, -1); x.drawImage(c, 0, 0, W, sh, 0, 0, W, sh); }),
       tira(W, sh, x => { x.translate(0, sh); x.scale(1, -1); x.drawImage(c, 0, H - sh, W, sh, 0, 0, W, sh); })].forEach((s, i) => set(lados[i], s));
      const f = document.createElement('canvas'); f.width = W; f.height = H; const fx = f.getContext('2d'); fx.fillStyle = '#F4F2EC'; fx.fillRect(0, 0, W, H); fx.drawImage(c, 0, 0); set(frente, f);
    } };
  },
  mousepad(v) {
    const g = new T.Group(), s = rrect(22, 18, 1.4);
    const base = mesh(new T.ExtrudeGeometry(s, { depth: .25, bevelEnabled: true, bevelThickness: .06, bevelSize: .06, bevelSegments: 4, curveSegments: 18 }), std({ color: col(v), roughness: .9, bumpMap: GRANO, bumpScale: .02 }));
    const tg = new T.ShapeGeometry(s, 18); remapUV(tg, 22, 18);
    const pm = conDiseno(std({ color: col('#ffffff'), roughness: .78, bumpMap: TEJIDO, bumpScale: .008, sheen: .3 })); const top = mesh(tg, pm); top.position.z = .315;
    const m = new T.Group(); m.add(base, top); m.rotation.x = -Math.PI / 2; g.add(m);
    return { group: g, refresh(c) { ponerDiseno(pm, c); } };
  }
};

/* ================================================================ montaje y cámara */
let cur = null, centro = new T.Vector3(), radio = 10, montando = 0;
const prodKey = () => document.querySelector('[name=esProd]:checked').value;
function liberar(g) { g.traverse(o => { if (!o.isMesh) return; [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); if (o.userData.propia) o.geometry.dispose(); }); }
function variantValue(k) { const vals = Object.values(P[k].variants), s = $('esVariant'); return (curKey === k && s.value !== '') ? (vals[+s.value] ?? vals[0]) : vals[0]; }
async function mount(k, vista) {
  const id = ++montando; const v = variantValue(k);
  $('esCargando').hidden = !(P[k].glb && !cacheGLB[typeof P[k].glb === 'function' ? P[k].glb(v) : P[k].glb]);
  let nuevo;
  try { nuevo = P[k].glb ? await desdeGLB(k, v) : CODIGO[k](v); }
  catch (e) { $('esCargando').hidden = true; status('No se pudo cargar el modelo. Revisa tu conexión.'); return; }
  if (id !== montando) { liberar(nuevo.group); return; }
  $('esCargando').hidden = true;
  if (cur) { scene.remove(cur.group); liberar(cur.group); }
  cur = nuevo; scene.add(cur.group); cur.refresh(compose(k));
  const box = new T.Box3().setFromObject(cur.group), sph = box.getBoundingSphere(new T.Sphere());
  centro.copy(sph.center); radio = sph.radius;
  sol.position.set(centro.x + radio * 1.2, centro.y + radio * 3, centro.z + radio * 1.8); sol.target.position.copy(centro);
  ctl.minDistance = radio * 1.1; ctl.maxDistance = radio * 8;
  sombraContacto(box);
  if (vista !== false) setView(k, vista ?? P[k].def ?? 1, true);
}
let anim = null;
function setView(k, i, suave) {
  const p = P[k], [, az, pol, zoom = 1] = p.views[i], vf = cam.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * cam.aspect);
  const d = radio / Math.sin(Math.min(vf, hf) / 2) * 1.08 * zoom;
  const fin = new T.Vector3(centro.x + d * Math.sin(pol) * Math.sin(az), centro.y + d * Math.cos(pol), centro.z + d * Math.sin(pol) * Math.cos(az));
  $('esViews').querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i));
  if (!suave || matchMedia('(prefers-reduced-motion: reduce)').matches) { cam.position.copy(fin); ctl.target.copy(centro); ctl.update(); return; }
  anim = { t0: performance.now(), dur: 750, p0: cam.position.clone(), p1: fin, c0: ctl.target.clone(), c1: centro.clone() };
}
function fillVariants(k) {
  const p = P[k]; $('esVarLabel').textContent = p.varLabel;
  $('esVariant').innerHTML = Object.keys(p.variants).map((n, i) => `<option value="${i}">${n}</option>`).join('');
  $('esVarRow').hidden = Object.keys(p.variants).length < 2;
  $('esSizeRow').hidden = $('esOrientRow').hidden = $('esEdgeRow').hidden = k !== 'lienzo';
  $('esCalorRow').hidden = !p.calor;
  $('esBg').value = p.bg;
  $('esViews').innerHTML = p.views.map((v, i) => `<button type="button" data-v="${i}">${v[0]}</button>`).join('');
}
function selectProduct(restaurando) {
  const k = prodKey(); if (k !== curKey) { curKey = null; fillVariants(k); curKey = k; }
  $('esTitle').textContent = P[k].name; mount(k); updateSpec(); if (!restaurando) guardar();
}
function refresh() { if (!cur) return; cur.refresh(compose(curKey)); updateSpec(); if (paso === 4) resumen(); }
let tGuardar; const refreshG = () => { refresh(); clearTimeout(tGuardar); tGuardar = setTimeout(guardar, 400); galeriaPendiente(); };

$('esProds').addEventListener('change', () => selectProduct());
$('esVariant').addEventListener('change', () => { mount(curKey, curKey === 'funda' ? undefined : false); updateSpec(); guardar(); });
$('esSize').addEventListener('change', () => { mount(curKey); updateSpec(); guardar(); });
document.querySelectorAll('[name=esOrient]').forEach(e => e.addEventListener('change', () => { mount(curKey); updateSpec(); guardar(); }));
['esScale', 'esOx', 'esOy', 'esCalor'].forEach(id => $(id).addEventListener('input', refreshG));
['esRot', 'esBg', 'esEdge'].forEach(id => $(id).addEventListener('change', refreshG));
document.querySelectorAll('[name=esFit]').forEach(e => e.addEventListener('change', refreshG));
$('esReset').addEventListener('click', () => { $('esScale').value = 100; $('esOx').value = 0; $('esOy').value = 0; $('esRot').value = 0; document.querySelector('[name=esFit][value=cover]').checked = true; refreshG(); });
$('esViews').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setView(curKey, +b.dataset.v, true); });
$('esSpin').addEventListener('click', () => { ctl.autoRotate = !ctl.autoRotate; $('esSpin').setAttribute('aria-pressed', ctl.autoRotate); });
$('esZona').addEventListener('click', () => { zona = !zona; $('esZona').setAttribute('aria-pressed', zona); refresh(); });
document.querySelectorAll('.es-fondos button').forEach(b => b.addEventListener('click', () => {
  stage.dataset.fondo = b.dataset.fondo; document.querySelectorAll('.es-fondos button').forEach(x => x.setAttribute('aria-checked', x === b)); guardar();
}));

/* ================================================================ pasos */
let paso = 1;
const SIG = { 1: 'Siguiente: Diseño →', 2: 'Siguiente: Ajustes →', 3: 'Siguiente: Confirmar →' };
function irPaso(n) {
  paso = Math.min(4, Math.max(1, n));
  document.querySelectorAll('.es-paso').forEach(s => { s.hidden = +s.dataset.paso !== paso; });
  document.querySelectorAll('#esPasos button').forEach(b => { const i = +b.dataset.paso; if (i === paso) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.classList.toggle('hecho', i < paso); });
  $('esAtras').hidden = paso === 1; $('esSig').hidden = paso === 4; $('esSig').textContent = SIG[paso] || '';
  if (paso === 4) resumen();
  status(''); guardar();
}
$('esPasos').addEventListener('click', e => { const b = e.target.closest('button'); if (b) irPaso(+b.dataset.paso); });
$('esSig').addEventListener('click', () => irPaso(paso + 1));
$('esAtras').addEventListener('click', () => irPaso(paso - 1));

/* ================================================================ ficha, recomendaciones y resumen */
const px300 = c => Math.round(c / 2.54 * 300);
function calidad() {
  const [wc, hc] = P[curKey].print();
  if (!IMG || !PROPIO) return null;
  if (VECTOR) return { ppi: null, cls: 'ok', lbl: 'Óptima (vector)' };
  const iw = IMG.naturalWidth || IMG.width, ih = IMG.naturalHeight || IMG.height, rot = +$('esRot').value, [a, b] = rot % 180 ? [ih, iw] : [iw, ih];
  const pw = a / (wc / 2.54), ph = b / (hc / 2.54), ppi = Math.round((fitMode() === 'contain' ? Math.max(pw, ph) : Math.min(pw, ph)) / (+$('esScale').value / 100));
  return { ppi, cls: ppi >= 250 ? 'ok' : ppi >= 150 ? 'mid' : 'low', lbl: ppi >= 250 ? 'Óptima' : ppi >= 150 ? 'Aceptable' : 'Baja: puede verse pixelada', recorte: Math.abs((a / b) / (wc / hc) - 1) > .08 && fitMode() === 'cover' };
}
function updateSpec() {
  const k = curKey; if (!k) return; const [wc, hc] = P[k].print(), q = calidad();
  const rows = [['Área de impresión', `${fmt(wc)} × ${fmt(hc)} cm`], ['Ideal a 300 ppp', `${px300(wc)} × ${px300(hc)} px`], ['Técnica', P[k].tech]];
  if (q) { if (q.ppi) rows.push(['Resolución efectiva', `${q.ppi} ppp`]); rows.push(['Calidad', `<span class="es-badge ${q.cls}">${q.lbl}</span>`]); if (q.recorte) rows.push(['Proporción', 'se recorta para llenar el área']); }
  $('esSpec').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
  $('esReco').innerHTML = [`Tamaño ideal: <b>${px300(wc)} × ${px300(hc)} px</b> (300 ppp). Desde la mitad se ve bien.`,
    P[k].bg === 'none' ? 'PNG con fondo transparente: así se ve el color del producto alrededor.' : 'PNG o JPG; el fondo del área se rellena en blanco.',
    'También sirve SVG (logos e ilustraciones vectoriales).', P[k].note].map(t => `<li>${t}</li>`).join('');
}
function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]); }
function varNombre() { const ks = Object.keys(P[curKey].variants); return ks.length > 1 ? ks[+$('esVariant').value || 0] : ''; }
function resumen() {
  const q = calidad(), [wc, hc] = P[curKey].print();
  const rows = [['Producto', P[curKey].name], ...(varNombre() ? [[P[curKey].varLabel, varNombre()]] : []), ...(curKey === 'lienzo' ? [['Formato', `${wc} × ${hc} cm`]] : []),
    ['Diseño', esc(PROPIO ? IMGNAME : 'Ejemplo CHAKA (sube el tuyo en el paso 2)')], ['Calidad', q ? `<span class="es-badge ${q.cls}">${q.lbl}</span>` : '—']];
  $('esResumen').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
  try { $('esRef').src = capturar(520).toDataURL('image/jpeg', .85); } catch (e) { }
}
const cant = () => Math.max(1, Math.min(999, parseInt($('esCant').value, 10) || 1));
$('esMenos').addEventListener('click', () => { $('esCant').value = Math.max(1, cant() - 1); });
$('esMas').addEventListener('click', () => { $('esCant').value = Math.min(999, cant() + 1); });

/* ================================================================ render y exportación */
function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(stage);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function loop(now) {
  if (!document.querySelector('[data-view=estudio]').hidden) {
    if (anim) { const t = Math.min(1, (now - anim.t0) / anim.dur), e = ease(t); cam.position.lerpVectors(anim.p0, anim.p1, e); ctl.target.lerpVectors(anim.c0, anim.c1, e); if (t >= 1) anim = null; }
    ctl.update(); R.render(scene, cam);
  }
  requestAnimationFrame(loop);
}
ctl.addEventListener('start', () => { anim = null; });
function fondoCanvas(x, w, h) {
  const cs = getComputedStyle(stage), g = x.createRadialGradient(w / 2, h * .32, 0, w / 2, h * .32, Math.max(w, h) * .95);
  g.addColorStop(0, cs.getPropertyValue('--g1').trim()); g.addColorStop(.62, cs.getPropertyValue('--g2').trim()); g.addColorStop(1, cs.getPropertyValue('--g3').trim());
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}
function capturar(lado) {   // imagen cuadrada desde la cámara actual
  const c = document.createElement('canvas'); c.width = c.height = lado; const x = c.getContext('2d'); fondoCanvas(x, lado, lado);
  const old = R.getPixelRatio(), size = R.getSize(new T.Vector2()), a = cam.aspect;
  R.setPixelRatio(1); R.setSize(lado, lado, false); cam.aspect = 1; cam.updateProjectionMatrix(); R.render(scene, cam);
  x.drawImage(R.domElement, 0, 0, lado, lado);
  R.setPixelRatio(old); R.setSize(size.x, size.y, false); cam.aspect = a; cam.updateProjectionMatrix();
  return c;
}
function exportar() {
  const w = stage.clientWidth, h = stage.clientHeight, k = 2400 / Math.max(w, h), old = R.getPixelRatio();
  R.setPixelRatio(k); R.setSize(w, h, false); R.render(scene, cam);
  const c = document.createElement('canvas'); c.width = R.domElement.width; c.height = R.domElement.height; const x = c.getContext('2d');
  fondoCanvas(x, c.width, c.height); x.drawImage(R.domElement, 0, 0); R.setPixelRatio(old); resize();
  const oscuro = stage.dataset.fondo === 'verde', im = oscuro ? isoClaro : iso;
  if (im.complete && im.naturalWidth) { const s = c.height * .07, ww = s * im.naturalWidth / im.naturalHeight, m = c.height * .035; x.globalAlpha = .9; x.drawImage(im, c.width - ww - m, c.height - s - m, ww, s); x.globalAlpha = 1;
    x.font = `600 ${Math.round(s * .26)}px Raleway, sans-serif`; x.fillStyle = oscuro ? C.arena : C.verde; x.textAlign = 'right'; x.fillText(P[curKey].name.toUpperCase(), c.width - ww - m * 1.5, c.height - m - s * .12); }
  return c;
}
const slug = s => s.normalize('NFD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').toLowerCase();
function descargar(c, nombre) { c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }, 'image/png'); }
$('esShot').addEventListener('click', () => { descargar(exportar(), `chaka-referencia-${slug(P[curKey].name)}.png`); status('Imagen de referencia descargada: adjúntala junto a tu diseño en WhatsApp.'); });
$('esTpl').addEventListener('click', () => {
  const k = curKey, [wc, hc] = P[k].print(), W = px300(wc), H = px300(hc), f = Math.min(1, 6000 / Math.max(W, H));
  const c = document.createElement('canvas'); c.width = W * f; c.height = H * f; const x = c.getContext('2d'), u = c.width / wc;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.setLineDash([u * .4, u * .25]); x.lineWidth = Math.max(2, u * .06);
  const circ = ['chapita', 'destapador', 'espejo'].includes(k);
  if (circ) { x.strokeStyle = C.terracota; x.beginPath(); x.arc(c.width / 2, c.height / 2, u * 2.9, 0, TAU); x.stroke(); x.strokeStyle = C.verde; x.beginPath(); x.arc(c.width / 2, c.height / 2, u * 2.25, 0, TAU); x.stroke(); }
  else { x.strokeStyle = C.verde; x.strokeRect(u * .5, u * .5, c.width - u, c.height - u); }
  x.setLineDash([]); x.fillStyle = C.verde; x.textAlign = 'center'; x.font = `700 ${u * 1.1}px Raleway, sans-serif`; x.fillText(P[k].name, c.width / 2, c.height / 2 - u * .4);
  x.font = `500 ${u * .6}px Poppins, sans-serif`; x.fillStyle = '#46594F'; x.fillText(`${fmt(wc)} × ${fmt(hc)} cm · ${W} × ${H} px a 300 ppp`, c.width / 2, c.height / 2 + u * .6);
  x.font = `400 ${u * .42}px Poppins, sans-serif`; x.fillText(circ ? 'Naranjo: borde visible · Verde: zona segura para texto' : 'Línea punteada: zona segura (5 mm)', c.width / 2, c.height / 2 + u * 1.4);
  descargar(c, `chaka-plantilla-${slug(P[k].name)}-${W}x${H}.png`); status('Plantilla descargada. Diseña dentro de la zona segura.');
});
$('esAdd').addEventListener('click', () => {
  const v = varNombre(), n = cant(), obs = $('esObs').value.trim().replace(/[<>"'&`]/g, '').slice(0, 140);
  const archivo = PROPIO ? IMGNAME.replace(/[<>"'&`]/g, '') : 'diseño por definir';
  const linea = `${P[curKey].name}${v ? ' (' + v + ')' : ''}${curKey === 'lienzo' ? ' ' + P.lienzo.print().join('×') + ' cm' : ''} · ${n} u. · diseño: ${archivo}${obs ? ' · Obs.: ' + obs : ''}`;
  if (window.chakaPedido) { window.chakaPedido.agregar(linea); status('Agregado a tu pedido. Al enviar el mensaje por WhatsApp, adjunta tu diseño y la imagen de referencia.'); }
});

/* ================================================================ sesión (se guarda mientras la pestaña esté abierta) */
function guardar() {
  if (!curKey) return;
  const s = { prod: curKey, variante: $('esVariant').value, paso, fondo: stage.dataset.fondo, size: $('esSize').value, orient: document.querySelector('[name=esOrient]:checked').value,
    fit: fitMode(), scale: $('esScale').value, ox: $('esOx').value, oy: $('esOy').value, rot: $('esRot').value, bg: $('esBg').value, edge: $('esEdge').value, calor: $('esCalor').value };
  try { sessionStorage.setItem('chakaEstudio', JSON.stringify(s)); } catch (e) { }
  if (PROPIO && IMG && IMG.dataURL) { try { sessionStorage.setItem('chakaEstudioImg', JSON.stringify({ n: IMGNAME, v: VECTOR, u: IMG.dataURL })); } catch (e) { /* imagen muy grande para la sesión */ } }
}
function restaurar() {
  let s; try { s = JSON.parse(sessionStorage.getItem('chakaEstudio') || 'null'); } catch (e) { }
  if (!s || !P[s.prod]) return false;
  document.querySelector(`[name=esProd][value=${s.prod}]`).checked = true; curKey = null; fillVariants(s.prod); curKey = s.prod;
  $('esVariant').value = s.variante || 0; $('esSize').value = s.size || '30x40'; document.querySelector(`[name=esOrient][value=${s.orient || 'v'}]`).checked = true;
  document.querySelector(`[name=esFit][value=${s.fit || 'cover'}]`).checked = true;
  ['scale', 'ox', 'oy', 'rot', 'bg', 'edge', 'calor'].forEach(k => { const el = $('es' + k[0].toUpperCase() + k.slice(1)); if (s[k] != null) el.value = s[k]; });
  if (s.fondo) document.querySelector(`.es-fondos [data-fondo=${s.fondo}]`)?.click();
  paso = s.paso || 1; return true;
}

/* ================================================================ galería «Así se ven en foto» con el diseño del cliente
   Cada foto viene con 4 capas renderizadas en Blender (herramientas/generador-mockups/pases_galeria.py):
   _p producto sin impresión · _b área en blanco · _n área en negro · _uv coordenadas del área por píxel (12 bits).
   foto = p + alfa × (n + diseño × (b − n) − p). Todo se calcula aquí: el diseño no sale del navegador. */
const GAL = { taza: 'taza', tazon: 'tazon', taza_magica_caliente: 'magica', schopero: 'schopero', lienzo: 'lienzo', chapita: 'chapita',
  llavero_destapador: 'destapador', llavero_espejo: 'espejo', mousepad: 'mousepad', funda: 'funda', polera: 'polera', poleron: 'poleron', frasco: 'frasco' };
const AREA_GAL = { lienzo: [30, 40], funda: [35, 25] };
const capas = {};
let galSucia = false, galVisible = false, galVista = 'tuyo', tGal;
const figs = [...document.querySelectorAll('.galeria figure[data-k]')];
const leerImg = src => new Promise((ok, mal) => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); ok(x.getImageData(0, 0, c.width, c.height)); }; im.onerror = mal; im.src = src; });
function cargarCapas(k) {
  return capas[k] || (capas[k] = Promise.all(['p', 'b', 'n'].map(c => leerImg(`estudio/galeria/${k}_${c}.jpg${VER}`)).concat(leerImg(`estudio/galeria/${k}_uv.png${VER}`)))
    .then(([p, b, n, uv]) => ({ p, b, n, uv })).catch(() => { delete capas[k]; return null; }));
}
function disenoGaleria(k) {
  const prod = GAL[k];
  let c = compose(prod, { area: AREA_GAL[k], bg: prod === curKey ? $('esBg').value : P[prod].bg, sinZona: true, max: 1024 });
  if (k === 'lienzo') {   // mismo despliegue que en Blender: cantos en espejo alrededor del frente
    const W = c.width, H = c.height, m = Math.round(3.5 / 30 * W), e = document.createElement('canvas'); e.width = W + 2 * m; e.height = H + 2 * m; const x = e.getContext('2d');
    x.fillStyle = '#F4F2EC'; x.fillRect(0, 0, e.width, e.height); x.drawImage(c, m, m);
    x.save(); x.translate(m, 0); x.scale(-1, 1); x.drawImage(c, 0, 0, m, H, 0, m, m, H); x.restore();
    x.save(); x.translate(W + 2 * m, 0); x.scale(-1, 1); x.drawImage(c, W - m, 0, m, H, 0, m, m, H); x.restore();
    x.save(); x.translate(0, m); x.scale(1, -1); x.drawImage(e, 0, m, e.width, m, 0, 0, e.width, m); x.restore();
    x.save(); x.translate(0, 2 * (H + m)); x.scale(1, -1); x.drawImage(e, 0, H, e.width, m, 0, H + m, e.width, m); x.restore();
    c = e;
  }
  return c.getContext('2d').getImageData(0, 0, c.width, c.height);
}
function componerFoto(L, D, salida) {
  const W = L.p.width, H = L.p.height, P0 = L.p.data, B = L.b.data, N = L.n.data, U = L.uv.data, d = D.data, dw = D.width, dh = D.height;
  const out = salida.getContext('2d').createImageData(W, H), o = out.data;
  for (let i = 0, n = W * H * 4; i < n; i += 4) {
    const r = U[i], g = U[i + 1], bb = U[i + 2];
    if (!(r | g | bb)) { o[i] = P0[i]; o[i + 1] = P0[i + 1]; o[i + 2] = P0[i + 2]; o[i + 3] = 255; continue; }
    const u = (((r << 4) | (g >> 4)) - 1) / 4094, v = ((((g & 15) << 8) | bb) - 1) / 4094;
    const fx = Math.min(dw - 1.001, Math.max(0, u * dw - .5)), fy = Math.min(dh - 1.001, Math.max(0, (1 - v) * dh - .5));
    const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, j = (y0 * dw + x0) * 4, j2 = j + dw * 4;
    const w00 = (1 - ax) * (1 - ay), w10 = ax * (1 - ay), w01 = (1 - ax) * ay, w11 = ax * ay;
    const a = (d[j + 3] * w00 + d[j + 7] * w10 + d[j2 + 3] * w01 + d[j2 + 7] * w11) / 255;
    for (let c = 0; c < 3; c++) {
      const dc = a > 0 ? (d[j + c] * d[j + 3] * w00 + d[j + 4 + c] * d[j + 7] * w10 + d[j2 + c] * d[j2 + 3] * w01 + d[j2 + 4 + c] * d[j2 + 7] * w11) / (a * 255 * 255) : 0;
      const conDis = N[i + c] + dc * (B[i + c] - N[i + c]);
      o[i + c] = P0[i + c] + a * (conDis - P0[i + c]);
    }
    o[i + 3] = 255;
  }
  salida.width = W; salida.height = H; salida.getContext('2d').putImageData(out, 0, 0);
}
function galeriaPendiente() { galSucia = true; clearTimeout(tGal); tGal = setTimeout(actualizarGaleria, 700); }
async function actualizarGaleria() {
  if (!galSucia || !galVisible || !figs.length) return;
  galSucia = false;
  const propio = PROPIO && galVista === 'tuyo';
  $('galEstado').hidden = !PROPIO;
  $('galTitulo').textContent = propio ? 'Así se vería tu diseño en foto' : 'Así se ven en foto';
  for (const f of figs) {
    const k = f.dataset.k, cv2 = f.querySelector('canvas'), img = f.querySelector('img');
    if (!propio || !GAL[k]) { cv2.hidden = true; img.hidden = false; f.classList.remove('tuyo'); continue; }
    f.classList.add('cargando');
    const L = await cargarCapas(k); if (!L) { f.classList.remove('cargando'); continue; }
    if (galSucia) return;                      // cambió algo mientras cargaba: se recalcula de nuevo
    componerFoto(L, disenoGaleria(k), cv2);
    cv2.hidden = false; img.hidden = true; f.classList.add('tuyo'); f.classList.remove('cargando');
    await new Promise(r => setTimeout(r, 0));  // deja respirar a la página entre foto y foto
  }
}
if (figs.length) {
  new IntersectionObserver(es => { galVisible = es.some(e => e.isIntersecting); if (galVisible) actualizarGaleria(); }, { rootMargin: '300px' }).observe(document.querySelector('.galeria'));
  figs.forEach(f => {
    const ir = () => { const prod = GAL[f.dataset.k] || (f.dataset.k === 'taza_magica_frio' ? 'magica' : null); if (!prod) return; document.querySelector(`[name=esProd][value=${prod}]`).checked = true; selectProduct(); irPaso(PROPIO ? 3 : 2); stage.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    f.addEventListener('click', ir); f.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
  });
  $('galVer').addEventListener('click', () => { galVista = galVista === 'tuyo' ? 'ejemplo' : 'tuyo'; $('galVer').textContent = galVista === 'tuyo' ? 'Ver fotos de ejemplo' : 'Ver con mi diseño'; galSucia = true; actualizarGaleria(); });
}

/* ================================================================ arranque */
function status(t) { $('esStatus').textContent = t; }
Promise.all([document.fonts.ready, new Promise(r => { if (iso.complete) r(); else iso.onload = iso.onerror = r; })]).then(() => {
  const l = $('esLoad'); if (l) l.remove();
  const habia = restaurar();
  resize(); requestAnimationFrame(loop);
  selectProduct(true);
  let img = null; try { img = JSON.parse(sessionStorage.getItem('chakaEstudioImg') || 'null'); } catch (e) { }
  if (img && img.u) abrirDataURL(img.u, img.n, img.v, true); else loadDemo(true);
  irPaso(habia ? paso : 1);
  window.__estudio = { R, scene, cam, P, setView, irPaso, get key() { return curKey; } };
});
}
})();
