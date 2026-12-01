// Quando alguém abre o domínio do site (emersonhonoratoretratos.com.br),
// mostramos a página do site em vez do app. O app continua no
// subdomínio orcamento.emersonhonoratoretratos.com.br.
export const config = {
  matcher: ["/", "/index.html"],
};

const SITE_HOSTS = new Set([
  "emersonhonoratoretratos.com.br",
  "www.emersonhonoratoretratos.com.br",
]);

export default function middleware(request) {
  const url = new URL(request.url);
  if (!SITE_HOSTS.has(url.hostname)) return undefined;
  return new Response(null, {
    headers: { "x-middleware-rewrite": new URL("/site/", url).toString() },
  });
}
