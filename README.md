# caiocaprioli.com.br — Linha CHC

Site pessoal do Caio Caprioli: uma viagem de metrô pelas estações Perfil, Carreira, Projetos e Passado.

- Produção: https://caiocaprioli.com.br (Cloudflare Worker `caiocaprioli-site` com assets em `public/`)
- `worker.js`: www/http → https://caiocaprioli.com.br; `/caiosversion` → `/`
- `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`: arquivos para buscadores e IAs
- Deploy: `npx wrangler deploy`
