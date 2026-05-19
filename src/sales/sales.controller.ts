import { Body, Controller, Get, Param, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles, CurrentUser, AuthUser } from '@app/decorator';
import { CreateSaleDto, RefundSaleDto, SalesQueryDto } from '@app/dto';
import { SalesService } from './sales.service';

@ApiBearerAuth('access-token')
@ApiTags('Sales / Checkout')
@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.CASHIER)
  @Post()
  @ApiOperation({
    summary: 'Checkout: record a completed sale, deduct inventory, generate a receipt',
  })
  checkout(@CurrentUser() user: AuthUser, @Body() dto: CreateSaleDto) {
    return this.sales.create(user, dto);
  }

  @Get()
  @ApiOperation({ summary: 'Transaction history (filterable by date, payment method, staff)' })
  list(@CurrentUser() user: AuthUser, @Query() q: SalesQueryDto) {
    return this.sales.list(user, q);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Transaction details' })
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.sales.findOne(user, id);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER)
  @Post(':id/refund')
  @ApiOperation({ summary: 'Full or partial refund; inventory restored automatically' })
  refund(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: RefundSaleDto) {
    return this.sales.refund(user, id, dto);
  }
}
