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
  BulkCreateStaffDto,
  CreateProductDto,
  CreateStaffDto,
  ManagerInventoryQueryDto,
  ManagerReportPeriod,
  ManagerReportQueryDto,
  ManagerStaffQueryDto,
  ManagerTopProductsQueryDto,
  ManagerTransactionsQueryDto,
  PaginationDto,
  RefundSaleDto,
  UpdateProductDto,
  UpdateStaffDto,
  ManagerDashboardResponseDto,
  FinancialOverviewResponseDto,
  ManagerStaffListResponseDto,
  ManagerStaffDetailResponseDto,
  AssignableStaffRolesResponseDto,
  StaffCreatedResponseDto,
  InventorySummaryResponseDto,
  InventoryProductsResponseDto,
  InventoryProductDetailResponseDto,
  StockAdjustPreviewResponseDto,
  TopProductsListResponseDto,
  TransactionsListResponseDto,
  TransactionReceiptResponseDto,
  ClockStatusResponseDto,
} from '@app/dto';
import { ManagerService } from './manager.service';

@ApiBearerAuth('access-token')
@ApiTags('Manager')
@Roles(UserRole.MANAGER)
@Controller('manager')
export class ManagerController {
  constructor(private readonly manager: ManagerService) {}

  // ─── Dashboard (Onboarding home) ─────────────────────────────────────────

  @Get('cashier/sales-performance')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Cashier sales performance for manager' })
  @ApiQuery({ name: 'cashierId', type: String, required: true })
  @ApiQuery({ name: 'period', enum: ManagerReportPeriod, required: false })
  cashierSalesPerformance(
    @CurrentUser() user: AuthUser,
    @Query('cashierId') cashierId: string,
    @Query('period') period?: string,
  ) {
    return this.manager.getCashierSalesPerformance(user, cashierId, period);
  }

  @Get('inventory/adjustments')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Recent stock adjustment history' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'limit', required: false, type: Number })
  @ApiQuery({ name: 'productId', required: false, type: String })
  @ApiQuery({
    name: 'status',
    required: false,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
  })
  managerAdjustments(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto & { productId?: string; status?: string },
  ) {
    return this.manager.listAdjustments(
      user,
      query.productId,
      query.status,
      query,
    );
  }

