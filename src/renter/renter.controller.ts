import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { RenterService } from './renter.service';
import { UpdateRenterDto } from './dto/renter.dto';
import { JwtRolesGuard } from '../auth/jwt-roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { CurrentUser } from '../auth/current-user.decorator';
import type { JwtPayload } from '../auth/jwt-payload';
import { assertSelf } from '../auth/assert-self';
import { OrderListService } from './orderlist.service';
import { CreateOrderListDto } from './dto/create-orderlist.dto';
import { ImageUpload } from '../storage/image-upload';
import { StorageService } from '../storage/storage.service';
import { AssetFolder } from '../storage/asset-folder';

@Controller('renter')
export class RenterController {
  constructor(
    private readonly renterService: RenterService,
    private readonly orderListService: OrderListService,
    private readonly storage: StorageService,
  ) {}

  // GET /renter  (admins only: it lists every renter)
  @UseGuards(JwtRolesGuard)
  @Roles(Role.ADMIN)
  @Get()
  findAll() {
    return this.renterService.findAll();
  }

  // POST /renter/orders
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @Post('orders')
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  )
  createOrder(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateOrderListDto,
  ) {
    return this.orderListService.create(user.sub, dto);
  }

  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @Get('orders')
  getMyOrders(@CurrentUser() user: JwtPayload) {
    return this.orderListService.getMyOrders(user.sub);
  }

  // GET /renter/:id  (the renter themself, or an admin)
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER, Role.ADMIN)
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    assertSelf(id, user, true);
    return this.renterService.findOne(id);
  }

  // PATCH /renter/:id  (own account only)
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER)
  @Patch(':id')
  @UseInterceptors(ImageUpload('profileImage'))
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateRenterDto: UpdateRenterDto,
    @UploadedFile() myfile: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ) {
    assertSelf(id, user);

    return this.storage.withImage(myfile, AssetFolder.RENTER_PROFILE, (url) => {
      if (url) updateRenterDto.profileImage = url;
      return this.renterService.update(id, updateRenterDto);
    });
  }

  // DELETE /renter/:id  (the renter themself, or an admin)
  @UseGuards(JwtRolesGuard)
  @Roles(Role.RENTER, Role.ADMIN)
  @Delete(':id')
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    assertSelf(id, user, true);
    return this.renterService.remove(id);
  }
}
