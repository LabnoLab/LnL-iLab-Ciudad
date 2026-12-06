// Servidor estático mínimo para probar la oficina en local.
// Uso: node server.js  ->  http://localhost:4810
const http = require('http');
const fs = require('fs');
const path = require('path');

const PUERTO = 4810;
const RAIZ = __dirname;
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
};

http
  .createServer((req, res) => {
    const ruta = decodeURIComponent(req.url.split('?')[0]);
    // La página exporta la sala a GLB y la deja aquí, en modelos/oficina.glb.
    if (req.method === 'POST' && ruta === '/exportar') {
      const trozos = [];
      req.on('data', (t) => trozos.push(t));
      req.on('end', () => {
        fs.mkdirSync(path.join(RAIZ, 'modelos'), { recursive: true });
        fs.writeFileSync(path.join(RAIZ, 'modelos', 'oficina.glb'), Buffer.concat(trozos));
        res.writeHead(200).end('guardado');
      });
      return;
    }
    const archivo = path.normalize(path.join(RAIZ, ruta === '/' ? 'index.html' : ruta));
    if (!archivo.startsWith(RAIZ)) {
      res.writeHead(403).end();
      return;
    }
    fs.readFile(archivo, (error, datos) => {
      if (error) {
        res.writeHead(404).end('No encontrado');
        return;
      }
      res.writeHead(200, {
        'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream',
        'Cache-Control': 'no-store',
      });
      res.end(datos);
    });
  })
  .listen(PUERTO, '127.0.0.1', () => console.log(`Oficina en http://localhost:${PUERTO}`));
