// Simulador de Apps Script, Wix y Google Sheets para probar el código real de conciliacion/*.gs fuera de
// Google. Solo datos sintéticos: ningún nombre, teléfono, correo ni ID real de clientes.
// Toda escritura fuera de la pestaña «Conciliación» del Registro queda registrada como violación.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.join(__dirname, '..');
const ARCHIVOS = ['Conciliacion.gs', 'Trazabilidad.gs'];
const CODIGO = ARCHIVOS.map(f => fs.readFileSync(path.join(DIR, f), 'utf8')).join('\n');

// Formato de fechas como Utilities.formatDate, con zona horaria real.
function formatear(d, tz, f) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz || 'UTC', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
}

// Instante en que el reloj de la zona tz marca a-m-d hh:mm. Si esa hora no existe (cambio de hora), el primer
// instante posterior: así entrega Apps Script una fecha de Sheets cuya medianoche no existe en la zona del libro.
function fechaLocal(a, m, d, hh, mm, tz) {
  const objetivo = Date.UTC(a, m - 1, d, hh || 0, mm || 0);
  for (let ms = objetivo - 16 * 3600e3; ms <= objetivo + 16 * 3600e3; ms += 15 * 60e3) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
    if (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) >= objetivo) return new Date(ms);
  }
  throw new Error('fechaLocal: sin instante para ' + [a, m, d, hh, mm, tz].join(' '));
}

// Una celda es un texto o { mostrar, valor }: getDisplayValues devuelve «mostrar» (texto con formato) y getValues
// devuelve «valor» (Date, número o texto), como en Sheets. Las celdas de texto simple se leen igual por ambas vías.
const esCelda = x => x !== null && typeof x === 'object' && 'mostrar' in x;
const mostrado = x => (x === undefined ? '' : esCelda(x) ? String(x.mostrar) : String(x));
const valorReal = x => (x === undefined ? '' : esCelda(x) ? x.valor : String(x));

// Una pestaña de planilla. Solo la de «Conciliación» admite escritura; cualquier otro método queda vetado.
function crearHoja(libro, nombre, id, filas, escribible, mundo) {
  const lectura = new Set(['getDisplayValues', 'getValues']);
  const rango = (r, c, nr, nc) => new Proxy({}, {
    get(_, metodo) {
      if (metodo === 'getDisplayValues' || metodo === 'getValues') {
        const leer = metodo === 'getValues' ? valorReal : mostrado;
        return () => filas.slice(r - 1, r - 1 + nr).map(f => Array.from({ length: nc || 1 }, (_, k) => leer(f[c - 1 + k])));
      }
      if (metodo === 'setNumberFormat') return function () { return this; };
      if (metodo === 'setValues' && escribible) return v => { v.forEach(x => filas.push(x)); mundo.escrituras.push({ libro, hoja: nombre, filas: v.length }); };
      return () => { mundo.violaciones.push(libro + '/' + nombre + ' → ' + String(metodo)); };
    }
  });
  return new Proxy({}, {
    get(_, metodo) {
      if (metodo === 'getSheetId') return () => id;
      if (metodo === 'getName') return () => nombre;
      if (metodo === 'getLastRow') return () => filas.length;
      if (metodo === 'getRange') return rango;
      if (lectura.has(metodo)) return () => filas;
      return () => { mundo.violaciones.push(libro + '/' + nombre + ' → ' + String(metodo)); };
    }
  });
}

/**
 * mundo: {
 *   ahora, props, envios[], automatizaciones{}, libros{ id: [{ nombre, id, filas }] }, registroId, zonas{ id: zona },
 *   gmail[], fallaWix: null | { codigo, eco } | 'red', claveWix
 * }
 */
