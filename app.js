/* Portal de proveedores ECOSAC. Todos los datos vienen de la API (Apps Script). */
const app = document.getElementById('app');
const guarda = {
  leer() { try { return JSON.parse(sessionStorage.getItem('sesion')); } catch (e) { return null; } },
  poner(s) { try { s ? sessionStorage.setItem('sesion', JSON.stringify(s)) : sessionStorage.removeItem('sesion'); } catch (e) { /* sin almacenamiento */ } }
};
let sesion = guarda.leer();
let E = {};
const limpiar = () => { E = { tab: 'ini', prog: null, unidades: null, dia: null, escribiendo: false, whatsapp: {}, busca: '', fila: null, obs: null, alta: false, filtro: '', placaSem: '', lect: null, anterior: false, val: null, wa: {}, hoja: null, aviso: '', ocupado: false }; };
limpiar();

/* Crea elementos; el texto siempre se inserta como texto, nunca como HTML. */
function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  if (tag === 'select' && props && props.value) el.value = props.value;
  return el;
}

async function api(fn, ...args) {
  let r;
  try {
    // text/plain evita la consulta previa CORS, que Apps Script no responde
    const res = await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args: fn === 'login' ? args : [sesion.token, ...args] }) });
    r = await res.json();
  } catch (e) { throw new Error('No hay conexión. Intenta de nuevo.'); }
  if (!r.ok) {
    if (r.error === 'SESION_VENCIDA') { salir(); throw new Error('Tu sesión venció. Ingresa otra vez.'); }
    throw new Error(r.error);
  }
  return r.data;
}

/* Ejecuta una acción sin permitir doble envío y muestra el error si falla. */
async function hacer(accion) {
  if (E.ocupado) return;
  E.ocupado = true; E.aviso = ''; pintar();
  try { await accion(); } catch (e) { E.aviso = e.message; }
  E.ocupado = false; pintar();
}

function salir() { sesion = null; guarda.poner(null); limpiar(); }

