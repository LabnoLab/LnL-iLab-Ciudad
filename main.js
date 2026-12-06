import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ARButton } from 'three/addons/webxr/ARButton.js';

// ---------- Configuración ----------

const SALA = { ancho: 6, fondo: 4, alto: 2.8 };
const DOCUMENTOS = [{ archivo: 'docs/prueba.md', x: 0 }];
const AGENTES = [
  { id: 'aco', nombre: 'ACO', color: 0x153194, descanso: [1.6, 0.9], trabajo: [-2.0, 0.2] },
  { id: 'afo', nombre: 'AFO', color: 0xc2552d, descanso: [2.2, 0.4], trabajo: [-1.4, 0.2] },
  { id: 'amm', nombre: 'AMM', color: 0x2f7d5b, descanso: [2.1, 1.3], trabajo: [-1.7, 1.2] },
];
const FONDO = 0xe3ded5;

// ---------- Escena ----------

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.appendChild(renderer.domElement);

const escena = new THREE.Scene();
escena.background = new THREE.Color(FONDO);

const camara = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 100);
const VISTA_GENERAL = { pos: new THREE.Vector3(4.5, 5.2, 6.5), mira: new THREE.Vector3(0, 1, 0) };
camara.position.copy(VISTA_GENERAL.pos);

const controles = new OrbitControls(camara, renderer.domElement);
controles.target.copy(VISTA_GENERAL.mira);
controles.enableDamping = true;
controles.maxPolarAngle = Math.PI / 2 - 0.02;

escena.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a4, 1.6));
const sol = new THREE.DirectionalLight(0xffffff, 1.2);
sol.position.set(3, 6, 4);
escena.add(sol);

// La estructura (suelo y paredes) se oculta en realidad aumentada:
// allí solo quedan el corcho, los documentos, la mesa y las agentes.
const estructura = new THREE.Group();
const contenido = new THREE.Group();
escena.add(estructura, contenido);

// ---------- Sala ----------

function plano(ancho, alto, color) {
  return new THREE.Mesh(
    new THREE.PlaneGeometry(ancho, alto),
    new THREE.MeshStandardMaterial({ color, roughness: 0.95 })
  );
}

const { ancho: W, fondo: D, alto: H } = SALA;

const suelo = plano(W, D, 0xcfc6b6);
suelo.rotation.x = -Math.PI / 2;
estructura.add(suelo);

// Paredes de una sola cara: desde fuera se ve el interior, como una casa de muñecas.
const paredFondo = plano(W, H, 0xf3efe7);
paredFondo.position.set(0, H / 2, -D / 2);
const paredFrente = plano(W, H, 0xf3efe7);
paredFrente.position.set(0, H / 2, D / 2);
paredFrente.rotation.y = Math.PI;
const paredIzq = plano(D, H, 0xece7dd);
paredIzq.position.set(-W / 2, H / 2, 0);
paredIzq.rotation.y = Math.PI / 2;
const paredDer = plano(D, H, 0xece7dd);
paredDer.position.set(W / 2, H / 2, 0);
paredDer.rotation.y = -Math.PI / 2;
estructura.add(paredFondo, paredFrente, paredIzq, paredDer);

// Alfombra de la zona de descanso
const alfombra = new THREE.Mesh(
  new THREE.CircleGeometry(1.1, 48),
  new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 1 })
);
alfombra.rotation.x = -Math.PI / 2;
alfombra.position.set(2.0, 0.005, 0.9);
contenido.add(alfombra);

// Mesa de trabajo
const mesa = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 0.06, 0.7),
  new THREE.MeshStandardMaterial({ color: 0x8a6a4a, roughness: 0.8 })
);
mesa.position.set(-1.7, 0.74, 0.7);
contenido.add(mesa);
for (const [dx, dz] of [[-0.72, -0.28], [0.72, -0.28], [-0.72, 0.28], [0.72, 0.28]]) {
  const pata = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.71, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x5c4733 })
  );
  pata.position.set(-1.7 + dx, 0.355, 0.7 + dz);
  contenido.add(pata);
}

// Corcho de la pared del fondo
const corcho = new THREE.Mesh(
  new THREE.PlaneGeometry(2.6, 1.7),
  new THREE.MeshStandardMaterial({ color: 0xb98d5e, roughness: 1 })
);
corcho.position.set(0, 1.5, -D / 2 + 0.01);
contenido.add(corcho);

// ---------- Documentos: markdown pintado como una hoja ----------

const HOJA = { px: [1240, 1754], metros: [0.9, 1.273] };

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

