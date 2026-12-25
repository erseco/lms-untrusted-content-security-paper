import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));

function label(x, y, text, cls = "") {
  return `<text x="${x}" y="${y}" class="${cls}">${text.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</text>`;
}

function figure(lang, height, title, description, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" xml:lang="${lang}" viewBox="0 0 1000 ${height}" role="img" aria-labelledby="title desc">
  <title id="title">${title}</title>
  <desc id="desc">${description}</desc>
  <defs>
    <style>
      text{font:24px 'Times New Roman',serif;text-anchor:middle;fill:#181c21}
      .heading{font-weight:bold;font-size:28px}
      .actor{font-weight:bold;font-size:25px}
      .code{font:20px Menlo,monospace}
      .note{font-style:italic;fill:#334354}
      path{fill:none;stroke:#20272f;stroke-width:2}
      .guide{stroke:#89919a;stroke-width:1.4;stroke-dasharray:6 5}
      .rule{stroke-width:1.3}
      .flow{stroke:#1a3e6e;stroke-width:2.5;marker-end:url(#arrow)}
    </style>
    <marker id="arrow" refX="10" refY="5" markerWidth="11" markerHeight="10" markerUnits="userSpaceOnUse" orient="auto">
      <polygon points="0,0 11,5 0,10" fill="#1a3e6e"/>
    </marker>
  </defs>
  <rect width="100%" height="100%" fill="white"/>
  <path d="M4 3H996 M4 ${height - 3}H996"/>
  ${body}
</svg>\n`;
}

function secureModeArchitecture(lang) {
  const es = lang === "es";
  const same = es ? "Mismo origen" : "Same origin";
  const opaque = es ? "Origen opaco" : "Opaque origin";
  const panel = (isolated) => `<g transform="translate(${isolated ? 520 : 0} 0)">
    ${label(240, 42, isolated ? `(b) ${opaque}` : `(a) ${same}`, "heading")}
    <path class="rule" d="M4 60H476"/>
    ${label(74, 98, "iframe", "actor")}
    ${label(406, 98, "LMS", "actor")}
    ${label(74, 126, isolated ? "null" : "https://lms", "code")}
    ${label(406, 126, "https://lms", "code")}
    <path class="guide" d="M74 140V367 M406 140V367"/>
    ${label(240, 176, es ? "Lectura del DOM padre" : "Read parent DOM")}
    ${isolated
      ? '<path d="M74 193H382 M374 185L390 201 M374 201L390 185"/>'
      : '<path class="flow" d="M74 193H405"/>'}
    ${label(240, 229, isolated ? "SecurityError" : "M.cfg.sesskey", "code")}
    ${label(240, 294, isolated ? "postMessage" : (es ? "Llamada a la API" : "API call"), isolated ? "code" : "")}
    <path class="flow" d="M74 311H405"/>
    ${label(240, 347, isolated ? (es ? "Puente SCORM validado" : "Validated SCORM bridge") : (es ? "Seguimiento SCORM directo" : "Direct SCORM tracking"), "note")}
  </g>`;
  return figure(lang, 380, `${same} / ${opaque}`, es
    ? "El iframe del mismo origen puede leer el DOM y la clave de sesión. El origen opaco bloquea la lectura y permite el seguimiento SCORM mediante mensajes validados."
    : "A same-origin iframe can read the DOM and session key. An opaque origin blocks the read and allows SCORM tracking through validated messages.",
    `${panel(false)}\n  ${panel(true)}`);
}

function embedOverlay(lang) {
  const es = lang === "es";
  return figure(lang, 365, es ? "Superposición de vídeo externo" : "External video overlay", es
    ? "El iframe envía la URL y la geometría al padre. El padre comprueba que la URL use HTTPS y tenga otro origen antes de superponer el reproductor."
    : "The iframe sends the URL and geometry to the parent. The parent checks for HTTPS and a different origin before overlaying the player.",
    `${label(112, 42, es ? "Contenido" : "Content", "actor")}
  ${label(500, 42, es ? "Relé del padre" : "Parent relay", "actor")}
  ${label(888, 42, es ? "Reproductor" : "Player", "actor")}
  ${label(112, 72, es ? "Origen opaco" : "Opaque origin", "note")}
  ${label(500, 72, "https://lms", "code")}
  ${label(888, 72, "youtube.com", "code")}
  <path class="rule" d="M4 90H996"/>
  <path class="guide" d="M112 103V346 M500 103V346 M888 103V346"/>
  ${label(306, 133, "postMessage", "code")}
  <path class="flow" d="M112 149H499"/>
  ${label(306, 182, es ? "URL y geometría del hueco" : "URL and placeholder geometry", "note")}
  <path class="flow" d="M500 198H541V246H501"/>
  ${label(715, 214, es ? "Comprueba HTTPS" : "Check HTTPS", "actor")}
  ${label(715, 243, es ? "y un origen distinto al LMS" : "and origin distinct from LMS")}
  ${label(694, 287, es ? "Superpone el iframe" : "Overlay player iframe")}
  <path class="flow" d="M500 301H887"/>
  ${label(694, 335, es ? "Misma posición y tamaño" : "Same position and size", "note")}`);
}

async function renderPng(svgPath, pngPath) {
  // Match generar-pdf.sh when librsvg is installed.
  try {
    execFileSync("rsvg-convert", ["-w", "2000", svgPath, "-o", pngPath]);
    return;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const { default: { chromium } } = await import("../evidencias/node_modules/playwright/index.js");
  const svg = await readFile(svgPath, "utf8");
  const match = svg.match(/viewBox="[^"]*\s(\d+(?:\.\d+)?)\s(\d+(?:\.\d+)?)"/);
  if (!match) {
    throw new Error(`Missing viewBox dimensions in ${svgPath}`);
  }
  const width = Number(match[1]);
  const height = Number(match[2]);
  const sizedSvg = svg.replace("<svg ", `<svg width="${width}" height="${height}" `);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
  await page.setContent(`<!doctype html>
    <html>
      <head><meta charset="utf-8"><style>html,body{margin:0;background:#fff}</style></head>
      <body>${sizedSvg}</body>
    </html>`);
  await page.locator("svg").screenshot({ path: pngPath, omitBackground: false });
  await browser.close();
}

const outputs = [
  ["secure-mode-architecture.en", secureModeArchitecture("en")],
  ["secure-mode-architecture.es", secureModeArchitecture("es")],
  ["embed-overlay.en", embedOverlay("en")],
  ["embed-overlay.es", embedOverlay("es")],
];

for (const [name, svg] of outputs) {
  await writeFile(resolve(here, `${name}.svg`), svg);
}

for (const [name] of outputs) {
  await renderPng(resolve(here, `${name}.svg`), resolve(here, `${name}.png`));
}
