# 5. La receta está pensada para usarla mientras se cocina

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

Una receta se consulta con las manos ocupadas, a veces de lejos y con el móvil o la tableta apoyados en la encimera. El TiddlyWiki la mostraba como un texto más.

## Decisión

- Los elementos de un apartado de ingredientes se tachan al tocarlos, y los pasos numerados se marcan como hechos. Cada uno lleva una casilla real oculta, para el teclado y los lectores de pantalla. No se guarda: al salir de la receta se empieza de nuevo.
- Botón «Pantalla encendida» con la API Screen Wake Lock; se suelta al salir de la receta y se recupera al volver a la pestaña. Si el navegador no la tiene, el botón no aparece.
- Tamaño de letra de 90 % a 175 %, con el valor actual en medio que vuelve al normal; se recuerda en el dispositivo.
- Si la receta tiene un solo apartado de ingredientes, en pantallas anchas va en una columna lateral fija, como en las aplicaciones de recetas conocidas; en el móvil, arriba. Lo que va antes (una presentación) queda encima de las dos columnas.
- «Anterior» y «Siguiente» recorren la lista que se estaba viendo (con su búsqueda y filtros), también con las flechas del teclado.
- Compartir reúne en un menú enviar (con el menú del dispositivo, si lo hay), copiar el enlace e imprimir; la impresión deja solo la receta, en papel blanco.

## Alternativas descartadas

- **Ajustar raciones multiplicando cantidades**: las cantidades están escritas como texto libre («un puñado», «2-3 dientes»); interpretarlas sería frágil.

## Evidencia

Screen Wake Lock: disponible en Chromium, en Safari desde la 16.4 y en Firefox desde la 126 (MDN, «Screen Wake Lock API»). Hipótesis pendiente de validar en el móvil de Juanjo: que la pantalla no se apague con el botón activado.

## Validación

Pruebas con Playwright (`probar-web`) en Chromium y Firefox, escritorio y móvil (Safari y Apple quedan fuera: la web es solo para Juanjo): tachar con el dedo y con la barra espaciadora, anterior y siguiente dentro de un filtro, tamaño de letra y vuelta al normal. Revisión con axe-core 4.14 sin incidencias en la lista, los filtros y dos recetas, en los dos temas.
