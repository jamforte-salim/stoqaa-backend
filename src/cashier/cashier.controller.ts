import {
  Body,
  Controller,
  Get,
  Param,
<<<<<<< HEAD
  ParseIntPipe,
=======
  ParseUUIDPipe,
>>>>>>> feature-x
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
  CashierCheckoutDto,
  CashierCheckoutPreviewDto,
  CashierProductSearchDto,
  CashierSalesQueryDto,
  CashierSyncSalesDto,
  CashierSessionResponseDto,
  CashierProductsResponseDto,
  CashierProductDetailResponseDto,
  CashierCheckoutPreviewResponseDto,
  CashierCheckoutSuccessResponseDto,
  CashierReceiptResponseDto,
  TransferBankDetailsResponseDto,
  CashierClockStatusResponseDto,
} from '@app/dto';
import { CashierService } from './cashier.service';

@ApiBearerAuth('access-token')
@ApiTags('Cashier')
@Roles(UserRole.CASHIER)
@Controller('cashier')
export class CashierController {
  constructor(private readonly cashier: CashierService) {}

  @Get('session')
  @ApiOperation({
    summary: 'Cashier session context',
    description:
      'Store name, organization id, cashier profile, tax rate, and receipt footer after login.',
  })
  @ApiOkResponse({ type: CashierSessionResponseDto })
  session(@CurrentUser() user: AuthUser) {
    return this.cashier.getSession(user);
  }

  @Post('clock-in')
  @ApiOperation({ summary: 'Clock in' })
  @ApiOkResponse({ type: CashierClockStatusResponseDto })
  clockIn(@CurrentUser() user: AuthUser) {
    return this.cashier.clockIn(user);
  }

  @Post('clock-out')
  @ApiOperation({ summary: 'Clock out' })
  @ApiOkResponse({ type: CashierClockStatusResponseDto })
  clockOut(@CurrentUser() user: AuthUser) {
    return this.cashier.clockOut(user);
  }

  @Get('products')
  @ApiOperation({
    summary: 'Search / browse products',
    description: 'Search by product name or barcode for the POS catalog.',
  })
  @ApiOkResponse({ type: CashierProductsResponseDto })
  products(
    @CurrentUser() user: AuthUser,
    @Query() query: CashierProductSearchDto,
  ) {
    return this.cashier.searchProducts(user, query);
  }

  @Get('products/barcode/:barcode')
  @ApiOperation({
    summary: 'Scan product by barcode',
    description: 'Used when the cashier scans a QR/barcode on a product.',
  })
  @ApiOkResponse({ type: CashierProductDetailResponseDto })
  scanBarcode(
    @CurrentUser() user: AuthUser,
    @Param('barcode') barcode: string,
  ) {
    return this.cashier.getByBarcode(user, barcode);
  }

  @Get('products/:id')
  @ApiOperation({ summary: 'Get product by id (add-to-cart detail)' })
  @ApiOkResponse({ type: CashierProductDetailResponseDto })
  product(
    @CurrentUser() user: AuthUser,
<<<<<<< HEAD
    @Param('id', ParseIntPipe) id: number,
=======
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.cashier.getProduct(user, id);
  }

  @Post('checkout/preview')
  @ApiOperation({
    summary: 'Preview cart totals',
    description:
      'Validates stock and returns subtotal, tax, discount, and total before payment.',
  })
  @ApiOkResponse({ type: CashierCheckoutPreviewResponseDto })
  checkoutPreview(
    @CurrentUser() user: AuthUser,
    @Body() dto: CashierCheckoutPreviewDto,
  ) {
    return this.cashier.checkoutPreview(user, dto);
  }

  @Get('checkout/transfer-details')
  @ApiOperation({
    summary: 'Bank details for transfer payment',
    description:
      'Returns store bank name, account number, and account name for the transfer checkout screen.',
  })
  @ApiOkResponse({ type: TransferBankDetailsResponseDto })
  transferDetails(@CurrentUser() user: AuthUser) {
    return this.cashier.getTransferDetails(user);
  }

  @Post('checkout')
  @ApiOperation({
    summary: 'Complete checkout',
    description:
<<<<<<< HEAD
      'Record sale with CASH, CARD, or BANK_TRANSFER. For cash, send amountTendered. Optional signInPin re-auth.',
=======
      'Record sale with CASH, CARD, or BANK_TRANSFER. For cash, send amountTendered. Optional checkoutPin re-auth.',
>>>>>>> feature-x
  })
  @ApiCreatedResponse({ type: CashierCheckoutSuccessResponseDto })
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CashierCheckoutDto) {
    return this.cashier.checkout(user, dto);
  }

  @Get('sales')
  @ApiOperation({ summary: 'My sales for the current shift / date range' })
  listSales(
    @CurrentUser() user: AuthUser,
    @Query() query: CashierSalesQueryDto,
  ) {
    return this.cashier.listSales(user, query);
  }

  @Post('sales/sync')
  @ApiOperation({
    summary: 'Upload offline sales batch',
    description: 'Each sale must include clientId for idempotency.',
  })
  syncSales(@CurrentUser() user: AuthUser, @Body() dto: CashierSyncSalesDto) {
    return this.cashier.syncOfflineSales(user, dto);
  }

  @Get('sales/:id/receipt')
  @ApiOperation({
    summary: 'Receipt for a completed sale',
    description:
      'Store header, line items, subtotal, tax, total, payment method, change due, cashier name.',
  })
  @ApiOkResponse({ type: CashierReceiptResponseDto })
<<<<<<< HEAD
  @ApiParam({ name: 'id', example: 101 })
  receipt(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
=======
  @ApiParam({ name: 'id', example: '550e8400-e29b-41d4-a716-446655440000' })
  receipt(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
>>>>>>> feature-x
  ) {
    return this.cashier.getReceipt(user, id);
  }
}
