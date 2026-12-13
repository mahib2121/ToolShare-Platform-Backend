import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateRenterDto } from './dto/renter.dto';
import { Renter } from './entity/renter.entity';
import * as bcrypt from 'bcrypt';
import { StorageService } from '../storage/storage.service';

@Injectable()
export class RenterService {
  constructor(
    @InjectRepository(Renter)
    private readonly renterRepository: Repository<Renter>,
    private readonly storage: StorageService,
  ) {}

  // Get all renters
  async findAll(): Promise<Renter[]> {
    return await this.renterRepository.find();
  }

  // Get renter by ID
  async findOne(id: number): Promise<Renter | null> {
    return await this.renterRepository.findOne({
      where: { renterId: id },
    });
  }

  // Get renter by email (used later for login)
  async findByEmail(email: string): Promise<Renter | null> {
    return await this.renterRepository.findOne({
      where: { email },
    });
  }

  // Update renter
  async update(
    id: number,
    updateRenterDto: UpdateRenterDto,
  ): Promise<Renter | null> {
    const existing = await this.findOne(id);
    if (!existing) {
      throw new NotFoundException('Renter not found');
    }

    if (updateRenterDto.password) {
      updateRenterDto.password = await bcrypt.hash(
        updateRenterDto.password,
        10,
      );
    }

    await this.renterRepository.update({ renterId: id }, updateRenterDto);

    if (
      updateRenterDto.profileImage &&
      updateRenterDto.profileImage !== existing.profileImage
    ) {
      await this.storage.remove(existing.profileImage);
    }

    return this.findOne(id);
  }

  // Delete renter
  async remove(id: number): Promise<void> {
    const renter = await this.findOne(id);
    if (!renter) {
      throw new NotFoundException('Renter not found');
    }

    await this.renterRepository.delete(id);
    await this.storage.remove(renter.profileImage);
  }
}
