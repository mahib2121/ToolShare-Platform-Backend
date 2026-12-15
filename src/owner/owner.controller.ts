import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  ValidationPipe,
  UsePipes,
  UseInterceptors,
  UploadedFile,
  ParseIntPipe,
  UseGuards,
  Patch,
  BadRequestException,
} from '@nestjs/common';
import { OwnerService } from './owner.service';
import { CategoryEntity } from './entity/category.entity';
import { ToolEntity } from './entity/tool.entity';
import { ToolDTO, UpdateToolDTO } from './dto/tool.dto';
import { UpdateOwnerDTO } from './dto/update-owner.dto';
import { JwtRolesGuard } from '../auth/jwt-roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';
import { CurrentUser } from '../auth/current-user.decorator';
import type { JwtPayload } from '../auth/jwt-payload';
import { assertSelf } from '../auth/assert-self';
import { ImageUpload } from '../storage/image-upload';
import { StorageService } from '../storage/storage.service';
import { AssetFolder } from '../storage/asset-folder';

@Controller('owner')
export class OwnerController {
  constructor(
    private readonly ownerService: OwnerService,
    private readonly storage: StorageService,
  ) {}

  // URL: http://localhost:7000/owner/listall
  @UseGuards(JwtRolesGuard)
  @Roles(Role.ADMIN)
  @Get('listall')
  getAllOwner() {
    return this.ownerService.getAllOwner();
  }

  // URL: http://localhost:7000/owner/me
  // The logged-in owner's own profile (replaces searching /owner/listall)
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Get('me')
  getMe(@CurrentUser() user: JwtPayload) {
    return this.ownerService.getOwnerById(user.sub);
  }

  // URL: http://localhost:7000/owner/category-name
  @Get('category-name')
  getCategoryName(): Promise<CategoryEntity[]> {
    return this.ownerService.getCategoryName();
  }

  // URL: http://localhost:7000/owner/tools
  @Get('tools')
  getAllTools(): Promise<ToolEntity[]> {
    return this.ownerService.getAllTools();
  }

  // URL: http://localhost:7000/owner/tools/1
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Get('tools/:ownerid')
  getToolsByOwner(
    @Param('ownerid', ParseIntPipe) ownerid: number,
    @CurrentUser() user: JwtPayload,
  ) {
    assertSelf(ownerid, user);
    return this.ownerService.getToolsByOwner(ownerid);
  }

  // URL: http://localhost:7000/owner/deletetool/1
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Delete('deletetool/:id')
  deleteTool(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ownerService.deleteTool(id, user.sub);
  }

  // URL: http://localhost:7000/owner/createtool/1
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Post('createtool/:ownerid')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @UseInterceptors(ImageUpload('myfile'))
  createToolByOwner(
    @Param('ownerid', ParseIntPipe) ownerid: number,
    @Body() tooldata: ToolDTO,
    @UploadedFile() myfile: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ): Promise<ToolEntity | null> {
    assertSelf(ownerid, user);
    if (!myfile) {
      throw new BadRequestException('A tool image (myfile) is required');
    }

    return this.storage.withImage(myfile, AssetFolder.TOOL_IMAGE, (url) => {
      tooldata.tool_image = url!;
      return this.ownerService.createTool(ownerid, tooldata);
    });
  }

  // URL: http://localhost:7000/owner/updatetool/1
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Put('updatetool/:id')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @UseInterceptors(ImageUpload('myfile'))
  updateTool(
    @Param('id', ParseIntPipe) id: number,
    @Body() tooldata: UpdateToolDTO,
    @UploadedFile() myfile: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ): Promise<ToolEntity> {
    return this.storage.withImage(myfile, AssetFolder.TOOL_IMAGE, (url) => {
      if (url) tooldata.tool_image = url;
      return this.ownerService.updateTool(id, user.sub, tooldata);
    });
  }

  // URL: http://localhost:7000/owner/tool/1
  // One of the logged-in owner's tools, including pending and rejected ones
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Get('tool/:id')
  getOwnTool(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<ToolEntity> {
    return this.ownerService.getOwnTool(id, user.sub);
  }

  // URL: http://localhost:7000/owner/update/1
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Patch('update/:id')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  @UseInterceptors(ImageUpload('myfile'))
  updateOwner(
    @Param('id', ParseIntPipe) id: number,
    @Body() ownerData: UpdateOwnerDTO,
    @UploadedFile() myfile: Express.Multer.File,
    @CurrentUser() user: JwtPayload,
  ): Promise<object | null> {
    assertSelf(id, user);

    return this.storage.withImage(myfile, AssetFolder.OWNER_PROFILE, (url) => {
      if (url) ownerData.profile_image = url;
      return this.ownerService.updateOwner(id, ownerData);
    });
  }

  // URL: http://localhost:7000/owner/delete/5
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Delete('delete/:id')
  deleteOwner(
    @Param('id', ParseIntPipe) ownerid: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<void> {
    assertSelf(ownerid, user);
    return this.ownerService.deleteOwner(ownerid);
  }

  // OWNER ORDERS
  //URL: http://localhost:7000/owner/orders/:ownerid
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Get('orders/:ownerid')
  getOwnerOrders(
    @Param('ownerid', ParseIntPipe) ownerid: number,
    @CurrentUser() user: JwtPayload,
  ) {
    assertSelf(ownerid, user);
    return this.ownerService.getOwnerOrders(ownerid);
  }

  // APPROVE ORDER
  //URL: http://localhost:7000/owner/orders/:orderid/approve
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Put('orders/:orderid/approve')
  approveOrder(
    @Param('orderid', ParseIntPipe) orderid: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ownerService.approveOrder(orderid, user.sub);
  }

  // REJECT ORDER
  //URL: http://localhost:7000/owner/orders/:orderid/reject
  @UseGuards(JwtRolesGuard)
  @Roles(Role.OWNER)
  @Patch('orders/:orderid/reject')
  rejectOrder(
    @Param('orderid', ParseIntPipe) orderid: number,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ownerService.rejectOrder(orderid, user.sub);
  }
}
