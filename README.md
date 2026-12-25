# El iframe que sabía demasiado — paper + PoC + evidencias

[![Paper: CC BY 4.0](https://img.shields.io/badge/paper-CC%20BY%204.0-blue.svg)](PAPER-CC-BY-4.0.md)
[![Code: MIT](https://img.shields.io/badge/code-MIT-green.svg)](LICENSE)
[![Preview PDFs](https://github.com/erseco/lms-untrusted-content-security-paper/actions/workflows/preview-pdfs.yml/badge.svg)](https://github.com/erseco/lms-untrusted-content-security-paper/actions/workflows/preview-pdfs.yml)
[![Artifacts reproducible](https://img.shields.io/badge/artifacts-reproducible-orange.svg)](REPRODUCIBILITY.md)
[![ORCID](https://img.shields.io/badge/ORCID-0009--0006--3817--1317-a6ce39?logo=orcid&logoColor=white)](https://orcid.org/0009-0006-3817-1317)

![Mismo origen (legacy): el JS de autor escapa de la «jaula» del iframe y lee el sesskey y el DOM del LMS. Modo seguro (origen opaco + puente postMessage validado): el JS queda contenido y solo dialoga por un canal validado.](figures/iframe-cage.png)

**Aislamiento de JavaScript no confiable en recursos educativos.** Sistematización (SoK) y evaluación de seguridad —con artefactos reproducibles y evidencias empíricas documentadas— sobre el riesgo de **ejecutar HTML/JavaScript de
autor dentro de la sesión autenticada de un LMS/CMS** (Moodle, WordPress, Omeka S; SCORM, H5P,
eXeLearning). Incluye el artículo (ES + EN), una matriz comparativa con citas `archivo:línea`,
**PoC seguras** y los **resultados de laboratorio**.

*Ernesto Serrano Collado · Independent Researcher, Spain · ORCID:
[0009-0006-3817-1317](https://orcid.org/0009-0006-3817-1317) · info@ernesto.es*

> **Tesis:** el problema no es ejecutar JavaScript, sino ejecutarlo **con el mismo origen** que el
> LMS. Un modelo de **origen opaco + sandbox estricto + CSP + puente `postMessage` validado**
> mantiene la interactividad y el *tracking* SCORM sin confiar en el contenido como parte de la
> plataforma.

## Contenido

| Fichero | Qué es |
|---|---|
| [`seguridad-html-js-recursos-educativos.md`](seguridad-html-js-recursos-educativos.md) | **Artículo** (español, estructura IMRyD) |
| [`security-html-js-educational-resources.en.md`](security-html-js-educational-resources.en.md) | Versión en inglés |
| [Visores de origen opaco](evidencias/visores-opacos.md) | Seguimiento del 21 de diciembre de 2026 con las revisiones, pruebas del lector y límites de la evidencia (§6.2.3) |
| [Coste del lector de paquetes](benchmarks/elpx-package-reader/README.md) | Banco de pruebas, datos originales y resultados de memoria, disco, tiempo y lectura remota del visor compartido (§6.2.3) |
| [`matriz-seguridad.md`](matriz-seguridad.md) | Matriz comparativa por plataforma (citas `archivo:línea`) + mitigaciones |
| [`anexos-tecnicos.md`](anexos-tecnicos.md) | Anexos: metodología, sonda *censurada*, resultados por plataforma/navegador |
| `references.bib` + `ieee.csl` | Referencias (BibTeX) + estilo IEEE |
| [`fuentes/`](fuentes/) | **Índice de fuentes por DOI/URL** (los PDF con copyright no se redistribuyen) |
| [`poc/`](poc/) | PoC seguras (`evil.elpx` y sus exportaciones reales `evil_web.zip`/`evil_scorm.zip`, `evil.h5p`, sondas H5P `div`/`iframe`, `evil-page.html`) + sonda (`probe/`) + generadores |
| [`evidencias/`](evidencias/) | Resultados de laboratorio (JSON), scripts de Playwright (Chromium/Firefox), tarjetas HTML |
| `generar-pdf.sh` | Genera localmente el PDF/DOCX del artículo, matriz, anexos e informe completo |
| [`REPRODUCIBILITY.md`](REPRODUCIBILITY.md) · `Makefile` | Cómo reproducir PoC, evidencias y PDF; objetivos `make` y sumas `pdf/SHA256SUMS` |

## Generar el PDF / DOCX

```bash
bash generar-pdf.sh           # DOCX + PDF de todo (pandoc -> tectonic)
bash generar-pdf.sh docx      # solo DOCX (rápido, solo pandoc)
```

Requiere `pandoc` y `tectonic` (`brew install pandoc tectonic`); no necesita TeX Live completo.
El PDF se genera en `pdf/` y el DOCX en `docx/`; ambos son artefactos locales no versionados.

## Hallazgos clave

- **`mod_page`**: **ejecuta** `<script>` del autor (`noclean=true`, sin saneamiento *server-side*),
  dentro del modelo documentado de «usuarios de confianza XSS» de Moodle. No es por sí solo un
  *0-day* ni una evasión de filtro: `mod/page:addinstance` está marcada `RISK_XSS` y se concede
  por defecto a Profesor con edición y Gestor. La aportación es medir sus efectos *same-origin*
  en la sesión de cada visitante y compararlos con mecanismos realmente aislados.
- **SCORM nativo / `mod_exeweb` / `mod_exescorm`**: contenido del autor **same-origin**, sin sandbox.
- **H5P**: el control negativo confirma el filtrado genérico de *parámetros*, **pero** el
  `preloadedJs` de una **librería** es código de confianza. Dos paquetes pasivos fuerzan por
  separado `div` e `iframe` y ejecutan la sonda común de 15 comprobaciones. La instalación queda
  tras `moodle/h5p:updatelibraries` en Moodle y `manage_h5p_libraries` en WordPress. Código y
  artefactos están verificados; la matriz runtime de cuatro casos sigue pendiente. Además, una
  vulnerabilidad *stored DOM XSS* en `H5P.Video`/EchoVideo lleva una URL ordinaria de autoría
  hasta `innerHTML` tras escape/decodificación. Código, microprueba pasiva y ejecución
  *end-to-end* están confirmados en Moodle y WordPress; en este último la subida se reprodujo
  con un `Author` sin `manage_h5p_libraries` ni `disable_h5p_security`. El hallazgo se
  notificó privadamente a H5P, Patchstack y Moodle; Patchstack validó el reporte y lo
  está coordinando con el proveedor. La corrección y la divulgación pública siguen
  pendientes; no se publican el *payload* ni los paquetes reutilizables.
- **eXeLearning (Moodle/WordPress/Omeka S)**: **modo seguro de origen opaco implementado** en las integraciones mantenidas (modificación de código, adopción *upstream* pendiente; sandbox sin
  `allow-same-origin` + CSP + puente `postMessage` validado); `legacy` reabre el mismo origen.

**Seguimiento de eXeLearning.** La sección 6.2.3 recoge el trabajo posterior en el editor, eXeViewer y once integraciones. El [inventario](evidencias/visores-opacos.md) separa las pruebas del lector de las validaciones dentro de cada plataforma. Las mediciones originales mantienen sus versiones de referencia.

## Diagrama

![Mismo origen (legacy) frente al modo seguro de origen opaco](figures/secure-mode-architecture.es.svg)

*Figura 1. Mismo origen (legacy): el iframe lee `M.cfg.sesskey` y el DOM padre. Modo seguro (origen
opaco): el acceso al padre lanza `SecurityError`; el *tracking* SCORM viaja por un puente `postMessage`
validado (identidad de ventana + nonce + lista cerrada de acciones), con el `sesskey` confinado en el padre.*

![Superposición mediada por el padre para vídeos externos en modo seguro](figures/embed-overlay.es.svg)

*Figura 2. En modo seguro el iframe opaco no puede cargar el reproductor cross-origin: envía por
`postMessage` la URL y la geometría al relé del padre (fuera del *sandbox*), que valida (`https` +
cross-origin al LMS) y superpone el reproductor real —aislado del LMS por la SOP—, el mismo modelo
que Moodle ya usa para incrustar YouTube.*

> Fuentes vectoriales en [`figures/`](figures/) (versiones `.es` y `.en` de cada figura).

## Cómo citar

Este repositorio incluye [`CITATION.cff`](CITATION.cff); GitHub mostrará el botón **“Cite this
repository”**. Resumen: *Serrano Collado, E. (2026). The iframe that knew too much: isolating untrusted JavaScript in educational resources…*
ORCID [0009-0006-3817-1317](https://orcid.org/0009-0006-3817-1317).

## Licencias

- **Texto del artículo y figuras** → **CC BY 4.0** (ver [`PAPER-CC-BY-4.0.md`](PAPER-CC-BY-4.0.md)).
- **Código** (PoC en `poc/`, scripts de evidencia en `evidencias/`, *scripts* de build) → **MIT**
  (ver [`LICENSE`](LICENSE)).
- Los **PDF de las fuentes** con derechos de autor **no** se redistribuyen; se enlazan por DOI/URL en
  [`fuentes/README.md`](fuentes/README.md).

## Asistencia de IA

Parte del texto, el código de las PoC y los *scripts* de evidencia se elaboraron con apoyo de
herramientas de IA generativa. **Todas** las afirmaciones técnicas, el código y las evidencias fueron
revisadas y verificadas por el autor, que asume la responsabilidad del contenido. Ver la
*"Declaración sobre el uso de IA generativa"* en el artículo.

## Seguridad y ética de esta investigación

PoC **inocuas** (solo booleanos + nombres de error *censurados*), entornos **locales y desechables**,
sin exfiltración ni endpoints externos. **La sonda distribuida (`poc/probe/`, compilada a `probe.bundle.js`) no hace `POST`**; las
confirmaciones de impacto descritas en los anexos usaron `POST` reales **autorizados y reversibles**
sobre cuentas propias/de laboratorio (nunca destructivos ni en producción). Los comportamientos
descritos son, en su mayoría, **documentados y por diseño**. La excepción H5P.Video/EchoVideo
se notificó por canales privados y fue validada por Patchstack; permanece pendiente de
corrección y divulgación coordinada. Sin *payloads* reutilizables ni pasos de abuso.
Detalle en la sección 8 (Ética) del artículo y en `anexos-tecnicos.md`. El autor contribuye a
varias de las piezas evaluadas (declaración de conflicto de interés en la sección 9 del artículo).
