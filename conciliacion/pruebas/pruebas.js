// Pruebas de la conciliación (código real de Conciliacion.gs y Trazabilidad.gs) con datos sintéticos.
// Ejecutar: node conciliacion/pruebas/pruebas.js   → termina con código 0 solo si todas pasan.
'use strict';
const { ejecutar } = require('./simulador');

const CLAVE = 'IST.CENTINELA-0a1b2c3d4e5f-' + 'k'.repeat(160);
const CUENTA = 'CUENTA-CORPORATIVA';
const REGISTRO = 'REGISTRO-PRUEBA', CRM = 'CRM-PRUEBA', AGENDA = 'AGENDA-PRUEBA';
const AHORA = '2026-11-28T12:00:00.000Z';
const ID = n => n + '-0000-4000-8000-000000000000';   // GUID sintético

// Mapeos iguales en forma a los reales (Registro N.º 252), con campos y columnas sintéticos.
const accionCot = (servicio, campoFecha, campoComuna, campoHora) => ({ type: 'APP_DEFINED', appDefinedInfo: { inputMapping: {
  spreadsheetId: CRM, sheetId: '202600002', accountId: CUENTA, contentMapping: [
    { index: 0, header: 'ID cotización', value: '{{var("submissionId")}}' },
    { index: 1, header: 'Fecha solicitud', value: '{{var("submissionTime")}}' },
    { index: 2, header: 'ID cliente', value: '{{var("contactId")}}' },
    { index: 3, header: 'Servicio', value: servicio },
    { index: 4, header: 'Fecha evento', value: '{{var("field:' + campoFecha + '")}}' },
    { index: 5, header: 'Hora', value: '{{var("field:' + campoHora + '")}}' },
    { index: 6, header: 'Comuna', value: '{{var("field:' + campoComuna + '")}}' },
    { index: 9, header: 'Estado', value: 'Nueva' }] } } });
const accionCli = () => ({ type: 'APP_DEFINED', appDefinedInfo: { inputMapping: {
  spreadsheetId: CRM, sheetId: '202600001', accountId: CUENTA, contentMapping: [
    { index: 0, header: 'ID cliente', value: '{{var("contactId")}}' },
    { index: 1, header: 'Fecha alta', value: '{{var("submissionTime")}}' }] } } });
const auto = (id, status, revision, creada, acciones) => ({ id, revision: String(revision), createdDate: creada,
  configuration: { status, actions: Object.fromEntries((acciones || []).map((a, i) => ['x' + i, a])) } });

