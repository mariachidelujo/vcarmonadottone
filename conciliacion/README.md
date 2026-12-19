# Conciliación autónoma Wix → planillas (versión 3.3 instalada; activadores automáticos en sombra)

Monitor que comprueba que cada solicitud enviada en Wix tenga su fila en la planilla que escribe su
automatización. Funciona con el computador apagado y sin Claude Code abierto. Reemplaza la tarea local
`conciliacion-artistas-wix` (Registro N.º 122, 125, 253 y 254). Esa tarea solo corre con la aplicación de escritorio
abierta. Su seguimiento terminó el 06-12-2026 y desde el 07-12 ya no concilia, aunque sigue activa.

**Estado (19-12-2026):**
- **Instalada: versión 3.3** en la cuenta corporativa (proyecto «Conciliación Wix → planillas») desde el 12-12-2026.
  - El 12-12 se validó con `diagnosticoCredenciales` y `validacion400`, y el 14-12 se verificó la instalación (Registro
    N.º 345).
  - Cuando el texto de una fecha de la agenda no se reconoce (p. ej. «vie 04-12-2026»), usa la fecha real de la celda.
    Si tampoco la hay, avisa en lugar de descartar el evento en silencio (sección «Fechas de la agenda»).
  - Los avisos de los controles 8 y 9 identifican cada evento por fecha, hora y valor, no por su número de fila
    (sección «Identificación de los avisos de agenda»).
  - Falta comprobar byte a byte el código instalado. Hoy constan su cabecera y sus resultados.
- **Etapa 4 ejecutada** ([`ENTORNO_DE_PRUEBA.md`](ENTORNO_DE_PRUEBA.md), sección 15; Registro N.º 346, 14-12-2026).
  - Hay 2 activadores en la cuenta corporativa: `conciliar` cada 30 minutos y `resumenDiario` a las 08:24 de Santiago.
  - Funcionan en modo **sombra**: concilian y escriben en «Conciliación», sin correos.
  - Del 15 al 19-12 hubo latido diario y 0 errores (N.º 347 y 348). Esto consta por las filas de «Conciliación»,
    no por una inspección directa de la página de activadores.
- **Validada:** con datos sintéticos (`pruebas/pruebas.js`, 69 de 69; `pruebas/trazabilidad.js`, 57 de 57;
  `pruebas/fechas.js`, 46 de 46), con datos reales del 22-11 (24 de 24) y en la cuenta corporativa (N.º 267, 272 y 345).
- **Paquetes** (fuera del repositorio, sin la clave), en Respaldos:
  - v3.3: id `13dXqyu2fi9zgWDTeKXvWWFuAfA5_614F`, 67.253 bytes, SHA-256
    `6a3c1c9a0aa7dd71717893244823c0fc6feaf17d8e53e4fd74b8d299f590fb85`;
  - v3.2, para revertir: id `1Ol0AQnMTxnUsldQZfsF5YQprl8KVHUs_`, 62.265 bytes, SHA-256
    `f5e4903be680de940cdc689b1f52b94c605dca2ea2fe049c8237d4b1743c9eff`.

  El 19-12 se comprobaron el tamaño y el SHA-256 de ambos. Eso verifica los paquetes, no el código instalado.
- **Pendiente** (cada paso con autorización independiente):
  - la etapa 5 (comprobaciones antes del cambio);
  - la etapa 6: poner `MODO = PRODUCCION` y desactivar la tarea local.

## Modos de correo

| Propiedad del script `MODO` | Concilia y escribe en «Conciliación» | Envía alertas, resumen y errores por correo |
|---|---|---|
| Ausente o cualquier otro valor (**sombra**, predeterminado) | Sí; las filas dicen «Apps Script (sombra, sin correos)» | **No** |
| `PRODUCCION` | Sí | Sí, a `CORREO_ALERTAS` |

