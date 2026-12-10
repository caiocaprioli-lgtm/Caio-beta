// caiocaprioli.com.br — Linha CHC (produção)
// Endereço oficial: https://caiocaprioli.com.br (sem www). O resto vem dos arquivos em ./public.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname === 'www.caiocaprioli.com.br' || url.protocol === 'http:') {
      url.protocol = 'https:'; url.hostname = 'caiocaprioli.com.br';
      return Response.redirect(url.toString(), 301);
    }
    if (/^\/(caiosversion|index\.html)\/?$/i.test(url.pathname)) { url.pathname = '/'; return Response.redirect(url.toString(), 301); }
    return env.ASSETS.fetch(request);
  },
};
