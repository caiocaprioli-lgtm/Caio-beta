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
// Apps sem sitemap/robots próprios: o Worker entrega os dois (página única)
const SITEMAP = {
  'grandefamilia.caiocaprioli.com.br': ['/'],
  'iavaidominaromundo.caiocaprioli.com.br': ['/'],
};
const LASTMOD = '2026-12-20';
const xml = (host) => '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  SITEMAP[host].map(p => `  <url><loc>https://${host}${p}</loc><lastmod>${LASTMOD}</lastmod></url>`).join('\n') + '\n</urlset>\n';
async function robots(req, env, app, host) {
  const line = `Sitemap: https://${host}/sitemap.xml`;
  try {
    const r = await env[app.svc].fetch(req);
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    if (r.ok && ct.includes('text/plain')) {
      const t = (await r.text()).replace(RE, '$1.com.br');
      if (/^\s*user-agent:/im.test(t)) return txt(/^\s*sitemap:/im.test(t) ? t : t.replace(/\s*$/, '\n\n') + line + '\n');
    }
  } catch (e) {}
  return txt(`# Aberto a buscadores (Google, Bing) e a robôs de IA (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended etc.)\nUser-agent: *\nAllow: /\n\n${line}\n`);
}
// Garante <link rel="canonical"> (endereço oficial, sem query) quando o app não declara
function canonical(res, u) {
  let has = false;
  const href = `https://${u.hostname}${u.pathname}`;
  return new HTMLRewriter()
    .on('link[rel="canonical"]', { element() { has = true; } })
    .on('head', { element(el) { el.onEndTag(end => { if (!has) end.before(`<link rel="canonical" href="${href}">`, { html: true }); }); } })
    .transform(res);
}
const txt = (b) => new Response(b, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
const RE =/((?:[a-z0-9-]+\.)*caiocaprioli)\.com(?![.\w-])/gi;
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
    if (SITEMAP[u.hostname] && (req.method === 'GET' || req.method === 'HEAD')) {
      if (u.pathname === '/sitemap.xml') return new Response(req.method === 'HEAD' ? null : xml(u.hostname), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
      if (u.pathname === '/robots.txt') return robots(req, env, app, u.hostname);
    }
    let res;
    if (app.svc) res = await env[app.svc].fetch(req);
    else res = await fetch(req); // rota na frente do Pages: segue para a origem
    res = await seo(res, u.hostname, app.pages);
    if (SITEMAP[u.hostname] && /text\/html/i.test(res.headers.get('content-type') || '')) res = canonical(res, u);
    return res;
  },
};
