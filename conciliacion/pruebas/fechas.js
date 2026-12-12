// Pruebas de la versión 3.3 de Trazabilidad.gs: fecha real de la celda cuando el texto mostrado no se reconoce y aviso
// explícito de las fechas que siguen ilegibles. Corre el código real en el simulador y compara las identidades con la
// versión 3.2 (commit 30014fa, la instalada). Datos sintéticos: fechas, horas y valores de ejemplo; las columnas
// personales llevan valores ficticios para comprobar que nunca llegan a avisos, claves, estado ni filas.
// Ejecutar: node conciliacion/pruebas/fechas.js   → termina con código 0 solo si todas pasan.
'use strict';
const path = require('path');
const { execSync } = require('child_process');
const { ejecutar, fechaLocal } = require('./simulador');

const SCL = 'America/Santiago', MAD = 'Europe/Madrid';
const REGISTRO = 'REGISTRO-PRUEBA', CRM = 'CRM-PRUEBA', AGENDA = 'AGENDA-PRUEBA';
const CLAVE = 'IST.CENTINELA-fechas-' + 'k'.repeat(40);
const AHORA = '2026-12-12T15:00:00.000Z';
// Estado de las Propiedades informado en el Registro N.º 272 (validación del 03-12-2026): 8 claves y 4 pendientes.
const ALERTADOS_272 = ['traz:8:116:27-11-2026', 'traz:8:118:27-11-2026', 'traz:8:122:03-12-2026', 'traz:8:124:18-12-2026',
  'traz:8:2026-11-27|12:00|130000#1', 'traz:8:2026-11-27|21:00|100000#2', 'traz:8:2026-12-03|19:00|400000#3', 'traz:8:2026-12-18|15:00|200000#4'];
const TRAZ_272 = { seq: 4, p: { '8|2026-11-27|12:00|130000': [1, 1], '8|2026-11-27|21:00|100000': [1, 1],
  '8|2026-12-03|19:00|400000': [1, 1], '8|2026-12-18|15:00|200000': [1, 1] } };
const PERSONALES = /Sintétic|0000 0|Ficticia/;
// Versión 3.2, tal como está instalada, para comparar identidades.
const DIR = path.join(__dirname, '..');
const CODIGO_32 = ['Conciliacion.gs', 'Trazabilidad.gs'].map(f => execSync('git show 30014fa:conciliacion/' + f, { cwd: DIR, encoding: 'utf8' })).join('\n');

let sec = 0;
function fila(fecha, hora, valor, id) {
  sec++;
  const r = new Array(17).fill('');
  r[0] = fecha === undefined ? '' : fecha; r[1] = hora || ''; r[2] = 'Comuna Ficticia'; r[3] = '+56 9 0000 0' + String(sec % 1000).padStart(3, '0');
  r[4] = 'Persona Sintética ' + sec; r[5] = 'Calle Ficticia ' + sec; r[8] = valor || ''; r[16] = id || '';
  return r;
}
const dia = (a, m, d, hh, mm, tz) => fechaLocal(a, m, d, hh || 0, mm || 0, tz || SCL);   // como entrega Apps Script una fecha
const celda = (mostrar, valor) => ({ mostrar, valor });                               // texto mostrado + valor real
const VIE = () => celda('vie 04-12-2026', dia(2026, 12, 4));                         // fecha real con formato «ddd dd-mm-yyyy»
const ENCABEZADO = ['FECHA', 'HORARIO', 'COMUNA', 'FONO', 'NOMBRE', 'DIRECCION', 'COMUNA', 'ESPECTACULO', 'VALOR', 'ANTICIPO', 'ARTISTA', 'AUTO', 'COMISION', '', '', '', 'ID RESERVA'];
function agendaBase() {
  return [ENCABEZADO,
    fila('15/09', '', '200000'),                    // fila 2: anterior a INICIO_CONTROL
    fila('27/11', '12:00', '130000'),               // fila 3: pendiente ya avisado (#1)
    fila('27/11', '20:00', '190000', 'R-2026-002'), // fila 4
    fila('27/11', '21:00', '100000'),               // fila 5: pendiente ya avisado (#2)
    fila('29/11', '17:00', '90000', 'R-2026-003'),  // fila 6
    fila('3/12', '19:00', '400000'),                // fila 7: pendiente ya avisado (#3)
    fila(VIE(), '22:00', '$90.000'),                // fila 8: el caso del 04-12
    fila('13/12', '15:00', '200000'),               // fila 9: cubierta por EXC-2026-003
    fila('18/12', '15:00', '200000')];              // fila 10: pendiente ya avisado (#4)
}
const CONTROL = () => [['Control de trazabilidad', 'Resultado'], [],
  ['ID excepción', 'Fecha en la agenda', 'Hora', 'Valor', 'Espectáculo', 'Fila de la agenda', 'Motivo', 'Estado'],
  ['EXC-2026-003', '13/12', '15:00', '200000', 'x', '0', 'm', 'Vigente'],
  ['EXC-2026-004', '18/12', '15:00', '160000', 'x', '0', 'm', 'Anulada — incorporada']];
