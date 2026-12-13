import {NextResponse, type NextRequest} from 'next/server';

export function proxy(request: NextRequest) {
  const lang = request.nextUrl.searchParams.get('lang');
  if (lang !== 'fr' && lang !== 'en') return NextResponse.next();
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-oye-locale', lang);
  const response = NextResponse.next({request: {headers: requestHeaders}});
  response.cookies.set('oye-locale', lang, {path: '/', maxAge: 60 * 60 * 24 * 365, sameSite: 'lax'});
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|.*\\.(?:png|jpg|jpeg|gif|webp|ico|svg|ttf|txt|xml)$).*)'],
};
