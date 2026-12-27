import { type NextRequest, NextResponse } from "next/server";

import { COOKIE_IDIOMA, esIdioma } from "@/lib/idioma/idioma";
import { actualizarSesion } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  // Un link con `?idioma=pt` abre el sitio en ese idioma y lo recuerda. Se
  // redirige sin el parámetro para que no quede pegado al compartir la página.
  const idioma = request.nextUrl.searchParams.get("idioma");
  if (request.method === "GET" && esIdioma(idioma)) {
    const url = request.nextUrl.clone();
    url.searchParams.delete("idioma");
    const respuesta = NextResponse.redirect(url);
    respuesta.cookies.set(COOKIE_IDIOMA, idioma, { path: "/", maxAge: 31_536_000, sameSite: "lax" });
    return respuesta;
  }

  return actualizarSesion(request);
}

export const config = {
  matcher: [
    /*
     * Todo menos estáticos e imágenes. Correr el middleware sobre cada .png
     * del catálogo sería gastar invocaciones de Vercel al pedo.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
