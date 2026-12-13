# 3. Los datos de la web se generan al publicar y no se guardan en el repositorio

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

La web necesita las recetas en un formato que el navegador lea deprisa, con el Markdown ya pasado a HTML y un resumen de ingredientes para cada ficha.

## Decisión

`herramientas/construir.py` lee las recetas, comprueba que estén bien escritas (cabecera, fechas, nombres de archivo, títulos repetidos), las pasa a HTML con Python-Markdown (extensiones `tables` y `sane_lists`) y escribe `datos/recetas.json`. Lo ejecuta la acción de GitHub en cada cambio, que publica el resultado con `actions/upload-pages-artifact` y `actions/deploy-pages`; `datos/` está en `.gitignore`.

## Alternativas descartadas

- **Subir `datos/recetas.json` al repositorio**: cada receta añadida en GitHub obligaría a generarlo a mano o con un commit automático, que choca con otros cambios.
- **Pasar el Markdown a HTML en el navegador**: añade una biblioteca a la página y retrasa la carga.

## Consecuencias

- Si una receta está mal escrita, la publicación falla, GitHub avisa por correo con la receta y la línea, y la web sigue con la versión anterior.
- Para probar en local hay que ejecutar antes `construir.py`.

## Evidencia

GitHub Pages admite publicar desde una acción con artefacto: documentación oficial «Using custom workflows with GitHub Pages». La URL de edición `https://github.com/<repo>/new/<rama>/<carpeta>?filename=…&value=…` abre un archivo nuevo con nombre y contenido: hipótesis pendiente de validar en la cuenta de Juanjo cuando el repositorio esté publicado.
