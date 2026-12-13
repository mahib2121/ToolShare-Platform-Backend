import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';

import { AdminAuthService } from './admin.auth.service';

import { CreateAdminDto, LoginAdminDto } from '../dto/admin.dto';
import { ImageUpload } from '../../storage/image-upload';
import { StorageService } from '../../storage/storage.service';
import { AssetFolder } from '../../storage/asset-folder';
import { JwtRolesGuard } from '../../auth/jwt-roles.guard';
import { Roles } from '../../auth/roles.decorator';
import { Role } from '../../auth/role.enum';

@Controller('admin/auth')
@UsePipes(new ValidationPipe({ whitelist: true }))
export class AdminAuthController {
  constructor(
    private readonly adminAuthService: AdminAuthService,
    private readonly storage: StorageService,
  ) {}

  // URL: http://localhost:7000/admin/auth/create
  // Only a logged-in admin can create another admin.
  // For the very first admin, run: npm run seed:admin
  @Post('create')
  @UseGuards(JwtRolesGuard)
  @Roles(Role.ADMIN)
  @UseInterceptors(ImageUpload('myfile'))
  async createAdmin(
    @Body() createAdminDto: CreateAdminDto,
    @UploadedFile() myfile: Express.Multer.File,
  ) {
    return this.storage.withImage(myfile, AssetFolder.ADMIN_PROFILE, (url) => {
      createAdminDto.profile_image = url;
      return this.adminAuthService.createAdmin(createAdminDto);
    });
  }

  // URL: http://localhost:7000/admin/auth/login
  @HttpCode(HttpStatus.OK)
  @Post('login')
  async login(@Body() loginAdminDto: LoginAdminDto) {
    return this.adminAuthService.login(loginAdminDto);
  }
}
