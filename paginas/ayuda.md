---
titulo: Cómo añadir o cambiar una receta
---

Las recetas están guardadas en GitHub, cada una en su propio archivo de texto. La web se pone al día sola uno o dos minutos después de guardar un cambio.

## La forma más cómoda: pedírselo a la IA

Dile al asistente la receta tal como la tengas (copiada de una web, dictada o escrita a vuelo) y que la añada a «Mis recetas». La escribe con el formato de las demás, la clasifica, la traduce al catalán y la publica en las dos lenguas.

## Añadir una receta tú mismo

1. En la lista de recetas, pulsa la última tarjeta, **Añadir receta**. Se abre GitHub con una receta de ejemplo ya escrita. Hay que haber entrado con la cuenta de GitHub.
2. Arriba, en el nombre del archivo, cambia `nombre-de-la-receta` por el nombre de la tuya, en minúsculas, sin tildes y con guiones en lugar de espacios: `tortilla-de-calabacin.md`.
3. Cambia el ejemplo por tu receta. Lo de arriba, entre las dos líneas `---`, son los datos que usan el buscador y los filtros:
    - `titulo`: el nombre que se verá.
    - `comida`: uno o varios de Primeros platos, Segundos platos, Merienda-cena y Postres. Cada uno en su línea, empezando por dos espacios y un guion. Se puede quitar si no encaja en ninguno.
    - `tipo`: uno o varios de los que salen en «Filtros», como Huevos, Carnes o Dulces. Si pones uno nuevo, se añade solo a los filtros.
    - `para`: para cuántos es, con un número y una palabra: `4 personas`, `32 empanadillas`. Sirve para poder cambiar el número de personas en la web. Si no se pone, la web solo deja multiplicar las cantidades.
    - `segun`: si quieres poder ajustar la receta también por su ingrediente principal, cuántas piezas lleva: `3 solomillos`. Solo funciona si está `para`, y se puede quitar.
    - `creada` y `modificada`: la fecha, como año-mes-día.
4. Pulsa **Commit changes** y, en la ventana que se abre, otra vez **Commit changes**.

## La traducción

Cada receta está en la carpeta `recetas`, en castellano, y su traducción al catalán, en `recetas-ca`, con el mismo nombre de archivo. La traducción solo lleva `titulo` y, si el original lo tiene, `para`; las categorías y las fechas son las del original. Mientras una receta no tiene traducción, se ve en castellano.

## Cómo se escribe el texto

Es texto normal con unas pocas marcas:

- `## Ingredientes` hace un apartado. Si su título dice «Ingredientes», en la web se podrán tachar al tocarlos.
- Una línea que empieza por `- ` es un elemento de una lista; una que empieza por `1. `, `2. `… es un paso numerado, que en la web se podrá marcar como hecho.
- `**así**` pone el texto en **negrita**, y `*así*`, en *cursiva*.
- Las cantidades de los ingredientes, mejor con cifras (`2 cebollas`, `½ cucharadita`): son las que cambian al elegir otro número de personas.

## Cambiar una receta que ya está

Abre la receta en la web y pulsa el lápiz de arriba a la derecha. Se abre ese archivo en GitHub, en la lengua en que la estás viendo, listo para cambiarlo. Al terminar, **Commit changes**, como al añadir una. El cambio hay que hacerlo en las dos lenguas. Si cambias algo de verdad, pon la fecha de hoy en `modificada`.

Si algo queda mal escrito, GitHub avisa por correo de que la web no se ha podido poner al día y dice en qué receta y en qué línea está el error. La web sigue mostrando la versión anterior hasta que se corrija.
