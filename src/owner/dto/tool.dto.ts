import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
} from 'class-validator';

export class ToolDTO {
  @IsNotEmpty()
  @IsString()
  tool_name!: string;

  @IsNotEmpty()
  @IsString()
  description!: string;

  @IsNotEmpty()
  @IsString()
  brand!: string;

  @IsNotEmpty()
  @IsString()
  condition!: string;

  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  rental_price_per_day!: number;

  @IsNotEmpty()
  @IsString()
  location!: string;

  @Type(() => Number)
  @IsInt()
  category_id!: number;

  // Blob URL set by the server from the upload; clients can't send it.
  // `declare` keeps it off the DTO until the server sets it.
  // Optional: a tool can be created without an image.
  declare tool_image?: string;
}

// PUT /owner/updatetool/:id: every field is optional, so an owner can
// change one thing without resending the rest.
export class UpdateToolDTO {
  @IsOptional()
  @IsNotEmpty()
  @IsString()
  tool_name?: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  description?: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  condition?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  rental_price_per_day?: number;

  @IsOptional()
  @IsNotEmpty()
  @IsString()
  location?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  category_id?: number;

  declare tool_image?: string;
}
