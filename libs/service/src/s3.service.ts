import { Injectable, OnModuleInit, InternalServerErrorException } from '@nestjs/common';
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
  private s3Client: S3Client;
  private bucketName: string;
  private region: string;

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

    if (!this.region) {
      throw new Error('S3_REGION or AWS_REGION not found in environment variables');
    }

    this.s3Client = new S3Client({
      region: this.region,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  async onModuleInit() {
    await this.ensureBucketExists();
  }

  private async ensureBucketExists() {
    if (!this.bucketName) {
      throw new Error('S3_BUCKET_NAME or AWS_S3_BUCKET_NAME not found in environment variables');
    }

    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucketName }));
    } catch (err: any) {
      if (err?.$metadata?.httpStatusCode === 404) {
        try {
          await this.s3Client.send(new CreateBucketCommand({ Bucket: this.bucketName }));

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
        } catch (createError: any) {
          throw new InternalServerErrorException('Failed to create S3 bucket.');
        }
      } else {
        throw new InternalServerErrorException('Failed to verify or create S3 bucket.');
      }
    }
  }

  async uploadFile(file: Express.Multer.File, folder: string = 'uploads'): Promise<string> {
    try {
      if (!this.bucketName) throw new Error('S3 bucket name is not configured');

      const fileExtension = file.originalname.split('.').pop();
      const fileName = `${folder}/${uuidv4()}.${fileExtension}`;

      let body: any = (file as any).buffer;
      if (!body) {
        const path = (file as any).path;
        if (!path) throw new Error('Uploaded file has no buffer or path');
        body = await readFile(path);
      }

      await this.s3Client.send(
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

      return `https://${this.bucketName}.s3.${this.region}.amazonaws.com/${fileName}`;
    } catch (error) {
      throw new Error(`Failed to upload file to S3: ${error.message}`);
    }
  }

  async uploadMultipleFiles(files: Express.Multer.File[], folder: string = 'uploads'): Promise<string[]> {
    try {
      return await Promise.all(files.map((file) => this.uploadFile(file, folder)));
    } catch (error) {
      throw new Error(`Failed to upload files to S3: ${error.message}`);
    }
  }

  extractKey(url: string): string {
    return url.split('.amazonaws.com/')[1];
  }

  async deleteFile(url: string): Promise<void> {
    try {
      const key = this.extractKey(url);
      await this.s3Client.send(new DeleteObjectCommand({ Bucket: this.bucketName, Key: key }));
    } catch (error) {
      throw new Error(`Failed to delete file from S3: ${error.message}`);
    }
  }

  async deleteMultipleFiles(urls: string[]): Promise<void> {
    await Promise.all(urls.map((url) => this.deleteFile(url)));
  }
}
