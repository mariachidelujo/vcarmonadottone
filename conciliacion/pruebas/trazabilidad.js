// Pruebas de la identificación estable de los avisos de agenda (Trazabilidad.gs, versión 3.2), con el código real.
// Agenda: fechas, horas y valores reales de TEMPORADA ARTISTAS al 29-11-2026, sin datos personales. Las columnas
// personales llevan valores sintéticos para comprobar que nunca llegan a avisos, claves, estado ni filas.
// Ejecutar: node conciliacion/pruebas/trazabilidad.js   → termina con código 0 solo si todas pasan.
'use strict';
const crypto = require('crypto');
const { ejecutar } = require('./simulador');

const REGISTRO = 'REGISTRO-PRUEBA', CRM = 'CRM-PRUEBA', AGENDA = 'AGENDA-PRUEBA';
const CLAVE = 'IST.CENTINELA-traz-' + 'k'.repeat(40);
const AHORA = '2026-11-30T02:11:37.000Z';   // 29-11-2026 23:11 en Santiago, como el resumen del Registro N.º 269

// Filas 2 a 99 (temporada anterior al 23-11): solo fecha y valor.
const HIST_F = ('15/09 15/09 16/09 16/09 15/09 15/09 16/09 16/09 17/09 18/09 18/09 09/09 10/09 11/09 14/09 15/09 15/09 16/09 16/09 17/09 17/09 04/09 08/09 09/09 10/09 11/09 12/09 14/09 15/09 15/09 15/09 15/09 16/09 16/09 16/09 17/09 17/09 17/09 01/09 03/09 03/09 03/09 04/09 04/09 04/09 04/09 05/09 05/09 07/09 08/09 08/09 09/09 09/09 09/09 10/09 10/09 10/09 10/09 11/09 11/09 11/09 12/09 12/09 12/09 12/09 12/09 14/09 14/09 14/09 15/09 15/09 15/09 15/09 16/09 16/09 16/09 16/09 16/09 16/09 16/09 17/09 17/09 17/09 17/09 17/09 17/09 18/09 18/09 18/09 18/09 - 24/09 25/09 25/09 27/09 03/10 - 09/10').split(' ').map(x => (x === '-' ? '' : x));
const HIST_V = ('200000 200000 200000 200000 200000 200000 200000 200000 205000 300000 200000 200000 290000 300000 200000 200000 400000 200000 200000 200000 200000 260000 205000 370000 200000 260000 200000 200000 200000 200000 200000 200000 200000 200000 200000 290000 200000 200000 205000 260000 200000 200000 200000 200000 200000 200000 260000 200000 260000 370000 210000 200000 200000 200000 400000 200000 300000 200000 200000 300000 260000 - 200000 200000 200000 200000 200000 200000 200000 200000 200000 200000 200000 200000 200000 290000 300000 300000 130000 130000 200000 200000 200000 200000 290000 200000 200000 250000 300000 200000 - 200000 200000 300000 160000 110000 - 200000').split(' ').map(x => (x === '-' ? '' : x));
// Filas 100 a 124 tal como estaban el 29-11-2026: [fila, FECHA, HORARIO, VALOR, ID RESERVA].
const ACTUAL = [[100, '11/10', '18:30', '160000'], [101, '12/10', '15:30', '110000'], [102, '17/10', '15:30', '200000'], [103, '20/10', '15:30', '200000'],
  [104, '24/10', '21:30', '160000'], [106, '07/11', '11:00', '200000'], [107, '07/11', '21:00', '160000'], [108, '08/11', '12:00', '200000'],
  [109, '11/11', '20:30', '200000'], [110, '13/11', '21:00', '160000'], [111, '14/11', '17:30', '200000'], [112, '15/11', '16:30', '110000'],
  [113, '15/11', '17:00', '90000'], [114, '18/11', '15:30', '200000'], [115, '21/11', '21:00', '200000'], [116, '27/11', '12:00', '130000'],
  [117, '27/11', '20:00', '190000', 'R-2026-002'], [118, '27/11', '21:00', '100000'], [120, '29/11', '17:00', '90000', 'R-2026-003'],
  [122, '3/12', '19:00', '400000'], [123, '13/12', '15:00', '200000'], [124, '18/12', '15:00', '200000']];