El modo sombra existe para la transición: mientras la tarea local siga avisando, Apps Script no envía los
mismos avisos. `pruebaAlertaControlada()` sí envía su correo de prueba en ambos modos, porque se ejecuta a mano.

## Criterios de conciliación

| Formulario | Fuente del envío | Criterio verificable | Resultado posible |
|---|---|---|---|
| General | API de formularios de Wix | El **ID del envío** aparece en la columna donde la automatización lo escribe. Solo se exigen envíos **posteriores a la creación** de la automatización | `CONCILIADO`, `SIN FILA`, `RECIENTE` (menos de 30 min), `EXCLUIDO` (prueba documentada) o `FUERA DE COBERTURA` |
| Villancicos y Corporativo (`controles: 'completos'`) | API de formularios de Wix: **todos** los envíos del formulario, sin filtro de fecha | Los 7 controles de la conciliación local (Registro N.º 252): 1 envío legible; 2 «Fecha solicitud» igual a la recepción (±5 min); 3 su cliente tiene fila en Clientes; 4 fila en Cotizaciones; 5 la cotización apunta a ese cliente; 6 el ID aparece una sola vez; 7 servicio, fecha del evento y comuna iguales a lo enviado (sin distinguir mayúsculas, tildes ni espacios; fechas AAAA-MM-DD o DD-MM-AAAA). Las columnas salen del propio mapeo de la automatización | `CONCILIADO`; alerta por control con clave `c<n>:<ID>`; `RECIENTE`; `EXCLUIDO` por ID exacto |
| Antiguos (Reserva Cueca y Boleros «Reserva Al Lote 2», identificador `comp-…`) | Aviso de correo de Wix: ID de mensaje de Gmail, incluida la carpeta de spam | **Uno a uno:** el aviso se empareja con una fila con el mismo teléfono (8 últimos dígitos) y la misma fecha del evento normalizada (sin tildes, día de la semana ni «de»). Si hay varias candidatas, el nombre decide. Una fila emparejada no se vuelve a usar | `CONCILIADO`; `REVISAR` (coinciden teléfono y nombre, pero no la fecha); `SIN FILA` (ninguna fila con ese teléfono); `ILEGIBLE` (no se pudo leer teléfono o fecha); `EXCLUIDO` |
| Las 7 automatizaciones | API de automatizaciones de Wix | Estado, revisión y cuenta de Google frente a lo esperado en la primera lectura y frente a la lectura anterior después | Alerta una sola vez por cambio |

**Por qué no basta con contar:** en los datos reales, un cliente recurrente tiene 3 filas, de 2024 y 2026.
Solo la fecha del evento identifica la fila correcta; un conteo o una coincidencia por nombre la habría dado
por buena equivocadamente.

**Límites del criterio para formularios antiguos:**
- Si el equipo corrige a mano el teléfono o la fecha en la planilla, aparece `REVISAR` o `SIN FILA`. Son
  falsos positivos, pero visibles.
- Un cliente que repite la misma fecha escrita igual en años distintos podría emparejarse con una fila
  antigua. El riesgo es bajo, y se reduce porque cada fila se usa una sola vez y queda registro de los usos.
- Si Wix cambia la plantilla del aviso, todo pasa a `ILEGIBLE` y alerta; nunca se da por conciliado en
  silencio.
- Requiere que los avisos lleguen al buzón de la cuenta que ejecuta el script (decisión 31). **Hoy no llegan:**
  los avisos de Cuecas y Boleros van a vcarmonadottone@gmail.com, la cuenta del sitio, y no a la corporativa.
  Por eso en `Config.gs` su `legado` va comentado: Apps Script solo vigila el estado de sus automatizaciones,
  no sus envíos. Se activa cuando se resuelva la decisión 31.
- La solución de fondo es migrar esos dos formularios a Wix Forms nuevo, que entrega un ID por envío (decisión 51).

## Identificación de los avisos de agenda (controles 8 y 9, versión 3.2)

