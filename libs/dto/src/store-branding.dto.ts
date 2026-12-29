import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class UpdateBrandingDto {
  @ApiPropertyOptional({ description: 'Store logo image URL' })
  @IsOptional()
  @IsString()
  logoUrl?: string;

  @ApiPropertyOptional({
    description: 'Primary brand color (hex)',
    example: '#111827',
  })
  @IsOptional()
  @IsString()
  primaryColor?: string;

  @ApiPropertyOptional({
    description: 'Secondary brand color (hex)',
    example: '#fbbf24',
  })
  @IsOptional()
  @IsString()
  secondaryColor?: string;

  @ApiPropertyOptional({ description: 'Brand font name', example: 'Inter' })
  @IsOptional()
  @IsString()
  fontName?: string;

  @ApiPropertyOptional({ description: 'Brand font URL (Google Fonts)' })
  @IsOptional()
  @IsString()
  fontUrl?: string;
}

export class BrandingResponseDto {
  @ApiPropertyOptional()
  logoUrl?: string;

  @ApiPropertyOptional()
  primaryColor?: string;

  @ApiPropertyOptional()
  secondaryColor?: string;

  @ApiPropertyOptional()
  fontName?: string;

  @ApiPropertyOptional()
  fontUrl?: string;
}

export class GoogleFontsQueryDto {
  @ApiPropertyOptional({
    description: 'Search query for font family',
    example: 'Inter',
  })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiPropertyOptional({ description: 'Maximum results', default: 20 })
  @IsOptional()
  limit?: number;
}

export class GoogleFontDto {
  @ApiProperty()
  family: string;

  @ApiProperty()
  category: string;

  @ApiPropertyOptional()
  variants: string[];

  @ApiPropertyOptional()
  subsets: string[];

  @ApiPropertyOptional()
  files?: Record<string, string>;
}

export class GoogleFontsResponseDto {
  @ApiProperty({ type: [GoogleFontDto] })
  items: GoogleFontDto[];
}

export class PreviewBrandingDto {
  @ApiPropertyOptional()
  logoUrl?: string;

  @ApiPropertyOptional()
  primaryColor?: string;

  @ApiPropertyOptional()
  secondaryColor?: string;

  @ApiPropertyOptional()
  fontName?: string;

  @ApiPropertyOptional()
  fontUrl?: string;
}

export class PreviewBrandingResponseDto {
  @ApiProperty()
  storeId: string;

  @ApiProperty()
  branding: BrandingResponseDto;

  @ApiProperty()
  previewUrl?: string;
}

export class ApplyBrandingDto {
  @ApiPropertyOptional()
  logoUrl?: string;

  @ApiPropertyOptional()
  primaryColor?: string;

  @ApiPropertyOptional()
  secondaryColor?: string;

  @ApiPropertyOptional()
  fontName?: string;

  @ApiPropertyOptional()
  fontUrl?: string;
}
