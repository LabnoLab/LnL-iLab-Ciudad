// Prueba de realismo: un rincón de despacho a tamaño real, pensado para verse en realidad aumentada.
// Materiales con textura de foto, muebles y agente en 3D de Magnific, sombras de contacto pintadas.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const escena = new THREE.Scene();
escena.background = new THREE.Color(0xe9e6e0);
escena.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camara = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 100);
camara.position.set(3.6, 2.4, 4.6);
const controles = new OrbitControls(camara, renderer.domElement);
controles.target.set(0, 1.1, -0.6);
controles.enableDamping = true;

const sala = new THREE.Group(); // lo que se exporta
escena.add(sala);

const ANCHO = 4.6; // x de -2.3 a 2.3
const FONDO = 4.0; // z de -2 a 2
const ALTO = 2.6;
const X0 = -ANCHO / 2;
const ZB = -FONDO / 2;

// ---------- Ayudas ----------

const cargador = new THREE.TextureLoader();
async function foto(archivo) {
  try {
    const t = await cargador.loadAsync(archivo);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.userData.mimeType = 'image/jpeg';
    return t;
  } catch {
    return null;
  }
}

function lienzo(w, h, pintar, jpeg = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  pintar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (jpeg) t.userData.mimeType = 'image/jpeg';
  return t;
}

// Caja con las coordenadas de textura en metros, para que la foto se repita a su tamaño real.
function caja(w, h, d, material, x, y, z, metrosPorFoto = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (metrosPorFoto) {
    const uv = g.attributes.uv;
    const lados = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z
    for (let cara = 0; cara < 6; cara++) {
      for (let i = 0; i < 4; i++) {
        const k = cara * 4 + i;
        uv.setXY(k, (uv.getX(k) * lados[cara][0]) / metrosPorFoto, (uv.getY(k) * lados[cara][1]) / metrosPorFoto);
      }
    }
  }
  const m = new THREE.Mesh(g, material);
  m.position.set(x, y, z);
  sala.add(m);
  return m;
}

const mate = (color, opciones = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...opciones });

// Mancha oscura y suave: la sombra de contacto de un mueble sobre el suelo.
const texSombra = lienzo(128, 128, (ctx) => {
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.55)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
}, false);
function sombra(x, z, ancho, fondo, y = 0.006) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(ancho, fondo),
    new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  sala.add(m);
}

// Degradado oscuro en las juntas (suelo con pared, esquina), como la luz que no llega a los rincones.
function penumbra(ancho, alto, x, y, z, giroY, haciaArriba) {
  const t = lienzo(8, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(haciaArriba ? 1 : 0, 'rgba(0,0,0,0.15)');
    g.addColorStop(haciaArriba ? 0 : 1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 64);
  }, false);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.position.set(x, y, z);
  m.rotation.y = giroY;
  sala.add(m);
  return m;
}

async function modelo(archivo, { alto, ancho, x, z, giro = 0 }) {
  try {
    const gltf = await new GLTFLoader().loadAsync(archivo);
    const m = gltf.scene;
    m.rotation.y = giro;
    let c = new THREE.Box3().setFromObject(m);
    const t = c.getSize(new THREE.Vector3());
    m.scale.multiplyScalar(alto ? alto / t.y : ancho / Math.max(t.x, t.z));
    c = new THREE.Box3().setFromObject(m);
    const centro = c.getCenter(new THREE.Vector3());
    m.position.x += x - centro.x;
    m.position.z += z - centro.z;
    m.position.y -= c.min.y;
    sala.add(m);
    return new THREE.Box3().setFromObject(m);
  } catch {
    return null;
  }
}

function cuadro(mapa, ancho, alto, x, y, z, giroY, marco = 0x1a1a1a) {
  const g = new THREE.Group();
  const fondo = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.06, alto + 0.06, 0.03), mate(marco, { roughness: 0.5 }));
  const imagen = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.6 }));
  imagen.position.z = 0.017;
  g.add(fondo, imagen);
  g.position.set(x, y, z);
  g.rotation.y = giroY;
  sala.add(g);
}

function tarjeta(titulo, texto) {
  return lienzo(720, 920, (ctx) => {
    ctx.fillStyle = '#fbfaf6';
    ctx.fillRect(0, 0, 720, 920);
    ctx.fillStyle = '#ccff00';
    ctx.fillRect(0, 0, 720, 18);
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#8a857b';
    ctx.font = 'bold 30px "Segoe UI", Roboto, sans-serif';
    ctx.fillText(titulo.toUpperCase(), 60, 70);
    ctx.fillStyle = '#1a1a1a';
    ctx.font = 'bold 58px Georgia, serif';
    let y = 170;
    let linea = '';
    for (const palabra of texto.split(' ')) {
      if (ctx.measureText(`${linea} ${palabra}`).width > 600 && linea) {
        ctx.fillText(linea, 60, y);
        y += 76;
        linea = palabra;
      } else {
        linea = linea ? `${linea} ${palabra}` : palabra;
      }
    }
    ctx.fillText(linea, 60, y);
  });
}

