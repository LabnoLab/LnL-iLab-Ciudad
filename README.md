# LnL iLab Ciudad

Prueba de una oficina virtual en 3D para ver a las agentes del Intelligence Lab trabajar. Hoy es una sala; la idea es que crezca hasta ser una ciudad.

## Cómo se abre

`node server.js` y después http://localhost:4810 en el navegador.

## Qué hay

- `index.html` y `main.js`: la sala en 3D (three.js), con el corcho, la mesa y las agentes.
- `docs/`: los markdown que se cuelgan en la pared. Cuáles se cuelgan lo dice la lista `DOCUMENTOS` de `main.js`.
- `estado.json`: dónde está cada agente, `descanso` o `trabajando`. La sala lo lee cada dos segundos y las mueve.
- `server.js`: servidor local sin dependencias.

## Realidad aumentada

El botón de realidad aumentada solo funciona en un móvil compatible y con la página servida por HTTPS.
