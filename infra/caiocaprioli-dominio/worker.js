// caiocaprioli-dominio — porta de entrada dos apps em *.caiocaprioli.com.br
// 1) www.<app>.caiocaprioli.com.br -> https://<app>.caiocaprioli.com.br (301)
// 2) repassa para o app original (service binding ou Pages) e entrega endereços oficiais em .com.br
const APPS = {
  'grandefamilia.caiocaprioli.com.br': { svc: 'GRANDEFAMILIA' },
  'geo.caiocaprioli.com.br': { svc: 'GEO' },
  'mapa-astral.caiocaprioli.com.br': { svc: 'COMPAT' },
  'compatibilidade.caiocaprioli.com.br': { svc: 'COMPAT' },
  'techcaio.caiocaprioli.com.br': { svc: 'TECHCAIO' },
  'iavaidominaromundo.caiocaprioli.com.br': { svc: 'IAVDM' },
  'estrelas.caiocaprioli.com.br': { pages: 'olha-pra-cima.pages.dev' },
  'olhapracima.caiocaprioli.com.br': { pages: 'olha-pra-cima.pages.dev' },
};
const RE = /((?:[a-z0-9-]+\.)*caiocaprioli)\.com(?![.\w-])/gi;
const fix = (t, host, pages) => { t = t.replace(RE, '$1.com.br'); if (pages) t = t.split('https://' + pages).join('https://' + host); return t; };
async function seo(res, host, pages) {
  if (!res || res.webSocket || res.status === 101) return res;
  const h = new Headers(res.headers);
  const loc = h.get('location'); if (loc) h.set('location', fix(loc, host, pages));
  const ct = (h.get('content-type') || '').toLowerCase();
  if (res.body && /text\/html|xml|text\/plain|manifest\+json/.test(ct)) {
    const t = await res.text(), n = fix(t, host, pages);
    if (n !== t) { h.delete('content-length'); h.delete('etag'); }
    return new Response(n, { status: res.status, statusText: res.statusText, headers: h });
  }
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.hostname.startsWith('www.')) { u.hostname = u.hostname.slice(4); u.protocol = 'https:'; return Response.redirect(u.toString(), 301); }
    const app = APPS[u.hostname];
    if (!app) return new Response('Not found', { status: 404 });
    let res;
    if (app.svc) res = await env[app.svc].fetch(req);
    else res = await fetch(req); // rota na frente do Pages: segue para a origem
    return seo(res, u.hostname, app.pages);
  },
};
