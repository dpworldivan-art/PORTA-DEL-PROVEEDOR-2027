/* Vista del área: todos los proveedores. Los datos vienen de la API y requieren la clave del área. */
const app = document.getElementById('app');
let token = null;
try { token = sessionStorage.getItem('area'); } catch (e) { /* sin almacenamiento */ }
const E = { datos: null, dia: null, turno: '', busca: '', estado: '', pestana: 'prov', aviso: '', ocupado: false };

function h(tag, props, ...hijos) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...hijos.flat(Infinity).filter((x) => x != null && x !== false));
  if (tag === 'select' && props && props.value != null) el.value = props.value;
  return el;
}
async function api(fn, ...args) {
  let r;
  try {
    const res = await fetch(window.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, args }) });
    r = await res.json();
  } catch (e) { throw new Error('No hay conexión. Intenta de nuevo.'); }
  if (!r.ok) {
    if (r.error === 'SESION_VENCIDA') { poner(null); throw new Error('La sesión venció. Ingresa otra vez.'); }
    throw new Error(r.error);
  }
  return r.data;
}
function poner(t) { token = t; if (!t) E.datos = null; try { t ? sessionStorage.setItem('area', t) : sessionStorage.removeItem('area'); } catch (e) { /* sin almacenamiento */ } }
const dia = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const fecha = (d) => new Date(d + 'T12:00:00').toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: '2-digit' });

async function cargar() {
  E.ocupado = true; E.aviso = ''; pintar();
  try {
    const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
    const lunes = dia(hoy, -((new Date(hoy + 'T12:00:00Z').getUTCDay() + 6) % 7) - 7);
    E.datos = await api('tablero', token, lunes, dia(hoy, 1));
    E.dia = E.dia || E.datos.hoy;
  } catch (e) { E.aviso = e.message; }
  E.ocupado = false; pintar();
}

/* Un viaje es la ida con su vuelta, por día, placa, turno y proveedor. */
function viajes() {
  const g = {};
  E.datos.tramos.forEach((t) => {
    const k = [t[0], t[4], t[5], t[1]].join('|');
    (g[k] ||= { IDA: [], VUELTA: [] })[t[2] === 'IDA' ? 'IDA' : 'VUELTA'].push(t);
  });
  return Object.values(g).flatMap(({ IDA, VUELTA }) => Array.from({ length: Math.max(IDA.length, VUELTA.length) }, (_, i) => {
    const ida = IDA[i], vuelta = VUELTA[i], t = ida || vuelta, partes = [ida, vuelta].filter(Boolean);
    const leidos = partes.filter((x) => x[9]).length;
    const estado = t[0] > E.datos.hoy ? 'pend' : leidos === partes.length ? 'ok' : leidos ? 'medio' : 'mal';
    return { dia: t[0], turno: t[1], prov: t[4], placa: t[5], ruta: t[6], cap: t[7], ceco: t[8], ida, vuelta, estado };
  }));
}
const ESTADOS = { ok: 'Completo', medio: 'Parcial', mal: 'Sin lectura', pend: 'Pendiente' };
const enPeriodo = (d) => E.dia === 'todo' ? d <= E.datos.hoy : d === E.dia;
const coincide = (...v) => v.join(' ').toLowerCase().includes(E.busca.trim().toLowerCase());
const filtrados = () => viajes().filter((v) => enPeriodo(v.dia) && (!E.turno || v.turno === E.turno) && coincide(v.prov, v.placa, v.ruta));
const marca = (t, hoy) => !t ? h('span', { class: 'gris' }, '—') : t[9] ? h('span', { class: 'ok' }, '✓ ' + t[3])
  : h('span', { class: t[0] > hoy ? 'gris' : 'mal' }, (t[0] > hoy ? '… ' : '✕ ') + t[3]);
const tabla = (cab, filas, vacio) => filas.length
  ? h('table', null, h('thead', null, h('tr', null, cab.map(([t, n]) => h('th', { class: n ? 'n' : null }, t)))), h('tbody', null, filas))
  : h('p', { class: 'gris' }, vacio);

