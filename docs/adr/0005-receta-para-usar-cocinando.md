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
- Copiar el enlace, enviarlo (con el menú del dispositivo, si lo hay) e imprimir son tres botones, de un solo toque cada uno. Hasta la versión 1.3.1 estaban en un menú, «Compartir»; Juanjo pidió separarlos el 29-12-2026 para copiar con un clic. La impresión deja solo la receta, en papel blanco.

- Se puede cambiar el número de personas (desde la versión 1.1.0, a petición de Juanjo). Si la receta dice para cuántos es (campo `para` de la cabecera), se elige el número de personas o de piezas; si no, se multiplica (×½ a ×4). Solo cambian los números de los apartados de ingredientes, resaltados; los pasos conservan los del original, y una nota lo dice. No se tocan porcentajes, temperaturas, tiempos ni los ingredientes «por persona». Gramos y mililitros se redondean de 5 en 5 desde 100; kilos y litros, con un decimal; lo demás, en cuartos (1¾). «Medio» y «media» se pasan a número; «un» o «una» reciben el multiplicador al final («Una berenjena ×2»). El valor va en la dirección (`?para=5`, `?por=2`), así que se conserva al recargar y al compartir.
- Si la receta dice para cuántos es, al pulsar el número del centro se escribe el que se quiera, de 1 a 999 (a petición de Juanjo: desde la versión 1.4.0, en las que van por piezas, donde los botones saltan de varias en varias; desde la 1.4.1, también en las que van por personas). Se acepta con Intro o al tocar fuera, y Escape lo deja como estaba. Como ahí el centro ya no devuelve a la receta original, la nota lleva un botón que lo hace. Al multiplicar, el centro sigue volviendo al original.
- Una receta puede ajustarse también por las piezas de su ingrediente principal (desde la versión 1.5.0, a petición de Juanjo para el solomillo): con el campo `segun` («3 solomillos») sale un segundo selector junto al de personas. Están enlazados: al mover uno cambian el otro y todas las cantidades. Las personas que salen de la proporción se redondean al entero, y las piezas, a cuartos. En la dirección va el que se ha movido (`?segun=4`). El selector de personas se conserva: sustituirlo por el de piezas habría quitado algo que ya se usaba.

## Alternativas descartadas

- **Reescribir también los pasos**: las cantidades de los pasos van mezcladas con tiempos y temperaturas en frases libres; se prefirió avisar de que no cambian.
- **Concordar el sustantivo de cada ingrediente** («2 berenjenas»): exigiría conocer el plural de cada palabra; se pone el multiplicador al final.

## Evidencia

Screen Wake Lock: disponible en Chromium, en Safari desde la 16.4 y en Firefox desde la 126 (MDN, «Screen Wake Lock API»). Hipótesis pendiente de validar en el móvil de Juanjo: que la pantalla no se apague con el botón activado.

## Validación

Pruebas con Playwright (`probar-web`) en Chromium y Firefox, escritorio y móvil (Safari y Apple quedan fuera: la web es solo para Juanjo): tachar con el dedo y con la barra espaciadora, anterior y siguiente dentro de un filtro, tamaño de letra y vuelta al normal; cambio de personas en nueve recetas con casos distintos (personas, piezas, multiplicador, porcentajes, tiempos, kilos y fracciones). Revisión con axe-core 4.14 sin incidencias en la lista, los filtros y dos recetas, en los dos temas.
