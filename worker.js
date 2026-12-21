// caiocaprioli.com.br — Linha CHC (produção)
// Endereço oficial: https://caiocaprioli.com.br (sem www). O resto vem dos arquivos em ./public.
// Aqui também ficam os cabeçalhos de segurança, o charset UTF-8 dos textos e as regras de cache.
const CSP = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "media-src 'self'",
  "connect-src 'self' https://cloudflareinsights.com",
  "frame-src https://open.spotify.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  'upgrade-insecure-requests',
].join('; ');
const SEG = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.caiocaprioli.com.br' || url.protocol === 'http:') {
      url.protocol = 'https:'; url.hostname = 'caiocaprioli.com.br';
      return Response.redirect(url.toString(), 301);
    }
    if (/^\/(caiosversion|index\.html)\/?$/i.test(url.pathname)) { url.pathname = '/'; return Response.redirect(url.toString(), 301); }
    // eventos de uso: anônimos, sem cookie, sem IP gravado
    if (url.pathname === '/e' && request.method === 'POST') {
      // limite de requisições: regra de rate limiting na zona (10 por 10 s por IP); aqui, filtros baratos
      const origem = request.headers.get('origin');
      const tam = +(request.headers.get('content-length') || 0);
      if ((origem && origem !== 'https://caiocaprioli.com.br') || tam > 1024) return new Response(null, { status: 204 });
      try {
        const b = JSON.parse((await request.text()).slice(0, 500));
        const nome = String(b.n || '').slice(0, 30);
        if (/^(embarque|estacao|desembarque|curriculo|app|link)$/.test(nome) && env.DB) {
          const ua = request.headers.get('user-agent') || '';
          const disp = /mobi|iphone|android/i.test(ua) ? 'celular' : 'desktop';
          await env.DB.prepare('INSERT INTO eventos (nome, detalhe, pais, disp) VALUES (?,?,?,?)').bind(nome, String(b.l || '').slice(0, 80), request.cf?.country || '', disp).run();
        }
      } catch (e) { console.error('evento /e não gravado:', e && e.message ? e.message : String(e)); }
      return new Response(null, { status: 204 });
    }
    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(SEG)) h.set(k, v);
    // scripts inline só rodam com um nonce novo a cada visita (CSP sem 'unsafe-inline' para scripts)
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    h.set('Content-Security-Policy', CSP.replace("default-src 'self'", "default-src 'self'; script-src 'self' 'nonce-" + nonce + "' https://static.cloudflareinsights.com"));
    const html = /text\/html/i.test(h.get('content-type') || '');
    // UTF-8 explícito em tudo que é texto (robots, llms, sitemap, css, js, html)
    const ct = h.get('content-type') || '';
    if (/^(text\/|application\/(xml|javascript|json|ld\+json))/i.test(ct) && !/charset/i.test(ct)) h.set('content-type', ct + '; charset=utf-8');
    // cache: arquivos versionados (?v=) e fontes nunca mudam no mesmo endereço; HTML e textos sempre revalidam
    if (res.ok) {
      if (url.pathname.startsWith('/fonts/') || (url.searchParams.has('v') && /\.(webp|jpe?g|png|gif|svg|css|js|woff2)$/i.test(url.pathname))) h.set('Cache-Control', 'public, max-age=31536000, immutable');
      else if (/\.(webp|jpe?g|png|gif|svg|ico)$/i.test(url.pathname)) h.set('Cache-Control', 'public, max-age=604800');
      else h.set('Cache-Control', 'public, max-age=0, must-revalidate');
    }
    // fontes liberadas para os apps em *.caiocaprioli.com.br (a 404 dos apps usa as fontes da home)
    if (url.pathname.startsWith('/fonts/')) h.set('Access-Control-Allow-Origin', '*');
    // página de erro: status 404 de verdade e fora do índice
    if (res.status === 404) { h.set('X-Robots-Tag', 'noindex'); h.set('Cache-Control', 'public, max-age=300'); }
    const out = new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    return html ? new HTMLRewriter().on('script', { element(el) { el.setAttribute('nonce', nonce); } }).transform(out) : out;
  },
};