function mundoBase() {
  const envios = [];
  const env = (id, formId, fecha, contactId, respuestas) => { envios.push({ id, formId, createdDate: fecha, contactId, submissions: respuestas }); };
  // Villancicos: 5 reales, 2 mediciones antiguas y 2 pruebas E2E (sus filas ya se vaciaron).
  env(ID('11111111-0001'), 'F-VIL', '2026-10-19T20:28:18.866Z', 'cli-v1', { fecha: '2026-11-05', comuna: 'Comuna Uno', horario: '09:00' });
  env(ID('11111111-0002'), 'F-VIL', '2026-11-09T21:47:57.535Z', 'cli-v2', { fecha: '2026-12-22', comuna: 'Comuna Uno ', horario: '15:30' });
  env(ID('11111111-0003'), 'F-VIL', '2026-11-12T14:32:31.388Z', 'cli-v3', { fecha: '2026-12-12', comuna: 'Peñalolén', horario: '21:00' });
  env(ID('11111111-0004'), 'F-VIL', '2026-11-12T15:54:33.161Z', 'cli-v4', { fecha: '2026-12-17', comuna: 'Comuna Dos', horario: '20:30' });
  env(ID('11111111-0005'), 'F-VIL', '2026-11-25T20:04:05.767Z', 'cli-v5', { fecha: '2026-12-11', comuna: 'Comuna Uno', horario: '09:30' });
  env(ID('22222222-0001'), 'F-VIL', '2026-10-12T21:12:57.447Z', 'cli-m1', { fecha: '2026-10-15', comuna: 'Prueba' });
  env(ID('22222222-0002'), 'F-VIL', '2026-10-13T02:00:22.943Z', 'cli-m2', { fecha: '2026-10-14', comuna: 'Prueba' });
  env(ID('33333333-0001'), 'F-VIL', '2026-11-28T01:17:32.000Z', 'cli-e1', { fecha: '2026-12-30', comuna: 'Santiago' });
  // Corporativo: 3 reales y 1 prueba E2E.
  env(ID('44444444-0001'), 'F-COR', '2026-08-27T15:42:45.786Z', 'cli-c1', { fecha_del_evento: '2026-09-04', comuna_o_ciudad: 'Comuna Tres', espectaculo: 'Servicio A' });
  env(ID('44444444-0002'), 'F-COR', '2026-09-03T14:21:38.618Z', 'cli-c2', { fecha_del_evento: '2026-09-16', comuna_o_ciudad: 'Comuna Uno', espectaculo: 'Servicio A' });
  env(ID('44444444-0003'), 'F-COR', '2026-09-03T17:15:37.258Z', 'cli-c3', { fecha_del_evento: '2026-09-16', comuna_o_ciudad: 'Comuna Uno', espectaculo: 'Servicio A' });
  env(ID('33333333-0002'), 'F-COR', '2026-11-28T01:22:16.000Z', 'cli-e2', { fecha_del_evento: '2026-12-30', comuna_o_ciudad: 'Santiago', espectaculo: 'Servicio A' });
  // General: uno conciliado, uno anterior a su automatización y ninguno reciente.
  env(ID('55555555-0001'), 'F-GEN', '2026-11-22T18:49:06.049Z', 'cli-g1', { servicio: 'Servicio B', fecha_g: '2027-02-13', comuna_g: 'Comuna Cuatro' });
  env(ID('55555555-0002'), 'F-GEN', '2026-10-01T10:00:00.000Z', 'cli-g2', { servicio: 'Servicio B', fecha_g: '2026-10-20', comuna_g: 'Comuna Cuatro' });

  const cot = [['ID cotización', 'Fecha solicitud', 'ID cliente', 'Servicio', 'Fecha evento', 'Hora', 'Comuna', 'Duración', 'Precio', 'Estado']];
  const fila = (s, servicio, fecha, comuna) => cot.push([s.id, s.createdDate, s.contactId, servicio, fecha, '', comuna, '', '', 'Nueva']);
  const S = id => envios.find(e => e.id === ID(id));
  fila(S('55555555-0001'), 'Servicio B', '2027-02-13', 'Comuna Cuatro');
  fila(S('44444444-0001'), 'Servicio A', '2026-09-04', 'comuna tres');          // mayúsculas distintas: no es diferencia
  fila(S('44444444-0002'), 'Servicio A', '2026-09-16', 'Comuna Uno');
  fila(S('44444444-0003'), 'Servicio A', '2026-09-16', 'Comuna Uno');
  fila(S('11111111-0001'), 'Villancicos', '2026-11-05', 'Comuna Uno');
  fila(S('11111111-0002'), 'Villancicos', '2026-12-22', 'Comuna Uno ');
  fila(S('11111111-0003'), 'Villancicos', '2026-12-12', 'Penalolen');             // sin tilde: no es diferencia
  fila(S('11111111-0004'), 'Villancicos', '2026-12-17', 'Comuna Dos');
  cot.push(['EM-20261104-01', '2026-11-04T11:50:30.000Z', 'CL-EM-20261104-01', 'Villancicos', '2026-12-16', '', 'Santiago', '', '', 'Enviada']);
  fila(S('11111111-0005'), 'Villancicos', '11-12-2026', 'Comuna Uno');            // fecha en otro formato: no es diferencia
  cot.push(['', '', '', '', '', '', '', '', '', '']);                               // fila vaciada por una limpieza
  const cli = [['ID cliente', 'Fecha alta']].concat(['cli-g1', 'cli-g1', 'cli-c1', 'cli-c2', 'cli-c3', 'cli-v1', 'cli-v2', 'cli-v3', 'cli-v4', 'cli-v5', 'CL-EM-20261104-01'].map(c => [c, '']));

  return {
    ahora: AHORA, props: { WIX_API_KEY: CLAVE }, envios, registroId: REGISTRO, gmail: [],
    automatizaciones: {
      'A-GEN': auto('A-GEN', 'ACTIVE', 3, '2026-10-16T19:07:04.746Z', [accionCot('{{var("field:servicio")}}', 'fecha_g', 'comuna_g', 'hora_g'), accionCli()]),
      'A-VIL': auto('A-VIL', 'ACTIVE', 4, '2026-11-20T22:22:45.486Z', [accionCot('Villancicos', 'fecha', 'comuna', 'horario'), accionCli()]),
      'A-COR': auto('A-COR', 'ACTIVE', 4, '2026-11-20T22:22:45.693Z', [accionCli(), accionCot('{{var("field:espectaculo")}}', 'fecha_del_evento', 'comuna_o_ciudad', 'hora_c')]),
      'A-CUE': auto('A-CUE', 'ACTIVE', 3, '2026-08-01T00:00:00Z', [{ type: 'APP_DEFINED', appDefinedInfo: { inputMapping: { spreadsheetId: 'QUINTA', sheetId: '0', accountId: CUENTA,
        contentMapping: [{ index: 0, header: 'Nombre', value: 'x' }, { index: 1, header: 'Telefono', value: 'x' }, { index: 2, header: 'Fecha', value: 'x' }] } } }]),
      'A-BOL': auto('A-BOL', 'ACTIVE', 3, '2026-08-01T00:00:00Z', []),
      'A-MAS': auto('A-MAS', 'INACTIVE', 4, '2026-08-01T00:00:00Z', []),
      'A-VIP': auto('A-VIP', 'INACTIVE', 3, '2026-08-01T00:00:00Z', [])
    },
    libros: {
      [REGISTRO]: [{ nombre: 'Conciliación', id: 1, filas: [['Fecha de control', 'Ventana', 'Formulario', 'Envíos', 'Con fila', 'Sin fila', 'Alerta', 'Estado', 'Observaciones', 'Origen']] },
                   { nombre: 'Registro', id: 2, filas: [['N.º']] }],
      [CRM]: [{ nombre: 'Clientes', id: 202600001, filas: cli }, { nombre: 'Cotizaciones', id: 202600002, filas: cot },
              { nombre: 'Reservas', id: 3, filas: [['ID reserva', 'Cot', 'Cli', 'Serv', 'F', 'H', 'C', 'Estado'], ['R-2026-002', '', '', '', '', '', '', 'Confirmada']] },
              { nombre: 'Pagos', id: 4, filas: [['ID pago']] }, { nombre: 'Control', id: 5, filas: [['Control de trazabilidad']] }],
      [AGENDA]: [{ nombre: 'TEMPORADA ARTISTAS', id: 6, filas: [['FECHA', 'HORARIO', '', '', '', '', '', '', 'VALOR', '', '', '', '', '', '', '', 'ID RESERVA'],
                                                               ['27/11', '20:00', '', '', '', '', '', '', '190000', '', '', '', '', '', '', '', 'R-2026-002']] }],
      QUINTA: [{ nombre: 'Hoja 1', id: 0, filas: [['Nombre', 'Telefono', 'Fecha'], ['persona sintetica', '+56 9 0000 0001', '5 de diciembre']] }]
    }
  };
}

