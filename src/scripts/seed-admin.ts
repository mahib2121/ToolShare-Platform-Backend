// Creates an admin from the command line, for when no admin exists yet.
//
//   ADMIN_NAME="Site Admin" ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=... npm run seed:admin
//
// The variables can also be put in .env.
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module';
import { AdminAuthService } from '../admin/auth/admin.auth.service';

async function main() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const email = ADMIN_EMAIL;
    const password = ADMIN_PASSWORD;

    if (!email || !password || password.length < 8) {
      throw new Error(
        'Set ADMIN_EMAIL and ADMIN_PASSWORD (at least 8 characters).',
      );
    }

    const result = await app.get(AdminAuthService).createAdmin({
      full_name: ADMIN_NAME ?? 'Admin',
      email,
      password,
    });

    console.log(result.message, result.admin.email);
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
