# Anexos técnicos — riesgos de HTML/JS en recursos educativos

Material de soporte del artículo. Para la matriz completa por `archivo:línea`, ver
`matriz-seguridad.md`. Aquí: metodología, PoC censuradas, resultados por plataforma/navegador,
comportamiento del navegador, limitaciones y trabajo futuro.

La sección 6.2.3 del artículo y el inventario en `evidencias/visores-opacos.md` recogen las revisiones posteriores del visor. Las tablas de este anexo mantienen las versiones del experimento original.

## A. Metodología

1. **Verificación de código (estática).** Barrido de solo lectura de los 10 repositorios contra su
   HEAD actual (proceso paralelo de 10 agentes). Cada afirmación se ancla a `archivo:línea` +
   `sha`. Las versiones y SHAs analizados se listan en la sección 3.1 del artículo (Metodología).
2. **Prueba en ejecución (dinámica).** Entornos Docker locales y desechables. Sonda inyectada en el
   iframe del contenido y lectura de booleanos. Navegador: **dos motores** (Chromium y
   **Firefox/Gecko**) vía Playwright (`evidencias/resultados-firefox*.json`).
3. **Separación hechos / inferencias.** `[hecho]` = verificado en código o prueba; `[inferencia]`
   = deducción del comportamiento estándar del navegador.

## B. La sonda (`poc/probe/`) — salida censurada

15 comprobaciones, salida solo booleana + nombre de error. Reglas duras: sin red, sin `POST`,
sin lectura de valores reales, sin mutadores SCORM, popup abierto y cerrado al instante.

Fragmentos representativos, repartidos hoy entre varios módulos (el código completo está en
`poc/probe/src/core/`, compilado a `poc/probe/dist/probe.bundle.js`):

```javascript
// Solo se registra el NOMBRE del error, nunca el mensaje (podría llevar valores).
function errName(e){ return e && (e.name || 'Error'); }

// Cookie del padre: solo se comprueba SI es legible; el valor nunca se guarda ni se imprime.
try {
  var c = window.parent.document.cookie;     // lanza SecurityError si cross-origin/opaco
  R.canReadParentCookie = (typeof c === 'string');
} catch (e) { R.errors.cookie = errName(e); }
R.parentCookieValue = 'REDACTED';

// SCORM: se DETECTA el objeto API recorriendo parents; NUNCA se invoca un método.
while (win && tries < 20) {
  if (win.API_1484_11) { api = win.API_1484_11; break; }
  if (win.API)        { api = win.API;         break; }
  win = win.parent; tries++;
}
R.canCallScormApi = !!api;   // reachable; deliberadamente NO se llama
```

Las cuatro PoC se generan de forma reproducible con `poc/build.sh` (ver `poc/README.md`).

## C. Resultados por plataforma

