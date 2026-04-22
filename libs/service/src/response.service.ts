export interface ObjectReturnType {
  message?: string;
  data?: any[] | any;
  status?: boolean;
  metadata?: any;
}

export interface PaginateOptions<T = any> {
  findMany: (args: { skip: number; take: number }) => Promise<T[]>;
  count: (filter?: any) => Promise<number>;
  query?: { page?: number | string; limit?: number | string };
}

export interface PaginatedResult<T> {
  data: T[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export function serviceResponse({ message, data, status, metadata }: ObjectReturnType) {
  return { message, data, status, metadata };
}

export function getMetadata({
  total,
  query,
}: {
  total: number;
  query?: { page?: number | string; limit?: number | string };
}) {
  const page = Number(query?.page ?? 1);
  const limit = Number(query?.limit ?? 10);
  return {
    total,
    totalPage: Math.ceil(total / limit),
    currentPage: page,
    limit,
  };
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
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    },
  };
}
