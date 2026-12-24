# 8. La web y las recetas están en castellano y en catalán

Fecha: 2026-12-24 · Estado: aceptado

## Contexto

La web nació solo en castellano (ADR 1). Juanjo pidió las recetas también en catalán y, entre tener las dos lenguas, dejar solo el catalán o hacer un documento aparte, eligió las dos lenguas (24-12-2026).

## Decisión

- El original de cada receta sigue en `recetas/`, en castellano. Su traducción va en `recetas-ca/`, con el mismo nombre de archivo, y solo lleva `titulo`, `para` (si el original lo tiene) y el texto. Las categorías y las fechas son las del original; los nombres de las categorías en catalán están en `categorias.json`, clave `ca`. Las páginas, igual: `paginas/` y `paginas-ca/`.
- Los textos de la web están en `js/textos.js`, en las dos lenguas y con las mismas claves.
- La lengua se elige con dos botones en lo alto del menú lateral y se recuerda en el dispositivo entre visitas, como pidió Juanjo. Mientras no se elige, es la del navegador: catalán si está en catalán y castellano en los demás casos.
- La dirección de una receta es la misma en las dos lenguas, así que los enlaces antiguos valen. Lo que se copia o se envía va sin la lengua, como pidió Juanjo (24-12-2026): cada cual lo abre en la que tenga elegida o en la de su navegador. La 1.3.0 añadía `lengua=ca` o `lengua=es`; esos enlaces siguen valiendo y no cambian la lengua elegida.
- Al cambiar de lengua se conservan la receta, lo tachado, el número de personas, los filtros y la posición.
- El buscador encuentra en las dos lenguas a la vez, se vea la que se vea.
- `construir.py` compara cada traducción con su original: las cifras, el número de ingredientes y pasos y las raciones. Si algo no coincide o falta la traducción, avisa, pero publica.

## Alternativas descartadas

- **Que falte una traducción impida publicar**: una receta añadida a mano en GitHub no se vería hasta traducirla. Se muestra en castellano, con una nota.
- **Las dos lenguas en el mismo archivo**: es más incómodo de editar en GitHub y cambia el formato de todas las recetas.
- **El selector en la cabecera**: en el móvil ya no caben más botones, y la lengua se cambia pocas veces.

## Consecuencias

- Cada receta nueva o cambiada se escribe en las dos lenguas en el mismo trabajo.
- La comparación automática no detecta un cambio que no toque cifras ni pasos: la traducción hay que ponerla al día al cambiar el original.

## Validación

Las 52 traducciones coinciden con el original en cifras, listas y raciones. Con `probar-web`, en Chromium y Firefox, escritorio y móvil: cambio de lengua con un ingrediente tachado y otro número de personas, recarga, búsqueda, filtros, páginas y enlace compartido. En Chromium, además, las 52 recetas con las cantidades cambiadas dan las mismas cifras en las dos lenguas.
