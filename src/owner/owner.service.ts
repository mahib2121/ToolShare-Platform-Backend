import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';

import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { OwnerEntity } from './entity/owner.entity';
import { OwnerDTO } from './dto/owner.dto';

import { CategoryEntity } from './entity/category.entity';
import { ToolEntity } from './entity/tool.entity';
import { ToolDTO, UpdateToolDTO } from './dto/tool.dto';

import { OrderList, OrderStatus } from '../renter/entity/orderlist.entity';

import { MailerService } from '@nestjs-modules/mailer';
import { UpdateOwnerDTO } from './dto/update-owner.dto';
import { StorageService } from '../storage/storage.service';
import { BookingService } from '../booking/booking.service';

@Injectable()
export class OwnerService {
  constructor(
    @InjectRepository(OwnerEntity)
    private ownerRepo: Repository<OwnerEntity>,

    @InjectRepository(CategoryEntity)
    private categoryRepo: Repository<CategoryEntity>,

    @InjectRepository(ToolEntity)
    private toolRepo: Repository<ToolEntity>,

    @InjectRepository(OrderList)
    private orderRepo: Repository<OrderList>,

    private readonly mailerService: MailerService,
    private readonly storage: StorageService,
    private readonly booking: BookingService,
    private readonly dataSource: DataSource,
  ) {}

  // OWNER METHODS
  getAllOwner(): Promise<OwnerEntity[]> {
    return this.ownerRepo.find();
  }

  async createOwner(data: OwnerDTO): Promise<OwnerEntity> {
    // create() gives an entity instance, so @Exclude hides the password
    const owner = await this.ownerRepo.save(this.ownerRepo.create(data));

    await this.mailerService.sendMail({
      to: owner.email,
      subject: 'Welcome to Tool Sharing Platform',

      text: `Hello ${owner.name}, Welcome to Tool Sharing Platform. Your account has been created successfully. Thank you.`,
    });

    return owner;
  }

  async getOwnerById(id: number): Promise<OwnerEntity> {
    const owner = await this.ownerRepo.findOneBy({ id });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    return owner;
  }

  // For login only: password is select: false everywhere else
  async findByEmailWithPassword(email: string): Promise<OwnerEntity | null> {
    return this.ownerRepo
      .createQueryBuilder('owner')
      .addSelect('owner.password')
      .where('owner.email = :email', { email })
      .getOne();
  }

  async getCategoryName() {
    return this.categoryRepo.find({
      select: {
        id: true,
        name: true,
      },
    });
  }

  getAllTools(): Promise<ToolEntity[]> {
    return this.toolRepo.find();
  }

  async getToolsByOwner(ownerid: number): Promise<ToolEntity[]> {
    const owner = await this.ownerRepo.findOneBy({
      id: ownerid,
    });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    return this.toolRepo.find({
      where: {
        owner: {
          id: ownerid,
        },
      },
      relations: {
        category: true,
        owner: true,
      },
    });
  }

  async createTool(ownerid: number, tooldata: ToolDTO): Promise<ToolEntity> {
    const owner = await this.ownerRepo.findOneBy({
      id: ownerid,
    });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    const category = await this.categoryRepo.findOneBy({
      id: tooldata.category_id,
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return this.toolRepo.save({
      ...tooldata,
      owner,
      category,
    });
  }

  // Loads a tool with its category and owner, and checks the owner
  private async findOwnTool(
    id: number,
    ownerId: number,
    action: string,
  ): Promise<ToolEntity> {
    const tool = await this.toolRepo.findOne({
      where: { id },
      relations: {
        category: true,
        owner: true,
      },
    });

    if (!tool) {
      throw new NotFoundException('Tool not found');
    }

    if (tool.owner?.id !== ownerId) {
      throw new ForbiddenException(`You can only ${action} your own tools`);
    }

    return tool;
  }

  // One of the owner's own tools, whatever its status
  getOwnTool(id: number, ownerId: number): Promise<ToolEntity> {
    return this.findOwnTool(id, ownerId, 'view');
  }

  async updateTool(
    id: number,
    ownerId: number,
    input: UpdateToolDTO,
  ): Promise<ToolEntity> {
    const tool = await this.findOwnTool(id, ownerId, 'edit');

    // Fields the client left out are undefined; drop them so they
    // don't overwrite the stored values.
    const tooldata = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined),
    ) as UpdateToolDTO;

    let category = tool.category;

    if (tooldata.category_id) {
      const newCategory = await this.categoryRepo.findOneBy({
        id: tooldata.category_id,
      });

      if (!newCategory) {
        throw new NotFoundException('Category not found');
      }

      category = newCategory;
    }

    const oldImage = tool.tool_image;

    const saved = await this.toolRepo.save({
      ...tool,
      ...tooldata,
      category,
    });

    if (tooldata.tool_image && tooldata.tool_image !== oldImage) {
      await this.storage.remove(oldImage);
    }

    return saved;
  }

