import {
  IsEmail,
  IsNotEmpty,
  IsNumberString,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class OwnerDTO {
  @IsNotEmpty()
  @IsString()
  name!: string;

  @IsEmail()
  email!: string;

  @IsNotEmpty()
  @MinLength(6)
  password!: string;

  @IsNotEmpty()
  phone!: string;

  @IsNumberString()
  @Matches(/^\d{10}$/, {
    message: 'NID number must be exactly 10 digits',
  })
  nidNumber!: string;

  // Blob URL set by the server from the upload; clients can't send it.
  // `declare` keeps it off the DTO until the server sets it.
  declare profile_image?: string;
}

export class loginDTO {
  @IsEmail()
  email!: string;

  @IsNotEmpty()
  password!: string;
}
