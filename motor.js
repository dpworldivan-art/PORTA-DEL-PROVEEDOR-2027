/* Motor mínimo de plantillas: <sc-if>, <sc-for>, {{ valores }}, onClick y onChange. */
class DCLogic {
  constructor() { this.props = {}; }
  setState(cambios) { Object.assign(this.state, cambios); this.pintar(); }
}

function iniciar(Clase) {
  const app = document.getElementById('app');
  const plantilla = document.getElementById('vista').content;
  const c = new Clase();

  const leer = (datos, ruta) => ruta.trim().split('.').reduce((o, k) => (o == null ? o : o[k]), datos);
  const hueco = (v) => { const m = /^\s*\{\{([^}]*)\}\}\s*$/.exec(v || ''); return m ? m[1] : null; };
  const texto = (t, d) => t.replace(/\{\{([^}]*)\}\}/g, (_, r) => leer(d, r) ?? '');

  function copiar(nodo, d, destino) {
    if (nodo.nodeType === Node.TEXT_NODE) { destino.append(texto(nodo.textContent, d)); return; }
    if (nodo.nodeType !== Node.ELEMENT_NODE) return;
    const nombre = nodo.localName;
    if (nombre === 'sc-if') {
      if (leer(d, hueco(nodo.getAttribute('value')))) nodo.childNodes.forEach((h) => copiar(h, d, destino));
      return;
    }
    if (nombre === 'sc-for') {
      (leer(d, hueco(nodo.getAttribute('list'))) || []).forEach((item) =>
        nodo.childNodes.forEach((h) => copiar(h, { ...d, [nodo.getAttribute('as')]: item }, destino)));
      return;
    }
    const el = document.createElementNS(nodo.namespaceURI, nombre);
    let valor;
    for (const a of nodo.attributes) {
      const r = hueco(a.value);
      if (a.name === 'onclick') { const f = leer(d, r); el.addEventListener('click', f); }
      else if (a.name === 'onchange') { const f = leer(d, r); el.addEventListener('input', f); }
      else if (a.name === 'style' && r !== null) Object.assign(el.style, leer(d, r));
      else if (a.name === 'value') valor = texto(a.value, d);
      else el.setAttribute(a.name, texto(a.value, d));
    }
    nodo.childNodes.forEach((h) => copiar(h, d, el));
    if (valor !== undefined) el.value = valor;
    destino.append(el);
  }

  const campos = () => [...app.querySelectorAll('button, input, textarea, select')];
  c.pintar = () => {
    // conserva lo escrito, el foco y la posición al volver a dibujar
    const foco = campos().indexOf(document.activeElement);
    const cursor = document.activeElement && document.activeElement.selectionStart;
    const sueltos = new Map(campos().filter((e) => e.matches('input, select') && e.getAttribute('aria-label')).map((e) => [e.getAttribute('aria-label'), e.value]));
    const scroll = [...app.querySelectorAll('div')].map((e) => e.scrollTop);
    const nuevo = document.createDocumentFragment();
    const datos = c.renderVals();
    plantilla.childNodes.forEach((n) => copiar(n, datos, nuevo));
    app.replaceChildren(nuevo);
    campos().forEach((e) => { if (e.matches('input, select') && sueltos.has(e.getAttribute('aria-label'))) e.value = sueltos.get(e.getAttribute('aria-label')); });
    app.querySelectorAll('div').forEach((e, i) => { e.scrollTop = scroll[i] || 0; });
    const e = campos()[foco];
    if (e) { e.focus({ preventScroll: true }); try { if (cursor != null) e.setSelectionRange(cursor, cursor); } catch (x) { /* sin cursor */ } }
  };
  // la maqueta abre en Inicio
  c.props.tab = 'ini';
  c.pintar();
}
