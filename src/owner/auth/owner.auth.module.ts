import { Module } from '@nestjs/common';

import { OwnerModule } from 'src/owner/owner.module';
import { OwnerAuthController } from './owner.auth.controller';
import { OwnerAuthService } from './owner.auth.service';

@Module({
  imports: [
    OwnerModule,
  ],
  controllers: [OwnerAuthController],
  providers: [OwnerAuthService],
  exports: [OwnerAuthService],
})
export class OwnerAuthModule {}
