import { ConfigService } from '@nestjs/config';
import { del, put } from '@vercel/blob';

import { AssetFolder } from './asset-folder';
import { detectImageType, isBlobUrl } from './image-type';
import { StorageService } from './storage.service';

jest.mock('@vercel/blob', () => ({ put: jest.fn(), del: jest.fn() }));

const putMock = put as jest.MockedFunction<typeof put>;
const delMock = del as jest.MockedFunction<typeof del>;

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(8),
]);
const JPG = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.alloc(12),
]);
const WEBP = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBP'),
  Buffer.alloc(4),
]);
const BLOB_URL = 'https://abc123.public.blob.vercel-storage.com/tools/x.png';

const file = (buffer: Buffer) => ({ buffer }) as Express.Multer.File;

describe('image checks', () => {
  it('recognizes images by their bytes, not their name', () => {
    expect(detectImageType(PNG)?.mime).toBe('image/png');
    expect(detectImageType(JPG)?.mime).toBe('image/jpeg');
    expect(detectImageType(WEBP)?.mime).toBe('image/webp');
    expect(detectImageType(Buffer.from('<?php echo 1; ?>....'))).toBeNull();
  });

  it('tells Blob URLs from old local filenames', () => {
    expect(isBlobUrl(BLOB_URL)).toBe(true);
    expect(isBlobUrl('1789022085259git.jpeg')).toBe(false);
    expect(
      isBlobUrl('https://evil.example.com/blob.vercel-storage.com/x'),
    ).toBe(false);
  });
});

describe('StorageService', () => {
  const storage = new StorageService({
    getOrThrow: () => 'token',
  } as unknown as ConfigService);

  beforeEach(() => {
    jest.resetAllMocks();
    putMock.mockResolvedValue({ url: BLOB_URL } as Awaited<
      ReturnType<typeof put>
    >);
  });

  it('uploads into the asset folder with a random name and real type', async () => {
    await expect(
      storage.uploadImage(file(PNG), AssetFolder.TOOL_IMAGE),
    ).resolves.toBe(BLOB_URL);

    const [path, , options] = putMock.mock.calls[0];
    expect(path).toMatch(/^tools\/[0-9a-f-]{36}\.png$/);
    expect(options).toMatchObject({
      access: 'public',
      contentType: 'image/png',
    });
  });

  it('accepts any file type, keeping the client name and type', async () => {
    const gif = {
      buffer: Buffer.from('GIF89a..........'),
      mimetype: 'image/gif',
      originalname: 'cat.gif',
    } as Express.Multer.File;

    await expect(
      storage.uploadImage(gif, AssetFolder.TOOL_IMAGE),
    ).resolves.toBe(BLOB_URL);

    const [path, , options] = putMock.mock.calls[0];
    expect(path).toMatch(/^tools\/[0-9a-f-]{36}\.gif$/);
    expect(options).toMatchObject({ contentType: 'image/gif' });
  });

  it('deletes the upload again when the database work fails', async () => {
    await expect(
      storage.withImage(file(PNG), AssetFolder.OWNER_PROFILE, () =>
        Promise.reject(new Error('duplicate email')),
      ),
    ).rejects.toThrow('duplicate email');

    expect(delMock).toHaveBeenCalledWith(BLOB_URL, { token: 'token' });
  });

  it('runs without uploading when no file was sent', async () => {
    await expect(
      storage.withImage(undefined, AssetFolder.OWNER_PROFILE, (url) =>
        Promise.resolve(url),
      ),
    ).resolves.toBeUndefined();
    expect(putMock).not.toHaveBeenCalled();
  });

  it('ignores old local filenames when removing', async () => {
    await storage.remove('1789022085259git.jpeg');
    expect(delMock).not.toHaveBeenCalled();
  });
});
