import {
  Injectable,
  OnApplicationBootstrap,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ENV } from '../config';
import { createLogger } from '../common/logger/app-logger';
import { startTimer } from '../common/logger/timer';
import { runWithBackgroundContext } from '../common/context/request-context';
import { RecurringService } from './recurring.service';

const DEFAULT_TICK_MS = 15 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 30 * 1000;

/**
 * Checks the due repeat jobs on a timer. Set RECURRING_JOBS_ENABLED=false to
 * turn it off, for example on a web-only deployment.
 */
@Injectable()
export class RecurringScheduler
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = createLogger(RecurringScheduler.name);
  private timer?: NodeJS.Timeout;
  private firstRun?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly recurring: RecurringService,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap() {
    if (this.config.get(ENV.RECURRING_JOBS_ENABLED, 'true') === 'false') {
      this.logger.log('Repeat job scheduler is turned off');
      return;
    }

    const configured = Number(this.config.get(ENV.RECURRING_TICK_MS));
    const tickMs =
      Number.isFinite(configured) && configured >= 60_000
        ? configured
        : DEFAULT_TICK_MS;

    this.firstRun = setTimeout(() => void this.tick(), FIRST_RUN_DELAY_MS);
    this.timer = setInterval(() => void this.tick(), tickMs);
    this.firstRun.unref?.();
    this.timer.unref?.();
    this.logger.info('Repeat job scheduler started', {
      event: 'scheduler.started',
      tickMs,
      tickSeconds: Math.round(tickMs / 1000),
      firstRunDelayMs: FIRST_RUN_DELAY_MS,
    });
  }

  onModuleDestroy() {
    if (this.firstRun) clearTimeout(this.firstRun);
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.running) {
      this.logger.debug(
        'Skipping repeat job tick; previous run is still active',
        {
          event: 'scheduler.skipped',
        },
      );
      return;
    }

    this.running = true;

    await runWithBackgroundContext({ jobName: 'recurring-due' }, async () => {
      const timer = startTimer();
      this.logger.debug('Repeat job tick started', {
        event: 'scheduler.tick.start',
      });
      try {
        await this.recurring.runDue();
        this.logger.info('Repeat job tick finished', {
          event: 'scheduler.tick.success',
          durationMs: Math.round(timer.elapsed() * 100) / 100,
        });
      } catch (error) {
        this.logger.error('Repeat job tick failed', error, {
          event: 'scheduler.tick.failed',
          durationMs: Math.round(timer.elapsed() * 100) / 100,
        });
      } finally {
        this.running = false;
      }
    });
  }
}
