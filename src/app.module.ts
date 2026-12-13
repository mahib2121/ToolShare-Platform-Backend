// import { Module } from '@nestjs/common';

// import { AppController } from './app.controller';
// import { AppService } from './app.service';

// import { TypeOrmModule } from '@nestjs/typeorm';

// import { OwnerModule } from './owner/owner.module';
// import { OwnerAuthModule } from './owner/auth/owner.auth.module';

// import { AdminModule } from './admin/admin.module';
// import { AdminAuthModule } from './admin/auth/admin.auth.module';

// import { ConfigModule } from '@nestjs/config';

// import { RenterModule } from './renter/renter.module';
// import { RenterAuthModule } from './renter/auth/renter.auth.module';

// import { ReviewModule } from './renter/review.module';
// import { PaymentModule } from './renter/payment.modulle';

// import { ServeStaticModule } from '@nestjs/serve-static';
// import { join } from 'path';
// import { ToolModule } from './owner/tool.module';

// @Module({
//   imports: [
//     ConfigModule.forRoot({
//       isGlobal: true,
//     }),

//     TypeOrmModule.forRoot({
//       type: 'postgres',
//       host: 'localhost',
//       port: 5432,
//       username: 'postgres',
//       password: process.env.DB_PASSWORD,
//       database: 'ToolSharingDB',
//       autoLoadEntities: true,
//       synchronize: true,
//     }),

//     // Serve uploaded files
//     ServeStaticModule.forRoot({
//       rootPath: join(__dirname, '..', 'uploads'),
//       serveRoot: '/uploads',
//     }),

//     OwnerModule,
//     OwnerAuthModule,
//     AdminModule,
//     AdminAuthModule,
//     RenterModule,
//     RenterAuthModule,
//     ReviewModule,
//     PaymentModule,
//     ToolModule,
//   ],

//   controllers: [AppController],
//   providers: [AppService],
// })
// export class AppModule {}

import { ClassSerializerInterceptor, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OwnerModule } from './owner/owner.module';
import { OwnerAuthModule } from './owner/auth/owner.auth.module';
import { AdminModule } from './admin/admin.module';
import { AdminAuthModule } from './admin/auth/admin.auth.module';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { RenterModule } from './renter/renter.module';
import { RenterAuthModule } from './renter/auth/renter.auth.module';
import { ReviewModule } from './renter/review.module';
import { PaymentModule } from './renter/payment.modulle';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

import { ToolModule } from './owner/tool.module';
import { AuthModule } from './auth/auth.module';
import { ScheduleModule } from '@nestjs/schedule';
import { StorageModule } from './storage/storage.module';

@Module({
  imports: [
    // Load .env file
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    // NeonDB PostgreSQL Database
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],

      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.get<string>('ONLINE_DB_URL'),
        autoLoadEntities: true,
        synchronize: true,
        // Neon needs SSL; set DB_SSL=false for a local Postgres
        ssl:
          config.get<string>('DB_SSL') === 'false'
            ? false
            : { rejectUnauthorized: false },
      }),
    }),

    // Runs the @Cron jobs (booking maintenance)
    ScheduleModule.forRoot(),

    // Legacy: serves images uploaded before the move to Vercel Blob.
    // Remove once `npm run migrate:uploads` has moved them all.
    ServeStaticModule.forRoot({
      rootPath: join(__dirname, '..', 'uploads'),
      serveRoot: '/uploads',
    }),

    AuthModule,
    StorageModule,
    OwnerModule,
    OwnerAuthModule,
    AdminModule,
    AdminAuthModule,
    RenterModule,
    RenterAuthModule,
    ReviewModule,
    PaymentModule,
    ToolModule,
  ],

  controllers: [AppController],
  providers: [
    AppService,
    // Applies @Exclude() on entities (e.g. password) to every response
    { provide: APP_INTERCEPTOR, useClass: ClassSerializerInterceptor },
  ],
})
export class AppModule {}