function mundo(filas, opciones) {
  const o = opciones || {};
  return {
    ahora: AHORA, envios: [], registroId: REGISTRO, gmail: [], automatizaciones: {}, codigo: o.codigo,
    props: Object.assign({ WIX_API_KEY: CLAVE, MODO: 'SOMBRA', ALERTADOS: JSON.stringify(ALERTADOS_272) }, o.sinEstado ? {} : { TRAZ_EVENTOS: JSON.stringify(TRAZ_272) }),
    zonas: { [AGENDA]: o.zona || SCL, [CRM]: SCL },
    libros: {
      [REGISTRO]: [{ nombre: 'Conciliación', id: 1, filas: [['Fecha de control', 'Ventana', 'Formulario', 'Envíos', 'Con fila', 'Sin fila', 'Alerta', 'Estado', 'Observaciones', 'Origen']] }],
      [CRM]: [{ nombre: 'Reservas', id: 3, filas: [['ID reserva', 'ID cotización', 'ID cliente', 'Servicio', 'Fecha evento', 'Hora', 'Comuna', 'Estado']].concat(o.sinReservas ? [] : [
                                                   ['R-2026-002', 'COT-1', 'CLI-1', 'Servicio sintético', '2026-11-27', '20:00:00', 'Comuna Ficticia', 'Realizada'],
                                                   ['R-2026-003', 'COT-2', 'CLI-2', 'Servicio sintético', '2026-11-29', '17:00:00', 'Comuna Ficticia', 'Realizada']]) },
              { nombre: 'Control', id: 5, filas: o.control || CONTROL() }],
      [AGENDA]: [{ nombre: 'TEMPORADA ARTISTAS', id: 6, filas: filas || agendaBase() }]
    }
  };
}
// Agenda mínima con solo las filas de la prueba: sin reservas ni estado previo.
const mini = (filas, o) => mundo([ENCABEZADO].concat(filas), Object.assign({ sinReservas: true, sinEstado: true }, o));
const cfg = () => ({ WIX_SITE_ID: 'SITIO-PRUEBA', REGISTRO_ID: REGISTRO, PESTANA_CONCILIACION: 'Conciliación', CORREO_ALERTAS: 'alertas@prueba.invalid',
  EXCLUIDOS: { envios: [], avisos: [] }, AUTOMATIZACIONES: [],
  TRAZABILIDAD: { CRM_ID: CRM, AGENDA_ID: AGENDA, PESTANA_AGENDA: 'TEMPORADA ARTISTAS', PESTANA_CONTROL: 'Control',
    COLUMNAS: { fecha: 1, hora: 2, valor: 9, id: 17 }, ANIO_TEMPORADA: 2026, MES_INICIO_TEMPORADA: 9, INICIO_CONTROL: '2026-11-23' } });
