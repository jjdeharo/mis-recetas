// SPDX-License-Identifier: AGPL-3.0-or-later
// Mis recetas · programa de la página.
//
// Lee datos/recetas.json (lo genera herramientas/construir.py a partir de los
// archivos Markdown de recetas/) y pinta tres clases de vista según la
// dirección:
//   #/               lista de recetas, con búsqueda y filtros en la dirección
//                    (#/?q=huevos&comida=Postres&tipo=Huevos|Dulces)
//   #/receta/<id>    una receta
//   #/<página>       cantidades, ayuda, créditos o privacidad
// En cualquiera, «lengua=ca» o «lengua=es» la abre en esa lengua. Los enlaces
// que se comparten no lo llevan; solo los que se copiaron con la versión 1.3.0.
// No guarda nada fuera del dispositivo ni se comunica con ningún servicio.

import { TEXTOS } from './textos.js';

const REPOSITORIO = 'jjdeharo/mis-recetas';
const RAMA = 'main';
const ESCALAS_LETRA = [0.9, 1, 1.15, 1.3, 1.5, 1.75];

const $ = (selector, dentro = document) => dentro.querySelector(selector);
const $$ = (selector, dentro = document) => [...dentro.querySelectorAll(selector)];

const estado = {
  // Los datos tal como llegan y los de la lengua que se está viendo.
  original: null,
  datos: null,
  porId: new Map(),
  // Última lista que se ha visto, para «Anterior» y «Siguiente» y para volver.
  ultimaLista: null,
  direccionLista: '#/',
  scrollLista: 0,
  pantallaEncendida: false,
  bloqueoPantalla: null,
};

/* ---------------- Lengua ---------------- */
// Al principio, la del navegador (catalán, o castellano para las demás). La
// elegida con los botones se recuerda en el dispositivo. La de un enlace
// con «lengua=» vale solo para esa pestaña: no cambia la elegida (ADR 8).

let lengua = [sessionStorage.getItem('mr-lengua-enlace'), localStorage.getItem('mr-lengua'),
  /^ca\b/i.test(navigator.language) ? 'ca' : 'es'].find((l) => TEXTOS[l]);
let T = TEXTOS[lengua];

// Las categorías se guardan con su nombre en castellano, también en la
// dirección; solo cambia el nombre que se ve.
function nombreCategoria(categoria) {
  return estado.datos.categorias[lengua]?.[categoria] || categoria;
}

/* ---------------- Utilidades ---------------- */

// Quita tildes y mayúsculas para buscar y ordenar sin que importen.
function normalizar(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

function escapar(texto) {
  return String(texto).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function icono(nombre) {
  return `<svg class="icono" aria-hidden="true"><use href="#i-${nombre}"/></svg>`;
}

function fechaLegible(iso) {
  if (!iso) return '';
  const [a, m, d] = iso.split('-');
  return `${Number(d)}-${m}-${a}`;
}

let temporizadorAviso;
function avisar(mensaje, duracion = 2600) {
  const aviso = $('#aviso');
  aviso.textContent = mensaje;
  aviso.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { aviso.hidden = true; }, duracion);
}
$('#aviso').addEventListener('click', () => { $('#aviso').hidden = true; });

// Cambia la vista con una transición suave si el navegador la admite.
function conTransicion(cambio) {
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    // Si se cambia de vista muy deprisa, el navegador salta la transición
    // anterior y lo anota como error: no lo es.
    const transicion = document.startViewTransition(cambio);
    transicion.ready.catch(() => {});
    transicion.finished.catch(() => {});
  } else {
    cambio();
  }
}

/* ---------------- Globos de ayuda (también al tocar en el móvil) ---------------- */

const globo = $('#globo');
let temporizadorGlobo;
function mostrarGlobo(elemento) {
  const texto = elemento.dataset.tip;
  if (!texto) return;
  globo.textContent = texto;
  globo.hidden = false;
  const caja = elemento.getBoundingClientRect();
  const ancho = globo.offsetWidth;
  const izquierda = Math.min(Math.max(8, caja.left + caja.width / 2 - ancho / 2), innerWidth - ancho - 8);
  globo.style.left = `${izquierda}px`;
  const debajo = caja.bottom + 8;
  globo.style.top = debajo + globo.offsetHeight > innerHeight ? `${caja.top - globo.offsetHeight - 8}px` : `${debajo}px`;
}
function ocultarGlobo() { globo.hidden = true; clearTimeout(temporizadorGlobo); }
document.addEventListener('pointerover', (e) => {
  const con = e.target.closest('[data-tip]');
  if (con && e.pointerType === 'mouse') mostrarGlobo(con);
});
document.addEventListener('pointerout', (e) => {
  if (e.target.closest('[data-tip]') && e.pointerType === 'mouse') ocultarGlobo();
});
document.addEventListener('pointerdown', (e) => {
  const con = e.target.closest('[data-tip]');
  if (con && e.pointerType !== 'mouse') {
    mostrarGlobo(con);
    clearTimeout(temporizadorGlobo);
    temporizadorGlobo = setTimeout(ocultarGlobo, 1600);
  } else if (!con) {
    ocultarGlobo();
  }
});
document.addEventListener('focusin', (e) => { if (e.target.matches?.('[data-tip]:focus-visible')) mostrarGlobo(e.target); });
document.addEventListener('focusout', ocultarGlobo);
addEventListener('scroll', ocultarGlobo, { passive: true });

/* ---------------- Tema claro y oscuro ---------------- */
// Manda el del sistema al abrir. Lo elegido con el botón dura mientras el
// sistema no cambie el suyo (de día a noche) y no se guarda para otra visita.

const consultaOscuro = matchMedia('(prefers-color-scheme: dark)');
const temaSistema = () => (consultaOscuro.matches ? 'oscuro' : 'claro');

function aplicarTema(tema) {
  document.documentElement.dataset.tema = tema;
  const boton = $('#btn-tema');
  const otro = tema === 'oscuro' ? 'claro' : 'oscuro';
  $('use', boton).setAttribute('href', tema === 'oscuro' ? '#i-sun' : '#i-moon');
  boton.dataset.tip = T.tema(otro === 'oscuro');
  boton.setAttribute('aria-label', T.tema(otro === 'oscuro'));
  $('meta[name="theme-color"]:not([media])')?.remove();
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  meta.content = tema === 'oscuro' ? '#171310' : '#f7f1ea';
  document.head.append(meta);
}

$('#btn-tema').addEventListener('click', () => {
  const nuevo = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
  if (nuevo === temaSistema()) sessionStorage.removeItem('mr-tema');
  else sessionStorage.setItem('mr-tema', JSON.stringify({ tema: nuevo, sistema: temaSistema() }));
  aplicarTema(nuevo);
  mostrarGlobo($('#btn-tema'));
});
consultaOscuro.addEventListener('change', () => {
  sessionStorage.removeItem('mr-tema');
  aplicarTema(temaSistema());
});
aplicarTema(document.documentElement.dataset.tema);

/* ---------------- Dirección y estado de la lista ---------------- */

function leerDireccion() {
  const hash = location.hash || '#/';
  const [ruta, consulta = ''] = hash.slice(1).split('?');
  const parametros = new URLSearchParams(consulta);
  const separar = (clave) => (parametros.get(clave) || '').split('|').filter(Boolean);
  return {
    ruta: ruta || '/',
    q: parametros.get('q') || '',
    comida: separar('comida'),
    tipo: separar('tipo'),
    // En una receta: para cuántas personas (para=4) o por cuánto se
    // multiplica (por=2) si la receta no dice para cuántos es.
    para: Number(parametros.get('para')) || null,
    // Por cuántas piezas del ingrediente principal (segun=4 solomillos).
    segun: Number(parametros.get('segun')) || null,
    por: Number(parametros.get('por')) || null,
    lengua: parametros.get('lengua'),
  };
}

function direccionLista({ q, comida, tipo }) {
  const parametros = new URLSearchParams();
  if (q) parametros.set('q', q);
  if (comida.length) parametros.set('comida', comida.join('|'));
  if (tipo.length) parametros.set('tipo', tipo.join('|'));
  const texto = parametros.toString();
  return texto ? `#/?${texto}` : '#/';
}