| Tema | Comportamiento |
|---|---|
| Identidad de un evento | Fecha, hora y valor normalizados: `2026-11-27|12:00|130000`. Sin datos personales; una hora o fecha sin formato se reemplaza por una huella SHA-256 corta |
| Número de fila | Solo para ubicar el evento en el texto («fila 116»). Ordenar, insertar o borrar filas no repite avisos |
| Formatos equivalentes | «3/12», «03/12», «03-12-2026», «2026-12-03» y «3/12/26»; «19:00», «19:00:00», «7:00 PM», «19.00 hrs» y «19h»; «200000», «$200.000», «200.000,00» y «$ 200.000 CLP» |
| Eventos distintos con la misma fecha, hora y valor | No se fusionan: se cuentan y cada evento nuevo tiene su aviso, con un correlativo que nunca se repite (`…#7`). Una excepción `EXC-` cubre un solo evento |
| Un evento recibe su ID y otro igual se agrega entre dos revisiones | Aviso «posible evento nuevo»: se prefiere un aviso de más a uno silenciado |
| Estado | Propiedad `TRAZ_EVENTOS`: identidades y conteos de los eventos pendientes. `ALERTADOS` solo recibe claves nuevas; nunca se borra ni se reinicia. Si `TRAZ_EVENTOS` se pierde, los pendientes se avisan una vez más con claves nuevas |
| Límite | Si una fila sin ID cambia de cliente sin cambiar fecha, hora ni valor, sigue siendo el mismo evento para este control, porque no lee datos personales. El conteo del resumen diario la sigue mostrando |

## Fechas de la agenda (versión 3.3)

| Tema | Comportamiento |
|---|---|
| Orden de lectura | 1) El texto mostrado, igual que en la 3.2: todas las identidades que la 3.2 reconoce se conservan sin cambios. 2) Si el texto no se reconoce, la fecha real de la celda (`getValues`), solo si es una fecha válida desde 1900 |
| Zona horaria | El día se toma con `Utilities.formatDate(fecha, zona, 'yyyy-MM-dd')` y la zona del propio libro (`getSpreadsheetTimeZone`), porque Sheets guarda las fechas según la zona del libro. Así no se corre el día (p. ej. 22:00 en Santiago no pasa al día siguiente) |
| No se suponen fechas | Un número (46360, 1812), un texto o una hora sola en la columna FECHA no se toman como fecha |
| Fecha que sigue ilegible, con valor y sin ID | Aviso del control 8: «fecha no reconocida … revisar la fecha en la agenda (no se supuso ninguna)», sin mostrar el texto de la celda. Se cuenta además en «fechas de agenda ilegibles» |
| Identidad del aviso de fecha ilegible | Huella SHA-256 (10 caracteres) del texto normalizado, más la hora y el valor: `~<huella>|21:00|100000`. No usa el número de fila ni datos personales. Mayúsculas, tildes, espacios y puntuación no la cambian |
| Cambios de formato | «4/12», «04/12/2026», «vie 04-12-2026» o «viernes, 4 de diciembre de 2026» (con fecha real) son el mismo evento. Si un texto ilegible pasa a fecha real con la misma presentación, tampoco se repite el aviso; cada pendiente antiguo se atribuye una sola vez, de modo que un evento nuevo nunca queda en silencio |
| Resumen | Agrega «N fechas leídas del valor de la celda» |
| Límites | Cambiar un texto ilegible por otro distinto, o corregirlo a una fecha legible con la fila aún sin ID, produce un aviso más. Una fecha vacía no avisa (como en la 3.2). Una fila con ID y fecha ilegible no avisa por la fecha: la sigue su ID. Las fechas ilegibles no se filtran por `INICIO_CONTROL`, porque su fecha se desconoce. Si el año real de la celda difiere del que se deduce de la temporada, cambiar entre «d/m» y una fecha completa cambia la identidad una vez. Al actualizar desde la 3.2, una fila con ID cuya fecha ahora se reconoce entra en el conteo de su fecha; solo si otra fila sin ID tiene la misma fecha, hora y valor podría aparecer una vez un «posible evento nuevo» |