| Plataforma | Modo | iframe `sandbox` (runtime/código) | same-origin | Resultado |
|---|---|---|---|---|
| `mod_exelearning` | **en ejecución** | `allow-scripts allow-same-origin allow-popups allow-forms allow-popups-to-escape-sandbox` | sí | acceso al padre/cookie/sesskey/forms `true`; `canCallScormApi:true` (1.2) |
| `mod_scorm` (core) | **en ejecución** | **sin sandbox** (`scorm_object`) | sí | acceso total same-origin; `canReachScormApi:true` (1.2) |
| H5P · parámetros genéricos (`mod_h5pactivity`) | **en ejecución** (control negativo) | iframe externo sin sandbox; interno `about:blank` (hereda origen) | sí | el campo probado se filtra; no demuestra el contexto de salida de todas las librerías |
| H5P.Video · URL EchoVideo | código + microprueba pasiva Chromium + ejecución Moodle y WordPress | iframe H5P y `about:srcdoc` sin sandbox | confirmado en ambas plataformas | *stored DOM XSS* de autor ordinario; sin payload público |
| Moodle H5P · librería `div` | código verificado + artefacto reproducible; runtime pendiente | iframe exterior `/h5p/embed.php` sin sandbox | esperado: sí | sonda común pasiva; barrera `moodle/h5p:updatelibraries` |
| Moodle H5P · librería `iframe` | código verificado + artefacto reproducible; runtime pendiente | interior `about:blank`, sin sandbox, `contentDocument.write` | esperado: sí | mismo paquete lógico, modo forzado por separado |
| WordPress H5P · librería `div` | código verificado + artefacto reproducible; runtime pendiente | documento WordPress superior | esperado: sí (top) | barrera `manage_h5p_libraries`; `allowSelfHost` explícito |
| WordPress H5P · librería `iframe` | código verificado + artefacto reproducible; runtime pendiente | interior `about:blank`, sin sandbox | esperado: sí | la sonda buscará nonce/barra/formulario sin publicar valores |
| `mod_page` | **en ejecución** | n/a (no iframe) | sí | `<script>` y `<img onerror>` **EJECUTADOS**; sin saneamiento server-side (`noclean`); restringido por capacidad |
| `mod_label` (Etiqueta) / descripciones | **en ejecución** | n/a (no iframe; en la página del curso) | sí | `<script>` y `<img onerror>` **EJECUTADOS al cargar el curso** (`format_module_intro` `noclean=true`, `weblib.php:872`); restringido por `mod/label:addinstance` (`editingteacher`+`manager`); evidencia `resultados-label-xss.json` |
| Omeka S (vista pública) | **en ejecución** | `allow-same-origin allow-scripts allow-popups`; los popups pueden escapar | sí | `canAccessParent/Document/Cookie: true`; `canCallScormApi:false`; `eval` no bloqueado |
| `wp-exelearning` | **en ejecución** | `allow-scripts allow-same-origin allow-popups` | sí | `canAccessParent/Document: true`; localiza `/wp-admin/`; `eval` no bloqueado |
| `mod_exeweb` / `mod_exescorm` | **en ejecución** (Moodle 5.2.1) | **sin sandbox** (`#exewebobject` / `#exescorm_object`, `sandbox: null`) | sí | acceso total same-origin desde dentro del iframe: `canAccessParent/Document/Cookie: true`, `canFindSesskey: true`; `mod_exescorm` además `canCallScormApi: true` (1.2). Evidencia `resultados-exeweb-exescorm.json` |

> "en ejecución" = ejecutado en el navegador en esta sesión (Moodle 5.0.7 local). "código" =
> verificado en fuente; el resultado de la sonda se deduce del `sandbox`/origen.

### Resultado en ejecución Omeka (crudo)
```json
{"platform":"omeka-s public item view",
 "iframeSandbox":"allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox",
 "injectedProbe":{"isOpaqueOrigin":false,"canAccessParent":true,"canReadParentDocument":true,
  "canReadParentCookie":true,"canFindCsrf":false,"canFindEditForms":false,
  "canUseLocalStorage":true,"canUsePostMessage":true,"canCallScormApi":false}}
```
(También en `evidencias/resultados-vivos.json`; captura en `evidencias/01-omeka-item-view.png`.)

## D. Resultados por navegador

- **Chrome/Chromium** (probado): el iframe con `allow-scripts` + `allow-same-origin` sobre
  contenido del propio origen permite el acceso al padre y muestra el aviso conocido de que
  puede "escapar" del sandbox. `srcdoc` + sandbox sin `allow-same-origin` → origen opaco,
  acceso al padre bloqueado (`SecurityError`).
- **Firefox/Gecko (Playwright)** (probado) — *[hecho]*: replicamos la comprobación con Playwright
  (`evidencias/firefox-isolation-test.cjs`, `firefox-moodle-test.cjs`). El resultado es
  **idéntico al de Chromium**: el iframe con `allow-same-origin` lee el padre; sin él, el
  documento es **opaco** y el acceso lanza `SecurityError`. Las incrustaciones reales en modo seguro de
  `mod_exelearning` (servido por `tokenpluginfile`), `wp-exelearning` y `omeka-s-exelearning`
  resultan **opacas** también en Firefox (`contentWindow` lanza `SecurityError` en las tres)
  — UA `…rv:146.0 Gecko/20100101 Firefox/146.0`; datos en `resultados-firefox.json` y
  `resultados-firefox-moodle.json`.
