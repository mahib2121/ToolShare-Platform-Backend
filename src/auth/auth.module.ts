import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';

import { JwtRolesGuard } from './jwt-roles.guard';

// The one JwtModule for the app: every role signs and verifies with it.
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '30m' },
      }),
    }),
  ],
  providers: [JwtRolesGuard],
  exports: [JwtModule, JwtRolesGuard],
})
export class AuthModule {}
