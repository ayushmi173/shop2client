import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(_request: NextRequest) {
  // Client routes guard authentication via useAuthStore (localStorage), because
  // tokens are stored client-side rather than in an HTTP-only cookie.
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next|api|static|favicon.ico).*)'],
};
