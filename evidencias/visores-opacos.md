# Visores de origen opaco en eXeLearning

Inventario del 25 de diciembre de 2026 para la sección 6.2.3 del artículo. Las trece propuestas estaban abiertas como borradores en la fecha de consulta. Cada enlace de revisión apunta al código examinado. Las versiones publicadas y los resultados del laboratorio original se identifican en la [matriz del estudio](../matriz-seguridad.md).

## Qué comparte cada integración

La [documentación del editor](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/doc/development/preview-architecture.md) distingue dos entradas al visor. El editor ya dispone de los archivos en memoria. El lector puede prepararlos a partir de un paquete. Ambos usan el mismo mecanismo para presentar la página en un marco de origen opaco. Cuando una plataforma sirve contenido publicado por HTTP, sigue gestionando los permisos, las URL y la entrega de archivos.

La columna «Lector» enlaza las copias del módulo que coinciden con el de eXeLearning. Un guion indica que el árbol de Git carece de una copia idéntica. Todos los árboles salvo el de Liferay contienen ambos módulos multimedia. La plataforma puede servir el contenido directamente o incorporar el módulo al compilar.

| Propuesta | Revisión | Lector | Alcance de la propuesta |
| --- | --- | --- | --- |
| [eXeLearning #55](https://github.com/ateeducacion/exelearning/pull/55) | [`91dad3a31`](https://github.com/ateeducacion/exelearning/commit/91dad3a313fd657ddeebf1c814058bb66f872441) | [Fichero](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/public/app/embedding/package-reader.min.js) | Vista previa del editor en web, distribución estática y escritorio |
| [eXeViewer #2](https://github.com/ateeducacion/exeviewer/pull/2) | [`fb190c6c1`](https://github.com/ateeducacion/exeviewer/commit/fb190c6c1af9c205f7b76ba2eea235c9e32dfffb) | [Fichero](https://github.com/ateeducacion/exeviewer/blob/fb190c6c1af9c205f7b76ba2eea235c9e32dfffb/vendor/exelearning/package-reader.min.js) | Apertura y navegación de cursos locales |
| [Actividad de Moodle #1](https://github.com/ateeducacion/moodle-mod_exelearning/pull/1) | [`08c76162b`](https://github.com/ateeducacion/moodle-mod_exelearning/commit/08c76162b8e8284ee3ea246d3cd7a420e20b2c7c) | — | Actividad, archivos publicados y seguimiento SCORM |
| [Banco de contenidos de Moodle #8](https://github.com/ateeducacion/moodle-contenttype_exelearning/pull/8) | [`a9be5b1dc`](https://github.com/ateeducacion/moodle-contenttype_exelearning/commit/a9be5b1dc7155dc143803fb638d878161b1c2d88) | [Fichero](https://github.com/ateeducacion/moodle-contenttype_exelearning/blob/a9be5b1dc7155dc143803fb638d878161b1c2d88/reader/package-reader.min.js) | Previsualización de archivos del banco |
| [WordPress #1](https://github.com/ateeducacion/wp-exelearning/pull/1) | [`5b3abd082`](https://github.com/ateeducacion/wp-exelearning/commit/5b3abd0827aa10c58ea9730ef7a3f93a2c0eaed3) | — | Bloque de contenido y edición |
| [Omeka S #1](https://github.com/ateeducacion/omeka-s-exelearning/pull/1) | [`64e687ff4`](https://github.com/ateeducacion/omeka-s-exelearning/commit/64e687ff4b9a2c9abb145bba00b75d9455b02fce) | [Fichero](https://github.com/ateeducacion/omeka-s-exelearning/blob/64e687ff4b9a2c9abb145bba00b75d9455b02fce/asset/js/package-reader.js) | Recursos publicados y lector para Playground |
| [Nextcloud #1](https://github.com/ateeducacion/nextcloud-exelearning/pull/1) | [`92ba3d7f5`](https://github.com/ateeducacion/nextcloud-exelearning/commit/92ba3d7f5f51454c56048cd7682aa70ceea3bfd0) | — | Archivos de Nextcloud y servicio de medios |
| [Liferay #1](https://github.com/ateeducacion/liferay-exelearning/pull/1) | [`f1fa61cdd`](https://github.com/ateeducacion/liferay-exelearning/commit/f1fa61cddf9913dc08c2ac98dde096ead7cd6f77) | — | Visor del portal y módulos del editor empaquetado |
| [Google Drive #1](https://github.com/ateeducacion/gdrive-exelearning/pull/1) | [`49b677003`](https://github.com/ateeducacion/gdrive-exelearning/commit/49b67700319282369bcf035f37d68e940c8a51ef) | [Fichero](https://github.com/ateeducacion/gdrive-exelearning/blob/49b67700319282369bcf035f37d68e940c8a51ef/vendor/embedding/package-reader.min.js) | Vista previa y enlaces de Drive |
| [OneDrive #1](https://github.com/ateeducacion/onedrive-exelearning/pull/1) | [`e36366eae`](https://github.com/ateeducacion/onedrive-exelearning/commit/e36366eae9a9498f92e292292983deab5f42afad) | [Fichero](https://github.com/ateeducacion/onedrive-exelearning/blob/e36366eae9a9498f92e292292983deab5f42afad/vendor/reader/package-reader.min.js) | Vista previa de archivos obtenidos a través de Microsoft Graph |
| [Chamilo #1](https://github.com/ateeducacion/chamilo-exelearning/pull/1) | [`623430571`](https://github.com/ateeducacion/chamilo-exelearning/commit/623430571c09bf978d47b5142200167eed2e5f5c) | [Fichero](https://github.com/ateeducacion/chamilo-exelearning/blob/623430571c09bf978d47b5142200167eed2e5f5c/resources/js/reader/package-reader.min.js) | Curso a partir de los archivos autorizados de la revisión |
| [Google Classroom #1](https://github.com/ateeducacion/gclassroom-exelearning/pull/1) | [`dcf419339`](https://github.com/ateeducacion/gclassroom-exelearning/commit/dcf4193390a2cf1e68c59f361c8e0b7e0010c344) | [Fichero](https://github.com/ateeducacion/gclassroom-exelearning/blob/dcf4193390a2cf1e68c59f361c8e0b7e0010c344/apps/web/vendor/reader/package-reader.min.js) | Vistas de curso y comunicación con el adaptador SCORM |
| [Procomún #317](https://github.com/INTEF-Proyectos/procomun/pull/317) | [`296748860`](https://github.com/INTEF-Proyectos/procomun/commit/2967488607dd759ab408eb0ca96a91cc84e2d856) | — | Ficha, edición e historial de versiones |

### Comparación de ficheros

Se compararon los identificadores de objeto de los ficheros de cada revisión. El identificador corresponde al contenido y permite reconocer una copia con otro nombre, como el lector de Omeka S. Para repetir la comparación basta con consultar `git ls-tree -r <revisión>` en cada repositorio y buscar los identificadores de la tabla.

| Fichero de referencia en eXeLearning | Objeto de Git | Repositorios con ese contenido |
| --- | --- | ---: |
| [`package-reader.min.js`](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/public/app/embedding/package-reader.min.js) | `ca75bae1ea211504dec944d3da781e7c3526749f` | 8 |
| [`exe-external-media-host.min.js`](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/public/app/common/exe_external_media/dist/exe-external-media-host.min.js) | `ffaaa678b3023644820f6055d63b1161784a51bf` | 12 |
| [`exe-external-media-child.min.js`](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/public/app/common/exe_external_media/dist/exe-external-media-child.min.js) | `78569ee2cd16cf1f70e9588f0da579ef85839b44` | 12 |

El 21 de diciembre se comprobó también la igualdad de los tres ficheros en un JAR local de Liferay. El 25 se compararon los trece árboles completos de Git, sin recompilar el JAR. La tabla excluye los artefactos generados.

## Entrega de recursos y observaciones del 25 de diciembre

El [lector de paquetes](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/public/app/embedding/PackageReader.js) usa `unzipSync` de fflate para decodificar las entradas admitidas. La [vista previa del editor](https://github.com/ateeducacion/exelearning/blob/91dad3a313fd657ddeebf1c814058bb66f872441/doc/development/preview-architecture.md) parte de archivos en memoria. [Nextcloud](https://github.com/ateeducacion/nextcloud-exelearning/blob/92ba3d7f5f51454c56048cd7682aa70ceea3bfd0/lib/Controller/AssetController.php) sirve entradas desde el servidor. Son recorridos distintos y conviene medirlos por separado. El [service worker de eXeViewer](https://github.com/ateeducacion/exeviewer/blob/fb190c6c1af9c205f7b76ba2eea235c9e32dfffb/sw.js) limita las peticiones que intercepta a los recursos de la aplicación.

Las observaciones siguientes proceden de las descripciones de los PR consultadas el 25 de diciembre. Son informes de sus autores, sin repetición independiente ni atribución automática a la última revisión de cada rama.

- [eXeLearning #55](https://github.com/ateeducacion/exelearning/pull/55) informa de avance de YouTube en Chromium, Firefox y WebKit. Vimeo avanzó solo en WebKit, también con un reproductor de control fuera del editor. La prueba con Drive simulado permitió reproducir y buscar posiciones en un MP4 de 200 MiB en los tres motores. Se observaron bloqueos intermitentes en Firefox bajo carga, también fuera del editor.
- [eXeViewer #2](https://github.com/ateeducacion/exeviewer/pull/2) comunica una reducción de la mediana del pico de memoria del contenedor de 1592 a 986 MiB en tres ejecuciones con un vídeo local de 200 MiB, dos CPU y un límite de 2 GiB. La medida incluye el contenedor completo. No permite aislar el coste del lector ni estimar el efecto de una futura lectura diferida.
- [Classroom #1](https://github.com/ateeducacion/gclassroom-exelearning/pull/1) informa de progreso en tres páginas y recepción de la nota por un anfitrión simulado con SCORM 1.2 y 2004 en los tres motores. [Banco de contenidos #8](https://github.com/ateeducacion/moodle-contenttype_exelearning/pull/8) informa de 12 pruebas PHP con 33 aserciones en Moodle 4.5.17 y de navegación aislada en los tres motores.

## Registros del 21 de diciembre (revisiones originales)

Los enlaces siguientes conservan las revisiones ejecutadas en esa fecha. Los ensayos posteriores no sustituyen estos resultados.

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

## Evaluación posterior del lector (25 de diciembre)

Las tablas anteriores describen las revisiones consultadas ese día antes del cambio del lector y se conservan sin modificar. Después, siete borradores incorporaron un lector que valida el paquete y deja el audio y el vídeo sin comprimir fuera de la memoria de JavaScript. En los ocho repositorios que lo comparten, siete tienen ya el fichero nuevo. Chamilo conserva el anterior, que recibe los archivos desde el servidor.

| Propuesta | Revisión anterior | Revisión con el lector nuevo |
| --- | --- | --- |
| [eXeLearning #55](https://github.com/ateeducacion/exelearning/pull/55) | `91dad3a31` | [`f1fe838c0`](https://github.com/ateeducacion/exelearning/commit/f1fe838c00321b753d00162738344fb4e10df50d) |
| [eXeViewer #2](https://github.com/ateeducacion/exeviewer/pull/2) | `fb190c6c1` | [`86f1c8bdd`](https://github.com/ateeducacion/exeviewer/commit/86f1c8bdd5508dab02dc23f322f542330ba7ff95) |
| [Google Drive #1](https://github.com/ateeducacion/gdrive-exelearning/pull/1) | `49b677003` | [`210b95eab`](https://github.com/ateeducacion/gdrive-exelearning/commit/210b95eabcc56c22f9b60bf36c01f669ed9be1fb) |
| [OneDrive #1](https://github.com/ateeducacion/onedrive-exelearning/pull/1) | `e36366eae` | [`d7218885c`](https://github.com/ateeducacion/onedrive-exelearning/commit/d7218885ca6a6898abc3f4cbf9ca560ae6515544) |
| [Google Classroom #1](https://github.com/ateeducacion/gclassroom-exelearning/pull/1) | `dcf419339` | [`647f31385`](https://github.com/ateeducacion/gclassroom-exelearning/commit/647f313856c04f77bc3fa0b47fced84cd6ed6d61) |
| [Banco de contenidos de Moodle #8](https://github.com/ateeducacion/moodle-contenttype_exelearning/pull/8) | `a9be5b1dc` | [`52c8ada55`](https://github.com/ateeducacion/moodle-contenttype_exelearning/commit/52c8ada558e6d51b8be62d6839a1484019af0b35) |
| [Omeka S #1](https://github.com/ateeducacion/omeka-s-exelearning/pull/1) | `64e687ff4` | [`5cff40f0a`](https://github.com/ateeducacion/omeka-s-exelearning/commit/5cff40f0a885c9249ebbd3854ec69bdb0918a82d) |

El [banco de pruebas](../benchmarks/elpx-package-reader/README.md) contiene el método, los datos originales y las órdenes para repetir las medidas. Tres precisiones para leerlas:

- Los 1592 y 986 MiB citados arriba compararon otra versión y otro medidor. No se pueden encadenar con las cifras nuevas.
- «Anónima y compartida» es la memoria que el sistema no puede descartar. «Total» añade la caché de archivos y la memoria del núcleo. Las dos incluyen el navegador completo y el servidor de prueba.
- La lectura remota por partes es un prototipo, ajeno a los borradores, medido solo en una red simulada.

Validación funcional en local, el mismo día y con las revisiones nuevas:

| Recorrido | Chromium 160 | Google Chrome 159 | Firefox 162 | WebKit 27.2 |
| --- | --- | --- | --- | --- |
| Actualizar eXeViewer desde la 4.0.6 publicada y abrir el curso que guardó | Sí | Sí | Sí | Sí |
| Reiniciar sin red con el archivo original borrado | Sí | Sí | Sí | Sí |
| Elegir tres archivos seguidos, sustituir durante la reproducción y doce cambios rápidos de página | Sí | Sí | Sí | Sí |
| Criterios de instalación como aplicación | Sin errores | Sin errores | — | — |
| Enlace a PDF, tipo y longitud | Sí | Sí | Sí | Sí |
| YouTube avanza dentro del curso | Sí | Sí | Sí | Sí |
| Vimeo avanza dentro del curso | No | No | No | Sí |
| Vimeo avanza en una página corriente | No | No | No | Sí |

Vimeo se comporta igual sin el curso alrededor, de modo que la prueba no permite atribuir el fallo al lector. En Electron 45 pasaron las tres pruebas del editor, incluida la de YouTube en directo. Las pruebas de Classroom para SCORM 1.2 y 2004 pasaron con un anfitrión simulado.

No se ha comprobado Safari, ningún móvil ni Chromebook, la aplicación instalada desde el sistema operativo, ni cuentas reales de Drive, OneDrive o Classroom.

## Límites y comprobaciones pendientes

- **OneDrive.** Falta verificar acceso, apertura y guardado en un entorno real de Microsoft 365.
- **Chamilo.** Falta repetir el recorrido en un curso real con sus permisos y archivos grandes.
- **Google Classroom.** El [adaptador](https://github.com/ateeducacion/gclassroom-exelearning/blob/dcf4193390a2cf1e68c59f361c8e0b7e0010c344/apps/web/src/viewer/iframe-renderer.ts) reenvía operaciones SCORM 1.2 y 2004. Para confirmar una nota hace falta abrir la actividad como estudiante dentro de Classroom, enviarla y comprobar el valor persistido al volver a abrirla.
- **Banco de contenidos de Moodle.** Queda por comprobar el recorrido de distintos roles con ELPX y ZIP de HTML.
- **PDF.** Los borradores ofrecen un enlace. Una evaluación futura de [PDF.js](https://mozilla.github.io/pdf.js/) en el lector debería medir representación de páginas, accesibilidad y memoria, conservando el aislamiento.

Se dejan fuera de este inventario [mod_exeweb](https://github.com/exelearning/mod_exeweb), [mod_exescorm](https://github.com/exelearning/mod_exescorm) y [github-exelearning](https://github.com/exelearning/github-exelearning). La inclusión de los dos primeros en las mediciones históricas no determina el estado de sus visores actuales.
