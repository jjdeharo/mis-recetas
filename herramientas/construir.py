# SPDX-License-Identifier: AGPL-3.0-or-later
"""Prepara los datos de la web a partir de las recetas en Markdown.

Lee recetas/*.md y paginas/*.md, con su traducción al catalán en recetas-ca/ y
paginas-ca/ (mismo nombre de archivo), comprueba que estén bien escritos y genera
datos/recetas.json, que es lo único que lee la web. Lo ejecuta GitHub en cada
cambio (ver .github/workflows/web.yml); en local:

    python3 herramientas/construir.py            # genera datos/recetas.json
    python3 herramientas/construir.py --comprobar  # solo comprueba, no escribe

Necesita el paquete «markdown» de Python (pip install markdown).
"""

import json
import re
import sys
from html import unescape
from pathlib import Path

import markdown

RAIZ = Path(__file__).resolve().parent.parent
CATEGORIAS = json.loads((RAIZ / "categorias.json").read_text(encoding="utf-8"))

# Títulos de apartado que contienen la lista de ingredientes. La web marca
# esos elementos para poder tacharlos, y de ahí sale el resumen de cada ficha.
APARTADO_INGREDIENTES = re.compile(r"ingredientes|ingredients|fórmula", re.I)


class ErrorReceta(Exception):
    pass


def leer_cabecera(texto, nombre):
    """Separa la cabecera (entre líneas «---») del cuerpo de la receta.

    La cabecera admite «clave: valor» y listas con «  - valor» debajo de una
    «clave:» vacía. Es un subconjunto de YAML, para no depender de otro paquete.
    """
    if not texto.startswith("---\n"):
        raise ErrorReceta(f"{nombre}: falta la cabecera entre líneas «---» al principio")
    try:
        cabecera, cuerpo = texto[4:].split("\n---\n", 1)
    except ValueError:
        raise ErrorReceta(f"{nombre}: la cabecera no se cierra con una línea «---»")
    datos = {}
    clave_lista = None
    for numero, linea in enumerate(cabecera.split("\n"), start=2):
        if not linea.strip():
            continue
        lista = re.match(r"^\s+-\s+(.+)$", linea)
        if lista and clave_lista:
            datos[clave_lista].append(lista.group(1).strip())
            continue
        par = re.match(r"^([a-zA-Záéíóúñ]+):\s*(.*)$", linea)
        if not par:
            raise ErrorReceta(f"{nombre}, línea {numero}: no se entiende «{linea}»")
        clave, valor = par.group(1), par.group(2).strip()
        if valor:
            datos[clave] = valor
            clave_lista = None
        else:
            datos[clave] = []
            clave_lista = clave
    return datos, cuerpo.strip() + "\n"


def a_html(cuerpo):
    return markdown.markdown(cuerpo, extensions=["tables", "sane_lists"], output_format="html")


def texto_plano(html):
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", html))).strip()


def resumen_ingredientes(html):
    """Lista corta de ingredientes para la ficha: los elementos de la primera
    lista bajo un apartado de ingredientes, o el primer párrafo si no hay."""
    partes = re.split(r"(<h[2-4][^>]*>.*?</h[2-4]>)", html, flags=re.S)
    for i, parte in enumerate(partes):
        if re.match(r"<h[2-4]", parte) and APARTADO_INGREDIENTES.search(texto_plano(parte)):
            siguiente = partes[i + 1] if i + 1 < len(partes) else ""
            elementos = re.findall(r"<li>(.*?)</li>", siguiente, re.S)
            if elementos:
                limpios = [texto_plano(e).rstrip(".") for e in elementos]
                return ", ".join(limpios)
    primero = re.search(r"<p>(.*?)</p>|<[ou]l>(.*?)</[ou]l>", html, re.S)
    if not primero:
        return ""
    if primero.group(1) is not None:
        return texto_plano(primero.group(1))
    return ", ".join(texto_plano(e).rstrip(".") for e in re.findall(r"<li>(.*?)</li>", primero.group(2), re.S))


def comprobar_fecha(valor, campo, nombre):
    if valor and not re.match(r"^\d{4}-\d{2}-\d{2}$", valor):
        raise ErrorReceta(f"{nombre}: «{campo}» debe ir como AAAA-MM-DD, no «{valor}»")


def leer_receta(ruta):
    nombre = ruta.name
    if not re.match(r"^[a-z0-9-]+\.md$", nombre):
        raise ErrorReceta(f"{nombre}: el nombre del archivo solo puede llevar minúsculas sin tilde, números y guiones")
    datos, cuerpo = leer_cabecera(ruta.read_text(encoding="utf-8"), nombre)
    if not datos.get("titulo"):
        raise ErrorReceta(f"{nombre}: falta «titulo:» en la cabecera")
    for campo in ("comida", "tipo"):
        valor = datos.get(campo, [])
        datos[campo] = [valor] if isinstance(valor, str) else valor
    for campo in ("creada", "modificada"):
        comprobar_fecha(datos.get(campo, ""), campo, nombre)
    para = leer_para(datos.get("para"), nombre)
    segun = leer_para(datos.get("segun"), nombre, "segun", "3 solomillos")
    if segun and not para:
        raise ErrorReceta(f"{nombre}: «segun» necesita también «para»")
    avisos = [
        f"{nombre}: la categoría «{c}» no está en categorias.json (se mostrará igual, al final)"
        for campo in ("comida", "tipo") for c in datos[campo] if c not in CATEGORIAS[campo]
    ]
    html = a_html(cuerpo)
    receta = {
        "id": ruta.stem,
        "titulo": datos["titulo"],
        "comida": datos["comida"],
        "tipo": datos["tipo"],
        "para": para,
        "segun": segun,
        "creada": datos.get("creada", ""),
        "modificada": datos.get("modificada", datos.get("creada", "")),
        "resumen": resumen_ingredientes(html),
        "texto": texto_plano(html),
        "html": html,
    }
    return receta, avisos


