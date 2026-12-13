// SPDX-License-Identifier: AGPL-3.0-or-later
// Mis recetas · trabajador de fondo para usar la web sin conexión.
// Las recetas (datos/recetas.json) se piden primero a la red, para tener
// siempre la última versión, y si no hay conexión se sirve la copia guardada.
// El resto de archivos se sirve de la copia y se pone al día por detrás.
// Al publicar una versión nueva se cambia VERSION para renovar la copia.

const VERSION = 'mis-recetas-v1.0.0';
const ARCHIVOS = [
  './', 'index.html', 'css/estilo.css', 'js/app.js', 'datos/recetas.json',
  'favicon.svg', 'manifest.webmanifest', 'img/icono-192.png', 'img/icono-512.png',
];

self.addEventListener('install', (evento) => {
  evento.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ARCHIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (evento) => {
  const peticion = evento.request;
  if (peticion.method !== 'GET' || new URL(peticion.url).origin !== location.origin) return;

  if (peticion.url.includes('datos/recetas.json')) {
    evento.respondWith(
      fetch(peticion)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(VERSION).then((cache) => cache.put('datos/recetas.json', copia));
          return respuesta;
        })
        .catch(() => caches.match('datos/recetas.json')),
    );
    return;
  }

  evento.respondWith(
    caches.match(peticion, { ignoreSearch: true }).then((guardada) => {
      const deRed = fetch(peticion)
        .then((respuesta) => {
          if (respuesta.ok) {
            const copia = respuesta.clone();
            caches.open(VERSION).then((cache) => cache.put(peticion, copia));
          }
          return respuesta;
        })
        .catch(() => guardada);
      return guardada || deRed;
    }),
  );
});