## Revisión de seguridad y robustez

| Tema | Hallazgo | Estado en v2 |
|---|---|---|
| Permiso de Wix | **No existe permiso de solo lectura para envíos de formularios.** La consulta exige «Manage form submissions» (`forms:v4:submission:query_submissions_by_namespace`), que también permite modificarlos. Las automatizaciones sí tienen lectura (`AUTOMATIONS.AUTOMATION_READ`). Una clave de API no está ligada a un sitio | Riesgo aceptado con mitigación. La clave va solo en Propiedades del script, de un proyecto que pertenece únicamente a la cuenta corporativa (con verificación en 2 pasos). Se debe limitar al sitio si el panel lo permite, rotar cada 6 meses o ante cambios de personal, y revocar al desinstalar |
| Google | `spreadsheets` da acceso a todas las planillas de la cuenta (no se puede limitar por archivo al abrirlas por ID). Gmail se lee con `gmail.readonly` mediante el servicio avanzado, no con `GmailApp`, que exige acceso completo | Mitigado. El código solo escribe en «Conciliación» y la reproducción verifica que no escribe en otras planillas |
| Datos personales | v1 guardaba en memoria los valores de cada envío | Eliminado. Los cuerpos de los avisos se procesan en memoria. En filas y correos solo quedan ID, fechas y clasificaciones |
| Spam | v1 no veía la carpeta de spam | La búsqueda usa `in:anywhere` |
| Primera ejecución | v1 aceptaba como línea base lo que encontrara | Compara con lo esperado en la configuración (estado, revisión y cuenta) |
| Falsas alertas | Envíos anteriores a la automatización y pruebas documentadas | Cobertura desde la creación de cada automatización, más la lista `EXCLUIDOS` |
| Idempotencia | Filas y correos podían repetirse ante fallas parciales | Cada alerta lleva una clave. El orden es fila, luego estado, luego correo. Probado con una falla de correo simulada |
| Errores | Un error persistente enviaba un correo cada 30 minutos | Se silencia 6 horas por error idéntico; los contadores aparecen en el resumen diario |
| Límites de API | Más de 500 envíos se truncaban y la marca avanzaba igual | Hasta 10 páginas. Si la ventana queda incompleta, se advierte y la marca no avanza. Hay reintentos ante 429 y 5xx |
| Concurrencia | — | `LockService`: una sola ejecución a la vez |
| Control de ejecuciones | — | `LATIDO`, contadores de ejecuciones y errores, registro de ejecuciones de Apps Script y correo diario (si falta, hay alarma). Desde el 26-11, además, una fila diaria «Monitor (latido diario)» en «Conciliación», idempotente por día |
| Error de rango | v1 podía omitir la última fila al revisar duplicados | Corregido |
| Fuga de la clave en mensajes de error (23-11) | Si Wix repitiera la clave en una respuesta 4xx, el texto (recortado a 200 caracteres) llegaba a la fila de error, al correo y a `ULTIMO_ERROR` | `ocultarClave_` la quita antes de recortar. Prueba con clave centinela: 7 de 7 (antes, 3 de 7) |
| Calendario (controles 12 a 16; preparado el 26-11) | El calendario operativo será de la cuenta corporativa (`trazabilidad/DISENO_CALENDAR.md`, sección 5) | `Calendario.gs`: solo lectura y a pedido (`revisionCalendarioSoloLectura`), sin activador. No lee invitados ni ubicación; las alertas llevan solo ID de reserva y fechas; en Propiedades guarda solo identificadores de evento, y solo si se pide. **No está en el manifiesto**: el servicio avanzado Calendar y `calendar.readonly` se agregan en la etapa 2, con autorización |
| Trazabilidad (decisión 49) | Los controles 7 a 9 cruzan con la agenda, que es otra planilla | `Trazabilidad.gs`: solo lectura, en el resumen diario. Lee de la agenda solo FECHA, HORARIO, VALOR e ID RESERVA, y las excepciones `EXC-` de la pestaña «Control» del CRM. Si la agenda falla, se avisa sin detener la conciliación |