const T = cfg().TRAZABILIDAD;
const agenda = m => m.libros[AGENDA][0].filas;
const filasTraz = m => m.libros[REGISTRO][0].filas.slice(1).filter(f => /^Trazabilidad/.test(f[2]));
const estado = m => JSON.parse(m.props.TRAZ_EVENTOS || 'null');
const resumen = m => ejecutar(m, 'resumenDiario', cfg());
const validar = m => ejecutar(m, 'validacionSoloLectura', cfg(), 2);
// Como ejecutar_(): el correlativo parte del mayor entre TRAZ_EVENTOS y ALERTADOS.
const previoDe = m => { const p = estado(m) || { seq: 0, p: {} }; p.seq = Math.max(p.seq, 4); return p; };
const directo = (m, previo) => ejecutar(m, 'controlesAgenda_', cfg(), cfg(), previo === undefined ? previoDe(m) : previo).salida;
const unaVez = (m, f) => { const antes = filasTraz(m).length; const r = f(m); return { r, nuevas: filasTraz(m).slice(antes) }; };
const claveDe = f => (/\[(traz:[^\]]+)\]$/.exec(f[8]) || [])[1];
const RE_ILEGIBLE = /^traz:8:~[0-9a-f]{10}\|(\d{2}:\d{2})?\|\d+#\d+$/;
const v33 = ejecutar(mundo(), 'dos_', null, 1).ctx;                       // funciones de la 3.3
const v32 = ejecutar(mundo(null, { codigo: CODIGO_32 }), 'dos_', null, 1).ctx;   // funciones de la 3.2 instalada

let ok = 0, total = 0;
const fallidas = [];
function check(nombre, cond, extra) {
  total++;
  if (cond) ok++; else fallidas.push(nombre);
  console.log((cond ? '  ✔ ' : '  ✘ ') + nombre + (cond || extra === undefined ? '' : '\n      ' + JSON.stringify(extra).slice(0, 600)));
}

console.log('1) Fecha válida mostrada como «vie 04-12-2026»');
let ev = v33.eventoAgenda_('vie 04-12-2026', '22:00', '$90.000', T, dia(2026, 12, 4), SCL);
check('Se lee la fecha real de la celda: 2026-12-04 (identidad «2026-12-04|22:00|90000»)', ev.fecha === '2026-12-04' && ev.identidad === '2026-12-04|22:00|90000' && ev.porCelda === true, ev);
check('Es la misma identidad que «4/12» en la 3.2 y en la 3.3 (no se fusiona con otra ni cambia al cambiar el formato)',
  ev.identidad === v32.eventoAgenda_('4/12', '22:00', '90000', T).identidad && ev.identidad === v33.eventoAgenda_('4/12', '22:00', '90000', T).identidad);
check('legado = identidad que le daba la 3.2 («~ee191e588f|22:00|90000»)', ev.legado === v32.eventoAgenda_('vie 04-12-2026', '22:00', '$90.000', T).identidad &&
  ev.legado === '~ee191e588f|22:00|90000', ev.legado);
let m = mundo();
let d = directo(m);
check('Agenda con el estado del N.º 272: exactamente 1 aviso nuevo, «traz:8:2026-12-04|22:00|90000#5»',
  d.alertas.length === 1 && d.alertas[0].clave === 'traz:8:2026-12-04|22:00|90000#5', d.alertas.map(a => a.clave));
check('Texto del aviso: fila, fecha, hora y valor, sin datos personales', (d.alertas[0] || {}).texto === 'Agenda, fila 8 (04-12-2026 22:00, $90.000): evento sin ID de reserva ni excepción' &&
  !PERSONALES.test(JSON.stringify(d)), (d.alertas[0] || {}).texto);
check('Resumen: control 8 = 5, 0 fechas ilegibles, 1 fecha leída de la celda; las 4 alertas conocidas no se repiten',
  d.resumen.control8 === 5 && d.resumen.fechasIlegibles === 0 && d.resumen.fechasPorCelda === 1 && d.resumen.excepcionesAplicadas === 1, d.resumen);
