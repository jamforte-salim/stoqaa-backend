import {
  BadRequestException,
  Controller,
  Delete,
  Post,
  UploadedFile,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { DeleteImageDto, DeleteImageResponseDto, UploadImageResponseDto } from '@app/dto';
import { UploadService } from './upload.service';

const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

@ApiBearerAuth('access-token')
@ApiTags('Upload')
@Controller('upload')
export class UploadController {
  constructor(private readonly upload: UploadService) {}

  @Post()
<<<<<<< HEAD
  @ApiOperation({ summary: 'Upload an image to Cloudinary' })
=======
  @ApiOperation({ summary: 'Upload an image to S3 storage' })
>>>>>>> feature-x
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['image'],
      properties: {
        image: { type: 'string', format: 'binary' },
      },
    },
  })
  @ApiCreatedResponse({ type: UploadImageResponseDto })
  @UseInterceptors(
    FileInterceptor('image', {
      storage: memoryStorage(),
      limits: { fileSize: IMAGE_MAX_BYTES },
      fileFilter: (_req, file, cb) => {
        if (!file.mimetype?.startsWith('image/')) {
          cb(new BadRequestException('Only image files are allowed'), false);
          return;
        }
        cb(null, true);
      },
    }),
  )
  uploadImage(@UploadedFile() file: Express.Multer.File) {
    return this.upload.uploadImage(file);
  }

  @Delete()
<<<<<<< HEAD
  @ApiOperation({ summary: 'Delete an image from Cloudinary' })
=======
  @ApiOperation({ summary: 'Delete an image from S3 storage' })
>>>>>>> feature-x
  @ApiOkResponse({ type: DeleteImageResponseDto })
  deleteImage(@Body() dto: DeleteImageDto) {
    return this.upload.deleteImage(dto);
  }
}