function configuracion(ajuste) {
  const c = {
    WIX_SITE_ID: 'SITIO-PRUEBA', REGISTRO_ID: REGISTRO, PESTANA_CONCILIACION: 'Conciliación', CORREO_ALERTAS: 'alertas@prueba.invalid',
    EXCLUIDOS: { envios: [ID('22222222-0001'), ID('22222222-0002'), ID('33333333-0001'), ID('33333333-0002')], avisos: [] },
    AUTOMATIZACIONES: [
      { nombre: 'CRM — Nuevas cotizaciones web', id: 'A-GEN', formId: 'F-GEN', esperado: { status: 'ACTIVE', revision: '3', cuentas: CUENTA } },
      { nombre: 'Formularios Cuecas', id: 'A-CUE', esperado: { status: 'ACTIVE', revision: '3', cuentas: CUENTA } },
      { nombre: 'Reserva Boleros', id: 'A-BOL', esperado: { status: 'ACTIVE', revision: '3' } },
      { nombre: 'CRM — Villancicos', id: 'A-VIL', formId: 'F-VIL', controles: 'completos', esperado: { status: 'ACTIVE', revision: '4', cuentas: CUENTA } },
      { nombre: 'CRM — Corporativo', id: 'A-COR', formId: 'F-COR', controles: 'completos', esperado: { status: 'ACTIVE', revision: '4', cuentas: CUENTA } },
      { nombre: 'Mariachis Santiago', id: 'A-MAS', esperado: { status: 'INACTIVE', revision: '4' } },
      { nombre: 'Mariachi Vip', id: 'A-VIP', esperado: { status: 'INACTIVE', revision: '3' } }
    ],
    TRAZABILIDAD: { CRM_ID: CRM, AGENDA_ID: AGENDA, PESTANA_AGENDA: 'TEMPORADA ARTISTAS', PESTANA_CONTROL: 'Control',
      COLUMNAS: { fecha: 1, hora: 2, valor: 9, id: 17 }, ANIO_TEMPORADA: 2026, MES_INICIO_TEMPORADA: 9, INICIO_CONTROL: '2026-11-23' }
  };
  return ajuste ? ajuste(c) || c : c;
}