const d32 = ejecutar(mundo(null, { codigo: CODIGO_32 }), 'controlesAgenda_', cfg(), cfg(), previoDe(mundo())).salida;
check('Con la 3.2 (instalada) la misma agenda da 0 avisos y 1 fecha ilegible: el problema que corrige la 3.3',
  d32.alertas.length === 0 && d32.resumen.fechasIlegibles === 1 && d32.resumen.control8 === 4, d32.resumen);
const variantes = ['viernes, 4 de diciembre de 2026', '04-dic-2026', 'Fri Dec 04 2026', '4 dic', 'vie 4', 'vie 04-12-2026 0:00:00', ''];
check('Otras presentaciones de la misma fecha real (' + variantes.length + ', incluido el texto vacío) dan la misma identidad',
  variantes.every(x => v33.eventoAgenda_(x, '22:00', '90000', T, dia(2026, 12, 4), SCL).identidad === '2026-12-04|22:00|90000'));

console.log('2) Reconocimiento de la 3.2 intacto e identidades conservadas');
const FECHAS = ['3/12', '03/12', '3-12', '3.12', '3/12/2026', '03-12-26', '2026-12-03', '2026-12-3', '27/11', '05/01', '29/02', '31/12/2027', '1/9',
  '15/09', '11/10', '12/10', '17/10', '20/10', '24/10', '07/11', '08/11', '11/11', '13/11', '14/11', '15/11', '18/11', '21/11', '29/11', '13/12', '17/12', '18/12', '19/12', '22/12'];
const HORAS = ['19:00', '19:00:00', '7:00 PM', '19.00 hrs', '19h', '', 'tarde'];
const VALORES = ['200000', '$200.000', '200.000,00', ''];
let iguales = 0, combinaciones = 0, noReconocidas = 0, distintas = [];
const otroDia = dia(2026, 1, 15);   // celda con OTRA fecha: el texto reconocido debe ganar siempre
FECHAS.forEach(f => HORAS.forEach(h => VALORES.forEach(v => {
  const a = v32.eventoAgenda_(f, h, v, T), b = v33.eventoAgenda_(f, h, v, T, otroDia, SCL);
  if (!a.fecha) { noReconocidas++; return; }   // «29/02»: 2027 no es bisiesto; la 3.2 tampoco la reconoce
  combinaciones++;
  if (a.identidad === b.identidad && b.porCelda === false && b.legado === null) iguales++; else distintas.push([f, h, v, a.identidad, b.identidad]);
})));
check('Las ' + combinaciones + ' combinaciones de fecha, hora y valor que la 3.2 reconoce conservan exactamente su identidad (el texto gana a la celda; ' +
  noReconocidas + ' de «29/02» no las reconoce ninguna)', combinaciones > 800 && iguales === combinaciones && noReconocidas === HORAS.length * VALORES.length, distintas.slice(0, 5));
const ILEGIBLES = ['Lunes 8', '31/11', '30/02', '13/13', '1812', '46360', 'por confirmar', 'vie 04-12-2026'];
check('Textos que la 3.2 no reconoce, con celda sin fecha (texto o número): misma identidad «~huella» que en la 3.2',
  ILEGIBLES.every(f => [f, 1812, 46360].every(c => v33.eventoAgenda_(f, '21:00', '100000', T, c, SCL).identidad === v32.eventoAgenda_(f, '21:00', '100000', T).identidad &&
    v33.eventoAgenda_(f, '21:00', '100000', T, c, SCL).fecha === null)));
check('Sin celda (llamadas como en la 3.2) el resultado es idéntico', FECHAS.concat(ILEGIBLES).every(f => v33.eventoAgenda_(f, '22:00', '90000', T).identidad === v32.eventoAgenda_(f, '22:00', '90000', T).identidad));
check('«05/01» sigue siendo de 2027 y «15/09» de 2026 (temporada)', v33.eventoAgenda_('05/01', '', '1', T, otroDia, SCL).fecha === '2027-01-05' &&
  v33.eventoAgenda_('15/09', '', '1', T, otroDia, SCL).fecha === '2026-09-15');