// ---------- La sala ----------

async function montar() {
  const [texSuelo, texPared, texAlfombra, historia1, historia2] = await Promise.all([
    foto('modelos/realista/tex-suelo.jpg'),
    foto('modelos/realista/tex-pared.jpg'),
    foto('modelos/realista/tex-alfombra.jpg'),
    foto('piezas/aco-historia-workshop-hoy.png'),
    foto('piezas/aco-historia-ultimas-plazas.png'),
  ]);

  // suelo, paredes y rodapié
  caja(ANCHO, 0.08, FONDO, texSuelo ? new THREE.MeshStandardMaterial({ map: texSuelo, roughness: 0.55 }) : mate(0xc9a77a), 0, -0.04, 0, 1.6);
  const matPared = texPared ? new THREE.MeshStandardMaterial({ map: texPared, roughness: 0.95 }) : mate(0xefece6);
  caja(ANCHO + 0.12, ALTO, 0.12, matPared, -0.06, ALTO / 2, ZB - 0.06, 1.5);
  caja(0.12, ALTO, FONDO, matPared, X0 - 0.06, ALTO / 2, 0, 1.5);
  const blanco = mate(0xf6f4ef, { roughness: 0.6 });
  caja(ANCHO, 0.09, 0.015, blanco, 0, 0.045, ZB + 0.008);
  caja(0.015, 0.09, FONDO, blanco, X0 + 0.008, 0.045, 0);

  // penumbra en las juntas
  penumbra(ANCHO, 0.5, 0, 0.25, ZB + 0.004, 0, false);
  penumbra(FONDO, 0.5, X0 + 0.004, 0.25, 0, Math.PI / 2, false);
  const p1 = penumbra(ANCHO, 0.6, 0, 0.003, ZB + 0.3, 0, true);
  p1.rotation.x = -Math.PI / 2;
  const p2 = penumbra(FONDO, 0.6, X0 + 0.3, 0.003, 0, 0, true);
  p2.rotation.set(-Math.PI / 2, 0, -Math.PI / 2);
  const p3 = penumbra(0.5, ALTO, X0 + 0.25, ALTO / 2, ZB + 0.004, 0, true);
  p3.rotation.z = Math.PI / 2;
  p3.scale.set(ALTO / 0.5, 0.5 / ALTO, 1);

  // alfombra
  caja(2.4, 0.014, 1.7, texAlfombra ? new THREE.MeshStandardMaterial({ map: texAlfombra, roughness: 1 }) : mate(0xd8c7a8, { roughness: 1 }), 0.3, 0.007, -0.6, 1.2);
  sombra(0.3, -0.6, 2.7, 2.0, 0.003);

  // muebles de Magnific (si alguno falta, se queda sin él)
  const mesa = await modelo('modelos/realista/mesa.glb', { ancho: 1.5, x: 0.3, z: -1.45, giro: GIROS.mesa });
  if (mesa) sombra(0.3, -1.45, 2.0, 1.2);
  const silla = await modelo('modelos/realista/silla.glb', { alto: 0.98, x: 0.25, z: -0.65, giro: GIROS.silla });
  if (silla) sombra(0.25, -0.65, 1.0, 1.0);
  const planta = await modelo('modelos/realista/planta.glb', { alto: 1.45, x: -1.75, z: -1.45, giro: GIROS.planta });
  if (planta) sombra(-1.75, -1.45, 1.1, 1.1);
  const aco = await modelo('modelos/personajes/aco.glb', { alto: 1.3, x: 1.55, z: 0.1, giro: -Math.PI / 2 - 0.35 });
  if (aco) sombra(1.55, 0.1, 0.8, 0.8);

  // sobre la mesa: portátil y taza
  const yMesa = mesa ? mesa.max.y : 0.74;
  const aluminio = mate(0xb9bdc4, { metalness: 0.9, roughness: 0.35 });
  caja(0.34, 0.014, 0.24, aluminio, 0.3, yMesa + 0.007, -1.4);
  const tapa = caja(0.34, 0.22, 0.01, aluminio, 0.3, yMesa + 0.12, -1.52);
  tapa.rotation.x = -0.2;
  const taza = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.09, 24), mate(0xf6f4ef, { roughness: 0.3 }));
  taza.position.set(0.72, yMesa + 0.045, -1.35);
  sala.add(taza);

  // lámpara de pie
  const negro = mate(0x1c1c1e, { metalness: 0.8, roughness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 32), negro);
  base.position.set(1.95, 0.01, -1.6);
  const palo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 12), negro);
  palo.position.set(1.95, 0.76, -1.6);
  const pantalla = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.2, 0.26, 32, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 1.4, side: THREE.DoubleSide, roughness: 0.9 })
  );
  pantalla.position.set(1.95, 1.58, -1.6);
  sala.add(base, palo, pantalla);
  sombra(1.95, -1.6, 0.6, 0.6);
  // el charco de luz cálida que deja en la pared
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshBasicMaterial({
    map: lienzo(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,214,150,0.55)');
      g.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    }, false),
    transparent: true,
    depthWrite: false,
  }));
  halo.position.set(1.95, 1.6, ZB + 0.006);
  sala.add(halo);

  // corcho con marco de madera y piezas
  const madera = mate(0x8a623c, { roughness: 0.6 });
  const corcho = lienzo(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#b98d5e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      ctx.fillStyle = ['#a67b4d', '#c79b6b', '#8f6a42', '#d2a878'][i % 4];
      ctx.fillRect((i * 7919) % w, (i * 104729) % h, 2, 2);
    }
  });
  caja(2.3, 1.25, 0.03, madera, 0.3, 1.72, ZB + 0.015);
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.15), new THREE.MeshStandardMaterial({ map: corcho, roughness: 1 }));
  panel.position.set(0.3, 1.72, ZB + 0.032);
  sala.add(panel);
  const hoja = (mapa, ancho, alto, x, y, giro) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshStandardMaterial({ map: mapa, roughness: 0.7 }));
    m.position.set(x, y, ZB + 0.036);
    m.rotation.z = giro;
    sala.add(m);
    const chincheta = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 8), mate(0xc2452d, { roughness: 0.3 }));
    chincheta.position.set(x, y + alto / 2 - 0.03, ZB + 0.045);
    sala.add(chincheta);
  };
  if (historia1) hoja(historia1, 0.56, 1.0, -0.42, 1.72, 0.02);
  if (historia2) hoja(historia2, 0.56, 1.0, 0.22, 1.72, -0.015);
  hoja(tarjeta('Copy', 'La IA no te quita el criterio. Te obliga a tenerlo.'), 0.4, 0.51, 0.8, 1.96, 0.03);
  hoja(tarjeta('Idea', 'Una buena pregunta vale más que un buen prompt.'), 0.4, 0.51, 0.86, 1.42, -0.04);
  hoja(tarjeta('Agenda', 'Esta semana: un taller, una charla y una idea para leer con calma.'), 0.4, 0.51, 1.22, 1.72, 0.015);

  // pared izquierda: la fórmula enmarcada y una balda con libros
  const formula = lienzo(900, 1200, (ctx) => {
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, 900, 1200);
    ctx.fillStyle = '#fbfaf6';
    ctx.textBaseline = 'top';
    ctx.font = 'bold 84px Georgia, serif';
    let y = 180;
    for (const l of ['( personas', '+ creatividad', '+ impacto ) ^ IA']) { ctx.fillText(l, 80, y); y += 116; }
    ctx.fillStyle = '#ccff00';
    ctx.fillRect(80, y + 40, 200, 10);
    ctx.font = 'bold 92px Georgia, serif';
    ctx.fillText('= Inteligencia', 80, y + 100);
    ctx.fillText('Creativa', 80, y + 215);
    ctx.fillStyle = '#fbfaf6';
    ctx.font = 'bold 36px "Segoe UI", Roboto, sans-serif';
    ctx.fillText('LabnoLab', 80, 1090);
  });
  cuadro(formula, 0.75, 1.0, X0 + 0.018, 1.6, 0.9, Math.PI / 2);
  caja(0.22, 0.03, 1.1, madera, X0 + 0.11, 1.45, -0.75);
  const lomos = [0xc2452d, 0x2f4f8f, 0xd9a441, 0x2f7d5b, 0xe9e6e0, 0x1a1a1a, 0x7a4fb5, 0xb5654a];
  let zLibro = -1.22;
  lomos.forEach((color, i) => {
    const grueso = 0.03 + (i % 3) * 0.012;
    const alto = 0.2 + ((i * 5) % 4) * 0.02;
    caja(0.15, alto, grueso, mate(color, { roughness: 0.7 }), X0 + 0.1, 1.465 + alto / 2, zLibro + grueso / 2);
    zLibro += grueso + 0.004;
  });
}

// Hacia dónde mira cada mueble de Magnific; se ajusta a ojo al verlos.
const GIROS = { mesa: -Math.PI / 2, silla: Math.PI / 2, planta: 0 };

const lista = montar();

// ---------- Exportar y enlace de realidad aumentada ----------

async function exportarGLB() {
  await lista;
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  sala.updateMatrixWorld(true);
  const glb = await new GLTFExporter().parseAsync(sala, { binary: true });
  const respuesta = await fetch('/exportar?nombre=sala-realista', { method: 'POST', body: glb });
  return `${await respuesta.text()}: ${Math.round(glb.byteLength / 1024)} KB`;
}
window.sala = { exportarGLB, lista, camara, controles };

{
  const glb = new URL('modelos/sala-realista.glb', location.href).href;
  document.getElementById('visor').href =
    `intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(glb)}&mode=ar_preferred&resizable=true` +
    '#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;' +
    `S.browser_fallback_url=${encodeURIComponent(location.href)};end;`;
}

window.addEventListener('resize', () => {
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
renderer.setAnimationLoop(() => {
  controles.update();
  renderer.render(escena, camara);
});
