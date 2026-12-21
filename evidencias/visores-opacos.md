# Visores de origen opaco en eXeLearning

Inventario del 21 de diciembre de 2026 para la sección 6.2.3 del artículo. Las trece propuestas estaban abiertas como borradores en la fecha de consulta. Cada enlace de revisión apunta al código examinado. Las versiones publicadas y los resultados del laboratorio original se identifican en la [matriz del estudio](../matriz-seguridad.md).

## Qué comparte cada integración

La [documentación del editor](https://github.com/ateeducacion/exelearning/blob/e67cb4423ab419542679adf05cf2c18dfc93d9e2/doc/development/embedding.md#L204-L225) distingue dos entradas al visor. El editor ya dispone de los archivos en memoria. El lector puede prepararlos a partir de un paquete. Ambos usan el mismo mecanismo para presentar la página en un marco de origen opaco. Cuando una plataforma sirve contenido publicado por HTTP, sigue gestionando los permisos, las URL y la entrega de archivos.

La columna «Lector» enlaza las copias del módulo que coinciden con el de eXeLearning. Un guion indica que el árbol de Git carece de una copia idéntica. La plataforma puede servir el contenido directamente o incorporar el módulo al compilar.

| Propuesta | Revisión | Lector | Alcance de la propuesta |
| --- | --- | --- | --- |
| [eXeLearning #55](https://github.com/ateeducacion/exelearning/pull/55) | [`e67cb4423`](https://github.com/ateeducacion/exelearning/commit/e67cb4423ab419542679adf05cf2c18dfc93d9e2) | [Fichero](https://github.com/ateeducacion/exelearning/blob/e67cb4423ab419542679adf05cf2c18dfc93d9e2/public/app/embedding/package-reader.min.js) | Vista previa del editor en web, distribución estática y escritorio |
| [eXeViewer #2](https://github.com/ateeducacion/exeviewer/pull/2) | [`014b5ecf1`](https://github.com/ateeducacion/exeviewer/commit/014b5ecf1c1caf39965d232e4bb3c8b6cefccd87) | [Fichero](https://github.com/ateeducacion/exeviewer/blob/014b5ecf1c1caf39965d232e4bb3c8b6cefccd87/vendor/exelearning/package-reader.min.js) | Apertura y navegación de cursos locales |
| [Actividad de Moodle #1](https://github.com/ateeducacion/moodle-mod_exelearning/pull/1) | [`8adf6ff29`](https://github.com/ateeducacion/moodle-mod_exelearning/commit/8adf6ff29dfd877b9b6e8e551841d3aaf0cf56e2) | — | Actividad, archivos publicados y seguimiento SCORM |
| [Banco de contenidos de Moodle #8](https://github.com/ateeducacion/moodle-contenttype_exelearning/pull/8) | [`caf22d7d3`](https://github.com/ateeducacion/moodle-contenttype_exelearning/commit/caf22d7d332743b47d7139fecaaac5c4341c96cf) | [Fichero](https://github.com/ateeducacion/moodle-contenttype_exelearning/blob/caf22d7d332743b47d7139fecaaac5c4341c96cf/reader/package-reader.min.js) | Previsualización de archivos del banco |
| [WordPress #1](https://github.com/ateeducacion/wp-exelearning/pull/1) | [`6f903976e`](https://github.com/ateeducacion/wp-exelearning/commit/6f903976eb4b7996cafdd62e3978f0de0fd92381) | — | Bloque de contenido y edición |
| [Omeka S #1](https://github.com/ateeducacion/omeka-s-exelearning/pull/1) | [`be96cc37a`](https://github.com/ateeducacion/omeka-s-exelearning/commit/be96cc37a56e9613f6532ce04a3b00c816f5c0c1) | [Fichero](https://github.com/ateeducacion/omeka-s-exelearning/blob/be96cc37a56e9613f6532ce04a3b00c816f5c0c1/asset/js/package-reader.js) | Recursos publicados y lector para Playground |
| [Nextcloud #1](https://github.com/ateeducacion/nextcloud-exelearning/pull/1) | [`edbc767d4`](https://github.com/ateeducacion/nextcloud-exelearning/commit/edbc767d4911a8f2dcbfe09c4f9c7abedd26c9eb) | — | Archivos de Nextcloud y servicio de medios |
| [Liferay #1](https://github.com/ateeducacion/liferay-exelearning/pull/1) | [`bf1f2df63`](https://github.com/ateeducacion/liferay-exelearning/commit/bf1f2df63ec7e4f4a68e3452c0ff61be8e536e79) | — | Visor del portal y módulos del editor empaquetado |
| [Google Drive #1](https://github.com/ateeducacion/gdrive-exelearning/pull/1) | [`43cb601e2`](https://github.com/ateeducacion/gdrive-exelearning/commit/43cb601e27178d7e7f96bf95bb407b3e43776a11) | [Fichero](https://github.com/ateeducacion/gdrive-exelearning/blob/43cb601e27178d7e7f96bf95bb407b3e43776a11/vendor/embedding/package-reader.min.js) | Vista previa y enlaces de Drive |
| [OneDrive #1](https://github.com/ateeducacion/onedrive-exelearning/pull/1) | [`a6ab395cb`](https://github.com/ateeducacion/onedrive-exelearning/commit/a6ab395cbe43849ce7e56c992a065cc795ec51ef) | [Fichero](https://github.com/ateeducacion/onedrive-exelearning/blob/a6ab395cbe43849ce7e56c992a065cc795ec51ef/vendor/reader/package-reader.min.js) | Vista previa de archivos obtenidos a través de Microsoft Graph |
| [Chamilo #1](https://github.com/ateeducacion/chamilo-exelearning/pull/1) | [`9dd6503cc`](https://github.com/ateeducacion/chamilo-exelearning/commit/9dd6503cc35a7ad96c35954da367803d44c24414) | [Fichero](https://github.com/ateeducacion/chamilo-exelearning/blob/9dd6503cc35a7ad96c35954da367803d44c24414/resources/js/reader/package-reader.min.js) | Curso a partir de los archivos autorizados de la revisión |
| [Google Classroom #1](https://github.com/ateeducacion/gclassroom-exelearning/pull/1) | [`67d3e0649`](https://github.com/ateeducacion/gclassroom-exelearning/commit/67d3e064939dc3a9badd6331b4a7fb8bdfae4639) | [Fichero](https://github.com/ateeducacion/gclassroom-exelearning/blob/67d3e064939dc3a9badd6331b4a7fb8bdfae4639/apps/web/vendor/reader/package-reader.min.js) | Vistas de curso y comunicación con el adaptador SCORM |
| [Procomún #317](https://github.com/INTEF-Proyectos/procomun/pull/317) | [`0417b6fcd`](https://github.com/INTEF-Proyectos/procomun/commit/0417b6fcd563613d47acedb1b24eccbb573f0825) | — | Ficha, edición e historial de versiones |

### Comparación de ficheros

Se compararon los identificadores de objeto de los ficheros de cada revisión. El identificador corresponde al contenido y permite reconocer una copia con otro nombre, como el lector de Omeka S. Para repetir la comparación basta con consultar `git ls-tree -r <revisión>` en cada repositorio y buscar los identificadores de la tabla.

| Fichero de referencia en eXeLearning | Objeto de Git | Repositorios con ese contenido |
| --- | --- | ---: |
| [`package-reader.min.js`](https://github.com/ateeducacion/exelearning/blob/e67cb4423ab419542679adf05cf2c18dfc93d9e2/public/app/embedding/package-reader.min.js) | `118c01382d6131a6de532383cc8cd338fabb4b70` | 8 |
| [`exe-external-media-host.min.js`](https://github.com/ateeducacion/exelearning/blob/e67cb4423ab419542679adf05cf2c18dfc93d9e2/public/app/common/exe_external_media/dist/exe-external-media-host.min.js) | `3e8125df435d8a8ec6b71f72dad2ce6c000ec7d6` | 12 |
| [`exe-external-media-child.min.js`](https://github.com/ateeducacion/exelearning/blob/e67cb4423ab419542679adf05cf2c18dfc93d9e2/public/app/common/exe_external_media/dist/exe-external-media-child.min.js) | `fc5a98e9177798697e14f2c0681551fedcdcc404` | 12 |

Liferay obtiene los módulos del [editor incluido en el paquete](https://github.com/ateeducacion/liferay-exelearning/blob/bf1f2df63ec7e4f4a68e3452c0ff61be8e536e79/modules/exelearning-web/src/main/java/org/exelearning/liferay/editor/EditorServlet.java#L264-L278). Se compararon los tres ficheros del JAR de prueba con los de eXeLearning y se comprobó su igualdad byte a byte. El recuento de la tabla solo incluye los ficheros versionados en Git.

## Cómo interpretar las pruebas

Estos tres flujos suman 17 trabajos. Nueve ejecutaron el mismo fichero `browser.mjs` (objeto `1d0a3c0eb400dc0767399b8b708effc09218f1e5`). Los enlaces de la primera columna muestran el código. Los de la última llevan a los registros de cada motor.

| Prueba del lector | Trabajos superados | Registros por motor |
| --- | ---: | --- |
| [OneDrive](https://github.com/ateeducacion/onedrive-exelearning/blob/a6ab395cbe43849ce7e56c992a065cc795ec51ef/vendor/reader/browser.mjs) | [4/4](https://github.com/ateeducacion/onedrive-exelearning/actions/runs/50837422755) | [Chromium](https://github.com/ateeducacion/onedrive-exelearning/actions/runs/50837422755/job/156900320218) · [Firefox](https://github.com/ateeducacion/onedrive-exelearning/actions/runs/50837422755/job/156900320013) · [WebKit](https://github.com/ateeducacion/onedrive-exelearning/actions/runs/50837422755/job/156900319702) |
| [Chamilo](https://github.com/ateeducacion/chamilo-exelearning/blob/9dd6503cc35a7ad96c35954da367803d44c24414/resources/js/reader/browser.mjs) | [9/9](https://github.com/ateeducacion/chamilo-exelearning/actions/runs/50841801752) | [Chromium](https://github.com/ateeducacion/chamilo-exelearning/actions/runs/50841801752/job/156915637967) · [Firefox](https://github.com/ateeducacion/chamilo-exelearning/actions/runs/50841801752/job/156915637343) · [WebKit](https://github.com/ateeducacion/chamilo-exelearning/actions/runs/50841801752/job/156915637280) |
| [Google Classroom](https://github.com/ateeducacion/gclassroom-exelearning/blob/67d3e064939dc3a9badd6331b4a7fb8bdfae4639/apps/web/vendor/reader/browser.mjs) | [4/4](https://github.com/ateeducacion/gclassroom-exelearning/actions/runs/50837380954) | [Chromium](https://github.com/ateeducacion/gclassroom-exelearning/actions/runs/50837380954/job/156900185192) · [Firefox](https://github.com/ateeducacion/gclassroom-exelearning/actions/runs/50837380954/job/156900184626) · [WebKit](https://github.com/ateeducacion/gclassroom-exelearning/actions/runs/50837380954/job/156900185434) |

La [prueba](https://github.com/ateeducacion/onedrive-exelearning/blob/a6ab395cbe43849ce7e56c992a065cc795ec51ef/vendor/reader/browser.mjs#L11-L89) crea una página local con un curso mínimo. Usa tres ejemplos por motor y repositorio. Antes de interactuar con cada ejemplo exige que `window.origin` se serialice como `"null"` y que el valor de `contentDocument` visto desde el contenedor sea `null`. El mismo resultado en las tres copias acredita el comportamiento de ese lector bajo las condiciones de la prueba.

| Observación | Resultado en los nueve trabajos de navegador |
| --- | --- |
| Marco del curso | Pasaron las dos comprobaciones de aislamiento. |
| YouTube | Se creó el marco del reproductor en la página contenedora. El servicio solicitó identificación. |
| Vimeo | Se creó el marco del reproductor. No se pudo confirmar el avance ni atribuirlo a una causa concreta. |
| PDF | El enlace devolvió `application/pdf` y la longitud esperada de la muestra. La prueba no inspecciona el dibujo de las páginas. |

Para cada vídeo el ensayo toma hasta ocho muestras de `currentTime`. Exige una diferencia superior a 0,25 s entre la última y la primera. Ninguna de las 18 comprobaciones superó ese umbral. El flujo emite una advertencia en ese caso y puede terminar correctamente. Esta medida tampoco permite atribuir la falta de avance al aislamiento.

El banco de contenidos de Moodle tiene [ocho trabajos de compatibilidad](https://github.com/ateeducacion/moodle-contenttype_exelearning/actions/runs/50827933153) y [un trabajo de Playground](https://github.com/ateeducacion/moodle-contenttype_exelearning/actions/runs/50827933166). Pasaron los nueve. Quedan fuera del cómputo anterior porque no ejecutan esa prueba del lector en los tres motores.

## Límites y comprobaciones pendientes

- **OneDrive.** Falta verificar acceso, apertura y guardado en un entorno real de Microsoft 365.
- **Chamilo.** Falta repetir el recorrido en un curso real con sus permisos y archivos grandes.
- **Google Classroom.** El [adaptador](https://github.com/ateeducacion/gclassroom-exelearning/blob/67d3e064939dc3a9badd6331b4a7fb8bdfae4639/apps/web/src/viewer/iframe-renderer.ts) reenvía operaciones SCORM 1.2 y 2004. Para confirmar una nota hace falta abrir la actividad como estudiante dentro de Classroom, enviarla y comprobar el valor persistido al volver a abrirla.
- **Banco de contenidos de Moodle.** Queda por comprobar el recorrido de distintos roles con ELPX y ZIP de HTML.
- **PDF.** Los borradores ofrecen un enlace. Una evaluación futura de [PDF.js](https://mozilla.github.io/pdf.js/) en el lector debería medir representación de páginas, accesibilidad y memoria, conservando el aislamiento.

Se dejan fuera de este inventario [mod_exeweb](https://github.com/exelearning/mod_exeweb), [mod_exescorm](https://github.com/exelearning/mod_exescorm) y [github-exelearning](https://github.com/exelearning/github-exelearning). La inclusión de los dos primeros en las mediciones históricas no determina el estado de sus visores actuales.