## Plan de pruebas reales en Apps Script (con la cuenta corporativa)

Permisos, credencial, frecuencia, límites, desinstalación y resultados esperados de cada paso: ver
[`ENTORNO_DE_PRUEBA.md`](ENTORNO_DE_PRUEBA.md).

| Paso | Acción | Criterio de aceptación | Escribe |
|---|---|---|---|
| P0 | El propietario crea la clave de API de Wix (envíos de formularios y lectura de automatizaciones) y la guarda en Propiedades del script como `WIX_API_KEY`. **Nunca en el chat, el código, el Registro ni el repositorio** | La clave está en Propiedades | — |
| P1 | Copiar `Conciliacion.gs`, `appsscript.json` y `Config.gs` (desde el ejemplo, con los ID del Registro N.º 152 y 154). Para los formularios antiguos, dejar `legado` solo si ya se resolvió la decisión 31 | El proyecto guarda sin errores | — |
| P2 | Ejecutar `diagnosticoCredenciales()` | `envios`, `automatizaciones`, `gmail` y `registro` en «OK» | No |
| P3 | Ejecutar `validacion400()` (sin parámetros, para el editor) y comparar con la conciliación local (Registro N.º 252 a 254) | Villancicos 5 de 5 (2 mediciones excluidas) y Corporativo 3 de 3, con los 7 controles y sin alertas; General sin envíos sin fila desde la creación de su automatización; las 7 automatizaciones sin cambios (5 ACTIVE y 2 INACTIVE, cuenta corporativa). Cuecas y Boleros no se evalúan (sección «Límites»). Trazabilidad: los controles 7 a 9 según la agenda del día | No |
| P4 | Comprobar que P2 y P3 no escribieron nada | Mismas filas en «Conciliación»; Propiedades solo con `WIX_API_KEY`; ningún correo | — |
| P5 | Ejecutar `pruebaAlertaControlada()` dos veces | 1 fila «PRUEBA» y 2 correos en la bandeja de entrada corporativa (no en spam). Borrar la fila después | Solo «Conciliación» |
| P6 | Con autorización: Propiedad `ACTIVADORES_AUTORIZADOS = SI`, ejecutar `instalarActivadores()` **en modo sombra** y, a los 30 minutos, revisar el registro de ejecuciones | Ejecución correcta, `LATIDO` reciente, filas «sombra» y ningún correo | Solo «Conciliación» |
| P7 | Paralelo con la tarea local hasta el 05-12, en modo sombra | Resultados iguales y ninguna alerta falsa. Recién entonces, con autorización, se desactiva la tarea local y se pone `MODO = PRODUCCION` | Solo «Conciliación» |

## Recuperación ante una alerta

- **`SIN FILA` (formulario nuevo):**
  1. Abrir el envío en el panel de Wix (Formularios → envíos) por su ID.
  2. Confirmar que falta la fila buscando el ID en la planilla.
  3. Reingresarla con el mismo mapeo de la automatización, a mano o por Claude con autorización.
  4. Documentarla en el Registro.
- **`SIN FILA` o `REVISAR` (formulario antiguo):** abrir el aviso de Gmail por su ID, buscar en la planilla
  por teléfono y fecha, y corregir o reingresar la fila.
- **`ILEGIBLE`:** revisar si Wix cambió la plantilla del aviso y ajustar las etiquetas en `buscarAvisos_`.
- **Cambio de automatización:** verificar en Wix quién lo hizo y por qué. Si no estaba autorizado,
  restaurarlo desde el respaldo de configuración (Registro N.º 100).

## Reversión

