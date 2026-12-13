export interface ImageType {
  ext: 'jpg' | 'png' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
}

// Reads the file's first bytes instead of trusting its name or the
// Content-Type the client sent.
export function detectImageType(buffer?: Buffer): ImageType | null {
  if (!buffer || buffer.length < 12) return null;

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

// Blob URLs look like https://<store>.public.blob.vercel-storage.com/...
// Anything else is a pre-Blob local filename.
export function isBlobUrl(value?: string | null): value is string {
  return (
    !!value &&
    /^https:\/\/[a-z0-9-]+\.(public\.|private\.)?blob\.vercel-storage\.com\//i.test(
      value,
    )
  );
}
