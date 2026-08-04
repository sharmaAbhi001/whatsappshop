import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      return new TextEncoder().encode('__missing_jwt_secret__');
    }
    return new TextEncoder().encode('whatappshop-dev-only-jwt-secret-change-me');
  }
  return new TextEncoder().encode(secret);
}

async function verifyAdminCookie(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (payload.role !== 'admin' || typeof payload.username !== 'string') return null;
    return {
      username: payload.username as string,
      role: 'admin' as const,
      mustChangePassword: !!payload.mustChangePassword,
    };
  } catch {
    return null;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminPage = pathname.startsWith('/admin');
  const isProtectedApi =
    pathname.startsWith('/api/products') ||
    pathname.startsWith('/api/orders') ||
    pathname.startsWith('/api/customers') ||
    pathname.startsWith('/api/whatsapp/simulate') ||
    pathname.startsWith('/api/whatsapp/reset-session') ||
    pathname === '/api/auth/change-password' ||
    pathname === '/api/admin/stats';

  if (isAdminPage || isProtectedApi) {
    const token = request.cookies.get('auth_token')?.value;
    const payload = await verifyAdminCookie(token);

    if (!payload) {
      if (isProtectedApi) {
        return NextResponse.json(
          { error: 'Unauthorized: Admin authentication required' },
          { status: 401 }
        );
      }
      return NextResponse.redirect(new URL('/login', request.url));
    }

    // Force password change: only allow settings page and change-password / logout APIs
    if (payload.mustChangePassword) {
      if (isAdminPage && pathname !== '/admin/settings') {
        return NextResponse.redirect(new URL('/admin/settings', request.url));
      }
      if (
        isProtectedApi &&
        pathname !== '/api/auth/change-password' &&
        pathname !== '/api/auth/logout'
      ) {
        return NextResponse.json(
          { error: 'Password change required before accessing this resource' },
          { status: 403 }
        );
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/admin/:path*',
    '/api/products/:path*',
    '/api/products',
    '/api/orders/:path*',
    '/api/orders',
    '/api/customers/:path*',
    '/api/customers',
    '/api/whatsapp/simulate',
    '/api/whatsapp/reset-session',
    '/api/auth/change-password',
    '/api/admin/stats',
  ],
};
