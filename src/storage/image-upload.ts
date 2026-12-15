import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

// One upload config for every picture route. Files stay in memory and are
// sent to Vercel Blob by StorageService; nothing is written to local disk.
// No type or size rules: any file is accepted, and pictures are optional.
export const ImageUpload = (field: string) =>
  FileInterceptor(field, {
    storage: memoryStorage(),
    limits: { files: 1 },
  });