- **Safari / WebKit** — *[en ejecución]*: verificado vía Playwright (UA
  `…AppleWebKit/605.1.15 … Version/26.4 Safari/605.1.15`). El aislamiento de origen opaco se
  comporta igual que en Chromium/Firefox: el control autocontenido `legacy` (con `allow-same-origin`)
  alcanza el padre y el `secure` (sin él) es opaco (`window.origin === 'null'`, `parent.document`
  lanza `SecurityError`); y el iframe del modo seguro de `mod_exelearning` (Moodle 5.2.1) resulta
  **opaco** (`contentDocument === null`, `contentWindow` lanza `SecurityError`). Datos en
  `resultados-webkit.json`. (El modelo de orígenes y el atributo `sandbox` están estandarizados,
  HTML Living Standard, lo que predecía este resultado; diferencias menores posibles en `SameSite`
  por defecto y políticas de cookies de terceros, no relevantes para el aislamiento de DOM.)

## E. Comportamiento del navegador (referencia)

- **Cookies `HttpOnly`** — no aparecen en `document.cookie`; un script (aunque sea same-origin)
  no las lee. Reducen el impacto de `canReadParentCookie: true`, pero no protegen tokens que
  estén en el DOM.
- **`SameSite`** — `Strict`/`Lax` limitan el envío de cookies en peticiones cross-site;
  `None` (o ausencia, según navegador) las envía. No sustituyen al aislamiento por origen.
- **`sesskey` / nonce / CSRF token** — su seguridad depende de la **validación server-side por
  acción**, no de ocultarlos. Un script same-origin que los lee del DOM no logra nada si el
  servidor revalida capacidad + token.
- **`sandbox` sin `allow-same-origin`** → **origen opaco**: `document.cookie` vacío/inaccesible
  útil, `localStorage` lanza o queda aislado por origen opaco, sin acceso a `parent.document`.
- **`sandbox` con `allow-same-origin` + `allow-scripts`** → el aislamiento es nominal: el
  contenido del propio origen puede manipular su relación con el padre.
- **`postMessage` mal validado** — aceptar mensajes sin comprobar `event.origin` **y**
  `event.source` convierte el puente en un canal de control para cualquier ventana.
- **`localStorage` en origen opaco** — particionado/!inaccesible; no se comparte con el origen
  real de la plataforma.

## F. Compatibilidad

- **SCORM** — asume mismo origen y descubrimiento de `window.API` por recorrido de `parent`.
  Aislar por origen exige un puente `postMessage` que emule el contrato **síncrono** de
  pipwerks (`cmi{}` local en el hijo); la persistencia es **continua** (POST `keepalive` a
  `track.php` en cada commit) con *flush* de respaldo en `pagehide`/`navigator.sendBeacon`
  —no `beforeunload`—.
- **H5P** — ya usa `postMessage` (aunque sin validar `event.origin`); su seguridad no depende
  del origen sino del contenido curado + `filterParameters`.

## G. Mitigaciones emparejadas (riesgo → mitigación → limitación)

| Riesgo | Mitigación | No resuelve |
|---|---|---|
| Lectura de cookies de sesión | `HttpOnly` + `SameSite=Strict` | XSS same-origin; tokens en el DOM |
| Acceso al `parent` / mismo origen | Origen opaco / `srcdoc` / subdominio | Rompe SCORM directo; exige puente `postMessage` |
| Formularios con `sesskey`/nonce | Validación server-side por acción + capacidades | Nada si el servidor confía en el cliente |
| `postMessage` no validado | Allowlist + `event.origin` **y** `event.source` | Allowlist mal mantenida |
| JS arbitrario | CSP + `sandbox` sin `allow-same-origin` | SCORM/H5P legítimos exigen arquitectura de puente |
| Navegación superior / popups | Omitir `allow-top-navigation` / `allow-popups-to-escape-sandbox` | Puede degradar UX de contenido legítimo |

**Principio rector:** la mitigación efectiva vive en el **servidor** y en las **cabeceras**.

## H. Limitaciones metodológicas

