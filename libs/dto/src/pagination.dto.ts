import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  IsBoolean,
} from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by active status (true/false)' })
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({ description: 'Filter adjustments by product ID' })
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional({ description: 'Filter by business ID' })
  @IsOptional()
  @IsString()
  businessId?: string;
}

/** Standard pagination metadata returned at the top-level `metadata` field. */
export interface PaginationMetadata {
  currentPage: number;
  totalPage: number;
  limit: number;
  total: number;
}

export function buildPaginationMetadata(
  total: number,
  page: number,
  limit: number,
): PaginationMetadata {
  const totalPage = total === 0 ? 0 : Math.ceil(total / limit);
  return {
    currentPage: page,
    totalPage,
    limit,
    total,
  };
}

/** @deprecated Use `buildPaginationMetadata` with top-level `data` + `metadata`. */
export interface Paginated<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

/** @deprecated Use `paginatedServiceResponse` from `@app/service`. */
export function buildPaginated<T>(
  rows: T[],
  total: number,
  page: number,
  limit: number,
): Paginated<T> {
  return {
    data: rows,
    meta: {
      total,
      page,
      limit,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    },
  };
}
