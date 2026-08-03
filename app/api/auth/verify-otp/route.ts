import { NextResponse } from 'next/server';
import { validateOtpForUser, signAdminToken } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const { email, otp } = await request.json();

    if (!email || !otp) {
      return NextResponse.json({ error: 'Email and OTP are required' }, { status: 400 });
    }

    const isValid = await validateOtpForUser(email, otp.trim());

    if (!isValid) {
      return NextResponse.json({ error: 'Invalid or expired OTP verification code. Please check your email and try again.' }, { status: 400 });
    }

    // Sign JWT token
    const token = signAdminToken(email);

    const response = NextResponse.json({
      success: true,
      message: 'OTP verified successfully',
      email,
    });

    // Set HTTP-Only Cookie
    response.cookies.set('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 7 * 24 * 60 * 60, // 7 days
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'OTP verification failed' }, { status: 500 });
  }
}
