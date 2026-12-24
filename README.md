# Mis recetas

Recetario casero de Juan José de Haro: <https://jjdeharo.github.io/mis-recetas/>

- Buscador por nombre o ingrediente, sin que importen las tildes ni las mayúsculas.
- Filtros por comida (primeros, segundos, merienda-cena, postres) y por tipo de plato.
- Un menú lateral con las categorías y sus recetas, como el índice de la web antigua, además de los filtros.
- En cada receta se puede cambiar el número de personas y las cantidades se recalculan; los ingredientes se tachan y los pasos se marcan como hechos al tocarlos; la pantalla se puede dejar encendida mientras se cocina y la letra se puede agrandar.
- En castellano y en catalán: la lengua se elige en el menú lateral y se recuerda.
- Se puede instalar en el móvil y funciona sin conexión.
- No recoge ningún dato de quien la visita.

Sustituye a la antigua [misrecetas.tiddlyhost.com](https://misrecetas.tiddlyhost.com/), hecha con TiddlyWiki.

## Cómo está organizado

| Archivo o carpeta | Para qué sirve |
|---|---|
| `recetas/` | Una receta por archivo Markdown, con sus datos (título, comida, tipo, fechas) en la cabecera. |
| `recetas-ca/`, `paginas-ca/` | La traducción al catalán de las recetas y de las páginas, con los mismos nombres de archivo. |
| `paginas/` | Páginas de la web que no son recetas: cantidades por persona, ayuda, créditos y privacidad. |
| `categorias.json` | Las categorías de comida y de tipo, en el orden en que salen en el menú y en los filtros, y el icono de cada una. |
| `herramientas/construir.py` | Comprueba las recetas y genera `datos/recetas.json`, lo único que lee la web. |
| `herramientas/pruebas.py` | Pruebas de `construir.py` y de que todas las recetas estén bien escritas. |
| `herramientas/importar_tiddlywiki.py` | Conversión de la web antigua, usada una vez (13-12-2026). |
| `index.html`, `css/`, `js/` | La web: una sola página que pinta la lista, cada receta y las páginas. |
| `sw.js`, `manifest.webmanifest`, `img/` | Lo que permite instalarla y usarla sin conexión, y sus iconos. |
| `.github/workflows/web.yml` | En cada cambio, comprueba las recetas, pasa las pruebas y publica la web en GitHub Pages. |
| `docs/adr/` | Registro de decisiones. |

## Probarla en local

```bash
pip install markdown
python3 herramientas/construir.py
python3 -m http.server 8765
```

y abrir <http://localhost:8765/>.

## Añadir o cambiar recetas

Se explica en la propia web, en «Cómo añadir recetas» (`paginas/ayuda.md`).

## Licencias

Las recetas y la documentación, [CC BY-SA 4.0](LICENSE-CONTENIDOS). El código, [AGPL v3 o posterior](LICENSE). Iconos de [Lucide](https://lucide.dev) (ISC).

Programada con Claude Opus 5.5 y Claude Opus 5.6 (Claude Code), que ha traducido también las recetas al catalán, bajo la dirección de Juan José de Haro: [nivel 4 del MIAE](https://jjdeharo.github.io/miae/?nivel=4).