const ANTIGUAS = ['traz:8:116:27-11-2026', 'traz:8:118:27-11-2026', 'traz:8:122:03-12-2026', 'traz:8:124:18-12-2026'];   // ALERTADOS de la v3.1
const PERSONALES = /Sintétic|0000 0|Ficticia/;
let sec = 0;

function filaAgenda(fecha, hora, valor, id) {
  sec++;
  const r = new Array(17).fill('');
  if (!fecha && !valor) return r;
  r[0] = fecha; r[1] = hora || ''; r[2] = 'Comuna Ficticia'; r[3] = '+56 9 0000 0' + String(sec % 1000).padStart(3, '0');
  r[4] = 'Persona Sintética ' + sec; r[5] = 'Calle Ficticia ' + sec; r[6] = 'Comuna Ficticia'; r[7] = 'Servicio sintético'; r[8] = valor; r[16] = id || '';
  return r;
}
function agendaReal() {
  const filas = [['FECHA', 'HORARIO', 'COMUNA', 'FONO', 'NOMBRE', 'DIRECCION', 'COMUNA', 'ESPECTACULO', 'VALOR', 'ANTICIPO', 'ARTISTA', 'AUTO', 'COMISION', '', '', '', 'ID RESERVA']];
  HIST_F.forEach((f, i) => filas.push(filaAgenda(f, '', HIST_V[i])));
  for (let n = 100; n <= 124; n++) { const a = ACTUAL.find(x => x[0] === n); filas.push(a ? filaAgenda(a[1], a[2], a[3], a[4]) : filaAgenda('', '', '')); }
  return filas;
}
const nueva = (fecha, hora, valor, id) => filaAgenda(fecha, hora, valor, id);
const CONTROL = () => [['Control de trazabilidad', 'Resultado'], [],
  ['ID excepción', 'Fecha en la agenda', 'Hora', 'Valor', 'Espectáculo', 'Fila de la agenda (23-11-2026)', 'Motivo', 'Estado'],
  ['EXC-2026-001', '27/11', '20:00', '190000', 'x', '116', 'm', 'Anulada — incorporada'],
  ['EXC-2026-002', '29/11', '17:00', '90000', 'x', '117', 'm', 'Anulada — incorporada'],
  ['EXC-2026-003', '13/12', '15:00', '200000', 'x', '120', 'm', 'Vigente'],
  ['EXC-2026-004', '18/12', '15:00', '160000', 'x', '121', 'm', 'Vigente']];

function mundo() {
  return {
    ahora: AHORA, props: { WIX_API_KEY: CLAVE, MODO: 'SOMBRA', ALERTADOS: JSON.stringify(ANTIGUAS) }, envios: [], registroId: REGISTRO, gmail: [], automatizaciones: {},
    libros: {
      [REGISTRO]: [{ nombre: 'Conciliación', id: 1, filas: [['Fecha de control', 'Ventana', 'Formulario', 'Envíos', 'Con fila', 'Sin fila', 'Alerta', 'Estado', 'Observaciones', 'Origen']] }],
      [CRM]: [{ nombre: 'Reservas', id: 3, filas: [['ID reserva', 'ID cotización', 'ID cliente', 'Servicio', 'Fecha evento', 'Hora', 'Comuna', 'Estado'],
                                                   ['R-2026-002', 'COT-1', 'CLI-1', 'Servicio sintético', '2026-11-27', '20:00:00', 'Comuna Ficticia', 'Confirmada'],
                                                   ['R-2026-003', 'COT-2', 'CLI-2', 'Servicio sintético', '2026-11-29', '17:00:00', 'Comuna Ficticia', 'Confirmada']] },
              { nombre: 'Control', id: 5, filas: CONTROL() }],
      [AGENDA]: [{ nombre: 'TEMPORADA ARTISTAS', id: 6, filas: agendaReal() }]
    }
  };
}
const cfg = () => ({ WIX_SITE_ID: 'SITIO-PRUEBA', REGISTRO_ID: REGISTRO, PESTANA_CONCILIACION: 'Conciliación', CORREO_ALERTAS: 'alertas@prueba.invalid',
  EXCLUIDOS: { envios: [], avisos: [] }, AUTOMATIZACIONES: [],
  TRAZABILIDAD: { CRM_ID: CRM, AGENDA_ID: AGENDA, PESTANA_AGENDA: 'TEMPORADA ARTISTAS', PESTANA_CONTROL: 'Control',
    COLUMNAS: { fecha: 1, hora: 2, valor: 9, id: 17 }, ANIO_TEMPORADA: 2026, MES_INICIO_TEMPORADA: 9, INICIO_CONTROL: '2026-11-23' } });
