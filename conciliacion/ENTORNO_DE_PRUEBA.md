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
  2. Borrar las Propiedades del script: `WIX_API_KEY`, `ALERTADOS`, `FILAS_USADAS`, `BASE_*`, `LEGADO_*`,
     `ULTIMA_REVISION`, `LATIDO`, `EJECUCIONES`, `ERRORES` y `ULTIMO_ERROR`.
  3. Revocar la clave en Wix.
  4. Retirar el acceso del proyecto en la cuenta de Google (Seguridad → apps con acceso a la cuenta).
- **Efecto:** no quedan cambios en Wix, en el CRM ni en las planillas. Las filas que el script haya escrito
  en «Conciliación» pueden conservarse como historial o borrarse.
- **Error en la prueba:** detenerse, copiar el mensaje del registro de ejecución (no contiene la clave) y
  documentarlo en el Registro.

## 11. Instalación en la cuenta corporativa, paso a paso (sin activadores)

La cuenta **artistasadomiciliochile@gmail.com** es la propietaria definitiva del proyecto, de sus activadores y de
sus correos. La cuenta personal no se usa para el proyecto en ningún paso. La única excepción es la clave de Wix, que solo
puede generar el propietario de la cuenta de Wix (paso 5).

1. **Navegador separado para la cuenta corporativa.** Abrir un perfil nuevo de Chrome (o una ventana privada)
   e iniciar sesión **solo** con artistasadomiciliochile@gmail.com. Comprobar en myaccount.google.com →
   Seguridad que la verificación en 2 pasos esté activada.
2. **Crear el proyecto.** En script.google.com: «Nuevo proyecto», con el nombre «Conciliación Wix → planillas».
   En ⚙ Configuración del proyecto:
   - Zona horaria: America/Santiago.
   - Marcar «Mostrar el archivo de manifiesto "appsscript.json" en el editor».
3. **Copiar los archivos**, uno por archivo del editor, con el mismo nombre:
   - `appsscript.json`, que reemplaza todo su contenido.
   - `Conciliacion.gs` y `Trazabilidad.gs`, desde este repositorio (rama `claude/bold-darwin-p0pdfd`).
   - `Config.gs`, el que entrega Claude fuera del repositorio. No contiene la clave.
   - Borrar el archivo `Código.gs` vacío y guardar. `Calendario.gs` no se copia (etapa 2 del calendario).
4. **Servicio avanzado Gmail:** Editor → Servicios (+) → «Gmail API» v1, con el identificador `Gmail`. Ya
   queda declarado en el manifiesto.
