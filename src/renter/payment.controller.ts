import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { PaymentService } from './payment.service';
import { CreatePaymentDto } from './dto/payment.dto';
import { JwtRolesGuard } from '../auth/jwt-roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';

interface AuthenticatedRequest extends Request {
  user: { sub: number };
}

@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  // CREATE STRIPE PAYMENT
  // POST /payment/create
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @Post('create')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  )
  createPayment(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreatePaymentDto,
  ) {
    return this.paymentService.createPayment(req.user.sub, dto.order_id);
  }

  // GET PAYMENT STATUS
  // GET /payment/status/:orderId
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @Get('status/:orderId')
  getPaymentStatus(
    @Req() req: AuthenticatedRequest,
    @Param('orderId') orderId: string,
  ) {
    return this.paymentService.getPaymentStatus(req.user.sub, Number(orderId));
  }

  // STRIPE WEBHOOK
  // POST /payment/webhook
  @Post('webhook')
  handleStripeWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string,
  ) {
    return this.paymentService.handleWebhook(req.rawBody, signature);
  }
}
