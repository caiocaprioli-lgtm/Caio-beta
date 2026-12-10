// caiocaprioli.com.br — Linha CHC (produção)
// Endereço oficial: https://caiocaprioli.com.br (sem www). O resto vem dos arquivos em ./public.
// Aqui também ficam os cabeçalhos de segurança, o charset UTF-8 dos textos e as regras de cache.
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://static.cloudflareinsights.com",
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
  'Content-Security-Policy': CSP,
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
    const res = await env.ASSETS.fetch(request);
    const h = new Headers(res.headers);
    for (const [k, v] of Object.entries(SEG)) h.set(k, v);
    // UTF-8 explícito em tudo que é texto (robots, llms, sitemap, css, js, html)
    const ct = h.get('content-type') || '';
    if (/^(text\/|application\/(xml|javascript|json|ld\+json))/i.test(ct) && !/charset/i.test(ct)) h.set('content-type', ct + '; charset=utf-8');
    // cache: arquivos versionados (?v=) e fontes nunca mudam no mesmo endereço; HTML e textos sempre revalidam
    if (res.ok) {
      if (url.pathname.startsWith('/fonts/') || (url.searchParams.has('v') && /\.(webp|jpe?g|png|gif|svg|css|js|woff2)$/i.test(url.pathname))) h.set('Cache-Control', 'public, max-age=31536000, immutable');
      else if (/\.(webp|jpe?g|png|gif|svg|ico)$/i.test(url.pathname)) h.set('Cache-Control', 'public, max-age=604800');
      else h.set('Cache-Control', 'public, max-age=0, must-revalidate');
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  },
};
