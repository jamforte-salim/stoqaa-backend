import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
  BadRequestException,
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
  AdjustmentActionDto,
  CreateProductDto,
  InventoryManagerProductQueryDto,
  RequestAdjustmentCodeDto,
  UpdateProductDto,
  InventoryManagerDashboardResponseDto,
  InvManagerProductsResponseDto,
  InvManagerProductDetailResponseDto,
  AdjustmentReasonsResponseDto,
  InvManagerStockAdjustPreviewResponseDto,
  InvManagerStockAdjustedResponseDto,
  InvManagerClockStatusResponseDto,
  PaginationDto,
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
  listLowStock(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.inv.listLowStock(user, query);
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Product detail for edit screen' })
  @ApiOkResponse({ type: InvManagerProductDetailResponseDto })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  getProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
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
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.inv.updateProduct(user, id, dto, images?.[0]);
  }

  @Delete('products/:id')
  @ApiOperation({ summary: 'Deactivate product (soft delete)' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  deactivateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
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
    @Param('id', ParseUUIDPipe) id: string,
    @Query('type', new ParseEnumPipe(InventoryAdjustmentType))
    type: InventoryAdjustmentType,
    @Query('quantity', ParseIntPipe) quantity: number,
  ) {
    return this.inv.previewAdjust(user, id, type, quantity);
  }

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
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Confirm stock adjustment with verification code',
    description:
      'Managers and store owners bypass the verification code and the adjustment is approved immediately. Inventory officers require a valid 6-digit code and the adjustment is created as PENDING pending manager approval.',
  })
  @ApiOkResponse({ type: InvManagerStockAdjustedResponseDto })
  adjustStock(@CurrentUser() user: AuthUser, @Body() dto: AdjustStockDto) {
    return this.inv.adjustStock(user, dto);
  }

  @Get('adjustments')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Recent stock adjustment history' })
  @ApiQuery({ name: 'productId', required: false, type: String })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    description: 'Filter adjustments by status.',
  })
  adjustments(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto & { productId?: string; status?: string },
  ) {
    return this.inv.listAdjustments(user, query.productId, query.status, query);
  }

  @Get('adjustments/:id')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Fetch a single inventory adjustment by id' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  adjustmentById(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.inv.getAdjustmentById(user, id);
  }

  @Post('adjustments/:id/approve')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Approve a pending inventory adjustment',
    description:
      'Only a manager or store owner can approve. Approving applies the stock change.',
  })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  approveAdjustment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustmentActionDto,
  ) {
    if (dto.action !== 'APPROVE') {
      throw new BadRequestException("Use the reject endpoint for 'REJECT'.");
    }
    return this.inv.approveRejectAdjustment(user, id, 'APPROVE');
  }

  @Post('adjustments/:id/reject')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Reject a pending inventory adjustment',
    description:
      'Only a manager or store owner can reject. Provide a rejection reason.',
  })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  rejectAdjustment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustmentActionDto,
  ) {
    if (dto.action !== 'REJECT') {
      throw new BadRequestException("Use the approve endpoint for 'APPROVE'.");
    }
    return this.inv.approveRejectAdjustment(
      user,
      id,
      'REJECT',
      dto.rejectionReason,
    );
  }

  @Get('adjustments/pending')
  @Roles(UserRole.INVENTORY_MANAGER, UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Check whether the store has any pending inventory adjustment',
  })
  hasPendingAdjustment(@CurrentUser() user: AuthUser) {
    return this.inv.hasPendingAdjustment(user);
  }
}