let ok = 0, total = 0;
const fallidas = [];
function check(nombre, cond, extra) {
  total++;
  if (cond) ok++; else fallidas.push(nombre);
  console.log((cond ? '  ✔ ' : '  ✘ ') + nombre + (cond || extra === undefined ? '' : '\n      ' + JSON.stringify(extra).slice(0, 400)));
}
const form = (r, nombre) => r.salida.formularios.find(f => f.nombre === nombre);
const filasConc = m => m.libros[REGISTRO][0].filas.slice(1);
const PROPS_PERMITIDAS = /^(WIX_API_KEY|MODO|ALERTADOS|FILAS_USADAS|ULTIMA_REVISION|EJECUCIONES|ERRORES|LATIDO|ULTIMO_ERROR|ULTIMA_EJECUCION|TRAZ_EVENTOS|BASE_.+)$/;
const sinViolaciones = m => m.violaciones.length === 0 && m.escrituras.every(e => e.libro === REGISTRO && e.hoja === 'Conciliación');

console.log('1) Línea base del Registro N.º 252 a 254 (validación de solo lectura)');
let m = mundoBase();
let r = ejecutar(m, 'validacionSoloLectura', configuracion(), 400);
check('Sin error', !r.error, r.error);
check('Villancicos: 5 de 5 reales conciliados con los 7 controles; 3 pruebas excluidas por ID exacto', form(r, 'CRM — Villancicos').conciliados === 5 && form(r, 'CRM — Villancicos').exigibles === 5 && form(r, 'CRM — Villancicos').excluidos === 3, form(r, 'CRM — Villancicos'));
check('Corporativo: 3 de 3 reales conciliados; 1 prueba E2E excluida', form(r, 'CRM — Corporativo').conciliados === 3 && form(r, 'CRM — Corporativo').excluidos === 1, form(r, 'CRM — Corporativo'));
check('Sin alertas: ni falsas por formato (mayúsculas, tildes, espacios, fecha DD-MM-AAAA) ni por las pruebas vaciadas', r.salida.alertas.length === 0, r.salida.alertas);
check('General sigue con su criterio: 1 conciliado y 1 fuera de cobertura', form(r, 'CRM — Nuevas cotizaciones web').conciliados === 1 && form(r, 'CRM — Nuevas cotizaciones web').fueraDeCobertura === 1, form(r, 'CRM — Nuevas cotizaciones web'));
check('Las 7 automatizaciones coinciden con lo esperado (Villancicos y Corporativo ACTIVE rev. 4)', r.salida.automatizaciones.length === 7 && r.salida.automatizaciones.every(a => !a.cambio), r.salida.automatizaciones);
check('Trazabilidad sigue funcionando (controles 7 a 9 en 0)', r.salida.trazabilidad && r.salida.trazabilidad.control7 === 0 && r.salida.trazabilidad.control8 === 0, r.salida.trazabilidad);
check('Validación: no escribe filas, no envía correos y no guarda estado', m.escrituras.length === 0 && m.correos.length === 0 && Object.keys(m.props).join() === 'WIX_API_KEY' && sinViolaciones(m));

