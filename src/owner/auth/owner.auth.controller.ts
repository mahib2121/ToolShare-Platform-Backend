import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UsePipes,
  UseInterceptors,
  UploadedFile,
  ValidationPipe,
} from '@nestjs/common';
import { ImageUpload } from '../../storage/image-upload';
import { StorageService } from '../../storage/storage.service';
import { AssetFolder } from '../../storage/asset-folder';
import * as bcrypt from 'bcrypt';
import { OwnerAuthService } from './owner.auth.service';
import { loginDTO, OwnerDTO } from '../dto/owner.dto';
import { OwnerEntity } from '../entity/owner.entity';

@Controller('owner-auth')
export class OwnerAuthController {
  constructor(
    private ownerAuthService: OwnerAuthService,
    private readonly storage: StorageService,
  ) {}

  // URL: http://localhost:7000/owner-auth/register
  @Post('register')
  @UseInterceptors(ImageUpload('myfile'))
  // whitelist drops unknown fields such as id or role
  @UsePipes(new ValidationPipe({ whitelist: true }))
  async addOwner(
    @Body() myobj: OwnerDTO,
    @UploadedFile() myfile: Express.Multer.File,
  ): Promise<OwnerEntity> {
    if (!myfile) {
      throw new BadRequestException('A profile image (myfile) is required');
    }

    myobj.password = await bcrypt.hash(myobj.password, 10);

    return this.storage.withImage(myfile, AssetFolder.OWNER_PROFILE, (url) => {
      myobj.profile_image = url!;
      return this.ownerAuthService.signUp(myobj);
    });
  }

  @Post('login')
  signIn(@Body() logindata: loginDTO) {
    return this.ownerAuthService.signIn(logindata);
  }
}
