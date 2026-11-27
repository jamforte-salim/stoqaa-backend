import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
<<<<<<< HEAD
  ParseIntPipe,
=======
  ParseUUIDPipe,
>>>>>>> feature-x
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
<<<<<<< HEAD
=======
  ApiBody,
>>>>>>> feature-x
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  CreateBusinessDto,
  CreateStaffDto,
<<<<<<< HEAD
  CreateStoreWithTeamDto,
=======
  CreateStoreDto,
  VerifyStoreDto,
>>>>>>> feature-x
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
  UpdateBusinessSubscriptionDto,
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
  StoreOwnerStaffListResponseDto,
} from '@app/dto';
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
<<<<<<< HEAD
      'After register → create business (businessId) → create store (organizationId) → add staff.',
=======
      'After register → start free trial (subscribe) → create business (businessId) → create store (organizationId) → add staff.',
>>>>>>> feature-x
  })
  @ApiOkResponse({ type: OnboardingStatusResponseDto })
  onboarding(@CurrentUser() user: AuthUser) {
    return this.owner.getOnboarding(user);
  }

  @Post('businesses')
  @ApiOperation({
<<<<<<< HEAD
    summary: 'Create business profile (step 2)',
=======
    summary: 'Create business profile (step 3)',
>>>>>>> feature-x
    description:
      'Provide businessName and ownerName. Returns businessId. Each store location gets its own organizationId when created.',
  })
  @ApiCreatedResponse({ type: BusinessCreatedResponseDto })
  createBusiness(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateBusinessDto,
  ) {
    return this.owner.createBusiness(user, dto);
  }

<<<<<<< HEAD
=======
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

