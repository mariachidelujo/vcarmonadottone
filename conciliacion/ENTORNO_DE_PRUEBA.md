# Entorno real de Apps Script: instalación, pruebas y transición

Guía para validar `Conciliacion.gs` versión 3 en Apps Script real **antes** de instalar activadores. Las pruebas de
esta guía no crean activadores. Solo `pruebaAlertaControlada()` escribe, y lo hace en la pestaña
«Conciliación» del Registro.

## 1. Cuenta y archivos

- **Cuenta:** la corporativa de Artistas a Domicilio, propietaria del Registro, del CRM, de «Los de la Quinta»
  y de « Eventos a Domicilio».
- **Proyecto:** uno independiente, «Conciliación Wix → planillas (PRUEBA)», que no se comparte con nadie más.
- **Archivos:**
  - `Conciliacion.gs`, desde este repositorio.
  - `Trazabilidad.gs`, con los controles 7 a 9 de la decisión 49. Solo actúa si `Config.gs` tiene
    `TRAZABILIDAD`; hasta ejecutar esa decisión, se deja comentado.
  - `Config.gs`: el propietario recibe una versión ya completada con los ID del Registro, fuera del
    repositorio. Esa versión **no contiene la clave**.
  - `appsscript.json`, que reemplaza el manifiesto (Configuración del proyecto → mostrar el manifiesto).
    Activa el servicio avanzado Gmail v1.

## 2. Permisos requeridos

| Permiso (alcance OAuth) | Para qué | Riesgo y mitigación |
|---|---|---|
| `spreadsheets` | Leer las columnas de coincidencia del CRM y de las planillas antiguas; escribir solo en «Conciliación» | Da acceso a todas las planillas de la cuenta. Apps Script no puede limitarlo por archivo al abrir por ID. El código está revisado y la reproducción comprobó que no escribe en otras |
| `gmail.readonly` (servicio avanzado Gmail) | Leer los avisos «Nuevo envío de…» de los formularios antiguos | Lee el buzón corporativo, pero solo busca esos asuntos. Los cuerpos se procesan en memoria y no se guardan |
| `script.external_request` | Llamar a la API de Wix | Solo se llama a `www.wixapis.com` |
| `script.send_mail` | Enviar alertas y el resumen diario a la cuenta corporativa | Como máximo unos pocos correos al día |
| `script.scriptapp` | Instalar y desinstalar activadores | No se usa en esta prueba |

## 3. Credencial de Wix (la configura el propietario)

