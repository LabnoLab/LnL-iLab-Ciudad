import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ARButton } from 'three/addons/webxr/ARButton.js';

// ---------- La casa, en datos ----------
// Tres despachos al fondo (z de -4 a 0) y la sala de estar delante (z de 0 a 4).

const ALTO = 2.6;
const GROSOR = 0.12;
const FONDO = 0xe3ded5;

const DESPACHOS = [
  {
    id: 'aco', nombre: 'ACO', cx: -4, tinte: 0xf6d9cf, suelo: ['#d9a98f', '#cf9c82'], acento: '#c2452d',
    colgado: [
      // Piezas reales de la ACO (historias de los workshops de noviembre de 2026)
      { tipo: 'imagen', archivo: 'piezas/aco-historia-workshop-hoy.png', x: -0.8, ancho: 0.78, alto: 1.387 },
      { tipo: 'imagen', archivo: 'piezas/aco-historia-ultimas-plazas.png', x: 0.25, ancho: 0.78, alto: 1.387 },
      { tipo: 'pieza', pintar: piezaFormula, x: 1.08, ancho: 0.6, alto: 0.6 },
    ],
  },
  {
    id: 'afo', nombre: 'AFO', cx: 0, tinte: 0xd5e8dc, suelo: ['#a9c4b2', '#9db9a6'], acento: '#2f7d5b',
    colgado: [
      { tipo: 'md', archivo: 'docs/afo-ejemplo.md', x: -0.8, ancho: 0.82, alto: 1.16 },
      { tipo: 'pieza', pintar: graficoFinanzas, x: 0.55, ancho: 1.3, alto: 0.93 },
    ],
  },
  {
    id: 'aro', nombre: 'ARO', cx: 4, tinte: 0xd6def5, suelo: ['#a9b5d9', '#9da9cf'], acento: '#3a5bd9',
    colgado: [
      { tipo: 'md', archivo: 'docs/aro-ejemplo.md', x: -0.6, ancho: 0.82, alto: 1.16 },
      { tipo: 'pieza', pintar: notasAro, x: 0.7, ancho: 0.9, alto: 0.9 },
    ],
  },
];

const PERSONAJES = {
  aco: { piel: 0xf2c9a5, pelo: 0x3b2a20, ropa: 0xe4572e, pantalon: 0x2b2b33, peinado: 'melena', objeto: 'megafono', descanso: [-0.9, 2.3] },
  afo: { piel: 0xe8b98f, pelo: 0x1d1d24, ropa: 0x2f7d5b, pantalon: 0x3a3a44, peinado: 'mono', objeto: 'moneda', descanso: [0, 1.7] },
  aro: { piel: 0xf5d2b3, pelo: 0x8a4b2a, ropa: 0x3a5bd9, pantalon: 0x23294a, peinado: 'coleta', objeto: 'lupa', gafas: true, descanso: [0.9, 2.4] },
};

// ---------- Escena ----------

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);

const escena = new THREE.Scene();
escena.background = new THREE.Color(FONDO);

const camara = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.05, 200);
const lejos = window.innerWidth < window.innerHeight ? 1.9 : 1;
const VISTA_GENERAL = {
  pos: new THREE.Vector3(0, 9.5 * lejos, 10.5 * lejos),
  mira: new THREE.Vector3(0, 0.6, -0.8),
};
camara.position.copy(VISTA_GENERAL.pos);

const controles = new OrbitControls(camara, renderer.domElement);
controles.target.copy(VISTA_GENERAL.mira);
controles.enableDamping = true;
controles.maxPolarAngle = Math.PI / 2 - 0.02;

escena.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a4, 1.7));
const sol = new THREE.DirectionalLight(0xffffff, 1.3);
sol.position.set(4, 9, 6);
escena.add(sol);

// mundo = toda la casa. estructura (suelos y paredes) se oculta en realidad aumentada.
const mundo = new THREE.Group();
const estructura = new THREE.Group();
const contenido = new THREE.Group();
mundo.add(estructura, contenido);
escena.add(mundo);

// ---------- Piezas de construcción ----------

function caja(w, h, d, color, x, y, z, padre = contenido) {
  const malla = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  malla.position.set(x, y, z);
  padre.add(malla);
  return malla;
}

