# 4. El tema es el del sistema y lo elegido a mano dura mientras el sistema no cambie

Fecha: 2026-12-13 · Estado: aceptado

## Contexto

Juanjo quiere que sus webs abran siempre con el tema del sistema, aunque haya un botón para cambiarlo (07-12-2026), y que lo elegido a mano se mantenga mientras el sistema no cambie el suyo (09-12-2026). El conmutador de Sirena (luna y sol) es el modelo para todas sus webs.

## Decisión

Un botón de luna o sol en la cabecera. Lo elegido se guarda en `sessionStorage` junto con el tema del sistema en ese momento: dura al recargar en la misma pestaña, no en otra visita, y se descarta en cuanto el sistema cambia el suyo. Un guion en la cabecera de `index.html` aplica el tema antes de pintar para que no parpadee.

## Consecuencias

Quien prefiera siempre el oscuro tiene que ponerlo en su sistema, no en la web.