  @Get('inventory/adjustments/pending')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Check whether the store has any pending inventory adjustment',
  })
  managerHasPendingAdjustment(@CurrentUser() user: AuthUser) {
    return this.manager.hasPendingAdjustment(user);
  }

  @Get('inventory/adjustments/:id')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Fetch a single inventory adjustment by id' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  managerAdjustmentById(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.manager.getAdjustmentById(user, id);
  }

  @Post('inventory/adjustments/:id/approve')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Approve a pending inventory adjustment' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  approveAdjustment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustmentActionDto,
  ) {
    return this.manager.approveAdjustment(user, id, dto);
  }

  @Post('inventory/adjustments/:id/reject')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Reject a pending inventory adjustment' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  rejectAdjustment(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustmentActionDto,
  ) {
    return this.manager.rejectAdjustment(user, id, dto);
  }

  @Get('dashboard')
  @ApiOperation({
    summary: 'Manager home dashboard',
    description:
      'Store header, online status, today KPIs (sales, orders, products, staff), weekly sales chart, top products, and recent transactions.',
  })
  @ApiOkResponse({ type: ManagerDashboardResponseDto })
  @ApiQuery({ name: 'period', enum: ManagerReportPeriod, required: false })
  dashboard(
    @CurrentUser() user: AuthUser,
    @Query('period', new ParseEnumPipe(ManagerReportPeriod, { optional: true }))
    period?: ManagerReportPeriod,
  ) {
    return this.manager.getDashboard(user, period ?? ManagerReportPeriod.ALL);
  }

  @Post('clock-in')
  @ApiOperation({ summary: 'Clock in — set manager online' })
  @ApiOkResponse({ type: ClockStatusResponseDto })
  clockIn(@CurrentUser() user: AuthUser) {
    return this.manager.clockIn(user);
  }

  @Post('clock-out')
  @ApiOperation({ summary: 'Clock out — set manager offline' })
  @ApiOkResponse({ type: ClockStatusResponseDto })
  clockOut(@CurrentUser() user: AuthUser) {
    return this.manager.clockOut(user);
  }

  // ─── Reports ───────────────────────────────────────────────────────────────

  @Get('reports/overview')
  @ApiOperation({
    summary: 'Financial reports overview',
    description:
      'Revenue, transactions, items sold, average order value (with % change), sales trend chart, top products, payment method breakdown, and recent transactions. Filter: today | weekly | monthly.',
  })
  @ApiOkResponse({ type: FinancialOverviewResponseDto })
  reportsOverview(
    @CurrentUser() user: AuthUser,
    @Query() query: ManagerReportQueryDto,
  ) {
    return this.manager.getFinancialOverview(user, query);
  }

  @Get('reports/chart')
  @ApiOperation({ summary: 'Sales trend chart only' })
  @ApiQuery({ name: 'period', enum: ManagerReportPeriod, required: false })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Sales chart',
        data: {
          period: 'weekly',
          points: [
            { label: 'MON', value: 1254000 },
            { label: 'TUE', value: 980000 },
          ],
        },
      },
    },
  })
  chart(
    @CurrentUser() user: AuthUser,
    @Query('period', new ParseEnumPipe(ManagerReportPeriod, { optional: true }))
    period?: ManagerReportPeriod,
  ) {
    return this.manager.salesChart(user, period ?? ManagerReportPeriod.WEEKLY);
  }

  @Get('reports/top-products')
  @ApiOperation({
    summary: 'Top performing products',
    description: 'Used on dashboard preview and “See all” top products screen.',
  })
  @ApiOkResponse({ type: TopProductsListResponseDto })
  topProducts(
    @CurrentUser() user: AuthUser,
    @Query() query: ManagerTopProductsQueryDto,
  ) {
    return this.manager.topProducts(user, query);
  }

  @Get('reports/daily')
  @ApiOperation({ summary: 'Daily sales summary (legacy)' })
  dailyReport(@CurrentUser() user: AuthUser, @Query('date') date?: string) {
    return this.manager.dailyReport(user, date);
  }

  // ─── Transactions ──────────────────────────────────────────────────────────

  @Get('transactions')
  @ApiOperation({
    summary: 'Recent transactions list',
    description:
      'Receipt number, total, item count, cashier name, and time. Matches “Transactions” section on reports.',
  })
  @ApiOkResponse({ type: TransactionsListResponseDto })
  transactions(
    @CurrentUser() user: AuthUser,
    @Query() query: ManagerTransactionsQueryDto,
  ) {
    return this.manager.listTransactions(user, query);
  }

  @Get('transactions/:id')
  @ApiOperation({
    summary: 'Transaction receipt detail',
    description: 'Line items, subtotal, tax, discount, and payment method.',
  })
  @ApiOkResponse({ type: TransactionReceiptResponseDto })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  transactionDetail(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.manager.getTransaction(user, id);
  }

  @Post('transactions/:id/refund')
  @ApiOperation({ summary: 'Full or partial refund for a transaction' })
  refundTransaction(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RefundSaleDto,
  ) {
    return this.manager.refundTransaction(user, id, dto);
  }

  // ─── Staff ─────────────────────────────────────────────────────────────────

  @Get('staff/roles')
  @ApiOperation({
    summary: 'Roles a manager can assign',
    description: 'Cashier, inventory manager, or accountant.',
  })
  @ApiOkResponse({ type: AssignableStaffRolesResponseDto })
  staffRoles() {
    return this.manager.getAssignableStaffRoles();
  }

  @Get('staff/counts')
  @ApiOperation({ summary: 'Staff overview counts (total, active, inactive)' })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Staff counts',
        data: {
          total: 12,
          active: 10,
          inactive: 2,
          cashiers: 6,
          inventoryManagers: 2,
          accountants: 2,
        },
      },
    },
  })
  staffCounts(@CurrentUser() user: AuthUser) {
    return this.manager.staffCounts(user);
  }

  @Get('staff')
  @ApiOperation({
    summary: 'Staff list with overview counts',
    description:
      'Search by name/username, filter by role or active status. Includes today sales total per cashier.',
  })
  @ApiOkResponse({ type: ManagerStaffListResponseDto })
  staff(@CurrentUser() user: AuthUser, @Query() query: ManagerStaffQueryDto) {
    return this.manager.listStaffWithSales(user, query);
  }

  @Get('staff/:id')
  @ApiOperation({ summary: 'Staff member profile' })
  @ApiOkResponse({ type: ManagerStaffDetailResponseDto })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  staffDetail(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.manager.getStaff(user, id);
  }

  @Post('staff')
  @ApiOperation({
    summary: 'Add staff member',
    description:
      'Create cashier, inventory manager, or accountant. Username auto-generated if omitted.',
  })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  createStaff(@CurrentUser() user: AuthUser, @Body() dto: CreateStaffDto) {
    return this.manager.createStaff(user, dto);
  }

  @Post('staff/bulk')
  @ApiOperation({
    summary: 'Bulk-add staff to this store',
    description:
      'Managers can add cashiers, inventory managers, and accountants in one request. Each member follows the same requirements as POST /manager/staff.',
  })
  @ApiCreatedResponse({ description: 'Staff members added' })
  createStaffTeam(
    @CurrentUser() user: AuthUser,
    @Body() dto: BulkCreateStaffDto,
  ) {
    return this.manager.createStaffTeam(user, dto);
  }

  @Patch('staff/:id')
  @ApiOperation({ summary: 'Update staff member (name, contact, PIN, active)' })
  @ApiOkResponse({ type: ManagerStaffDetailResponseDto })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  updateStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
  ) {
    return this.manager.updateStaff(user, id, dto);
  }

  @Delete('staff/:id')
  @ApiOperation({ summary: 'Deactivate staff member' })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  deactivateStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.manager.deactivateStaff(user, id);
  }

  // ─── Inventory ─────────────────────────────────────────────────────────────

  @Get('inventory/summary')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    description:
      'Total products, in stock, low stock, and out of stock counts.',
  })
  @ApiOkResponse({ type: InventorySummaryResponseDto })
  inventorySummary(@CurrentUser() user: AuthUser) {
    return this.manager.inventorySummary(user);
  }

  @Get('inventory/products')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Product list for inventory screen',
    description:
      'Optional search by name or barcode. Returns stock status per row.',
  })
  @ApiOkResponse({ type: InventoryProductsResponseDto })
  inventoryProducts(
    @CurrentUser() user: AuthUser,
    @Query() query: ManagerInventoryQueryDto,
  ) {
    return this.manager.listInventoryProducts(user, query);
  }

  @Get('inventory/products/barcode/:barcode')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Lookup product by barcode',
    description: 'Fast single-product lookup for barcode scanning.',
  })
  @ApiParam({ name: 'barcode', example: '1234567890123' })
  @ApiOkResponse({ type: InventoryProductDetailResponseDto })
  getProductByBarcode(
    @CurrentUser() user: AuthUser,
    @Param('barcode') barcode: string,
  ) {
    return this.manager.getProductByBarcode(user, barcode);
  }

  @Get('inventory/products/:id')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({ summary: 'Product detail for edit screen' })
  @ApiOkResponse({ type: InventoryProductDetailResponseDto })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  getProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.manager.getProduct(user, id);
  }

  @Post('inventory/products')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiOperation({
    summary: 'Add product',
    description:
      'Name, barcode, cost/selling price, initial quantity, optional photo.',
  })
  @ApiCreatedResponse({ type: InventoryProductDetailResponseDto })
  addProduct(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.manager.addProduct(user, dto, images?.[0]);
  }

  @Patch('inventory/products/:id')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiOperation({ summary: 'Edit product (name, barcode, prices, photo)' })
  @ApiOkResponse({ type: InventoryProductDetailResponseDto })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  updateProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.manager.updateProduct(user, id, dto, images?.[0]);
  }

  @Delete('inventory/products/:id')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Archive product (soft delete)',
    description:
      'Sets active=false. Product is hidden from inventory but preserved for historical sales data.',
  })
  @ApiOkResponse({
    schema: { example: { message: 'Product archived' } },
  })
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  deleteProduct(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.manager.deleteProduct(user, id);
  }

  @Get('inventory/adjustment-reasons')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Get inventory adjustment reasons (ADD and REMOVE)',
  })
  adjustmentReasons() {
    return this.manager.getAdjustmentReasons();
  }

  @Get('inventory/products/:id/adjust-preview')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Preview stock adjustment',
    description:
      'Shows current stock and computed new stock before confirming. ' +
      'For SET type, pass the target absolute quantity in the quantity param.',
  })
  @ApiOkResponse({ type: StockAdjustPreviewResponseDto })
  @ApiQuery({
    name: 'type',
    enum: InventoryAdjustmentType,
    description: 'ADD, REMOVE, or SET (for physical count)',
  })
  @ApiQuery({
    name: 'quantity',
    type: Number,
    example: 10,
    description:
      'For ADD/REMOVE: delta. For SET: the new absolute stock count.',
  })
  adjustPreview(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('type', new ParseEnumPipe(InventoryAdjustmentType))
    type: InventoryAdjustmentType,
    @Query('quantity', ParseIntPipe) quantity: number,
  ) {
    return this.manager.previewAdjustStock(user, id, type, quantity);
  }

  @Post('inventory/adjust')
  @Roles(UserRole.MANAGER, UserRole.STORE_OWNER)
  @ApiOperation({
    summary: 'Confirm stock adjustment',
    description:
      'Types: ADD (increase), REMOVE (decrease), SET (absolute count after physical inventory). ' +
      'ADD reasons: RESTOCK, RETURN. REMOVE reasons: DAMAGED, EXPIRED, LOST. ' +
      'SET reasons: PHYSICAL_COUNT, MANUAL_CORRECTION. ' +
      'For SET, use newQuantity instead of quantity.',
  })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Stock adjusted',
        data: {
          id: 1,
          type: 'SET',
          quantity: 5,
          reason: 'PHYSICAL_COUNT',
          previousQuantity: 45,
          newQuantity: 50,
        },
      },
    },
  })
  adjustStock(@CurrentUser() user: AuthUser, @Body() dto: AdjustStockDto) {
    return this.manager.adjustStock(user, dto);
  }
}
