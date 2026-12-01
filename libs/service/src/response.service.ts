import { buildPaginationMetadata, PaginationMetadata } from '@app/dto';

export interface ObjectReturnType {
  message?: string;
  data?: any[] | any;
  status?: boolean;
  metadata?: PaginationMetadata | Record<string, unknown>;
}

export interface PaginateOptions<T = any> {
  findMany: (args: { skip: number; take: number }) => Promise<T[]>;
  count: (filter?: any) => Promise<number>;
  query?: { page?: number | string; limit?: number | string };
}

export interface PaginatedResult<T> {
  data: T[];
  metadata: PaginationMetadata;
}

export function serviceResponse({
  message,
  data,
  status,
  metadata,
}: ObjectReturnType) {
  return { message, data, status, metadata };
}

export function paginatedServiceResponse<T>({
  message,
  data,
  total,
  page,
  limit,
  metadata: extraMetadata,
}: {
  message: string;
  data: T[];
  total: number;
  page: number;
  limit: number;
  metadata?: Record<string, unknown>;
}) {
  return serviceResponse({
    message,
    data,
    metadata: {
      ...buildPaginationMetadata(total, page, limit),
      ...extraMetadata,
    },
  });
}

/** @deprecated Use `buildPaginationMetadata` from `@app/dto`. */
export function getMetadata({
  total,
  query,
}: {
  total: number;
  query?: { page?: number | string; limit?: number | string };
}) {
  const page = Number(query?.page ?? 1);
  const limit = Number(query?.limit ?? 10);
  return buildPaginationMetadata(total, page, limit);
}

export async function paginate<T>({
  findMany,
  count,
  query,
}: PaginateOptions<T>): Promise<PaginatedResult<T>> {
  const page = Number(query?.page ?? 1);
  const limit = Number(query?.limit ?? 10);
  const skip = (page - 1) * limit;

  const [data, total] = await Promise.all([
    findMany({ skip, take: limit }),
    count(),
  ]);

  return {
    data,
    metadata: buildPaginationMetadata(total, page, limit),
  };
}