d = directo(mini([fila(celda('mar 15-09-2026', dia(2026, 9, 15)), '20:00', '200000')]), null);
check('Una fecha real anterior a INICIO_CONTROL se lee y no avisa, como las demás', d.alertas.length === 0 && d.resumen.fechasPorCelda === 1 && d.resumen.control8 === 0, d.resumen);

console.log('3) Zona horaria: se conserva el día en America/Santiago');
check('Inicio del día y 22:00 del 04-12 en Santiago → 2026-12-04', v33.fechaCelda_(dia(2026, 12, 4), SCL) === '2026-12-04' && v33.fechaCelda_(dia(2026, 12, 4, 22, 0), SCL) === '2026-12-04');
check('El mismo instante (22:00 en Santiago) en Madrid sería el 05-12: por eso se usa la zona del libro', v33.fechaCelda_(dia(2026, 12, 4, 22, 0), MAD) === '2026-12-05');
d = directo(mini([fila(celda('vie 04-12-2026', dia(2026, 12, 4, 0, 0, MAD)), '22:00', '90000')], { zona: MAD }), null);
check('Libro con zona Madrid: la celda se formatea en Madrid y conserva el 04-12 (en Santiago sería el 03-12)',
  d.alertas.length === 1 && d.alertas[0].clave === 'traz:8:2026-12-04|22:00|90000#1' && v33.fechaCelda_(dia(2026, 12, 4, 0, 0, MAD), SCL) === '2026-12-03', d.alertas.map(a => a.clave));
const salto = dia(2026, 9, 6);   // 06-09-2026: en Chile la medianoche no existe (el reloj pasa de 23:59 a 01:00)
check('Cambio de hora del 06-09-2026 (medianoche inexistente) → 2026-09-06', v33.Utilities.formatDate(salto, SCL, 'HH:mm') === '01:00' && v33.fechaCelda_(salto, SCL) === '2026-09-06',
  v33.Utilities.formatDate(salto, SCL, 'yyyy-MM-dd HH:mm'));
check('Cambio de hora del 04-04-2027 → 2027-04-04; 23:30 del 03-04 (hora repetida) → 2027-04-03',
  v33.fechaCelda_(dia(2027, 4, 4), SCL) === '2027-04-04' && v33.fechaCelda_(dia(2027, 4, 3, 23, 30), SCL) === '2027-04-03');
check('Una hora sola en la columna FECHA (30-12-1899) no se toma como fecha', v33.eventoAgenda_('22:00', '', '90000', T, dia(1899, 12, 30, 22, 0), SCL).fecha === null);
check('Sin zona no se supone ninguna: la fecha queda ilegible', v33.fechaCelda_(dia(2026, 12, 4), '') === null);

console.log('4) Fechas realmente ilegibles: aviso explícito, sin suponer fecha');
const ileg = [fila('Lunes 8', '21:00', '100000'), fila(celda('1812', 1812), '20:00', '200000'), fila(celda('46360', 46360), '12:00', '150000'),
  fila(celda('##', new Date(NaN)), '10:00', '120000'), fila(celda('22:00', dia(1899, 12, 30, 22, 0)), '', '110000')];
m = mundo(agendaBase().concat(ileg));
d = directo(m);
const avisosIleg = d.alertas.filter(a => RE_ILEGIBLE.test(a.clave));
check('5 fechas ilegibles con valor y sin ID («Lunes 8», el número 1812, el serial 46360, una fecha inválida y una hora sola) → 5 avisos',
  d.resumen.fechasIlegibles === 5 && avisosIleg.length === 5 && d.alertas.length === 6, d.alertas.map(a => a.clave));
