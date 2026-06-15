import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { readFile, unlink } from 'fs/promises';

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  secureUrl: string;
  width: number;
  height: number;
  format: string;
  bytes: number;
  resourceType: string;
}

@Injectable()
export class CloudinaryService implements OnModuleInit {
  private readonly logger = new Logger(CloudinaryService.name);
  private enabled = false;
  private defaultFolder = 'stoqaa';

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return this.enabled;
  }

  onModuleInit() {
    const explicitlyDisabled =
      this.config.get<string>('CLOUDINARY_ENABLED')?.toLowerCase() === 'false';
    if (explicitlyDisabled) {
      this.logger.log('Cloudinary disabled (CLOUDINARY_ENABLED=false)');
      return;
    }

    const cloudName = this.config.get<string>('CLOUDINARY_CLOUD_NAME');
    const apiKey = this.config.get<string>('CLOUDINARY_API_KEY');
    const apiSecret = this.config.get<string>('CLOUDINARY_API_SECRET');

    if (!cloudName || !apiKey || !apiSecret) {
      this.logger.warn(
        'Cloudinary disabled: set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET',
      );
      return;
    }

    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
      secure: true,
    });

    this.defaultFolder =
      this.config.get<string>('CLOUDINARY_FOLDER')?.trim() || 'stoqaa';
    this.enabled = true;
    this.logger.log(`Cloudinary ready (folder: ${this.defaultFolder})`);
  }

  private assertEnabled(): void {
    if (!this.enabled) {
      throw new ServiceUnavailableException(
        'Image storage is not available. Configure Cloudinary credentials.',
      );
    }
  }

  async uploadImage(
    file: Express.Multer.File,
    folder?: string,
  ): Promise<CloudinaryUploadResult> {
    this.assertEnabled();

    let buffer: Buffer = (file as any).buffer;
    const tmpPath = (file as any).path as string | undefined;

    if (!buffer) {
      if (!tmpPath) throw new Error('Uploaded file has no buffer or path');
      buffer = await readFile(tmpPath);
    }

    try {
      const result = await this.uploadBuffer(buffer, folder);
      if (tmpPath) await unlink(tmpPath).catch(() => undefined);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ServiceUnavailableException(`Failed to upload image: ${message}`);
    }
  }

  private uploadBuffer(
    buffer: Buffer,
    folder?: string,
  ): Promise<CloudinaryUploadResult> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: folder || this.defaultFolder,
          resource_type: 'image',
        },
        (error, result?: UploadApiResponse) => {
          if (error || !result) {
            reject(error ?? new Error('Cloudinary upload returned no result'));
            return;
          }
          resolve(this.toUploadResult(result));
        },
      );
      stream.end(buffer);
    });
  }

  async deleteImage(publicIdOrUrl: string): Promise<{ publicId: string }> {
    this.assertEnabled();

    const publicId = this.resolvePublicId(publicIdOrUrl);
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
      });
      if (result.result !== 'ok' && result.result !== 'not found') {
        throw new Error(`Cloudinary delete failed: ${result.result}`);
      }
      return { publicId };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ServiceUnavailableException(`Failed to delete image: ${message}`);
    }
  }

  /** Extract Cloudinary public_id from a secure URL or return the id as-is. */
  resolvePublicId(publicIdOrUrl: string): string {
    const value = publicIdOrUrl.trim();
    if (!value.includes('cloudinary.com')) {
      return value;
    }

    const withoutQuery = value.split('?')[0];
    const uploadIndex = withoutQuery.indexOf('/upload/');
    if (uploadIndex === -1) {
      throw new Error('Invalid Cloudinary URL');
    }

    let path = withoutQuery.slice(uploadIndex + '/upload/'.length);
    path = path.replace(/^v\d+\//, '');
    const lastDot = path.lastIndexOf('.');
    if (lastDot > path.lastIndexOf('/')) {
      path = path.slice(0, lastDot);
    }
    return decodeURIComponent(path);
  }

  private toUploadResult(result: UploadApiResponse): CloudinaryUploadResult {
    return {
      url: result.url,
      secureUrl: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
      bytes: result.bytes,
      resourceType: result.resource_type,
    };
  }
}
