import {
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import { readFile, unlink } from 'fs/promises';

@Injectable()
export class S3Service implements OnModuleInit {
  private readonly logger = new Logger(S3Service.name);
  private s3Client: S3Client | null = null;
  private bucketName = '';
  private region = 'us-east-1';
  private enabled = false;

  constructor(private configService: ConfigService) {
    this.region =
      this.configService.get<string>('S3_REGION') ||
      this.configService.get<string>('AWS_REGION') ||
      'us-east-1';
    this.bucketName =
      this.configService.get<string>('S3_BUCKET_NAME') ||
      this.configService.get<string>('AWS_S3_BUCKET_NAME') ||
      '';

    const accessKeyId =
      this.configService.get<string>('S3_ACCESS_KEY') ||
      this.configService.get<string>('AWS_ACCESS_KEY_ID') ||
      '';
    const secretAccessKey =
      this.configService.get<string>('S3_SECRET_ACCESS_KEY') ||
      this.configService.get<string>('AWS_SECRET_ACCESS_KEY') ||
      '';

    const endpoint =
      this.configService.get<string>('S3_ENDPOINT') ||
      this.configService.get<string>('AWS_S3_ENDPOINT') ||
      '';

    if (!this.bucketName || !accessKeyId || !secretAccessKey) {
      return;
    }

    this.s3Client = new S3Client({
      region: this.region,
      endpoint: endpoint || undefined,
      forcePathStyle: !!endpoint,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  async onModuleInit() {
    const explicitlyDisabled =
      this.configService.get<string>('S3_ENABLED')?.toLowerCase() === 'false';
    if (explicitlyDisabled) {
      this.logger.log('S3 storage disabled (S3_ENABLED=false)');
      return;
    }

    if (!this.s3Client || !this.bucketName) {
      this.logger.warn(
        'S3 storage disabled: set S3_BUCKET_NAME, S3_ACCESS_KEY, and S3_SECRET_ACCESS_KEY to enable uploads',
      );
      return;
    }

    try {
      await this.ensureBucketExists();
      this.enabled = true;
      this.logger.log(`S3 storage ready (bucket: ${this.bucketName})`);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      // Keep S3 enabled so uploads can be attempted and surface a clear error
      // if the bucket is unreachable, rather than disabling all uploads at startup.
      this.enabled = true;
      this.logger.warn(
        `S3 bucket check failed at startup; uploads will still be attempted. ${message}`,
      );
    }
  }

  private async ensureBucketExists(): Promise<void> {
    if (!this.s3Client) {
      throw new Error('S3 client is not configured');
    }

    let bucketExists = true;
    try {
      await this.s3Client.send(
        new HeadBucketCommand({ Bucket: this.bucketName }),
      );
    } catch (err: any) {
      if (err?.$metadata?.httpStatusCode !== 404) {
        throw new Error(
          err?.message ||
            'Could not reach S3 bucket (check credentials, region, and bucket name)',
        );
      }
      bucketExists = false;
    }

    if (!bucketExists) {
      await this.s3Client.send(
        new CreateBucketCommand({ Bucket: this.bucketName }),
      );
    }

    // Always ensure public read access so uploaded objects can be opened
    // directly (Supabase S3-compatible buckets are private by default).
    const publicReadPolicy = {
      Version: '2012-10-17',
      Statement: [
        {
          Sid: 'PublicReadGetObject',
          Effect: 'Allow',
          Principal: '*',
          Action: 's3:GetObject',
          Resource: `arn:aws:s3:::${this.bucketName}/*`,
        },
      ],
    };
    await this.s3Client.send(
      new PutBucketPolicyCommand({
        Bucket: this.bucketName,
        Policy: JSON.stringify(publicReadPolicy),
      }),
    );
  }

  private assertEnabled(): void {
    if (!this.enabled || !this.s3Client) {
      throw new ServiceUnavailableException(
        'File storage is not available. Configure S3 or check connectivity.',
      );
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    folder: string = 'uploads',
  ): Promise<string> {
    this.assertEnabled();

    try {
      const fileExtension = file.originalname.split('.').pop();
      const fileName = `${folder}/${uuidv4()}.${fileExtension}`;

      let body: Buffer | Uint8Array = (file as any).buffer;
      if (!body) {
        const path = (file as any).path;
        if (!path) throw new Error('Uploaded file has no buffer or path');
        body = await readFile(path);
      }

      await this.s3Client!.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: fileName,
          Body: body,
          ContentType: file.mimetype,
          Metadata: { originalName: file.originalname },
        }),
      );

      const tmpPath = (file as any).path;
      if (tmpPath) await unlink(tmpPath).catch(() => undefined);

      const endpoint =
        this.configService.get<string>('S3_ENDPOINT') ||
        this.configService.get<string>('AWS_S3_ENDPOINT');
      if (endpoint) {
        const base = endpoint.replace(/\/$/, '');
        // Supabase storage exposes objects via a separate public URL pattern
        // (S3-compatible upload endpoint ≠ public object URL).
        //   S3 endpoint:  https://{ref}.storage.supabase.co/storage/v1/s3
        //   Public URL:   https://{ref}.supabase.co/storage/v1/object/public/{bucket}/{key}
        const supabaseMatch = endpoint.match(
          /^https:\/\/([^.]+)\.storage\.supabase\.co\/storage\/v1\/s3$/,
        );
        if (supabaseMatch) {
          const projectRef = supabaseMatch[1];
          return `https://${projectRef}.supabase.co/storage/v1/object/public/${this.bucketName}/${fileName}`;
        }
        return `${base}/${this.bucketName}/${fileName}`;
      }
      return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${fileName}`;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ServiceUnavailableException(
        `Failed to upload file: ${message}`,
      );
    }
  }

  async uploadMultipleFiles(
    files: Express.Multer.File[],
    folder: string = 'uploads',
  ): Promise<string[]> {
    return Promise.all(files.map((file) => this.uploadFile(file, folder)));
  }

  extractKey(url: string): string {
    const amazon = url.split('.amazonaws.com/')[1];
    if (amazon) return amazon;
    const endpoint =
      this.configService.get<string>('S3_ENDPOINT') ||
      this.configService.get<string>('AWS_S3_ENDPOINT');
    if (endpoint) {
      const base = endpoint.replace(/\/$/, '');
      const prefix = `${base}/${this.bucketName}/`;
      if (url.startsWith(prefix)) return url.slice(prefix.length);
    }
    return url.split('/').slice(-2).join('/');
  }

  async deleteFile(url: string): Promise<void> {
    if (!this.enabled || !this.s3Client) return;

    try {
      const key = this.extractKey(url);
      await this.s3Client.send(
        new DeleteObjectCommand({ Bucket: this.bucketName, Key: key }),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Failed to delete file from S3: ${message}`);
    }
  }

  async deleteMultipleFiles(urls: string[]): Promise<void> {
    await Promise.all(urls.map((url) => this.deleteFile(url)));
  }
}
