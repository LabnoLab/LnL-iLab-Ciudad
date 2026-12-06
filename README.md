# LnL iLab Ciudad

Prueba de una oficina virtual en 3D para ver a las agentes del Intelligence Lab trabajar. Hoy es una casa con una sala de estar y tres despachos; la idea es que crezca hasta ser una ciudad.

Publicada en https://labnolab.github.io/LnL-iLab-Ciudad/ (el repo es público: aquí no entra ningún dato real de la casa).

## Cómo se abre en local

`node server.js` y después http://localhost:4810 en el navegador.

## Qué hay

- `index.html` y `main.js`: la casa en 3D (three.js). Los despachos, lo que cuelga en cada pared y los personajes se definen en las listas `DESPACHOS` y `PERSONAJES` del principio de `main.js`.
- `docs/`: los markdown que se cuelgan en las paredes.
- `estado.json`: dónde está cada agente, `descanso` o `trabajando`. La casa lo lee cada dos segundos y las mueve.
- `modelos/oficina.glb`: la foto fija de la casa que abre el visor de realidad aumentada de Google. Se regenera en local desde la consola del navegador con `oficina.exportarGLB()`.
- `server.js`: servidor local sin dependencias.

## Realidad aumentada

- "Verla en tu espacio" abre `modelos/oficina.glb` en el visor de Google (Android), con la cámara.
- "START AR" es la versión viva dentro de la página; solo aparece en un móvil compatible y con HTTPS.
