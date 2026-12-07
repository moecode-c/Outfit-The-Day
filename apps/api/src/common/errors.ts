import { ArgumentsHost, BadRequestException, Catch, ConflictException, HttpException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Error as MongooseError } from 'mongoose';
import { ZodError } from 'zod';

/** MongoDB's unique-index violation, also when Mongoose wraps it. */
export const isDuplicateKey = (e: unknown): boolean => (e as { code?: number } | null)?.code === 11000;

/** Database and validation errors that are the caller's doing, as the HTTP error they should be. */
export function toHttpError(e: unknown): unknown {
  if (e instanceof HttpException) return e;
  if (e instanceof MongooseError.CastError) return new BadRequestException(`Invalid ${e.path === '_id' ? 'id' : e.path}`);
  if (e instanceof MongooseError.ValidationError) return new BadRequestException('Validation failed');
  if (e instanceof ZodError) {
    return new BadRequestException({ message: 'Validation failed', errors: e.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) });
  }
  // Two requests changed the same record at once (optimisticConcurrency in schemas.ts): the first one won.
  if (e instanceof MongooseError.VersionError) return new ConflictException('This was just updated. Refresh the page and try again.');
  if (isDuplicateKey(e)) return new ConflictException('Already exists');
  return e;
}

/** Everything else still goes through Nest's default handling (logged, answered with a plain 500). */
@Catch()
export class ErrorsFilter extends BaseExceptionFilter {
  catch(e: unknown, host: ArgumentsHost) {
    super.catch(toHttpError(e), host);
  }
}
