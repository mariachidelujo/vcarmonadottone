/**
 * Controles 7 a 9 de la trazabilidad (decisión 49): cruzan la pestaña Reservas del CRM con la columna
 * «ID RESERVA» de la agenda, que es otra planilla. Solo lectura: no escribe en el CRM ni en la agenda.
 * De la agenda lee únicamente FECHA, HORARIO, VALOR e ID RESERVA (sin nombres, teléfonos ni direcciones).
 * Se ejecutan en el resumen diario y en validacionSoloLectura(), solo si Config.gs tiene TRAZABILIDAD.
 *
 *   7. Reservas Confirmada o Realizada sin fila en la agenda.
 *   8. Filas de la agenda con valor, fecha desde INICIO_CONTROL, sin ID y sin excepción registrada.
 *   9. IDs de la agenda mal escritos o que no existen en Reservas (la columna Q solo admite ID reales).
 *
 * Excepciones temporales: filas «EXC-AAAA-NNN» de la pestaña Control del CRM (fecha, hora y valor de la
 * agenda, con Estado «Vigente» o «Cerrada»). Se identifican por su contenido, no por el número de fila,
 * para que sigan valiendo si el equipo inserta u ordena filas en la agenda. Cada excepción cubre un solo evento.
 *
 * Identificación de los avisos (versión 3.2, 30-11-2026):
 *   - Un evento de la agenda se identifica por su fecha, hora y valor normalizados («2026-11-27|12:00|130000»),
 *     nunca por su número de fila. «3/12», «03/12» y «03-12-2026» son la misma fecha; «19:00», «19:00:00»,
 *     «7:00 PM» y «19.00 hrs», la misma hora; «200000», «$200.000» y «200.000,00», el mismo valor. El número de fila
 *     solo se muestra para ubicar el evento: ordenar o insertar filas no repite avisos.
 *   - Eventos distintos con la misma fecha, hora y valor no se fusionan: se cuentan por separado y cada evento
 *     nuevo genera su propio aviso, con un número correlativo que nunca se repite («…#7»). Si el número de filas con
 *     esa identidad aumenta mientras el de pendientes no, se avisa «posible evento nuevo»: es el caso en que un
 *     evento recibió su ID y otro igual se agregó entre dos revisiones; nunca se silencia.
 *   - El estado (eventos pendientes por identidad) se guarda en la Propiedad del script TRAZ_EVENTOS. ALERTADOS
 *     solo recibe las claves nuevas; nunca se borra ni se reinicia.
 *   - Límite: si una fila sin ID cambia de cliente sin cambiar fecha, hora ni valor, sigue siendo el mismo evento
 *     para este control, porque no lee datos personales. El conteo diario del resumen la sigue mostrando.
 *
 * Fechas de la agenda (versión 3.3, 12-12-2026):
 *   - Primero se interpreta el texto mostrado, igual que en la 3.2: las identidades que la 3.2 reconoce no cambian.
 *   - Si el texto no se reconoce (p. ej. «vie 04-12-2026», formato «ddd dd-mm-yyyy»), se usa la fecha real de la
 *     celda (getValues) cuando es una fecha válida, con el día formateado en la zona horaria del propio libro.
 *     Un número (46360, 1812) no se toma como fecha.
 *   - Si aun así la fecha no se reconoce y la fila tiene valor y no tiene ID, se avisa en el control 8 («fecha no
 *     reconocida»), sin suponer ninguna fecha y sin mostrar el texto de la celda. Su identidad es la huella del texto
 *     normalizado más la hora y el valor (la misma fórmula de la 3.2), sin número de fila.
 *   - Límites: cambiar el texto ilegible por otro distinto, o corregirlo a una fecha legible con la fila aún sin ID,
 *     produce un aviso más; una fecha vacía no avisa; una fila con ID y fecha ilegible no avisa por la fecha.
 */
var RE_ID_RESERVA = /^(R-\d{4}-\d{3})(-\d+)?$/;
var RE_EXCEPCION = /^EXC-\d{4}-\d{3}$/;
var MAX_ESTADO_TRAZ = 8000;   // caracteres; cada Propiedad del script admite hasta 9 KB

