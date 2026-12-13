# 2. Cada receta es un archivo Markdown con una cabecera de datos

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

En el TiddlyWiki cada receta era un «tiddler» con su texto en marcado de TiddlyWiki y etiquetas que colgaban de dos árboles: «Comidas» (primeros, segundos, merienda-cena, postres) y «Tipos» (arroz, carnes, huevos…). Había además entradas que no eran recetas: las categorías, «Cantidades» y la configuración.

## Decisión

- Una receta por archivo en `recetas/`, con el nombre sin tildes y con guiones. Arriba, entre líneas `---`, `titulo`, `comida`, `tipo`, `creada` y `modificada`; debajo, la receta en Markdown.
- Se conservan las dos clasificaciones del original como dos grupos de filtros, con las mismas categorías (`categorias.json`). La etiqueta interna «Receta» se descarta.
- La conversión la hizo `herramientas/importar_tiddlywiki.py`: títulos `!`→`##`, listas, negrita y cursiva, separadores y tablas; las tablas de clave y valor pasan a lista; los pasos se numeran de verdad (1, 2, 3) aunque en el original hubiera líneas en blanco entre ellos; el título repetido al principio del texto se quita.
- «Cantidades» pasa a una página propia, a un toque desde la cabecera.

## Alternativas descartadas

- **Un solo archivo con todas las recetas**: más difícil de editar en GitHub y de revisar los cambios.
- **Cabecera en YAML completo**: la lectura de la cabecera la hace un analizador propio de un subconjunto (claves y listas), para no depender de otro paquete.

## Consecuencias

- Siete recetas estaban vacías en el original (solo el título). Al principio se conservaron, marcadas como «Pendiente de escribir»; el 13-12-2026 Juanjo pidió borrarlas. La web sigue marcando así una receta sin texto.
- Una línea de «Panecillos Heidi» estaba mal formada en el original (el aceite, fuera de la lista); se corrigió al convertir.

## Validación

Se convirtieron las 56 recetas y la página de cantidades; se revisaron en pantalla las que usaban tablas, sublistas, negritas y separadores (jarrete, mac and cheese, trucha al horno, lasaña de berenjenas, panecillos).