console.log('2) Simulaciones: faltante, duplicado y diferencias de datos');
const casos = [
  ['faltante en Cotizaciones → control 4', w => { const c = w.libros[CRM][1].filas; c.splice(c.findIndex(f => f[0] === ID('11111111-0003')), 1); }, 'CRM — Villancicos', 4],
  ['ID repetido en Cotizaciones → control 6', w => { const c = w.libros[CRM][1].filas; c.push(c.find(f => f[0] === ID('11111111-0002')).slice()); }, 'CRM — Villancicos', 6],
  ['comuna distinta → control 7', w => { w.libros[CRM][1].filas.find(f => f[0] === ID('44444444-0002'))[6] = 'Otra Comuna'; }, 'CRM — Corporativo', 7],
  ['fecha del evento distinta → control 7', w => { w.libros[CRM][1].filas.find(f => f[0] === ID('11111111-0004'))[4] = '2026-12-18'; }, 'CRM — Villancicos', 7],
  ['servicio distinto → control 7', w => { w.libros[CRM][1].filas.find(f => f[0] === ID('44444444-0003'))[3] = 'Servicio Z'; }, 'CRM — Corporativo', 7],
  ['fecha de recepción distinta → control 2', w => { w.libros[CRM][1].filas.find(f => f[0] === ID('11111111-0001'))[1] = '2026-10-20T20:28:18.866Z'; }, 'CRM — Villancicos', 2],
  ['cliente sin fila en Clientes → control 3', w => { const c = w.libros[CRM][0].filas; c.splice(c.findIndex(f => f[0] === 'cli-v4'), 1); }, 'CRM — Villancicos', 3],
  ['cotización vinculada a otro cliente → control 5', w => { w.libros[CRM][1].filas.find(f => f[0] === ID('44444444-0001'))[2] = 'cli-otro'; }, 'CRM — Corporativo', 5]
];
casos.forEach(([nombre, mutar, formulario, control]) => {
  const w = mundoBase(); mutar(w);
  const rr = ejecutar(w, 'validacionSoloLectura', configuracion(), 400);
  const f = form(rr, formulario);
  const textos = rr.salida.alertas.join(' ');
  check(nombre + ': 1 alerta, solo de ese control y sin datos personales', rr.salida.alertas.length === 1 && f.porControl[control] === 1 &&
    !/Otra Comuna|Comuna (Uno|Dos|Tres|Cuatro)|Servicio [AZ]|Peñalol|2026-12-1[78]|cli-/.test(textos), { alertas: rr.salida.alertas, porControl: f.porControl });
});
m = mundoBase(); m.envios.push({ id: ID('11111111-0009'), formId: 'F-VIL', createdDate: '2026-11-28T11:45:00.000Z', contactId: 'cli-x', submissions: { fecha: '2026-12-20', comuna: 'X' } });
r = ejecutar(m, 'validacionSoloLectura', configuracion(), 400);
check('Envío de hace 15 minutos sin fila: «reciente», todavía no alerta', r.salida.alertas.length === 0 && form(r, 'CRM — Villancicos').recientes === 1);
m.ahora = '2026-11-28T12:30:00.000Z';
r = ejecutar(m, 'validacionSoloLectura', configuracion(), 400);
check('Pasados 30 minutos sin fila: alerta de control 4 (y 3, porque tampoco hay cliente)', r.salida.alertas.length === 2 && form(r, 'CRM — Villancicos').sinFila === 1, r.salida.alertas);
m = mundoBase();
r = ejecutar(m, 'validacionSoloLectura', configuracion(c => { c.EXCLUIDOS.envios = []; }), 400);
check('Sin la lista de exclusiones, las 2 mediciones y las 2 pruebas E2E sí alertarían (la exclusión es la que evita la alerta falsa)', form(r, 'CRM — Villancicos').exigibles === 8 && form(r, 'CRM — Corporativo').exigibles === 4 && r.salida.alertas.length > 0);
m = mundoBase();
r = ejecutar(m, 'validacionSoloLectura', configuracion(c => { c.EXCLUIDOS.envios = c.EXCLUIDOS.envios.map(x => x.slice(0, 8)); }), 400);
check('La exclusión es por ID exacto: un ID parcial no excluye', form(r, 'CRM — Villancicos').excluidos === 0);