function ejecutar(mundo, funcion, config, ...args) {
  mundo.correos = mundo.correos || [];
  mundo.escrituras = mundo.escrituras || [];
  mundo.violaciones = mundo.violaciones || [];
  mundo.llamadasWix = mundo.llamadasWix || [];
  mundo.registros = mundo.registros || [];
  const props = mundo.props;
  const AHORA = new Date(mundo.ahora);
  const ctx = {
    console, JSON, Math, String, Number, Object, Array, Error, RegExp, isNaN,
    Date: class extends Date { constructor(...a) { if (a.length) super(...a); else super(AHORA.getTime()); } static now() { return AHORA.getTime(); } },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in props ? props[k] : null),
      setProperty: (k, v) => { props[k] = String(v); },
      deleteProperty: k => { delete props[k]; },
      getProperties: () => Object.assign({}, props)
    }) },
    MailApp: { sendEmail: (para, asunto, cuerpo) => { mundo.correos.push({ para, asunto, cuerpo }); } },
    Utilities: {
      formatDate: formatear, sleep() {},
      // Como en Apps Script: bytes con signo (-128 a 127).
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: (alg, texto, cs) => Array.from(require('crypto').createHash(alg).update(String(texto), cs).digest()).map(b => (b > 127 ? b - 256 : b)),
      base64DecodeWebSafe: s => Buffer.from(s, 'base64url'),
      newBlob: b => ({ getDataAsString: () => Buffer.from(b).toString('utf8') })
    },
    Logger: { log: x => mundo.registros.push(String(x)) },
    ScriptApp: {
      getProjectTriggers: () => mundo.activadores || [],
      deleteTrigger() {},
      newTrigger: nombre => { const t = { timeBased() { return t; }, everyMinutes() { return t; }, everyDays() { return t; }, atHour() { return t; },
        nearMinute() { return t; }, inTimezone() { return t; }, create() { (mundo.activadores = mundo.activadores || []).push({ getHandlerFunction: () => nombre }); return t; } }; return t; }
    },
    UrlFetchApp: { fetch: (url, o) => {
      mundo.llamadasWix.push(url);
      if (mundo.fallaWix === 'red') throw new Error('Address unavailable: ' + url);
      if (mundo.fallaWix) {
        const cuerpo = mundo.fallaWix.eco ? { message: 'invalid token', details: { header: 'Authorization: ' + o.headers.Authorization } } : { message: 'error' };
        return { getResponseCode: () => mundo.fallaWix.codigo, getContentText: () => JSON.stringify(cuerpo) };
      }
      if (!o.headers.Authorization || !o.headers['wix-site-id']) throw new Error('faltan cabeceras de autenticación');
      let cuerpo;
      if (url.endsWith('/form-submission-service/v4/submissions/namespace/query')) {
        const q = JSON.parse(o.payload).query;
        const f = q.filter || {};
        let lista = mundo.envios.filter(s => (!f.formId || s.formId === f.formId) && (!f.createdDate || s.createdDate > f.createdDate.$gt));
        lista = lista.sort((a, b) => (a.createdDate < b.createdDate ? 1 : -1));
        const desde = q.cursorPaging.cursor ? Number(q.cursorPaging.cursor) : 0;
        const pagina = lista.slice(desde, desde + q.cursorPaging.limit);
        cuerpo = { submissions: pagina, metadata: { cursors: desde + pagina.length < lista.length ? { next: String(desde + pagina.length) } : {} } };
      } else if (url.indexOf('/automations-service/v2/automations/') !== -1) {
        const id = url.split('/').pop().split('?')[0];
        if (!mundo.automatizaciones[id]) return { getResponseCode: () => 404, getContentText: () => '{"message":"not found"}' };
        cuerpo = { automation: mundo.automatizaciones[id] };
      } else throw new Error('URL no simulada: ' + url);
      return { getResponseCode: () => 200, getContentText: () => JSON.stringify(cuerpo) };
    } },
    SpreadsheetApp: { openById: id => {
      const hojas = (mundo.libros[id] || []).map(h => crearHoja(id, h.nombre, h.id, h.filas, id === mundo.registroId && h.nombre === 'Conciliación', mundo));
      return {
        getSheets: () => hojas,
        getSheetByName: n => hojas.find(h => h.getName() === n) || null,
        getSpreadsheetTimeZone: () => (mundo.zonas && mundo.zonas[id]) || 'America/Santiago'
      };
    } },
    Gmail: { Users: { Messages: {
      list: (u, p) => {
        const asunto = /subject:"([^"]+)"/.exec(p.q)[1]; const despues = Number(/after:(\d+)/.exec(p.q)[1]);
        return { messages: (mundo.gmail || []).filter(m => m.asunto === asunto && m.fecha.getTime() / 1000 > despues).map(m => ({ id: m.id })) };
      },
      get: (u, id) => {
        const m = mundo.gmail.find(x => x.id === id);
        return { internalDate: String(m.fecha.getTime()), payload: { mimeType: 'text/plain', body: { data: Buffer.from(m.cuerpo, 'utf8').toString('base64url') } } };
      }
    } } }
  };
  ctx.obtenerConfig_ = () => Object.assign({ WIX_API_KEY: props.WIX_API_KEY }, config);
  vm.createContext(ctx);
  vm.runInContext(mundo.codigo || CODIGO, ctx);   // mundo.codigo: probar un paquete de instalación tal cual
  let salida = null, error = null;
  try { salida = ctx[funcion](...args); } catch (e) { error = String(e && e.message || e); }
  return { salida, error, ctx };
}

module.exports = { ejecutar, formatear, fechaLocal, CODIGO };