function pintarMarkdown(md, nombre) {
  const [w, h] = HOJA.px;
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
      escribir(linea.slice(2), 'bold 76px Georgia, serif', '#153194', 92);
      y += 14;
      ctx.fillStyle = '#153194';
      ctx.fillRect(margen, y, 140, 6);
      y += 40;
    } else if (linea.startsWith('## ')) {
      y += 22;
      escribir(linea.slice(3), 'bold 46px Georgia, serif', '#1a1a1a', 60);
      y += 8;
    } else if (linea.startsWith('- ')) {
      ctx.fillStyle = '#153194';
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

  const textura = new THREE.CanvasTexture(lienzo);
  textura.colorSpace = THREE.SRGBColorSpace;
  textura.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return textura;
}

const hojas = [];

async function colgarDocumento({ archivo, x }) {
  const respuesta = await fetch(archivo, { cache: 'no-store' });
  const md = await respuesta.text();
  const [mw, mh] = HOJA.metros;
  const hoja = new THREE.Mesh(
    new THREE.PlaneGeometry(mw, mh),
    new THREE.MeshBasicMaterial({ map: pintarMarkdown(md, archivo) })
  );
  hoja.position.set(x, 1.5, -D / 2 + 0.02);
  hoja.userData.tipo = 'documento';
  contenido.add(hoja);
  hojas.push(hoja);

  const chincheta = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xc2552d })
  );
  chincheta.position.set(x, 1.5 + mh / 2 - 0.04, -D / 2 + 0.035);
  contenido.add(chincheta);
}

// ---------- Agentes ----------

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

const agentes = new Map();
const estado = {}; // estado vigente de cada agente
let ultimoArchivo = {}; // último estado leído de estado.json

for (const def of AGENTES) {
  const grupo = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color: def.color, roughness: 0.6 });
  const cuerpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.5, 8, 16), material);
  cuerpo.position.y = 0.42;
  const cabeza = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 16), material);
  cabeza.position.y = 1.0;
  const rotulo = etiqueta(def.nombre);
  rotulo.position.y = 1.4;
  grupo.add(cuerpo, cabeza, rotulo);
  grupo.position.set(def.descanso[0], 0, def.descanso[1]);
  grupo.traverse((o) => { o.userData.agente = def.id; });
  contenido.add(grupo);
  agentes.set(def.id, { def, grupo, fase: Math.random() * 6 });
  estado[def.id] = 'descanso';
}

async function leerEstado() {
  try {
    const respuesta = await fetch('estado.json', { cache: 'no-store' });
    const datos = await respuesta.json();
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
  for (const { def, grupo, fase } of agentes.values()) {
    const [x, z] = estado[def.id] === 'trabajando' ? def.trabajo : def.descanso;
    const destino = new THREE.Vector3(x, 0, z);
    const falta = destino.clone().sub(grupo.position);
    falta.y = 0;
    const distancia = falta.length();
    if (distancia > 0.02) {
      grupo.position.add(falta.normalize().multiplyScalar(Math.min(distancia, 1.1 * dt)));
      grupo.position.y = Math.abs(Math.sin(t * 9 + fase)) * 0.05; // pasitos
    } else {
      const ritmo = estado[def.id] === 'trabajando' ? 5 : 1.5;
      grupo.position.y = Math.sin(t * ritmo + fase) * 0.012;
    }
  }
}

// ---------- Cámara: vista general y lectura ----------

let viaje = null;

function irA(pos, mira) {
  viaje = { pos: pos.clone(), mira: mira.clone() };
}

function leerDocumento(hoja = hojas[0]) {
  if (!hoja) return;
  const mira = hoja.position.clone();
  irA(mira.clone().add(new THREE.Vector3(0, 0, 1.5)), mira);
}

document.getElementById('btn-general').addEventListener('click', () => irA(VISTA_GENERAL.pos, VISTA_GENERAL.mira));
document.getElementById('btn-leer').addEventListener('click', () => leerDocumento());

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
  if (datos.tipo === 'documento') leerDocumento(toque.object);
  else if (datos.agente) estado[datos.agente] = estado[datos.agente] === 'trabajando' ? 'descanso' : 'trabajando';
});

// ---------- Realidad aumentada ----------

const botonAR = ARButton.createButton(renderer, { requiredFeatures: ['local-floor'] });
document.body.appendChild(botonAR);

renderer.xr.addEventListener('sessionstart', () => {
  estructura.visible = false;
  escena.background = null;
  document.getElementById('barra').style.display = 'none';
  document.getElementById('ayuda').style.display = 'none';
});
renderer.xr.addEventListener('sessionend', () => {
  estructura.visible = true;
  escena.background = new THREE.Color(FONDO);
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
  const t = reloj.elapsedTime;
  moverAgentes(dt, t);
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

for (const doc of DOCUMENTOS) colgarDocumento(doc);

// ---------- Exportar a GLB (para abrirla en realidad aumentada desde el móvil) ----------

async function exportarGLB() {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const copia = new THREE.Group();
  copia.add(estructura.clone(true), contenido.clone(true));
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
window.oficina = { estado, leerDocumento, irA, VISTA_GENERAL, exportarGLB };