>>>>>>> feature-x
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
      'Pass organizationId to focus one location, or omit/null for all stores. Returns fresh tokens scoped to that store when set.',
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

  @Get('notifications')
  @ApiOperation({ summary: 'Notification preferences' })
  getNotifications(@CurrentUser() user: AuthUser) {
    return this.owner.getNotifications(user);
  }

  @Patch('notifications')
  @ApiOperation({ summary: 'Update notification preferences' })
  updateNotifications(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateOwnerNotificationsDto,
  ) {
    return this.owner.updateNotifications(user, dto);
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

  @Get('stores/:organizationId/dashboard')
  @ApiOperation({ summary: 'Single-store dashboard stats' })
  @ApiOkResponse({ type: StoreOwnerDashboardResponseDto })
  @ApiParam({ name: 'organizationId', example: 'BLELAG4821' })
  storeDashboard(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Query() query: StoreOwnerDashboardQueryDto,
  ) {
    return this.owner.getDashboardForStore(user, organizationId, query);
  }

  @Get('orders')
  @ApiOperation({
    summary: 'Paginated orders across owned stores',
    description:
      'Filter by period, date range, business, store (organizationId), status, or payment method.',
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
<<<<<<< HEAD
  @ApiParam({ name: 'id', type: Number })
  getOrder(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', type: String, example: '550e8400-e29b-41d4-a716-446655440000' })
  getOrder(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.owner.getOrder(user, id);
  }

  @Post('orders/:id/refund')
  @ApiOperation({ summary: 'Full or partial refund for an owned-store order' })
  refundOrder(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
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
    description: 'Read-only for owner; accountants record expenses at the store.',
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
  listBusinesses(@CurrentUser() user: AuthUser) {
    return this.owner.listBusinesses(user);
  }

  @Get('businesses/:id')
  @ApiOperation({ summary: 'Business detail with all stores and staff' })
  @ApiOkResponse({ type: BusinessDetailResponseDto })
  getBusiness(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.owner.getBusiness(user, id);
  }

  @Patch('businesses/:id')
  @ApiOperation({ summary: 'Update business profile' })
  @ApiOkResponse({ type: BusinessCreatedResponseDto })
  updateBusiness(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.owner.updateBusiness(user, id, dto);
  }

  @Get('businesses/:id/subscription')
  @ApiOperation({ summary: 'Subscription plan for a business' })
  getSubscription(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.owner.getSubscription(user, id);
  }

  @Patch('businesses/:id/subscription')
  @ApiOperation({ summary: 'Change subscription plan (stub until billing integration)' })
  updateSubscription(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Body() dto: UpdateBusinessSubscriptionDto,
  ) {
    return this.owner.updateSubscription(user, id, dto);
  }

  // ─── Stores ──────────────────────────────────────────────────────────────

  @Get('stores')
  @ApiOperation({ summary: 'My Stores list (all locations)' })
<<<<<<< HEAD
  @ApiQuery({ name: 'businessId', required: false, type: Number })
=======
  @ApiQuery({ name: 'businessId', required: false, type: String })
>>>>>>> feature-x
  listStores(
    @CurrentUser() user: AuthUser,
    @Query('businessId') businessId?: string,
  ) {
    return this.owner.listStores(
      user,
<<<<<<< HEAD
      businessId ? Number(businessId) : undefined,
=======
      businessId,
>>>>>>> feature-x
    );
  }

  @Get('stores/preview-id')
  @ApiOperation({ summary: 'Preview store organizationId before create' })
  @ApiOkResponse({ type: OrganizationIdPreviewResponseDto })
<<<<<<< HEAD
  @ApiQuery({ name: 'businessId', type: Number })
=======
  @ApiQuery({ name: 'businessId', type: String })
>>>>>>> feature-x
  @ApiQuery({ name: 'location', example: 'VI' })
  previewStoreId(
    @Query('businessId') businessId: string,
    @Query('location') location: string,
  ) {
<<<<<<< HEAD
    return this.owner.previewStoreId(Number(businessId), location);
=======
    return this.owner.previewStoreId(businessId, location);
>>>>>>> feature-x
  }

  @Post('stores')
  @ApiOperation({
<<<<<<< HEAD
    summary: 'Create store + optional initial staff',
    description:
      'Step 3 after business. Pass staff[] to add manager, cashiers, inventory manager, accountant in one request.',
=======
    summary: 'Create a store location',
    description:
      'Step 3 after business. Staff are added separately via the staff endpoints.',
>>>>>>> feature-x
  })
  @ApiCreatedResponse({ type: StoreCreatedWithTeamResponseDto })
  createStore(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Body() dto: CreateStoreWithTeamDto,
=======
    @Body() dto: CreateStoreDto,
>>>>>>> feature-x
  ) {
    return this.owner.createStore(user, dto);
  }

<<<<<<< HEAD
=======
  @Post('stores/verify')
  @ApiOperation({
    summary: 'Verify a store with its emailed code and provision its database',
    description:
      'Enter the 6-digit code emailed after store creation. On success the store is activated and its isolated Neon database is provisioned (when Neon is configured).',
  })
  verifyStore(
    @CurrentUser() user: AuthUser,
    @Body() dto: VerifyStoreDto,
  ) {
    return this.owner.verifyStore(user, dto);
  }

>>>>>>> feature-x
  @Get('stores/:organizationId')
  @ApiOperation({ summary: 'Store detail with staff list' })
  @ApiOkResponse({ type: StoreDetailResponseDto })
  @ApiParam({ name: 'organizationId', example: 'BLELAG4821' })
  getStore(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
  ) {
    return this.owner.getStore(user, organizationId);
  }

  @Patch('stores/:organizationId')
  @ApiOperation({
    summary: 'Edit any store location',
    description: 'Update name, address, phone, location label, active status.',
  })
  @ApiOkResponse({ type: StoreDetailResponseDto })
  updateStore(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateStoreDto,
  ) {
    return this.owner.updateStore(user, organizationId, dto);
  }

  @Get('stores/:organizationId/settings')
  @ApiOperation({ summary: 'Store POS settings (tax, receipt, bank details)' })
  getStoreSettings(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
  ) {
    return this.owner.getStoreSettings(user, organizationId);
  }

  @Patch('stores/:organizationId/settings')
  @ApiOperation({ summary: 'Update store POS settings' })
  updateStoreSettings(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.owner.updateStoreSettings(user, organizationId, dto);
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
  @ApiOkResponse({ type: StoreOwnerStaffListResponseDto })
<<<<<<< HEAD
  @ApiQuery({ name: 'businessId', required: false, type: Number })
=======
  @ApiQuery({ name: 'businessId', required: false, type: String })
>>>>>>> feature-x
  allStaff(
    @CurrentUser() user: AuthUser,
    @Query('businessId') businessId?: string,
  ) {
    return this.owner.listAllStaff(
      user,
<<<<<<< HEAD
      businessId ? Number(businessId) : undefined,
=======
      businessId,
>>>>>>> feature-x
    );
  }

  @Get('stores/:organizationId/staff/preview')
  @ApiOperation({ summary: 'Preview staff username' })
  @ApiOkResponse({ type: UsernamePreviewResponseDto })
  previewStaff(
    @Param('organizationId') organizationId: string,
    @Query('fullName') fullName: string,
    @Query('location') location?: string,
  ) {
    return this.owner.previewStaffUsername(organizationId, fullName, location);
  }

  @Get('stores/:organizationId/staff')
  @ApiOperation({ summary: 'Staff at one store' })
  @ApiOkResponse({ type: StaffListResponseDto })
  storeStaff(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Query() q: PaginationDto,
  ) {
    return this.owner.listStoreStaff(user, organizationId, q);
  }

<<<<<<< HEAD
  @Post('stores/:organizationId/staff')
  @ApiOperation({ summary: 'Add one staff member to a store' })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  addStaff(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() dto: CreateStaffDto,
  ) {
    return this.owner.addStaff(user, organizationId, dto);
  }

  @Post('stores/:organizationId/team')
  @ApiOperation({ summary: 'Bulk-add staff to a store' })
  @ApiCreatedResponse({ type: StaffCreatedResponseDto })
  addTeam(
    @CurrentUser() user: AuthUser,
    @Param('organizationId') organizationId: string,
    @Body() body: { members: CreateStaffDto[] },
  ) {
    return this.owner.addTeam(user, organizationId, body.members);
=======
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
>>>>>>> feature-x
  }

  @Get('staff/:id')
  @ApiOperation({
    summary: 'Staff detail',
<<<<<<< HEAD
    description: 'Includes username and whether a sign-in PIN is configured (PIN value is never returned).',
  })
  getStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
    description: 'Includes username and whether a checkout PIN is configured (PIN value is never returned).',
  })
  getStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.owner.getStaffDetail(user, id);
  }

  @Patch('staff/:id')
<<<<<<< HEAD
  @ApiOperation({ summary: 'Update staff member (pass signInPin to reset PIN)' })
  updateStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiOperation({ summary: 'Update staff member (pass checkoutPin to reset cashier PIN)' })
  updateStaff(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
    @Body() dto: UpdateStaffDto,
  ) {
    return this.owner.updateStaff(user, id, dto);
  }

  @Delete('staff/:id')
  @ApiOperation({ summary: 'Deactivate staff member' })
  deactivateStaff(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.owner.deactivateStaff(user, id);
  }
}
