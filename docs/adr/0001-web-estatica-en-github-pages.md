# 1. La web es estática y se publica en GitHub Pages

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

Las recetas estaban en un TiddlyWiki alojado en Tiddlyhost (misrecetas.tiddlyhost.com). Juanjo pidió una versión en GitHub «igual de práctica y útil pero moderna». El TiddlyWiki se editaba en el propio navegador; su aspecto era anticuado y en el móvil se usaba mal.

## Decisión

Una web estática de una sola página (HTML, CSS y JavaScript sin bibliotecas), publicada en GitHub Pages desde el repositorio `jjdeharo/mis-recetas`. Las recetas se añaden o cambian de dos formas: pidiéndoselo a la IA, o en GitHub desde el enlace «Añadir receta» o el lápiz de cada receta, que abren el archivo ya preparado. Una acción de GitHub publica cada cambio.

Es una web para Juanjo, sin las cinco lenguas de sus aplicaciones para el público: solo castellano, la lengua en que escribe sus recetas, y catalán ([ADR 8](0008-castellano-y-catalan.md)).

## Alternativas descartadas

- **Seguir con TiddlyWiki y cambiarle el tema**: se intentó en septiembre de 2026 sin llegar a guardarlo; el formato de un solo archivo HTML de 2,6 MB y su interfaz de wiki no se pueden modernizar sin rehacerlo.
- **Editor dentro de la web que guarde en GitHub**: exigiría guardar en el navegador una clave de GitHub con permiso de escritura; es más frágil y más arriesgado que usar el editor de GitHub, que ya tiene la sesión abierta.
- **Un generador de sitios (Hugo, Jekyll, Astro)**: añade una herramienta y una plantilla que mantener para una web de una sola página.

## Consecuencias

- Editar exige una cuenta de GitHub con acceso al repositorio; para Juanjo, lo más cómodo es pedírselo a la IA.
- El repositorio tiene que ser público, porque GitHub Pages no publica repositorios privados en la cuenta gratuita.
