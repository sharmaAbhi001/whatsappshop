import { NextResponse } from 'next/server';
import { generateOtp, setOtpForUser, comparePassword } from '@/lib/auth';
import { sendOtpEmail } from '@/lib/resend';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    // Try finding admin user in Neon DB
    let user = null;
    try {
      user = await db.adminUser.findUnique({ where: { email } });
    } catch (dbErr) {
      console.warn('[LOGIN] DB query warning:', dbErr);
    }

    if (user) {
      // Validate password against bcrypt hash stored in Neon DB
      const isPasswordValid = await comparePassword(password, user.passwordHash);
      if (!isPasswordValid) {
        return NextResponse.json({ error: 'Invalid credentials. Incorrect password.' }, { status: 401 });
      }
    } else {
      // Fallback: allow seeded default admin@shop.com / admin123
      const isDefaultAdmin = email.toLowerCase() === 'admin@shop.com' && password === 'admin123';
      if (!isDefaultAdmin) {
        return NextResponse.json(
          { error: 'Invalid credentials. Default admin email: admin@shop.com, password: admin123' },
          { status: 401 }
        );
      }
    }

    // Generate 6-digit OTP code
    const otpCode = generateOtp();
    await setOtpForUser(email, otpCode);

    // Send OTP via Resend API
    const emailResult = await sendOtpEmail(email, otpCode);

    return NextResponse.json({
      success: true,
      message: emailResult.message,
      email,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Login failed' }, { status: 500 });
  }
}
