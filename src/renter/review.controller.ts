import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { ReviewService } from './review.service';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';
import { JwtRolesGuard } from '../auth/jwt-roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import type { AuthRequest as RequestWithUser } from '../auth/jwt-payload';

@Controller('reviews')
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  // POST: /reviews
  @Post()
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  createReview(
    @Req() request: RequestWithUser,
    @Body() createReviewDto: CreateReviewDto,
  ) {
    return this.reviewService.create(request.user.sub, createReviewDto);
  }

  // GET: /reviews/:id
  @Get(':id')
  getReview(@Param('id', ParseIntPipe) id: number) {
    return this.reviewService.findOne(id);
  }

  // PATCH: /reviews/:id
  @Patch(':id')
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  updateReview(
    @Req() request: RequestWithUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() updateReviewDto: UpdateReviewDto,
  ) {
    return this.reviewService.update(id, request.user.sub, updateReviewDto);
  }

  // DELETE: /reviews/:id
  @Delete(':id')
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  deleteReview(
    @Req() request: RequestWithUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.reviewService.remove(id, request.user.sub);
  }
}
