import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles, CurrentUser, AuthUser } from '@app/decorator';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from '@app/dto';
import { ProductsService } from './products.service';

@ApiBearerAuth('access-token')
@ApiTags('Products')
@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @ApiOperation({ summary: 'List products (paginated, searchable)' })
  list(@CurrentUser() user: AuthUser, @Query() q: ProductQueryDto) {
    return this.products.list(user, q);
  }

  @Get('barcode/:barcode')
  @ApiOperation({ summary: 'Look up a product by barcode (used during checkout scan)' })
  byBarcode(@CurrentUser() user: AuthUser, @Param('barcode') barcode: string) {
    return this.products.findByBarcode(user, barcode);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.products.findOne(user, id);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.INVENTORY_MANAGER)
  @Post()
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiConsumes('multipart/form-data')
  create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.products.create(user, dto, images?.[0]);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.INVENTORY_MANAGER)
  @Patch(':id')
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiConsumes('multipart/form-data')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.products.update(user, id, dto, images?.[0]);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.products.remove(user, id);
  }
}
