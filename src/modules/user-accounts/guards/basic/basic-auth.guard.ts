import { ExecutionContext, Injectable, Optional } from '@nestjs/common';
import { HttpAdapterHost, Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { DomainException } from '../../../../core/exceptions/domain-exceptions';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { DomainExceptionCode } from '../../../../core/exceptions/domain-exception-codes';

@Injectable()
export class BasicAuthGuard extends AuthGuard('basic') {
  constructor(
    private reflector: Reflector,
    @Optional() private readonly httpAdapterHost?: HttpAdapterHost,
  ) {
    super();
  }

  handleRequest(
    err: any,
    user: any,
    info: any,
    context: ExecutionContext,
    status?: any,
  ) {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    if (err || !user) {
      const response = context.switchToHttp().getResponse();
      const httpAdapter = this.httpAdapterHost?.httpAdapter;

      if (httpAdapter) {
        httpAdapter.setHeader(
          response,
          'WWW-Authenticate',
          'Basic realm="SuperAdmin"',
        );
      } else if (response?.setHeader) {
        // Фолбэк для Express или простых моков в юнит-тестах
        response.setHeader('WWW-Authenticate', 'Basic realm="SuperAdmin"');
      } else if (response?.header) {
        // Фолбэк для Fastify
        response.header('WWW-Authenticate', 'Basic realm="SuperAdmin"');
      }

      if (err) {
        throw err;
      }

      throw new DomainException({
        code: DomainExceptionCode.Unauthorized,
        message: 'Unauthorized',
      });
    }

    return user;
  }
}
