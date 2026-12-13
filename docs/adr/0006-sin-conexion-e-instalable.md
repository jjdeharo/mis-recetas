# 6. Se puede instalar y funciona sin conexión

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

En la cocina la cobertura puede fallar, y una web que se usa como aplicación debe poder instalarse (criterio de Juanjo, 12-12-2026).

## Decisión

Manifiesto web con iconos (también «maskable») y un trabajador de fondo (`sw.js`): todo se pide primero a la red, revalidando con el servidor (`cache: 'no-cache'`), y se guarda una copia; sin conexión se sirve la última copia. La copia inicial se toma con `cache: 'reload'`. `VERSION` en `sw.js` cambia con cada versión del código para renovar la copia. Solo se registra en https, no en el servidor local de pruebas.

## Alternativas descartadas

- **Servir primero la copia y ponerla al día por detrás** (versiones 1.0.0 y 1.1.0): cada versión nueva se veía una carga tarde, y la copia inicial podía salir de la caché del navegador, que en GitHub Pages dura diez minutos (`Cache-Control: max-age=600`), así que la versión nueva podía no verse ni al recargar. Se vio en Chrome al publicar la 1.1.0.

## Consecuencias

Cada visita con conexión hace una petición por archivo al servidor; si no ha cambiado, responde sin enviarlo de nuevo.
