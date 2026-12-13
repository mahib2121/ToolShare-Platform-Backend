// Moves images saved on local disk (before Vercel Blob) into Blob and
// replaces the stored filenames with Blob URLs.
//
//   npm run migrate:uploads -- --dry-run   # report only
//   npm run migrate:uploads                # upload and update the database
//
// Needs ONLINE_DB_URL and BLOB_READ_WRITE_TOKEN in .env, and the old files
// in ./uploads. Safe to run again: rows that already hold a URL are skipped.
import { existsSync, readFileSync } from 'fs';
import { basename, join } from 'path';
import { NestFactory } from '@nestjs/core';
import { DataSource } from 'typeorm';

import { AppModule } from '../app.module';
import { AssetFolder } from '../storage/asset-folder';
import { StorageService } from '../storage/storage.service';

const TARGETS = [
  {
    table: 'owner',
    id: 'id',
    column: 'profile_image',
    folder: AssetFolder.OWNER_PROFILE,
  },
  {
    table: 'renter',
    id: 'renter_id',
    column: 'profile_image',
    folder: AssetFolder.RENTER_PROFILE,
  },
  {
    table: 'admin',
    id: 'admin_id',
    column: 'profile_image',
    folder: AssetFolder.ADMIN_PROFILE,
  },
  {
    table: 'tool',
    id: 'id',
    column: 'tool_image',
    folder: AssetFolder.TOOL_IMAGE,
  },
];

const UPLOAD_DIRS = [
  'uploads',
  'uploads/owner_profile',
  'uploads/admin_profile',
  'uploads/renter_profile',
];

function findLocalFile(name: string): string | undefined {
  const file = basename(name); // never follow paths out of ./uploads
  return UPLOAD_DIRS.map((dir) => join(process.cwd(), dir, file)).find((p) =>
    existsSync(p),
  );
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const db = app.get(DataSource);
    const storage = app.get(StorageService);
    let moved = 0;
    const missing: string[] = [];
    const failed: string[] = [];

    for (const t of TARGETS) {
      const rows = await db.query<{ id: number; image: string }[]>(
        `SELECT "${t.id}" AS id, "${t.column}" AS image FROM "${t.table}"
          WHERE "${t.column}" IS NOT NULL AND "${t.column}" <> ''
            AND "${t.column}" NOT LIKE 'http%'`,
      );

      for (const row of rows) {
        const path = findLocalFile(row.image);
        if (!path) {
          missing.push(`${t.table}#${row.id}: ${row.image}`);
          continue;
        }

        if (dryRun) {
          console.log(`would move ${t.table}#${row.id}: ${row.image}`);
          moved++;
          continue;
        }

        try {
          const url = await storage.uploadImage(
            { buffer: readFileSync(path) },
            t.folder,
          );
          await db.query(
            `UPDATE "${t.table}" SET "${t.column}" = $1 WHERE "${t.id}" = $2`,
            [url, row.id],
          );
          console.log(`moved ${t.table}#${row.id} -> ${url}`);
          moved++;
        } catch (error) {
          failed.push(`${t.table}#${row.id}: ${(error as Error).message}`);
        }
      }
    }

    console.log(`\n${dryRun ? 'Would move' : 'Moved'} ${moved} image(s).`);
    if (missing.length) {
      console.log(`No local file for ${missing.length} row(s):`);
      missing.forEach((line) => console.log(`  ${line}`));
    }
    if (failed.length) {
      console.log(`Failed for ${failed.length} row(s):`);
      failed.forEach((line) => console.log(`  ${line}`));
    }
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