// Cambia la dirección de la lista sin crear una entrada nueva en el historial
// por cada letra que se escribe o cada casilla que se marca.
function actualizarLista(cambios) {
  const actual = leerDireccion();
  const filtros = { q: actual.q, comida: actual.comida, tipo: actual.tipo, ...cambios };
  const destino = direccionLista(filtros);
  if (actual.ruta !== '/') {
    location.hash = destino;
    return;
  }
  history.replaceState(null, '', destino);
  pintarLista(filtros, { conservarScroll: true });
}

/* ---------------- Filtrado ---------------- */

function coincideBusqueda(receta, consulta) {
  if (!consulta) return true;
  const palabras = normalizar(consulta).split(/\s+/).filter(Boolean);
  return palabras.every((p) => receta._busqueda.includes(p));
}

function filtrar({ q, comida, tipo }, ignorar = null) {
  return estado.datos.recetas.filter((r) =>
    coincideBusqueda(r, q) &&
    (ignorar === 'comida' || !comida.length || comida.some((c) => r.comida.includes(c))) &&
    (ignorar === 'tipo' || !tipo.length || tipo.some((t) => r.tipo.includes(t))),
  );
}

// Si se busca, primero las recetas cuyo título contiene lo buscado.
function ordenar(recetas, consulta) {
  if (!consulta) return recetas;
  const q = normalizar(consulta);
  return [...recetas].sort((a, b) => (b._titulo.includes(q) - a._titulo.includes(q)) || a._titulo.localeCompare(b._titulo));
}

/* ---------------- Panel de filtros ---------------- */

const panel = $('#panel-filtros');
const botonFiltros = $('#btn-filtros');

function abrirPanel(abrir) {
  // Al abrir el panel, sus apartados salen siempre plegados.
  if (abrir) {
    $$('#contenido-filtros .plegable').forEach((p) => { p.classList.remove('abierto'); p.inert = true; });
    $$('#contenido-filtros [data-abrir]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  }
  panel.classList.toggle('abierto', abrir);
  panel.inert = !abrir;
  botonFiltros.setAttribute('aria-expanded', String(abrir));
  botonFiltros.dataset.tip = abrir ? T.filtrosCierra : T.filtrosAbre;
}

botonFiltros.addEventListener('click', () => {
  const abrir = botonFiltros.getAttribute('aria-expanded') !== 'true';
  if (abrir && leerDireccion().ruta !== '/') location.hash = estado.direccionLista;
  abrirPanel(abrir);
});

const GRUPOS_FILTRO = ['comida', 'tipo'];

// Orden de las categorías de un grupo: el de categorias.json y, al final, las
// que solo aparecen en alguna receta. Solo las que tienen alguna receta.
function categoriasDe(clave) {
  const usadas = new Set(estado.datos.recetas.flatMap((r) => r[clave]));
  const conocidas = estado.datos.categorias[clave] || [];
  return [...conocidas.filter((c) => usadas.has(c)), ...[...usadas].filter((c) => !conocidas.includes(c)).sort()];
}

// El panel se construye una vez; después solo se ponen al día las casillas y
// los recuentos, para no perder el foco al marcar con el teclado.
function construirFiltros() {
  $('#contenido-filtros').innerHTML = GRUPOS_FILTRO.map((clave) => `<section class="grupo-filtro">
      <div class="grupo-cabecera">
        <button type="button" class="grupo-titulo" aria-expanded="false" aria-controls="grupo-${clave}" data-abrir="${clave}">
          ${icono('chevron-down')}<span>${T[clave]}</span><span class="grupo-marcadas" id="marcadas-${clave}"></span>
        </button>
        <button type="button" class="quitar" data-quitar="${clave}" hidden>${T.desmarcar}</button>
      </div>
      <div class="plegable" id="grupo-${clave}" inert><div class="plegable-dentro">
        <ul class="opciones">${categoriasDe(clave).map((categoria) => `<li class="opcion"><label>
          <input type="checkbox" data-grupo="${clave}" value="${escapar(categoria)}">
          <span>${escapar(nombreCategoria(categoria))}</span><span class="cuantas"></span></label></li>`).join('')}</ul>
      </div></div>
    </section>`).join('');
}

function pintarFiltros(filtros) {
  if (!$('#contenido-filtros .grupo-filtro')) construirFiltros();
  for (const clave of GRUPOS_FILTRO) {
    // El recuento de cada casilla cuenta lo que saldría al marcarla, con la
    // búsqueda y los demás filtros como están.
    const base = filtrar(filtros, clave);
    const marcadas = filtros[clave];
    for (const casilla of $$(`input[data-grupo="${clave}"]`)) {
      const cuantas = base.filter((r) => r[clave].includes(casilla.value)).length;
      const marcada = marcadas.includes(casilla.value);
      casilla.checked = marcada;
      casilla.disabled = !cuantas && !marcada;
      casilla.closest('.opcion').classList.toggle('vacia', casilla.disabled);
      casilla.closest('label').querySelector('.cuantas').textContent = cuantas;
    }
    $(`#marcadas-${clave}`).textContent = marcadas.length ? `(${marcadas.length})` : '';
    $(`[data-quitar="${clave}"]`).hidden = !marcadas.length;
  }
  const total = filtros.comida.length + filtros.tipo.length;
  const insignia = $('#insignia-filtros');
  insignia.hidden = !total;
  insignia.textContent = total;
}

$('#contenido-filtros').addEventListener('click', (e) => {
  const abrir = e.target.closest('[data-abrir]');
  if (abrir) {
    const clave = abrir.dataset.abrir;
    const plegable = $(`#grupo-${clave}`);
    const abierto = !plegable.classList.contains('abierto');
    plegable.classList.toggle('abierto', abierto);
    plegable.inert = !abierto;
    abrir.setAttribute('aria-expanded', String(abierto));
    return;
  }
  const quitar = e.target.closest('[data-quitar]');
  if (quitar) actualizarLista({ [quitar.dataset.quitar]: [] });
});

$('#contenido-filtros').addEventListener('change', (e) => {
  const casilla = e.target.closest('input[type="checkbox"]');
  if (!casilla) return;
  const grupo = casilla.dataset.grupo;
  const marcadas = $$(`input[data-grupo="${grupo}"]:checked`, $('#contenido-filtros')).map((c) => c.value);
  actualizarLista({ [grupo]: marcadas });
});

/* ---------------- Buscador ---------------- */

const buscador = $('#buscar');
const borrarBusqueda = $('#borrar-busqueda');

// En el móvil no cabe el texto largo de ayuda del buscador.
const pantallaEstrecha = matchMedia('(max-width: 900px)');
function ajustarAyudaBuscador() {
  buscador.placeholder = pantallaEstrecha.matches ? T.buscarCorto : T.buscarLargo;
}
pantallaEstrecha.addEventListener('change', ajustarAyudaBuscador);
ajustarAyudaBuscador();

buscador.addEventListener('input', () => {
  borrarBusqueda.hidden = !buscador.value;
  actualizarLista({ q: buscador.value.trim() });
});
buscador.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    buscador.blur();
  } else if (e.key === 'Escape' && buscador.value) {
    e.stopPropagation();
    buscador.value = '';
    borrarBusqueda.hidden = true;
    actualizarLista({ q: '' });
  }
});
borrarBusqueda.addEventListener('click', () => {
  buscador.value = '';
  borrarBusqueda.hidden = true;
  actualizarLista({ q: '' });
  buscador.focus();
});

/* ---------------- Vista: lista ---------------- */

function enlaceNuevaReceta() {
  const hoy = new Date().toISOString().slice(0, 10);
  const plantilla = `---\ntitulo: Nombre de la receta\ncomida:\n  - Primeros platos\ntipo:\n  - Huevos\ncreada: ${hoy}\nmodificada: ${hoy}\n---\n\n## Ingredientes para 4 personas\n\n- \n- \n\n## Elaboración\n\n1. \n2. \n\n## Comentarios\n\n`;
  const parametros = new URLSearchParams({ filename: 'nombre-de-la-receta.md', value: plantilla });
  return `https://github.com/${REPOSITORIO}/new/${RAMA}/recetas?${parametros}`;
}

