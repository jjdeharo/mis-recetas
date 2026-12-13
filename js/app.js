// SPDX-License-Identifier: AGPL-3.0-or-later
// Mis recetas · programa de la página.
//
// Lee datos/recetas.json (lo genera herramientas/construir.py a partir de los
// archivos Markdown de recetas/) y pinta tres clases de vista según la
// dirección:
//   #/               lista de recetas, con búsqueda y filtros en la dirección
//                    (#/?q=huevos&comida=Postres&tipo=Pan|Cocas)
//   #/receta/<id>    una receta
//   #/<página>       cantidades, ayuda, créditos o privacidad
// No guarda nada fuera del dispositivo ni se comunica con ningún servicio.

const REPOSITORIO = 'jjdeharo/mis-recetas';
const RAMA = 'main';
const ESCALAS_LETRA = [0.9, 1, 1.15, 1.3, 1.5, 1.75];

const $ = (selector, dentro = document) => dentro.querySelector(selector);
const $$ = (selector, dentro = document) => [...dentro.querySelectorAll(selector)];

const estado = {
  datos: null,
  porId: new Map(),
  // Última lista que se ha visto, para «Anterior» y «Siguiente» y para volver.
  ultimaLista: null,
  direccionLista: '#/',
  scrollLista: 0,
  pantallaEncendida: false,
  bloqueoPantalla: null,
};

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
  boton.dataset.tip = `Cambia a tema ${otro}`;
  boton.setAttribute('aria-label', `Cambia a tema ${otro}`);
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
  botonFiltros.dataset.tip = abrir ? 'Oculta los filtros' : 'Filtra por comida y tipo';
}

botonFiltros.addEventListener('click', () => {
  const abrir = botonFiltros.getAttribute('aria-expanded') !== 'true';
  if (abrir && leerDireccion().ruta !== '/') location.hash = estado.direccionLista;
  abrirPanel(abrir);
});

const GRUPOS_FILTRO = [
  { clave: 'comida', titulo: 'Comida' },
  { clave: 'tipo', titulo: 'Tipo de plato' },
];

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
  $('#contenido-filtros').innerHTML = GRUPOS_FILTRO.map(({ clave, titulo }) => `<section class="grupo-filtro">
      <div class="grupo-cabecera">
        <button type="button" class="grupo-titulo" aria-expanded="false" aria-controls="grupo-${clave}" data-abrir="${clave}">
          ${icono('chevron-down')}<span>${titulo}</span><span class="grupo-marcadas" id="marcadas-${clave}"></span>
        </button>
        <button type="button" class="quitar" data-quitar="${clave}" hidden>Desmarcar todo</button>
      </div>
      <div class="plegable" id="grupo-${clave}" inert><div class="plegable-dentro">
        <ul class="opciones">${categoriasDe(clave).map((categoria) => `<li class="opcion"><label>
          <input type="checkbox" data-grupo="${clave}" value="${escapar(categoria)}">
          <span>${escapar(categoria)}</span><span class="cuantas"></span></label></li>`).join('')}</ul>
      </div></div>
    </section>`).join('');
}