// Textura de píxel gordo: lienzo pequeño sin suavizar.
function texturaPixel(w, h, pintar) {
  const lienzo = document.createElement('canvas');
  lienzo.width = w;
  lienzo.height = h;
  pintar(lienzo.getContext('2d'), w, h);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.magFilter = THREE.NearestFilter;
  textura.minFilter = THREE.NearestFilter;
  textura.generateMipmaps = false;
  return textura;
}

function texturaFina(lienzo) {
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return textura;
}

function suelo(x0, x1, z0, z1, colores, tablas = false) {
  const w = x1 - x0;
  const d = z1 - z0;
  const textura = texturaPixel(w * 8, d * 8, (ctx, pw, ph) => {
    for (let j = 0; j < ph; j++) {
      for (let i = 0; i < pw; i++) {
        const par = tablas ? (Math.floor(j / 2) + Math.floor((i + (Math.floor(j / 2) % 2) * 3) / 6)) % 2 : (Math.floor(i / 4) + Math.floor(j / 4)) % 2;
        ctx.fillStyle = colores[par];
        ctx.fillRect(i, j, 1, 1);
      }
    }
  });
  const malla = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: textura }));
  malla.rotation.x = -Math.PI / 2;
  malla.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  estructura.add(malla);
}

function paredX(x0, x1, z, alto, color) { // pared a lo largo del eje x
  caja(x1 - x0, alto, GROSOR, color, (x0 + x1) / 2, alto / 2, z, estructura);
}
function paredZ(z0, z1, x, alto, color) { // pared a lo largo del eje z
  caja(GROSOR, alto, z1 - z0, color, x, alto / 2, (z0 + z1) / 2, estructura);
}

// ---------- Estructura ----------

const BLANCO = 0xf3efe7;
const ZOCALO = 0xd8d0c2;

suelo(-6, 6, 0, 4, ['#d8c9a8', '#cdbd9a'], true);
for (const d of DESPACHOS) {
  suelo(d.cx - 2, d.cx + 2, -4, 0, d.suelo);
  // pared del fondo de cada despacho, pintada con su color
  paredX(d.cx - 2, d.cx + 2, -4, ALTO, d.tinte);
}
paredZ(-4, 4, -6, ALTO, BLANCO);
paredZ(-4, 4, 6, ALTO, BLANCO);
paredZ(-4, 0, -2, ALTO, BLANCO);
paredZ(-4, 0, 2, ALTO, BLANCO);
// Murete entre los despachos y la sala, con una puerta por despacho
for (const [a, b] of [[-6, -3.3], [-2.3, 0.7], [1.7, 4.7], [5.7, 6]]) paredX(a, b, 0, 0.9, ZOCALO);
// Murete de la fachada, con la puerta de la casa en el centro
paredX(-6, -0.7, 4, 0.5, ZOCALO);
paredX(0.7, 6, 4, 0.5, ZOCALO);

// ---------- Muebles ----------

function planta(x, z) {
  caja(0.3, 0.3, 0.3, 0xb5651d, x, 0.15, z);
  caja(0.34, 0.3, 0.34, 0x3f8f4f, x, 0.5, z);
  caja(0.24, 0.26, 0.24, 0x56a864, x + 0.06, 0.78, z - 0.04);
  caja(0.16, 0.2, 0.16, 0x3f8f4f, x - 0.05, 1.0, z + 0.03);
}

function mesaTrabajo(cx) {
  caja(1.4, 0.06, 0.7, 0x8a6a4a, cx, 0.72, -2.0);
  caja(0.06, 0.69, 0.64, 0x6d5239, cx - 0.64, 0.345, -2.0);
  caja(0.06, 0.69, 0.64, 0x6d5239, cx + 0.64, 0.345, -2.0);
  // portátil, de espaldas a la cámara
  caja(0.4, 0.02, 0.28, 0x9aa0a8, cx, 0.76, -2.05);
  const tapa = caja(0.4, 0.26, 0.02, 0x7d838c, cx, 0.88, -1.9);
  tapa.rotation.x = 0.25;
}

for (const d of DESPACHOS) {
  mesaTrabajo(d.cx);
  planta(d.cx - 1.6, -0.5);
}

