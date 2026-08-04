import { NextResponse } from 'next/server';

export async function POST() {
  return NextResponse.json(
    {
      error: 'Public signup is disabled for this single-tenant platform. Please log in with your admin credentials.',
    },
    { status: 403 }
  );
}
