import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';

import { CurrentUser, AuthUser, Roles } from '@app/decorator';
import {
  CreateBusinessDto,
  UpdateBusinessDto,
  BusinessCreatedResponseDto,
  BusinessListResponseDto,
  BusinessDetailResponseDto,
} from '@app/dto';
import { BusinessesService } from './businesses.service';

@ApiBearerAuth('access-token')
@ApiTags('Onboarding — Businesses')
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Roles(UserRole.STORE_OWNER)
  @Post()
  @ApiOperation({
    summary: 'Create a business profile',
    description:
      'Required after store owner registration: business name, address, phone, email, and currency.',
  })
  @ApiCreatedResponse({ type: BusinessCreatedResponseDto })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBusinessDto) {
    return this.businesses.create(user, dto);
  }

  @Roles(UserRole.STORE_OWNER)
  @Get()
  @ApiOperation({
    summary: 'List all businesses and their locations for the current owner',
  })
  @ApiOkResponse({ type: BusinessListResponseDto })
  listMine(@CurrentUser() user: AuthUser) {
    return this.businesses.listMine(user);
  }

  @Roles(UserRole.STORE_OWNER, UserRole.ADMIN)
  @Get(':id')
  @ApiOperation({
    summary: 'Get business by id with all stores, settings, and staff',
  })
  @ApiOkResponse({ type: BusinessDetailResponseDto })
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.businesses.findOne(user, id);
  }

  @Roles(UserRole.STORE_OWNER)
  @Patch(':id')
  @ApiOperation({ summary: 'Update a business profile' })
  @ApiOkResponse({ type: BusinessCreatedResponseDto })
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateBusinessDto,
  ) {
    return this.businesses.update(user, id, dto);
  }

  @Roles(UserRole.STORE_OWNER)
  @Get(':id/locations')
  @ApiOperation({ summary: 'List store locations under a business' })
  @ApiOkResponse({
    schema: {
      example: {
        message: 'Locations retrieved',
        data: [{ id: 3, organizationId: 'BLELAG4821', name: 'VI Branch', location: 'VI' }],
      },
    },
  })
  listLocations(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.businesses.listLocations(user, id);
  }
}
