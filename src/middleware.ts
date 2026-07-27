import { NextRequest, NextResponse } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "./i18n/routing";

const intlMiddleware = createIntlMiddleware(routing);

function isSupabaseConfigured() {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}

function localeOf(pathname: string): string {
  const seg = pathname.split("/")[1];
  return (routing.locales as readonly string[]).includes(seg)
    ? seg
    : routing.defaultLocale;
}

export async function middleware(request: NextRequest) {
  // 1) Locale handling first (may redirect to add the locale prefix)
  const response = intlMiddleware(request);

  // Demo mode (no Supabase env) → skip the auth guard entirely
  if (!isSupabaseConfigured()) return response;

  // If next-intl already issued a redirect, honor it before auth work
  if (response.status >= 300 && response.status < 400) return response;

  // 2) Bind Supabase to the request/response cookies and refresh the session
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // 3) Route guard
  const { pathname } = request.nextUrl;
  const locale = localeOf(pathname);
  const isLoginPage = pathname === `/${locale}/login`;

  if (!user && !isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/login`;
    return NextResponse.redirect(url);
  }

  // Already signed in but sitting on /login → send to the calendar
  if (user && isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}/calendar-app`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