check('Cada aviso dice «fecha no reconocida» y pide revisar la fecha, sin mostrar el texto de la celda',
  avisosIleg.every(a => /fecha no reconocida/.test(a.texto) && /revisar la fecha en la agenda/.test(a.texto) && !/Lunes|1812|46360|##/.test(a.texto)), avisosIleg.map(a => a.texto));
check('Ejemplo de texto', (avisosIleg[0] || {}).texto === 'Agenda, fila 11 (fecha no reconocida 21:00, $100.000): evento con valor y sin ID de reserva cuya fecha no se reconoce: revisar la fecha en la agenda (no se supuso ninguna)', (avisosIleg[0] || {}).texto);
check('Ningún dato personal en avisos, claves ni estado', !PERSONALES.test(JSON.stringify(d.alertas) + JSON.stringify(d.estado)));
m = mundo(agendaBase().concat([fila(celda('1812', 1812), '20:00', '200000', 'R-2026-006'), fila('', '20:00', '300000')]));
m.libros[CRM][0].filas.push(['R-2026-006', 'COT-6', 'CLI-6', 'Servicio sintético', '2026-12-18', '20:00:00', 'Comuna Ficticia', 'Confirmada']);
d = directo(m);
check('Límites documentados: fila con ID y fecha ilegible y fila con fecha vacía no avisan (como en la 3.2); la reserva sigue con su fila',
  d.alertas.length === 1 && d.resumen.fechasIlegibles === 0 && d.resumen.control7 === 0 && d.resumen.control9 === 0, d.resumen);

console.log('5) Dos revisiones seguidas, reordenación, inserción y formatos equivalentes');
m = mundo(agendaBase().concat([fila('Lunes 8', '21:00', '100000')]));
let u = unaVez(m, resumen);
check('Primera revisión: 2 filas nuevas (04-12 #5 y la fecha ilegible #6), sin correos (sombra)', !u.r.error && u.nuevas.length === 2 && m.correos.length === 0 &&
  claveDe(u.nuevas[0]) === 'traz:8:2026-12-04|22:00|90000#5' && RE_ILEGIBLE.test(String(claveDe(u.nuevas[1]))), u.nuevas.map(claveDe));
u = unaVez(m, resumen);
check('Segunda revisión: ningún aviso nuevo (cada aviso aparece una sola vez)', !u.r.error && u.nuevas.length === 0 && estado(m).seq === 6);
const ag = agenda(m);
const cuerpo = ag.slice(1).reverse();
ag.splice(1, ag.length - 1, fila('', '', ''), ...cuerpo.slice(0, 3), fila('', '', ''), fila('10/10', '20:00', '160000'), ...cuerpo.slice(3), fila('', '', ''));
u = unaVez(m, resumen);
check('Orden invertido, 3 filas en blanco y 1 fila antigua insertadas: ningún aviso nuevo', !u.r.error && u.nuevas.length === 0);
const iVie = ag.findIndex(f => f[1] === '22:00');
const formatos = [['«4/12» (texto)', '4/12'], ['«04/12/2026»', '04/12/2026'], ['«4/12» con fecha real', celda('4/12', dia(2026, 12, 4))],
  ['«viernes, 4 de diciembre de 2026»', celda('viernes, 4 de diciembre de 2026', dia(2026, 12, 4))], ['de vuelta a «vie 04-12-2026»', VIE()]];
let repetidos = 0;
formatos.forEach(([, valor]) => { ag[iVie][0] = valor; repetidos += unaVez(m, resumen).nuevas.length; });
check('El 04-12 cambia de formato 5 veces (' + formatos.map(x => x[0]).join(', ') + '): 0 avisos repetidos', repetidos === 0, repetidos);
const iLun = ag.findIndex(f => f[0] === 'Lunes 8');
repetidos = 0;
['lunes  8', 'LUNES 8', 'Lúnes 8.'].forEach(x => { ag[iLun][0] = x; repetidos += unaVez(m, resumen).nuevas.length; });
check('La fecha ilegible cambia solo mayúsculas, tildes, espacios o puntuación: 0 avisos repetidos', repetidos === 0 && estado(m).seq === 6, repetidos);
ag[iLun][0] = 'Martes 9';
u = unaVez(m, resumen);
check('Límite documentado: si el texto ilegible cambia por otro, hay 1 aviso más (nunca se silencia)', u.nuevas.length === 1 && RE_ILEGIBLE.test(claveDe(u.nuevas[0])));
ag[iLun][0] = '8/12';
u = unaVez(m, resumen);
check('Límite documentado: si se corrige a una fecha legible y sigue sin ID, hay 1 aviso del evento ya fechado', u.nuevas.length === 1 && /2026-12-08\|21:00\|100000#/.test(claveDe(u.nuevas[0])));

console.log('6) Texto ilegible que pasa a fecha real con la misma presentación');
m = mini([fila('vie 11-12-2026', '20:00', '200000')]);
u = unaVez(m, resumen);
check('Escrita como texto: 1 aviso de fecha no reconocida', u.nuevas.length === 1 && RE_ILEGIBLE.test(claveDe(u.nuevas[0])));
agenda(m)[1][0] = celda('vie 11-12-2026', dia(2026, 12, 11));
u = unaVez(m, resumen);
check('Convertida en fecha real (misma presentación): 0 avisos y el estado pasa a la fecha', u.nuevas.length === 0 &&
  JSON.stringify(Object.keys(estado(m).p)) === '["8|2026-12-11|20:00|200000"]', estado(m));
m = mini([fila('vie 11-12-2026', '20:00', '200000')]);
resumen(m);
agenda(m).push(fila(celda('vie 11-12-2026', dia(2026, 12, 11)), '20:00', '200000'));
u = unaVez(m, resumen);
check('Un evento NUEVO con la misma presentación, mientras el anterior sigue como texto: 1 aviso (no se silencia)', u.nuevas.length === 1 && /2026-12-11/.test(claveDe(u.nuevas[0])));
m = mini([fila('vie 11-12-2026', '20:00', '200000'), fila('vie 11-12-2026', '20:00', '200000')]);
u = unaVez(m, resumen);
const antesConv = u.nuevas.length;
agenda(m)[1][0] = celda('vie 11-12-2026', dia(2026, 12, 11));
u = unaVez(m, resumen);
check('Dos eventos como texto (2 avisos); se convierte uno: 0 avisos repetidos', antesConv === 2 && u.nuevas.length === 0, [antesConv, u.nuevas.map(claveDe)]);
m = mini([fila('vie', '20:00', '200000')]);
resumen(m);
agenda(m)[1][0] = celda('vie', dia(2026, 12, 11));
agenda(m).push(fila(celda('vie', dia(2026, 12, 18)), '20:00', '200000'));
u = unaVez(m, resumen);
check('Formato «ddd»: el avisado pasa a fecha real y aparece otro viernes: solo el nuevo avisa (cada pendiente antiguo cuenta una vez)',
  u.nuevas.length === 1 && /2026-12-18/.test(claveDe(u.nuevas[0])), u.nuevas.map(claveDe));

console.log('7) Eventos coincidentes: nunca se fusionan');
d = directo(mini([fila(VIE(), '22:00', '90000'), fila('4/12', '22:00', '$90.000')]), null);
check('«vie 04-12-2026» (fecha real) y «4/12» con la misma hora y valor: 2 avisos («aviso 1 de 2», «aviso 2 de 2»)',
  d.alertas.length === 2 && d.alertas.length === 2 && /aviso 1 de 2/.test(d.alertas[0].texto) && /aviso 2 de 2/.test(d.alertas[1].texto) && /filas 2 y 3/.test(d.alertas[0].texto), d.alertas.map(a => a.texto));
d = directo(mini([fila('Lunes 8', '21:00', '100000'), fila('lunes 8', '21:00', '100000')]), null);
check('Dos fechas ilegibles iguales: 2 avisos separados', d.alertas.length === 2 && d.alertas.every(a => RE_ILEGIBLE.test(a.clave)) && /aviso 2 de 2/.test((d.alertas[1] || {}).texto) && d.resumen.eventosCoincidentes === 1);

console.log('8) ALERTADOS, TRAZ_EVENTOS y correlativo');
m = mundo();
u = unaVez(m, resumen);
const alertados = JSON.parse(m.props.ALERTADOS);
check('ALERTADOS conserva exactamente las 8 claves del N.º 272, en orden, y agrega solo la nueva',
  JSON.stringify(alertados.slice(0, 8)) === JSON.stringify(ALERTADOS_272) && alertados.length === 9 && alertados[8] === 'traz:8:2026-12-04|22:00|90000#5', alertados);
check('TRAZ_EVENTOS conserva los 4 pendientes del N.º 272 y agrega el 04-12; correlativo 4 → 5', estado(m).seq === 5 &&
  Object.keys(TRAZ_272.p).every(k => JSON.stringify(estado(m).p[k]) === '[1,1]') && JSON.stringify(estado(m).p['8|2026-12-04|22:00|90000']) === '[1,1]' &&
  Object.keys(estado(m).p).length === 5, estado(m));
delete m.props.TRAZ_EVENTOS;
u = unaVez(m, resumen);
const claves = u.nuevas.map(claveDe), nums = claves.map(k => Number(k.split('#')[1]));
check('Si TRAZ_EVENTOS se pierde: los 5 pendientes se avisan una vez más con correlativos 6 a 10 (no retrocede ni repite claves)',
  claves.length === 5 && Math.min(...nums) === 6 && Math.max(...nums) === 10 && claves.every(k => !alertados.includes(k)) && estado(m).seq === 10, claves);

console.log('9) Validación de solo lectura, excepciones y resumen');
m = mundo();
const propsAntes = JSON.stringify(m.props);
const r = validar(m);
check('validacionSoloLectura: informa el aviso del 04-12 sin escribir nada (0 escrituras, 0 violaciones, 0 correos, Propiedades idénticas)',
  !r.error && r.salida.alertas.some(a => /04-12-2026 22:00/.test(a)) && m.escrituras.length === 0 && m.violaciones.length === 0 && m.correos.length === 0 &&
  JSON.stringify(m.props) === propsAntes, [r.error, m.violaciones]);
check('El resumen escrito informa «1 fechas leídas del valor de la celda»', /1 fechas leídas del valor de la celda/.test(r.ctx.resumenTexto_(r.salida)) && !/fechas de agenda ilegibles/.test(r.ctx.resumenTexto_(r.salida)));
const ctrl = CONTROL();
ctrl.push(['EXC-2026-009', celda('vie 04-12-2026', dia(2026, 12, 4)), '22:00', '$90.000', 'x', '0', 'm', 'Vigente']);
d = directo(mundo(null, { control: ctrl }));
check('Excepción con fecha real en Control (misma presentación «vie 04-12-2026») cubre el evento: 0 avisos, 2 excepciones aplicadas',
  d.alertas.length === 0 && d.resumen.excepcionesAplicadas === 2 && d.resumen.excepcionesSinFila.length === 0, d.resumen);
const ctrl2 = CONTROL();
ctrl2.push(['EXC-2026-009', '4/12', '22:00', '90000', 'x', '0', 'm', 'Vigente']);
d = directo(mundo(null, { control: ctrl2 }));
check('Excepción escrita «4/12» cubre la fila con fecha real «vie 04-12-2026»', d.alertas.length === 0 && d.resumen.excepcionesAplicadas === 2);

console.log('\nFechas de agenda (versión 3.3): ' + ok + ' de ' + total + (fallidas.length ? '\nFallidas: ' + fallidas.join(' | ') : ''));
process.exitCode = ok === total ? 0 : 1;