// ACO: foco de grabar
caja(0.06, 1.3, 0.06, 0x2b2b33, -5.5, 0.65, -2.2);
caja(0.34, 0.34, 0.08, 0xfff3c4, -5.5, 1.45, -2.2);
// AFO: archivador
caja(0.5, 1.1, 0.45, 0x8d949c, -1.6, 0.55, -2.4);
for (const y of [0.3, 0.62, 0.94]) caja(0.2, 0.04, 0.02, 0x2b2b33, -1.6, y, -2.16);
// ARO: estantería con libros
caja(0.9, 1.5, 0.3, 0x8a6a4a, 2.55, 0.75, -2.4);
const LOMOS = [0xc2452d, 0x3a5bd9, 0xd9a441, 0x2f7d5b, 0x7a4fb5, 0xe3ded5];
for (let fila = 0; fila < 3; fila++) {
  for (let i = 0; i < 6; i++) {
    caja(0.1, 0.3 - (i % 3) * 0.04, 0.2, LOMOS[(i + fila * 2) % 6], 2.22 + i * 0.13, 0.35 + fila * 0.45, -2.3);
  }
}

// Sala de estar: alfombra, sofá, mesita y planta
caja(3.4, 0.02, 2.2, 0xd9a441, 0, 0.01, 2.1);
caja(2.8, 0.02, 1.6, 0xe6bb62, 0, 0.02, 2.1);
caja(0.8, 0.4, 2.2, 0x5b6fb8, -5.3, 0.2, 2.1);
caja(0.22, 0.6, 2.2, 0x4c5fa3, -5.6, 0.6, 2.1);
caja(0.8, 0.22, 0.2, 0x4c5fa3, -5.3, 0.5, 1.1);
caja(0.8, 0.22, 0.2, 0x4c5fa3, -5.3, 0.5, 3.1);
caja(0.9, 0.06, 0.6, 0x8a6a4a, -3.9, 0.4, 2.1);
caja(0.7, 0.36, 0.4, 0x6d5239, -3.9, 0.19, 2.1);
planta(5.3, 3.3);
planta(5.3, 0.6);

// ---------- Hojas y piezas en la pared ----------