Ejecutar `desinstalarActivadores()`, o borrar el proyecto, y revocar la clave de API de Wix. No deja cambios
en Wix, en el CRM ni en las planillas, salvo las filas agregadas a «Conciliación».

Volver de la versión 3.3 a la 3.2 (sin tocar Propiedades): [`ENTORNO_DE_PRUEBA.md`](ENTORNO_DE_PRUEBA.md), sección 17.

## Validación con datos reales (22-11-2026)

Se ejecutó el código real de `Conciliacion.gs` con los servicios sustituidos por datos reales capturados en
modo lectura:
- 128 envíos de Wix y las 8 automatizaciones.
- La columna de ID del CRM.
- Las planillas «Reserva Pagina» y « Eventos».
- Los 16 avisos de los formularios antiguos de 2026.

| Escenario | Resultado |
|---|---|
| General | 25 de 25; 94 envíos fuera de cobertura |
| Cuecas | 2 conciliados y 2 pruebas excluidas |
| Boleros | 11 conciliados y 1 sin fila, el caso ya documentado del 19-08 |
| Carga histórica (Villancicos y Corporativo como si estuvieran activas) | 4 de 4 y 3 de 3 |
| Fallas inyectadas | Fila quitada del CRM, fila quitada de Boleros, fecha editada, cambio de revisión o de cuenta, plantilla cambiada: todas detectadas |
| Idempotencia y falla de correo | Correctas |
| Modo validación | Sin escrituras |
| Prueba controlada | Idempotente |

Resultado: **23 de 23**. Los datos de prueba contienen datos personales, así que no se incluyeron en el
repositorio.

**Pruebas adicionales (23-11-2026)**, con los cambios de esta fecha:

| Prueba | Resultado |
|---|---|
| Reproducción anterior (regresión) | 23 de 23 |
| Clave centinela (401, 503, falla de red, resumen, validación y diagnóstico) | 7 de 7 |
| `Trazabilidad.gs` con las fechas y valores reales de la agenda: excepciones `EXC-` en «Control» (vigente, cerrada, anulada, fila modificada, filas insertadas), `PREVIO` rechazado en Q, varias fechas, ID mal escrito o inexistente, reservas sin fila, filas nuevas, fecha ilegible, no repetir alertas y agenda inaccesible | 17 de 17 |

**Pruebas del 26-11-2026** (`Calendario.gs`, más la regresión de los otros archivos):

| Prueba | Resultado |
|---|---|
| Controles 12 a 16 con los 7 eventos reales del 26-11 reducidos a hora y valor, más casos inyectados: sin ID, ID inexistente, duplicado, sufijos -1 y -2, cambio de fecha, hora y precio, evento eliminado o cancelado, reserva Cancelada con evento activo, `[CANCELADA]`, evento ajeno, ventana de fechas, propiedad privada, ID en la descripción y alertas sin datos personales | 18 de 18 |
| Regresión: reproducción 23 de 23, clave centinela 7 de 7 (con los tres archivos cargados juntos) y trazabilidad 17 de 17 | Sin cambios |

**Pruebas del 28-11-2026** (versión 3: controles completos, modo sombra y bloqueo de activadores).
Ejecutar desde la raíz del repositorio: `node conciliacion/pruebas/pruebas.js` (datos sintéticos; sin datos de
clientes; termina con código 0 solo si todo pasa).

