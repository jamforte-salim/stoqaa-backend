import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService, S3Service, serviceResponse, paginate } from '@app/service';
import { AuthUser } from '@app/decorator';
import { CreateProductDto, ProductQueryDto, UpdateProductDto } from '@app/dto';
<<<<<<< HEAD
=======
import { DualWriteService } from '../stores/dual-write.service';
import { SubscriptionService } from '../subscriptions/subscription.service';
>>>>>>> feature-x

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly s3: S3Service,
<<<<<<< HEAD
=======
    private readonly dual: DualWriteService,
    private readonly subscriptions: SubscriptionService,
>>>>>>> feature-x
  ) {}

  private storeId(user: AuthUser) {
    if (!user.storeId) throw new ForbiddenException('No store context');
    return user.storeId;
  }

  async list(user: AuthUser, q: ProductQueryDto) {
    const storeId = this.storeId(user);

    const where: Prisma.ProductWhereInput = {
      storeId,
      active: true,
      ...(q.search
        ? {
            OR: [
              { name: { contains: q.search, mode: 'insensitive' } },
              { barcode: { contains: q.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(q.barcode ? { barcode: q.barcode } : {}),
    };

    const { data, metadata } = await paginate({
      findMany: (args) =>
        this.prisma.product.findMany({ where, include: { inventory: true }, orderBy: { name: 'asc' }, ...args }),
      count: () => this.prisma.product.count({ where }),
      query: q,
    });

    return serviceResponse({ message: 'Products retrieved', data, metadata });
  }

  async findByBarcode(user: AuthUser, barcode: string) {
    const product = await this.prisma.product.findFirst({
      where: { storeId: this.storeId(user), barcode, active: true },
      include: { inventory: true },
    });
    if (!product) throw new NotFoundException('Product not found');
    return serviceResponse({ message: 'Product retrieved', data: product });
  }

<<<<<<< HEAD
  async findOne(user: AuthUser, id: number) {
=======
  async findOne(user: AuthUser, id: string) {
>>>>>>> feature-x
    const product = await this.prisma.product.findFirst({
      where: { id, storeId: this.storeId(user) },
      include: { inventory: true },
    });
    if (!product) throw new NotFoundException('Product not found');
    return serviceResponse({ message: 'Product retrieved', data: product });
  }

  async create(user: AuthUser, data: CreateProductDto, image?: Express.Multer.File) {
    const storeId = this.storeId(user);

<<<<<<< HEAD
=======
    // Gate: allowed_product_roles from plan features
    await this.subscriptions.assertCanManageProducts(storeId, user.role);

>>>>>>> feature-x
    let photoUrl: string | undefined;
    if (image) {
      photoUrl = await this.s3.uploadFile(image, 'product-images');
    }

    const product = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          storeId,
          name: data.name,
          barcode: data.barcode,
          costPrice: data.costPrice,
          sellingPrice: data.sellingPrice,
          lowStockThreshold: data.lowStockThreshold ?? 5,
          photoUrl,
        },
      });
      await tx.inventory.create({
        data: { productId: p.id, storeId, quantity: data.initialQuantity ?? 0 },
      });
      return tx.product.findUnique({
        where: { id: p.id },
        include: { inventory: true },
      });
    });

<<<<<<< HEAD
    return serviceResponse({ message: 'Product created', data: product });
  }

  async update(user: AuthUser, id: number, data: UpdateProductDto, image?: Express.Multer.File) {
    const storeId = this.storeId(user);
=======
    // Mirror into the store's isolated database (best-effort).
    await this.dual.create(storeId, 'product', {
      id: product.id,
      storeId,
      name: data.name,
      barcode: data.barcode,
      costPrice: data.costPrice,
      sellingPrice: data.sellingPrice,
      lowStockThreshold: data.lowStockThreshold ?? 5,
      photoUrl,
    });
    await this.dual.create(storeId, 'inventory', {
      id: product.inventory?.id,
      productId: product.id,
      storeId,
      quantity: data.initialQuantity ?? 0,
    });

    return serviceResponse({ message: 'Product created', data: product });
  }

  async update(user: AuthUser, id: string, data: UpdateProductDto, image?: Express.Multer.File) {
    const storeId = this.storeId(user);

    // Gate: allowed_product_roles from plan features
    await this.subscriptions.assertCanManageProducts(storeId, user.role);

>>>>>>> feature-x
    const product = await this.prisma.product.findFirst({ where: { id, storeId } });
    if (!product) throw new NotFoundException('Product not found');

    let photoUrl = product.photoUrl;
    if (image) {
      if (photoUrl) await this.s3.deleteFile(photoUrl).catch(() => undefined);
      photoUrl = await this.s3.uploadFile(image, 'product-images');
    }

    const { productImage: _, ...updateData } = data as any;
    const updated = await this.prisma.product.update({
      where: { id },
      data: { ...updateData, photoUrl },
      include: { inventory: true },
    });

<<<<<<< HEAD
    return serviceResponse({ message: 'Product updated', data: updated });
  }

  async remove(user: AuthUser, id: number) {
    const storeId = this.storeId(user);
    const product = await this.prisma.product.findFirst({ where: { id, storeId } });
    if (!product) throw new NotFoundException('Product not found');
    await this.prisma.product.update({ where: { id }, data: { active: false } });
=======
    await this.dual.update(storeId, 'product', { id }, { ...updateData, photoUrl });

    return serviceResponse({ message: 'Product updated', data: updated });
  }

  async remove(user: AuthUser, id: string) {
    const storeId = this.storeId(user);

    // Gate: allowed_product_roles from plan features
    await this.subscriptions.assertCanManageProducts(storeId, user.role);

    const product = await this.prisma.product.findFirst({ where: { id, storeId } });
    if (!product) throw new NotFoundException('Product not found');
    await this.prisma.product.update({ where: { id }, data: { active: false } });
    await this.dual.update(storeId, 'product', { id }, { active: false });
>>>>>>> feature-x
    return serviceResponse({ message: 'Product archived' });
  }
}