function limpiar(texto) {
  return texto.replace(/\*\*/g, '').replace(/`/g, '');
}

function partirEnLineas(ctx, texto, anchoMax) {
  const lineas = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (ctx.measureText(prueba).width > anchoMax && actual) {
      lineas.push(actual);
      actual = palabra;
    } else {
      actual = prueba;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

function pintarMarkdown(md, nombre, acento) {
  const w = 1240;
  const h = 1754;
  const lienzo = document.createElement('canvas');
  lienzo.width = w;
  lienzo.height = h;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fbfaf6';
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'top';

  const margen = 110;
  const ancho = w - margen * 2;
  let y = 130;

  const escribir = (texto, fuente, color, interlinea, sangria = 0) => {
    ctx.font = fuente;
    ctx.fillStyle = color;
    for (const linea of partirEnLineas(ctx, texto, ancho - sangria)) {
      ctx.fillText(linea, margen + sangria, y);
      y += interlinea;
    }
  };

  for (const cruda of md.split(/\r?\n/)) {
    const linea = limpiar(cruda.trim());
    if (!linea) {
      y += 18;
    } else if (linea.startsWith('# ')) {
      escribir(linea.slice(2), 'bold 76px Georgia, serif', acento, 92);
      y += 14;
      ctx.fillStyle = acento;
      ctx.fillRect(margen, y, 140, 6);
      y += 40;
    } else if (linea.startsWith('## ')) {
      y += 22;
      escribir(linea.slice(3), 'bold 46px Georgia, serif', '#1a1a1a', 60);
      y += 8;
    } else if (linea.startsWith('- ')) {
      ctx.fillStyle = acento;
      ctx.beginPath();
      ctx.arc(margen + 14, y + 22, 7, 0, Math.PI * 2);
      ctx.fill();
      escribir(linea.slice(2), '34px "Segoe UI", Roboto, sans-serif', '#1a1a1a', 48, 44);
      y += 6;
    } else {
      escribir(linea, '34px "Segoe UI", Roboto, sans-serif', '#1a1a1a', 48);
      y += 6;
    }
  }

  ctx.font = '24px "Segoe UI", Roboto, sans-serif';
  ctx.fillStyle = '#8a857b';
  ctx.fillText(nombre, margen, h - 90);
  return lienzo;
}

function lienzoDe(w, h) {
  const lienzo = document.createElement('canvas');
  lienzo.width = w;
  lienzo.height = h;
  return [lienzo, lienzo.getContext('2d')];
}

function pastillaEjemplo(ctx, x, y, color = '#1a1a1a') {
  ctx.font = 'bold 26px "Segoe UI", Roboto, sans-serif';
  const texto = 'Pieza de ejemplo';
  const w = ctx.measureText(texto).width + 44;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, 50, 25);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(texto, x + 22, y + 26);
}

// Pieza 1 de la ACO: la fórmula de la casa
function piezaFormula() {
  const [lienzo, ctx] = lienzoDe(1080, 1080);
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.fillStyle = '#fbfaf6';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 84px Georgia, serif';
  let y = 170;
  for (const linea of ['( personas', '+ creatividad', '+ impacto ) ^ IA']) {
    ctx.fillText(linea, 90, y);
    y += 112;
  }
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(90, y + 30, 200, 10);
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('= Inteligencia', 90, y + 80);
  ctx.fillText('Creativa', 90, y + 190);
  ctx.fillStyle = '#fbfaf6';
  ctx.font = 'bold 34px "Segoe UI", Roboto, sans-serif';
  ctx.fillText('LabnoLab', 90, 960);
  pastillaEjemplo(ctx, 760, 950, '#fbfaf6');
  return lienzo;
}

// Pieza 2 de la ACO: portada con personas de píxel
function piezaPersonas() {
  const [lienzo, ctx] = lienzoDe(1080, 1080);
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(0, 0, 1080, 1080);
  const persona = (x, y, pelo, ropa) => {
    const p = 26;
    ctx.fillStyle = pelo;
    ctx.fillRect(x, y, p * 6, p * 2);
    ctx.fillStyle = '#f2c9a5';
    ctx.fillRect(x, y + p * 2, p * 6, p * 4);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(x + p, y + p * 3, p, p);
    ctx.fillRect(x + p * 4, y + p * 3, p, p);
    ctx.fillStyle = ropa;
    ctx.fillRect(x - p, y + p * 6, p * 8, p * 5);
  };
  persona(130, 150, '#3b2a20', '#fbfaf6');
  persona(450, 110, '#1d1d24', '#1a1a1a');
  persona(770, 150, '#8a4b2a', '#fbfaf6');
  ctx.fillStyle = '#fbfaf6';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 150px Georgia, serif';
  ctx.fillText('IA para', 90, 520);
  ctx.fillText('personas', 90, 680);
  ctx.font = 'bold 34px "Segoe UI", Roboto, sans-serif';
  ctx.fillText('LabnoLab', 90, 960);
  pastillaEjemplo(ctx, 760, 950, '#fbfaf6');
  return lienzo;
}

// Gráfico de la AFO, con cifras inventadas
function graficoFinanzas() {
  const [lienzo, ctx] = lienzoDe(1400, 1000);
  ctx.fillStyle = '#fbfaf6';
  ctx.fillRect(0, 0, 1400, 1000);
  ctx.fillStyle = '#2f7d5b';
  ctx.textBaseline = 'top';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('Entra y sale, por mes', 90, 70);
  ctx.fillStyle = '#8a857b';
  ctx.font = '32px "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Cifras inventadas para la prueba', 90, 150);
  const meses = ['Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
  const entra = [62, 30, 74, 88, 70, 95];
  const sale = [48, 41, 52, 60, 55, 63];
  const base = 850;
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(90, base, 1220, 4);
  meses.forEach((mes, i) => {
    const x = 130 + i * 200;
    ctx.fillStyle = '#2f7d5b';
    ctx.fillRect(x, base - entra[i] * 6, 70, entra[i] * 6);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(x + 80, base - sale[i] * 6, 70, sale[i] * 6);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = '34px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(mes, x + 45, base + 24);
  });
  ctx.fillStyle = '#2f7d5b';
  ctx.fillRect(900, 80, 34, 34);
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(1090, 80, 34, 34);
  ctx.fillStyle = '#1a1a1a';
  ctx.font = '32px "Segoe UI", Roboto, sans-serif';
  ctx.fillText('Entra', 946, 78);
  ctx.fillText('Sale', 1136, 78);
  return lienzo;
}

// Notas adhesivas de la ARO
function notasAro() {
  const [lienzo, ctx] = lienzoDe(1000, 1000);
  ctx.fillStyle = '#b98d5e';
  ctx.fillRect(0, 0, 1000, 1000);
  const nota = (x, y, color, lineas) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, 420, 420);
    ctx.fillStyle = '#1a1a1a';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 44px "Segoe UI", Roboto, sans-serif';
    lineas.forEach((linea, i) => ctx.fillText(linea, x + 34, y + 44 + i * 60));
  };
  nota(50, 50, '#ffe27a', ['Leer con', 'calma,', 'no con prisa']);
  nota(530, 90, '#a8d5ff', ['Una idea', 'por lectura']);
  nota(90, 530, '#ffb3a1', ['Citar', 'siempre', 'la fuente']);
  nota(540, 550, '#b9e5b0', ['¿Y esto,', 'para quién', 'sirve?']);
  return lienzo;
}

const colgados = [];

async function colgar(despacho) {
  // corcho
  caja(3.1, 1.55, 0.04, 0xb98d5e, despacho.cx, 1.6, -4 + GROSOR / 2 + 0.02);
  caja(3.2, 1.65, 0.02, 0x7a5a3a, despacho.cx, 1.6, -4 + GROSOR / 2 + 0.005);
  for (const item of despacho.colgado) {
    let textura;
    if (item.tipo === 'md') {
      const md = await fetch(item.archivo, { cache: 'no-store' }).then((r) => r.text());
      textura = texturaFina(pintarMarkdown(md, item.archivo, despacho.acento));
    } else if (item.tipo === 'imagen') {
      textura = await new THREE.TextureLoader().loadAsync(item.archivo);
      textura.colorSpace = THREE.SRGBColorSpace;
      textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
    } else {
      textura = texturaFina(item.pintar());
    }
    const hoja = new THREE.Mesh(
      new THREE.PlaneGeometry(item.ancho, item.alto),
      new THREE.MeshBasicMaterial({ map: textura })
    );
    hoja.position.set(despacho.cx + item.x, 1.6, -4 + GROSOR / 2 + 0.05);
    hoja.userData.tipo = 'colgado';
    contenido.add(hoja);
    colgados.push(hoja);
    caja(0.035, 0.035, 0.035, 0xc2452d, despacho.cx + item.x, 1.6 + item.alto / 2 - 0.05, -4 + GROSOR / 2 + 0.07);
  }
}

// ---------- Personajes de vóxel ----------

function cara(def) {
  const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
  return texturaPixel(16, 14, (ctx) => {
    ctx.fillStyle = hex(def.piel);
    ctx.fillRect(0, 0, 16, 14);
    ctx.fillStyle = hex(def.pelo);
    ctx.fillRect(0, 0, 16, 3); // flequillo
    if (def.peinado === 'mono') ctx.fillRect(0, 3, 5, 1);
    if (def.peinado === 'melena') { ctx.fillRect(0, 3, 1, 9); ctx.fillRect(15, 3, 1, 9); }
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(4, 6, 2, 2);
    ctx.fillRect(10, 6, 2, 2);
    ctx.fillStyle = '#e88a8a';
    ctx.fillRect(2, 9, 2, 1);
    ctx.fillRect(12, 9, 2, 1);
    ctx.fillStyle = '#a3433a';
    ctx.fillRect(7, 10, 2, 1);
    if (def.gafas) {
      ctx.fillStyle = '#1a1a1a';
      ctx.fillRect(3, 5, 4, 1); ctx.fillRect(3, 8, 4, 1); ctx.fillRect(3, 5, 1, 4); ctx.fillRect(6, 5, 1, 4);
      ctx.fillRect(9, 5, 4, 1); ctx.fillRect(9, 8, 4, 1); ctx.fillRect(9, 5, 1, 4); ctx.fillRect(12, 5, 1, 4);
      ctx.fillRect(7, 6, 2, 1);
    }
  });
}

function etiqueta(texto) {
  const lienzo = document.createElement('canvas');
  lienzo.width = 256;
  lienzo.height = 96;
  const ctx = lienzo.getContext('2d');
  ctx.fillStyle = '#fbfaf6';
  ctx.strokeStyle = '#1a1a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(8, 8, 240, 80, 40);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = 'bold 44px "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(texto, 128, 50);
  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura }));
  sprite.scale.set(0.5, 0.19, 1);
  return sprite;
}

function crearPersonaje(id, nombre) {
  const def = PERSONAJES[id];
  const g = new THREE.Group();
  const pieza = (w, h, d, color, x, y, z, padre = g) => caja(w, h, d, color, x, y, z, padre);

  // piernas y brazos cuelgan de un pivote para poder balancearlos
  const pivote = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); g.add(p); return p; };
  const piernaI = pivote(-0.1, 0.32);
  const piernaD = pivote(0.1, 0.32);
  pieza(0.15, 0.32, 0.17, def.pantalon, 0, -0.16, 0, piernaI);
  pieza(0.15, 0.32, 0.17, def.pantalon, 0, -0.16, 0, piernaD);
  pieza(0.42, 0.36, 0.25, def.ropa, 0, 0.5, 0);
  const brazoI = pivote(-0.265, 0.66);
  const brazoD = pivote(0.265, 0.66);
  pieza(0.1, 0.24, 0.13, def.ropa, 0, -0.12, 0, brazoI);
  pieza(0.1, 0.1, 0.13, def.piel, 0, -0.29, 0, brazoI);
  pieza(0.1, 0.24, 0.13, def.ropa, 0, -0.12, 0, brazoD);
  pieza(0.1, 0.1, 0.13, def.piel, 0, -0.29, 0, brazoD);

  // cabeza
  pieza(0.46, 0.4, 0.42, def.piel, 0, 0.9, 0);
  const rostro = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.4), new THREE.MeshBasicMaterial({ map: cara(def) }));
  rostro.position.set(0, 0.9, 0.212);
  g.add(rostro);
  pieza(0.5, 0.1, 0.46, def.pelo, 0, 1.13, 0);
  pieza(0.5, 0.34, 0.08, def.pelo, 0, 0.95, -0.22);
  if (def.peinado === 'melena') {
    pieza(0.06, 0.42, 0.36, def.pelo, -0.25, 0.9, -0.03);
    pieza(0.06, 0.42, 0.36, def.pelo, 0.25, 0.9, -0.03);
  } else if (def.peinado === 'mono') {
    pieza(0.2, 0.18, 0.2, def.pelo, 0, 1.26, -0.06);
  } else {
    pieza(0.13, 0.36, 0.13, def.pelo, 0, 0.84, -0.31);
  }

  // lo que lleva en la mano derecha
  if (def.objeto === 'megafono') {
    pieza(0.1, 0.1, 0.14, 0xfbfaf6, 0, -0.3, 0.12, brazoD);
    pieza(0.2, 0.2, 0.12, 0xd9a441, 0, -0.3, 0.25, brazoD);
  } else if (def.objeto === 'moneda') {
    const moneda = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.035, 12), new THREE.MeshLambertMaterial({ color: 0xe6b422 }));
    moneda.rotation.x = Math.PI / 2;
    moneda.position.set(0, -0.3, 0.12);
    brazoD.add(moneda);
  } else {
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.022, 6, 14), new THREE.MeshLambertMaterial({ color: 0x2b2b33 }));
    aro.position.set(0, -0.2, 0.14);
    brazoD.add(aro);
    pieza(0.035, 0.14, 0.035, 0x2b2b33, 0, -0.35, 0.14, brazoD);
  }

  const rotulo = etiqueta(nombre);
  rotulo.position.y = 1.6;
  g.add(rotulo);
  g.traverse((o) => { o.userData.agente = id; });
  return { grupo: g, piernaI, piernaD, brazoI, brazoD };
}

const agentes = new Map();
const estado = {}; // estado vigente de cada agente
let ultimoArchivo = {}; // último estado leído de estado.json

for (const d of DESPACHOS) {
  const def = PERSONAJES[d.id];
  const partes = crearPersonaje(d.id, d.nombre);
  // Recorrido: su sitio en la sala, la puerta del despacho, el pasillo junto a la mesa y su silla.
  const ruta = [
    new THREE.Vector3(def.descanso[0], 0, def.descanso[1]),
    new THREE.Vector3(d.cx + 1.2, 0, 0.7),
    new THREE.Vector3(d.cx + 1.2, 0, -2.75),
    new THREE.Vector3(d.cx, 0, -2.75),
  ];
  partes.grupo.position.copy(ruta[0]);
  contenido.add(partes.grupo);
  agentes.set(d.id, { ...partes, ruta, nodo: 0, hacia: 0, fase: Math.random() * 6 });
  estado[d.id] = 'descanso';
}

async function leerEstado() {
  try {
    const datos = await fetch('estado.json', { cache: 'no-store' }).then((r) => r.json());
    for (const id of Object.keys(datos)) {
      // Solo manda el archivo cuando cambia: así un toque en pantalla no se pisa al momento.
      if (datos[id] !== ultimoArchivo[id] && id in estado) estado[id] = datos[id];
    }
    ultimoArchivo = datos;
  } catch {
    // Sin estado.json (o a medio escribir): se queda como está.
  }
}
setInterval(leerEstado, 2000);
leerEstado();

function moverAgentes(dt, t) {
  for (const [id, a] of agentes) {
    const meta = estado[id] === 'trabajando' ? a.ruta.length - 1 : 0;
    if (a.hacia === a.nodo) {
      a.hacia = meta > a.nodo ? a.nodo + 1 : meta < a.nodo ? a.nodo - 1 : a.nodo;
    } else {
      const sube = a.hacia > a.nodo;
      if ((sube && meta <= a.nodo) || (!sube && meta >= a.nodo)) [a.nodo, a.hacia] = [a.hacia, a.nodo];
    }
    const g = a.grupo;
    const falta = a.ruta[a.hacia].clone().sub(g.position);
    falta.y = 0;
    const distancia = falta.length();
    if (distancia > 0.02) {
      falta.normalize();
      g.position.addScaledVector(falta, Math.min(distancia, 1.5 * dt));
      g.rotation.y = Math.atan2(falta.x, falta.z);
      const paso = Math.sin(t * 10 + a.fase) * 0.7;
      a.piernaI.rotation.x = paso;
      a.piernaD.rotation.x = -paso;
      a.brazoI.rotation.x = -paso * 0.7;
      a.brazoD.rotation.x = paso * 0.7;
      g.position.y = Math.abs(Math.sin(t * 10 + a.fase)) * 0.04;
    } else {
      a.nodo = a.hacia;
      g.rotation.y *= 0.85; // se gira hacia la cámara
      a.piernaI.rotation.x = 0;
      a.piernaD.rotation.x = 0;
      g.position.y = 0;
      if (a.nodo === a.ruta.length - 1) {
        // tecleando
        a.brazoI.rotation.x = -1.2 + Math.sin(t * 14 + a.fase) * 0.12;
        a.brazoD.rotation.x = -1.2 + Math.cos(t * 14 + a.fase) * 0.12;
      } else {
        a.brazoI.rotation.x = 0;
        a.brazoD.rotation.x = Math.sin(t * 1.5 + a.fase) * 0.08;
        g.position.y = Math.sin(t * 1.5 + a.fase) * 0.01;
      }
    }
  }
}

// Coloca a cada agente en su destino de golpe (para exportar la foto fija).
function colocar() {
  for (const [id, a] of agentes) {
    a.nodo = a.hacia = estado[id] === 'trabajando' ? a.ruta.length - 1 : 0;
    a.grupo.position.copy(a.ruta[a.nodo]);
    a.grupo.rotation.y = 0;
  }
}

// ---------- Cámara ----------

let viaje = null;
function irA(pos, mira) {
  viaje = { pos: pos.clone(), mira: mira.clone() };
}
function mirarColgado(hoja) {
  const mira = hoja.position.clone();
  irA(mira.clone().add(new THREE.Vector3(0, 0, 1.7)), mira);
}

document.getElementById('btn-general').addEventListener('click', () => irA(VISTA_GENERAL.pos, VISTA_GENERAL.mira));
for (const d of DESPACHOS) {
  const boton = document.createElement('button');
  boton.textContent = `Despacho ${d.nombre}`;
  boton.addEventListener('click', () => irA(new THREE.Vector3(d.cx, 2.3, 1.4), new THREE.Vector3(d.cx, 1.3, -4)));
  document.getElementById('barra').insertBefore(boton, document.getElementById('btn-visor'));
}

// Visor de realidad aumentada de Google (Android): abre modelos/oficina.glb con la cámara.
{
  const glb = new URL('modelos/oficina.glb', location.href).href;
  document.getElementById('btn-visor').href =
    `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(glb)}&mode=ar_preferred&resizable=true` +
    '#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;' +
    `S.browser_fallback_url=${encodeURIComponent(location.href)};end;`;
}

// ---------- Toques ----------

const rayo = new THREE.Raycaster();
let pulsado = null;

renderer.domElement.addEventListener('pointerdown', (e) => { pulsado = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!pulsado || Math.hypot(e.clientX - pulsado[0], e.clientY - pulsado[1]) > 6) return;
  const punto = new THREE.Vector2(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1
  );
  rayo.setFromCamera(punto, camara);
  const toque = rayo.intersectObjects(contenido.children, true)[0];
  if (!toque) return;
  const datos = toque.object.userData;
  if (datos.tipo === 'colgado') mirarColgado(toque.object);
  else if (datos.agente) estado[datos.agente] = estado[datos.agente] === 'trabajando' ? 'descanso' : 'trabajando';
});

// ---------- Realidad aumentada dentro de la página ----------

document.body.appendChild(ARButton.createButton(renderer, { requiredFeatures: ['local-floor'] }));

renderer.xr.addEventListener('sessionstart', () => {
  estructura.visible = false;
  escena.background = null;
  mundo.position.set(0, 0, -2); // empiezas de pie en el centro de la sala de estar
  document.getElementById('barra').style.display = 'none';
  document.getElementById('ayuda').style.display = 'none';
});
renderer.xr.addEventListener('sessionend', () => {
  estructura.visible = true;
  escena.background = new THREE.Color(FONDO);
  mundo.position.set(0, 0, 0);
  document.getElementById('barra').style.display = '';
  document.getElementById('ayuda').style.display = '';
});

// ---------- Bucle ----------

window.addEventListener('resize', () => {
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const reloj = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(reloj.getDelta(), 0.1);
  moverAgentes(dt, reloj.elapsedTime);
  if (!renderer.xr.isPresenting) {
    if (viaje) {
      camara.position.lerp(viaje.pos, 0.08);
      controles.target.lerp(viaje.mira, 0.08);
      if (camara.position.distanceTo(viaje.pos) < 0.01) viaje = null;
    }
    controles.update();
  }
  renderer.render(escena, camara);
});

const listo = Promise.all(DESPACHOS.map(colgar));

// ---------- Exportar a GLB (la foto fija que abre el visor de Google) ----------

async function exportarGLB() {
  await listo;
  colocar();
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  mundo.updateMatrixWorld(true);
  const copia = mundo.clone(true);
  // El GLB no admite rótulos que miran siempre a cámara: se cambian por planos de dos caras.
  const rotulos = [];
  copia.traverse((o) => { if (o.isSprite) rotulos.push(o); });
  for (const rotulo of rotulos) {
    const placa = new THREE.Mesh(
      new THREE.PlaneGeometry(rotulo.scale.x, rotulo.scale.y),
      new THREE.MeshBasicMaterial({ map: rotulo.material.map, transparent: true, side: THREE.DoubleSide })
    );
    placa.position.copy(rotulo.position);
    rotulo.parent.add(placa);
    rotulo.parent.remove(rotulo);
  }
  const glb = await new GLTFExporter().parseAsync(copia, { binary: true });
  const respuesta = await fetch('/exportar', { method: 'POST', body: glb });
  return `${await respuesta.text()}: ${Math.round(glb.byteLength / 1024)} KB`;
}

// Para pruebas desde la consola
window.oficina = { estado, irA, colocar, VISTA_GENERAL, exportarGLB, colgados, mirarColgado };