function tarjeta(receta) {
  const etiquetas = [
    ...receta.comida.map((c) => `<li class="etiqueta comida">${escapar(nombreCategoria(c))}</li>`),
    ...receta.tipo.map((t) => `<li class="etiqueta">${escapar(nombreCategoria(t))}</li>`),
  ].join('');
  const resumen = receta.resumen
    ? `<p class="resumen">${escapar(receta.resumen)}</p>`
    : `<p class="resumen pendiente">${T.pendiente}</p>`;
  return `<li><a class="tarjeta" href="#/receta/${receta.id}">
    <h2>${escapar(receta.titulo)}</h2>${resumen}
    ${etiquetas ? `<ul class="etiquetas" aria-label="${T.categorias}">${etiquetas}</ul>` : ''}
  </a></li>`;
}

function pintarLista(filtros, { conservarScroll = false, restaurarScroll = false } = {}) {
  const recetas = ordenar(filtrar(filtros), filtros.q);
  estado.ultimaLista = recetas.map((r) => r.id);
  estado.direccionLista = direccionLista(filtros);
  document.title = T.web;

  if (buscador.value.trim() !== filtros.q) buscador.value = filtros.q;
  borrarBusqueda.hidden = !buscador.value;

  const activos = [
    ...filtros.comida.map((c) => ({ grupo: 'comida', valor: c })),
    ...filtros.tipo.map((t) => ({ grupo: 'tipo', valor: t })),
  ];
  const chips = activos.map(({ grupo, valor }) =>
    `<button type="button" class="filtro-activo" data-grupo="${grupo}" data-valor="${escapar(valor)}" aria-label="${escapar(T.quitaFiltro(nombreCategoria(valor)))}">${escapar(nombreCategoria(valor))}${icono('x')}</button>`,
  ).join('');

  const total = estado.datos.recetas.length;
  const cuantas = recetas.length;
  const recuento = T.recuento(cuantas, total);

  const nueva = `<li><a class="tarjeta nueva" href="${enlaceNuevaReceta()}" target="_blank" rel="noopener">
    ${icono('plus')}<span>${T.anadir}</span><small>${T.seAbre} · <span class="enlace-ayuda">${T.comoSeHace}</span></small></a></li>`;

  const cuerpo = cuantas
    ? `<ul class="tarjetas">${recetas.map(tarjeta).join('')}${filtros.q || activos.length ? '' : nueva}</ul>`
    : `<div class="sin-resultados"><p>${T.ninguna(escapar(filtros.q), activos.length > 0)}</p>
       <button type="button" class="boton" data-limpiar>${T.verTodas}</button></div>`;

  $('#contenido').innerHTML = `<section class="lista" aria-label="${T.recetas}">
    <h1 class="visualmente-oculto">${T.web}</h1>
    <div class="lista-cabecera"><p class="recuento" aria-live="polite">${recuento}</p>${chips ? `<div class="filtros-activos">${chips}</div>` : ''}</div>
    ${cuerpo}
  </section>`;

  pintarFiltros(filtros);
  if (restaurarScroll) scrollTo(0, estado.scrollLista);
  else if (!conservarScroll) scrollTo(0, 0);
}

$('#contenido').addEventListener('click', (e) => {
  const chip = e.target.closest('.filtro-activo');
  if (chip) {
    const actual = leerDireccion();
    actualizarLista({ [chip.dataset.grupo]: actual[chip.dataset.grupo].filter((v) => v !== chip.dataset.valor) });
    return;
  }
  if (e.target.closest('[data-limpiar]')) {
    buscador.value = '';
    actualizarLista({ q: '', comida: [], tipo: [] });
    return;
  }
  if (e.target.closest('.enlace-ayuda')) {
    e.preventDefault();
    location.hash = '#/ayuda';
  }
});

/* ---------------- Vista: receta ---------------- */

// Marca los ingredientes (se tachan al tocarlos) y los pasos numerados (se
// marcan como hechos) y, si la receta tiene un único apartado de
// ingredientes, lo pone en una columna lateral en las pantallas anchas.
function prepararCuerpo(cuerpo) {
  const titulos = $$('h2, h3, h4', cuerpo);
  const esIngredientes = (h) => /ingredientes|ingredients|fórmula/i.test(h.textContent);

  for (const titulo of titulos) {
    const nivel = Number(titulo.tagName[1]);
    for (let nodo = titulo.nextElementSibling; nodo; nodo = nodo.nextElementSibling) {
      if (/^H[2-4]$/.test(nodo.tagName) && Number(nodo.tagName[1]) <= nivel) break;
      if (/^H[2-4]$/.test(nodo.tagName)) break;
      if (esIngredientes(titulo) && (nodo.tagName === 'UL' || nodo.tagName === 'OL')) {
        $$(':scope > li', nodo).forEach((li) => li.classList.add('ingrediente', 'marcable'));
      }
    }
  }
  // Toda lista numerada que no sea de ingredientes es una lista de pasos.
  $$(':scope > ol, :scope > * > ol', cuerpo).forEach((ol) => {
    if (ol.closest('li')) return;
    if ($(':scope > li.ingrediente', ol)) return;
    ol.classList.add('pasos');
    const inicio = Number(ol.getAttribute('start') || 1) - 1;
    if (inicio) ol.style.setProperty('--inicio', inicio);
    $$(':scope > li', ol).forEach((li) => li.classList.add('paso', 'marcable'));
  });
  // Cada ingrediente y cada paso lleva una casilla de verdad, oculta a la
  // vista: así se marca también con el teclado y los lectores de pantalla
  // dicen si está hecho. Tocar cualquier parte del elemento la cambia.
  $$('li.marcable', cuerpo).forEach((li) => {
    const casilla = document.createElement('input');
    casilla.type = 'checkbox';
    casilla.className = 'casilla';
    const texto = [...li.childNodes].filter((n) => !/^(OL|UL)$/.test(n.nodeName)).map((n) => n.textContent).join('').trim();
    casilla.setAttribute('aria-label', `${li.classList.contains('paso') ? T.hecho : T.yaLoTengo}: ${texto.slice(0, 90)}`);
    li.prepend(casilla);
  });
  $$('table', cuerpo).forEach((tabla) => {
    const envoltorio = document.createElement('div');
    envoltorio.className = 'tabla-ancha';
    tabla.replaceWith(envoltorio);
    envoltorio.append(tabla);
  });
  $$('a[href^="http"]', cuerpo).forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });

  const deIngredientes = titulos.filter((h) => h.tagName === 'H2' && esIngredientes(h));
  if (deIngredientes.length === 1 && titulos.length > 1) {
    const lateral = document.createElement('aside');
    lateral.className = 'lateral';
    lateral.setAttribute('aria-label', T.ingredientes);
    const principal = document.createElement('div');
    principal.className = 'principal-texto';
    const inicio = deIngredientes[0];
    const delLateral = [inicio];
    for (let nodo = inicio.nextElementSibling; nodo && nodo.tagName !== 'H2'; nodo = nodo.nextElementSibling) delLateral.push(nodo);
    // Lo que va antes de los ingredientes (una presentación) queda encima de
    // las dos columnas; lo que va después, en la columna principal.
    const hijos = [...cuerpo.children];
    const antes = hijos.slice(0, hijos.indexOf(inicio));
    const resto = hijos.filter((n) => !delLateral.includes(n) && !antes.includes(n));
    if (resto.length) {
      if (antes.length) {
        const entradilla = document.createElement('div');
        entradilla.className = 'entradilla';
        entradilla.append(...antes);
        cuerpo.append(entradilla);
      }
      lateral.append(...delLateral);
      principal.append(...resto);
      cuerpo.append(lateral, principal);
      cuerpo.classList.add('con-lateral');
    }
  }
}

function alternarMarca(li, desdeCasilla = false) {
  const casilla = $(':scope > .casilla', li);
  if (!desdeCasilla) casilla.checked = !casilla.checked;
  li.classList.toggle('hecho', casilla.checked);
}

function botonesLetra() {
  const indice = ESCALAS_LETRA.indexOf(Number(localStorage.getItem('mr-letra') || 1));
  const actual = indice === -1 ? 1 : indice;
  return `<div class="grupo-letra" role="group" aria-label="${T.letra}">
    <button type="button" data-letra="-1" data-tip="${T.letraMenos}" aria-label="${T.letraMenos}"${actual === 0 ? ' disabled' : ''}>${icono('a-arrow-down')}</button>
    <button type="button" class="valor-letra" data-letra="0" data-tip="${T.letraNormal}" aria-label="${T.letraValor(Math.round(ESCALAS_LETRA[actual] * 100))}">${Math.round(ESCALAS_LETRA[actual] * 100)} %</button>
    <button type="button" data-letra="1" data-tip="${T.letraMas}" aria-label="${T.letraMas}"${actual === ESCALAS_LETRA.length - 1 ? ' disabled' : ''}>${icono('a-arrow-up')}</button>
  </div>`;
}

