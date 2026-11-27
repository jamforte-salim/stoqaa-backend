import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthUser {
<<<<<<< HEAD
  id: number;
  storeId: number | null;
=======
  id: string;
  storeId: string | null;
>>>>>>> feature-x
  role: string;
  email?: string | null;
  username?: string | null;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext): AuthUser | any => {
    const req = ctx.switchToHttp().getRequest();
    const user = req.user as AuthUser;
    return data ? user?.[data] : user;
  },
);

//new commit