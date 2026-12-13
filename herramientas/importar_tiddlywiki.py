# SPDX-License-Identifier: AGPL-3.0-or-later
"""Importa las recetas de la web antigua de TiddlyWiki (misrecetas.tiddlyhost.com).

Se usó una vez, el 13-12-2026, para pasar las recetas a Markdown. Se guarda
como registro de cómo se hizo la conversión (ADR 2) y por si hubiera que
repetirla.

Uso:
    curl -s https://misrecetas.tiddlyhost.com/ -o antigua.html
    python3 herramientas/importar_tiddlywiki.py antigua.html

Escribe un archivo por receta en recetas/ y la página de cantidades en
paginas/. No sobrescribe archivos que ya existan.
"""

import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent

# Clasificación de la web antigua: las etiquetas que cuelgan de «Comidas» y
# las que cuelgan de «Tipos». «Receta» era una marca interna y se descarta.
COMIDAS = {"Primeros platos", "Segundos platos", "Merienda-cena", "Postres"}
TIPOS = {
    "Acompañamientos, salsas y guarniciones", "Arroz", "Carnes", "Cocas",
    "Huevos", "Lasañas", "Otros", "Pan", "Pasta", "Patatas", "Pescado",
    "Platos fríos", "Purés", "Sopas", "Verduras",
}
# Entradas que no son recetas: categorías, menús y configuración.
NO_RECETAS = COMIDAS | TIPOS | {
    "Recetas", "Tipos", "Comidas", "Receta", "Cantidades",
    "HTTPHeadersGoES", "Menú desplegable",
}

# Arreglos a mano de líneas que ya estaban mal formadas en el original.
ARREGLOS = {
    "// ''Aceite de oliva:'' ''12–18 ml'' //(opcional)*":
        "* ''Aceite de oliva:'' ''12–18 ml'' //(opcional)//",
}


