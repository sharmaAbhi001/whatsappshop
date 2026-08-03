// lib/auth.ts
import jwt from 'jsonwebtoken';
import type { NextApiResponse, NextApiRequest } from 'next';
import bcrypt from 'bcryptjs';

const JWT_SECRET = process.env.JWT_SECRET || 'change-me-secret';
const JWT_EXPIRES_IN = '7d'; // 7 days

/**
 * Generate a signed JWT for the given payload.
 */
export function signToken(payload: Record<string, any>): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

/**
 * Verify a JWT and return its decoded payload or null if invalid.
 */
export function verifyToken(token: string): Record<string, any> | null {
  try {
    return jwt.verify(token, JWT_SECRET) as Record<string, any>;
  } catch (err) {
    return null;
  }
}

/**
 * Set an httpOnly authentication cookie on the response.
 */
export function setAuthCookie(res: NextApiResponse, token: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.setHeader('Set-Cookie', `auth=${token}; HttpOnly; Path=/; Max-Age=${7 * 24 * 60 * 60}; SameSite=Lax; ${isProd ? 'Secure;' : ''}`);
}

/**
 * Clear the authentication cookie (logout).
 */
export function clearAuthCookie(res: NextApiResponse): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.setHeader('Set-Cookie', `auth=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax; ${isProd ? 'Secure;' : ''}`);
}

/**
 * Retrieve the JWT payload from the request cookie, if present.
 */
export function getAuthPayload(req: NextApiRequest): Record<string, any> | null {
  const cookieHeader = req.headers.cookie ?? '';
  const match = cookieHeader.match(/auth=([^;]+)/);
  if (!match) return null;
  const token = match[1];
  return verifyToken(token);
}

/**
 * Helper for password hashing.
 */
export async function hashPassword(plain: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(plain, salt);
}

/**
 * Helper for password verification.
 */
export async function comparePassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

import { db } from '@/lib/db';

declare global {
  // eslint-disable-next-line no-var
  var globalOtpStore: Map<string, { code: string; expiresAt: number }> | undefined;
}

const otpStore = globalThis.globalOtpStore ?? new Map<string, { code: string; expiresAt: number }>();
if (process.env.NODE_ENV !== 'production') {
  globalThis.globalOtpStore = otpStore;
}

export function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export async function setOtpForUser(email: string, code: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const expiresAt = Date.now() + 10 * 60 * 1000;

  // 1. Save in global memory store
  otpStore.set(cleanEmail, { code, expiresAt });

  // 2. Persist to Neon DB
  try {
    await db.adminUser.updateMany({
      where: { email: cleanEmail },
      data: {
        otpCode: code,
        otpExpiresAt: new Date(expiresAt),
      },
    });
  } catch (err) {
    console.warn('[AUTH] DB OTP update warning:', err);
  }
}

export async function validateOtpForUser(email: string, code: string): Promise<boolean> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanCode = code.trim();

  // 1. Check global memory store
  const stored = otpStore.get(cleanEmail);
  if (stored && Date.now() <= stored.expiresAt && stored.code === cleanCode) {
    otpStore.delete(cleanEmail);
    // Asynchronously clear DB OTP
    db.adminUser.updateMany({
      where: { email: cleanEmail },
      data: { otpCode: null, otpExpiresAt: null },
    }).catch(() => {});
    return true;
  }

  // 2. Fallback check against Neon DB
  try {
    const user = await db.adminUser.findUnique({ where: { email: cleanEmail } });
    if (user && user.otpCode === cleanCode && user.otpExpiresAt) {
      if (new Date() <= user.otpExpiresAt) {
        // Clear OTP in DB
        await db.adminUser.update({
          where: { id: user.id },
          data: { otpCode: null, otpExpiresAt: null },
        });
        otpStore.delete(cleanEmail);
        return true;
      }
    }
  } catch (err) {
    console.warn('[AUTH] DB OTP verification error:', err);
  }

  return false;
}

export function signAdminToken(email: string): string {
  return jwt.sign({ email, role: 'admin' }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