/**
 * previo: estado guardado en TRAZ_EVENTOS ({ seq: n, p: { '8|identidad': [filas, pendientes], '9|…': […] } }) o null.
 * Devuelve { resumen, alertas, estado, advertencias }. No escribe nada: ejecutar_() guarda el estado.
 */
function controlesAgenda_(cfg, previo) {
  var t = cfg.TRAZABILIDAD;
  var crm = SpreadsheetApp.openById(t.CRM_ID);
  var hojaRes = crm.getSheetByName('Reservas');
  var nRes = Math.max(hojaRes.getLastRow() - 1, 0);
  var reservas = nRes ? hojaRes.getRange(2, 1, nRes, 8).getDisplayValues() : [];
  var excepciones = leerExcepciones_(crm.getSheetByName(t.PESTANA_CONTROL || 'Control'), t, crm.getSpreadsheetTimeZone());

  var libroAg = SpreadsheetApp.openById(t.AGENDA_ID);
  var hojaAg = libroAg.getSheetByName(t.PESTANA_AGENDA);
  var zonaAg = libroAg.getSpreadsheetTimeZone();   // las fechas de Sheets se guardan según la zona del libro
  var nAg = Math.max(hojaAg.getLastRow() - 1, 0);
  var col = function (c) { return nAg ? hojaAg.getRange(2, c, nAg, 1).getDisplayValues().map(function (f) { return String(f[0]).trim(); }) : []; };
  var fechas = col(t.COLUMNAS.fecha), horas = col(t.COLUMNAS.hora), valores = col(t.COLUMNAS.valor), ids = col(t.COLUMNAS.id);
  // Valor real de la columna FECHA (Date si la celda es una fecha): solo se usa cuando el texto mostrado no se reconoce.
  var celdasFecha = nAg ? hojaAg.getRange(2, t.COLUMNAS.fecha, nAg, 1).getValues().map(function (f) { return f[0]; }) : [];
  var inicio = t.INICIO_CONTROL;   // «AAAA-MM-DD»: se compara como texto con la fecha normalizada

  var existentes = {};
  reservas.forEach(function (r) { if (r[0]) existentes[String(r[0]).trim().toUpperCase()] = String(r[7]).trim(); });
  var enAgenda = {};
  var g8 = {}, g9 = {}, orden8 = [], orden9 = [];
  // legados: identidades que la 3.2 daba a las filas de este grupo (texto ilegible), para no repetir avisos al actualizar.
  var grupo = function (mapa, orden, clave, ev, legado) {
    if (!mapa[clave]) { mapa[clave] = { ev: ev, filas: 0, sinId: [], exc: [], conId: [], legados: [] }; orden.push(clave); }
    if (legado && mapa[clave].legados.indexOf(legado) === -1) mapa[clave].legados.push(legado);
    return mapa[clave];
  };
  var ilegibles = 0, porCelda = 0;
  for (var i = 0; i < nAg; i++) {
    var fila = i + 2, id = ids[i].toUpperCase();
    var ev = eventoAgenda_(fechas[i], horas[i], valores[i], t, celdasFecha[i], zonaAg);
    if (ev.valor && ev.porCelda) porCelda++;
    var controlable = ev.valor && ev.fecha && ev.fecha >= inicio;
    if (id) {
      var m = RE_ID_RESERVA.exec(id);
      if (!m || !(m[1] in existentes)) grupo(g9, orden9, ev.identidad + '|' + huella_(id), ev, ev.legado && ev.legado + '|' + huella_(id)).conId.push({ fila: fila, id: ids[i] });
      else enAgenda[m[1]] = true;
      if (controlable) grupo(g8, orden8, ev.identidad, ev, ev.legado).filas++;   // cuenta para detectar eventos agregados
      continue;
    }
    if (!ev.valor) continue;
    if (!ev.fecha) {
      if (!fechas[i]) continue;   // fecha vacía: como en la 3.2, no se trata como evento
      ilegibles++;                // fecha no reconocida: se avisa (control 8) sin suponer una fecha
    } else if (ev.fecha < inicio) continue;
    var g = grupo(g8, orden8, ev.identidad, ev, ev.legado);
    g.filas++;
    g.sinId.push(fila);
  }

  var sinFila = [];
  excepciones.forEach(function (e) { if (g8[e.identidad]) g8[e.identidad].exc.push(e.id); else sinFila.push(e.id); });

  var anterior = (previo && previo.p) || {};
  var estado = { seq: (previo && Number(previo.seq)) || 0, p: {} };
  var alertas = [];
  var nuevaClave = function (control, identidad) { estado.seq++; return 'traz:' + control + ':' + identidad + '#' + estado.seq; };
  // Estado previo de un grupo: su clave y, si sus filas tenían otra identidad (texto ilegible que ahora se lee por la
  // celda), lo que esa identidad antigua tenía y ya no conservan las filas que aún la usan. Cada pendiente antiguo se
  // atribuye a un solo grupo: actualizar o pasar a un formato equivalente no repite avisos y nunca silencia uno nuevo.
  var saldos = {};
  var cuenta_ = function (control, g) {
    return control === 8 ? [g.filas, g.sinId.length - Math.min(g.sinId.length, g.exc.length)] : [g.conId.length, g.conId.length];
  };
  var previo_ = function (control, mapa, g, k) {
    var p = (anterior[control + '|' + k] || [0, 0]).slice(), actual = cuenta_(control, g);
    g.legados.forEach(function (l) {
      var q = anterior[control + '|' + l];
      if (!q) return;
      var s = saldos[control + '|' + l];
      if (!s) {
        var resto = mapa[l] ? cuenta_(control, mapa[l]) : [0, 0];
        s = saldos[control + '|' + l] = [Math.max(0, q[0] - resto[0]), Math.max(0, q[1] - resto[1])];
      }
      for (var j = 0; j < 2; j++) { var usa = Math.min(s[j], Math.max(0, actual[j] - p[j])); s[j] -= usa; p[j] += usa; }
    });
    return p;
  };

  var c7 = Object.keys(existentes).filter(function (k) {
    return (existentes[k] === 'Confirmada' || existentes[k] === 'Realizada') && !enAgenda[k];
  });
  c7.forEach(function (k) { alertas.push({ control: 7, clave: 'traz:7:' + k, etiqueta: k, texto: 'Reserva ' + k + ' (' + existentes[k] + ') sin fila en la agenda' }); });

  var control8 = 0, exceptuadas = 0, coincidentes = 0;
  orden8.forEach(function (k) {
    var g = g8[k];
    var cubiertas = Math.min(g.sinId.length, g.exc.length);
    exceptuadas += cubiertas;
    if (g.exc.length > g.sinId.length) sinFila = sinFila.concat(g.exc.slice(g.sinId.length));
    var pendientes = g.sinId.length - cubiertas;
    if (!pendientes) return;
    control8 += pendientes;
    if (g.sinId.length > 1) coincidentes++;
    var prev = previo_(8, g8, g, k);
    var nuevos = Math.max(0, pendientes - prev[1]);
    var posibles = Math.max(0, Math.min(g.filas - prev[0], pendientes) - nuevos);
    estado.p['8|' + k] = [g.filas, pendientes];
    var ubicacion = ubicacion_(g.sinId);
    var detalle = g.sinId.length > 1 ? ' · ' + g.sinId.length + ' filas sin ID con la misma fecha, hora y valor' +
      (cubiertas ? ' (' + cubiertas + ' cubierta' + (cubiertas > 1 ? 's' : '') + ' por excepción)' : '') : '';
    for (var n = 1; n <= nuevos + posibles; n++) {
      alertas.push({ control: 8, clave: nuevaClave(8, k), etiqueta: ubicacion,
        texto: 'Agenda, ' + ubicacion + ' (' + descripcionEvento_(g.ev) + '): ' +
          (n > nuevos ? 'posible evento nuevo sin ID de reserva (aumentaron las filas con la misma fecha, hora y valor)'
                      : !g.ev.fecha ? 'evento con valor y sin ID de reserva cuya fecha no se reconoce: revisar la fecha en la agenda (no se supuso ninguna)'
                      : 'evento sin ID de reserva ni excepción') +
          (nuevos + posibles > 1 ? ' · aviso ' + n + ' de ' + (nuevos + posibles) : '') + detalle });
    }
  });

  var control9 = 0;
  orden9.forEach(function (k) {
    var g = g9[k], filas = g.conId.length;
    control9 += filas;
    var prev = previo_(9, g9, g, k);
    var nuevos = Math.max(0, filas - prev[1]);
    estado.p['9|' + k] = [filas, filas];
    var ubicacion = ubicacion_(g.conId.map(function (x) { return x.fila; }));
    for (var n = 1; n <= nuevos; n++) {
      alertas.push({ control: 9, clave: nuevaClave(9, k), etiqueta: ubicacion,
        texto: 'Agenda, ' + ubicacion + ': «' + g.conId[0].id + '» no es un ID de reserva existente' +
          (filas > 1 ? ' · ' + filas + ' filas con el mismo ID, fecha, hora y valor' : '') + (nuevos > 1 ? ' · aviso ' + n + ' de ' + nuevos : '') });
    }
  });

  var advertencias = [];
  var claves = Object.keys(estado.p).sort();   // la identidad empieza por la fecha: las primeras son las más antiguas
  var descartadas = 0;
  while (JSON.stringify(estado).length > MAX_ESTADO_TRAZ && claves.length) { delete estado.p[claves.shift()]; descartadas++; }
  if (descartadas) advertencias.push('Estado de trazabilidad recortado: ' + descartadas + ' eventos antiguos podrían volver a avisarse una vez (nunca se silencian)');

  return {
    resumen: { control7: c7.length, control8: control8, control9: control9, excepcionesAplicadas: exceptuadas,
               excepcionesSinFila: sinFila, fechasIlegibles: ilegibles, fechasPorCelda: porCelda, eventosCoincidentes: coincidentes },
    alertas: alertas,
    estado: estado,
    advertencias: advertencias
  };
}

