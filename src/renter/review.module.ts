import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Review } from './entity/review.entity';
import { Renter } from '../renter/entity/renter.entity';
import { ToolEntity } from '../owner/entity/tool.entity';

import { ReviewController } from './review.controller';
import { ReviewService } from './review.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Review, Renter, ToolEntity]),
  ],

  controllers: [ReviewController],
  providers: [ReviewService],
})
export class ReviewModule {}