function pintarFiltros(filtros) {
  if (!$('#contenido-filtros .grupo-filtro')) construirFiltros();
  for (const { clave } of GRUPOS_FILTRO) {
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
const pantallaEstrecha = matchMedia('(max-width: 520px)');
function ajustarAyudaBuscador() {
  buscador.placeholder = pantallaEstrecha.matches ? 'Buscar…' : 'Buscar receta o ingrediente';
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
    ...receta.comida.map((c) => `<li class="etiqueta comida">${escapar(c)}</li>`),
    ...receta.tipo.map((t) => `<li class="etiqueta">${escapar(t)}</li>`),
  ].join('');
  const resumen = receta.resumen
    ? `<p class="resumen">${escapar(receta.resumen)}</p>`
    : '<p class="resumen pendiente">Pendiente de escribir</p>';
  return `<li><a class="tarjeta" href="#/receta/${receta.id}">
    <h2>${escapar(receta.titulo)}</h2>${resumen}
    ${etiquetas ? `<ul class="etiquetas" aria-label="Categorías">${etiquetas}</ul>` : ''}
  </a></li>`;
}

function pintarLista(filtros, { conservarScroll = false, restaurarScroll = false } = {}) {
  const recetas = ordenar(filtrar(filtros), filtros.q);
  estado.ultimaLista = recetas.map((r) => r.id);
  estado.direccionLista = direccionLista(filtros);
  document.title = 'Mis recetas';

  if (buscador.value.trim() !== filtros.q) buscador.value = filtros.q;
  borrarBusqueda.hidden = !buscador.value;

  const activos = [
    ...filtros.comida.map((c) => ({ grupo: 'comida', valor: c })),
    ...filtros.tipo.map((t) => ({ grupo: 'tipo', valor: t })),
  ];
  const chips = activos.map(({ grupo, valor }) =>
    `<button type="button" class="filtro-activo" data-grupo="${grupo}" data-valor="${escapar(valor)}" aria-label="Quitar el filtro ${escapar(valor)}">${escapar(valor)}${icono('x')}</button>`,
  ).join('');

  const total = estado.datos.recetas.length;
  const cuantas = recetas.length;
  const recuento = cuantas === total
    ? `<strong>${total}</strong> recetas`
    : `<strong>${cuantas}</strong> de ${total} recetas`;

  const nueva = `<li><a class="tarjeta nueva" href="${enlaceNuevaReceta()}" target="_blank" rel="noopener">
    ${icono('plus')}<span>Añadir receta</span><small>Se abre en GitHub · <span class="enlace-ayuda">cómo se hace</span></small></a></li>`;

  const cuerpo = cuantas
    ? `<ul class="tarjetas">${recetas.map(tarjeta).join('')}${filtros.q || activos.length ? '' : nueva}</ul>`
    : `<div class="sin-resultados"><p>No hay ninguna receta con ${filtros.q ? `«${escapar(filtros.q)}»` : 'estos filtros'}${filtros.q && activos.length ? ' y estos filtros' : ''}.</p>
       <button type="button" class="boton" data-limpiar>Ver todas las recetas</button></div>`;

  $('#contenido').innerHTML = `<section class="lista" aria-label="Recetas">
    <h1 class="visualmente-oculto">Mis recetas</h1>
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
  const esIngredientes = (h) => /ingredientes|fórmula/i.test(h.textContent);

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
    casilla.setAttribute('aria-label', `${li.classList.contains('paso') ? 'Hecho' : 'Ya lo tengo'}: ${texto.slice(0, 90)}`);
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
    lateral.setAttribute('aria-label', 'Ingredientes');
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
  return `<div class="grupo-letra" role="group" aria-label="Tamaño de la letra">
    <button type="button" data-letra="-1" data-tip="Letra más pequeña" aria-label="Letra más pequeña"${actual === 0 ? ' disabled' : ''}>${icono('a-arrow-down')}</button>
    <button type="button" class="valor-letra" data-letra="0" data-tip="Vuelve al tamaño normal" aria-label="Tamaño de la letra: ${Math.round(ESCALAS_LETRA[actual] * 100)} %. Pulsa para volver al normal">${Math.round(ESCALAS_LETRA[actual] * 100)} %</button>
    <button type="button" data-letra="1" data-tip="Letra más grande" aria-label="Letra más grande"${actual === ESCALAS_LETRA.length - 1 ? ' disabled' : ''}>${icono('a-arrow-up')}</button>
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
  document.title = `${receta.titulo} · Mis recetas`;

  const lista = estado.ultimaLista && estado.ultimaLista.includes(id)
    ? estado.ultimaLista
    : estado.datos.recetas.map((r) => r.id);
  const posicion = lista.indexOf(id);
  const anterior = estado.porId.get(lista[posicion - 1]);
  const siguiente = estado.porId.get(lista[posicion + 1]);

  const etiquetas = [
    ...receta.comida.map((c) => `<li><a class="etiqueta comida" href="${direccionLista({ q: '', comida: [c], tipo: [] })}" data-tip="Ver todas las recetas de ${escapar(c)}">${escapar(c)}</a></li>`),
    ...receta.tipo.map((t) => `<li><a class="etiqueta" href="${direccionLista({ q: '', comida: [], tipo: [t] })}" data-tip="Ver todas las recetas de ${escapar(t)}">${escapar(t)}</a></li>`),
  ].join('');

  const puedePantalla = 'wakeLock' in navigator;
  const editar = `https://github.com/${REPOSITORIO}/edit/${RAMA}/recetas/${receta.id}.md`;
  const fechas = receta.creada
    ? `Añadida el ${fechaLegible(receta.creada)}${receta.modificada && receta.modificada !== receta.creada ? ` · cambiada el ${fechaLegible(receta.modificada)}` : ''}`
    : '';

  $('#contenido').innerHTML = `<article class="receta">
    <div class="receta-barra">
      <a class="boton" href="${estado.direccionLista}" data-volver data-tip="Vuelve a la lista de recetas">${icono('arrow-left')}<span class="rotulo">Recetas</span></a>
      <div class="herramientas">
        ${puedePantalla ? `<button type="button" class="boton solo-movil-icono" id="btn-pantalla" aria-pressed="${estado.pantallaEncendida}" data-tip="Mantiene la pantalla encendida mientras cocinas">${icono('lightbulb')}<span class="rotulo">Pantalla encendida</span></button>` : ''}
        ${botonesLetra()}
        <div class="menu-envoltorio">
          <button type="button" class="boton solo-movil-icono" id="btn-compartir" aria-expanded="false" aria-controls="menu-compartir" data-tip="Envía, copia el enlace o imprime la receta">${icono('share-2')}<span class="rotulo">Compartir</span></button>
          <div class="menu" id="menu-compartir" hidden>
            ${navigator.share ? `<button type="button" data-compartir="enviar">${icono('smartphone')}Enviar…</button>` : ''}
            <button type="button" data-compartir="copiar">${icono('link')}Copiar el enlace</button>
            <button type="button" data-compartir="imprimir">${icono('printer')}Imprimir</button>
          </div>
        </div>
        <a class="boton solo-icono" href="${editar}" target="_blank" rel="noopener" data-tip="Cambia esta receta en GitHub" aria-label="Cambia esta receta en GitHub">${icono('pencil')}</a>
      </div>
    </div>
    <header class="receta-cabecera">
      <h1>${escapar(receta.titulo)}</h1>
      ${etiquetas ? `<ul class="etiquetas" aria-label="Categorías">${etiquetas}</ul>` : ''}
    </header>
    <div class="receta-cuerpo">${receta.html || `<p class="receta-vacia">Esta receta aún no tiene texto. <a href="${editar}" target="_blank" rel="noopener">Escríbela en GitHub</a>.</p>`}</div>
    ${fechas ? `<p class="receta-pie">${fechas}</p>` : ''}
    <nav class="navegacion-recetas" aria-label="Otras recetas">
      ${anterior ? `<a class="anterior" href="#/receta/${anterior.id}" rel="prev">${icono('chevron-left')}<span><small>Anterior</small><strong>${escapar(anterior.titulo)}</strong></span></a>` : ''}
      ${siguiente ? `<a class="siguiente" href="#/receta/${siguiente.id}" rel="next"><span><small>Siguiente</small><strong>${escapar(siguiente.titulo)}</strong></span>${icono('chevron-right')}</a>` : ''}
    </nav>
  </article>`;

  prepararCuerpo($('.receta-cuerpo'));
  aplicarLetra();
  scrollTo(0, 0);

  if (!localStorage.getItem('mr-pista') && $('.marcable')) {
    localStorage.setItem('mr-pista', '1');
    setTimeout(() => avisar('Toca un ingrediente o un paso para tacharlo.', 4000), 600);
  }
}

function pintarNoEncontrada() {
  document.title = 'No encontrada · Mis recetas';
  $('#contenido').innerHTML = `<section class="pagina"><h1>No encuentro esa receta</h1>
    <div class="receta-cuerpo"><p>Puede que haya cambiado de nombre. <a href="#/">Vuelve a la lista</a> y búscala.</p></div></section>`;
}

/* ---------------- Acciones de la receta ---------------- */

async function encenderPantalla(encender) {
  estado.pantallaEncendida = encender;
  const boton = $('#btn-pantalla');
  if (encender) {
    try {
      estado.bloqueoPantalla = await navigator.wakeLock.request('screen');
      estado.bloqueoPantalla.addEventListener('release', () => { estado.bloqueoPantalla = null; });
      if (boton) avisar('La pantalla no se apagará mientras tengas abierta una receta.');
    } catch {
      estado.pantallaEncendida = false;
      avisar('Este navegador no deja mantener la pantalla encendida ahora.');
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

function cerrarMenus() {
  $$('.menu').forEach((m) => { m.hidden = true; });
  $$('[aria-controls^="menu-"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
}
document.addEventListener('click', (e) => { if (!e.target.closest('.menu-envoltorio')) cerrarMenus(); });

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
  if (e.target.closest('#btn-compartir')) {
    const menu = $('#menu-compartir');
    const abrir = menu.hidden;
    cerrarMenus();
    menu.hidden = !abrir;
    $('#btn-compartir').setAttribute('aria-expanded', String(abrir));
    if (abrir) $('button', menu).focus();
    return;
  }
  const accion = e.target.closest('[data-compartir]')?.dataset.compartir;
  if (accion) {
    cerrarMenus();
    const titulo = $('.receta-cabecera h1')?.textContent || 'Mis recetas';
    if (accion === 'enviar') {
      try { await navigator.share({ title: titulo, url: location.href }); } catch { /* cancelado */ }
    } else if (accion === 'copiar') {
      try {
        await navigator.clipboard.writeText(location.href);
        avisar('Enlace copiado.');
      } catch {
        avisar('No se ha podido copiar el enlace.');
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
    cerrarMenus();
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
  document.title = `${pagina.titulo} · Mis recetas`;
  $('#contenido').innerHTML = `<section class="pagina">
    <div class="receta-barra"><a class="boton" href="${estado.direccionLista}" data-tip="Vuelve a la lista de recetas">${icono('arrow-left')}<span class="rotulo">Recetas</span></a></div>
    <h1>${escapar(pagina.titulo)}</h1>
    <div class="receta-cuerpo">${pagina.html}</div>
  </section>`;
  $$('.receta-cuerpo a[href^="http"]').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });
  scrollTo(0, 0);
}

/* ---------------- Enrutado ---------------- */

let rutaAnterior = null;

function pintar() {
  const direccion = leerDireccion();
  const { ruta } = direccion;
  // Al salir de una receta se suelta la pantalla encendida.
  if (!ruta.startsWith('/receta/') && estado.bloqueoPantalla) {
    estado.bloqueoPantalla.release();
    estado.bloqueoPantalla = null;
  }
  if (rutaAnterior === '/' && ruta !== '/') estado.scrollLista = scrollY;
  const volviendoALista = ruta === '/' && rutaAnterior !== null && rutaAnterior !== '/';

  conTransicion(() => {
    cerrarMenus();
    if (ruta === '/') {
      pintarLista(direccion, { restaurarScroll: volviendoALista });
    } else {
      abrirPanel(false);
      if (ruta.startsWith('/receta/')) pintarReceta(decodeURIComponent(ruta.slice('/receta/'.length)));
      else pintarPagina(ruta.slice(1));
    }
    $$('.acciones a.boton').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${ruta}`));
  });
  rutaAnterior = ruta;
}

addEventListener('hashchange', pintar);

/* ---------------- Arranque ---------------- */

async function arrancar() {
  try {
    const respuesta = await fetch('datos/recetas.json', { cache: 'no-cache' });
    if (!respuesta.ok) throw new Error(respuesta.status);
    estado.datos = await respuesta.json();
  } catch {
    $('#contenido').innerHTML = '<div class="sin-resultados"><p>No se han podido cargar las recetas. Comprueba la conexión y vuelve a cargar la página.</p></div>';
    return;
  }
  for (const receta of estado.datos.recetas) {
    receta._titulo = normalizar(receta.titulo);
    receta._busqueda = normalizar(`${receta.titulo} ${receta.comida.join(' ')} ${receta.tipo.join(' ')} ${receta.texto}`);
    estado.porId.set(receta.id, receta);
  }
  pintar();
}

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js');
}

arrancar();
