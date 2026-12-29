import { NextResponse, type NextRequest } from "next/server";
import { isLocale, LOCALE_COOKIE, LOCALE_HEADER, pickLocale } from "@/lib/i18n";

/** Decide el idioma antes de generar la página, para que `<html lang>` sea correcto. */
export function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  const param = searchParams.get("lang");
  const headers = new Headers(req.headers);
  headers.set(
    LOCALE_HEADER,
    pathname.startsWith("/embed")
      ? "es"
      : pickLocale(param, req.cookies.get(LOCALE_COOKIE)?.value, req.headers.get("accept-language")),
  );
  const res = NextResponse.next({ request: { headers } });
  if (isLocale(param) && !pathname.startsWith("/embed")) {
    res.cookies.set(LOCALE_COOKIE, param, { maxAge: 60 * 60 * 24 * 365, sameSite: "lax", path: "/" });
  }
  return res;
}

export const config = { matcher: ["/", "/sobre", "/aviso-legal", "/embed/:path*"] };
