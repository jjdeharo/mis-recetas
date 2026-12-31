# Mis recetas: instrucciones para agentes

Recetario personal de Juanjo, publicado en GitHub Pages. Léelo junto con los
ADR de `docs/adr/` antes de tocar nada.

## Añadir o cambiar una receta

Es lo que más se pedirá. Juanjo da la receta como la tenga (copiada, dictada,
una foto): se escribe en `recetas/<nombre-sin-tildes-con-guiones>.md` con la
cabecera de las demás:

```
---
titulo: Nombre de la receta
comida:
  - Primeros platos
tipo:
  - Huevos
para: 4 personas
creada: AAAA-MM-DD
modificada: AAAA-MM-DD
---
```

- `para`: para cuántos es, un número y una palabra («4 personas», «32
  empanadillas»). Con él, la web deja cambiar el número de personas; sin él,
  solo multiplicar. Ponlo siempre que la receta lo diga.
- `segun`, opcional y solo junto a `para`: cuántas piezas lleva del ingrediente
  principal («3 solomillos»). Añade un segundo selector para ajustar las
  cantidades por piezas. En las dos lenguas, con el mismo número.
- `comida` y `tipo`, de las de `categorias.json`; una nueva solo si no encaja
  ninguna, y entonces se añade también allí, con su icono de Lucide en
  `iconos` (y el símbolo en `index.html`). Pueden faltar.
- El cuerpo, con los apartados de siempre: `## Ingredientes para N personas`
  (lista con `- `), `## Elaboración` (pasos con `1. `, `2. `…) y, si hace
  falta, `## Comentarios`. Un apartado cuyo título dice «Ingredientes» hace que
  la web deje tacharlos; las listas numeradas, que deje marcar los pasos.
- **Siempre en las dos lenguas**: el original, en castellano, en `recetas/`, y su
  traducción al catalán en `recetas-ca/`, con el mismo nombre de archivo y solo
  `titulo`, `para` y `segun` en la cabecera. Se hace en el mismo trabajo, también al
  cambiar una receta. `construir.py` avisa si las cifras, los ingredientes o los
  pasos no coinciden (ADR 8).
- Al cambiar una receta, se pone la fecha del día en `modificada`. El texto de
  Juanjo no se reescribe sin que lo pida: sus recetas son suyas.
- Comprobar con `python3 herramientas/construir.py` y `python3 herramientas/pruebas.py`;
  commit y push. GitHub publica solo en uno o dos minutos.

## La web

- Los textos de la web, en `js/textos.js`, y las páginas, en `paginas/` y
  `paginas-ca/`: todo cambio, en castellano y en catalán. Una categoría nueva
  lleva su nombre en catalán en `categorias.json` (`ca`).
- Una sola página sin dependencias: `index.html`, `css/estilo.css`, `js/app.js`.
  `datos/recetas.json` no se sube: lo genera `construir.py`, en local y en
  GitHub al publicar (ADR 3).
- Al publicar una versión nueva del código (no al añadir recetas): subir la
  versión en el pie (`index.html`), en `paginas/creditos.md` y `paginas-ca/creditos.md` y en `VERSION` de
  `sw.js`, y etiquetar `vX.Y.Z` con sus notas en GitHub.
- Probar con `probar-web -n chromium,firefox` (escritorio y móvil, los dos
  temas) antes de dar un cambio de aspecto por bueno, y revisar la
  accesibilidad con axe. Sin Safari ni nada de Apple: la web es solo para
  Juanjo (13-12-2026: «sobran las pruebas en safari y cualquier sistema de apple»).