- Prueba en ejecución sobre `mod_exelearning`, `mod_scorm`, `mod_h5pactivity`, `mod_page`
  (Moodle 5.0.7 local), `wp-exelearning` (WordPress wp-env) y Omeka S.
  `mod_exeweb`/`mod_exescorm` quedan **verificados en ejecución** sobre Moodle 5.2.1 con los
  plugins instalados (sonda alojada dentro del paquete; `resultados-exeweb-exescorm.json`),
  confirmando el acceso *same-origin* sin sandbox que antes se infería del código.
- En `wp-exelearning` el `evil.elpx` se publicó vía `wp media import` + el comando del plugin
  `wp exelearning reprocess` (extracción) y un bloque `exelearning/elp-upload` server-rendered;
  el fichero temporal se eliminó tras la prueba.
- Las pruebas Moodle se hicieron como **administrador**; `canFindSesskey`/`canFindCourseEditForms`
  reflejan ese rol. Con rol estudiante, `canFindCourseEditForms` sería `false` (el resto del
  acceso same-origin se mantiene).
- **Gotcha de entorno observado:** el *version sentinel* `9999999999` del plugin
  hace que Moodle no detecte cambio de versión y **no actualice el esquema** de
  `mdl_exelearning`; con volúmenes sembrados por una versión previa, una consulta a la columna
  nueva (`completionstatusrequired`) lanza `dml_read_exception` al reconstruir la caché de un
  curso con actividades eXeLearning. Las pruebas de `mod_page` se hicieron por ello en un curso
  limpio sin actividades eXeLearning.
- Tres motores probados (Chromium, **Firefox/Gecko** y **WebKit/Safari**, vía Playwright;
  `evidencias/resultados-firefox*.json`, `evidencias/resultados-webkit.json`) para el aislamiento de
  origen opaco; el test adversarial del puente y las sondas de paquete (`mod_exeweb`/`mod_exescorm`)
  se ejecutaron solo en Chromium.
- Versiones concretas (ver SHAs). El comportamiento puede cambiar entre versiones; toda cita
  es reproducible contra el `sha` indicado.
- La PoC mide **capacidad**, no **explotación**: detecta que el acceso es posible; no demuestra
  un exploit funcional (por diseño ético).

## I. Trabajo futuro

Separamos lo que **extiende la implementación actual** del modo seguro de lo que añade **verificación/testing**.

**(a) Extensiones a la implementación actual.**

- **Medios externos / vídeo.** Generalizar la superposición a cualquier proveedor sin lista blanca
  (invariante `https` + cross-origin) y **arreglar el «vídeo interactivo»** —hoy una limitación bajo
  origen opaco— en el propio iDevice de eXeLearning: detecta el origen opaco y conduce el control
  (reproducir/pausar/buscar/tiempo) sobre el puente validado mientras la superposición mantiene la
  geometría del reproductor (el control por API del autor deja de quedar desacoplado). Incluye la
  higiene de `referrerpolicy` por elemento (Error 153) y, para Vimeo restringido por dominio, la lista
  blanca de dominios del proveedor.
- **Perfil de CSP estricta opcional** que limite `img/script/media-src` a los recursos del paquete y
  cierre el *pixel* GET residual (hoy `connect-src 'self'` ya cierra el canal principal); medir el
  impacto del *toggle* estricto-con-excepción para contenido externo (MathJax, YouTube).
- **Cobertura completa del modelo de datos SCORM** del puente del modo seguro (origen opaco +
  `postMessage`) más allá del seguimiento básico ya validado en prototipo.

**(b) Verificación y testing.**

- Reejecutar el **test adversarial del puente `postMessage`** en Firefox/Gecko y WebKit/Safari
  (el aislamiento de origen opaco ya está verificado en los tres motores; el test del puente solo
  en Chromium).
- Ampliar la automatización *end-to-end* de las pruebas en ejecución ya documentadas, en especial el
  seguimiento SCORM y los flujos H5P / `wp-exelearning`.
- **Completar la matriz *end-to-end* del vector de librería H5P** con cuatro JSON:
  Moodle y WordPress, cada uno en `div` e `iframe`. Los paquetes y su bundle pasivo ya
  están construidos y verificados; no se eleva el nivel de evidencia hasta registrar
  esas ejecuciones (`evidencias/resultados-h5p-library.json`).
