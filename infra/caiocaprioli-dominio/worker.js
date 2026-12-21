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
// 404 padrão (Linha CHC) para apps sem página de erro própria; quem já tem 404 em HTML continua com a sua
const PAGINA_404 = "<!doctype html>\n<html lang=\"pt-BR\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">\n<title>Estação não encontrada · Caio Caprioli</title><meta name=\"robots\" content=\"noindex\">\n<link rel=\"icon\" href=\"https://caiocaprioli.com.br/favicon.svg\" type=\"image/svg+xml\">\n<style>html,body{margin:0;height:100%;background:#0e0e11;color:#f6ecdf;font-family:Inter,system-ui,sans-serif}main{min-height:100%;display:grid;place-content:center;text-align:center;padding:24px}.k{letter-spacing:.2em;font-size:12px;text-transform:uppercase;opacity:.6}h1{font-size:clamp(40px,9vw,88px);margin:.2em 0;letter-spacing:-.04em}a.b{display:inline-block;margin-top:18px;padding:14px 22px;border-radius:99px;background:#d2f36b;color:#14141a;font-weight:800;text-decoration:none}.s{margin-top:14px;font-size:14px;opacity:.7}.s a{color:inherit}</style></head>\n<body><main><p class=\"k\">Linha CHC · erro 404</p><h1>Essa estação não existe.</h1><p>O trem não para aqui. Bora voltar pro início?</p><p><a class=\"b\" href=\"/\">Voltar pro início</a></p><p class=\"s\">ou embarque em <a href=\"https://caiocaprioli.com.br/\">caiocaprioli.com.br</a></p></main></body></html>";
// a página do bonde mora na home (public/404.html); aqui ela é buscada e guardada em memória, com a versão simples de reserva
let cache404 = null, cache404em = 0;
async function pagina404() {
  if (cache404 && Date.now() - cache404em < 3600e3) return cache404;
  try { const r = await fetch('https://caiocaprioli.com.br/404.html', { cf: { cacheTtl: 3600, cacheEverything: true } }); const t = await r.text(); if (/bonde/.test(t)) { cache404 = t.replace(/ nonce="[^"]*"/g, ''); cache404em = Date.now(); return cache404; } } catch (e) { console.error('404 da home indisponível:', e && e.message); }
  return PAGINA_404;
}
const nao = async (req) => new Response(req.method === 'HEAD' ? null : await pagina404(), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-robots-tag': 'noindex', 'x-content-type-options': 'nosniff' } });
const navega = (req) => (req.method === 'GET' || req.method === 'HEAD') && /text\/html/i.test(req.headers.get('accept') || '');
const temExt = (p) => /\.[a-z0-9]{1,6}$/i.test(p);
// geo é um app de página única: só estas rotas existem (o resto o app mostraria como a home, com status 200)
const GEO_ROTAS = new Set(['/', '/busca-publica', '/marcas', '/evolucao', '/relatorios', '/historico', '/sites', '/metodologia']);
const geoValida = (p) => GEO_ROTAS.has(p.replace(/\/+$/, '') || '/') || /^\/r\/[0-9a-f-]{36}\/?$/i.test(p) || p.startsWith('/api/') || p.startsWith('/assets/') || temExt(p);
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
    if (u.hostname === 'geo.caiocaprioli.com.br' && navega(req) && !geoValida(u.pathname)) return nao(req);
    let res;
    if (app.svc) res = await env[app.svc].fetch(req);
    else res = await fetch(req); // rota na frente do Pages: segue para a origem
    if (navega(req) && u.pathname !== '/') {
      const ct = res.headers.get('content-type') || '';
      // app respondeu 404 sem página (texto puro "Not found")
      if (res.status === 404 && !/text\/html/i.test(ct)) return nao(req);
      // app redireciona qualquer endereço inexistente para a home (grandefamilia): vira 404 de verdade
      const loc = res.headers.get('location');
      if (u.hostname === 'grandefamilia.caiocaprioli.com.br' && res.status >= 301 && res.status <= 308 && loc && !temExt(u.pathname)) { const d = new URL(loc, u); if (d.hostname.replace(/\.com$/, '.com.br') === u.hostname && d.pathname === '/' && !d.search) return nao(req); }
    }
    res = await seo(res, u.hostname, app.pages);
    if (SITEMAP[u.hostname] && /text\/html/i.test(res.headers.get('content-type') || '')) res = canonical(res, u);
    return res;
  },
};