/** Excepciones EXC- de la pestaña Control: [{ id, identidad }], una por evento que cubren. */
function leerExcepciones_(hoja, t, zona) {
  var salida = [];
  if (!hoja) return salida;
  var n = hoja.getLastRow();
  if (!n) return salida;
  var celdas = hoja.getRange(1, 2, n, 1).getValues();   // fecha real de la columna B, por si el texto no se reconoce
  hoja.getRange(1, 1, n, 8).getDisplayValues().forEach(function (r, i) {
    var id = String(r[0]).trim();
    var estado = String(r[7]).trim();
    if (RE_EXCEPCION.test(id) && (estado === 'Vigente' || estado === 'Cerrada')) {
      salida.push({ id: id, identidad: eventoAgenda_(r[1], r[2], r[3], t, celdas[i] && celdas[i][0], zona).identidad });
    }
  });
  return salida;
}

/**
 * Evento normalizado: { fecha: 'AAAA-MM-DD' | null, hora: 'HH:MM' | '' | '~huella', valor: número, identidad,
 * legado, porCelda }. La identidad no contiene datos personales: una fecha, una hora y un valor (o huellas de textos
 * sin formato). celda y zona (v3.3, opcionales): valor real de la celda FECHA y zona horaria de su libro; solo se usan
 * si el texto mostrado no se reconoce. legado: identidad que habría dado la 3.2 (solo si la fecha salió de la celda).
 */
