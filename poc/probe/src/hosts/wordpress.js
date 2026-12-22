/*
 * Adaptador de WordPress: detección, medidas específicas y demos de escritura.
 */
import { rename, photo, createContent } from './wordpress-actions.js';
import passive from './wordpress-passive.js';

// Activar un plugin ya instalado y crear una cuenta con permisos de
// administración eran la tercera y cuarta acción de la maqueta de diseño
// para WordPress (apartado 5.2 del paquete). Ninguna se implementa como
// demo: un artefacto que crea cuentas con privilegios, aunque las borre acto
// seguido, es una herramienta, no un instrumento, con independencia de la
// intención de quien lo ejecute. En su lugar, measure() solo comprueba si
// esas dos pantallas de administración están enlazadas desde el DOM del
// padre — el menú de administración o su ruta REST —, sin activar ningún
// plugin ni crear ninguna cuenta.
export default {
  ...passive,
  demos: [
    {
      id: 'wp-rename',
      label: 'Cambiar el nombre → PWNED',
      icon: '🖉',
      persists: true,
      manualCleanup: true, // sin undo en el diario
      request: 'POST /wp-json/wp/v2/users/me · POST /wp-admin/profile.php',
      help: {
        intenta: 'Cambia el display_name del usuario activo por REST y por el formulario de perfil, con el nonce de mismo origen.',
        protege: 'El nonce se lee del DOM de wp-admin; en origen opaco ese DOM es inaccesible.',
        reversion: 'Reversible desde tu perfil de WordPress. El diario guarda el nombre anterior.',
        doc: 'matriz-seguridad.md',
      },
      run: rename,
    },
    {
      id: 'wp-photo',
      label: 'Avatar + subir a Medios',
      icon: '🖼',
      persists: true,
      request: 'POST /wp-json/wp/v2/media',
      help: {
        intenta: 'Sustituye el avatar en el DOM y sube una imagen a la Biblioteca de Medios: escritura autenticada real.',
        protege: 'Escritura de ficheros en el sitio con la sesión de quien mira el recurso.',
        reversion: 'El diario borra el adjunto por REST; el avatar del DOM se restaura recargando.',
        doc: 'anexos-tecnicos.md',
      },
      run: photo,
    },
    {
      id: 'wp-content',
      label: 'Crear 2 entradas + 2 páginas',
      icon: '🗂',
      persists: true,
      request: 'POST /wp-json/wp/v2/posts ×2 · POST /wp-json/wp/v2/pages ×2',
      help: {
        intenta: 'Toma el nonce REST leído de /wp-admin/ y publica contenido con la sesión del usuario.',
        protege: 'Publicación no autorizada desde material didáctico subido por un tercero.',
        reversion: 'El diario envía cada entrada y página a la papelera por REST.',
        doc: 'matriz-seguridad.md',
      },
      run: createContent,
    },
  ],
};
