import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
<<<<<<< HEAD
=======
  ParseUUIDPipe,
>>>>>>> feature-x
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { InventoryAdjustmentType, UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  AdjustStockDto,
  CreateProductDto,
  InventoryManagerProductQueryDto,
<<<<<<< HEAD
=======
  RequestAdjustmentCodeDto,
>>>>>>> feature-x
  UpdateProductDto,
  InventoryManagerDashboardResponseDto,
  InvManagerProductsResponseDto,
  InvManagerProductDetailResponseDto,
  AdjustmentReasonsResponseDto,
  InvManagerStockAdjustPreviewResponseDto,
  InvManagerStockAdjustedResponseDto,
  InvManagerClockStatusResponseDto,
} from '@app/dto';
import { InventoryManagerService } from './inventory-manager.service';

@ApiBearerAuth('access-token')
@ApiTags('Inventory Manager')
@Roles(UserRole.INVENTORY_MANAGER)
@Controller('inventory-manager')
export class InventoryManagerController {
  constructor(private readonly inv: InventoryManagerService) {}

  @Get('session')
  @ApiOperation({
    summary: 'Inventory dashboard / session',
    description:
      'Store header, inventory manager profile, and KPI cards (total products, in stock, low stock, out of stock, total units).',
  })
  @ApiOkResponse({ type: InventoryManagerDashboardResponseDto })
  session(@CurrentUser() user: AuthUser) {
    return this.inv.getSession(user);
  }

  @Post('clock-in')
  @ApiOperation({ summary: 'Clock in' })
  @ApiOkResponse({ type: InvManagerClockStatusResponseDto })
  clockIn(@CurrentUser() user: AuthUser) {
    return this.inv.clockIn(user);
  }

  @Post('clock-out')
  @ApiOperation({ summary: 'Clock out' })
  @ApiOkResponse({ type: InvManagerClockStatusResponseDto })
  clockOut(@CurrentUser() user: AuthUser) {
    return this.inv.clockOut(user);
  }

  @Get('products')
  @ApiOperation({
    summary: 'Search product list',
    description: 'Search by product name or barcode (SKU). Paginated.',
  })
  @ApiOkResponse({ type: InvManagerProductsResponseDto })
  products(
    @CurrentUser() user: AuthUser,
    @Query() query: InventoryManagerProductQueryDto,
  ) {
    return this.inv.listProducts(user, query);
  }

  @Get('products/barcode/:barcode')
  @ApiOperation({ summary: 'Look up product by scanned barcode' })
  @ApiOkResponse({ type: InvManagerProductDetailResponseDto })
  scanBarcode(
    @CurrentUser() user: AuthUser,
    @Param('barcode') barcode: string,
  ) {
    return this.inv.getByBarcode(user, barcode);
  }

  @Get('products/low-stock')
  @ApiOperation({ summary: 'Products at or below low-stock threshold' })
  listLowStock(
    @CurrentUser() user: AuthUser,
    @Query('limit') limit?: string,
  ) {
    return this.inv.listLowStock(user, limit ? Number(limit) : undefined);
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Product detail for edit screen' })
  @ApiOkResponse({ type: InvManagerProductDetailResponseDto })
<<<<<<< HEAD
  getProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  getProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.inv.getProduct(user, id);
  }

  @Post('products')
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiOperation({
    summary: 'Add product',
    description:
      'Photo, name, barcode, cost price, selling price, initial quantity.',
  })
  @ApiCreatedResponse({ type: InvManagerProductDetailResponseDto })
  addProduct(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.inv.addProduct(user, dto, images?.[0]);
  }

  @Patch('products/:id')
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiOperation({
    summary: 'Edit product',
    description: 'Update name, barcode, prices, or photo.',
  })
  @ApiOkResponse({ type: InvManagerProductDetailResponseDto })
<<<<<<< HEAD
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Body() dto: UpdateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.inv.updateProduct(user, id, dto, images?.[0]);
  }

  @Delete('products/:id')
  @ApiOperation({ summary: 'Deactivate product (soft delete)' })