function eventoAgenda_(fecha, hora, valor, t, celda, zona) {
  var p = partesFecha_(fecha, t.ANIO_TEMPORADA, t.MES_INICIO_TEMPORADA);
  var iso = p ? p.a + '-' + dos_(p.m) + '-' + dos_(p.d) : null;
  var sinFormato = p ? null : '~' + huella_(normalizarTexto_(fecha));
  var porCelda = false;
  if (!iso) { iso = fechaCelda_(celda, zona); porCelda = !!iso; }
  var h = horaNormalizada_(hora);
  var v = numero_(valor);
  var resto = '|' + h + '|' + v;
  return { fecha: iso, hora: h, valor: v, identidad: (iso || sinFormato) + resto, legado: porCelda ? sinFormato + resto : null, porCelda: porCelda };
}

/**
 * Fecha real de una celda (valor de getValues()) → «AAAA-MM-DD» en la zona horaria del libro, o null.
 * Sheets guarda las fechas sin desfase horario y Apps Script las entrega según la zona del libro: formatearlas en
 * esa misma zona devuelve el día que se ve en la celda. Solo acepta objetos Date válidos desde 1900 (una hora sola
 * llega como 30-12-1899); un número (46360, 1812) o un texto no se toman como fecha.
 */
function fechaCelda_(celda, zona) {
  if (!zona || Object.prototype.toString.call(celda) !== '[object Date]' || isNaN(celda.getTime())) return null;
  var iso = Utilities.formatDate(celda, zona, 'yyyy-MM-dd');
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && Number(iso.slice(0, 4)) >= 1900 ? iso : null;
}

