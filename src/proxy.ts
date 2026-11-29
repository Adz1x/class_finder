import { NextResponse, type NextRequest } from "next/server";

const CAMPUS_PAGES = new Set(["UTM", "UTSG", "UTSC"]);

/**
 * Settles a campus page's status code before it renders. With Cache
 * Components the page itself streams a 200 for an unknown code, and
 * `dynamicParams` is not available.
 *
 * A lowercase or mixed-case code redirects to the one uppercase address; any
 * other unknown code is a 404.
 */
export function proxy(request: NextRequest) {
  const code = request.nextUrl.pathname.split("/")[2] ?? "";
  if (CAMPUS_PAGES.has(code)) return NextResponse.next();

  const url = request.nextUrl.clone();
  const upper = code.toUpperCase();
  if (CAMPUS_PAGES.has(upper)) {
    url.pathname = `/campus/${upper}`;
    return NextResponse.redirect(url, 308);
  }

  // No route matches this path, so Next answers with its 404 page.
  url.pathname = "/campus-not-found";
  return NextResponse.rewrite(url, { status: 404 });
}

export const config = {
  matcher: "/campus/:code*",
};