| Prueba | Resultado |
|---|---|
| Línea base del Registro N.º 252 a 254: Villancicos 5 de 5 y Corporativo 3 de 3 sin alertas, General con su criterio, 7 automatizaciones conformes, trazabilidad y validación sin escrituras | 8 de 8 |
| Faltante, ID duplicado, comuna, fecha del evento y servicio distintos, recepción distinta, cliente sin fila y vínculo erróneo: 1 alerta del control correcto y sin datos personales; envío reciente; exclusión solo por ID exacto | 12 de 12 |
| Correos: sombra sin correos; producción con 3 ejecuciones = 1 correo de alerta; el resumen no repite la alerta; `MODO` debe ser exacto | 7 de 7 |
| Automatizaciones: cambio de revisión avisado una vez; desactivación detectada | 2 de 2 |
| Clave centinela en 7 escenarios de error (401, 503, red, resumen, validación, diagnóstico y sombra); error repetido = 1 correo; error en sombra = fila sin correo | 9 de 9 |
| Escrituras: CRM (Clientes, Cotizaciones, Reservas, Pagos, Control), agenda, planilla antigua y pestaña Registro idénticos; solo «Conciliación» y propiedades técnicas; última ejecución registrada; latido idempotente | 10 de 10 |
| Activadores bloqueados sin `ACTIVADORES_AUTORIZADOS = SI` | 2 de 2 |
| Formulario antiguo (emparejamiento por aviso) | 1 de 1 |
| Editor (28-11, segunda tanda): las 8 funciones públicas corren sin parámetros; `validacion400()` revisa 400 días sin escribir y deja un resumen sin datos personales; el diagnóstico informa el modo, los activadores y solo los nombres de las propiedades; `pruebaAlertaControlada()` envía solo a `CORREO_ALERTAS`; se rechazan destinatarios múltiples o con nombre | 18 de 18 |
| **Total** | **69 de 69** |
| Regresión con datos reales del 22-11 (fuera del repositorio; en modo producción) | 24 de 24 |
| Regresión: clave centinela 7 de 7, trazabilidad 17 de 17, calendario 18 de 18 | Sin cambios |
| En seco con los envíos reales de Villancicos y Corporativo del 28-11 (fuera del repositorio) | 5 de 5 y 3 de 3; 0 alertas, 0 escrituras, 0 correos |

**Pruebas del 12-12-2026** (versión 3.3: fechas de la agenda). Ejecutar desde la raíz del repositorio:
`node conciliacion/pruebas/fechas.js`. Usa datos sintéticos y compara las identidades con el código de la 3.2 (commit 30014fa).

| Prueba | Resultado |
|---|---|
| «vie 04-12-2026» con fecha real: 2026-12-04, misma identidad que «4/12»; con el estado del N.º 272, un solo aviso nuevo (`…|22:00|90000#5`) y las 4 alertas conocidas no se repiten; la 3.2 da 0 avisos y 1 fecha ilegible; otras 7 presentaciones de la misma fecha | 8 de 8 |
| Reconocimiento de la 3.2 intacto: 924 combinaciones de fecha, hora y valor conservan exactamente su identidad aunque la celda tenga otra fecha; textos ilegibles con celda sin fecha; llamadas sin celda; temporada («05/01» es de 2027); fecha real anterior a `INICIO_CONTROL` | 5 de 5 |
| Zona horaria: 00:00 y 22:00 en Santiago; el mismo instante en Madrid sería otro día; libro con zona Madrid; cambios de hora del 06-09-2026 y del 04-04-2027; hora sola; sin zona | 7 de 7 |
| Fechas realmente ilegibles («Lunes 8», 1812, 46360, fecha inválida, hora sola): 5 avisos explícitos sin el texto de la celda ni datos personales; fila con ID y fecha vacía no avisan | 5 de 5 |
| Dos revisiones seguidas (cada aviso una vez); orden invertido con filas insertadas; 5 cambios de formato del 04-12; variantes del texto ilegible; límites (otro texto; corrección a fecha legible) | 7 de 7 |
| Texto ilegible que pasa a fecha real con la misma presentación: 0 avisos repetidos; un evento nuevo igual no se silencia; conversión parcial; formato «ddd» con otro viernes | 5 de 5 |
| Eventos coincidentes (fecha real y texto; dos ilegibles iguales): avisos separados | 2 de 2 |
| `ALERTADOS` conserva las 8 claves del N.º 272 en orden; `TRAZ_EVENTOS` conserva sus 4 pendientes; correlativo 4 → 5; si se pierde el estado, el correlativo sigue (6 a 10) | 3 de 3 |
| Validación sin escrituras, correos ni cambios de Propiedades; resumen con «fechas leídas del valor de la celda»; excepciones con fecha real o escrita «4/12» | 4 de 4 |
| **Total** | **46 de 46** |
| Regresión: `pruebas/pruebas.js` 69 de 69; `pruebas/trazabilidad.js` 57 de 57 (el caso «Lunes 8» ahora exige el aviso); datos reales del 22-11 24 de 24; clave centinela 7 de 7; trazabilidad del 26-11 17 de 17 (1 expectativa cambiada a propósito: la fecha ilegible ahora avisa); calendario 18 de 18 | Sin otros cambios |
| Mutaciones (fuera del repositorio): quitar la fecha de la celda, los avisos de ilegibles, la zona del libro, las identidades antiguas o el saldo único hace fallar las pruebas | 5 de 5 detectadas |

