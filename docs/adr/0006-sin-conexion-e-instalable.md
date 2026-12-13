# 6. Se puede instalar y funciona sin conexión

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

En la cocina la cobertura puede fallar, y una web que se usa como aplicación debe poder instalarse (criterio de Juanjo, 12-12-2026).

## Decisión

Manifiesto web con iconos (también «maskable») y un trabajador de fondo (`sw.js`): las recetas se piden primero a la red y, sin conexión, se sirve la última copia; el resto de archivos se sirve de la copia y se pone al día por detrás. `VERSION` en `sw.js` cambia con cada versión del código para renovar la copia. Solo se registra en https, no en el servidor local de pruebas.

## Consecuencias

Tras publicar una versión nueva del código, quien la tenga abierta ve la anterior hasta la siguiente carga.