console.log('3) Correos: modo sombra (predeterminado) y producción, sin repeticiones');
const conFalta = () => { const w = mundoBase(); const c = w.libros[CRM][1].filas; c.splice(c.findIndex(f => f[0] === ID('11111111-0003')), 1); return w; };
m = conFalta();
r = ejecutar(m, 'conciliar', configuracion());
check('Sombra: conciliar detecta la falta, escribe 1 fila y no envía correos', !r.error && r.salida.alertas.length === 1 && m.correos.length === 0 && filasConc(m).length === 1 && /sombra/.test(filasConc(m)[0][9]), { error: r.error, correos: m.correos.length, filas: filasConc(m) });
r = ejecutar(m, 'resumenDiario', configuracion());
check('Sombra: el resumen diario escribe filas y latido, sin correos', !r.error && m.correos.length === 0 && filasConc(m).some(f => /latido/.test(f[8]) && /SOMBRA/.test(f[8])));
m = conFalta(); m.props.MODO = 'PRODUCCION';
ejecutar(m, 'conciliar', configuracion());
ejecutar(m, 'conciliar', configuracion());
ejecutar(m, 'conciliar', configuracion());
check('Producción: 3 ejecuciones con la misma incidencia → 1 solo correo de alerta y 1 sola fila', m.correos.filter(c => /^ALERTA/.test(c.asunto)).length === 1 && filasConc(m).filter(f => f[6] === 'SÍ').length === 1, { correos: m.correos.map(c => c.asunto), filas: filasConc(m).length });
ejecutar(m, 'resumenDiario', configuracion());
check('Producción: el resumen diario envía su correo, pero no repite la alerta ya enviada', m.correos.filter(c => /^ALERTA/.test(c.asunto)).length === 1 && m.correos.filter(c => /^Conciliación diaria/.test(c.asunto)).length === 1);
check('La incidencia queda en ALERTADOS con su clave de control', JSON.parse(m.props.ALERTADOS).includes('c4:' + ID('11111111-0003')));
m = mundoBase(); m.props.MODO = 'PRODUCCION';
ejecutar(m, 'conciliar', configuracion());
check('Producción sin incidencias: ningún correo', m.correos.length === 0);
m = mundoBase(); m.props.MODO = 'produccion';
ejecutar(m, 'conciliar', configuracion(c => { c.EXCLUIDOS.envios = []; }));
check('Un valor de MODO distinto de «PRODUCCION» exacto no activa los correos', m.correos.length === 0);

console.log('4) Automatizaciones');
m = mundoBase(); m.props.MODO = 'PRODUCCION'; m.automatizaciones['A-VIL'].revision = '5';
ejecutar(m, 'conciliar', configuracion()); ejecutar(m, 'conciliar', configuracion());
check('Cambio de revisión de Villancicos → 1 alerta, sin repetirla en la siguiente ejecución', m.correos.length === 1 && /revisión 4 → 5/.test(m.correos[0].cuerpo), m.correos.map(c => c.cuerpo));
m = mundoBase(); m.automatizaciones['A-COR'].configuration.status = 'INACTIVE';
r = ejecutar(m, 'validacionSoloLectura', configuracion(), 400);
check('Corporativo desactivado → se informa el cambio y pasa a «solo recuento»', r.salida.automatizaciones.find(a => a.nombre === 'CRM — Corporativo').cambio === 'estado ACTIVE → INACTIVE' && form(r, 'CRM — Corporativo').inactiva);

console.log('5) Errores de Wix y la clave');
for (const [funcion, falla, modo] of [['conciliar', { codigo: 401, eco: true }, 'PRODUCCION'], ['resumenDiario', { codigo: 401, eco: true }, 'PRODUCCION'],
  ['conciliar', { codigo: 503, eco: true }, 'PRODUCCION'], ['conciliar', 'red', 'PRODUCCION'], ['conciliar', { codigo: 401, eco: true }, null],
  ['validacionSoloLectura', { codigo: 401, eco: true }, 'PRODUCCION'], ['diagnosticoCredenciales', { codigo: 401, eco: true }, 'PRODUCCION']]) {
  const w = mundoBase(); w.fallaWix = falla; if (modo) w.props.MODO = modo;
  const rr = ejecutar(w, funcion, configuracion());
  const otras = Object.keys(w.props).filter(k => k !== 'WIX_API_KEY').map(k => w.props[k]).join('\n');
  const todo = [JSON.stringify(filasConc(w)), JSON.stringify(w.correos), w.registros.join('\n'), String(rr.error), JSON.stringify(rr.salida), otras].join('\n');
  check(funcion + ' con falla ' + JSON.stringify(falla) + ' (' + (modo || 'sombra') + '): la clave no aparece en filas, correos, registros, errores ni propiedades', todo.indexOf('CENTINELA') === -1);
}
m = mundoBase(); m.props.MODO = 'PRODUCCION'; m.fallaWix = { codigo: 401, eco: true };
ejecutar(m, 'conciliar', configuracion()); ejecutar(m, 'conciliar', configuracion());
check('El mismo error dos veces → 1 solo correo de error (silencio de 6 horas)', m.correos.filter(c => /^ERROR/.test(c.asunto)).length === 1);
m = mundoBase(); m.fallaWix = { codigo: 401, eco: true };
ejecutar(m, 'conciliar', configuracion());
check('En sombra, un error deja su fila en «Conciliación» y no envía correo', m.correos.length === 0 && filasConc(m).some(f => f[6] === 'ERROR'));

