import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Renter } from '../entity/renter.entity';
import { RenterAuthController } from './renter.auth.controller';
import { RenterAuthService } from './renter.auth.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Renter]),
  ],
  controllers: [RenterAuthController],
  providers: [RenterAuthService],
  exports: [RenterAuthService],
})
export class RenterAuthModule {}