function aplicarLetra() {
  const escala = Number(localStorage.getItem('mr-letra') || 1);
  document.documentElement.style.setProperty('--escala', ESCALAS_LETRA.includes(escala) ? escala : 1);
}

function pintarReceta(id) {
  const receta = estado.porId.get(id);
  if (!receta) {
    pintarNoEncontrada();
    return;
  }
  document.title = `${receta.titulo} · ${T.web}`;

  const lista = estado.ultimaLista && estado.ultimaLista.includes(id)
    ? estado.ultimaLista
    : estado.datos.recetas.map((r) => r.id);
  const posicion = lista.indexOf(id);
  const anterior = estado.porId.get(lista[posicion - 1]);
  const siguiente = estado.porId.get(lista[posicion + 1]);

  const etiquetas = [
    ...receta.comida.map((c) => `<li><a class="etiqueta comida" href="${direccionLista({ q: '', comida: [c], tipo: [] })}" data-tip="${escapar(T.verDe(nombreCategoria(c)))}">${escapar(nombreCategoria(c))}</a></li>`),
    ...receta.tipo.map((t) => `<li><a class="etiqueta" href="${direccionLista({ q: '', comida: [], tipo: [t] })}" data-tip="${escapar(T.verDe(nombreCategoria(t)))}">${escapar(nombreCategoria(t))}</a></li>`),
  ].join('');

  const puedePantalla = 'wakeLock' in navigator;
  const editar = `https://github.com/${REPOSITORIO}/edit/${RAMA}/${lengua === 'ca' && !receta.sinTraducir ? 'recetas-ca' : 'recetas'}/${receta.id}.md`;
  const fechas = receta.creada
    ? T.fechas(fechaLegible(receta.creada), receta.modificada && receta.modificada !== receta.creada ? fechaLegible(receta.modificada) : '')
    : '';

  $('#contenido').innerHTML = `<article class="receta">
    <div class="receta-barra">
      <a class="boton" href="${estado.direccionLista}" data-volver data-tip="${T.vuelve}">${icono('arrow-left')}<span class="rotulo">${T.recetas}</span></a>
      <div class="herramientas">
        ${puedePantalla ? `<button type="button" class="boton solo-movil-icono" id="btn-pantalla" aria-pressed="${estado.pantallaEncendida}" data-tip="${T.pantallaTip}">${icono('lightbulb')}<span class="rotulo">${T.pantalla}</span></button>` : ''}
        ${botonesLetra()}
        <button type="button" class="boton solo-movil-icono" data-compartir="copiar" data-tip="${T.copiarTip}">${icono('link')}<span class="rotulo">${T.copiar}</span></button>
        ${navigator.share ? `<button type="button" class="boton solo-movil-icono" data-compartir="enviar" data-tip="${T.enviarTip}">${icono('share-2')}<span class="rotulo">${T.enviar}</span></button>` : ''}
        <button type="button" class="boton solo-movil-icono" data-compartir="imprimir" data-tip="${T.imprimirTip}">${icono('printer')}<span class="rotulo">${T.imprimir}</span></button>
        <a class="boton solo-icono" href="${editar}" target="_blank" rel="noopener" data-tip="${T.editar}" aria-label="${T.editar}">${icono('pencil')}</a>
      </div>
    </div>
    <header class="receta-cabecera">
      <h1>${escapar(receta.titulo)}</h1>
      ${etiquetas ? `<ul class="etiquetas" aria-label="${T.categorias}">${etiquetas}</ul>` : ''}
    </header>
    ${receta.sinTraducir ? `<p class="receta-pie">${T.sinTraducir}</p>` : ''}
    <div class="receta-cuerpo"${receta.sinTraducir ? ' lang="es"' : ''}>${receta.html || `<p class="receta-vacia">${T.sinTexto} <a href="${editar}" target="_blank" rel="noopener">${T.escribela}</a>.</p>`}</div>
    ${fechas ? `<p class="receta-pie">${fechas}</p>` : ''}
    <nav class="navegacion-recetas" aria-label="${T.otras}">
      ${anterior ? `<a class="anterior" href="#/receta/${anterior.id}" rel="prev">${icono('chevron-left')}<span><small>${T.anterior}</small><strong>${escapar(anterior.titulo)}</strong></span></a>` : ''}
      ${siguiente ? `<a class="siguiente" href="#/receta/${siguiente.id}" rel="next"><span><small>${T.siguiente}</small><strong>${escapar(siguiente.titulo)}</strong></span>${icono('chevron-right')}</a>` : ''}
    </nav>
  </article>`;

  prepararCuerpo($('.receta-cuerpo'));
  prepararPorciones(receta, $('.receta-cuerpo'), leerDireccion());
  aplicarLetra();
  scrollTo(0, 0);

  if (!localStorage.getItem('mr-pista') && $('.marcable')) {
    localStorage.setItem('mr-pista', '1');
    setTimeout(() => avisar(T.pista, 4000), 600);
  }
}

function pintarNoEncontrada() {
  document.title = `${T.noEncontradaTitulo} · ${T.web}`;
  $('#contenido').innerHTML = `<section class="pagina"><h1>${T.noEncontrada}</h1>
    <div class="receta-cuerpo"><p>${T.noEncontradaTexto}</p></div></section>`;
}

/* ---------------- Cambiar el número de personas ---------------- */
// Recalcula las cantidades de los ingredientes. Solo se tocan los números de
// los apartados de ingredientes; los pasos conservan los del original y se
// dice en una nota. Si la receta dice para cuántos es (campo «para»), se
// elige el número de personas o de piezas; si no, se multiplica (×½, ×2…).
// Con el campo «segun» («3 solomillos») hay además un segundo selector, por
// piezas del ingrediente principal: al mover uno, el otro se ajusta.

const MULTIPLICADORES = [0.5, 1, 1.5, 2, 2.5, 3, 4];
// Números que no son cantidades: porcentajes, temperaturas, tiempos y algún
// nombre de producto («queso rallado 4 quesos»).
const NO_ES_CANTIDAD = /^\s*(?:%|º|°|d[ií]as?\b|dies\b|hor[ae]s?\b|h\b|minuts?\b|minutos?\b|min\b|segundos?\b|segons?\b|quesos\b|formatges\b)/i;
const ANTES_NO_ES_CANTIDAD = /(?:pot[eè]ncia|programa|tipo|tipus|n[º°])\s*$/i;
const UNIDAD_PESO = /^\s*(?:g|gr|grs|gramos?|grams?|mg|dl|cl|ml)\b/i;
const UNIDAD_GRANDE = /^\s*(?:kg|kilos?|quilos?|l|litros?|litres?)\b/i;
const FRACCIONES = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };

const porciones = { receta: null, cuerpo: null, modo: null, base: 1, valor: 1, guia: 'para' };

function leerNumero(texto) {
  if (FRACCIONES[texto]) return FRACCIONES[texto];
  if (texto.includes('/')) {
    const [a, b] = texto.split('/').map(Number);
    return b ? a / b : a;
  }
  return Number(texto.replace(',', '.'));
}

// Redondea a lo que se puede medir en una cocina: gramos y mililitros de 5 en
// 5 o de 10 en 10; lo demás (huevos, cucharadas), en cuartos.
function formatearCantidad(valor, esPeso) {
  // Kilos y litros: con un decimal por debajo de 10 (0,7 kg), de medio en
  // medio por encima.
  if (esPeso === 'grande') {
    const r = valor >= 10 ? Math.round(valor * 2) / 2 : Math.round(valor * 10) / 10;
    return String(r || 0.1).replace('.', ',');
  }
  if (esPeso) {
    const r = valor >= 1000 ? Math.round(valor / 10) * 10 : valor >= 100 ? Math.round(valor / 5) * 5 : valor >= 10 ? Math.round(valor) : Math.round(valor * 2) / 2;
    return String(r).replace('.', ',');
  }
  const cuartos = Math.max(1, Math.round(valor * 4));
  const entero = Math.floor(cuartos / 4);
  const fraccion = ['', '¼', '½', '¾'][cuartos % 4];
  return entero ? `${entero}${fraccion}` : fraccion;
}

