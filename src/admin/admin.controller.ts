import {
  Body,
  Controller,
<<<<<<< HEAD
  Get,
  Param,
  ParseIntPipe,
=======
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
>>>>>>> feature-x
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  AdminBusinessesQueryDto,
  AdminDashboardQueryDto,
  AdminOrdersQueryDto,
  AdminOwnersQueryDto,
  AdminProductsQueryDto,
  AdminStoresQueryDto,
  AdminUpdateBusinessDto,
  UpdateAdminProfileDto,
  UpdateStoreOwnerDto,
  AdminProfileResponseDto,
  AdminOverviewResponseDto,
  AdminDashboardResponseDto,
  AdminOwnersListResponseDto,
  AdminOwnerDetailResponseDto,
  AdminBusinessesListResponseDto,
  AdminBusinessDetailResponseDto,
  AdminBusinessesAllResponseDto,
  AdminStoresListResponseDto,
  AdminOrdersListResponseDto,
  AdminOrderDetailResponseDto,
  AdminProductsListResponseDto,
  AdminMessageDataResponseDto,
  BulkCreateStaffDto,
<<<<<<< HEAD
  CreateStaffDto,
  StaffCreatedResponseDto,
  BulkStaffCreatedResponseDto,
=======
  CreatePlanDto,
  CreateStaffDto,
  StaffCreatedResponseDto,
  BulkStaffCreatedResponseDto,
  UpdatePlanDto,
>>>>>>> feature-x
} from '@app/dto';
import { AdminService } from './admin.service';

@ApiBearerAuth('access-token')
@ApiTags('Admin')
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

<<<<<<< HEAD
=======
  // ─── Subscription plans ─────────────────────────────────────────────────────

  @Get('plans')
  @ApiOperation({ summary: 'List subscription plans' })
  listPlans() {
    return this.admin.listPlans();
  }

  @Post('plans')
  @ApiOperation({ summary: 'Create a subscription plan' })
  createPlan(@Body() dto: CreatePlanDto) {
    return this.admin.createPlan(dto);
  }

  @Patch('plans/:id')
  @ApiOperation({ summary: 'Edit a subscription plan' })
  @ApiParam({ name: 'id', description: 'Plan UUID' })
  updatePlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePlanDto,
  ) {
    return this.admin.updatePlan(id, dto);
  }

  @Delete('plans/:id')
  @ApiOperation({ summary: 'Delete a subscription plan' })
  @ApiParam({ name: 'id', description: 'Plan UUID' })
  deletePlan(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.deletePlan(id);
  }

>>>>>>> feature-x
  // ─── Profile ───────────────────────────────────────────────────────────────

  @Get('profile')
  @ApiOperation({
    summary: 'Admin profile',
    description: 'Current platform admin user (header avatar / settings).',
  })
  @ApiOkResponse({ type: AdminProfileResponseDto })
  profile(@CurrentUser() user: AuthUser) {
    return this.admin.getProfile(user);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update admin profile' })
  @ApiOkResponse({ type: AdminProfileResponseDto })
  updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateAdminProfileDto,
  ) {
    return this.admin.updateProfile(user, dto);
  }

  // ─── Dashboard ─────────────────────────────────────────────────────────────

  @Get('overview')
  @ApiOperation({
    summary: 'Platform KPI counts',
    description:
      'High-level cards: owners, businesses, locations, staff, products, subscription tiers.',
  })
  @ApiOkResponse({ type: AdminOverviewResponseDto })
  overview() {
    return this.admin.platformOverview();
  }

  @Get('dashboard')
  @ApiOperation({
    summary: 'Admin dashboard',
    description:
      'Sales KPIs with period comparison, sales trend chart, order status donut, and recent orders table.',
  })
  @ApiOkResponse({ type: AdminDashboardResponseDto })
  dashboard(@Query() query: AdminDashboardQueryDto) {
    return this.admin.getDashboard(query);
  }

  // ─── Store owners (user management) ────────────────────────────────────────

  @Get('owners')
  @ApiOperation({
    summary: 'List store owners',
    description: 'Paginated tenant accounts with search and active filter.',
  })
  @ApiOkResponse({ type: AdminOwnersListResponseDto })
  listOwners(@Query() query: AdminOwnersQueryDto) {
    return this.admin.listOwners(query);
  }

  @Get('owners/:id')
  @ApiOperation({ summary: 'Store owner detail with businesses' })