**Pruebas del 30-11-2026** (versión 3.2: identificación estable de los avisos de agenda). Ejecutar desde la raíz del
repositorio: `node conciliacion/pruebas/trazabilidad.js` (fechas, horas y valores reales de la agenda al 29-11, sin datos
personales; las columnas personales llevan valores sintéticos que se verifica que nunca aparecen).

| Prueba | Resultado |
|---|---|
| Agenda real del 29-11: controles 7 = 0, 8 = 4 (filas 116, 118, 122 y 124), 9 = 0; EXC-2026-003 aplicada y EXC-2026-004 sin fila; claves sin número de fila; sin datos personales | 5 de 5 |
| Migración desde la v3.1: las 4 alertas se registran una vez más en sombra, sin correos; `ALERTADOS` conserva las 4 claves antiguas; no se repiten en el siguiente resumen | 6 de 6 |
| Orden invertido y mezclado, filas insertadas y fila borrada: 0 avisos repetidos | 5 de 5 |
| Formatos equivalentes de fecha, hora y valor, en la agenda y en las excepciones; hora sin formato; fechas inválidas; huella | 8 de 8 |
| Eventos coincidentes: 2 avisos distintos; un tercero se avisa; igual a uno ya avisado; reemplazo entre revisiones («posible evento nuevo»); resuelto y luego otro igual; borrado y luego otro igual; una excepción cubre un solo evento; excepción sobrante | 11 de 11 |
| Cambio de valor, control 9 (clave por contenido, reordenación, ID repetido) y borrado de un ID (controles 7 y 8) | 5 de 5 |
| Producción tras la migración: agenda reordenada sin correos de alerta; un evento nuevo = 1 correo sin datos personales; claves antiguas conservadas | 3 de 3 |
| Validación sin escrituras; `conciliar` no toca la agenda; estado ilegible o borrado (se reconstruye sin reutilizar claves); agenda inaccesible; 400 eventos (estado bajo 9 KB) | 8 de 8 |
| Regresión de los controles 7 a 9 (excepción cerrada y anulada, sufijos, reserva sin fila, fecha ilegible, filas históricas, «PREVIO») | 6 de 6 |
| **Total** | **57 de 57** |
| Regresión: `pruebas/pruebas.js` 69 de 69; datos reales del 22-11 24 de 24; clave centinela 7 de 7; trazabilidad del 26-11 17 de 17; calendario 18 de 18 | Sin cambios |

**Pruebas del 26-11-2026, segunda tanda** (fila de latido diario en `Conciliacion.gs`):

| Prueba | Resultado |
|---|---|
| Reproducción con datos reales: 2 expectativas ajustadas (el resumen ahora escribe además la fila de latido) y 1 caso nuevo (un segundo resumen el mismo día no repite el latido) | 24 de 24 |
| Clave centinela, con los tres archivos cargados juntos | 7 de 7 |
| Trazabilidad: 2 expectativas ajustadas por la fila de latido | 17 de 17 |
| Calendario (sin cambios de código) | 18 de 18 |