function formatearFactor(factor) {
  return `×${formatearCantidad(factor, false)}`;
}

// Separa cada número de los ingredientes en su propio elemento, para poder
// cambiarlo sin tocar el resto del texto.
function marcarCantidades(li) {
  if (/\bp[eo]r persona\b|\/\s*persona/i.test(li.textContent)) return;
  const textos = [];
  const recorrido = document.createTreeWalker(li, NodeFilter.SHOW_TEXT);
  while (recorrido.nextNode()) textos.push(recorrido.currentNode);
  let alguno = false;
  for (const nodo of textos) {
    const texto = nodo.textContent;
    const patron = /(\d+(?:[.,]\d+)?(?:\/\d+)?|[½¼¾⅓⅔])/g;
    const trozos = document.createDocumentFragment();
    let ultimo = 0;
    let cambiado = false;
    for (let m; (m = patron.exec(texto));) {
      const antes = texto.slice(0, m.index);
      const despues = texto.slice(m.index + m[0].length);
      if (NO_ES_CANTIDAD.test(despues) || ANTES_NO_ES_CANTIDAD.test(antes)) continue;
      trozos.append(texto.slice(ultimo, m.index));
      const cantidad = document.createElement('span');
      cantidad.className = 'cantidad';
      cantidad.dataset.original = m[0];
      cantidad.dataset.valor = leerNumero(m[0]);
      if (UNIDAD_PESO.test(despues)) cantidad.dataset.peso = 'pequeña';
      else if (UNIDAD_GRANDE.test(despues)) cantidad.dataset.peso = 'grande';
      cantidad.textContent = m[0];
      trozos.append(cantidad);
      ultimo = m.index + m[0].length;
      cambiado = true;
    }
    if (cambiado) {
      trozos.append(texto.slice(ultimo));
      nodo.replaceWith(trozos);
      alguno = true;
    }
  }
  // «Medio vaso», «media cucharadita»: se pueden pasar a número.
  // «Una berenjena»: se le añade el multiplicador al final.
  if (!alguno) {
    const primero = [...li.childNodes].find((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    const inicio = primero && primero.textContent.match(/^(\s*)(medio|media|mig|mitja|un|una|uno)\b/i);
    if (inicio) {
      if (/^(?:medi|mig|mitja)/i.test(inicio[2])) {
        const cantidad = document.createElement('span');
        cantidad.className = 'cantidad';
        cantidad.dataset.original = inicio[2];
        cantidad.dataset.valor = '0.5';
        cantidad.textContent = inicio[2];
        primero.textContent = primero.textContent.slice(inicio[0].length);
        li.insertBefore(cantidad, primero);
        li.insertBefore(document.createTextNode(inicio[1]), cantidad);
      } else {
        const marca = document.createElement('span');
        marca.className = 'multiplicado';
        marca.hidden = true;
        const lista = $(':scope > ul, :scope > ol', li);
        if (lista) li.insertBefore(marca, lista); else li.append(marca);
      }
    }
  }
}

// Las menciones al número de personas fuera de los ingredientes («para 3
// personas», «Raciones: 6») cambian también.
function marcarMenciones(cuerpo, base) {
  const unidad = base.unidad.replace(/(es|s)$/i, '');
  const patron = new RegExp(`(^|\\D)(${base.n})(\\s+(?:${unidad}\\w*))`, 'i');
  const recorrido = document.createTreeWalker(cuerpo, NodeFilter.SHOW_TEXT);
  const textos = [];
  while (recorrido.nextNode()) {
    const nodo = recorrido.currentNode;
    if (nodo.parentElement.closest('li.ingrediente, ol.pasos, .cantidad')) continue;
    textos.push(nodo);
  }
  for (const nodo of textos) {
    const texto = nodo.textContent;
    let m = texto.match(patron);
    let posicion = m ? m.index + m[1].length : -1;
    // «Raciones: 6», con «Raciones:» en negrita delante.
    if (!m) {
      const previo = nodo.previousSibling;
      const r = texto.match(/^(\s*)(\d+)\b/);
      if (r && Number(r[2]) === base.n && previo && /raci(?:ón|ones|ó|ons):?\s*$/i.test(previo.textContent)) {
        m = r;
        posicion = r[1].length;
      }
    }
    if (!m || posicion < 0) continue;
    // El número y la palabra que lo sigue van juntos, para que concuerden
    // («1 persona», «4 personas»).
    const original = m[3] ? `${m[2]}${m[3]}` : m[2];
    const cantidad = document.createElement('span');
    cantidad.className = 'cantidad mencion';
    if (m[3]) cantidad.dataset.palabra = '1';
    cantidad.dataset.valor = String(base.n);
    cantidad.dataset.original = original;
    cantidad.textContent = original;
    const resto = nodo.splitText(posicion);
    resto.textContent = resto.textContent.slice(original.length);
    nodo.after(cantidad);
  }
}

// «4 personas», «1 persona». En catalán, casi todas las unidades son femeninas
// en -es; las que no siguen la regla se escriben aquí.
const SINGULARES = { raciones: 'ración', racions: 'ració', entrepans: 'entrepà' };
function nombreUnidad(unidad, n) {
  const catalan = lengua === 'ca' && !porciones.receta?.sinTraducir;
  const plural = Object.keys(SINGULARES).find((u) => SINGULARES[u] === unidad)
    || (/s$/.test(unidad) ? unidad : catalan ? unidad.replace(/a$/, 'e') + 's' : `${unidad}s`);
  if (n !== 1) return plural;
  return SINGULARES[plural] || (catalan ? plural.replace(/es$/, 'a').replace(/s$/, '') : plural.replace(/s$/, ''));
}

function prepararPorciones(receta, cuerpo, direccion) {
  $$('li.ingrediente', cuerpo).forEach(marcarCantidades);
  const hayCantidades = $('.cantidad, .multiplicado', cuerpo);
  if (!hayCantidades) return;
  if (receta.para) marcarMenciones(cuerpo, receta.para);

  porciones.receta = receta;
  porciones.cuerpo = cuerpo;
  porciones.modo = receta.para ? 'para' : 'por';
  porciones.base = receta.para ? receta.para.n : 1;
  porciones.guia = 'para';
  porciones.valor = receta.para ? (direccion.para || receta.para.n) : (MULTIPLICADORES.includes(direccion.por) ? direccion.por : 1);
  if (receta.para && receta.segun && direccion.segun) {
    porciones.guia = 'segun';
    porciones.valor = direccion.segun;
  }

  const control = document.createElement('div');
  control.className = 'porciones';
  control.innerHTML = `<div class="porciones-fila">
      <span class="porciones-rotulo">${receta.para ? T.cantidadesPara : T.cantidades}</span>
      <div class="grupo-letra grupo-porciones" role="group" aria-label="${receta.para ? T.numeroPersonas : T.multiplicar}">
        <button type="button" data-porciones="-1"></button>
        ${seEscribeCantidad()
    ? `<button type="button" class="valor-letra porciones-valor" data-escribir-porciones data-tip="${T.escribirTip}"></button>`
    : `<button type="button" class="valor-letra porciones-valor" data-porciones="0" data-tip="${T.cantidadesNormal}"></button>`}
        <button type="button" data-porciones="1"></button>
      </div>
      ${receta.para && receta.segun ? `<div class="porciones-segun">
        <span class="porciones-rotulo">${T.cantidadesCon}</span>
        <div class="grupo-letra grupo-porciones" data-guia="segun" role="group" aria-label="${T.cuantas(escapar(nombreUnidad(receta.segun.unidad, 2)))}">
          <button type="button" data-porciones="-1"></button>
          <button type="button" class="valor-letra porciones-valor" data-escribir-porciones data-tip="${T.escribirTip}"></button>
          <button type="button" data-porciones="1"></button>
        </div>
      </div>` : ''}
    </div>
    <p class="porciones-nota" aria-live="polite" hidden></p>`;

  // Junto a los ingredientes: bajo su título si hay un solo apartado; si no,
  // al principio de la receta.
  const titulos = $$('h2, h3, h4', cuerpo).filter((h) => /ingredientes|ingredients|fórmula/i.test(h.textContent));
  if (titulos.length === 1) {
    titulos[0].after(control);
    // Si el título ya dice para cuántos es, el rótulo lo repetiría.
    if ($('.mencion', titulos[0])) $('.porciones-rotulo', control).remove();
  } else {
    const entradilla = $(':scope > .entradilla', cuerpo);
    if (entradilla) entradilla.after(control); else cuerpo.prepend(control);
  }
  actualizarPorciones();
}

function pasoPorciones(guia) {
  const { n } = porciones.receta[guia];
  return n >= 12 ? Math.round(n / 4) : 1;
}

function factorPorciones() {
  const { receta, modo, guia, valor } = porciones;
  return modo === 'para' ? valor / receta[guia].n : valor;
}

// Valor de un selector: exacto en el que se ha movido; en el otro, el que
// sale de la proporción (puede tener decimales).
function valorGuia(guia) {
  return guia === porciones.guia ? porciones.valor : factorPorciones() * porciones.receta[guia].n;
}

// Las personas van enteras; las piezas, en cuartos, como en los ingredientes.
function textoGuia(guia) {
  const { unidad } = porciones.receta[guia];
  const valor = valorGuia(guia);
  if (guia === 'para') {
    const n = Math.max(1, Math.round(valor));
    return `${n} ${nombreUnidad(unidad, n)}`;
  }
  const texto = formatearCantidad(valor, false);
  return `${texto} ${nombreUnidad(unidad, texto === '1' ? 1 : 2)}`;
}

function guiaDe(elemento) {
  return elemento.closest('[data-guia]')?.dataset.guia || 'para';
}

// Si la receta dice para cuántos es, en el centro se puede escribir el número
// exacto; al multiplicar (×2), el centro vuelve a la cantidad original.
function seEscribeCantidad() {
  return porciones.modo === 'para';
}

const MAXIMO_PORCIONES = 999;

function escribirPorciones(centro) {
  const guia = guiaDe(centro);
  const campo = document.createElement('input');
  campo.type = 'text';
  campo.inputMode = 'numeric';
  campo.enterKeyHint = 'done';
  campo.autocomplete = 'off';
  campo.maxLength = String(MAXIMO_PORCIONES).length;
  campo.className = 'porciones-campo';
  campo.value = Math.max(1, Math.round(valorGuia(guia)));
  const inicial = campo.value;
  campo.setAttribute('aria-label', T.cuantas(nombreUnidad(porciones.receta[guia].unidad, 2)));
  ocultarGlobo();
  centro.hidden = true;
  centro.before(campo);
  campo.focus();
  campo.select();

  let cerrado = false;
  const cerrar = (guardar, devolverFoco) => {
    if (cerrado) return;
    cerrado = true;
    const n = Number(campo.value);
    campo.remove();
    centro.hidden = false;
    // Vacío, cero o sin cambios: se queda como estaba.
    if (guardar && n >= 1 && campo.value !== inicial && centro.isConnected) {
      porciones.guia = guia;
      porciones.valor = n;
      actualizarPorciones();
    }
    if (devolverFoco) centro.focus();
  };
  campo.addEventListener('input', () => { campo.value = campo.value.replace(/\D/g, ''); });
  campo.addEventListener('blur', () => cerrar(true, false));
  campo.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    cerrar(e.key === 'Enter', true);
  });
}

