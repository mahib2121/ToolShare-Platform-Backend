import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ToolEntity, ToolStatus } from '../owner/entity/tool.entity';

// These endpoints need no login, so the owner is cut down to public
// fields: no email, phone or NID number.
const PUBLIC_TOOL_SELECT = {
  id: true,
  tool_name: true,
  description: true,
  brand: true,
  condition: true,
  rental_price_per_day: true,
  location: true,
  is_available: true,
  status: true,
  tool_image: true,
  category_id: true,
  created_at: true,
  updated_at: true,
  category: { id: true, name: true },
  owner: { id: true, name: true, profile_image: true },
} as const;

@Injectable()
export class ToolService {
  constructor(
    @InjectRepository(ToolEntity)
    private readonly toolRepo: Repository<ToolEntity>,
  ) {}

  async getPublicTools(): Promise<ToolEntity[]> {
    return this.toolRepo.find({
      select: PUBLIC_TOOL_SELECT,
      where: {
        status: ToolStatus.APPROVED,
      },
      relations: {
        category: true,
        owner: true,
      },
      order: {
        created_at: 'DESC',
      },
    });
  }

  async getPublicToolById(id: number): Promise<ToolEntity> {
    const tool = await this.toolRepo.findOne({
      select: PUBLIC_TOOL_SELECT,
      where: {
        id,
        status: ToolStatus.APPROVED,
      },
      relations: {
        category: true,
        owner: true,
      },
    });

    if (!tool) {
      throw new NotFoundException('Tool not found');
    }

    return tool;
  }
}
