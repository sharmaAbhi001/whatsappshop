import { NextResponse } from 'next/server';
import { generateOtp, setOtpForUser } from '@/lib/auth';
import { sendOtpEmail } from '@/lib/resend';

export async function POST(request: Request) {
  try {
    const { email } = await request.json();

    if (!email) {
      return NextResponse.json({ error: 'Email address is required' }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    // Generate new 6-digit OTP code
    const otpCode = generateOtp();
    await setOtpForUser(cleanEmail, otpCode);

    // Send OTP via Resend API
    const emailResult = await sendOtpEmail(cleanEmail, otpCode);

    return NextResponse.json({
      success: true,
      message: emailResult.message || `New 6-digit verification code sent to ${cleanEmail}`,
      email: cleanEmail,
    });
  } catch (err: any) {
    console.error('[RESEND OTP ERROR]', err);
    return NextResponse.json({ error: err.message || 'Failed to resend verification code' }, { status: 500 });
  }
}