function actualizarPorciones() {
  const { receta, cuerpo, modo, base, valor, guia } = porciones;
  const factor = factorPorciones();
  const control = $('.porciones', cuerpo);
  if (!control) return;

  for (const cantidad of $$('.cantidad', cuerpo)) {
    if (factor === 1) {
      cantidad.textContent = cantidad.dataset.original;
    } else if (cantidad.classList.contains('mencion')) {
      cantidad.textContent = cantidad.dataset.palabra ? textoGuia('para') : String(Math.max(1, Math.round(valorGuia('para'))));
    } else {
      cantidad.textContent = formatearCantidad(Number(cantidad.dataset.valor) * factor, cantidad.dataset.peso || false);
    }
    cantidad.classList.toggle('cambiada', factor !== 1);
  }
  for (const marca of $$('.multiplicado', cuerpo)) {
    marca.hidden = factor === 1;
    marca.textContent = formatearFactor(factor);
  }

  for (const grupo of $$('.grupo-porciones', control)) pintarSelector(grupo, factor);

  const nota = $('.porciones-nota', control);
  nota.hidden = factor === 1;
  nota.textContent = modo === 'para'
    ? T.notaPara(`${base} ${nombreUnidad(receta.para.unidad, base)}`)
    : T.notaPor;
  // Donde el centro sirve para escribir, volver al original va aparte.
  if (seEscribeCantidad() && factor !== 1) {
    nota.insertAdjacentHTML('beforeend', ` <button type="button" class="porciones-original" data-porciones="0">${T.volver}</button>`);
  }

  // El valor elegido va en la dirección: se conserva al recargar y al compartir.
  const direccion = `#/receta/${receta.id}${factor === 1 ? '' : modo === 'para' ? `?${guia}=${valor}` : `?por=${valor}`}`;
  if (location.hash !== direccion) history.replaceState(null, '', direccion);
}

function pintarSelector(grupo, factor) {
  const { receta, modo, valor } = porciones;
  const [menos, centro, mas] = $$('button', grupo);
  if (modo === 'para') {
    const guia = guiaDe(grupo);
    const { unidad } = receta[guia];
    centro.textContent = textoGuia(guia);
    menos.disabled = siguientePorcion(guia, -1) < 1;
    menos.setAttribute('aria-label', T.menos(nombreUnidad(unidad, 2)));
    mas.setAttribute('aria-label', T.mas(nombreUnidad(unidad, 2)));
    menos.dataset.tip = menos.getAttribute('aria-label');
    mas.dataset.tip = mas.getAttribute('aria-label');
  } else {
    centro.textContent = formatearFactor(valor);
    const i = MULTIPLICADORES.indexOf(valor);
    menos.disabled = i <= 0;
    mas.disabled = i >= MULTIPLICADORES.length - 1;
    menos.setAttribute('aria-label', T.menos(T.cantidad));
    mas.setAttribute('aria-label', T.mas(T.cantidad));
    menos.dataset.tip = T.menos(T.cantidad);
    mas.dataset.tip = T.mas(T.cantidad);
  }
  menos.innerHTML = '−';
  mas.innerHTML = '+';
  if (seEscribeCantidad()) {
    centro.setAttribute('aria-label', T.escribirCantidad(centro.textContent));
  } else {
    centro.disabled = factor === 1;
    centro.setAttribute('aria-label', factor === 1 ? centro.textContent : T.volverOriginal(centro.textContent));
  }
}

// Las personas parten del número que se ve; las piezas con fracción (1¾) van
// al entero siguiente o al anterior.
function siguientePorcion(guia, paso) {
  const valor = guia === 'para' ? Math.max(1, Math.round(valorGuia(guia))) : Math.round(valorGuia(guia) * 4) / 4;
  if (!Number.isInteger(valor)) return paso > 0 ? Math.ceil(valor) : Math.floor(valor);
  return valor + paso * pasoPorciones(guia);
}

function cambiarPorciones(paso, guia) {
  if (paso === 0) {
    porciones.guia = 'para';
    porciones.valor = porciones.modo === 'para' ? porciones.base : 1;
  } else if (porciones.modo === 'para') {
    const valor = Math.max(1, siguientePorcion(guia, paso));
    porciones.guia = guia;
    porciones.valor = valor;
  } else {
    const i = MULTIPLICADORES.indexOf(porciones.valor);
    porciones.valor = MULTIPLICADORES[Math.min(MULTIPLICADORES.length - 1, Math.max(0, i + paso))];
  }
  actualizarPorciones();
}

/* ---------------- Acciones de la receta ---------------- */

async function encenderPantalla(encender) {
  estado.pantallaEncendida = encender;
  const boton = $('#btn-pantalla');
  if (encender) {
    try {
      estado.bloqueoPantalla = await navigator.wakeLock.request('screen');
      estado.bloqueoPantalla.addEventListener('release', () => { estado.bloqueoPantalla = null; });
      if (boton) avisar(T.pantallaSi);
    } catch {
      estado.pantallaEncendida = false;
      avisar(T.pantallaNo);
    }
  } else {
    await estado.bloqueoPantalla?.release();
    estado.bloqueoPantalla = null;
  }
  if (boton) boton.setAttribute('aria-pressed', String(estado.pantallaEncendida));
}