const agenda = m => m.libros[AGENDA][0].filas;
const control = m => m.libros[CRM][1].filas;
const filaN = (m, n) => agenda(m)[n - 1];                 // fila n de la planilla (1 = encabezado)
const filasConc = m => m.libros[REGISTRO][0].filas.slice(1);
const filasTraz = m => filasConc(m).filter(f => /^Trazabilidad/.test(f[2]));
const estado = m => JSON.parse(m.props.TRAZ_EVENTOS || 'null');
const resumen = m => ejecutar(m, 'resumenDiario', cfg());
const validar = m => ejecutar(m, 'validacionSoloLectura', cfg(), 2);
const directo = (m, previo) => ejecutar(m, 'controlesAgenda_', cfg(), cfg(), previo).salida;
const unaVez = (m, f) => { const antes = filasTraz(m).length; const r = f(m); return { r, nuevas: filasTraz(m).slice(antes) }; };
const RE_CLAVE = /^traz:[89]:(\d{4}-\d{2}-\d{2}|~[0-9a-f]{10})\|(\d{2}:\d{2}|~[0-9a-f]{10})?\|\d+(\|[0-9a-f]{10})?#\d+$/;
const claveDe = f => (/\[(traz:[^\]]+)\]$/.exec(f[8]) || [])[1];

let ok = 0, total = 0;
const fallidas = [];
function check(nombre, cond, extra) {
  total++;
  if (cond) ok++; else fallidas.push(nombre);
  console.log((cond ? '  ✔ ' : '  ✘ ') + nombre + (cond || extra === undefined ? '' : '\n      ' + JSON.stringify(extra).slice(0, 500)));
}

console.log('1) Agenda real del 29-11: mismos hallazgos que la v3.1, con identificación estable');
let m = mundo();
let d = directo(m, null);
check('Controles: 7 = 0, 8 = 4, 9 = 0; 1 excepción aplicada (EXC-2026-003); EXC-2026-004 sin fila', d.resumen.control7 === 0 && d.resumen.control8 === 4 &&
  d.resumen.control9 === 0 && d.resumen.excepcionesAplicadas === 1 && JSON.stringify(d.resumen.excepcionesSinFila) === '["EXC-2026-004"]', d.resumen);
check('Los 4 avisos ubican las filas 116, 118, 122 y 124', JSON.stringify(d.alertas.map(a => a.etiqueta)) === '["fila 116","fila 118","fila 122","fila 124"]', d.alertas.map(a => a.etiqueta));
check('Claves por fecha, hora y valor, sin número de fila', JSON.stringify(d.alertas.map(a => a.clave)) === JSON.stringify(['traz:8:2026-11-27|12:00|130000#1',
  'traz:8:2026-11-27|21:00|100000#2', 'traz:8:2026-12-03|19:00|400000#3', 'traz:8:2026-12-18|15:00|200000#4']) && d.alertas.every(a => RE_CLAVE.test(a.clave)), d.alertas.map(a => a.clave));
check('Texto con fecha, hora y valor para ubicar el evento', d.alertas[0].texto === 'Agenda, fila 116 (27-11-2026 12:00, $130.000): evento sin ID de reserva ni excepción', d.alertas[0].texto);
check('Ningún dato personal en avisos, claves ni estado', !PERSONALES.test(JSON.stringify(d.alertas) + JSON.stringify(d.estado)));

