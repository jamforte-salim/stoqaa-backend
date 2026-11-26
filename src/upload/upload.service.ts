import { BadRequestException, Injectable } from '@nestjs/common';
import { DeleteImageDto } from '@app/dto';
import { CloudinaryService, serviceResponse } from '@app/service';

@Injectable()
export class UploadService {
  constructor(private readonly cloudinary: CloudinaryService) {}

  async uploadImage(file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Image file is required (field name: image)');
    }

    const result = await this.cloudinary.uploadImage(file);

    return serviceResponse({
      message: 'Image uploaded successfully',
      status: true,
      data: {
        url: result.secureUrl,
        publicId: result.publicId,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
      },
    });
  }

  async deleteImage(dto: DeleteImageDto) {
    const target = dto.publicId?.trim() || dto.url?.trim();
    if (!target) {
      throw new BadRequestException('Provide publicId or url to delete');
    }

    const { publicId } = await this.cloudinary.deleteImage(target);

    return serviceResponse({
      message: 'Image deleted successfully',
      status: true,
      data: { publicId },
    });
  }
}