<<<<<<< HEAD
  @ApiParam({ name: 'id', example: 5 })
  @ApiOkResponse({ type: AdminOwnerDetailResponseDto })
  getOwner(@Param('id', ParseIntPipe) id: number) {
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiOkResponse({ type: AdminOwnerDetailResponseDto })
  getOwner(@Param('id', ParseUUIDPipe) id: string) {
>>>>>>> feature-x
    return this.admin.getOwner(id);
  }

  @Patch('owners/:id')
  @ApiOperation({
    summary: 'Update store owner',
    description: 'Edit name, email, phone, or activate/deactivate account.',
  })
<<<<<<< HEAD
  @ApiParam({ name: 'id', example: 5 })
  @ApiOkResponse({ type: AdminMessageDataResponseDto })
  updateOwner(
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiOkResponse({ type: AdminMessageDataResponseDto })
  updateOwner(
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Body() dto: UpdateStoreOwnerDto,
  ) {
    return this.admin.updateOwner(id, dto);
  }

  // ─── Businesses (tenants) ────────────────────────────────────────────────────

  @Get('businesses')
  @ApiOperation({
    summary: 'List all businesses',
    description: 'Paginated businesses with owner name and subscription plan.',
  })
  @ApiOkResponse({ type: AdminBusinessesListResponseDto })
  listBusinesses(@Query() query: AdminBusinessesQueryDto) {
    return this.admin.listBusinesses(query);
  }

  @Get('businesses/all')
  @ApiOperation({
    summary: 'List all businesses',
    description:
      'Paginated tenant list with owner profile and every store location. Supports search and subscription filters.',
  })
  @ApiOkResponse({ type: AdminBusinessesAllResponseDto })
  listAllBusinesses(@Query() query: AdminBusinessesQueryDto) {
    return this.admin.listAllBusinesses(query);
  }

  @Get('businesses/:id')
  @ApiOperation({
    summary: 'Business detail',
    description: 'Full business with stores and staff (support view).',
  })
<<<<<<< HEAD
  @ApiParam({ name: 'id', example: 1 })
  @ApiOkResponse({ type: AdminBusinessDetailResponseDto })
  getBusiness(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiOkResponse({ type: AdminBusinessDetailResponseDto })
  getBusiness(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.admin.getBusiness(user, id);
  }

  @Patch('businesses/:id')
  @ApiOperation({
    summary: 'Update business',
    description: 'Edit profile fields or change subscription plan / renewal date.',
  })
<<<<<<< HEAD
  @ApiParam({ name: 'id', example: 1 })
  @ApiOkResponse({ type: AdminMessageDataResponseDto })
  updateBusiness(
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiOkResponse({ type: AdminMessageDataResponseDto })
  updateBusiness(
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Body() dto: AdminUpdateBusinessDto,
  ) {
    return this.admin.updateBusiness(id, dto);
  }

  // ─── Stores (locations) ──────────────────────────────────────────────────────

  @Get('stores')
  @ApiOperation({
    summary: 'List all store locations',
    description: 'Platform-wide branches with staff and product counts.',
  })
  @ApiOkResponse({ type: AdminStoresListResponseDto })
  listStores(@Query() query: AdminStoresQueryDto) {
    return this.admin.listStores(query);
  }

  @Post('stores/:organizationId/staff')
  @ApiOperation({
    summary: 'Add staff member to a store',
    description:
<<<<<<< HEAD
      'Platform admin can add manager, cashier, inventory manager, or accountant to any store by organizationId.',
=======
      'Platform admin can add manager, cashier, inventory manager, or accountant to any store by organizationId. Cashiers require checkoutPin (4-digit); other staff require email + password.',
>>>>>>> feature-x
  })
  @ApiParam({ name: 'organizationId', example: 'BLELAG4821' })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  addStoreStaff(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateStaffDto,
  ) {
    return this.admin.addStoreStaff(user, organizationId, dto);
  }

  @Post('stores/:organizationId/team')
  @ApiOperation({
    summary: 'Bulk-add staff to a store',
    description:
      'Add multiple staff members in one request. At most one manager per batch.',
  })
  @ApiParam({ name: 'organizationId', example: 'BLELAG4821' })
  @ApiCreatedResponse({ type: BulkStaffCreatedResponseDto })
  addStoreStaffBulk(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() dto: BulkCreateStaffDto,
  ) {
    return this.admin.addStoreStaffBulk(user, organizationId, dto);
  }

  // ─── Orders ────────────────────────────────────────────────────────────────

  @Get('orders')
  @ApiOperation({
    summary: 'List orders (sales)',
    description:
      'Platform-wide sales with date range, status, payment method, and search. Maps to Orders table in admin UI.',
  })
  @ApiOkResponse({ type: AdminOrdersListResponseDto })
  listOrders(@Query() query: AdminOrdersQueryDto) {
    return this.admin.listOrders(query);
  }

  @Get('orders/:id')
  @ApiOperation({
    summary: 'Order detail',
    description: 'Receipt, line items, customer (cashier), totals, and status.',
  })
<<<<<<< HEAD
  @ApiParam({ name: 'id', example: 101 })
  @ApiOkResponse({ type: AdminOrderDetailResponseDto })
  getOrder(@Param('id', ParseIntPipe) id: number) {
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  @ApiOkResponse({ type: AdminOrderDetailResponseDto })
  getOrder(@Param('id', ParseUUIDPipe) id: string) {
>>>>>>> feature-x
    return this.admin.getOrder(id);
  }

  // ─── Products ──────────────────────────────────────────────────────────────

  @Get('products')
  @ApiOperation({
    summary: 'List products',
    description:
      'Cross-tenant catalog for support. Filter by store, search name/barcode, or low-stock only.',
  })
  @ApiOkResponse({ type: AdminProductsListResponseDto })
  listProducts(@Query() query: AdminProductsQueryDto) {
    return this.admin.listProducts(query);
  }
}
