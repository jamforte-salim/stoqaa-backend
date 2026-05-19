import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** Standard API envelope returned by `serviceResponse()`. */
export class ApiEnvelopeDto<T = object> {
  @ApiProperty({ example: 'Operation successful' })
  message: string;

  @ApiPropertyOptional()
  data?: T;

  @ApiPropertyOptional()
  status?: boolean;

  @ApiPropertyOptional()
  metadata?: Record<string, unknown>;
}

export class MessageOnlyResponseDto {
  @ApiProperty({ example: 'Logged out' })
  message: string;
}