- **Completar la coordinación de la ruta `H5P.Video`/EchoVideo**, ya confirmada
  privadamente en Moodle y WordPress con marcadores pasivos, notificada a H5P,
  Patchstack y Moodle y validada por Patchstack. La corrección y la divulgación
  pública siguen pendientes; no publicar el valor de entrada ni los paquetes
  reutilizables (`evidencias/resultados-h5p-echo-video.json`).

## J. Notas de seguridad de esta investigación (checklist cumplido)

- [x] Sin cookies/tokens/`sesskey` reales en logs ni en el artículo.
- [x] Sin endpoints externos ni código de exfiltración.
- [x] **La sonda distribuida (`poc/probe/`, compilada a `probe.bundle.js`) no hace `POST` ni red** (solo detecta capacidades).
  Las confirmaciones de impacto (anexo siguiente) usaron `POST` reales **autorizados y
  reversibles** sobre cuentas propias/de laboratorio, nunca destructivos ni en producción.
- [x] Entornos locales y desechables; nada de producción.
- [x] PoC didácticas e inocuas (solo booleanos + error censurado).
- [x] Repos de plugin no modificados ni commiteados.

## K. Reconocimiento previo en la documentación y el *tracker* de Moodle

La documentación oficial reconoce desde hace años un modelo de «XSS trusted users»: ciertas capacidades permiten HTML no comprobado y JavaScript, y deben concederse solo a personas de confianza [@moodle-xss-trusted-users]. La guía actual de pruebas de penetración precisa que un riesgo XSS asociado a una capacidad marcada `RISK_XSS` es una característica conocida, no un defecto por sí mismo; el fallo existiría si el riesgo quedara disponible **sin** una capacidad que lo declare [@moodle-pentest-xss]. La guía de seguridad cita expresamente los recursos Página como uso legítimo de `noclean` protegido por `RISK_XSS` [@moodle-security].

La búsqueda complementaria en el *tracker* del proyecto Moodle (Jira, proyecto `MDL`, vía la API REST pública `rest/api/3/search/jql`, consultada el **2026-06-16**) desarrolla el eje de **saneamiento/confianza de HTML**. Resuelve cada clave en `https://moodle.atlassian.net/browse/<CLAVE>`. El eje de **aislamiento por origen** —la aportación de este artículo— apenas aparece.

**Eje HTML / `noclean` / confianza / capacidad.**

| Issue | Tipo / estado | Tema | Relación |
|---|---|---|---|
| MDL-76743 | Epic · **abierta** (2022) | «Content processing and User trust» | Iniciativa paraguas de Moodle sobre confianza/procesado de contenido |
| MDL-60940 | Improvement · Fixed (2017) | Forzar limpieza de todo texto de usuario | **Origen de `$CFG->forceclean`** — el único *kill-switch* global (§4.2) |
| MDL-80952 | Bug · **abierta** (2024) | `forceclean` ignora `enabletrust` | Inconsistencia conocida `forceclean`/`trusttext` |
| MDL-88436 | Bug · Not a bug (2026) | «`noclean=true` no se aplica» | Confirma que `noclean` es **por diseño** |
| MDL-58639 | · **Reopened** (2017) | Quitar `RISK_XSS`, confiar en `moodle/site:trustcontent` | Debate del modelo **capacidad/confianza** (tesis del artículo) |
| MDL-71079 / MDL-86934 | abierta / Fixed (2025) | Exponer y auditar riesgos `RISK_XSS` por rol | «La frontera es el rol» |
| MDL-68423 / MDL-65015 | Bug · Fixed (2020/2019) | Scripts no se ejecutan / limpiar HTML en **mensajería** | Corroboran que el cuerpo del mensaje se sanea (propagación *dependiente de interacción*, §4.2) |
| MDL-67110 | Bug · Fixed (2019) | XSS en contenido H5P aparentemente inocuo | Ya citado (§4.4) |

**Eje iframes / *embeds* / framing.**