function vistaProveedores(lista) {
  const g = {};
  lista.forEach((v) => { const p = g[v.prov] ||= { prov: v.prov, total: 0, ok: 0, medio: 0, mal: 0, pend: 0 }; p.total++; p[v.estado]++; });
  const filas = Object.values(g).sort((a, b) => b.mal - a.mal || b.medio - a.medio || a.prov.localeCompare(b.prov)).map((p) => {
    const base = p.total - p.pend;
    return h('tr', { class: 'clic', onclick: () => { E.busca = p.prov; E.pestana = 'viajes'; pintar(); } },
      h('td', null, p.prov), h('td', { class: 'n' }, String(p.total)), h('td', { class: 'n ok' }, String(p.ok)),
      h('td', { class: 'n medio' }, String(p.medio)), h('td', { class: 'n mal' }, String(p.mal)),
      h('td', { class: 'n' }, base ? Math.round((p.ok + p.medio) / base * 100) + '%' : '—'));
  });
  return tabla([['Proveedor'], ['Viajes', 1], ['Completos', 1], ['Parciales', 1], ['Sin lectura', 1], ['% con lectura', 1]], filas, 'No hay viajes con ese filtro.');
}
function vistaViajes(lista) {
  const orden = lista.filter((v) => !E.estado || v.estado === E.estado)
    .sort((a, b) => a.dia.localeCompare(b.dia) || a.prov.localeCompare(b.prov) || a.placa.localeCompare(b.placa));
  return [
    h('div', { class: 'barra' },
      h('select', { value: E.estado, onchange: (e) => { E.estado = e.target.value; pintar(); } },
        h('option', { value: '' }, 'Todos los estados'), Object.entries(ESTADOS).map(([k, t]) => h('option', { value: k }, t))),
      h('button', { onclick: () => descargar(orden) }, 'Descargar Excel (CSV)'),
      h('span', { class: 'gris' }, orden.length + ' viajes' + (orden.length > 500 ? ' (se muestran 500; la descarga incluye todos)' : ''))),
    tabla([['Día'], ['Turno'], ['Proveedor'], ['Placa'], ['Ruta'], ['Cap.'], ['CECO'], ['Ida'], ['Vuelta'], ['Estado']], orden.slice(0, 500).map((v) => h('tr', null,
      [fecha(v.dia), v.turno, v.prov, v.placa, v.ruta, String(v.cap), v.ceco].map((x) => h('td', null, x)),
      h('td', null, marca(v.ida, E.datos.hoy)), h('td', null, marca(v.vuelta, E.datos.hoy)),
      h('td', { class: v.estado === 'pend' ? 'gris' : v.estado }, ESTADOS[v.estado]))), 'No hay viajes con ese filtro.')];
}
function descargar(lista) {
  const celda = (x) => { let s = String(x ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const lee = (t) => !t ? '' : t[9] ? 'SI' : 'NO';
  const filas = [['Dia', 'Turno', 'Proveedor', 'Placa', 'Ruta', 'Capacidad', 'CECO', 'Lectura ida', 'Lectura vuelta', 'Estado'],
    ...lista.map((v) => [v.dia, v.turno, v.prov, v.placa, v.ruta, v.cap, v.ceco, lee(v.ida), lee(v.vuelta), ESTADOS[v.estado]])];
  const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })), download: 'Lecturas ' + E.dia + '.csv' });
  a.click(); URL.revokeObjectURL(a.href);
}

