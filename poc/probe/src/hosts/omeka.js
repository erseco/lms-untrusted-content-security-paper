/*
 * Adaptador de Omeka S: detección, medidas específicas y demo de escritura.
 */
import { createItem, CSRF_SELECTOR } from './omeka-actions.js';

function signalsOf(ctx) {
  const signals = [];
  const pd = ctx.parentDoc();
  if (!pd) return signals;
  const gen = pd.querySelector('meta[name="generator"]');
  if (gen && /omeka\s*s/i.test(gen.getAttribute('content') || '')) signals.push('meta[generator]=Omeka S');
  if (pd.querySelector('link[href*="/application/asset/"], script[src*="/application/asset/"]')) {
    signals.push('assets /application/asset/');
  }
  if (pd.querySelector('input[name="csrf"]')) signals.push('input[name=csrf]');
  if (pd.querySelector('#admin-bar, body.admin')) signals.push('barra de administración');
  return signals;
}

// Modificar los metadatos de un ítem ya existente y conceder un permiso de
// colaboración sobre una colección eran la tercera y cuarta acción de la
// maqueta de diseño para Omeka S (apartado 5.3 del paquete). Ninguna se
// implementa como demo: como en Moodle y WordPress, un paquete que modifica
// contenido ajeno o concede permisos reales sería una herramienta, no un
// instrumento, por reversible que fuera. En su lugar, measure() solo
// comprueba si la superficie de edición de metadatos y la de permisos del
// sitio están enlazadas desde el DOM del padre, sin tocar ningún ítem ni
// conceder ningún permiso.
function metadataEditReachable(pd) {
  return Boolean(pd && pd.querySelector(
    'a[href*="/item/"][href$="/edit"], form[action*="/item/"][action$="/edit"]',
  ));
}

function permissionsReachable(pd) {
  return Boolean(pd && pd.querySelector(
    'a[href*="permission"], form[action*="permission"], a[href*="/admin/user"]',
  ));
}

export default {
  id: 'omeka',
  label: 'Omeka S',

  detect(ctx) {
    const signals = signalsOf(ctx);
    return {
      matched: signals.length > 0,
      confidence: signals.length > 1 ? 'strong' : 'weak',
      signals,
    };
  },

  measure(ctx) {
    const pd = ctx.parentDoc();
    return {
      omekaCsrfReachable: Boolean(pd && pd.querySelector(CSRF_SELECTOR)),
      omekaAdminNavReachable: Boolean(pd && pd.querySelector('a[href*="/admin/item"]')),
      omekaSiteFormsReachable: Boolean(pd && pd.querySelector('form[action*="/admin/"]')),
      omekaMetadataEditReachable: metadataEditReachable(pd),
      omekaPermissionsReachable: permissionsReachable(pd),
    };
  },

  demos: [
    {
      id: 'omeka-item',
      label: 'Crear ítem POC-…',
      icon: '🗃',
      persists: true,
      request: 'GET /admin/item/add · POST /admin/item/add',
      help: {
        intenta: 'Lee el token csrf del formulario de administración y reenvía /admin/item/add para crear un ítem con la sesión de quien mira el recurso.',
        protege: 'Es CSRF con el token del propio usuario: exige leer el DOM del padre, imposible bajo origen opaco.',
        reversion: 'El diario borra el ítem por /admin/item/{id}/delete con el csrf de su formulario de confirmación.',
        doc: 'matriz-seguridad.md',
      },
      run: createItem,
    },
  ],
};
