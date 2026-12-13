import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  UploadedFile,
  UseInterceptors,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ImageUpload } from '../../storage/image-upload';
import { StorageService } from '../../storage/storage.service';
import { AssetFolder } from '../../storage/asset-folder';

import { CreateRenterDto, LoginDto } from '../dto/renter.dto';
import { RenterAuthService } from './renter.auth.service';

@Controller('renter-auth')
export class RenterAuthController {
  constructor(
    private readonly renterAuthService: RenterAuthService,
    private readonly storage: StorageService,
  ) {}

  // POST: /renter-auth/register
  @Post('register')
  @UseInterceptors(ImageUpload('profileImage'))
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async register(
    @Body() createRenterDto: CreateRenterDto,
    @UploadedFile() profileImage?: Express.Multer.File,
  ) {
    return this.storage.withImage(
      profileImage,
      AssetFolder.RENTER_PROFILE,
      (url) => {
        createRenterDto.profileImage = url;
        return this.renterAuthService.register(createRenterDto);
      },
    );
  }

  // POST: /renter-auth/login
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  )
  async login(@Body() loginDto: LoginDto) {
    return this.renterAuthService.login(loginDto);
  }
}
