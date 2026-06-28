// src/app/api/resize/route.ts - Secure Image Resizing & Compression API
import { NextRequest, NextResponse } from 'next/server';
import sharp from 'sharp';

// Strictly define allowed MIME types to prevent arbitrary file upload execution
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const file = formData.get('image') as File | null;
        const widthStr = formData.get('width') as string | null;
        const heightStr = formData.get('height') as string | null;
        const targetSizeKbStr = formData.get('targetSize') as string | null;
        const outputFormat = (formData.get('format') as string | null) || 'jpeg';

        // 1. Validation & Input Sanitization
        if (!file) {
            return NextResponse.json({ error: 'No image file uploaded.' }, { status: 400 });
        }

        // Validate file type via MIME header checking
        if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
            return NextResponse.json({ error: 'Invalid file type. Only JPEG, PNG and WebP are allowed.' }, { status: 400 });
        }

        const width = widthStr ? parseInt(widthStr, 10) : null;
        const height = heightStr ? parseInt(heightStr, 10) : null;
        const targetSizeKb = targetSizeKbStr ? parseInt(targetSizeKbStr, 10) : 100;

        if ((width && isNaN(width)) || (height && isNaN(height)) || isNaN(targetSizeKb)) {
            return NextResponse.json({ error: 'Invalid dimensions or target size parameters.' }, { status: 400 });
        }

        // 2. Read file to Buffer in-memory (No persistent storage, preventing disk path traversal completely)
        const arrayBuffer = await file.arrayBuffer();
        const inputBuffer = Buffer.from(arrayBuffer);

        // 3. Initialize Sharp instance
        let sharpInstance = sharp(inputBuffer);

        // Get metadata to inspect dimensions
        const metadata = await sharpInstance.metadata();
        const targetWidth = width || metadata.width || 350;
        const targetHeight = height || metadata.height || 450;

        // Perform resize (ignoring aspect ratio if both width/height are explicitly requested by government specs)
        sharpInstance = sharpInstance.resize(targetWidth, targetHeight, {
            fit: 'fill'
        });

        // 4. Compress to fit target KB size
        // We run a secure in-memory optimization loop to find the highest quality that fits under the target size (e.g. 100KB)
        let outputBuffer: Buffer;
        let quality = 95;
        const targetSizeBytes = targetSizeKb * 1024;

        if (outputFormat === 'png') {
            // PNG is lossless, so we compress using compression level
            outputBuffer = await sharpInstance
                .png({
                    compressionLevel: 9,
                    palette: true, // Use palette compression to reduce size under 100KB
                    colors: 256
                })
                .toBuffer();
        } else if (outputFormat === 'webp') {
            // WebP quality iteration
            do {
                outputBuffer = await sharpInstance
                    .webp({ quality })
                    .toBuffer();
                quality -= 5;
            } while (outputBuffer.length > targetSizeBytes && quality > 10);
        } else {
            // Default to JPEG quality iteration (recommended for government forms)
            do {
                outputBuffer = await sharpInstance
                    .jpeg({
                        quality,
                        chromaSubsampling: '4:4:4',
                        mozjpeg: true // Use MozJPEG compression algorithm for better compression
                    })
                    .toBuffer();
                quality -= 5;
            } while (outputBuffer.length > targetSizeBytes && quality > 5);
        }

        // Return processed image buffer with appropriate secure headers
        const finalMime = outputFormat === 'png' ? 'image/png' : outputFormat === 'webp' ? 'image/webp' : 'image/jpeg';
        
        return new NextResponse(outputBuffer as any, {
            headers: {
                'Content-Type': finalMime,
                'Content-Disposition': `attachment; filename="resized_${Date.now()}.${outputFormat}"`,
                'Content-Length': outputBuffer.length.toString(),
                // Security headers to prevent sniffing and caching sensitive docs
                'X-Content-Type-Options': 'nosniff',
                'Cache-Control': 'no-store, max-age=0, must-revalidate'
            }
        });

    } catch (error: any) {
        console.error('Error processing image:', error);
        return NextResponse.json({ error: 'Internal server error during image resizing.' }, { status: 500 });
    }
}
