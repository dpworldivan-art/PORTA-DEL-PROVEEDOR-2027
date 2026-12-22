/* Maqueta: datos de ejemplo. No se conecta a ningún servidor ni guarda nada. */
class Component extends DCLogic {
  state = { tab: null, resp: null, texto: '', obsCap: {}, alta: null, soloFaltan: false, fila: null, busca: '', cond: undefined, datos: { 'ABC-123': { n: 'Juan Pérez', c: '900000000', d: '00000000' } }, form: null, err: '' };
  renderVals() {
    const vista = this.state.tab || this.props.tab || 'hoy';
    const tab = vista === 'cond' ? 'unid' : vista;
    const placaCond = this.state.cond !== undefined ? this.state.cond : (this.props.tab === 'cond' ? 'ABC-123' : null);
    const guardado = this.state.datos[placaCond];
    const form = this.state.form || guardado || { n: '', c: '', d: '' };
    const campo = (k, max) => (e) => this.setState({ err: '', form: { ...form, [k]: max ? e.target.value.replace(/\D/g, '').slice(0, max) : e.target.value } });
    const cerrar = (datos) => this.setState({ cond: null, form: null, err: '', datos: datos || this.state.datos });
    const viajes = [
      { placa: 'ABC-123', horas: '05:30 · 17:30', ruta: 'Piura', cap: 30, ceco: 'CECO-01' },
      { placa: 'DEF-456', horas: '05:30 · 17:30', ruta: 'Sullana', cap: 20, ceco: 'CECO-02' },
      { placa: 'GHI-789', horas: '17:30 · 05:30', ruta: 'Catacaos', cap: 45, ceco: 'CECO-03' }
    ];
    const r = this.state.resp;
    const poner = (p, x) => this.setState({ obsCap: { ...this.state.obsCap, [p]: x } });
    const lista = [['ABC-123', 30, 'Juan Pérez'], ['DEF-456', 20], ['GHI-789', 45], ['JKL-101', 30], ['MNO-202', 30], ['PQR-303', 20], ['STU-404', 45], ['VWX-505', 30], ['YZA-606', 20], ['BCD-707', 30], ['EFG-808', 45], ['HIJ-909', 30]];
    const busca = this.state.busca.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const unidades = lista.filter(([p]) => p.replace('-', '').includes(busca)).map(([placa, cap, conductor]) => {
      const o = this.state.obsCap[placa];
      const fila = this.state.fila === placa;
      return { placa, cap, conductor: this.state.datos[placa] ? 'Conductor: ' + this.state.datos[placa].n : 'Sin conductor',
        conducir: () => this.setState({ cond: placa, form: null, err: '' }), abiertaFila: fila, flecha: fila ? '▾' : '▸',
        alternar: () => this.setState({ fila: fila ? null : placa }), cerrado: !o, abierto: o === 'abierto', enviado: o === 'enviado',
        abrir: () => poner(placa, 'abierto'), enviar: () => poner(placa, 'enviado') };
    });
    const solo = this.state.soloFaltan;
    const lee = (nombre, ok) => ({ texto: (ok ? '✓ ' : '✕ ') + nombre, color: { color: ok ? '#0f5c3a' : '#a42c20' } });
    const fila = (placa, ruta, i, v) => ({ placa, ruta, falta: !i || !v, ida: lee('Ida', i).texto, colorIda: lee('Ida', i).color, salida: lee('Salida', v).texto, colorSalida: lee('Salida', v).color });
    const dias = [
      { fecha: 'Martes 22/12', filas: [fila('ABC-123', 'Piura', true, true), fila('DEF-456', 'Sullana', true, false)] },
      { fecha: 'Lunes 21/12', filas: [fila('ABC-123', 'Piura', true, true), fila('DEF-456', 'Sullana', true, true), fila('GHI-789', 'Catacaos', true, true)] }
    ].map((d) => ({ ...d, filas: solo ? d.filas.filter((f) => f.falta) : d.filas })).filter((d) => d.filas.length);
    const chip = (on) => ({ height: '44px', padding: '0 16px', borderRadius: '22px', border: '1px solid #0f5c3a', fontSize: '14px', fontWeight: 700, background: on ? '#0f5c3a' : '#ffffff', color: on ? '#ffffff' : '#0f5c3a' });
    const menu = [['ini', 'Inicio'], ['hoy', 'Programa'], ['unid', 'Unidades'], ['sem', 'Semana']].map(([id, nombre]) => ({ nombre,
      ir: () => this.setState({ tab: id }),
      estilo: { flex: 1, height: '68px', border: 0, background: 'transparent', fontSize: '15px', fontWeight: tab === id ? 700 : 400, color: tab === id ? '#0f5c3a' : '#4a5750', borderTop: tab === id ? '4px solid #0f5c3a' : '4px solid transparent' } }));
    const titulo = tab === 'ini' ? 'Hola, Transportes Demo' : tab === 'unid' ? 'Mis unidades' : tab === 'sem' ? 'Mi semana'
      : 'Mi programación';
    const resumenHoy = 'Mi programación de hoy';
    return { hoja: !!placaCond, placaCond, hayCond: !!guardado, cNombre: form.n, cCel: form.c, cDni: form.d, condError: this.state.err,
      escribir_cNombre: campo('n'), escribir_cCel: campo('c', 9), escribir_cDni: campo('d', 8), cerrarCond: () => cerrar(),
      guardarCond: () => {
        if (form.n.trim().length < 5) return this.setState({ err: 'Escribe el nombre y apellido.' });
        if (!/^9\d{8}$/.test(form.c)) return this.setState({ err: 'El celular debe tener 9 dígitos y empezar con 9.' });
        if (!/^\d{8}$/.test(form.d)) return this.setState({ err: 'El DNI debe tener 8 dígitos.' });
        cerrar({ ...this.state.datos, [placaCond]: form });
      },
      quitarCond: () => { const d = { ...this.state.datos }; delete d[placaCond]; cerrar(d); },
      titulo, viajes, unidades, menu, dias, total: lista.length, busca: this.state.busca,
      buscar: (e) => this.setState({ busca: e.target.value }),
      altaCerrada: !this.state.alta, altaAbierta: this.state.alta === 'abierta', altaEnviada: this.state.alta === 'enviada',
      abrirAlta: () => this.setState({ alta: 'abierta' }), enviarAlta: () => this.setState({ alta: 'enviada' }),
      verTodo: () => this.setState({ soloFaltan: false }), verFaltan: () => this.setState({ soloFaltan: true }), estiloTodo: chip(!solo), estiloFaltan: chip(solo), resumenHoy, totalViajes: viajes.length + ' viajes · ver detalle →',
      sinRespuesta: !r, escribiendo: r === 'escribe', respondido: r === 'ok' || r === 'obs', texto: this.state.texto,
      conObs: r === 'obs', mensaje: r === 'obs' ? '✓ Observación registrada' : '✓ Programación confirmada',
      todoOk: () => this.setState({ resp: 'ok' }), observar: () => this.setState({ resp: 'escribe' }), volver: () => this.setState({ resp: null }),
      escribir: (e) => this.setState({ texto: e.target.value }), enviar: () => { if (this.state.texto.trim()) this.setState({ resp: 'obs' }); }, esIni: tab === 'ini',
      irHoy: () => this.setState({ tab: 'hoy' }), irUnid: () => this.setState({ tab: 'unid' }), irSem: () => this.setState({ tab: 'sem' }), esHoy: tab === 'hoy', esUnid: tab === 'unid', esSem: tab === 'sem' };
  }
}

iniciar(Component);
