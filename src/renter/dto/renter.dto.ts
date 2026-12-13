import {
  IsEmail,
  IsNotEmpty,
  IsNumberString,
  IsOptional,
  IsPhoneNumber,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateRenterDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  fullName: string;

  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password: string;

  @IsOptional()
  @IsPhoneNumber('BD')
  phone?: string;

  // Blob URL set by the server from the upload; clients can't send it.
  // `declare` keeps it off the DTO until the server sets it.
  declare profileImage?: string;

  @IsNotEmpty()
  @IsNumberString()
  nidNumber: string;
}

export class LoginDto {
  @IsEmail()
  email: string;

  @IsString()
  @IsNotEmpty()
  password: string;
}

export class UpdateRenterDto {
  @IsOptional()
  @IsString()
  @MaxLength(150)
  fullName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(255)
  password?: string;

  @IsOptional()
  @IsPhoneNumber('BD')
  phone?: string;

  // Blob URL set by the server from the upload; clients can't send it.
  // `declare` keeps it off the DTO until the server sets it.
  declare profileImage?: string;

  @IsOptional()
  @IsNumberString()
  nidNumber?: string;
}
