import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  CreateBusinessDto,
  CreateStaffDto,
  CreateStoreDto,
  CreateProductDto,
  UpdateProductDto,
  AdjustStockDto,
  ManagerInventoryQueryDto,
  CashierPerformanceQueryDto,
  VerifyStoreDto,
  PaginationDto,
  UpdateBusinessDto,
  UpdateStaffDto,
  UpdateStoreDto,
  StoreOwnerDashboardQueryDto,
  StoreOwnerOrdersQueryDto,
  StoreOwnerExpensesQueryDto,
  SetActiveStoreDto,
  UpdateOwnerProfileDto,
  UpdateOwnerNotificationsDto,
  UpdateSettingsDto,
  RefundSaleDto,
  OnboardingStatusResponseDto,
  StoreOwnerSessionResponseDto,
  StoreOwnerDashboardResponseDto,
  StoreOwnerOrdersListResponseDto,
  StoreOwnerExpensesListResponseDto,
  BusinessCreatedResponseDto,
  BusinessListResponseDto,
  BusinessDetailResponseDto,
  OrganizationIdPreviewResponseDto,
  StoreCreatedWithTeamResponseDto,
  StoreDetailResponseDto,
  StaffCreatedResponseDto,
  StaffListResponseDto,
  UsernamePreviewResponseDto,
  AssignableRolesResponseDto,
  AdjustmentReasonsResponseDto,
  ManagerStaffListResponseDto,
  InventorySummaryResponseDto,
  InventoryProductsResponseDto,
  InventoryProductDetailResponseDto,
  StockAdjustPreviewResponseDto,
  SubscriptionCurrentResponseDto,
  BillingHistoryQueryDto,
  BillingHistoryResponseDto,
} from '@app/dto';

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
  ApiBody,
  ApiCreatedResponse,
  ApiConsumes,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { InventoryAdjustmentType, UserRole } from '@prisma/client';

import { StoreOwnerService } from './store-owner.service';

@ApiBearerAuth('access-token')
@ApiTags('Store Owner')
@Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
@Controller('store-owner')
export class StoreOwnerController {
  constructor(private readonly owner: StoreOwnerService) {}

  // ─── Onboarding ────────────────────────────────────────────────────────────

  @Get('onboarding')
  @ApiOperation({
    summary: 'Onboarding progress',
    description:
      'After register → start free trial (subscribe) → create business (businessId) → create store (storeId) → add staff.',
  })
  @ApiOkResponse({ type: OnboardingStatusResponseDto })
  onboarding(@CurrentUser() user: AuthUser) {
    return this.owner.getOnboarding(user);
  }

  @Post('businesses')
  @ApiOperation({
    summary: 'Create business profile (step 3)',
    description:
      'Provide businessName and ownerName. Returns businessId. Each store location gets its own storeId when created.',
  })
  @ApiCreatedResponse({ type: BusinessCreatedResponseDto })
  createBusiness(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBusinessDto,
  ) {
    return this.owner.createBusiness(user, dto);
  }

  @Post('subscribe')
  @ApiOperation({
    summary: 'Start free trial (step 2)',
    description:
      'Start a 14-day free trial on the Pro plan. No payment required. Must be done after registration and before creating a business.',
  })
  @ApiOkResponse({
    description: 'Free trial started',
    schema: {
      example: {
        message: 'Free trial started (14 days). No payment required.',
      },
    },
  })
  async subscribe(@CurrentUser() user: AuthUser) {
    return this.owner.subscribe(user);
  }

  @Get('subscription')
  @ApiOperation({
    summary: 'Get current subscription with next billing date',
    description:
      "Returns the store owner's current subscription tier, billing cycle, status, current period, and the next billing date.",
  })
  @ApiOkResponse({ type: SubscriptionCurrentResponseDto })
  async currentSubscription(@CurrentUser() user: AuthUser) {
    return this.owner.getCurrentSubscription(user);
  }

  @Get('billing-history')
  @ApiOperation({
    summary: 'Billing history',
    description:
      "Returns paginated billing events (payments, renewals, failures) for the store owner's subscription.",
  })
  @ApiOkResponse({ type: BillingHistoryResponseDto })
  async billingHistory(
    @CurrentUser() user: AuthUser,
    @Query() query: BillingHistoryQueryDto,
  ) {
    return this.owner.getBillingHistory(user, query);
  }

  // ─── Session & dashboard ─────────────────────────────────────────────────

