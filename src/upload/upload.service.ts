import { BadRequestException, Injectable } from '@nestjs/common';
import { DeleteImageDto } from '@app/dto';
<<<<<<< HEAD
import { CloudinaryService, serviceResponse } from '@app/service';

@Injectable()
export class UploadService {
  constructor(private readonly cloudinary: CloudinaryService) {}
=======
import { S3Service, serviceResponse } from '@app/service';

@Injectable()
export class UploadService {
  constructor(private readonly s3: S3Service) {}
>>>>>>> feature-x

  async uploadImage(file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Image file is required (field name: image)');
    }

<<<<<<< HEAD
    const result = await this.cloudinary.uploadImage(file);

=======
    const url = await this.s3.uploadFile(file, 'stoqaa');
>>>>>>> feature-x
    return serviceResponse({
      message: 'Image uploaded successfully',
      status: true,
      data: {
<<<<<<< HEAD
        url: result.secureUrl,
        publicId: result.publicId,
        width: result.width,
        height: result.height,
        format: result.format,
        bytes: result.bytes,
=======
        url,
        publicId: url,
        width: 0,
        height: 0,
        format: file.mimetype,
        bytes: file.size,
>>>>>>> feature-x
      },
    });
  }

  async deleteImage(dto: DeleteImageDto) {
    const target = dto.publicId?.trim() || dto.url?.trim();
    if (!target) {
      throw new BadRequestException('Provide publicId or url to delete');
    }

<<<<<<< HEAD
    const { publicId } = await this.cloudinary.deleteImage(target);

    return serviceResponse({
      message: 'Image deleted successfully',
      status: true,
      data: { publicId },
=======
    await this.s3.deleteFile(target);
    return serviceResponse({
      message: 'Image deleted successfully',
      status: true,
      data: { publicId: target },
>>>>>>> feature-x
    });
  }
}