def leer_para(valor, nombre, campo="para", ejemplo="4 personas"):
    if not valor:
        return None
    trozos = re.match(r"^(\d+)\s+(\S.*)$", valor)
    if not trozos:
        raise ErrorReceta(f"{nombre}: «{campo}» debe ser un número y una palabra, como «{campo}: {ejemplo}», no «{valor}»")
    return {"n": int(trozos.group(1)), "unidad": trozos.group(2).strip()}


def numeros(texto):
    return sorted(re.findall(r"\d+(?:[.,]\d+)?|[½¼¾⅓⅔]", texto))


def leer_traduccion(receta, carpeta="recetas-ca"):
    """Traducción de una receta: solo título, «para» y texto; las categorías y
    las fechas son las del original. Si falta, o si sus cifras o sus listas ya
    no coinciden con las del original, se avisa sin impedir la publicación."""
    ruta = RAIZ / carpeta / f"{receta['id']}.md"
    nombre = f"{carpeta}/{ruta.name}"
    if not ruta.exists():
        return None, [f"{nombre}: falta la traducción (se mostrará el original)"]
    datos, cuerpo = leer_cabecera(ruta.read_text(encoding="utf-8"), nombre)
    if not datos.get("titulo"):
        raise ErrorReceta(f"{nombre}: falta «titulo:» en la cabecera")
    html = a_html(cuerpo)
    traduccion = {
        "titulo": datos["titulo"],
        "para": leer_para(datos.get("para"), nombre),
        "segun": leer_para(datos.get("segun"), nombre, "segun", "3 solomillos"),
        "resumen": resumen_ingredientes(html),
        "texto": texto_plano(html),
        "html": html,
    }
    avisos = []
    if numeros(traduccion["texto"]) != numeros(receta["texto"]):
        avisos.append(f"{nombre}: las cifras no coinciden con las del original")
    if html.count("<li>") != receta["html"].count("<li>"):
        avisos.append(f"{nombre}: no tiene los mismos ingredientes o pasos que el original")
    for campo in ("para", "segun"):
        if (traduccion[campo] or {}).get("n") != (receta.get(campo) or {}).get("n"):
            avisos.append(f"{nombre}: «{campo}» no coincide con el del original")
    return traduccion, avisos


def leer_paginas(carpeta, errores):
    paginas = {}
    for ruta in sorted((RAIZ / carpeta).glob("*.md")):
        try:
            datos, cuerpo = leer_cabecera(ruta.read_text(encoding="utf-8"), f"{carpeta}/{ruta.name}")
            paginas[ruta.stem] = {"titulo": datos.get("titulo", ruta.stem), "html": a_html(cuerpo)}
        except ErrorReceta as error:
            errores.append(str(error))
    return paginas


def main():
    solo_comprobar = "--comprobar" in sys.argv
    errores, avisos, recetas = [], [], []
    for ruta in sorted((RAIZ / "recetas").glob("*.md")):
        try:
            receta, avisos_receta = leer_receta(ruta)
            receta["ca"], avisos_traduccion = leer_traduccion(receta)
            recetas.append(receta)
            avisos += avisos_receta + avisos_traduccion
        except ErrorReceta as error:
            errores.append(str(error))

    titulos = {}
    for receta in recetas:
        if receta["titulo"].lower() in titulos:
            errores.append(f"{receta['id']}.md: el título repite el de {titulos[receta['titulo'].lower()]}.md")
        titulos[receta["titulo"].lower()] = receta["id"]

    for ruta in sorted((RAIZ / "recetas-ca").glob("*.md")):
        if not (RAIZ / "recetas" / ruta.name).exists():
            avisos.append(f"recetas-ca/{ruta.name}: no hay ninguna receta original con ese nombre")

    paginas = leer_paginas("paginas", errores)
    paginas_ca = leer_paginas("paginas-ca", errores)

    for aviso in avisos:
        print("Aviso:", aviso)
    if errores:
        for error in errores:
            print("Error:", error)
        sys.exit(1)

    recetas.sort(key=lambda r: r["titulo"].lower())
    print(f"{len(recetas)} recetas y {len(paginas)} páginas correctas.")
    if solo_comprobar:
        return
    salida = RAIZ / "datos" / "recetas.json"
    salida.parent.mkdir(exist_ok=True)
    salida.write_text(
        json.dumps({"categorias": CATEGORIAS, "recetas": recetas, "paginas": paginas, "paginasCa": paginas_ca}, ensure_ascii=False),
        encoding="utf-8",
    )
    print("Escrito", salida.relative_to(RAIZ), f"({salida.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
