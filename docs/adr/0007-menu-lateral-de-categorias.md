# 7. Menú lateral de categorías, además de los filtros

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

En la web antigua (TiddlyWiki), Juanjo navegaba por un índice lateral de categorías que le resultaba muy visual. En la versión 1.1 solo se llegaba a una categoría desde el panel de filtros, que está plegado y obliga a abrirlo y buscar. Pidió algo como aquel índice, sin quitar los filtros (13-12-2026).

## Decisión

- Un menú lateral con «Todas las recetas» y las categorías de comida y de tipo, cada una con su icono (Lucide, elegido en `categorias.json`, clave `iconos`) y su número de recetas.
- Pulsar el nombre abre la lista de esa categoría (la misma dirección que el filtro, así que los filtros quedan marcados). La flecha despliega sus recetas debajo, como el índice antiguo, sin salir de la página.
- Se señala dónde se está: la categoría de la lista o la receta abierta. Lo desplegado se recuerda en la pestaña (`sessionStorage`).
- A partir de 1000 px de ancho, el menú está siempre a la izquierda y se queda fijo al bajar. Por debajo, se abre con un botón de menú en la cabecera, sale desde la izquierda sobre un velo y se cierra al elegir algo, con la X, con Escape o pulsando fuera.
- Los filtros se mantienen: sirven para combinar categorías y buscar a la vez.

## Alternativas descartadas

- **Sustituir los filtros por el menú**: Juanjo pidió mantenerlos, y el menú no combina categorías.
- **Mostrar todas las recetas desplegadas**: con 57 recetas en varias categorías, el menú sería muy largo; se despliega solo lo que se pide.

## Validación

Chromium y Firefox, en escritorio, móvil y tableta, con los dos temas: abrir y plegar ramas, abrir una receta desde el menú (en el móvil el menú se cierra), elegir una categoría (da sus recetas y queda marcada) y sin desbordamiento horizontal. axe sin avisos.
