import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/src/lib/auth";
import { AUTH_COOKIE, authCookieOptions } from "@/src/lib/cookie-options";

// Rotas exclusivas de quem NÃO está logado
const authRoutes = ["/login", "/register", "/forgot-password", "/reset-password"];
// Rotas públicas (sem login). Qualquer outra exige autenticação.
const publicRoutes = ["/", ...authRoutes];

const isProd = process.env.NODE_ENV === "production";

// CSP com nonce por request. 'strict-dynamic' permite que os scripts assinados
// com nonce carreguem chunks adicionais do Next sem precisar listar URLs.
// 'unsafe-inline' fica só em style-src (React 19/Next 16 ainda emite estilos
// inline em animações/transições — remover quebra UI).
function buildCsp(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const token = request.cookies.get(AUTH_COOKIE)?.value;
  const payload = token ? await verifyToken(token) : null;
  const isAuthenticated = !!payload;

  // /api/*: sem CSP (não retorna HTML)
  if (path.startsWith("/api/")) {
    if (path.startsWith("/api/auth")) {
      return NextResponse.next();
    }
    if (!isAuthenticated) {
      return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // O layout mandou pra cá porque a sessão foi revogada: o JWT ainda tem assinatura
  // válida, mas o cookie não serve mais.
  const sessionExpired = path === "/login" && request.nextUrl.searchParams.has("expired");

  if (!publicRoutes.includes(path) && !isAuthenticated) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  if (authRoutes.includes(path) && isAuthenticated && !sessionExpired) {
    // Mantém a query: /login?verified=ok mostra o aviso também para quem já está logado
    return NextResponse.redirect(
      new URL(`/main/dashboard${request.nextUrl.search}`, request.url),
    );
  }

  const response = isProd ? withCsp(request) : NextResponse.next();
  if (sessionExpired) response.cookies.set(AUTH_COOKIE, "", { ...authCookieOptions(), maxAge: 0 });
  return response;
}

// Gera o nonce e o injeta na request (o Next assina os próprios scripts com ele) e na
// response (o browser enforça). Só em produção: o HMR do dev precisa de eval e inline.
// Exige páginas dinâmicas — ver o `headers()` em app/layout.tsx.
function withCsp(request: NextRequest): NextResponse {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    // Ignora assets estáticos e arquivos com extensão
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|webmanifest)$).*)",
  ],
};