console.log('2) Migración desde la v3.1 (instalación del 29-11): las 4 alertas se registran una vez más, solo en sombra');
m = mundo();
let u = unaVez(m, resumen);
check('Sin error y sin correos (sombra)', !u.r.error && m.correos.length === 0, u.r.error);
check('4 filas nuevas «Trazabilidad · control 8» con su nueva identificación', u.nuevas.length === 4 && u.nuevas.every(f => RE_CLAVE.test(claveDe(f)) && f[9] === 'Apps Script (sombra, sin correos)'), u.nuevas.map(claveDe));
const alertados = JSON.parse(m.props.ALERTADOS);
check('ALERTADOS conserva las 4 claves antiguas y agrega las 4 nuevas (no se borra ni se reinicia)', ANTIGUAS.every(k => alertados.includes(k)) && alertados.length === 8, alertados);
check('TRAZ_EVENTOS guarda solo identidades y conteos (4 eventos pendientes, correlativo 4)', estado(m).seq === 4 && Object.keys(estado(m).p).length === 4 &&
  JSON.stringify(estado(m).p['8|2026-11-27|12:00|130000']) === '[1,1]' && !PERSONALES.test(m.props.TRAZ_EVENTOS), estado(m));
u = unaVez(m, resumen);
check('Segundo resumen: ninguna fila de trazabilidad nueva', u.nuevas.length === 0 && !u.r.error);
check('El conteo diario sigue informando los 4 pendientes', u.r.salida.trazabilidad.control8 === 4);
const base = m;   // estado tras la migración, para las pruebas siguientes
const desde = () => { const w = JSON.parse(JSON.stringify(base)); return w; };

console.log('3) Reordenación e inserción de filas');
m = desde(); agenda(m).splice(1, agenda(m).length - 1, ...agenda(m).slice(1).reverse());
u = unaVez(m, resumen);
check('Orden invertido: 0 avisos nuevos y los mismos 4 pendientes', u.nuevas.length === 0 && u.r.salida.trazabilidad.control8 === 4, u.nuevas);
m = desde(); { const cuerpo = agenda(m).slice(1); cuerpo.sort((a, b) => crypto.createHash('md5').update(a.join('|')).digest('hex').localeCompare(crypto.createHash('md5').update(b.join('|')).digest('hex')));
  agenda(m).splice(1, agenda(m).length - 1, ...cuerpo); }
u = unaVez(m, resumen);
check('Orden mezclado: 0 avisos nuevos', u.nuevas.length === 0 && u.r.salida.trazabilidad.control8 === 4);
m = desde(); agenda(m).splice(115, 0, new Array(17).fill(''), new Array(17).fill(''), nueva('20/10', '15:30', '200000')); agenda(m).splice(40, 0, new Array(17).fill(''));
u = unaVez(m, resumen);
check('3 filas vacías y 1 histórica insertadas antes de los eventos: 0 avisos nuevos', u.nuevas.length === 0 && u.r.salida.trazabilidad.control8 === 4 && u.r.salida.trazabilidad.excepcionesAplicadas === 1);
d = directo(m, estado(m));
check('Tras insertar, la ubicación muestra las filas nuevas (120, 122, 126 y 128) sin cambiar la identidad', d.alertas.length === 0 &&
  JSON.stringify(Object.keys(estado(m).p).sort()) === JSON.stringify(Object.keys(estado(base).p).sort()));
m = desde(); agenda(m).splice(116, 1);   // se borra la fila 117 (R-2026-002) y todo sube una fila
u = unaVez(m, resumen);
check('Borrar una fila intermedia: 0 avisos de control 8 repetidos (sí aparece el control 7 de R-2026-002, que quedó sin fila)', u.nuevas.length === 1 &&
  /control 7/.test(u.nuevas[0][2]) && u.r.salida.trazabilidad.control8 === 4, u.nuevas.map(f => f[8]));

