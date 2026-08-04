import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    { error: 'OTP authentication is deprecated. Please log in directly with your admin username and password.' },
    { status: 410 }
  );
}
