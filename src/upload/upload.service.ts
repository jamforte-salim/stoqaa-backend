import { BadRequestException, Injectable } from '@nestjs/common';
import { DeleteImageDto } from '@app/dto';
import { S3Service, serviceResponse } from '@app/service';

@Injectable()
export class UploadService {
  constructor(private readonly s3: S3Service) {}

  async uploadImage(file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException(
        'Image file is required (field name: image)',
      );
    }

    const url = await this.s3.uploadFile(file, 'stoqaa');
    return serviceResponse({
      message: 'Image uploaded successfully',
      status: true,
      data: {
        url,
        publicId: url,
        width: 0,
        height: 0,
        format: file.mimetype,
        bytes: file.size,
      },
    });
  }

  async deleteImage(dto: DeleteImageDto) {
    const target = dto.publicId?.trim() || dto.url?.trim();
    if (!target) {
      throw new BadRequestException('Provide publicId or url to delete');
    }

    await this.s3.deleteFile(target);
    return serviceResponse({
      message: 'Image deleted successfully',
      status: true,
      data: { publicId: target },
    });
  }
}
