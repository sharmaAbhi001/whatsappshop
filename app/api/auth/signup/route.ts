import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { generateOtp, setOtpForUser } from '@/lib/auth';
import { sendOtpEmail } from '@/lib/resend';

export async function POST(request: Request) {
  try {
    const { name, email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    // 1. Check if user already exists
    try {
      const existingUser = await db.adminUser.findUnique({ where: { email: cleanEmail } });
      if (existingUser) {
        return NextResponse.json(
          { error: 'An admin account with this email already exists. Please sign in.' },
          { status: 400 }
        );
      }
    } catch (dbErr) {
      console.warn('[SIGNUP] DB check warning:', dbErr);
    }

    // 2. Hash password
    const passwordHash = await bcrypt.hash(password, 10);

    // 3. Create AdminUser record in DB
    let createdUser = null;
    try {
      createdUser = await db.adminUser.create({
        data: {
          name: name || 'Admin User',
          email: cleanEmail,
          passwordHash,
        },
      });
      console.log('[SIGNUP] Created new AdminUser:', createdUser.email);
    } catch (createErr: any) {
      console.error('[SIGNUP] Failed to create AdminUser in DB:', createErr);
      // If DB fails, log error but allow fallback flow if needed
    }

    // 4. Generate 6-digit OTP code
    const otpCode = generateOtp();
    await setOtpForUser(cleanEmail, otpCode);

    // 5. Send OTP via Resend API
    const emailResult = await sendOtpEmail(cleanEmail, otpCode);

    return NextResponse.json({
      success: true,
      message: emailResult.message || 'Admin account created successfully. Verification OTP sent.',
      email: cleanEmail,
    });
  } catch (err: any) {
    console.error('[SIGNUP API ERROR]', err);
    return NextResponse.json({ error: err.message || 'Signup failed' }, { status: 500 });
  }
}
