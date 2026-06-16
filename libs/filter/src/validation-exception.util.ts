import { BadRequestException } from '@nestjs/common';
import { ValidationError } from 'class-validator';

function collectValidationMessages(
  errors: ValidationError[],
  parent = '',
): string[] {
  return errors.flatMap((error) => {
    const path = parent ? `${parent}.${error.property}` : error.property;

    if (error.constraints) {
      return Object.values(error.constraints).map((msg) =>
        path ? `${path}: ${msg}` : msg,
      );
    }

    if (error.children?.length) {
      return collectValidationMessages(error.children, path);
    }

    return [`${path} is invalid`];
  });
}

export function validationExceptionFactory(errors: ValidationError[]) {
  const messages = collectValidationMessages(errors);
  return new BadRequestException({
    message: messages.length === 1 ? messages[0] : 'Validation failed',
    errors: messages,
  });
}
