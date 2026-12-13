import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';

import { AdminService } from './admin.service';
import { JwtRolesGuard } from '../auth/jwt-roles.guard';
import { Roles } from '../auth/roles.decorator';
import { Role } from '../auth/role.enum';

import { CategoryService } from './category.service';
import { CreateCategoryDto } from 'src/owner/dto/create-category.dto';
import { UpdateCategoryDto } from 'src/owner/dto/update-category.dto';
import { UpdateToolStatusDto } from './dto/update-tool-status.dto';

//import { CategoryEntity } from '../owner/entity/category.entity';
@Controller('admin')
@UseGuards(JwtRolesGuard)
@Roles(Role.ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly categoryService: CategoryService,
  ) {}


  // GET /admin/listall
  @Get('listall')
  getAllAdmin() {
    return this.adminService.getAllAdmin();
  }


  // CATEGORY
  // URL:  http://localhost:7000/admin/categories
  @Post('categories')
  createCategory(@Body() createCategoryDto: CreateCategoryDto) {
    return this.categoryService.create(createCategoryDto);
  }

  // URL: http://localhost:7000/admin/categories
  @Get('categories')
  getAllCategories() {
    return this.categoryService.findAll();
  }

  // URL: http://localhost:7000/admin/categories/1
  @Get('categories/:id')
  getCategory(@Param('id', ParseIntPipe) id: number) {
    return this.categoryService.findOne(id);
  }

  // URL: http://localhost:7000/admin/categories/1
  @Put('categories/:id')
  updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateCategoryDto: UpdateCategoryDto,
  ) {
    return this.categoryService.update(id, updateCategoryDto);
  }

  // URL: http://localhost:7000/admin/categories/1
  @Delete('categories/:id')
  deleteCategory(@Param('id', ParseIntPipe) id: number) {
    return this.categoryService.remove(id);
  }


  // TOOL MANAGEMENT
  @Patch('tools/:id/status')
  updateToolStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateToolStatusDto,
  ) {
    return this.adminService.updateToolStatus(id, dto);
  }
}
