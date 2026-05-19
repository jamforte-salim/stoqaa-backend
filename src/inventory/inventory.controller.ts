import { Body, Controller, Get, ParseIntPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { Roles, CurrentUser, AuthUser } from '@app/decorator';
import { AdjustStockDto, LowStockQueryDto } from '@app/dto';
import { InventoryService } from './inventory.service';

@ApiBearerAuth('access-token')
@ApiTags('Inventory')
@Controller('inventory')
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.INVENTORY_MANAGER)
  @Get()
  @ApiOperation({ summary: 'Current stock levels for every product' })
  list(@CurrentUser() user: AuthUser) {
    return this.inventory.listStock(user);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.INVENTORY_MANAGER)
  @Get('low-stock')
  @ApiOperation({ summary: 'Products at or below their low-stock threshold' })
  lowStock(@CurrentUser() user: AuthUser, @Query() q: LowStockQueryDto) {
    return this.inventory.lowStock(user, q);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.INVENTORY_MANAGER)
  @Post('adjust')
  @ApiOperation({ summary: 'Add or remove stock with a reason and optional PIN' })
  adjust(@CurrentUser() user: AuthUser, @Body() dto: AdjustStockDto) {
    return this.inventory.adjust(user, dto);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.MANAGER, UserRole.INVENTORY_MANAGER)
  @Get('adjustments')
  @ApiOperation({ summary: 'Recent adjustment history' })
  adjustments(@CurrentUser() user: AuthUser, @Query('productId', new ParseIntPipe({ optional: true })) productId?: number) {
    return this.inventory.listAdjustments(user, productId);
  }
}
