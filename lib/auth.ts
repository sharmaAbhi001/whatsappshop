// lib/auth.ts — JWT (jose) + password helpers for admin auth
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';

function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('JWT_SECRET environment variable is required in production');
    }
    return new TextEncoder().encode('whatappshop-dev-only-jwt-secret-change-me');
  }
  return new TextEncoder().encode(secret);
}

const JWT_EXPIRES_IN = '7d';

export type AdminTokenPayload = {
  username: string;
  role: 'admin';
  mustChangePassword?: boolean;
};

export async function signAdminToken(
  username: string,
  options?: { mustChangePassword?: boolean }
): Promise<string> {
  const secret = getJwtSecret();
  return new SignJWT({
    username,
    role: 'admin',
    mustChangePassword: !!options?.mustChangePassword,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRES_IN)
    .sign(secret);
}

export async function verifyToken(token: string): Promise<AdminTokenPayload | null> {
  try {
    const secret = getJwtSecret();
    const { payload } = await jwtVerify(token, secret);
    if (payload.role !== 'admin' || typeof payload.username !== 'string') {
      return null;
    }
    return {
      username: payload.username,
      role: 'admin',
      mustChangePassword: !!payload.mustChangePassword,
    };
  } catch {
    return null;
  }
}

export async function verifyAdminRequest(request: Request): Promise<AdminTokenPayload | null> {
  try {
    const cookieHeader = request.headers.get('cookie') || '';
    const match = cookieHeader.match(/(?:^|;\s*)auth_token=([^;]+)/);
    let token = match ? decodeURIComponent(match[1]) : null;

    if (!token) {
      const authHeader = request.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        token = authHeader.substring(7);
      }
    }

    if (!token) return null;
    return verifyToken(token);
  } catch {
    return null;
  }
}

export async function hashPassword(plain: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

export async function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}