console.log('6) Escrituras permitidas');
const mundos = [];
for (const [funcion, prep] of [['conciliar', null], ['resumenDiario', null], ['conciliar', 'falta'], ['resumenDiario', 'produccion'], ['pruebaAlertaControlada', null], ['diagnosticoCredenciales', null]]) {
  const w = prep === 'falta' ? conFalta() : mundoBase(); if (prep === 'produccion') w.props.MODO = 'PRODUCCION';
  const antes = JSON.stringify(w.libros[CRM]) + JSON.stringify(w.libros[AGENDA]) + JSON.stringify(w.libros.QUINTA) + JSON.stringify(w.libros[REGISTRO][1]);
  const rr = ejecutar(w, funcion, configuracion());
  const despues = JSON.stringify(w.libros[CRM]) + JSON.stringify(w.libros[AGENDA]) + JSON.stringify(w.libros.QUINTA) + JSON.stringify(w.libros[REGISTRO][1]);
  mundos.push(w);
  check(funcion + (prep ? ' (' + prep + ')' : '') + ': Clientes, Cotizaciones, Reservas, Pagos, Control, agenda y pestaña Registro quedan idénticos', !rr.error && antes === despues && sinViolaciones(w), { error: rr.error, violaciones: w.violaciones });
}
check('Solo se escribe en «Conciliación» del Registro', mundos.every(w => w.escrituras.every(e => e.libro === REGISTRO && e.hoja === 'Conciliación')));
check('Solo se guardan propiedades técnicas (estado de conciliación y última ejecución)', mundos.every(w => Object.keys(w.props).every(k => PROPS_PERMITIDAS.test(k))), mundos.map(w => Object.keys(w.props)));
check('Se registra la última ejecución', JSON.parse(mundos[0].props.ULTIMA_EJECUCION).correo === 'SOMBRA' && !!mundos[0].props.LATIDO);
m = mundoBase();
ejecutar(m, 'resumenDiario', configuracion()); ejecutar(m, 'resumenDiario', configuracion());
check('Idempotencia: dos resúmenes el mismo día dejan un solo latido', filasConc(m).filter(f => /latido:/.test(f[8])).length === 1);

console.log('7) Activadores bloqueados en esta fase');
m = mundoBase();
r = ejecutar(m, 'instalarActivadores', configuracion());
check('instalarActivadores() se niega sin ACTIVADORES_AUTORIZADOS = SI', /no autorizados/.test(r.error || '') && !(m.activadores || []).length);
m = mundoBase(); m.props.ACTIVADORES_AUTORIZADOS = 'SI';
r = ejecutar(m, 'instalarActivadores', configuracion());
check('Con la autorización explícita instala exactamente 2 activadores', !r.error && m.activadores.length === 2);

console.log('8) Formulario antiguo (regresión del emparejamiento por aviso)');
m = mundoBase(); m.gmail = [
  { id: 'aviso-1', asunto: 'Nuevo envío de Reserva Cueca', fecha: new Date('2026-11-27T10:00:00Z'), cuerpo: 'Nombre : Persona Sintetica\nNumero de Celular : +56 9 0000 0001\nFecha de tu Evento : Sábado 5 de diciembre\n' },
  { id: 'aviso-2', asunto: 'Nuevo envío de Reserva Cueca', fecha: new Date('2026-11-27T11:00:00Z'), cuerpo: 'Nombre : Otra Persona\nNumero de Celular : +56 9 0000 0002\nFecha de tu Evento : 6 de diciembre\n' }];
r = ejecutar(m, 'validacionSoloLectura', configuracion(c => { c.AUTOMATIZACIONES[1].legado = { asuntoAviso: 'Nuevo envío de Reserva Cueca', columnas: { telefono: 'Telefono', fecha: 'Fecha', nombre: 'Nombre' } }; }), 7);
check('Cuecas: 1 aviso conciliado por teléfono y fecha y 1 sin fila', form(r, 'Formularios Cuecas').conciliados === 1 && form(r, 'Formularios Cuecas').sinFila === 1, form(r, 'Formularios Cuecas'));

