import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class DeleteImageDto {
  @ApiPropertyOptional({
    example: 'stoqaa/abc123',
    description: 'Cloudinary public_id of the image',
  })
  @IsOptional()
  @IsString()
  publicId?: string;

  @ApiPropertyOptional({
    example:
      'https://res.cloudinary.com/demo/image/upload/v123/stoqaa/abc123.jpg',
    description: 'Full Cloudinary URL (public_id is extracted automatically)',
  })
  @IsOptional()
  @IsString()
  url?: string;
}

export class UploadedImageDataDto {
  @ApiProperty({
    example: 'https://res.cloudinary.com/demo/image/upload/v123/stoqaa/abc.jpg',
  })
  url: string;

  @ApiProperty({ example: 'stoqaa/abc123' })
  publicId: string;

  @ApiProperty({ example: 800 })
  width: number;

  @ApiProperty({ example: 600 })
  height: number;

  @ApiProperty({ example: 'jpg' })
  format: string;

  @ApiProperty({ example: 102400 })
  bytes: number;
}

export class UploadImageResponseDto {
  @ApiProperty({ example: 'Image uploaded successfully' })
  message: string;

  @ApiProperty({ example: true })
  status: boolean;

  @ApiProperty({ type: UploadedImageDataDto })
  data: UploadedImageDataDto;
}

export class DeleteImageResponseDto {
  @ApiProperty({ example: 'Image deleted successfully' })
  message: string;

  @ApiProperty({ example: true })
  status: boolean;

  @ApiProperty({ example: { publicId: 'stoqaa/abc123' } })
  data: { publicId: string };
}
