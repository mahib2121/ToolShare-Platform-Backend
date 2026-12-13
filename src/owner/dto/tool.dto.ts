import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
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
  declare tool_image: string;
}
