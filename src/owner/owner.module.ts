import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { OwnerController } from './owner.controller';
import { OwnerService } from './owner.service';
import { OwnerEntity } from './entity/owner.entity';
import { ToolEntity } from './entity/tool.entity';
import { CategoryEntity } from './entity/category.entity';
import { OrderList } from '../renter/entity/orderlist.entity';
import { MailerModule } from '@nestjs-modules/mailer';
import { BookingModule } from '../booking/booking.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      OwnerEntity,
      ToolEntity,
      CategoryEntity,
      OrderList,
    ]),
    BookingModule,

    // Mail credentials come from .env (EMAIL_USER / EMAIL_PASS)
    MailerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        transport: {
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: {
            user: config.getOrThrow<string>('EMAIL_USER'),
            pass: config.getOrThrow<string>('EMAIL_PASS'),
          },
        },
      }),
    }),
  ],
  controllers: [OwnerController],
  providers: [OwnerService],
  exports: [OwnerService],
})
export class OwnerModule {}
