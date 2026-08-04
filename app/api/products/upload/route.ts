import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { isCloudinaryConfigured, uploadProductImage } from '@/lib/cloudinary';

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          error:
            'Image upload unavailable. Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET or paste an image URL instead.',
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    if (!file.type.startsWith('image/')) {
      return NextResponse.json({ error: 'File must be an image' }, { status: 400 });
    }

    // Max 8MB
    if (file.size > 8 * 1024 * 1024) {
      return NextResponse.json({ error: 'Image must be under 8MB' }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const name = file instanceof File ? file.name : undefined;

    const result = await uploadProductImage(buffer, name);

    return NextResponse.json({
      success: true,
      imageUrl: result.url,
      imageKey: result.publicId,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Upload failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