// El navegador suelta el bloqueo al cambiar de pestaña: se recupera al volver.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && estado.pantallaEncendida && !estado.bloqueoPantalla && $('#btn-pantalla')) {
    encenderPantalla(true);
  }
});

$('#contenido').addEventListener('click', async (e) => {
  const marcable = e.target.closest('li.marcable');
  if (marcable && !e.target.closest('a')) {
    // Un clic en la casilla ya la cambia por sí mismo.
    alternarMarca(marcable, e.target.classList.contains('casilla'));
    return;
  }
  if (e.target.closest('#btn-pantalla')) {
    encenderPantalla(!estado.pantallaEncendida);
    return;
  }
  const centroPorciones = e.target.closest('[data-escribir-porciones]');
  if (centroPorciones) {
    escribirPorciones(centroPorciones);
    return;
  }
  const botonPorciones = e.target.closest('[data-porciones]');
  if (botonPorciones) {
    const volver = botonPorciones.classList.contains('porciones-original');
    cambiarPorciones(Number(botonPorciones.dataset.porciones), guiaDe(botonPorciones));
    // Ese botón desaparece al pulsarlo: el foco pasa al selector.
    if (volver) $('.porciones-valor')?.focus({ preventScroll: true });
    return;
  }
  const letra = e.target.closest('[data-letra]');
  if (letra) {
    const paso = Number(letra.dataset.letra);
    const actual = Math.max(0, ESCALAS_LETRA.indexOf(Number(localStorage.getItem('mr-letra') || 1)));
    const nuevo = paso === 0 ? 1 : Math.min(ESCALAS_LETRA.length - 1, Math.max(0, actual + paso));
    localStorage.setItem('mr-letra', String(paso === 0 ? 1 : ESCALAS_LETRA[nuevo]));
    $('.grupo-letra').outerHTML = botonesLetra();
    aplicarLetra();
    return;
  }
  const accion = e.target.closest('[data-compartir]')?.dataset.compartir;
  if (accion) {
    const titulo = $('.receta-cabecera h1')?.textContent || T.web;
    // El enlace va sin la lengua: cada cual lo abre en la suya (ADR 8).
    const enlace = location.href;
    if (accion === 'enviar') {
      try { await navigator.share({ title: titulo, url: enlace }); } catch { /* cancelado */ }
    } else if (accion === 'copiar') {
      try {
        await navigator.clipboard.writeText(enlace);
        avisar(T.copiado);
      } catch {
        avisar(T.noCopiado);
      }
    } else if (accion === 'imprimir') {
      print();
    }
  }
});

// Con el teclado, la barra espaciadora cambia la casilla y se avisa aquí.
$('#contenido').addEventListener('change', (e) => {
  if (e.target.classList?.contains('casilla')) {
    e.target.closest('li.marcable').classList.toggle('hecho', e.target.checked);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (menuLateral.classList.contains('abierto')) abrirMenuMovil(false);
    if (botonFiltros.getAttribute('aria-expanded') === 'true') abrirPanel(false);
  }
  // Flechas del teclado: receta anterior y siguiente.
  if (leerDireccion().ruta.startsWith('/receta/') && !e.target.closest('input, textarea, [contenteditable]') && !e.altKey && !e.ctrlKey && !e.metaKey) {
    if (e.key === 'ArrowLeft') $('.navegacion-recetas .anterior')?.click();
    if (e.key === 'ArrowRight') $('.navegacion-recetas .siguiente')?.click();
  }
});

/* ---------------- Vista: páginas ---------------- */