console.log('4) Formatos equivalentes de fecha, hora y valor');
m = desde();
Object.assign(filaN(m, 122), { 0: '03-12-2026', 1: '7:00 PM', 8: '$400.000' });
Object.assign(filaN(m, 116), { 1: '12:00:00', 8: '130.000,00' });
Object.assign(filaN(m, 118), { 0: '2026-11-27', 1: '21.00 hrs' });
Object.assign(filaN(m, 124), { 0: '18/12/26', 1: '15h', 8: '$ 200.000' });
Object.assign(filaN(m, 123), { 0: '13/12/2026', 1: '15:00 hrs' });
u = unaVez(m, resumen);
check('«03-12-2026», «7:00 PM», «$400.000», «12:00:00», «130.000,00», «2026-11-27», «21.00 hrs», «18/12/26», «15h»: 0 avisos nuevos', u.nuevas.length === 0 && u.r.salida.trazabilidad.control8 === 4, u.nuevas.map(f => f[8]));
check('La excepción EXC-2026-003 sigue cubriendo su evento con «13/12/2026» y «15:00 hrs»', u.r.salida.trazabilidad.excepcionesAplicadas === 1);
m = desde(); Object.assign(control(m)[5], { 1: '13-12-2026', 2: '15:00:00', 3: '$200.000' });
u = unaVez(m, resumen);
check('Excepción escrita con otros formatos («13-12-2026», «15:00:00», «$200.000»): sigue aplicándose', u.nuevas.length === 0 && u.r.salida.trazabilidad.excepcionesAplicadas === 1);
const norm = f => ejecutar(mundo(), f[0], cfg(), ...f.slice(1)).salida;
check('Horas: «9:00», «09:00», «9:00 a. m.», «09.00 hrs» → 09:00; «12 AM» → 00:00; «12 pm» → 12:00; «21:00» = «9 PM»',
  ['9:00', '09:00', '9:00 a. m.', '09.00 hrs'].every(h => norm(['horaNormalizada_', h]) === '09:00') && norm(['horaNormalizada_', '12 AM']) === '00:00' &&
  norm(['horaNormalizada_', '12 pm']) === '12:00' && norm(['horaNormalizada_', '9 PM']) === '21:00' && norm(['horaNormalizada_', '']) === '');
check('Hora sin formato («por confirmar»): huella estable, sin el texto', /^~[0-9a-f]{10}$/.test(norm(['horaNormalizada_', 'Por confirmar'])) &&
  norm(['horaNormalizada_', 'Por confirmar']) === norm(['horaNormalizada_', 'por  confirmar']));
check('Fechas inválidas («31/11», «30/02», «13/13») se tratan como ilegibles', ['31/11', '30/02', '13/13'].every(f => norm(['partesFecha_', f, 2026, 9]) === null));
check('Valores: «$200.000», «200.000,00», «200000», «$ 200.000 CLP» → 200000', ['$200.000', '200.000,00', '200000', '$ 200.000 CLP'].every(v => norm(['numero_', v]) === 200000));
check('Huella igual a SHA-256 (10 primeros caracteres hexadecimales)', norm(['huella_', 'R-2026-01']) === crypto.createHash('sha256').update('R-2026-01').digest('hex').slice(0, 10));

console.log('5) Eventos distintos con la misma fecha, hora y valor: nunca se fusionan ni se silencian');
m = desde(); agenda(m).push(nueva('20/12', '18:00', '150000'), nueva('20/12', '18:00', '150000'));
u = unaVez(m, resumen);
check('Dos eventos nuevos que coinciden: 2 avisos, 2 claves distintas y 2 filas', u.nuevas.length === 2 && new Set(u.nuevas.map(claveDe)).size === 2 &&
  u.nuevas.every(f => /filas 125 y 126/.test(f[8]) && /2 filas sin ID con la misma fecha, hora y valor/.test(f[8])), u.nuevas.map(f => f[8]));