function pintar() {
  const foco = document.activeElement && document.activeElement.id === 'busca' ? document.activeElement.selectionStart : null;
  app.textContent = '';
  const aviso = E.aviso && h('div', { class: 'aviso', role: 'alert' }, E.aviso);
  if (!token) {
    const clave = h('input', { type: 'password', autocomplete: 'current-password', placeholder: 'Clave del área', 'aria-label': 'Clave del área' });
    app.append(h('form', { class: 'ingreso', onsubmit: async (e) => {
      e.preventDefault(); const c = clave.value; E.aviso = ''; E.ocupado = true; pintar();
      try { poner((await api('loginArea', c)).token); E.ocupado = false; cargar(); } catch (err) { E.aviso = err.message; E.ocupado = false; pintar(); }
    } }, h('h1', null, 'ECOSAC · Vista del área'), clave, aviso, h('button', { class: 'principal', disabled: E.ocupado }, E.ocupado ? 'Ingresando…' : 'Ingresar')));
    return;
  }
  const cabecera = h('header', null, h('h1', null, 'ECOSAC · Vista del área · Transporte de personal'),
    h('div', { class: 'barra' }, h('button', { onclick: cargar, disabled: E.ocupado }, E.ocupado ? 'Cargando…' : 'Actualizar'),
      h('button', { onclick: () => { api('salir', token).catch(() => {}); poner(null); E.aviso = ''; pintar(); } }, 'Salir')));
  if (!E.datos) { app.append(cabecera, h('main', null, aviso || h('p', null, 'Cargando…'))); return; }
  const d = E.datos, lista = filtrados();
  const n = (e) => lista.filter((v) => v.estado === e).length;
  const base = lista.length - n('pend');
  const kpi = (t, v, c) => h('div', { class: 'kpi' }, h('span', { class: 'gris' }, t), h('b', { class: c || null }, String(v)));
  const dias = [...new Set(d.tramos.map((t) => t[0]))].sort().reverse();
  if (!dias.includes(d.hoy)) dias.unshift(d.hoy);
  const obs = d.observaciones.filter((o) => enPeriodo(o[0]) && coincide(o[1], o[2]));
  const sol = d.solicitudes.filter((o) => coincide(o[1], o[2]));
  const pestana = (k, t) => h('button', { class: E.pestana === k ? 'activo' : null, onclick: () => { E.pestana = k; pintar(); } }, t);
  const simple = (cab, datos, vacio) => tabla(cab.map((c) => [c]), datos.map((f) => h('tr', null, f.map((x, i) => h('td', null, i === 0 && x ? fecha(x) : String(x ?? ''))))), vacio);
  app.append(cabecera, h('main', null, aviso,
    h('div', { class: 'barra' },
      h('select', { value: E.dia, onchange: (e) => { E.dia = e.target.value; pintar(); } },
        h('option', { value: 'todo' }, 'Semana pasada y actual (hasta hoy)'), dias.map((x) => h('option', { value: x }, fecha(x) + (x === d.hoy ? ' · hoy' : '')))),
      h('select', { value: E.turno, onchange: (e) => { E.turno = e.target.value; pintar(); } },
        h('option', { value: '' }, 'Todos los turnos'), [...new Set(d.tramos.map((t) => t[1]))].sort().map((x) => h('option', { value: x }, x))),
      h('input', { id: 'busca', type: 'search', placeholder: 'Buscar proveedor, placa o ruta', value: E.busca, oninput: (e) => { E.busca = e.target.value; pintar(); } })),
    h('div', { class: 'kpis' }, kpi('Viajes programados', lista.length), kpi('Completos', n('ok'), 'ok'), kpi('Parciales', n('medio'), 'medio'),
      kpi('Sin lectura', n('mal'), 'mal'), kpi('% con lectura', base ? Math.round((n('ok') + n('medio')) / base * 100) + '%' : '—')),
    h('div', { class: 'barra' }, pestana('prov', 'Por proveedor'), pestana('viajes', 'Detalle de viajes'),
      pestana('obs', 'Observaciones (' + obs.length + ')'), pestana('sol', 'Unidades solicitadas (' + sol.length + ')')),
    E.pestana === 'prov' ? vistaProveedores(lista) : E.pestana === 'viajes' ? vistaViajes(lista)
      : E.pestana === 'obs' ? simple(['Día', 'Proveedor', 'Placa', 'Tipo', 'Observación', 'Estado'], obs, 'Sin observaciones en este periodo.')
        : simple(['Fecha', 'Proveedor', 'Placa', 'Tipo de vehículo', 'Capacidad', 'Estado'], sol, 'Sin solicitudes.')));
  if (foco != null) { const b = document.getElementById('busca'); b.focus(); b.setSelectionRange(foco, foco); }
}
pintar();
if (token) cargar();