function pintarPagina(clave) {
  const pagina = estado.datos.paginas[clave];
  if (!pagina) {
    pintarNoEncontrada();
    return;
  }
  document.title = `${pagina.titulo} · ${T.web}`;
  $('#contenido').innerHTML = `<section class="pagina">
    <div class="receta-barra"><a class="boton" href="${estado.direccionLista}" data-tip="${T.vuelve}">${icono('arrow-left')}<span class="rotulo">${T.recetas}</span></a></div>
    <h1>${escapar(pagina.titulo)}</h1>
    <div class="receta-cuerpo">${pagina.html}</div>
  </section>`;
  $$('.receta-cuerpo a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  scrollTo(0, 0);
}

/* ---------------- Menú lateral de categorías ---------------- */
// Como el índice de la web antigua: las categorías de comida y de tipo, con
// su icono y su número de recetas; cada una se despliega para ver sus recetas.
// En pantallas anchas está siempre a la izquierda; en el móvil sale desde la
// izquierda con el botón de menú.

const menuLateral = $('#menu-lateral');
const velo = $('#velo');
const botonMenu = $('#btn-menu');
const pantallaAncha = matchMedia('(min-width: 1000px)');
const ramasAbiertas = new Set(JSON.parse(sessionStorage.getItem('mr-ramas') || '[]'));

function construirMenu() {
  const iconos = estado.datos.categorias.iconos || {};
  let contador = 0;
  const rama = (clave, categoria) => {
    const recetas = estado.datos.recetas.filter((r) => r[clave].includes(categoria));
    const id = `rama-${++contador}`;
    const llave = `${clave}:${categoria}`;
    const abierta = ramasAbiertas.has(llave);
    const destino = direccionLista({ q: '', comida: clave === 'comida' ? [categoria] : [], tipo: clave === 'tipo' ? [categoria] : [] });
    return `<li class="rama" data-llave="${escapar(llave)}">
      <div class="rama-fila">
        <button type="button" class="rama-abrir" aria-expanded="${abierta}" aria-controls="${id}" aria-label="${escapar(T.muestraDe(nombreCategoria(categoria), abierta))}" data-tip="${T.muestra(abierta)}">${icono('chevron-right')}</button>
        <a class="rama-nombre" href="${destino}">${icono(iconos[categoria] || 'utensils')}<span>${escapar(nombreCategoria(categoria))}</span><span class="cuantas">${recetas.length}</span></a>
      </div>
      <div class="plegable${abierta ? ' abierto' : ''}" id="${id}"${abierta ? '' : ' inert'}><div class="plegable-dentro">
        <ul class="hojas">${recetas.map((r) => `<li><a href="#/receta/${r.id}" data-receta="${r.id}">${escapar(r.titulo)}</a></li>`).join('')}</ul>
      </div></div>
    </li>`;
  };
  const grupo = (clave, titulo) => `<section class="menu-grupo">
      <h2>${titulo}</h2>
      <ul class="arbol">${categoriasDe(clave).map((c) => rama(clave, c)).join('')}</ul>
    </section>`;
  menuLateral.innerHTML = `<div class="menu-movil-cabecera">
      <a class="marca" href="#/"><span class="marca-icono"><svg class="icono"><use href="#i-cooking-pot"/></svg></span><span>${T.web}</span></a>
      <button type="button" class="boton-mini" data-cerrar-menu aria-label="${T.cierraMenu}">${icono('x')}</button>
    </div>
    <div class="lenguas" role="group" aria-label="${T.lengua}">
      <button type="button" data-lengua="es" lang="es" aria-pressed="${lengua === 'es'}">Castellano</button>
      <button type="button" data-lengua="ca" lang="ca" aria-pressed="${lengua === 'ca'}">Català</button>
    </div>
    <a class="menu-todas" href="#/">${icono('utensils')}<span>${T.todas}</span><span class="cuantas">${estado.datos.recetas.length}</span></a>
    ${grupo('comida', T.comida)}
    ${grupo('tipo', T.tipo)}`;
}

// Señala en el menú lo que se está viendo: la categoría de la lista o la receta.
function actualizarMenu(direccion) {
  $$('[aria-current]', menuLateral).forEach((e) => e.removeAttribute('aria-current'));
  if (direccion.ruta === '/') {
    const { q, comida, tipo } = direccion;
    if (!q && !comida.length && !tipo.length) $('.menu-todas', menuLateral)?.setAttribute('aria-current', 'page');
    else if (!q && comida.length + tipo.length === 1) {
      const llave = comida.length ? `comida:${comida[0]}` : `tipo:${tipo[0]}`;
      $$('.rama', menuLateral).find((r) => r.dataset.llave === llave)?.querySelector('.rama-nombre').setAttribute('aria-current', 'page');
    }
  } else if (direccion.ruta.startsWith('/receta/')) {
    const id = decodeURIComponent(direccion.ruta.slice('/receta/'.length));
    $$(`[data-receta="${CSS.escape(id)}"]`, menuLateral).forEach((a) => a.setAttribute('aria-current', 'page'));
  }
}

function abrirMenuMovil(abrir) {
  if (pantallaAncha.matches) return;
  menuLateral.classList.toggle('abierto', abrir);
  menuLateral.inert = !abrir;
  velo.hidden = !abrir;
  botonMenu.setAttribute('aria-expanded', String(abrir));
  document.body.classList.toggle('sin-desplazar', abrir);
  if (abrir) ($('[aria-current]', menuLateral) || $('a', menuLateral))?.focus({ preventScroll: true });
  else if (menuLateral.contains(document.activeElement)) botonMenu.focus();
}

// En pantalla ancha el menú está siempre; en el móvil, oculto hasta abrirlo.
function ajustarMenuAPantalla() {
  menuLateral.classList.remove('abierto');
  velo.hidden = true;
  document.body.classList.remove('sin-desplazar');
  botonMenu.setAttribute('aria-expanded', 'false');
  menuLateral.inert = !pantallaAncha.matches;
}
pantallaAncha.addEventListener('change', ajustarMenuAPantalla);
ajustarMenuAPantalla();

botonMenu.addEventListener('click', () => abrirMenuMovil(!menuLateral.classList.contains('abierto')));
velo.addEventListener('click', () => abrirMenuMovil(false));

menuLateral.addEventListener('click', (e) => {
  const botonLengua = e.target.closest('[data-lengua]');
  if (botonLengua) {
    localStorage.setItem('mr-lengua', botonLengua.dataset.lengua);
    sessionStorage.removeItem('mr-lengua-enlace');
    if (botonLengua.dataset.lengua !== lengua) cambiarLengua(botonLengua.dataset.lengua);
    return;
  }
  const abrir = e.target.closest('.rama-abrir');
  if (abrir) {
    const rama = abrir.closest('.rama');
    const plegable = $(`#${abrir.getAttribute('aria-controls')}`);
    const abierta = !plegable.classList.contains('abierto');
    plegable.classList.toggle('abierto', abierta);
    plegable.inert = !abierta;
    abrir.setAttribute('aria-expanded', String(abierta));
    const nombre = rama.dataset.llave.split(':').slice(1).join(':');
    abrir.setAttribute('aria-label', T.muestraDe(nombreCategoria(nombre), abierta));
    abrir.dataset.tip = T.muestra(abierta);
    if (abierta) ramasAbiertas.add(rama.dataset.llave); else ramasAbiertas.delete(rama.dataset.llave);
    sessionStorage.setItem('mr-ramas', JSON.stringify([...ramasAbiertas]));
    return;
  }
  if (e.target.closest('[data-cerrar-menu]')) {
    abrirMenuMovil(false);
    return;
  }
  // Al elegir algo en el móvil, el menú se cierra.
  if (e.target.closest('a')) abrirMenuMovil(false);
});

/* ---------------- Enrutado ---------------- */

let rutaAnterior = null;

function pintar() {
  const direccion = leerDireccion();
  if (direccion.lengua) {
    // La lengua de un enlace se aplica y se quita de la dirección.
    const [ruta, consulta] = location.hash.split('?');
    const parametros = new URLSearchParams(consulta);
    parametros.delete('lengua');
    history.replaceState(null, '', parametros.size ? `${ruta}?${parametros}` : ruta);
    if (TEXTOS[direccion.lengua] && direccion.lengua !== lengua) {
      sessionStorage.setItem('mr-lengua-enlace', direccion.lengua);
      aplicarLengua(direccion.lengua);
    }
  }
  const { ruta } = direccion;
  // Al salir de una receta se suelta la pantalla encendida.
  if (!ruta.startsWith('/receta/') && estado.bloqueoPantalla) {
    estado.bloqueoPantalla.release();
    estado.bloqueoPantalla = null;
  }
  if (rutaAnterior === '/' && ruta !== '/') estado.scrollLista = scrollY;
  const volviendoALista = ruta === '/' && rutaAnterior !== null && rutaAnterior !== '/';

  conTransicion(() => {
    if (ruta === '/') {
      pintarLista(direccion, { restaurarScroll: volviendoALista });
    } else {
      abrirPanel(false);
      if (ruta.startsWith('/receta/')) pintarReceta(decodeURIComponent(ruta.slice('/receta/'.length)));
      else pintarPagina(ruta.slice(1));
    }
    $$('.acciones a.boton').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${ruta}`));
    actualizarMenu(direccion);
  });
  rutaAnterior = ruta;
}

addEventListener('hashchange', pintar);

/* ---------------- Cambio de lengua ---------------- */

// Pone los textos fijos, las recetas y el menú en una lengua. La vista la
// pinta después quien llama.
function aplicarLengua(nueva) {
  lengua = nueva;
  T = TEXTOS[lengua];
  document.documentElement.lang = lengua;
  $$('[data-t]').forEach((e) => { e.textContent = T[e.dataset.t]; });
  $$('[data-t-tip]').forEach((e) => { e.dataset.tip = T[e.dataset.tTip]; });
  $$('[data-t-rotulo]').forEach((e) => e.setAttribute('aria-label', T[e.dataset.tRotulo]));
  aplicarTema(document.documentElement.dataset.tema);
  ajustarAyudaBuscador();
  if (!estado.original) return;

  const { recetas, paginas, paginasCa } = estado.original;
  estado.datos = {
    ...estado.original,
    // Lo que no está traducido se ve en castellano.
    recetas: recetas.map((r) => (lengua === 'es' ? r : { ...r, ...r.ca, sinTraducir: !r.ca })),
    paginas: lengua === 'es' ? paginas : { ...paginas, ...paginasCa },
  };
  estado.porId.clear();
  for (const receta of estado.datos.recetas) {
    receta._titulo = normalizar(receta.titulo);
    estado.porId.set(receta.id, receta);
  }
  if (lengua !== 'es') estado.datos.recetas.sort((a, b) => a._titulo.localeCompare(b._titulo));
  estado.ultimaLista = null;
  $('#contenido-filtros').innerHTML = '';
  construirMenu();
}

// Cambia la lengua sin salir de donde se está: se conservan la posición, lo
// tachado, el número de personas y los filtros.
function cambiarLengua(nueva) {
  const alto = scrollY;
  const marcadas = $$('.receta-cuerpo .casilla').map((c) => c.checked);
  aplicarLengua(nueva);
  const direccion = leerDireccion();
  const { ruta } = direccion;
  if (ruta === '/') {
    pintarLista(direccion, { conservarScroll: true });
  } else if (ruta.startsWith('/receta/')) {
    pintarReceta(decodeURIComponent(ruta.slice('/receta/'.length)));
    const casillas = $$('.receta-cuerpo .casilla');
    if (casillas.length === marcadas.length) {
      casillas.forEach((c, i) => { if (marcadas[i]) alternarMarca(c.closest('li')); });
    }
  } else {
    pintarPagina(ruta.slice(1));
  }
  actualizarMenu(direccion);
  scrollTo(0, alto);
  $(`[data-lengua="${lengua}"]`, menuLateral).focus({ preventScroll: true });
}

/* ---------------- Arranque ---------------- */

async function arrancar() {
  aplicarLengua(lengua);
  try {
    const respuesta = await fetch('datos/recetas.json', { cache: 'no-cache' });
    if (!respuesta.ok) throw new Error(respuesta.status);
    estado.original = await respuesta.json();
  } catch {
    $('#contenido').innerHTML = `<div class="sin-resultados"><p>${T.sinCarga}</p></div>`;
    return;
  }
  // Se busca en las dos lenguas a la vez, se vea la que se vea.
  const enCatalan = (c) => estado.original.categorias.ca?.[c] || '';
  for (const r of estado.original.recetas) {
    const categorias = [...r.comida, ...r.tipo];
    r._busqueda = normalizar([r.titulo, ...categorias, r.texto, r.ca?.titulo, ...categorias.map(enCatalan), r.ca?.texto].join(' '));
  }
  aplicarLengua(lengua);
  pintar();
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js');
}

arrancar();