check('El resumen cuenta 2 pendientes en ese grupo (control 8 = 6) y 1 grupo coincidente', u.r.salida.trazabilidad.control8 === 6 && u.r.salida.trazabilidad.eventosCoincidentes === 1);
u = unaVez(m, resumen);
check('Al repetir el resumen no se vuelven a avisar', u.nuevas.length === 0);
agenda(m).push(nueva('20/12', '18:00', '150000'));
u = unaVez(m, resumen);
check('Un tercer evento igual agregado después: 1 aviso nuevo (no se silencia por coincidir)', u.nuevas.length === 1 && /filas 125, 126 y 127/.test(u.nuevas[0][8]));
m = desde(); agenda(m).push(nueva('27/11', '12:00', '130000'));
u = unaVez(m, resumen);
check('Evento nuevo igual a uno ya avisado (27-11 12:00 $130.000): 1 aviso nuevo', u.nuevas.length === 1 && /filas 116 y 125/.test(u.nuevas[0][8]) && /evento sin ID/.test(u.nuevas[0][8]), u.nuevas.map(f => f[8]));
m = desde(); agenda(m).push(nueva('20/12', '18:00', '150000'), nueva('20/12', '18:00', '150000')); resumen(m);
agenda(m)[124][16] = 'R-2026-002'; agenda(m).push(nueva('20/12', '18:00', '150000'));
u = unaVez(m, resumen);
check('Entre dos revisiones uno recibe su ID y se agrega otro igual: aviso «posible evento nuevo»', u.nuevas.length === 1 && /posible evento nuevo/.test(u.nuevas[0][8]), u.nuevas.map(f => f[8]));
m = desde(); filaN(m, 116)[16] = 'R-2026-003';
u = unaVez(m, resumen);
check('El evento de la fila 116 recibe su ID: sin aviso y deja de contarse', u.nuevas.length === 0 && u.r.salida.trazabilidad.control8 === 3);
agenda(m).push(nueva('27/11', '12:00', '130000'));
u = unaVez(m, resumen);
check('Luego aparece otro evento con la misma fecha, hora y valor: se avisa (no se confunde con el ya resuelto)', u.nuevas.length === 1);
m = desde(); agenda(m).splice(115, 1); resumen(m); agenda(m).push(nueva('27/11', '12:00', '130000'));
u = unaVez(m, resumen);
check('Evento borrado y, en otra revisión, uno nuevo igual: se avisa', u.nuevas.length === 1);
m = desde(); agenda(m).push(nueva('20/12', '18:00', '150000'), nueva('20/12', '18:00', '150000'));
control(m).push(['EXC-2026-009', '20/12', '18:00', '150000', 'x', '125', 'm', 'Vigente']);
u = unaVez(m, resumen);
check('Una excepción para dos eventos iguales cubre solo uno: 1 aviso, 1 excepción aplicada', u.nuevas.length === 1 && u.r.salida.trazabilidad.excepcionesAplicadas === 2 &&
  /1 cubierta por excepción/.test(u.nuevas[0][8]), { traz: u.r.salida.trazabilidad, textos: u.nuevas.map(f => f[8]) });
m = desde(); control(m).push(['EXC-2026-010', '13/12', '15:00', '200000', 'x', '123', 'm', 'Vigente']);
d = directo(m, estado(m));
check('Dos excepciones para un solo evento: 1 aplicada y la sobrante figura «sin fila»', d.resumen.excepcionesAplicadas === 1 && d.resumen.excepcionesSinFila.includes('EXC-2026-010') && d.alertas.length === 0);

