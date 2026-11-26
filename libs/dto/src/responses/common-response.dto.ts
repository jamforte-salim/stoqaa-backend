import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Standard pagination block on list responses. */
export class PaginationMetadataDto {
  @ApiProperty({ example: 1 })
  currentPage: number;

  @ApiProperty({ example: 3 })
  totalPage: number;

  @ApiProperty({ example: 20 })
  limit: number;

  @ApiProperty({ example: 52 })
  total: number;
}

/** Standard API envelope returned by `serviceResponse()`. */
export class ApiEnvelopeDto<T = object> {
  @ApiProperty({ example: 'Operation successful' })
  message: string;

  @ApiPropertyOptional()
  data?: T;

  @ApiPropertyOptional()
  status?: boolean;

  @ApiPropertyOptional({ type: PaginationMetadataDto })
  metadata?: PaginationMetadataDto;
}

export class MessageOnlyResponseDto {
  @ApiProperty({ example: 'Logged out' })
  message: string;
}