def identificador(titulo):
    """Convierte un título en un nombre de archivo sin tildes ni espacios."""
    texto = unicodedata.normalize("NFD", titulo.lower())
    texto = "".join(c for c in texto if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", "-", texto).strip("-")


def leer_etiquetas(cadena):
    """Las etiquetas de TiddlyWiki van separadas por espacios; las que llevan
    espacios, entre dobles corchetes."""
    return [a or b for a, b in re.findall(r"\[\[([^\]]+)\]\]|(\S+)", cadena or "")]


def fecha(marca):
    """20220723105249529 -> 2022-07-23"""
    return f"{marca[0:4]}-{marca[4:6]}-{marca[6:8]}" if marca else ""


def en_linea(texto):
    """Formato dentro de una línea: negrita y cursiva."""
    texto = re.sub(r"''(.+?)''", r"**\1**", texto)
    texto = re.sub(r"(?<!:)//(.+?)//", r"*\1*", texto)
    return texto


def convertir(texto, titulo):
    """Pasa el marcado de TiddlyWiki a Markdown."""
    for malo, bueno in ARREGLOS.items():
        texto = texto.replace(malo, bueno)
    lineas = texto.replace("\r", "").split("\n")
    salida = []
    tabla = []
    contadores = {}

    def volcar_tabla():
        # Una tabla con la cabecera en la primera columna (clave y valor) se
        # pasa a lista; una con cabecera en la primera fila, a tabla Markdown.
        if not tabla:
            return
        filas = [[c.strip() for c in f.strip().strip("|").split("|")] for f in tabla]
        if all(f[0].startswith("!") for f in filas) and not any(
            c.startswith("!") for c in filas[0][1:]
        ):
            for f in filas:
                salida.append(f"- **{en_linea(f[0][1:].strip())}:** " + en_linea(" ".join(f[1:])))
        else:
            cabecera = [c.lstrip("!").strip() for c in filas[0]]
            salida.append("| " + " | ".join(cabecera) + " |")
            salida.append("|" + "---|" * len(cabecera))
            for f in filas[1:]:
                salida.append("| " + " | ".join(en_linea(c) for c in f) + " |")
        salida.append("")
        tabla.clear()

    for linea in lineas:
        if linea.startswith("|"):
            tabla.append(linea)
            continue
        volcar_tabla()
        bruta = linea.rstrip()
        m = re.match(r"^(!+)\s*(.*)$", bruta)
        if m:
            nivel = len(m.group(1))
            contenido = m.group(2).strip()
            # El título repetido al principio sobra: ya lo pone la página.
            if nivel == 1 and identificador(contenido).startswith(identificador(titulo)):
                resto = contenido[len(titulo):].strip()
                if resto:
                    salida.append(f"*{resto[0].upper() + resto[1:]}.*")
                    salida.append("")
                continue
            salida.append("")
            salida.append("#" * (nivel + 1 if nivel == 1 else nivel) + " " + en_linea(contenido))
            salida.append("")
            continue
        m = re.match(r"^\s*(\*+|#+)\s+(.*)$", bruta)
        if m:
            marcas, contenido = m.groups()
            nivel = len(marcas)
            # Los niveles más hondos que este empiezan de nuevo.
            for hondo in [n for n in contadores if n > nivel]:
                del contadores[hondo]
            if marcas[0] == "*":
                contadores.pop(nivel, None)
                vineta = "-"
            else:
                contadores[nivel] = contadores.get(nivel, 0) + 1
                vineta = f"{contadores[nivel]}."
            sangria = "    " * (nivel - 1)
            salida.append(f"{sangria}{vineta} {en_linea(contenido)}")
            continue
        if bruta.strip():
            # Un texto que no es de lista cierra la lista: la numeración se
            # reinicia. Las líneas en blanco no la cortan.
            contadores.clear()
        if bruta.strip() == "---":
            salida.extend(["", "---", ""])
            continue
        # Sin el sangrado: en Markdown, cuatro espacios lo volverían código.
        salida.append(en_linea(bruta.lstrip()))
    volcar_tabla()

    # Quita las líneas en blanco entre elementos de una misma lista, para que
    # salgan como en el original, y las repetidas.
    limpia = []
    for i, linea in enumerate(salida):
        if linea == "":
            anterior = limpia[-1] if limpia else ""
            siguiente = next((l for l in salida[i + 1:] if l != ""), "")
            es_lista = re.compile(r"^\s*(-|\d+\.)\s")
            if es_lista.match(anterior) and es_lista.match(siguiente):
                continue
            if limpia and limpia[-1] == "":
                continue
        limpia.append(linea)
    return "\n".join(limpia).strip() + "\n"


def cabecera(datos):
    """Cabecera de cada archivo, con los datos de la receta."""
    lineas = ["---", f"titulo: {datos['titulo']}"]
    for clave in ("comida", "tipo"):
        if datos[clave]:
            lineas.append(f"{clave}:")
            lineas.extend(f"  - {valor}" for valor in datos[clave])
    lineas.append(f"creada: {datos['creada']}")
    lineas.append(f"modificada: {datos['modificada']}")
    lineas.append("---")
    return "\n".join(lineas) + "\n\n"


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    html = Path(sys.argv[1]).read_text(encoding="utf-8")
    entradas = []
    for bloque in re.findall(
        r'<script class="tiddlywiki-tiddler-store" type="application/json">(.*?)</script>',
        html, re.S,
    ):
        entradas += json.loads(bloque)

    for entrada in entradas:
        titulo = entrada["title"]
        if titulo.startswith("$:/"):
            continue
        texto = entrada.get("text", "")
        if titulo == "Cantidades":
            destino = RAIZ / "paginas" / "cantidades.md"
            if not destino.exists():
                destino.write_text(
                    "---\ntitulo: Cantidades por persona\n---\n\n" + convertir(texto, titulo),
                    encoding="utf-8",
                )
            continue
        if titulo in NO_RECETAS or "<<toc" in texto:
            continue
        etiquetas = leer_etiquetas(entrada.get("tags", ""))
        datos = {
            "titulo": titulo,
            "comida": [e for e in etiquetas if e in COMIDAS],
            "tipo": [e for e in etiquetas if e in TIPOS],
            "creada": fecha(entrada.get("created", "")),
            "modificada": fecha(entrada.get("modified", "")),
        }
        destino = RAIZ / "recetas" / f"{identificador(titulo)}.md"
        if destino.exists():
            print("Ya existe, no se toca:", destino.name)
            continue
        destino.write_text(cabecera(datos) + convertir(texto, titulo), encoding="utf-8")
        print("Escrita:", destino.name)


if __name__ == "__main__":
    main()
