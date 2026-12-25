# Coste de abrir un paquete ELPX en el navegador

Banco de pruebas del [lector de paquetes de eXeLearning](https://github.com/ateeducacion/exelearning/pull/55) y sus resultados del 25 de diciembre de 2026. Mide cuánta memoria, disco y tiempo cuesta abrir un curso antes y después de que el lector dejara de copiar el audio y el vídeo que el paquete guarda sin comprimir. También compara, en una red simulada, descargar el paquete entero con leerlo por partes.

Complementa la sección 6.2.3 del artículo. No mide seguridad: las dos versiones ejecutan el curso en el mismo marco de origen opaco.

**English.** Benchmark and raw data for the ELPX package reader. Tables: [English](results/2026-12-25/tables.en.md), [español](results/2026-12-25/tables.es.md). Run `make setup benchmark-smoke`, or `make verify` to rebuild the published tables from the raw data.

## Reproducir

Hace falta Docker, git, Python 3 y make. Todo lo demás está en la imagen.

| Orden | Qué hace | Coste aproximado |
|---|---|---|
| `make setup` | Construye la imagen y descarga las revisiones de [`config.json`](config.json) | 2 min, 4 GB |
| `make fixtures` | Genera los 18 cursos y comprueba sus SHA-256 | 1 min, 2,6 GB en un volumen |
| `make benchmark-smoke` | Cursos pequeños, pruebas y una ejecución de cada tipo | 3 min |
| `make benchmark` | Memoria completa: 380 ejecuciones, de una en una | 1 h |
| `make network` | Red simulada completa | 3 h |
| `make retention` | Memoria tras 120 cambios de página y 40 cursos seguidos | 8 min |
| `make report RESULTS=work/results` | Tablas y figuras a partir de los datos | segundos |
| `make verify` | Comprueba las sumas publicadas y que los datos dan estas mismas tablas y figuras | segundos |
| `make clean` | Borra la imagen, el volumen y `work/` | |

Los resultados nuevos van a `work/results` y nunca sustituyen a los publicados. Para comparar otras revisiones, cambie los SHA de `config.json` y repita `make setup`.

## Qué hay

| Ruta | Contenido |
|---|---|
| `scripts/` | Cursos de prueba, medidor, orden de las ejecuciones e informe |
| `differential/` | Prueba con semilla fija: lector anterior, actual y zip.js sobre paquetes válidos, dañados y del [corpus](https://github.com/ateeducacion/elpx-test-corpus) |
| `remote/` | **Experimental.** Lectura por rangos, sus pruebas, la red simulada y la [matriz por plataforma](remote/applicability.md). Ningún borrador la usa |
| `prototypes/` | **Descartados.** B2 deja también las imágenes en el paquete. C descomprime cada vídeo al usarlo |
| `results/2026-12-25/raw/` | Mediciones de este banco, incluidas las que fallan |
| `results/2026-12-25/historical/` | Mediciones anteriores, sin tocar |

En `raw/`, `reproduced.jsonl` son las 380 ejecuciones de memoria y `network.jsonl` las de red. `network-invalid-traverse.jsonl` guarda 20 ejecuciones que no cuentan: la prueba intentó abrir como páginas unas plantillas internas del curso y esperó hasta el límite de tiempo. Se corrigió y se repitieron.

`historical/` se midió con otro vídeo y con un medidor anterior. `final.jsonl` son las 230 ejecuciones que se citaron primero. `superseded-first-round.jsonl` corresponde a una versión del lector que se corrigió. `screening.jsonl` compara los prototipos y `range.jsonl` es el primer ensayo por partes. No deben mezclarse con `raw/`.

## Método

- **Revisiones.** «Antes» y «después» son dos commits del mismo visor. `moodle-*` es la página del banco de contenidos de Moodle, con el paquete entregado por un servidor de prueba en lugar de Moodle.
- **Cursos.** Sintéticos, salvo `course57`, que es un curso del corpus con 57 páginas. El vídeo es una carta de ajuste con ruido, codificada una vez y repetida hasta el tamaño. Como hace el editor, el texto va comprimido y el resto sin comprimir.
- **Ejecución.** Cada una usa un contenedor y un perfil de navegador nuevos, sin red, con 2 CPU y el límite de memoria indicado. El orden de las versiones se alterna en cada ronda. Diez parejas en los cuatro casos principales y cinco en los demás.
- **Recorrido.** Abre el curso, reproduce, salta al 50 % y al 90 %, cambia tres veces de página, espera a que se guarde la copia para uso sin conexión, recarga, cierra y abre otro.
- **Estadística.** Mediana, cuartiles y mediana de las diferencias por parejas, con un intervalo del 95 % por remuestreo.

### Qué significa cada memoria

| Medida | Origen | Incluye |
|---|---|---|
| Anónima y compartida (`peakUse`) | `memory.stat`, cada 25 ms | Lo que el sistema no puede descartar: navegador, servidor de prueba y Node |
| Total del cgroup (`peakTotal`) | `memory.peak` | Lo anterior, la caché de archivos y la memoria del núcleo |
| PSS | `/proc/*/smaps_rollup` con el curso abierto | Procesos, con las páginas compartidas repartidas. Incluye archivos asignados en memoria |
| Montón de JavaScript | Protocolo de Chromium | Solo la página del visor y la del curso. Quedan fuera el trabajador, los `Blob` y los `ArrayBuffer` |
| Archivos temporales de Blob | Carpeta `blob_storage` del perfil | Los `Blob` que Chromium lleva a disco |

Las categorías se solapan y no se suman. La escritura en disco sale de `io.stat`.

## Límites

- El equipo es un Apple M5 con otros contenedores en marcha. Los tiempos varían bastante más que la memoria.
- El cronómetro comprueba la página a los 20, 70, 170 y 270 ms y después cada 500 ms. Por eso las diferencias de tiempo de menos de medio segundo entre versiones o estrategias no son concluyentes, aunque su intervalo no toque el cero.
- Los navegadores son los de Playwright en Linux ARM64. WebKit no equivale a Safari, y no se han usado móviles ni Chromebook.
- Los cursos sintéticos aíslan un factor. No representan la frecuencia de cada tipo de curso.
- La vista previa del editor parte de archivos en memoria y no usa este lector de ZIP. Estas cifras no dicen nada de su consumo.
- La red simulada tiene una latencia y un ancho de banda fijos, compartidos por todas las conexiones. No simula el arranque lento de TCP, HTTP/2 ni los límites de un proveedor. No se ha probado con cuentas reales.
- Los SHA-256 de los cursos se obtuvieron en ARM64. En otra arquitectura pueden cambiar los que contienen vídeo, porque `ffmpeg` no garantiza el mismo resultado.

## Resultados en breve

**Memoria.** Con un vídeo de 200 MiB sin comprimir, el pico de memoria anónima y compartida baja en Chromium de 1033 a 321 MiB, y el total del contenedor de 1267 a 911 MiB. A cambio, Chromium guarda en disco una copia temporal del vídeo cada vez que se abre: 385 MiB en este recorrido, que lo abre dos veces. Con 512 MiB la versión anterior se quedaba sin memoria al abrirlo, y con 1 GiB al reabrirlo. Firefox mejora con audio y vídeo. En WebKit no hay un cambio claro. Los cursos sin medios grandes consumen lo mismo.

**Memoria retenida.** Tras 120 cambios de página en el curso de 57 páginas y una recogida de basura forzada, la memoria se estabiliza en torno a 450 MiB en las dos versiones. Entre recogidas sube más: al recorrer el curso entero se midieron picos de 1,2 GiB. Con 40 cursos seguidos crece unos 3 MiB por curso, también en las dos. El cambio no lo causa ni lo corrige (`raw/retention.jsonl`).

**Lectura remota.** Con 80 ms y 50 Mbit/s, en segundos:

| Curso | Estrategia | Primera página | Vídeo en marcha | Cambio de página |
|---|---|---|---|---|
| 57 páginas, sin medios grandes | Descarga completa | 1,4 | | 0,1 |
| | Un rango por archivo | 12,7 | | 23,8 |
| | Rangos agrupados | 2,4 | | 0,1 |
| | El servidor entrega cada archivo | 0,9 | | 0,3 |
| Vídeo de 200 MiB en la portada | Descarga completa | 40,5 | 40,6 | 0,1 |
| | Rangos agrupados | 41,0 | 41,1 | 0,1 |
| | El servidor entrega cada archivo | 0,3 | 0,6 | 0,2 |
| Vídeo de 200 MiB en otra página | Descarga completa | 40,6 | 40,9 | 0,1 |
| | Rangos agrupados | 0,9 | 41,1 | 40,1 |
| | El servidor entrega cada archivo | 0,3 | 0,8 | 0,4 |

Los rangos ahorran lo que no se llega a ver. No permiten empezar un vídeo antes de descargarlo ni saltar dentro de él sin tenerlo entero, porque el curso vive en un origen opaco y solo recibe objetos `Blob` completos. Para eso el servidor tiene que entregar cada archivo en su propia dirección. La regla de usar rangos solo desde 20 MiB evita la pérdida en los cursos pequeños y conserva la ganancia cuando el vídeo está en otra página, pero puede añadir hasta alrededor de medio segundo si está en la portada, una diferencia del tamaño del error de medida.

Decisión: no se incorpora a ningún borrador. El mejor candidato es Google Drive, y falta comprobar allí una respuesta parcial con una cuenta real, la caducidad de la sesión entre páginas y cuántos cursos reales tienen medios grandes fuera de la portada. La [matriz de aplicabilidad](remote/applicability.md) (en inglés) detalla cada plataforma y separa lo documentado de lo observado.

## Licencias

El código es MIT, como el resto del repositorio, salvo `prototypes/`, que contiene fragmentos del lector de eXeLearning y es AGPL-3.0. El corpus y los visores (AGPL-3.0) se descargan y no se redistribuyen aquí.
