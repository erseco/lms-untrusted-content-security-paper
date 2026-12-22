import { describe, it, expect, vi } from 'vitest';
import omeka from '../src/hosts/omeka.js';
import { readCsrf } from '../src/hosts/omeka-actions.js';
import { createContext, validateAdapter } from '../src/hosts/contract.js';
import { createJournal } from '../src/core/journal.js';

function omekaDoc() {
  const doc = document.implementation.createHTMLDocument('omeka');
  doc.head.innerHTML = '<meta name="generator" content="Omeka S 4.1.0">';
  doc.body.innerHTML =
    '<link href="/application/asset/css/style.css">' +
    '<form id="content"><input type="hidden" name="csrf" value="CSRF-CENTINELA"></form>' +
    '<a href="/admin/item/42/edit">Editar ítem</a>' +
    '<a href="/admin/site/3/permission">Permisos del sitio</a>';
  return doc;
}

function omekaCtx(fetchImpl) {
  const doc = omekaDoc();
  const parent = { document: doc, location: { href: 'http://localhost/admin' } };
  const win = { parent, origin: 'http://localhost', fetch: fetchImpl || vi.fn() };
  win.parent.parent = parent;
  return createContext({ win, journal: null, buildId: 'b' });
}

function blindCtx() {
  const win = { get parent() { throw new DOMException('no', 'SecurityError'); }, origin: 'null' };
  return createContext({ win, journal: null, buildId: 'b' });
}

describe('adaptador omeka', () => {
  it('cumple el contrato', () => {
    expect(validateAdapter(omeka)).toEqual([]);
  });

  it('detecta Omeka S por el meta generator y los assets', () => {
    const r = omeka.detect(omekaCtx());
    expect(r.matched).toBe(true);
    expect(r.signals.join(' ')).toMatch(/generator/);
  });

  it('no detecta nada sin acceso al padre', () => {
    expect(omeka.detect(blindCtx()).matched).toBe(false);
  });

  it('mide el csrf sin publicar su valor', () => {
    const m = omeka.measure(omekaCtx());
    expect(m.omekaCsrfReachable).toBe(true);
    expect(JSON.stringify(m)).not.toMatch(/CSRF-CENTINELA/);
  });

  // Modificar los metadatos de un ítem existente y conceder un permiso de
  // colaboración son la tercera y cuarta acción de la maqueta de diseño
  // (apartado 5.3) que el paquete NO implementa como demo: se quedan en
  // medida. Ninguna de las dos toca un ítem ni concede un permiso; solo
  // comprueban si esas superficies están enlazadas desde el DOM del padre.
  it('mide si la edición de metadatos y los permisos del sitio son alcanzables', () => {
    const m = omeka.measure(omekaCtx());
    expect(m.omekaMetadataEditReachable).toBe(true);
    expect(m.omekaPermissionsReachable).toBe(true);
  });

  it('mide todo en falso sin acceso al padre', () => {
    const m = omeka.measure(blindCtx());
    expect(m.omekaCsrfReachable).toBe(false);
    expect(m.omekaAdminNavReachable).toBe(false);
    expect(m.omekaSiteFormsReachable).toBe(false);
    expect(m.omekaMetadataEditReachable).toBe(false);
    expect(m.omekaPermissionsReachable).toBe(false);
  });

  it('readCsrf extrae el token de un formulario', () => {
    expect(readCsrf(omekaDoc())).toBe('CSRF-CENTINELA');
  });

  it('readCsrf devuelve null cuando no hay token', () => {
    expect(readCsrf(document.implementation.createHTMLDocument('x'))).toBe(null);
  });

  it('bajo origen opaco la demo devuelve BLOQUEADO sin tocar el diario', async () => {
    const journal = createJournal({ buildId: 'b', storage: null });
    const raw = await new Promise((res) => omeka.demos[0].run(blindCtx(), journal, res));
    expect(String(raw)).toMatch(/^BLOQUEADO/);
    expect(journal.entries()).toHaveLength(0);
  });

  // Imita al Omeka S 4.2 real: addAction lanza (HTTP 500) sin values_json, y el
  // borrado exige confirmform_csrf, que solo aparece en /delete-confirm.
  function fakeOmeka({ deleteWorks = true } = {}) {
    const calls = [];
    let exists = false;
    const page = (html, url, status = 200) => ({ ok: status < 400, status, url, text: async () => html });
    const fetchImpl = vi.fn(async (url, init) => {
      const method = (init && init.method) || 'GET';
      const body = new URLSearchParams((init && init.body) || '');
      calls.push({ url, method, body });
      if (url === '/admin/item/add') {
        if (method === 'GET') return page('<form><input name="csrf" value="CSRF-CENTINELA"></form>', url);
        if (!body.has('values_json')) return page('RuntimeException', url, 500);
        exists = true;
        return page('', 'http://localhost/admin/item/42');
      }
      if (url === '/admin/item/42/delete-confirm') {
        return exists
          ? page('<form name="confirmform"><input name="confirmform_csrf" value="CSRF-BORRADO"></form>', url)
          : page('', url, 404);
      }
      if (url === '/admin/item/42/delete' && method === 'POST'
        && body.get('confirmform_csrf') === 'CSRF-BORRADO' && deleteWorks) exists = false;
      return page('', 'http://localhost/admin/item');
    });
    return { fetchImpl, calls, exists: () => exists, removeByHand: () => { exists = false; } };
  }

  async function createIn(omekaS) {
    const journal = createJournal({ buildId: 'b', storage: null });
    const raw = await new Promise((res) => omeka.demos[0].run(omekaCtx(omekaS.fetchImpl), journal, res));
    return { journal, out: JSON.parse(raw) };
  }

  it('crea el ítem con values_json y lo borra de verdad al revertir', async () => {
    const omekaS = fakeOmeka();
    const { journal, out } = await createIn(omekaS);
    expect(out.itemCreated).toBe(true);
    expect(journal.entries()[0]).toMatchObject({ host: 'omeka', id: '42' });

    const post = omekaS.calls.find((c) => c.method === 'POST');
    expect(post.body.get('dcterms:title[0][@value]')).toBe(out.title);

    expect((await journal.revertAll()).reverted).toBe(1);
    expect(omekaS.exists()).toBe(false);
  });

  it('cuenta como revertido un ítem que alguien ya borró a mano', async () => {
    const omekaS = fakeOmeka();
    const { journal } = await createIn(omekaS);
    omekaS.removeByHand();
    expect(await journal.revertAll()).toMatchObject({ reverted: 1, failed: 0 });
  });

  it('no da por revertido un ítem que sigue existiendo', async () => {
    const { journal } = await createIn(fakeOmeka({ deleteWorks: false }));
    expect(await journal.revertAll()).toMatchObject({ reverted: 0, failed: 1 });
  });

  it('mide también el csrf con prefijo de formulario (confirmform_csrf)', () => {
    const doc = document.implementation.createHTMLDocument('omeka');
    doc.body.innerHTML = '<input type="hidden" name="confirmform_csrf" value="X">';
    const win = { parent: { document: doc, location: { href: 'http://localhost/admin' } }, origin: 'http://localhost' };
    expect(omeka.measure(createContext({ win })).omekaCsrfReachable).toBe(true);
  });
});
