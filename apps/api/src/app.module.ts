import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { InjectConnection } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerModule } from '@nestjs/throttler';
import { Connection } from 'mongoose';
import { AuthGuard, Public } from './common/auth';
import { ErrorsFilter } from './common/errors';
import { ClientThrottlerGuard } from './common/throttle';
import { DbModule } from './db/db.module';
import { AccountModule } from './modules/account';
import { AdminModule } from './modules/admin';
import { AuthModule } from './modules/auth';
import { CatalogModule } from './modules/catalog';
import { FilesModule } from './modules/files';
import { FinanceModule } from './modules/finance';
import { NotifyModule } from './modules/notify';
import { OrdersModule } from './modules/orders';

@Controller('health')
class HealthController {
  constructor(@InjectConnection() private readonly conn: Connection) {}

  @Public()
  @Get()
  check() {
    // Set by the host (Render, Railway); lets a deployment see when the new version is live.
    const commit = (process.env.RENDER_GIT_COMMIT ?? process.env.RAILWAY_GIT_COMMIT_SHA)?.slice(0, 7);
    return { status: 'ok', service: 'otd-api', commit, db: Number(this.conn.readyState) === 1 ? 'up' : 'down', time: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 300 }],
      // Test suites log in hundreds of times from one IP; never honoured in production.
      skipIf: () => process.env.THROTTLE_DISABLED === 'true' && process.env.NODE_ENV !== 'production',
    }),
    ScheduleModule.forRoot(),
    JwtModule.register({ global: true }),
    DbModule,
    NotifyModule,
    FilesModule,
    AuthModule,
    AccountModule,
    CatalogModule,
    FinanceModule,
    OrdersModule,
    AdminModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ClientThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_FILTER, useClass: ErrorsFilter },
  ],
})
export class AppModule {}
