import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  success: true;
  data: T;
  meta?: Record<string, any>;
}

@Injectable()
export class TransformResponseInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T>
> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler<T>,
  ): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map((value: any) => {
        if (value && typeof value === 'object' && value.__raw)
          return value.payload;
        if (
          value &&
          typeof value === 'object' &&
          'data' in value &&
          'meta' in value
        ) {
          return { success: true, ...value };
        }
        return { success: true, data: value };
      }),
    );
  }
}
