import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { csrf } from './common/csrf';
import { assertEnv } from './common/env';
import { FilesService } from './modules/files';

async function bootstrap() {
  // .env is already loaded (ConfigModule in AppModule); refuse to boot production with weak settings.
  assertEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.setGlobalPrefix('api');
  // The default (100 kB) is too small for a legal page in two languages (see PageDto).
  app.useBodyParser('json', { limit: '2mb' });
  app.set('trust proxy', 1);
  // Every query value is one string: `?q=a&q=b` is the last one, not an array the code has to expect.
  app.set('query parser', (s: string) => Object.fromEntries(new URLSearchParams(s)));
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  // gzip JSON and other text; images are already compressed and are skipped. Most of this traffic is
  // the web app's server rendering calling the API, which hosts bill as outbound bandwidth.
  app.use(compression());
  app.use(cookieParser());
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000', credentials: true });
  app.use(csrf());
  // Public product images from disk or R2. Private files go through /api/files/private/:key.
  app.use('/uploads', app.get(FilesService).servePublic());
  await app.listen(process.env.PORT ?? 4000);
}
void bootstrap();