console.log('9) Funciones ejecutables desde el editor (sin parámetros), destinatario y estado de instalación');
const { CODIGO } = require('./simulador');
const publicas = (CODIGO.match(/^function ([A-Za-z0-9]+)\s*\(/gm) || []).map(x => /function (\w+)/.exec(x)[1]);
check('Funciones públicas del proyecto: las 8 de la guía', JSON.stringify(publicas.slice().sort()) === JSON.stringify(['conciliar', 'desinstalarActivadores', 'diagnosticoCredenciales', 'instalarActivadores',
  'pruebaAlertaControlada', 'resumenDiario', 'validacion400', 'validacionSoloLectura']), publicas);
for (const f of ['validacion400', 'validacionSoloLectura', 'diagnosticoCredenciales', 'pruebaAlertaControlada', 'resumenDiario', 'conciliar', 'desinstalarActivadores']) {
  const w = mundoBase();
  const rr = ejecutar(w, f, configuracion());
  check(f + '() corre sin parámetros, sin error y sin escribir fuera de «Conciliación»', !rr.error && sinViolaciones(w), rr.error);
}
m = mundoBase();
r = ejecutar(m, 'validacion400', configuracion());
check('validacion400(): revisa 400 días, no escribe, no envía y deja un resumen legible en el registro', new Date(r.salida.desde).getTime() === new Date(AHORA).getTime() - 400 * 86400000 &&
  m.escrituras.length === 0 && m.correos.length === 0 && Object.keys(m.props).join() === 'WIX_API_KEY' && /VALIDACIÓN DE SOLO LECTURA/.test(m.registros.join('\n')) && /5 de 5 conciliados con los 7 controles/.test(m.registros.join('\n')), m.registros);
check('El resumen de validacion400() no contiene datos personales', !/cli-|Comuna (Uno|Dos|Tres)|Peñalol|Servicio [AB]/.test(m.registros.join('\n')));
m = mundoBase();
r = ejecutar(m, 'diagnosticoCredenciales', configuracion());
check('Diagnóstico: modo SOMBRA, 0 activadores, sin autorización de activadores y solo nombres de propiedades', r.salida.correo === 'SOMBRA (sin correos)' && r.salida.activadores.length === 0 &&
  r.salida.activadoresAutorizados === 'NO' && JSON.stringify(r.salida.propiedades) === '["WIX_API_KEY"]' && r.salida.configuracion === 'OK' && /OK/.test(r.salida.crm) && /OK/.test(r.salida.agenda), r.salida);
check('Diagnóstico: la clave no aparece, solo su largo', JSON.stringify(r.salida).indexOf('CENTINELA') === -1 && /configurada \(\d+ caracteres\)/.test(r.salida.clave));
m = mundoBase();
ejecutar(m, 'pruebaAlertaControlada', configuracion()); ejecutar(m, 'pruebaAlertaControlada', configuracion());
check('pruebaAlertaControlada() ×2: 2 correos, todos solo a CORREO_ALERTAS, y 1 fila «PRUEBA» marcada como sombra', m.correos.length === 2 && m.correos.every(c => c.para === 'alertas@prueba.invalid') &&
  filasConc(m).filter(f => f[6] === 'PRUEBA').length === 1 && /sombra/.test(filasConc(m)[0][9]), { correos: m.correos, filas: filasConc(m) });
for (const malo of ['a@prueba.invalid,b@otro.invalid', 'a@prueba.invalid; b@otro.invalid', 'Nombre <a@prueba.invalid>', 'sin-arroba']) {
  const w = mundoBase();
  const rr = ejecutar(w, 'pruebaAlertaControlada', configuracion(c => { c.CORREO_ALERTAS = malo; }));
  check('CORREO_ALERTAS «' + malo + '» se rechaza antes de escribir o enviar', /una sola dirección/.test(rr.error || '') && w.correos.length === 0 && filasConc(w).length === 0);
}
m = mundoBase();
r = ejecutar(m, 'conciliar', configuracion(c => { c.CORREO_ALERTAS = 'a@x.invalid,b@y.invalid'; }));
check('conciliar() también se niega con varios destinatarios', /una sola dirección/.test(r.error || ''));

console.log('\nResultado: ' + ok + ' de ' + total + (fallidas.length ? '\nFallidas: ' + fallidas.join(' | ') : ''));
process.exitCode = ok === total ? 0 : 1;
