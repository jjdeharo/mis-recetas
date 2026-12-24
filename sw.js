// SPDX-License-Identifier: AGPL-3.0-or-later
// Mis recetas · trabajador de fondo para usar la web sin conexión.
// Todo se pide primero a la red, comprobando con el servidor que no haya una
// versión más nueva (cache: 'no-cache'), y se guarda una copia. Sin conexión,
// se sirve la última copia guardada. Así una versión nueva se ve a la primera
// (ADR 6). Al publicar una versión nueva se cambia VERSION.

const VERSION = 'mis-recetas-v1.3.1';
const ARCHIVOS = [
  './', 'index.html', 'css/estilo.css', 'js/app.js', 'js/textos.js', 'datos/recetas.json',
  'favicon.svg', 'manifest.webmanifest', 'img/icono-192.png', 'img/icono-512.png',
];

self.addEventListener('install', (evento) => {
  // «reload»: la copia se toma del servidor, no de la caché del navegador.
  evento.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(ARCHIVOS.map((ruta) => new Request(ruta, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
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
  evento.respondWith(
    fetch(peticion, { cache: 'no-cache' })
      .then((respuesta) => {
        if (respuesta.ok) {
          const copia = respuesta.clone();
          caches.open(VERSION).then((cache) => cache.put(peticion, copia));
        }
        return respuesta;
      })
      .catch(() => caches.match(peticion, { ignoreSearch: true }).then((guardada) => guardada || caches.match('index.html'))),
  );
});
