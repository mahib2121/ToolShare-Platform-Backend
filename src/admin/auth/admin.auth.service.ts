import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { Admin } from '../entity/admin.entity';
import { LoginAdminDto, CreateAdminDto } from '../dto/admin.dto';
import { JwtPayload } from '../../auth/jwt-payload';
import { Role } from '../../auth/role.enum';

@Injectable()
export class AdminAuthService {
  constructor(
    @InjectRepository(Admin)
    private readonly adminRepository: Repository<Admin>,

    private readonly jwtService: JwtService,
  ) {}

  // ADMIN LOGIN
  async login(loginAdminDto: LoginAdminDto) {
    const { email, password } = loginAdminDto;

    // Find admin by email
    // password is select: false, so ask for it explicitly
    const admin = await this.adminRepository
      .createQueryBuilder('admin')
      .addSelect('admin.password')
      .where('admin.email = :email', { email })
      .getOne();

    // Admin not found
    if (!admin || !admin.password) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Verify password using bcrypt
    const isPasswordValid = await bcrypt.compare(
      String(password),
      admin.password,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // JWT payload
    const payload: JwtPayload = {
      sub: admin.admin_id!,
      email: admin.email!,
      role: Role.ADMIN,
    };

    // Secret and expiration are configured
    const token = await this.jwtService.signAsync(payload);

    return {
      message: 'Login successful',

      access_token: token,

      admin: {
        id: admin.admin_id,
        full_name: admin.full_name,
        email: admin.email,
        role: admin.role,
      },
    };
  }

  // ADMIN CREATION
  async createAdmin(createAdminDto: CreateAdminDto) {
    const { full_name, email, password, phone, profile_image } =
      createAdminDto;

    // Check duplicate email
    const existingAdmin = await this.adminRepository.findOne({
      where: { email },
    });

    if (existingAdmin) {
      throw new ConflictException('Admin with this email already exists');
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create admin entity
    const admin = this.adminRepository.create({
      full_name,
      email,
      password: hashedPassword,
      phone,
      profile_image,
      role: 1, // admin; never taken from the request
    });

    // Save admin
    const savedAdmin = await this.adminRepository.save(admin);

    // Never return the password
    return {
      message: 'Admin created successfully',

      admin: {
        id: savedAdmin.admin_id,
        full_name: savedAdmin.full_name,
        email: savedAdmin.email,
        phone: savedAdmin.phone,
        role: savedAdmin.role,
      },
    };
  }
}