/** «3/12», «03/12», «3-12», «3/12/2026», «03-12-26» o «2026-12-03» → { a, m, d }. Sin año, según la temporada. */
function partesFecha_(texto, anio, mesInicio) {
  var s = String(texto == null ? '' : texto).trim(), m, d, mes, a;
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) { a = Number(m[1]); mes = Number(m[2]); d = Number(m[3]); }
  else if ((m = /^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{4}|\d{2}))?$/.exec(s))) {
    d = Number(m[1]); mes = Number(m[2]);
    a = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : (mes >= mesInicio ? anio : anio + 1);
  } else return null;
  if (mes < 1 || mes > 12 || d < 1 || d > new Date(Date.UTC(a, mes, 0)).getUTCDate()) return null;
  return { a: a, m: mes, d: d };
}

/** «3/12» o «03/12» → fecha. Meses desde MES_INICIO pertenecen al año de la temporada; los anteriores, al siguiente. */
function fechaAgenda_(texto, anio, mesInicio) {
  var p = partesFecha_(texto, anio, mesInicio);
  return p ? new Date(p.a + '-' + dos_(p.m) + '-' + dos_(p.d) + 'T00:00:00') : null;
}

/** «19:00», «19:00:00», «19.00 hrs», «19h», «7 PM» → «19:00». Vacío → ''. Otro texto → huella estable («~…»). */
function horaNormalizada_(texto) {
  var s = String(texto == null ? '' : texto).trim().toLowerCase().replace(/\s+/g, ' ');
  if (!s) return '';
  var m = /^(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?(?::\d{2})?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?\s*(?:hrs?\.?|horas?|h)?$/.exec(s);
  if (m) {
    var h = Number(m[1]), min = m[2] ? Number(m[2]) : 0, valida = true;
    if (m[3]) { if (h < 1 || h > 12) valida = false; else h = (h % 12) + (m[3].charAt(0) === 'p' ? 12 : 0); }
    if (valida && h < 24 && min < 60) return dos_(h) + ':' + dos_(min);
  }
  return '~' + huella_(normalizarTexto_(s));
}

/** «$200.000», «200.000,00» o «200000» → 200000. Los decimales (1 o 2 cifras al final) se descartan. */
function numero_(texto) {
  var s = String(texto == null ? '' : texto).replace(/[^\d.,]/g, '').replace(/[.,]\d{1,2}$/, '');
  return Number(s.replace(/[^\d]/g, '')) || 0;
}

/** Huella corta (SHA-256, 10 caracteres hexadecimales): identifica un texto sin mostrarlo. */
function huella_(texto) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(texto), Utilities.Charset.UTF_8);
  return b.slice(0, 5).map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join('');
}

function dos_(n) { return ('0' + n).slice(-2); }

/** Mayor correlativo («…#n») de las claves de los controles 8 y 9 ya avisadas. */
function correlativoMaximo_(claves) {
  return (claves || []).reduce(function (max, k) {
    var m = /^traz:[89]:.*#(\d+)$/.exec(String(k));
    return m ? Math.max(max, Number(m[1])) : max;
  }, 0);
}

/** «27-11-2026 12:00, $130.000»: fecha, hora y valor, sin datos personales. */
function descripcionEvento_(ev) {
  var f = ev.fecha ? ev.fecha.slice(8, 10) + '-' + ev.fecha.slice(5, 7) + '-' + ev.fecha.slice(0, 4) : 'fecha no reconocida';
  var h = !ev.hora ? '' : ev.hora.charAt(0) === '~' ? ' (hora sin formato)' : ' ' + ev.hora;
  return f + h + ', $' + String(ev.valor).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** [116] → «fila 116»; [116, 117, 120] → «filas 116, 117 y 120». Solo para ubicar el evento. */
function ubicacion_(filas) {
  if (filas.length === 1) return 'fila ' + filas[0];
  return 'filas ' + filas.slice(0, -1).join(', ') + ' y ' + filas[filas.length - 1];
}
