import { randomUUID } from 'crypto';
import { extname } from 'path';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { del, put } from '@vercel/blob';

import { AssetFolder } from './asset-folder';
import { detectImageType, isBlobUrl } from './image-type';

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(private readonly config: ConfigService) {}

  private get token(): string {
    return this.config.getOrThrow<string>('BLOB_READ_WRITE_TOKEN');
  }

  // Uploads a file and returns its public URL. Any file type is accepted:
  // JPG, PNG and WEBP are named from their bytes, anything else keeps the
  // extension and Content-Type the client sent.
  async uploadImage(
    file: Pick<Express.Multer.File, 'buffer'> &
      Partial<Pick<Express.Multer.File, 'mimetype' | 'originalname'>>,
    folder: AssetFolder,
  ): Promise<string> {
    const type = detectImageType(file.buffer);
    const ext = type?.ext ?? extname(file.originalname ?? '').slice(1);
    const name = ext ? `${randomUUID()}.${ext}` : randomUUID();

    const blob = await put(`${folder}/${name}`, file.buffer, {
      access: 'public',
      contentType: type?.mime ?? (file.mimetype || 'application/octet-stream'),
      token: this.token,
    });
    return blob.url;
  }

  // Deletes a blob. Ignores empty values and old local filenames, and never
  // fails the request: a leftover file is better than a failed update.
  async remove(url?: string | null): Promise<void> {
    if (!isBlobUrl(url)) return;
    try {
      await del(url, { token: this.token });
    } catch (error) {
      this.logger.warn(`Could not delete ${url}: ${(error as Error).message}`);
    }
  }

  // Uploads the file (if any), runs the database work with its URL, and
  // deletes the upload again if that work fails, so no orphans are left.
  async withImage<T>(
    file: Express.Multer.File | undefined,
    folder: AssetFolder,
    run: (url: string | undefined) => Promise<T>,
  ): Promise<T> {
    const url = file ? await this.uploadImage(file, folder) : undefined;
    try {
      return await run(url);
    } catch (error) {
      await this.remove(url);
      throw error;
    }
  }
}
