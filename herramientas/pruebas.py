# SPDX-License-Identifier: AGPL-3.0-or-later
"""Pruebas del programa que prepara las recetas (construir.py).

Se pasan solas en GitHub con cada cambio; en local:
    python3 herramientas/pruebas.py
"""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import construir  # noqa: E402

EJEMPLO = """---
titulo: Tortilla de prueba
comida:
  - Merienda-cena
tipo:
  - Huevos
  - Acompañamientos, salsas y guarniciones
creada: 2026-12-13
modificada: 2026-12-14
---

## Ingredientes para 2 personas

- 4 huevos.
- Sal

## Elaboración

1. Batir.
2. Cuajar.
"""


class PruebasConstruir(unittest.TestCase):
    def test_cabecera_con_listas_y_comas(self):
        datos, cuerpo = construir.leer_cabecera(EJEMPLO, "x.md")
        self.assertEqual(datos["titulo"], "Tortilla de prueba")
        self.assertEqual(datos["tipo"], ["Huevos", "Acompañamientos, salsas y guarniciones"])
        self.assertTrue(cuerpo.startswith("## Ingredientes"))

    def test_sin_cabecera_da_error_claro(self):
        with self.assertRaises(construir.ErrorReceta):
            construir.leer_cabecera("## Ingredientes\n", "x.md")

    def test_resumen_de_ingredientes(self):
        _, cuerpo = construir.leer_cabecera(EJEMPLO, "x.md")
        self.assertEqual(construir.resumen_ingredientes(construir.a_html(cuerpo)), "4 huevos, Sal")

    def test_pasos_numerados_y_tablas(self):
        html = construir.a_html("1. Uno\n2. Dos\n\n| A | B |\n|---|---|\n| 1 | 2 |\n")
        self.assertIn("<ol>", html)
        self.assertIn("<table>", html)

    def test_sin_bloques_de_codigo(self):
        # Ninguna receta lleva código: si aparece, es texto sangrado por error.
        for ruta in sorted((construir.RAIZ / "recetas").glob("*.md")):
            receta, _ = construir.leer_receta(ruta)
            self.assertNotIn("<pre", receta["html"], ruta.name)

    def test_para_cuantos(self):
        ruta = construir.RAIZ / "recetas" / "huevos-al-plato.md"
        receta, _ = construir.leer_receta(ruta)
        self.assertEqual(receta["para"], {"n": 3, "unidad": "personas"})

    def test_segun_el_ingrediente_principal(self):
        ruta = construir.RAIZ / "recetas" / "solomillo-de-cerdo-al-pedro-ximenez.md"
        receta, _ = construir.leer_receta(ruta)
        self.assertEqual(receta["segun"], {"n": 3, "unidad": "solomillos"})
        traduccion, avisos = construir.leer_traduccion(receta)
        self.assertEqual(traduccion["segun"], {"n": 3, "unidad": "filets"})
        self.assertEqual(avisos, [])

    def test_todas_las_recetas_son_correctas(self):
        for ruta in sorted((construir.RAIZ / "recetas").glob("*.md")):
            with self.subTest(receta=ruta.name):
                receta, _ = construir.leer_receta(ruta)
                self.assertTrue(receta["titulo"])

    def test_traducciones_fieles(self):
        for ruta in sorted((construir.RAIZ / "recetas-ca").glob("*.md")):
            original = construir.RAIZ / "recetas" / ruta.name
            if not original.exists():
                continue
            with self.subTest(receta=ruta.name):
                traduccion, _ = construir.leer_traduccion(construir.leer_receta(original)[0])
                self.assertTrue(traduccion["titulo"])
                self.assertNotIn("<pre", traduccion["html"])

    def test_categorias_traducidas(self):
        for clave in ("comida", "tipo"):
            for categoria in construir.CATEGORIAS[clave]:
                self.assertIn(categoria, construir.CATEGORIAS["ca"])

    def test_receta_sin_traduccion_solo_avisa(self):
        receta = {"id": "no-existe", "texto": "", "html": "", "para": None}
        traduccion, avisos = construir.leer_traduccion(receta)
        self.assertIsNone(traduccion)
        self.assertEqual(len(avisos), 1)


if __name__ == "__main__":
    unittest.main(verbosity=1)