5. **Clave de Wix (propietario de la cuenta de Wix, en su propio navegador):**
   1. Abrir el [Administrador de claves de API](https://manage.wix.com/account/api-keys) → «Generar clave de API».
   2. Nombre: «Conciliación Apps Script (cuenta corporativa)».
   3. Acceso a sitios: **solo** Artistasadomicilio, no todos los sitios de la cuenta.
   4. Permisos:
      - Formularios de Wix: gestión de envíos. Es el mínimo disponible, porque no existe la lectura sola.
      - Automatizaciones: lectura.
      - Nada más: ni contactos, ni sitio, ni pagos, ni tienda.
   5. Copiar la clave **una sola vez**.
6. **Guardar la clave.** En el proyecto, con la cuenta corporativa: ⚙ Configuración del proyecto → Propiedades del
   script → «Agregar propiedad del script» → Propiedad `WIX_API_KEY`, Valor = la clave → Guardar.
   - No pegarla en el chat, en un correo, en `Config.gs`, en el Registro ni en el repositorio.
   - No agregar todavía `MODO` ni `ACTIVADORES_AUTORIZADOS`.
7. **Aprobar los permisos.** En el editor, elegir la función `diagnosticoCredenciales` → Ejecutar → «Revisar
   permisos» → elegir artistasadomiciliochile@gmail.com. Google avisará que la aplicación no está verificada,
   porque es un proyecto propio: «Configuración avanzada» → «Ir a Conciliación Wix → planillas». Deben aparecer
   solo estos 5 permisos: ver y administrar las hojas de cálculo; ver los correos (solo lectura); conectarse a
   un servicio externo; enviar correo como usted; y administrar activadores. **Si aparece otro, detenerse.**
8. **Resultado esperado de `diagnosticoCredenciales()`** (registro de ejecución):
   - `clave`: «configurada (N caracteres)».
   - `correo`: «SOMBRA (sin correos)».
   - `activadores`: 0.
   - `envios`, `automatizaciones`, `gmail` y `registro`: «OK».
   - Copiar al chat solo ese resultado: no contiene la clave.
9. **Accesos que ya existen** (comprobados el 23-11 y el 26-11):
   - La cuenta corporativa es propietaria del Registro, del CRM y de la agenda.
   - No hay que compartir nada nuevo.
10. **Seguir con P3 a P5b** de la sección siguiente. `instalarActivadores()` se niega a correr mientras no exista
    `ACTIVADORES_AUTORIZADOS = SI` (sección 15, etapa 4).

## 12. Secuencia de prueba y resultados esperados

| Paso | Acción | Resultado esperado |
|---|---|---|
| P0 | El propietario crea la clave y la guarda en Propiedades | `WIX_API_KEY` presente |
| P1 | Copiar los archivos y guardar | Proyecto sin errores de sintaxis |
| P2 | `diagnosticoCredenciales()` | Lo indicado en la sección 11, paso 8 |
| P3 | `validacionSoloLectura(400)` | Villancicos: 7 envíos, 2 mediciones excluidas y 5 de 5 conciliados con los 7 controles. Corporativo: 3 de 3. Las pruebas E2E del 27-11 están en la papelera y, si aparecieran, quedan excluidas por ID. General: ningún envío sin fila desde la creación de su automatización (16-10). Las 7 automatizaciones sin cambios: General, Cuecas, Boleros, Villancicos y Corporativo ACTIVE; Mariachis Santiago y Mariachi Vip INACTIVE; cuenta corporativa. Cuecas y Boleros: sin evaluación de envíos (sección 14). Trazabilidad: los controles 7 a 9 según la agenda del día. `alertas`: ninguna. Comparar con la última fila de la tarea local en «Conciliación» |
| P4 | Revisar «Conciliación» y Propiedades | Sin filas nuevas y solo `WIX_API_KEY` |
| P5 | `pruebaAlertaControlada()` 2 veces | 1 fila «PRUEBA» y 2 correos en la bandeja corporativa (este correo sale también en modo sombra, porque la prueba es manual). Borrar la fila después |
| P5b | `resumenDiario()` 1 vez | Filas de resumen por formulario y la fila «Monitor (latido diario)» con «correo: SOMBRA (sin correos)». **Ningún correo.** Claude lo verifica leyendo el Registro |

Los activadores (P6) y el paralelo (P7) se hacen solo con la autorización de la sección 15.

## 13. Reparto de tareas (28-11-2026)

| Tarea | Quién | Por qué |
|---|---|---|
| Código, `Config.gs` real, pruebas y documentación | Claude, instancia en la nube (hecho) | No requiere credenciales |
| Pasos 1 a 4 y 6 a 8 de la sección 11 | Propietario, con la cuenta corporativa | Claude no tiene acceso a esa cuenta ni a script.google.com |
| Paso 5 (clave de Wix) | Propietario de la cuenta de Wix | Solo el propietario o un copropietario puede generar claves |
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

- **Al pasar a producción:** las incidencias detectadas en sombra ya quedaron marcadas en `ALERTADOS` y no se
  vuelven a enviar, porque la tarea local ya las avisó. Si alguna solo la vio Apps Script, se revisa en la etapa 5.
- **Recuperación:**
  - Ante cualquier problema en las etapas 4 a 6: `desinstalarActivadores()` (o borrar `MODO`, para volver a la
    sombra) y reactivar la tarea local si ya se había desactivado.
  - Ningún paso modifica Wix, el CRM, la agenda ni los permisos de usuarios.
