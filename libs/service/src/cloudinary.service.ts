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

function trimEnvValue(value?: string): string | undefined {
  if (value == null || value === '') return undefined;
  let v = value.trim();
  if (
    (v.startsWith('"') && v.endsWith('"')) ||
    (v.startsWith("'") && v.endsWith("'"))
  ) {
    v = v.slice(1, -1);
  }
  return v || undefined;
}

@Injectable()
export class CloudinaryService implements OnModuleInit {
  private readonly logger = new Logger(CloudinaryService.name);
  private enabled = false;
  private defaultFolder = 'stoqaa';
  private cloudName?: string;

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return this.enabled;
  }

  async onModuleInit() {
    const explicitlyDisabled =
      trimEnvValue(
        this.config.get<string>('CLOUDINARY_ENABLED'),
      )?.toLowerCase() === 'false';
    if (explicitlyDisabled) {
      this.logger.log('Cloudinary disabled (CLOUDINARY_ENABLED=false)');
      return;
    }

    const cloudName = trimEnvValue(
      this.config.get<string>('CLOUDINARY_CLOUD_NAME'),
    );
    const apiKey = trimEnvValue(this.config.get<string>('CLOUDINARY_API_KEY'));
    const apiSecret = trimEnvValue(
      this.config.get<string>('CLOUDINARY_API_SECRET'),
    );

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
      trimEnvValue(this.config.get<string>('CLOUDINARY_FOLDER')) || 'stoqaa';
    this.cloudName = cloudName;

    try {
      await cloudinary.api.ping();
      this.enabled = true;
      this.logger.log(
        `Cloudinary ready (cloud: ${cloudName}, folder: ${this.defaultFolder})`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Cloudinary ping failed for cloud "${cloudName}": ${message}`,
      );
    }
  }

  private assertEnabled(): void {
    if (!this.enabled) {
      throw new ServiceUnavailableException({
        message:
          'Image storage is not available. Verify CLOUDINARY_* env vars and that CLOUDINARY_ENABLED is not false.',
        code: 'CLOUDINARY_UNAVAILABLE',
        cloudName: this.cloudName,
      });
    }
  }

  async uploadImage(
    file: Express.Multer.File,
    folder?: string,
  ): Promise<CloudinaryUploadResult> {
    this.assertEnabled();

    let buffer: Buffer | undefined = file.buffer;
    const tmpPath = file.path;

    if (!buffer?.length) {
      if (!tmpPath) {
        throw new ServiceUnavailableException({
          message: 'Uploaded file is empty or unreadable',
          code: 'UPLOAD_FILE_EMPTY',
        });
      }
      buffer = await readFile(tmpPath);
    }

    try {
      const result = await this.uploadBuffer(buffer, folder);
      if (tmpPath) await unlink(tmpPath).catch(() => undefined);
      return result;
    } catch (error) {
      const message = this.formatCloudinaryError(error);
      this.logger.error(`Cloudinary upload failed: ${message}`);
      throw new ServiceUnavailableException({
        message: `Failed to upload image: ${message}`,
        code: 'CLOUDINARY_UPLOAD_FAILED',
      });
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
      const message = this.formatCloudinaryError(error);
      throw new ServiceUnavailableException({
        message: `Failed to delete image: ${message}`,
        code: 'CLOUDINARY_DELETE_FAILED',
      });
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

  private formatCloudinaryError(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'object' && error && 'message' in error) {
      return String((error as { message: unknown }).message);
    }
    return String(error);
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
