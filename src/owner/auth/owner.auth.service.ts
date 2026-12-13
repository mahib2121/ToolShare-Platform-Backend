import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { OwnerService } from '../owner.service';
import { OwnerDTO, loginDTO } from '../dto/owner.dto';
import { JwtPayload } from '../../auth/jwt-payload';
import { Role } from '../../auth/role.enum';

@Injectable()
export class OwnerAuthService {
  constructor(
    private ownerService: OwnerService,
    private jwtService: JwtService,
  ) {}

  async signUp(myobj: OwnerDTO) {
    return await this.ownerService.createOwner(myobj);
  }

  async signIn(logindata: loginDTO) {
    const user = await this.ownerService.findByEmailWithPassword(
      logindata.email,
    );

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isMatch = await bcrypt.compare(logindata.password, user.password);

    if (!isMatch) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Only identity claims go in the token, never the password
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: Role.OWNER,
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      owner: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: Role.OWNER,
      },
    };
  }
}
