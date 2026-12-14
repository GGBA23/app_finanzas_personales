import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// /api/ingesta se protege con su propio token (no hay sesión de usuario).
const RUTAS_PUBLICAS = ["/login", "/auth", "/api/ingesta"];

export default async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // No poner lógica entre createServerClient y getUser(): refresca la sesión.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Una redirección es otra respuesta: lleva las cookies que la sesión renovó
  // o borró; si no, el navegador conserva el token viejo y lo reintenta siempre.
  const redirigir = (url: URL) => {
    const r = NextResponse.redirect(url);
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  const { pathname } = request.nextUrl;
  const esPublica = RUTAS_PUBLICAS.some((r) => pathname.startsWith(r));

  if (!user && !esPublica) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", pathname);
    return redirigir(url);
  }

  if (user && pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return redirigir(url);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Todo salvo estáticos, imágenes y el ícono de iOS (que se genera sin extensión).
     */
    "/((?!_next/static|_next/image|favicon.ico|apple-icon|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