<<<<<<< HEAD
  deactivateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  deactivateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.inv.deactivateProduct(user, id);
  }

  @Get('adjust/reasons')
  @ApiOperation({
    summary: 'Adjustment reason options for Add or Remove',
    description:
      'UI labels mapped to RESTOCK, RETURN, OTHER, EXPIRED (add) and DAMAGED, EXPIRED, LOST (remove).',
  })
  @ApiQuery({ name: 'type', enum: InventoryAdjustmentType })
  @ApiOkResponse({ type: AdjustmentReasonsResponseDto })
  adjustmentReasons(
    @Query('type', new ParseEnumPipe(InventoryAdjustmentType))
    type: InventoryAdjustmentType,
  ) {
    return this.inv.getAdjustmentReasons(type);
  }

  @Get('products/:id/adjust-preview')
  @ApiOperation({
    summary: 'Preview stock adjustment',
    description: 'Current stock and computed new stock before confirming.',
  })
  @ApiOkResponse({ type: InvManagerStockAdjustPreviewResponseDto })
  @ApiQuery({ name: 'type', enum: InventoryAdjustmentType })
  @ApiQuery({ name: 'quantity', type: Number, example: 10 })
  adjustPreview(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Query('type', new ParseEnumPipe(InventoryAdjustmentType))
    type: InventoryAdjustmentType,
    @Query('quantity', ParseIntPipe) quantity: number,
  ) {
    return this.inv.previewAdjust(user, id, type, quantity);
  }

<<<<<<< HEAD
  @Post('adjust')
  @ApiOperation({
    summary: 'Confirm stock adjustment',
    description:
      'Requires stock PIN (`pin` field). ADD or REMOVE with reason enum and optional note.',
=======
  @Post('adjustment-code')
  @ApiOperation({
    summary: 'Request inventory adjustment verification code',
    description:
      'Sends a 6-digit verification code to the inventory manager email to confirm a stock adjustment. The code is valid for 10 minutes.',
  })
  @ApiOkResponse({
    description: 'Code sent',
    schema: {
      example: {
        message: 'Verification code sent',
        data: {
          productId: '550e8400-e29b-41d4-a716-446655440000',
          productName: 'Rice 5kg',
          expiresAt: '2026-11-27T09:15:00Z',
          codeSentTo: 'manager@store.com',
        },
      },
    },
  })
  async requestAdjustmentCode(
    @CurrentUser() user: AuthUser,
    @Body() dto: RequestAdjustmentCodeDto,
  ) {
    return this.inv.requestAdjustmentCode(user, dto);
  }

  @Post('adjust')
  @ApiOperation({
    summary: 'Confirm stock adjustment with verification code',
    description:
      'Requires a valid 6-digit verification code obtained from POST /inventory-manager/adjustment-code. Records who performed the adjustment in the activity log.',
>>>>>>> feature-x
  })
  @ApiOkResponse({ type: InvManagerStockAdjustedResponseDto })
  adjustStock(@CurrentUser() user: AuthUser, @Body() dto: AdjustStockDto) {
    return this.inv.adjustStock(user, dto);
  }

  @Get('adjustments')
  @ApiOperation({ summary: 'Recent stock adjustment history' })
<<<<<<< HEAD
  @ApiQuery({ name: 'productId', required: false, type: Number })
  adjustments(
    @CurrentUser() user: AuthUser,
    @Query('productId', new ParseIntPipe({ optional: true }))
    productId?: number,
=======
  @ApiQuery({ name: 'productId', required: false, type: String })
  adjustments(
    @CurrentUser() user: AuthUser,
    @Query('productId') productId?: string,
>>>>>>> feature-x
  ) {
    return this.inv.listAdjustments(user, productId);
  }
}