console.log('6) Cambios de contenido y control 9');
m = desde(); filaN(m, 124)[8] = '210000';
u = unaVez(m, resumen);
check('Cambiar el valor de un evento pendiente: es otro contenido y se avisa una vez', u.nuevas.length === 1 && /\$210\.000/.test(u.nuevas[0][8]) && u.r.salida.trazabilidad.control8 === 4);
m = desde(); filaN(m, 116)[16] = 'R-2026-01';
u = unaVez(m, resumen);
check('ID mal escrito en la fila 116: 1 aviso de control 9 con clave por contenido', u.nuevas.length === 1 && /control 9/.test(u.nuevas[0][2]) && RE_CLAVE.test(claveDe(u.nuevas[0])) && u.r.salida.trazabilidad.control9 === 1, u.nuevas.map(claveDe));
agenda(m).splice(1, agenda(m).length - 1, ...agenda(m).slice(1).reverse());
u = unaVez(m, resumen);
check('Control 9 tras reordenar: sin aviso repetido', u.nuevas.length === 0 && u.r.salida.trazabilidad.control9 === 1);
agenda(m).push(nueva('27/11', '12:00', '130000', 'R-2026-01'));
u = unaVez(m, resumen);
check('Otra fila con el mismo ID erróneo y los mismos datos: se avisa aparte', u.nuevas.length === 1 && u.r.salida.trazabilidad.control9 === 2);
m = desde(); filaN(m, 117)[16] = '';
u = unaVez(m, resumen);
check('Se borra el ID de R-2026-002 en la agenda: control 7 (reserva sin fila) y control 8 (evento sin ID)', u.nuevas.length === 2 && u.nuevas.some(f => /control 7/.test(f[2])) && u.nuevas.some(f => /control 8/.test(f[2])));

console.log('7) Paso a producción sin correos repetidos');
m = desde(); m.props.MODO = 'PRODUCCION';
agenda(m).splice(1, agenda(m).length - 1, ...agenda(m).slice(1).reverse());
resumen(m);
check('Producción tras la migración y con la agenda reordenada: ningún correo de alerta; solo el resumen diario', m.correos.filter(c => /^ALERTA/.test(c.asunto)).length === 0 &&
  m.correos.filter(c => /^Conciliación diaria/.test(c.asunto)).length === 1 && /control 8: 4/.test(m.correos[0].cuerpo), m.correos.map(c => c.asunto));
agenda(m).push(nueva('22/12', '20:00', '180000'));
resumen(m);
check('Un evento nuevo en producción: 1 correo de alerta, sin datos personales', m.correos.filter(c => /^ALERTA/.test(c.asunto)).length === 1 &&
  /22-12-2026 20:00, \$180\.000/.test(m.correos.find(c => /^ALERTA/.test(c.asunto)).cuerpo) && !PERSONALES.test(JSON.stringify(m.correos)));
check('Las 4 claves antiguas siguen en ALERTADOS', ANTIGUAS.every(k => JSON.parse(m.props.ALERTADOS).includes(k)));

console.log('8) Validación, conciliación cada 30 minutos y fallas');
m = desde(); agenda(m).push(nueva('22/12', '20:00', '180000'));
const props0 = JSON.stringify(m.props);
let r = validar(m);
check('validacionSoloLectura: muestra solo el evento nuevo, sin escribir filas ni estado', r.salida.alertas.length === 1 && filasTraz(m).length === filasTraz(base).length && JSON.stringify(m.props) === props0, r.salida.alertas);
m = desde(); agenda(m).push(nueva('22/12', '20:00', '180000'));
r = ejecutar(m, 'conciliar', cfg());
check('conciliar (cada 30 min) no revisa la agenda ni cambia TRAZ_EVENTOS', !r.error && m.props.TRAZ_EVENTOS === base.props.TRAZ_EVENTOS && filasTraz(m).length === filasTraz(base).length);
m = desde(); m.props.TRAZ_EVENTOS = '{roto';
u = unaVez(m, resumen);
check('TRAZ_EVENTOS ilegible: se advierte y se reconstruye; los pendientes se avisan una vez más (nunca se silencian)', !u.r.error && u.nuevas.length === 4 &&
  u.r.salida.advertencias.some(w => /TRAZ_EVENTOS ilegible/.test(w)) && estado(m).p['8|2026-11-27|12:00|130000'], { error: u.r.error, nuevas: u.nuevas.map(claveDe) });