  async updateOwner(
    id: number,
    ownerData: UpdateOwnerDTO,
  ): Promise<OwnerEntity | null> {
    const owner = await this.ownerRepo.findOneBy({ id });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    if (ownerData.password) {
      ownerData.password = await bcrypt.hash(ownerData.password, 10);
    }

    await this.ownerRepo.update(id, ownerData);

    if (
      ownerData.profile_image &&
      ownerData.profile_image !== owner.profile_image
    ) {
      await this.storage.remove(owner.profile_image);
    }

    return this.ownerRepo.findOneBy({ id });
  }

  async deleteOwner(ownerid: number): Promise<void> {
    const owner = await this.ownerRepo.findOneBy({ id: ownerid });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    await this.ownerRepo.delete(ownerid);
    await this.storage.remove(owner.profile_image);
  }

  // ORDER MANAGEMENT
  // GET OWNER'S ORDERS
  async getOwnerOrders(ownerId: number) {
    // ------------------------------------------
    // Check owner
    // ------------------------------------------

    const owner = await this.ownerRepo.findOneBy({
      id: ownerId,
    });

    if (!owner) {
      throw new NotFoundException('Owner not found');
    }

    // Get orders containing owner's tools
    const orders = await this.orderRepo
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.renter', 'renter')
      .leftJoinAndSelect('order.tools', 'tool')
      .leftJoinAndSelect('tool.owner', 'owner')
      .where('owner.id = :ownerId', {
        ownerId,
      })
      .orderBy('order.created_at', 'DESC')
      .getMany();

    return orders;
  }

  // Loads a pending order and checks every tool in it belongs to this owner
  private async findPendingOrderForOwner(
    orderId: number,
    ownerId: number,
    manager: EntityManager = this.orderRepo.manager,
  ) {
    const order = await manager
      .getRepository(OrderList)
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.tools', 'tool')
      .leftJoinAndSelect('tool.owner', 'owner')
      .where('order.id = :orderId', {
        orderId,
      })
      .getOne();

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // Make sure order has tools
    if (!order.tools || order.tools.length === 0) {
      throw new ConflictException('This order has no tools');
    }

    if (order.tools.some((tool) => tool.owner?.id !== ownerId)) {
      throw new ForbiddenException(
        'You can only manage orders for your own tools',
      );
    }

    // Check status
    if (order.status !== OrderStatus.PENDING) {
      throw new ConflictException(
        `Order cannot be changed because its current status is ${order.status}`,
      );
    }

    return order;
  }

  // APPROVE ORDER
  // Runs in a transaction with the order's tool rows locked, so two
  // approvals for the same tool can't both pass the overlap check.
  async approveOrder(orderId: number, ownerId: number) {
    return this.dataSource.transaction(async (manager) => {
      const order = await this.findPendingOrderForOwner(
        orderId,
        ownerId,
        manager,
      );
      const toolIds = order.tools.map((tool) => tool.id);

      await manager
        .getRepository(ToolEntity)
        .createQueryBuilder('tool')
        .setLock('pessimistic_write')
        .whereInIds(toolIds)
        .getMany();

      const blocking = await this.booking.findBlockingOrders(
        toolIds,
        order.start_date,
        order.end_date,
        order.id,
        manager,
      );

      if (blocking.length) {
        throw new ConflictException(
          'One or more tools are already booked for these dates',
        );
      }

      order.status = OrderStatus.APPROVED;
      order.payment_due_at = this.booking.paymentDeadline();

      await manager.update(OrderList, order.id, {
        status: order.status,
        payment_due_at: order.payment_due_at,
      });

      // Other requests for the same tools and days can no longer happen
      await this.booking.rejectOverlappingPending(
        manager,
        toolIds,
        order.start_date,
        order.end_date,
        order.id,
      );

      return order;
    });
  }

  // REJECT ORDER
  async rejectOrder(orderId: number, ownerId: number) {
    const order = await this.findPendingOrderForOwner(orderId, ownerId);
    order.status = OrderStatus.REJECTED;
    return this.orderRepo.save(order);
  }

  async deleteTool(toolId: number, ownerId: number): Promise<void> {
    const tool = await this.toolRepo.findOne({
      where: { id: toolId },
      relations: { owner: true },
    });

    if (!tool) {
      throw new NotFoundException('Tool not found');
    }

    if (tool.owner?.id !== ownerId) {
      throw new ForbiddenException('You can only delete your own tools');
    }

    const image = tool.tool_image;

    await this.toolRepo.delete(toolId);
    await this.storage.remove(image);
  }
}
