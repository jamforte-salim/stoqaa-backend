import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  CreateBusinessDto,
  CreateStaffDto,
  CreateStoreDto,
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
  ManagerStaffListResponseDto,
} from '@app/dto';

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';

import { UserRole } from '@prisma/client';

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
      'After register → start free trial (subscribe) → create business (businessId) → create store (organizationId) → add staff.',
  })
  @ApiOkResponse({ type: OnboardingStatusResponseDto })
  onboarding(@CurrentUser() user: AuthUser) {
    return this.owner.getOnboarding(user);
  }

  @Post('businesses')
  @ApiOperation({
    summary: 'Create business profile (step 3)',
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
  listBusinesses(@CurrentUser() user: AuthUser) {
    return this.owner.listBusinesses(user);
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
  listStores(
    @CurrentUser() user: AuthUser,
    @Query('businessId') businessId?: string,
  ) {
    return this.owner.listStores(user, businessId);
  }

  @Get('stores/preview-id')
  @ApiOperation({ summary: 'Preview store organizationId before create' })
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

  @Get('stores/:storeId/settings')
  @ApiOperation({ summary: 'Store POS settings (tax, receipt, bank details)' })
  getStoreSettings(
    @CurrentUser() user: AuthUser,
    @Param('storeId') storeId: string,
  ) {
    return this.owner.getStoreSettings(user, storeId);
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
  allStaff(
    @CurrentUser() user: AuthUser,
    @Query('businessId') businessId?: string,
    @Query('active') active?: boolean,
  ) {
    return this.owner.listAllStaff(user, businessId, active);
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
      'Returns overview counts (total, active, inactive, cashiers, inventoryManagers, accountants) and members list with today sales total per cashier.',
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
    @Query('active') active?: boolean,
    @Query('search') search?: string,
  ) {
    return this.owner.storeStaffOverview(user, storeId, active, search);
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