const fecha = (d) => new Date(d + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'long', day: '2-digit', month: '2-digit' });
const corta = (d) => new Date(d + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric' });
const unicos = (a) => [...new Set(a)];
const siguiente = (d) => new Date(Date.parse(d + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
/* Un viaje es la ida con su vuelta: por placa y turno se cuenta el sentido que más tramos tenga. */
const viajes = (tramos) => {
  const g = {};
  tramos.forEach((t) => { const c = g[t.dia + '|' + t.placa + '|' + t.turno] ||= [0, 0]; c[t.sentido === 'IDA' ? 0 : 1]++; });
  return Object.values(g).reduce((n, c) => n + Math.max(...c), 0);
};
/* Encabezado de un día: fecha y cantidad de unidades distintas programadas. */
const tituloDia = (d, tramos) => {
  const n = unicos((tramos || E.prog.tramos).filter((t) => t.dia === d).map((t) => t.placa)).length;
  return h('h2', { class: 'entre' }, h('span', null, fecha(d)), h('span', { class: 'ok' }, n + (n === 1 ? ' unidad' : ' unidades')));
};
const turno = (t) => ({ DIA: 'día', NOCHE: 'noche' })[t] || String(t).toLowerCase();
/* Los siete días (lunes a domingo) de la semana de la fecha dada. */
const semanaDe = (hoy) => {
  const d = new Date(hoy + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => new Date(d.getTime() + i * 864e5).toISOString().slice(0, 10));
};

const cargar = {
  // La API entrega los últimos 7 días (semana) y los próximos 7 (programacion): se unen y se recorta lunes a domingo.
  async hoy() {
    const [prog, pasado] = await Promise.all([api('programacion'), api('semana')]);
    const dias = semanaDe(prog.hoy);
    prog.tramos = [...pasado.filter((t) => t.dia <= prog.hoy), ...prog.tramos.filter((t) => t.dia > prog.hoy)].filter((t) => dias.includes(t.dia) || t.dia === siguiente(prog.hoy));
    E.prog = prog; E.dia = E.dia === siguiente(prog.hoy) ? E.dia : prog.hoy;
  },
  async unid() { E.unidades = await api('unidades'); if (!E.prog) await cargar.hoy(); },
  async sem() {
    await cargar.hoy();
    try { E.lect = await api('lecturas'); } catch (e) {
      if (!/Función no válida/.test(e.message)) throw e;
      // el script publicado aún no tiene la validación: se muestran solo las lecturas
      E.lect = { hoy: E.prog.hoy, tramos: E.prog.tramos.filter((t) => t.dia <= E.prog.hoy), validaciones: null };
    }
  }
};
const mostrar = (tab) => { E.tab = tab; E.escribiendo = false; E.hoja = null; E.val = null; pintar(); hacer(async () => { if (cargar[tab]) await cargar[tab](); }); };
/* Cada pantalla queda en el historial para que "retroceder" vuelva dentro del portal. */
const ir = (tab) => {
  if (E.ocupado) return;
  if (tab !== E.tab) history.pushState({ tab }, '');
  mostrar(tab);
};
window.addEventListener('popstate', (e) => {
  if (!sesion) return pintar();
  // con una ventana o un formulario abierto, retroceder solo lo cierra
  if (E.hoja || E.escribiendo || E.val) { E.hoja = null; E.val = null; E.escribiendo = false; E.aviso = ''; history.pushState({ tab: E.tab }, ''); return pintar(); }
  mostrar((e.state && e.state.tab) || 'ini');
});

/* ---------- Ingreso ---------- */
function ingreso() {
  const ruc = h('input', { id: 'ruc', inputmode: 'numeric', maxlength: 11, autocomplete: 'username', value: E.ruc || '', oninput: (e) => { E.ruc = e.target.value; } });
  const clave = h('input', { id: 'clave', type: 'password', autocomplete: 'current-password', value: E.clave || '', oninput: (e) => { E.clave = e.target.value; } });
  const entrar = (e) => {
    e.preventDefault();
    if (!/^\d{11}$/.test(E.ruc || '') || !E.clave) { E.aviso = 'Escribe tu RUC (11 dígitos) y tu clave.'; return pintar(); }
    hacer(async () => { sesion = await api('login', E.ruc, E.clave); guarda.poner(sesion); limpiar(); history.replaceState({ tab: 'ini' }, ''); E.ocupado = true; pintar(); await cargar.hoy(); });
  };
  return [h('header', null, 'ECOSAC · Transporte de personal', h('h1', null, 'Portal del proveedor')),
    h('main', null, h('form', { class: 'caja', onsubmit: entrar },
      h('label', null, 'RUC', ruc), h('label', null, 'Clave', clave),
      E.aviso && h('div', { class: 'mal', role: 'alert' }, E.aviso),
      h('button', { class: 'principal', type: 'submit', disabled: E.ocupado }, E.ocupado ? 'Ingresando…' : 'Ingresar')))];
}

/* ---------- Pantallas ---------- */
function inicio() {
  const tarjeta = (titulo, detalle, tab, clase) => h('button', { class: 'tarjeta ' + (clase || ''), onclick: () => ir(tab) }, h('b', null, titulo), h('span', null, detalle));
  const deHoy = E.prog ? viajes(E.prog.tramos.filter((t) => t.dia === E.prog.hoy)) : null;
  return [tarjeta('Mi programación', deHoy == null ? 'Ver detalle →' : deHoy + (deHoy === 1 ? ' viaje hoy' : ' viajes hoy') + ' · ver detalle →', 'hoy', 'principal'),
    tarjeta('Mis unidades', 'Conductores y capacidad', 'unid'),
    tarjeta('Resumen semanal', 'Ver qué unidades lecturaron', 'sem'),
    h('button', { onclick: () => hacer(async () => { try { await api('salir'); } finally { salir(); } }) }, 'Salir')];
}

function programa() {
  if (!E.prog) return [];
  const dias = [E.prog.hoy, siguiente(E.prog.hoy)];
  const grupos = new Map();
  E.prog.tramos.filter((t) => t.dia === E.dia).forEach((t) => {
    const k = [t.placa, t.ruta, t.capacidad, t.ceco].join('|');
    if (!grupos.has(k)) grupos.set(k, { ...t, turnos: [] });
    grupos.get(k).turnos.push(turno(t.turno));
  });
  return [h('div', { class: 'dias dos' }, dias.map((d) => h('button', { class: d === E.dia && 'activo', onclick: () => { E.dia = d; E.escribiendo = false; pintar(); } }, (d === E.prog.hoy ? 'Hoy' : 'Mañana') + ' · ' + corta(d) + (E.prog.confirmados.includes(d) ? ' ✓' : '')))),
    tituloDia(E.dia),
    !grupos.size && h('div', { class: 'caja' }, 'No tienes viajes registrados este día.'),
    grupos.size > 0 && h('div', { class: 'caja lista' }, [...grupos.values()].sort((a, b) => a.placa.localeCompare(b.placa)).map((v) => h('div', { class: 'viaje' },
      h('div', { class: 'entre' }, h('span', null, h('b', null, v.placa), ' · ' + v.ruta), h('span', { class: 'gris' }, 'Cap. ' + v.capacidad)),
      h('div', { class: 'gris' }, 'Turno ' + unicos(v.turnos).sort().join(' y ') + ' · CECO: ' + (v.cecoNombre || 'Sin descripción')))))];
}

function respuesta() {
  if (!E.prog || !E.prog.tramos.some((t) => t.dia === E.dia)) return null;
  const dia = E.dia;
  if (E.escribiendo) {
    return h('footer', null,
      h('label', null, '¿Qué hay que corregir el ' + fecha(dia) + '?', h('textarea', { maxlength: 500, value: E.texto || '', oninput: (e) => { E.texto = e.target.value; }, placeholder: 'Ej. La placa ABC-123 no va a esa ruta' })),
      h('div', { class: 'fila' }, h('button', { onclick: () => { E.escribiendo = false; pintar(); } }, 'Cancelar'),
        h('button', { class: 'principal', disabled: E.ocupado, onclick: () => {
          if (!(E.texto || '').trim()) { E.aviso = 'Escribe la observación.'; return pintar(); }
          hacer(async () => { const r = await api('observar', dia, 'PROGRAMACION', '', E.texto); E.whatsapp[dia] = r.whatsapp || ''; E.escribiendo = false; E.texto = ''; });
        } }, 'Registrar y avisar')));
  }
  const observado = dia in E.whatsapp;
  const confirmar = !E.prog.confirmados.includes(dia) && !observado && dia >= E.prog.hoy && h('button', { class: 'principal', disabled: E.ocupado, onclick: () => hacer(async () => { await api('confirmar', dia); E.prog.confirmados.push(dia); }) }, 'Confirmar: todo OK');
  return h('footer', null,
    observado && h('div', { class: 'ok' }, '✓ Observación registrada'),
    observado && E.whatsapp[dia] && h('a', { class: 'boton-enlace principal', href: E.whatsapp[dia], target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp a Iván Flores'),
    E.prog.confirmados.includes(dia) && h('div', { class: 'ok' }, '✓ Programación confirmada'),
    h('div', { class: 'fila' }, confirmar, h('button', { class: 'verde', onclick: () => { E.escribiendo = true; pintar(); } }, confirmar ? 'Observación' : 'Escribir una observación')));
}

function unidades() {
  if (!E.unidades) return [];
  const limpia = (s) => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const vistas = E.unidades.filter((u) => limpia(u.placa).includes(limpia(E.busca)));
  const detalle = (u) => h('div', { style: 'display:flex;flex-direction:column;gap:8px;padding-bottom:10px' },
    h('div', { class: 'gris' }, u.conductor ? 'Conductor: ' + u.conductor.nombres : 'Sin conductor'),
    h('button', { onclick: () => { const c = u.conductor || {}; E.hoja = { placa: u.placa, hay: !!u.conductor, nombres: c.nombres || '', celular: c.celular || '', dni: c.dni || '' }; E.aviso = ''; pintar(); } }, 'Conductor'),
    E.obs && E.obs.placa === u.placa
      ? (E.obs.enviado ? h('div', { class: 'ok' }, '✓ Observación registrada') : [
        h('input', { 'aria-label': 'Observación sobre la capacidad', placeholder: 'Ej. La capacidad correcta es 32', value: E.obs.texto, oninput: (e) => { E.obs.texto = e.target.value; } }),
        h('button', { class: 'principal', disabled: E.ocupado, onclick: () => {
          if (!E.obs.texto.trim()) { E.aviso = 'Escribe la observación.'; return pintar(); }
          hacer(async () => { const r = await api('observar', E.prog.hoy, 'CAPACIDAD', u.placa, E.obs.texto); E.obs.enviado = true; E.obs.whatsapp = r.whatsapp; });
        } }, 'Enviar observación')])
      : h('button', { class: 'enlace', onclick: () => { E.obs = { placa: u.placa, texto: '' }; pintar(); } }, 'Observar capacidad'),
    E.obs && E.obs.placa === u.placa && E.obs.whatsapp && h('a', { class: 'boton-enlace principal', href: E.obs.whatsapp, target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp a Iván Flores'));

  const alta = E.alta === 'abierta' ? h('form', { class: 'caja', onsubmit: (e) => {
    e.preventDefault();
    hacer(async () => { await api('solicitarUnidad', E.nueva.placa, E.nueva.tipo, E.nueva.cap); E.alta = 'enviada'; });
  } },
    h('b', null, 'Nueva unidad'),
    h('input', { 'aria-label': 'Placa', placeholder: 'Placa (ABC-123)', value: E.nueva.placa, oninput: (e) => { E.nueva.placa = e.target.value; } }),
    h('select', { 'aria-label': 'Tipo de vehículo', value: E.nueva.tipo, onchange: (e) => { E.nueva.tipo = e.target.value; } }, ['Bus', 'Minibus'].map((t) => h('option', null, t))),
    h('input', { 'aria-label': 'Capacidad', type: 'number', placeholder: 'Capacidad (asientos)', value: E.nueva.cap, oninput: (e) => { E.nueva.cap = e.target.value; } }),
    h('div', { class: 'fila' }, h('button', { type: 'button', onclick: () => { E.alta = false; pintar(); } }, 'Cancelar'), h('button', { class: 'principal', type: 'submit', disabled: E.ocupado }, 'Enviar solicitud')))
    : [E.alta === 'enviada' && h('div', { class: 'ok' }, '✓ Solicitud enviada: pendiente de registro'),
      h('button', { class: 'verde', onclick: () => { E.alta = 'abierta'; E.nueva = { placa: '', tipo: 'Bus', cap: '' }; pintar(); } }, '+ Solicitar añadir unidad')];

  return [h('input', { 'aria-label': 'Buscar placa', placeholder: 'Buscar placa (' + E.unidades.length + ' unidades)', value: E.busca, oninput: (e) => { E.busca = e.target.value; pintar(); } }),
    vistas.length ? h('div', { class: 'caja', style: 'gap:0;padding:0 12px' }, vistas.map((u) => h('div', { style: 'border-bottom:1px solid #eceeed' },
      h('button', { class: 'entre', style: 'width:100%;border:0;padding:0', 'aria-expanded': String(E.fila === u.placa), onclick: () => { E.fila = E.fila === u.placa ? null : u.placa; E.obs = null; pintar(); } },
        h('b', null, u.placa), h('span', null, 'Cap. ', h('b', null, String(u.capacidad))), h('span', null, E.fila === u.placa ? '▾' : '▸')),
      E.fila === u.placa && detalle(u)))) : h('div', { class: 'gris' }, 'No hay unidades para mostrar.'),
    alta];
}

function hojaConductor() {
  const c = E.hoja;
  const campo = (titulo, k, extra) => h('label', null, titulo, h('input', { ...extra, value: c[k], oninput: (e) => { c[k] = e.target.value; } }));
  const cerrar = () => { E.hoja = null; E.aviso = ''; pintar(); };
  const refrescar = async () => { E.hoja = null; E.unidades = await api('unidades'); };
  return h('div', { class: 'fondo' }, h('div', { class: 'hoja', role: 'dialog', 'aria-label': 'Datos del conductor' },
    h('h1', null, 'Conductor de ' + c.placa),
    campo('Nombres y apellidos', 'nombres', { maxlength: 80 }), campo('Celular', 'celular', { inputmode: 'numeric', maxlength: 9, placeholder: '9 dígitos' }), campo('DNI', 'dni', { inputmode: 'numeric', maxlength: 8, placeholder: '8 dígitos' }),
    E.aviso && h('div', { class: 'mal', role: 'alert' }, E.aviso),
    h('button', { class: 'principal', disabled: E.ocupado, onclick: () => hacer(async () => { await api('guardarConductor', c.placa, c.nombres.trim(), c.celular, c.dni); await refrescar(); }) }, 'Guardar conductor'),
    h('div', { class: 'fila' }, h('button', { onclick: cerrar }, 'Cancelar'),
      c.hay && h('button', { class: 'mal', disabled: E.ocupado, onclick: () => hacer(async () => { await api('quitarConductor', c.placa); await refrescar(); }) }, 'Quitar conductor'))));
}

/* Estado de un día: observado si hay una observación posterior a la última conformidad. */
const estadoDia = (d) => {
  const v = (E.lect.validaciones || []).filter((x) => x.dia === d);
  return v.length ? v[v.length - 1].resultado : '';
};

function validacion(d, tramos) {
  if (!E.lect.validaciones) return null;
  if (d >= E.lect.hoy) return h('div', { class: 'gris' }, 'Podrás responder este día desde mañana.');
  const estado = estadoDia(d);
  if (E.val && E.val.dia === d) {
    const v = E.val;
    return h('div', { class: 'caja' },
      h('label', null, 'Placa', h('select', { 'aria-label': 'Placa observada ' + d, value: v.placa, onchange: (e) => { v.placa = e.target.value; } },
        h('option', { value: '' }, 'Todo el día'), unicos(tramos.filter((t) => t.dia === d).map((t) => t.placa)).sort().map((p) => h('option', { value: p }, p)))),
      h('label', null, '¿Qué no está conforme?', h('textarea', { maxlength: 500, value: v.texto, placeholder: 'Ej. La ida sí se realizó y aparece sin lectura', oninput: (e) => { v.texto = e.target.value; } })),
      h('div', { class: 'fila' }, h('button', { onclick: () => { E.val = null; pintar(); } }, 'Cancelar'),
        h('button', { class: 'principal', disabled: E.ocupado, onclick: () => {
          if (!v.texto.trim()) { E.aviso = 'Escribe la observación.'; return pintar(); }
          hacer(async () => { const res = await api('validar', d, false, v.placa, v.texto); E.wa[d] = res.whatsapp; E.lect.validaciones.push({ dia: d, resultado: 'OBSERVADO', placa: v.placa }); E.val = null; });
        } }, 'Enviar')));
  }
  return [estado === 'CONFORME' && h('div', { class: 'ok' }, '✓ Día conforme'),
    estado === 'OBSERVADO' && h('div', { class: 'mal' }, 'Observación registrada'),
    estado === 'OBSERVADO' && E.wa[d] && h('a', { class: 'boton-enlace principal', href: E.wa[d], target: '_blank', rel: 'noopener' }, 'Enviar por WhatsApp a Iván Flores'),
    h('div', { class: 'fila' },
      !estado && h('button', { class: 'principal', disabled: E.ocupado, onclick: () => hacer(async () => { await api('validar', d, true); E.lect.validaciones.push({ dia: d, resultado: 'CONFORME', placa: '' }); }) }, 'Conforme'),
      h('button', { class: 'verde', onclick: () => { E.val = { dia: d, placa: '', texto: '' }; E.aviso = ''; pintar(); } }, 'Observar'))];
}

function semana() {
  if (!E.lect) return [];
  const hoy = E.lect.hoy;
  const lunes = semanaDe(hoy)[0];
  const tramos = E.lect.tramos.filter((t) => t.dia <= hoy && (E.anterior ? t.dia < lunes : t.dia >= lunes));
  const grupos = new Map();
  tramos.forEach((t) => {
    const k = [t.dia, t.placa, t.ruta, t.turno].join('|');
    if (!grupos.has(k)) grupos.set(k, { dia: t.dia, placa: t.placa, ruta: t.ruta, turno: t.turno, lecturas: [] });
    grupos.get(k).lecturas.push({ sentido: String(t.sentido).charAt(0) + String(t.sentido).slice(1).toLowerCase(), leido: t.leido });
  });
  const falta = (g) => g.dia < hoy && g.lecturas.some((l) => !l.leido);
  const todas = [...grupos.values()];
  const lecturado = (g) => !falta(g) && g.lecturas.some((l) => l.leido);
  const limpia = (p) => String(p).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const filas = todas.filter((g) => (E.filtro === 'si' ? lecturado(g) : E.filtro === 'no' ? falta(g) : true) && limpia(g.placa).includes(limpia(E.placaSem)));
  const marca = (l, dia) => l.leido ? h('span', { class: 'ok' }, '✓ ' + l.sentido) : dia < hoy ? h('span', { class: 'mal' }, '✕ ' + l.sentido) : h('span', { class: 'gris' }, '… ' + l.sentido + ' pendiente');
  const chip = (activo, texto, accion) => h('button', { class: activo && 'activo', onclick: () => { accion(); E.val = null; pintar(); } }, texto);
  const haySemanaAnterior = E.lect.tramos.some((t) => t.dia < lunes);
  return [haySemanaAnterior && h('div', { class: 'chips' }, chip(!E.anterior, 'Esta semana', () => { E.anterior = false; }), chip(E.anterior, 'Semana anterior', () => { E.anterior = true; })),
    h('div', { class: 'chips' }, chip(!E.filtro, 'Todos', () => { E.filtro = ''; }), chip(E.filtro === 'si', 'Lecturados (' + todas.filter(lecturado).length + ')', () => { E.filtro = 'si'; }), chip(E.filtro === 'no', 'Sin lectura (' + todas.filter(falta).length + ')', () => { E.filtro = 'no'; })),
    h('input', { 'aria-label': 'Buscar placa en el resumen', placeholder: 'Buscar placa', value: E.placaSem, oninput: (e) => { E.placaSem = e.target.value; pintar(); } }),
    !filas.length && h('div', { class: 'gris' }, 'No hay viajes para mostrar.'),
    unicos(filas.map((g) => g.dia)).sort().reverse().map((d) => [tituloDia(d, filas), h('div', { class: 'caja lista' },
      filas.filter((g) => g.dia === d).map((g) => h('div', { class: 'viaje' }, h('div', { class: 'entre' },
        h('div', null, h('b', null, g.placa), ' · ' + g.ruta, h('div', { class: 'gris' }, 'Turno ' + turno(g.turno))),
        h('div', { style: 'display:flex;flex-direction:column;font-size:13px;white-space:nowrap' }, g.lecturas.map((l) => marca(l, d))))))), validacion(d, tramos)])];
}

/* ---------- Dibujo ---------- */
const campos = () => [...app.querySelectorAll('button,input,textarea,select')];
function pintar() {
  // conserva el foco, el cursor y la posición al volver a dibujar
  const foco = campos().indexOf(document.activeElement);
  const cursor = document.activeElement && document.activeElement.selectionStart;
  const antes = app.querySelector('main');
  const scroll = antes && antes.dataset.tab === E.tab ? antes.scrollTop : 0;
  let partes;
  if (!sesion) partes = ingreso();
  else {
    const titulos = { ini: 'Hola', hoy: 'Mi programación', unid: 'Mis unidades', sem: 'Resumen semanal' };
    const vista = { ini: inicio, hoy: programa, unid: unidades, sem: semana }[E.tab];
    partes = [h('header', null, sesion.nombre, h('h1', null, titulos[E.tab])),
      E.ocupado && h('div', { class: 'aviso', role: 'status' }, 'Cargando…'),
      E.aviso && !E.hoja && h('div', { class: 'aviso', role: 'alert' }, E.aviso),
      h('main', { 'data-tab': E.tab }, vista()),
      E.tab === 'hoy' && respuesta(),
      h('nav', null, [['ini', 'Inicio'], ['hoy', 'Programa'], ['unid', 'Unidades'], ['sem', 'Semana']].map(([id, n]) => h('button', { class: id === E.tab && 'activo', onclick: () => ir(id) }, n))),
      E.hoja && hojaConductor()];
  }
  app.replaceChildren(h('div', { class: 'marco' }, ...partes));
  const despues = app.querySelector('main'); if (despues) despues.scrollTop = scroll;
  const el = campos()[foco];
  if (el) { el.focus({ preventScroll: true }); try { if (cursor != null) el.setSelectionRange(cursor, cursor); } catch (e) { /* sin cursor */ } }
}

pintar();
if (sesion) mostrar((history.state && history.state.tab) || 'ini');