check('Al reconstruirse, el correlativo continúa desde el mayor ya avisado (#5 a #8): ninguna clave se reutiliza', JSON.stringify(u.nuevas.map(f => claveDe(f).split('#')[1])) === '["5","6","7","8"]');
m = desde(); delete m.props.TRAZ_EVENTOS;
u = unaVez(m, resumen);
check('TRAZ_EVENTOS borrado: los 4 pendientes se avisan una vez más con claves nuevas', u.nuevas.length === 4 && u.nuevas.every(f => Number(claveDe(f).split('#')[1]) > 4));
m = desde(); m.libros[AGENDA] = [];
u = unaVez(m, resumen);
check('Agenda inaccesible: el resumen sigue, avisa y conserva TRAZ_EVENTOS', !u.r.error && m.props.TRAZ_EVENTOS === base.props.TRAZ_EVENTOS && u.r.salida.advertencias.some(w => /Trazabilidad no disponible/.test(w)));
m = desde(); for (let k = 0; k < 400; k++) agenda(m).push(nueva(String(1 + (k % 28)) + '/' + (k < 200 ? '01' : '02'), '10:00', String(100000 + k)));
u = unaVez(m, resumen);
check('400 eventos pendientes distintos: 400 avisos y el estado se recorta bajo 9 KB con advertencia', u.nuevas.length === 400 && m.props.TRAZ_EVENTOS.length <= 8000 &&
  u.r.salida.advertencias.some(w => /recortado/.test(w)), { nuevas: u.nuevas.length, largo: m.props.TRAZ_EVENTOS.length });
u = unaVez(m, resumen);
check('Tras el recorte, los descartados pueden volver a avisarse, nunca quedan en silencio', u.nuevas.length > 0 && u.nuevas.length < 400, u.nuevas.length);

console.log('9) Regresión de los controles 7 a 9 (casos del Registro N.º 176 a 181)');
m = mundo(); control(m)[5][7] = 'Cerrada'; control(m)[6][7] = 'Anulada';
d = directo(m, null);
check('«Cerrada» sigue exceptuando; «Anulada» deja de hacerlo', d.resumen.excepcionesAplicadas === 1 && d.resumen.excepcionesSinFila.length === 0);
m = mundo(); filaN(m, 122)[16] = 'r-2026-001-1 '; m.libros[CRM][0].filas.push(['R-2026-001', '', '', '', '', '', '', 'Confirmada']);
d = directo(m, null);
check('ID con sufijo, minúsculas y espacios se acepta; reserva Confirmada con su fila', d.resumen.control7 === 0 && d.resumen.control9 === 0 && d.resumen.control8 === 3);
m = mundo(); m.libros[CRM][0].filas.push(['R-2026-004', '', '', '', '', '', '', 'Realizada']);
d = directo(m, null);
check('Reserva Realizada sin fila en la agenda → control 7', d.resumen.control7 === 1 && d.alertas[0].clave === 'traz:7:R-2026-004');
m = mundo(); agenda(m).push(nueva('Lunes 8', '', '100000'), nueva('05/01', '', '150000'));
d = directo(m, null);
// v3.3: la fecha ilegible ya no se descarta en silencio: se cuenta y se avisa (control 8) sin suponer fecha ni mostrar el texto.
check('Fecha ilegible: se informa y se avisa sin suponer fecha ni mostrar el texto (v3.3); «05/01» es de 2027',
  d.resumen.fechasIlegibles === 1 && d.alertas.some(a => /05-01-2027/.test(a.texto)) &&
  d.alertas.filter(a => /^traz:8:~[0-9a-f]{10}\|\|100000#\d+$/.test(a.clave) && /fecha no reconocida/.test(a.texto) && !/lunes/i.test(a.texto)).length === 1);
check('Las filas anteriores al 23-11 nunca avisan', !directo(mundo(), null).alertas.some(a => Number(a.etiqueta.split(' ')[1]) < 116));
m = mundo(); filaN(m, 116)[16] = 'PREVIO';
d = directo(m, null);
check('«PREVIO» en la columna Q se rechaza como ID (control 9)', d.resumen.control9 === 1 && d.resumen.control8 === 3);

console.log('\nTrazabilidad (versión 3.2): ' + ok + ' de ' + total + (fallidas.length ? '\nFallidas: ' + fallidas.join(' | ') : ''));
process.exitCode = ok === total ? 0 : 1;
