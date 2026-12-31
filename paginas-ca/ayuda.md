---
titulo: Com afegir o canviar una recepta
---

Les receptes estan desades a GitHub, cadascuna en el seu propi fitxer de text. El web es posa al dia sol un o dos minuts després de desar un canvi.

## La manera més còmoda: demanar-ho a la IA

Digues a l'assistent la recepta tal com la tinguis (copiada d'un web, dictada o escrita de pressa) i que l'afegeixi a «Mis recetas». L'escriu amb el format de les altres, la classifica, la tradueix i la publica en les dues llengües.

## Afegir una recepta tu mateix

1. A la llista de receptes, prem l'última targeta, **Afegeix una recepta**. S'obre GitHub amb una recepta d'exemple ja escrita, en castellà. Cal haver entrat amb el compte de GitHub.
2. A dalt, al nom del fitxer, canvia `nombre-de-la-receta` pel nom de la teva, en minúscules, sense accents i amb guions en lloc d'espais: `tortilla-de-calabacin.md`.
3. Canvia l'exemple per la teva recepta. El que hi ha a dalt, entre les dues línies `---`, són les dades que fan servir el cercador i els filtres:
    - `titulo`: el nom que es veurà.
    - `comida`: un o més de Primeros platos, Segundos platos, Merienda-cena i Postres, en castellà. Cadascun a la seva línia, començant per dos espais i un guió. Es pot treure si no encaixa en cap.
    - `tipo`: un o més dels que surten a «Filtres», amb el nom en castellà, com Huevos, Carnes o Dulces. Si en poses un de nou, s'afegeix sol als filtres.
    - `para`: per a quants és, amb un número i una paraula: `4 personas`, `32 empanadillas`. Serveix per poder canviar el nombre de persones al web. Si no es posa, el web només deixa multiplicar les quantitats.
    - `segun`: si vols poder ajustar la recepta també pel seu ingredient principal, quantes peces porta: `3 solomillos`. Només funciona si hi ha `para`, i es pot treure.
    - `creada` i `modificada`: la data, com a any-mes-dia.
4. Prem **Commit changes** i, a la finestra que s'obre, una altra vegada **Commit changes**.

## La traducció

Cada recepta és a la carpeta `recetas`, en castellà, i la seva traducció a `recetas-ca`, amb el mateix nom de fitxer. La traducció només porta `titulo` i, si l'original el té, `para`; les categories i les dates són les de l'original. Mentre una recepta no té traducció, es veu en castellà.

## Com s'escriu el text

És text normal amb unes poques marques:

- `## Ingredients` fa un apartat. Si el títol diu «Ingredients» (o «Ingredientes»), al web es podran ratllar en tocar-los.
- Una línia que comença per `- ` és un element d'una llista; una que comença per `1. `, `2. `… és un pas numerat, que al web es podrà marcar com a fet.
- `**així**` posa el text en **negreta**, i `*així*`, en *cursiva*.
- Les quantitats dels ingredients, millor amb xifres (`2 cebes`, `½ culleradeta`): són les que canvien en triar un altre nombre de persones.

## Canviar una recepta que ja hi és

Obre la recepta al web i prem el llapis de dalt a la dreta. S'obre aquell fitxer a GitHub, en la llengua en què la mires, a punt per canviar-lo. En acabar, **Commit changes**, com en afegir-ne una. El canvi s'ha de fer en les dues llengües. Si canvies alguna cosa de debò, posa la data d'avui a `modificada`, a l'original en castellà.

Si alguna cosa queda mal escrita, GitHub avisa per correu que el web no s'ha pogut posar al dia i diu en quina recepta i en quina línia hi ha l'error. El web continua mostrant la versió anterior fins que es corregeixi.