1. **Quién:** solo el propietario o un copropietario de la cuenta de Wix puede generar claves de API
   ([guía oficial](https://dev.wix.com/docs/api-reference/articles/authentication/api-keys/generate-an-api-key)).
2. **Permisos mínimos:** envíos de formularios y lectura de automatizaciones. Wix **no ofrece lectura sola**
   para los envíos: el mínimo es «Manage form submissions», que también permite modificarlos. Si el panel
   permite limitar la clave a un sitio, limitarla a Artistasadomicilio.
3. **Dónde se guarda:** en Apps Script, Configuración del proyecto → Propiedades del script, con el nombre
   `WIX_API_KEY`. **Nunca** en el chat, el código, `Config.gs`, el Registro ni el repositorio.
4. **Rotación:** cada 6 meses, cuando cambie el personal o ante cualquier sospecha.
5. **Revocación:** borrar la clave en el panel de Wix al desinstalar.

`diagnosticoCredenciales()` informa si la clave existe y su largo, pero nunca la muestra.

**Auditoría del manejo de la clave (23-11-2026)**

- **Único lugar de almacenamiento:** Propiedades del script. `Config.gs` solo la lee con `getProperty`.
- **Único uso:** la cabecera `Authorization` de las llamadas a `www.wixapis.com`. No se escribe en el
  registro de ejecución, ni en filas, ni en correos, ni en otras propiedades.
- **Error de Wix que repita la clave:** se la quita antes de recortar el texto (`ocultarClave_`), en errores,
  filas, correos, el diagnóstico y `ULTIMO_ERROR`.
- **Prueba con una clave centinela:** 7 de 7 casos (401, 503, falla de red, resumen, validación y
  diagnóstico). Antes de la corrección fallaban 4: la clave habría llegado a la fila de error, al correo y al
  registro.
- **Repositorio:** la revisión del historial completo y del árbol actual no encontró claves ni tokens
  (0 coincidencias).
- **Límite propio de Google:** cualquier editor del proyecto puede ver las Propiedades del script. El
  proyecto no se comparte; vive solo en la cuenta corporativa, con verificación en 2 pasos.

## 4. Frecuencia

| Modo | Frecuencia | Estado en esta prueba |
|---|---|---|
| `conciliar` | Cada 30 minutos | No se instala (etapa 4 de la sección 15) |
| `resumenDiario` | 08:30 (America/Santiago) | No se instala (etapa 4 de la sección 15) |
| `validacionSoloLectura(dias)` | Manual | Sí; no escribe |
| `pruebaAlertaControlada()` | Manual, 2 veces | Sí; escribe una fila «PRUEBA» |

## 5. Lectura de formularios nuevos

- **Método:** `POST /form-submission-service/v4/submissions/namespace/query`, con el filtro
  `namespace = wix.form_app.form` y `createdDate > desde`, en orden descendente, 100 por página y hasta
  10 páginas.
- **Columna de coincidencia:** se toma de la propia automatización (la que recibe `submissionId`).
- **Cobertura:** solo se exige fila a los envíos posteriores a la creación de cada automatización. Los
  anteriores aparecen como «fuera de cobertura» y no alertan. Esto incluye las solicitudes antiguas que se
  cargaron a mano (decisiones 38 y 48).

## 6. Formularios antiguos (Cuecas y Boleros)

- Sus envíos **no están** en la API anterior. Cada aviso de correo se empareja con **una** fila:
  1. Mismo teléfono (8 últimos dígitos) y misma fecha del evento normalizada: `CONCILIADO`. Si hay varias
     candidatas, el nombre decide.
  2. Mismo teléfono y nombre, pero distinta fecha: `REVISAR`.
  3. Ninguna fila con ese teléfono: `SIN FILA`.
  4. No se pudo leer el teléfono o la fecha: `ILEGIBLE` (posible cambio de plantilla).
- **Requisito:** los avisos deben llegar al buzón corporativo (decisión 31). Mientras no ocurra, la
  validación con la cuenta corporativa mostrará 0 avisos para estos formularios. Es lo esperado, no un
  error.
- **Alternativa de validación** (solo con su autorización): ejecutar una única vez `validacionSoloLectura`
  desde la cuenta que hoy recibe los avisos, y retirar luego ese acceso.

## 7. Prevención de alertas duplicadas

- Cada alerta tiene una clave: el ID del envío, el ID del aviso de Gmail o la automatización con su revisión.
- `ALERTADOS` guarda las claves ya avisadas, y `FILAS_USADAS` evita reutilizar una fila de los formularios
  antiguos.
- La escritura en «Conciliación» omite las claves que ya están en las últimas 300 filas.
- **Orden:** fila, luego estado, luego correo. Si el correo falla, la fila ya quedó escrita y no se repite.

## 8. Manejo de errores

- Ante 429 o 5xx de Wix se reintenta 3 veces, con espera creciente. Otros errores se informan de inmediato
  con su código.
- Un error idéntico se avisa como máximo una vez cada 6 horas. Los contadores de ejecuciones y errores
  aparecen en el resumen diario.
- Además, Apps Script notifica las fallas de los activadores (configurar «inmediatamente»).
- La ausencia del correo diario indica que el monitor se detuvo.

## 9. Límites

**Apps Script, cuenta gmail.com** ([cuotas oficiales](https://developers.google.com/apps-script/guides/services/quotas);
pueden cambiar):

| Cuota | Límite | Uso estimado en producción |
|---|---|---|
| Llamadas URL Fetch al día | 20.000 | Unas 450 (48 ejecuciones × unas 9 llamadas) |
| Destinatarios de correo al día | 100 | 1 resumen, más las alertas que haya |
| Ejecución de activadores al día | 90 minutos | Menos de 16 minutos (48 ejecuciones de 10 a 20 segundos) |
| Tiempo por ejecución | 6 minutos | Menos de 1 minuto |

**Wix:** no se encontró un límite publicado para estos métodos. El script hace pocas llamadas y reintenta
ante 429.

## 10. Recuperación y desinstalación

- **Desinstalar:**
  1. Ejecutar `desinstalarActivadores()`.
  2. Borrar las Propiedades del script: `WIX_API_KEY`, `MODO`, `ALERTADOS`, `TRAZ_EVENTOS`, `FILAS_USADAS`, `BASE_*`,
     `LEGADO_*`, `ULTIMA_REVISION`, `ULTIMA_EJECUCION`, `LATIDO`, `EJECUCIONES`, `ERRORES` y `ULTIMO_ERROR`.
  3. Revocar la clave en Wix.
  4. Retirar el acceso del proyecto en la cuenta de Google (Seguridad → apps con acceso a la cuenta).
- **Efecto:** no quedan cambios en Wix, en el CRM ni en las planillas. Las filas que el script haya escrito
  en «Conciliación» pueden conservarse como historial o borrarse.
- **Error en la prueba:** detenerse, copiar el mensaje del registro de ejecución (no contiene la clave) y
  documentarlo en el Registro.

## 11. Instalación en la cuenta corporativa: procedimiento definitivo (sin activadores)

**Propietaria única del proyecto:** artistasadomiciliochile@gmail.com. La cuenta personal no participa, salvo en
la parte A: la clave de Wix solo la puede generar el propietario de la cuenta de Wix.

**Lo que ya dejó hecho Claude** (no requiere al titular):
- Paquete de 2 archivos: `appsscript.json` y `Conciliacion.gs`. Este último es un archivo único con
  `Conciliacion.gs`, `Trazabilidad.gs` y el `Config.gs` real; no contiene la clave y no está en el repositorio.
- Sintaxis y configuración verificadas; ninguna función ni variable duplicada.
- Las 8 funciones del editor se ejecutan sin parámetros.
- El Registro, el CRM y la agenda pertenecen a la cuenta corporativa (comprobado el 28-11), así que no hay que
  compartir nada.

**Parte A · Clave de Wix (titular de la cuenta de Wix, unos 3 minutos)**
1. Abrir el [Administrador de claves de API](https://manage.wix.com/account/api-keys) → «Generar clave de API».
2. Nombre: «Conciliación Apps Script (cuenta corporativa)». Acceso a sitios: **solo Artistasadomicilio**.
3. Permisos:
   - Formularios de Wix: gestión de envíos. Es el mínimo, porque no existe la lectura sola.
   - Automatizaciones: lectura.
   - Ningún otro.
4. Copiar la clave (⌘C) para pegarla en el paso B5. No pegarla en ningún otro lugar.

**Parte B · Proyecto (cuenta corporativa, unos 7 minutos)**
1. **Sesión limpia.** Abrir una ventana privada de Chrome (⇧⌘N) e iniciar sesión solo con
   artistasadomiciliochile@gmail.com.
2. **Crear el proyecto.** En script.google.com → «Nuevo proyecto». Cambiar el título «Proyecto sin título» por
   «Conciliación Wix → planillas».
3. **Configuración.** En ⚙ Configuración del proyecto:
   - Marcar «Mostrar el archivo de manifiesto "appsscript.json" en el editor».
   - Zona horaria: «(GMT-03:00) Santiago».
4. **Pegar los 2 archivos.** En ‹› Editor:
   - En `appsscript.json`: ⌘A y pegar el archivo `appsscript.json`.
   - En `Código.gs`: ⌘A y pegar el archivo `Conciliacion.gs`.
   - Guardar con ⌘S.
   - El manifiesto activa por sí solo el servicio avanzado Gmail.
5. **Guardar la clave.** En ⚙ Configuración → Propiedades del script → «Agregar propiedad del script»:
   - Propiedad `WIX_API_KEY`; Valor: pegar la clave (⌘V).
   - «Guardar propiedades del script».
   - **No agregar ninguna otra propiedad:** sin `MODO` el proyecto queda en sombra y sin `ACTIVADORES_AUTORIZADOS`
     no puede instalar activadores.
6. **Permisos.** En ‹› Editor, elegir `diagnosticoCredenciales` en la lista de funciones → «Ejecutar» → «Revisar
   permisos» → artistasadomiciliochile@gmail.com.
   - Aparecerá «Google no verificó esta aplicación», porque es un proyecto propio: «Configuración avanzada» → «Ir a
     Conciliación Wix → planillas (no seguro)» → «Permitir».
   - Deben pedirse solo 5 permisos: hojas de cálculo; ver correos (solo lectura); conectarse a un servicio externo;
     enviar correo en su nombre; y administrar activadores. **Si aparece otro, cancelar y avisar.**
7. **Ejecutar, en este orden, eligiendo cada función y pulsando «Ejecutar»:**
   1. `diagnosticoCredenciales`.
   2. `validacion400`.
   3. `pruebaAlertaControlada`, una sola vez.
   4. `resumenDiario`, una sola vez.
8. **Copiar al chat:**
   - El «Registro de ejecución» de `diagnosticoCredenciales` y de `validacion400`. No contienen la clave ni datos
     personales.
   - El ID del script: ⚙ Configuración → ID del script.
   - Si llegó el correo «PRUEBA — canal de alertas…» a la bandeja corporativa, y si fue a spam.

**Resultado esperado de `diagnosticoCredenciales`:**
- `clave`: «configurada (N caracteres)».
- `correo`: «SOMBRA (sin correos)».
- `destinatario`: artistasadomiciliochile@gmail.com.
- `activadores`: `[]`; `activadoresAutorizados`: «NO»; `propiedades`: `["WIX_API_KEY"]`.
- `configuracion`, `envios`, `automatizaciones`, `gmail` y `registro`: «OK»; `crm` y `agenda`: «OK (lectura)».
- Si `gmail` dice «Gmail is not defined»: Editor → Servicios (+) → «Gmail API» → Agregar, y repetir.

**Qué escribe cada función en esta etapa:**

| Función | Escribe | Correo |
|---|---|---|
| `diagnosticoCredenciales` | Nada | No |
| `validacion400` | Nada | No |
| `pruebaAlertaControlada` | 1 fila «PRUEBA» en «Conciliación», que se conserva como evidencia | 1, solo a `CORREO_ALERTAS` (la cuenta corporativa, que se lo envía a sí misma; sin copias) |
| `resumenDiario` | Filas de resumen y del latido en «Conciliación», con origen «sombra»; propiedades técnicas | **No** |

## 12. Secuencia de prueba y resultados esperados

| Paso | Acción | Resultado esperado |
|---|---|---|
| P0 | Parte A y paso B5 | `WIX_API_KEY` presente |
| P1 | Pasos B1 a B4 | Proyecto sin errores de sintaxis |
| P2 | `diagnosticoCredenciales` | Lo indicado en la sección 11 |
| P3 | `validacion400` | Villancicos 5 de 5 con los 7 controles (2 mediciones excluidas); Corporativo 3 de 3; General sin envíos sin fila desde la creación de su automatización; las 7 automatizaciones sin cambios (5 ACTIVE y 2 INACTIVE, cuenta corporativa); Cuecas y Boleros sin evaluación de envíos (sección 14); alertas: ninguna, salvo las de trazabilidad (controles 7 a 9) que correspondan a la agenda del día. Claude lo compara con la última ejecución de la tarea local y con los envíos recibidos entre ambas |
| P4 | Claude revisa «Conciliación» | Sin filas nuevas por P2 y P3 |
| P5 | `pruebaAlertaControlada` | 1 fila «PRUEBA» y 1 correo en la bandeja corporativa |
| P5b | `resumenDiario` | Filas de resumen de General, Villancicos y Corporativo; filas de trazabilidad si las hay; y «Monitor (latido diario)» con «correo: SOMBRA (sin correos)». Ningún correo |

Los activadores (P6) y el paralelo (P7) se hacen solo con la autorización de la sección 15.

## 13. Reparto de tareas (28-11-2026)

| Tarea | Quién | Por qué |
|---|---|---|
| Código, `Config.gs` real, pruebas y documentación | Claude, instancia en la nube (hecho) | No requiere credenciales |
| Parte B de la sección 11 | Propietario, con la cuenta corporativa | Las conexiones de Claude actúan como la cuenta personal y no tienen acceso a script.google.com ni a la API de Apps Script; crear el proyecto desde ellas lo dejaría con la cuenta personal como propietaria |
| Parte A (clave de Wix) | Propietario de la cuenta de Wix | Solo el propietario o un copropietario puede generar claves |
| Ejecutar P2 a P5b y copiar al chat solo los resultados | Propietario | Las funciones corren en su proyecto |
| Verificar P3 a P5b contra el CRM, la agenda, Wix y «Conciliación» | Claude | Tiene lectura de esas fuentes |
| Comparar con la tarea local y preparar cada autorización de la sección 15 | Claude | — |
| Desactivar la tarea local `conciliacion-artistas-wix` | Propietario, con autorización, en el Mac | Corre en la aplicación Claude del Mac |

**Latido visible:** el resumen diario escribe una fila «Monitor (latido diario)» en «Conciliación» con las
ejecuciones, los errores y el modo de correo. Si falta la fila de un día, el monitor se detuvo. Claude puede
comprobarlo sin acceso al correo corporativo.

## 14. Limitación vigente: Cuecas y Boleros

- Sus avisos «Nuevo envío de…» llegan a vcarmonadottone@gmail.com (la cuenta del sitio), no al buzón corporativo
  (decisión 31). Apps Script, que corre en la cuenta corporativa, no puede leerlos.
- Por eso su `legado` va comentado en `Config.gs`. Apps Script vigila el estado, la revisión y la cuenta de sus
  automatizaciones, pero no concilia sus envíos.
- La tarea local tampoco ve esos avisos en el buzón corporativo (Registro N.º 254: «0 avisos»).
- **Solución:**
  1. Que los avisos lleguen también al buzón corporativo (decisión 31).
  2. Descomentar `legado` y ejecutar `validacionSoloLectura(30)` antes de volver a activar los activadores.
- **Solución de fondo:** migrarlos a Wix Forms nuevo (decisión 51).

## 15. Transición desde la tarea local, sin alertas duplicadas

**Regla durante toda la transición:** avisa por correo un solo sistema a la vez.
- Mientras la tarea local siga activa, Apps Script queda en modo sombra (sin `MODO`): concilia y registra, pero no
  envía correos.
- Al desactivar la tarea local, se pone `MODO = PRODUCCION` en el mismo momento.
- La tarea local no se modifica en ninguna etapa anterior a la 6.

| Etapa | Acción | Comprobación para pasar a la siguiente | Autorización |
|---|---|---|---|
| 1. Instalar sin activadores | Sección 11, pasos 1 a 8 | Diagnóstico correcto | Otorgada (28-11) |
| 2. Comprobaciones reales en solo lectura | P3 a P5b | Ninguna escritura salvo P5 y P5b; ningún correo en P5b | Otorgada (28-11) |
| 3. Comparar con la tarea local | Claude compara P3 y P5b con las filas más recientes de la tarea local en «Conciliación» | Mismos resultados: Villancicos 5, Corporativo 3, General sin faltantes y 7 automatizaciones conformes. Cualquier diferencia se explica antes de seguir | — |
| 4. Primera ejecución automática controlada | El propietario agrega `ACTIVADORES_AUTORIZADOS = SI` y ejecuta `instalarActivadores()`. Sigue sin `MODO`, en sombra | Activadores: `conciliar` cada 30 min y `resumenDiario` a las 08:30. A los 30 min hay un `LATIDO` reciente y ningún correo | **Pendiente** |
| 5. Verificar registros, horarios y alertas | Al menos 2 resúmenes diarios en sombra (08:30), con el Mac apagado | Una fila de latido por día; filas con origen «sombra»; alertas iguales a las de la tarea local; 0 errores; ningún correo de Apps Script | — |
| 6. Cambio de sistema | El mismo día: el propietario desactiva la tarea local en el Mac y pone `MODO = PRODUCCION` | El siguiente resumen llega por correo desde Apps Script y la tarea local ya no escribe filas | **Pendiente** (antes del 06-12, fecha en que la tarea local termina sola) |

- **Requisito previo de la etapa 4:** reinstalar la versión 3.2 (sección 16), para que las etapas 4 y 5 prueben el
  mismo código que pasará a producción. `MODO = SOMBRA` equivale a no tener `MODO`: solo `PRODUCCION` envía correos.
- **Al pasar a producción:** las incidencias detectadas en sombra ya quedaron marcadas en `ALERTADOS` y no se
  vuelven a enviar, porque la tarea local ya las avisó. Si alguna solo la vio Apps Script, se revisa en la etapa 5.
- **Recuperación:**
  - Ante cualquier problema en las etapas 4 a 6: `desinstalarActivadores()` (o borrar `MODO`, para volver a la
    sombra) y reactivar la tarea local si ya se había desactivado.
  - Ningún paso modifica Wix, el CRM, la agenda ni los permisos de usuarios.

## 16. Reinstalación de la versión 3.2 (requisito previo de la etapa 4)

**Qué cambia:** solo los avisos de los controles 8 y 9 de la agenda. `Trazabilidad.gs` identifica cada evento por
fecha, hora y valor normalizados, no por su número de fila (README, «Identificación de los avisos de agenda»), y
`Conciliacion.gs` lee y guarda ese estado en la Propiedad `TRAZ_EVENTOS`. No cambian `Config.gs`, `appsscript.json`,
los formularios, las automatizaciones, los correos, `MODO` ni los activadores.

**Efecto esperado y aceptado (autorización del 30-11-2026):** como `TRAZ_EVENTOS` todavía no existe, el primer
`resumenDiario` registra una vez más los eventos pendientes de la agenda con su nueva identificación, solo como filas
en sombra y sin correo. `ALERTADOS` conserva sus claves y solo recibe las nuevas.

**Pasos** (cuenta artistasadomiciliochile@gmail.com, proyecto existente «Conciliación Wix → planillas»):
1. **Antes de cambiar nada:** confirmar en el editor que el archivo instalado coincide con el paquete v3.1 (huella del
   Registro N.º 266). Confirmar también `MODO = SOMBRA`, 0 activadores y la lista de nombres de Propiedades. No modificar
   `ALERTADOS`.
2. Reemplazar todo el contenido del archivo de código por el paquete v3.2 y guardar. Recargar el editor y comprobar que
   el contenido coincide byte por byte con el paquete (huella del Registro). `appsscript.json` debe seguir igual.
3. `diagnosticoCredenciales`: mismo resultado que en el N.º 267 (todos los accesos correctos, modo sombra, 0 activadores).
4. `validacion400`: mismos resultados de formularios y automatizaciones que en el N.º 267. En la agenda, los mismos
   pendientes, con texto de la forma «Agenda, fila 116 (27-11-2026 12:00, $130.000): evento sin ID de reserva ni
   excepción». No escribe nada.
5. `resumenDiario`, **una sola vez**: los resúmenes de General, Villancicos y Corporativo; una fila «Trazabilidad ·
   control 8» por evento pendiente, con clave `[traz:8:AAAA-MM-DD|HH:MM|valor#n]`; y el latido, si es el primero del día.
   Ningún correo. Después aparece la Propiedad `TRAZ_EVENTOS`, y `ALERTADOS` contiene las claves anteriores más las
   nuevas.
6. **No** volver a ejecutar `pruebaAlertaControlada` (el canal de correo ya quedó probado en el N.º 269).
7. Comprobar que siguen 0 activadores y `MODO = SOMBRA`, y que Clientes, Cotizaciones y la agenda no cambiaron.
8. Si cualquier resultado difiere, detenerse y describirlo sin datos personales.

**Reversión:** pegar de nuevo el paquete v3.1 desde Drive (carpeta Respaldos, «INSTALACIÓN APPS SCRIPT —
Conciliacion.gs (paquete b1e1bf0, sin clave)») y guardar. La v3.1 ignora `TRAZ_EVENTOS` y sigue reconociendo sus propias
claves en `ALERTADOS`, así que no repite avisos. No hace falta borrar nada; si se quiere, `TRAZ_EVENTOS` se puede borrar.

## 17. Instalación de la versión 3.3 (fechas de la agenda; requiere autorización)

**Qué cambia:** solo la lectura de la columna FECHA de la agenda en los controles 8 y 9 (README, «Fechas de la agenda»).
Si el texto mostrado no se reconoce (p. ej. «vie 04-12-2026»), se usa la fecha real de la celda, formateada con la zona
horaria del libro. Si tampoco la hay y la fila tiene valor y no tiene ID, se avisa «fecha no reconocida» en lugar de
descartarla en silencio. No cambian `Config.gs` (bloque idéntico al del paquete v3.2, SHA-256 `8a8df94e…`),
`appsscript.json` (`e20f15fa…`), los permisos, `MODO`, los activadores ni las Propiedades.

**Paquete:** archivo único «Conciliacion.gs» v3.3: commit `af19590` (`Conciliacion.gs` y `Trazabilidad.gs`) más el
`Config.gs` real. **67.253 bytes, SHA-256 `6a3c1c9a0aa7dd71717893244823c0fc6feaf17d8e53e4fd74b8d299f590fb85`.** No contiene
la clave. No está en el repositorio porque lleva el `Config.gs` real. Está en Respaldos como «INSTALACIÓN APPS SCRIPT v3.3 —
Conciliacion.gs (paquete af19590, sin clave)», id `13dXqyu2fi9zgWDTeKXvWWFuAfA5_614F`. Se subió el 12-12 con el conector de
Drive, así que su propietario es la cuenta personal. Al descargarlo se comprobó que coincide byte a byte con el paquete
probado.

**Resultado esperado con la agenda del 12-12-2026** (calculado con el paquete exacto; si los datos cambian, cambia también
el resultado y no se fuerza). `validacion400`, en la parte de la agenda:
- Control 7: 1 (R-2026-007 sin ID en la agenda).
- Control 8: 7 pendientes.
- Alertas nuevas: 03-12 19:00 $200.000 (antes $400.000: cambió el valor y con él la identidad), 04-12 22:00 $90.000, 17-12
  11:30 $200.000, 22-12 13:30 $130.000 y 19-12 20:00 $200.000.
- 0 fechas ilegibles y 2 fechas leídas del valor de la celda.
- No se repiten los pendientes del 27-11. El del 18-12 ya tiene ID.

La versión 3.2 daría lo mismo salvo el aviso del 04-12 (5 alertas y 1 fecha ilegible). Esa es la única diferencia que
introduce la 3.3.

**Pasos** (cuenta artistasadomiciliochile@gmail.com, proyecto «Conciliación Wix → planillas»):
1. **Antes de cambiar nada:**
   - Leer la última entrada del Registro.
   - Comprobar en el editor que el archivo instalado es el paquete v3.2 (62.265 bytes, SHA-256 `f5e4903b…`) y que
     `appsscript.json` es `e20f15fa…`.
   - Confirmar `MODO = SOMBRA` y 0 activadores.
   - Anotar los nombres de las Propiedades y una copia de `ALERTADOS` y `TRAZ_EVENTOS`, nunca el valor de `WIX_API_KEY`.

   Si algo difiere, detenerse.
2. Comprobar el tamaño y el SHA-256 del paquete v3.3. Reemplazar todo el contenido del archivo de código y guardar. Recargar
   el editor y comprobar que el contenido coincide con el paquete. No tocar `appsscript.json` ni las Propiedades.
3. Ejecutar solo `validacion400`, que es de solo lectura. Comparar con el resultado esperado, sin datos personales.
4. Comprobar que no cambió nada:
   - `ALERTADOS`, `TRAZ_EVENTOS` y las demás Propiedades, idénticas a las de antes;
   - «Conciliación» sin filas nuevas;
   - 0 correos, 0 activadores y `MODO = SOMBRA`.
5. **No** ejecutar `resumenDiario`, `conciliar` ni `pruebaAlertaControlada`, ni crear activadores. Cuando se autorice, el
   primer `resumenDiario` registrará en sombra cada alerta nueva una sola vez.
6. Registrar una entrada en el Registro.

**Reversión a la 3.2 (sin tocar Propiedades):**
1. Pegar el paquete v3.2 desde Drive. Está en Respaldos, como «INSTALACIÓN APPS SCRIPT v3.2 — Conciliacion.gs (paquete
   4514308, sin clave)» (62.265 bytes, SHA-256 `f5e4903be680de940cdc689b1f52b94c605dca2ea2fe049c8237d4b1743c9eff`).
2. Guardar y comprobar la huella.

Qué ocurre con el estado:
- Si solo se ejecutó `validacion400`, las Propiedades no cambiaron y la reversión es exacta.
- Si ya corrió un resumen con la 3.3, la 3.2 lee el mismo formato de `TRAZ_EVENTOS` y `ALERTADOS`. Las identidades de
  fechas que la 3.2 reconoce siguen valiendo. Las que no lee (el 04-12 y las «~…» de fechas ilegibles) las quita del
  estado en su siguiente resumen, sin avisar.
- El correlativo no retrocede (`correlativoMaximo_` sobre `ALERTADOS`).
- Si después se vuelve a la 3.3, esos eventos, si siguen pendientes, se avisan una vez más: nunca quedan en silencio.
- No hay que borrar ninguna Propiedad.