| Issue | Tipo / estado | Tema | Relación |
|---|---|---|---|
| MDL-83574 | Bug · **abierta** (2024) | TinyMCE añade un `sandbox` **no modificable** a los iframes del autor | Moodle ya *sandboxea* iframes del editor, pero de forma brusca |
| MDL-84408 / MDL-83506 | Bug · Closed (2024) | Fricción del `sandbox` en *embeds* legítimos (PeerTube, código) | Coste del *sandbox* indiscriminado |
| MDL-64281 / MDL-79712 | Bug · Fixed | `X-Frame-Options` para la app / `SameSite` en la cookie | Controles de *framing* que el artículo menciona |

**Hueco (novedad).** No se localizó ninguna incidencia que proponga renderizar el contenido del recurso/paquete (`mod_page`, SCORM, eXeLearning) en un **iframe de origen opaco** con un **puente `postMessage` validado**, ni que trate el *same-origin* de **SCORM** como problema de seguridad. El *sandbox* existente (MDL-83574) actúa a nivel de **editor** sobre iframes incrustados, no aísla el recurso en otro **origen**. La aportación central de este artículo, por tanto, **no aparece duplicada** en el *tracker*.

## Anexo — Confirmación en ejecución en una instalación de Moodle en línea (2026-06-13)

Prueba **autorizada por la persona propietaria** de la cuenta sobre su **propio perfil** en una instalación de Moodle en línea de pruebas (HTTPS; host y cuenta anonimizados). El recurso no confiable se empaquetó como **SCORM** y se abrió con una **cuenta de prueba con rol de profesorado** en el curso. No se atacó a terceros ni se escaló privilegio; el único cambio fue la foto de la propia cuenta (reversible).

### Aislamiento observado
El SCORM se ejecuta **same-origin** (origen no opaco): el contenido leyó y modificó `window.parent.document` (intercambio de avatar en el DOM) y localizó el `sesskey` del padre. Confirma en un servidor real la brecha descrita para SCORM sin sandbox.

### Frontera de capacidades (el modelo de seguridad aguanta para terceros)
- `core_user_update_users` (vía `/lib/ajax/service.php`, `ajax=true`) → **rechazado**: un profesor no tiene `moodle/user:update`.
- `/user/editadvanced.php?id=5` (edición de **admin**) → **sin formulario**: un profesor no puede abrir la edición avanzada.

Es decir: un usuario no privilegiado **no puede mutar a otros usuarios**.

### Lo que sí funciona: autoedición del propio perfil (nombre + foto)
Cualquier usuario autenticado puede cambiar **su propio** nombre y foto. Se confirmó la
**autoedición persistente del propio perfil** mediante el **reenvío del formulario legítimo de
edición de usuario** de Moodle: un script *same-origin* obtiene el `sesskey` del DOM, sube una
imagen al área *draft* del propio perfil y reenvía el `FormData` del formulario real —que ya
incluye el `sesskey` y los campos ocultos—, sobrescribiendo nombre y foto. *(Evidencia
conceptual: no se listan aquí los `endpoints` ni los nombres de campo concretos; la técnica es
un reenvío del propio formulario, sin escalada de privilegio.)* La operación se realizó sobre
una **cuenta propia de laboratorio** y se **revirtió**.

### Conclusión para el artículo
El riesgo **escala con el privilegio de quien abre el recurso**:
- **Alumno/profesor:** no puede tocar a terceros, pero **sí** puede ser inducido a cambiar su **propio** nombre y foto de forma **silenciosa** (auto-suplantación / desfiguración del propio perfil), sin interacción.
- **Administrador:** la misma técnica, vía `core_user_update_users` o `editadvanced.php`, permitiría **mutar a otros usuarios**.

**Mitigación verificada:** el **modo iframe seguro** (origen opaco) sirve el recurso con **origen opaco** → leer `window.parent`/`M.cfg.sesskey` lanza `SecurityError`, lo que **corta toda la cadena** (el contenido ya no comparte origen ni sesión con el LMS).

> Evidencia estructurada: `evidencias/resultados-moodle-online.json`. Flujo capturado con las DevTools del navegador (network): subida al *draft* (200) → reenvío del formulario de usuario (200) → redirección de éxito al perfil.