  @Get('session')
  @ApiOperation({
    summary: 'Owner session — all stores and staff counts',
  })
  @ApiOkResponse({ type: StoreOwnerSessionResponseDto })
  session(@CurrentUser() user: AuthUser) {
    return this.owner.getSession(user);
  }

  @Post('session/active-store')
  @ApiOperation({
    summary: 'Set active store for dashboard filters',
    description:
      'Pass storeId to focus one location, or omit/null for all stores. Returns fresh tokens scoped to that store when set.',
  })
  setActiveStore(
    @CurrentUser() user: AuthUser,
    @Body() dto: SetActiveStoreDto,
  ) {
    return this.owner.setActiveStore(user, dto);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Owner profile' })
  getProfile(@CurrentUser() user: AuthUser) {
    return this.owner.getProfile(user);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update owner profile' })
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateOwnerProfileDto,
  ) {
    return this.owner.updateProfile(user, dto);
  }

  @Get('stores/:storeId/notifications')
  @ApiOperation({ summary: 'Notification preferences' })
  getNotifications(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.owner.getNotifications(user, storeId);
  }

  @Patch('stores/:storeId/notifications')
  @ApiOperation({ summary: 'Update notification preferences' })
  updateNotifications(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: UpdateOwnerNotificationsDto,
  ) {
    return this.owner.updateNotifications(user, storeId, dto);
  }

  @Get('dashboard')
  @ApiOperation({
    summary: 'Organization-wide dashboard',
    description:
      'Revenue, orders, customers, products, sales chart, top products, recent transactions, per-store breakdown. Filter: today | weekly | monthly.',
  })
  @ApiOkResponse({ type: StoreOwnerDashboardResponseDto })
  dashboard(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.getDashboard(user, query);
  }

  @Get('stores/:storeId/dashboard')
  @ApiOperation({ summary: 'Single-store dashboard stats' })
  @ApiOkResponse({ type: StoreOwnerDashboardResponseDto })
  @ApiParam({
    name: 'storeId',
    example: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
  })
  storeDashboard(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.getDashboardForStore(user, storeId, query);
  }

  @Get('reports/overview')
  @ApiOperation({
    summary: 'Organization-wide report overview',
    description:
      'Revenue, transactions, items sold, average order value, expenses, net balance with change percentages.',
  })
  @ApiOkResponse({ type: StoreOwnerDashboardResponseDto })
  reportOverview(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.getReportOverview(user, query);
  }

  @Get('reports/chart')
  @ApiOperation({
    summary: 'Sales trend chart',
    description: 'Weekly sales trend chart data for the selected period.',
  })
  reportChart(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.getReportChart(user, query);
  }

  @Get('reports/top-products')
  @ApiOperation({
    summary: 'Top performing products',
    description: 'Top products by units sold for the selected period.',
  })
  @ApiOkResponse({ type: StoreOwnerDashboardResponseDto })
  reportTopProducts(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.getReportTopProducts(user, query);
  }

  @Get('cashier/sales-performance')
  @ApiOperation({
    summary: 'Cashier sales performance for owner',
    description:
      'Returns cashier sales chart, top items scanned, payment methods, and transactions for a period (7d | 30d | 90d). Requires storeId and cashierId query params.',
  })
  @ApiQuery({ name: 'storeId', required: false, type: String })
  @ApiQuery({ name: 'cashierId', required: false, type: String })
  @ApiQuery({ name: 'period', required: false, enum: ['7d', '30d', '90d'] })
  cashierSalesPerformance(
    @CurrentUser() user: AuthUser,
    @Query()
    query: CashierPerformanceQueryDto & {
      storeId?: string;
      cashierId?: string;
    },
  ) {
    return this.owner.getCashierSalesPerformance(
      user,
      query.storeId,
      query.cashierId,
      query.period,
    );
  }

  @Get('stores/:storeId/cashiers/:cashierId/performance')
  @ApiOperation({
    summary: 'Cashier sales performance for a store',
    description:
      'Returns cashier sales trend, top products scanned, payment method counts and totals, and paginated transactions.',
  })
  @ApiOkResponse({
    description: 'Cashier performance retrieved',
    schema: {
      example: {
        message: 'Cashier performance retrieved',
        data: {
          cashier: {
            id: '550e8400-e29b-41d4-a716-446655440000',
            name: 'Jane Cashier',
            username: 'jane.cashier',
          },
          store: {
            id: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
            storeId: 'TEST-9304',
            name: 'Test Store',
          },
          periodLabel: 'Dec 1 - Dec 2',
          salesChart: [
            { label: 'MON', value: 1254000 },
            { label: 'TUE', value: 982000 },
          ],
          topItemsScanned: [
            {
              product: {
                id: 'd6d5f73b-5a4f-4d61-9a7e-2c13bda235e4',
                name: 'Rice 5kg',
                barcode: '1234567890123',
                photoUrl: 'https://example.com/products/rice-5kg.jpg',
                sellingPrice: 12500,
                costPrice: 10000,
              },
              unitsScanned: 18,
              salesTotal: 225000,
            },
          ],
          paymentMethods: [
            { method: 'CASH', label: 'Cash', count: 12, total: 485000 },
            {
              method: 'CARD',
              label: 'Debit Card',
              count: 8,
              total: 310000,
            },
            {
              method: 'BANK_TRANSFER',
              label: 'Transfer',
              count: 4,
              total: 126000,
            },
          ],
          transactions: [
            {
              id: 'b6fc9138-8151-44bb-8c82-aa6db860a223',
              receiptNumber: 'RCP-00042',
              totalAmount: 12500,
              paymentMethod: 'CASH',
              status: 'COMPLETED',
              itemCount: 2,
              soldAt: '2026-12-02T10:15:00.000Z',
            },
          ],
        },
        metadata: {
          currentPage: 1,
          totalPage: 8,
          limit: 20,
          total: 146,
        },
      },
    },
  })
  cashierPerformance(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Param('cashierId', ParseUUIDPipe) cashierId: string,
    @Query() query: CashierPerformanceQueryDto,
  ) {
    return this.owner.getCashierPerformance(user, storeId, cashierId, query);
  }

  @Get('transactions')
  @ApiOperation({
    summary: 'Paginated transactions across owned stores',
    description:
      'Alias of orders. Filter by period, date range, business, store (storeId), status, or payment method. Supports search query (q).',
  })
  @ApiOkResponse({ type: StoreOwnerOrdersListResponseDto })
  listTransactions(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerOrdersQueryDto,
  ) {
    return this.owner.listOrders(user, query);
  }

  @Get('orders')
  @ApiOperation({
    summary: 'Paginated orders across owned stores',
    description:
      'Filter by period, date range, business, store (storeId), status, or payment method.',
  })
  @ApiOkResponse({ type: StoreOwnerOrdersListResponseDto })
  listOrders(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerOrdersQueryDto,
  ) {
    return this.owner.listOrders(user, query);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Order detail with line items' })
  @ApiParam({
    name: 'id',
    type: String,
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  getOrder(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.owner.getOrder(user, id);
  }

  @Post('orders/:id/refund')
  @ApiOperation({ summary: 'Full or partial refund for an owned-store order' })
  refundOrder(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RefundSaleDto,
  ) {
    return this.owner.refundOrder(user, id, dto);
  }

  @Get('reports/orders/export')
  @ApiOperation({ summary: 'Export orders as CSV' })
  exportOrders(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerOrdersQueryDto,
  ) {
    return this.owner.exportOrders(user, query);
  }

  @Get('reports/top-products/export')
  @ApiOperation({ summary: 'Export top products as CSV' })
  exportTopProducts(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.exportTopProducts(user, query);
  }

  @Get('expenses')
  @ApiOperation({
    summary: 'Paginated expenses across owned stores',
    description:
      'Read-only for owner; accountants record expenses at the store.',
  })
  @ApiOkResponse({ type: StoreOwnerExpensesListResponseDto })
  listExpenses(
    @CurrentUser() user: AuthUser,
    @Query() query: StoreOwnerExpensesQueryDto,
  ) {
    return this.owner.listExpenses(user, query);
  }

  // ─── Businesses ──────────────────────────────────────────────────────────

  @Get('businesses')
  @ApiOperation({ summary: 'List my businesses and their stores' })
  @ApiOkResponse({ type: BusinessListResponseDto })
  listBusinesses(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.owner.listBusinesses(user, query);
  }

  @Get('businesses/:id')
  @ApiOperation({ summary: 'Business detail with all stores and staff' })
  @ApiOkResponse({ type: BusinessDetailResponseDto })
  getBusiness(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.owner.getBusiness(user, id);
  }

  @Patch('businesses/:id')
  @ApiOperation({ summary: 'Update business profile' })
  @ApiOkResponse({ type: BusinessCreatedResponseDto })
  updateBusiness(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.owner.updateBusiness(user, id, dto);
  }

  // ─── Stores ──────────────────────────────────────────────────────────────

  @Get('stores')
  @ApiOperation({ summary: 'My Stores list (all locations)' })
  @ApiQuery({ name: 'businessId', required: false, type: String })
  listStores(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.owner.listStores(user, query);
  }

  @Get('stores/preview-id')
  @ApiOperation({ summary: 'Preview store storeId before create' })
  @ApiOkResponse({ type: OrganizationIdPreviewResponseDto })
  @ApiQuery({ name: 'businessId', type: String })
  @ApiQuery({ name: 'location', example: 'VI' })
  previewStoreId(
    @Query('businessId') businessId: string,
    @Query('location') location: string,
  ) {
    return this.owner.previewStoreId(businessId, location);
  }

  @Post('stores')
  @ApiOperation({
    summary: 'Create your store ',
    description:
      'Step 3 after business. Staff are added separately via the staff endpoints.',
  })
  @ApiCreatedResponse({ type: StoreCreatedWithTeamResponseDto })
  createStore(@CurrentUser() user: AuthUser, @Body() dto: CreateStoreDto) {
    return this.owner.createStore(user, dto);
  }

  @Post('stores/verify')
  @ApiOperation({
    summary: 'Activate a store with its emailed code to get database',
    description:
      'Enter the 6-digit code emailed after store creation. On success the store is activated and its isolated Neon database is provisioned (when Neon is configured).',
  })
  verifyStore(@CurrentUser() user: AuthUser, @Body() dto: VerifyStoreDto) {
    return this.owner.verifyStore(user, dto);
  }

  @Get('stores/:storeId')
  @ApiOperation({ summary: 'Store detail with staff list' })
  @ApiOkResponse({ type: StoreDetailResponseDto })
  @ApiParam({
    name: 'storeId',
    example: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
  })
  getStore(@CurrentUser() user: AuthUser, @Param('storeId') storeId: string) {
    return this.owner.getStore(user, storeId);
  }

  @Patch('stores/:storeId')
  @ApiOperation({
    summary: 'Edit any store location',
    description: 'Update name, address, phone, location label, active status.',
  })
  @ApiOkResponse({ type: StoreDetailResponseDto })
  updateStore(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: UpdateStoreDto,
  ) {
    return this.owner.updateStore(user, storeId, dto);
  }

  @Get('stores/:storeId/inventory/summary')
  @ApiOperation({ summary: 'Inventory summary for a store' })
  @ApiOkResponse({ type: InventorySummaryResponseDto })
  storeInventorySummary(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.owner.getStoreInventorySummary(user, storeId);
  }

  @Get('stores/:storeId/inventory/products')
  @ApiOperation({
    summary: 'Paginated store inventory products',
    description: 'Search by product name or barcode.',
  })
  @ApiOkResponse({ type: InventoryProductsResponseDto })
  storeInventoryProducts(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Query() query: ManagerInventoryQueryDto,
  ) {
    return this.owner.listStoreInventory(user, storeId, query);
  }

  @Get('stores/:storeId/inventory/products/barcode/:barcode')
  @ApiOperation({ summary: 'Look up a store product by barcode' })
  @ApiParam({ name: 'barcode', example: '1234567890123' })
  @ApiOkResponse({ type: InventoryProductDetailResponseDto })
  storeInventoryProductByBarcode(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Param('barcode') barcode: string,
  ) {
    return this.owner.getStoreInventoryProductByBarcode(user, storeId, barcode);
  }

  @Get('stores/:storeId/inventory/products/:id')
  @ApiOperation({ summary: 'Get a store inventory product' })
  @ApiOkResponse({ type: InventoryProductDetailResponseDto })
  storeInventoryProduct(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Param('id', ParseUUIDPipe) productId: string,
  ) {
    return this.owner.getStoreInventoryProduct(user, storeId, productId);
  }

  @Post('stores/:storeId/inventory/products')
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary: 'Add a product and opening stock to a store',
    description:
      'Creates the product and its initial inventory quantity for an owned store.',
  })
  @ApiCreatedResponse({
    description: 'Product and opening inventory created',
    schema: {
      example: {
        message: 'Product created',
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          storeId: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
          name: 'Rice 5kg',
          barcode: '1234567890123',
          costPrice: 10000,
          sellingPrice: 12500,
          lowStockThreshold: 5,
          photoUrl: null,
          active: true,
          inventory: {
            id: '2a0a7242-2f7e-4e97-8ce3-2b64aa134882',
            productId: '550e8400-e29b-41d4-a716-446655440000',
            storeId: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
            quantity: 24,
          },
        },
      },
    },
  })
  addStoreProduct(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: CreateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.owner.addStoreProduct(user, storeId, dto, images?.[0]);
  }

  @Patch('stores/:storeId/inventory/products/:id')
  @UseInterceptors(FilesInterceptor('productImage', 1))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Update a store inventory product' })
  @ApiOkResponse({ type: InventoryProductDetailResponseDto })
  updateStoreInventoryProduct(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Param('id', ParseUUIDPipe) productId: string,
    @Body() dto: UpdateProductDto,
    @UploadedFiles() images: Express.Multer.File[],
  ) {
    return this.owner.updateStoreInventoryProduct(
      user,
      storeId,
      productId,
      dto,
      images?.[0],
    );
  }

  @Delete('stores/:storeId/inventory/products/:id')
  @ApiOperation({ summary: 'Archive a store inventory product' })
  @ApiOkResponse({ schema: { example: { message: 'Product archived' } } })
  deleteStoreInventoryProduct(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Param('id', ParseUUIDPipe) productId: string,
  ) {
    return this.owner.deleteStoreInventoryProduct(user, storeId, productId);
  }

  @Get('stores/:storeId/inventory/products/:id/adjust-preview')
  @ApiOperation({ summary: 'Preview a stock adjustment' })
  @ApiOkResponse({ type: StockAdjustPreviewResponseDto })
  @ApiQuery({ name: 'type', enum: InventoryAdjustmentType })
  @ApiQuery({ name: 'quantity', type: Number, example: 10 })
  previewStoreStockAdjustment(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Param('id', ParseUUIDPipe) productId: string,
    @Query('type', new ParseEnumPipe(InventoryAdjustmentType))
    type: InventoryAdjustmentType,
    @Query('quantity', ParseIntPipe) quantity: number,
  ) {
    return this.owner.previewStoreStockAdjustment(
      user,
      storeId,
      productId,
      type,
      quantity,
    );
  }

  @Post('stores/:storeId/inventory/adjust')
  @ApiOperation({ summary: 'Confirm a stock adjustment' })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Stock adjusted',
        data: {
          type: 'ADD',
          quantity: 10,
          previousQuantity: 5,
          newQuantity: 15,
        },
      },
    },
  })
  adjustStoreStock(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: AdjustStockDto,
  ) {
    return this.owner.adjustStoreStock(user, storeId, dto);
  }

  @Get('inventory/adjustment-reasons')
  @ApiOperation({
    summary: 'Adjustment add/rejection reasons',
    description: 'Returns both ADD and REMOVE adjustment reasons at once.',
  })
  @ApiOkResponse({ type: AdjustmentReasonsResponseDto })
  adjustmentReasons() {
    return this.owner.getAdjustmentReasons();
  }

  @Get('stores/:storeId/settings')
  @ApiOperation({ summary: 'Store POS settings (tax, receipt, bank details)' })
  getStoreSettings(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.owner.getStoreSettings(user, storeId);
  }

  @Get('stores/:storeId/bank-account')
  @ApiOperation({
    summary: 'Check whether bank transfer details are configured',
    description:
      'Returns isConfigured plus the saved bank name, account number and account name for the store.',
  })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Bank account status retrieved',
        data: {
          isConfigured: true,
          bankName: 'GTBank',
          bankAccountNumber: '0123456789',
          bankAccountName: 'Stoqaa Fresh Mart',
        },
      },
    },
  })
  @ApiParam({
    name: 'storeId',
    example: 'e2a575b3-0ff8-4e43-8a68-22b060cc205a',
  })
  bankAccount(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.owner.getBankAccountConfig(user, storeId);
  }

  @Patch('stores/:storeId/settings')
  @ApiOperation({ summary: 'Update store POS settings' })
  updateStoreSettings(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.owner.updateStoreSettings(user, storeId, dto);
  }

  // ─── Staff ─────────────────────────────────────────────────────────────────

  @Get('staff/roles')
  @ApiOperation({ summary: 'Roles assignable by store owner' })
  @ApiOkResponse({ type: AssignableRolesResponseDto })
  staffRoles() {
    return this.owner.getStaffRoles();
  }

  @Get('staff')
  @ApiOperation({ summary: 'All staff across all stores (directory)' })
  @ApiOkResponse({ type: ManagerStaffListResponseDto })
  @ApiQuery({ name: 'businessId', required: false, type: String })
  @ApiQuery({
    name: 'active',
    required: false,
    type: Boolean,
    description: 'Filter by active status',
  })
  allStaff(@CurrentUser() user: AuthUser, @Query() query: PaginationDto) {
    return this.owner.listAllStaff(user, query);
  }

  @Get('stores/:storeId/staff/preview')
  @ApiOperation({ summary: 'Preview staff username' })
  @ApiOkResponse({ type: UsernamePreviewResponseDto })
  previewStaff(
    @Param('storeId') storeId: string,
    @Query('fullName') fullName?: string,
    @Query('location') location?: string,
  ) {
    return this.owner.previewStaffUsername(storeId, fullName ?? '', location);
  }

  @Get('stores/:storeId/staff')
  @ApiOperation({ summary: 'Staff at one store' })
  @ApiOkResponse({ type: StaffListResponseDto })
  @ApiQuery({
    name: 'active',
    required: false,
    type: Boolean,
    description: 'Filter by active status',
  })
  storeStaff(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Query() q: PaginationDto,
  ) {
    return this.owner.listStoreStaff(user, storeId, q);
  }

  @Get('stores/:storeId/staff/overview')
  @ApiOperation({
    summary: 'Staff overview for a store with counts per role',
    description:
      'Returns overview counts (total, active, inactive, cashiers, managers, inventoryManagers, accountants) and members list with today sales total per cashier.',
  })
  @ApiOkResponse({ type: ManagerStaffListResponseDto })
  @ApiQuery({
    name: 'active',
    required: false,
    type: Boolean,
    description: 'Filter by active status',
  })
  @ApiQuery({
    name: 'search',
    required: false,
    type: String,
    description: 'Search by name or username',
  })
  storeStaffOverview(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Query() query: PaginationDto,
  ) {
    return this.owner.storeStaffOverview(user, storeId, query);
  }

  @Post('stores/:storeId/staff')
  @ApiOperation({
    summary: 'Add one staff member to a store',
    description:
      'Cashiers require: name, role, checkoutPin (4-digit). Other staff require: name, role, username, email, password (temporary).',
  })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  addStaff(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() dto: CreateStaffDto,
  ) {
    return this.owner.addStaff(user, storeId, dto);
  }

  @Post('stores/:storeId/team')
  @ApiOperation({
    summary: 'Bulk-add staff to a store',
    description:
      'Each member follows the same rules as POST /stores/:storeId/staff — cashiers need checkoutPin, others need email + password.',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        members: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string', example: 'Jane Doe' },
              role: { type: 'string', example: 'CASHIER' },
              checkoutPin: { type: 'string', example: '1234' },
              cashierId: { type: 'string', example: '0001' },
              username: { type: 'string', example: 'jane.doe' },
              email: { type: 'string', example: 'jane@example.com' },
              password: { type: 'string', example: 'Pass@123' },
            },
          },
        },
      },
    },
    examples: {
      'staff-bulk': {
        value: {
          members: [
            {
              name: 'Jane Doe',
              role: 'CASHIER',
              checkoutPin: '1234',
              cashierId: '0001',
            },
            {
              name: 'John Manager',
              role: 'MANAGER',
              username: 'john.manager',
              email: 'john@example.com',
              password: 'Pass@123',
            },
          ],
        },
      },
    },
  })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  addTeam(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
    @Body() body: { members: CreateStaffDto[] },
  ) {
    return this.owner.addTeam(user, storeId, body.members);
  }

  @Get('staff/:id')
  @ApiOperation({
    summary: 'Staff detail',
    description:
      'Includes username and whether a checkout PIN is configured (PIN value is never returned).',
  })
  getStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.owner.getStaffDetail(user, id);
  }

  @Patch('staff/:id')
  @ApiOperation({
    summary: 'Update staff member (pass checkoutPin to reset cashier PIN)',
  })
  updateStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
  ) {
    return this.owner.updateStaff(user, id, dto);
  }

  @Delete('staff/:id')
  @ApiOperation({ summary: 'Deactivate staff member' })
  deactivateStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.owner.deactivateStaff(user, id);
  }
}
