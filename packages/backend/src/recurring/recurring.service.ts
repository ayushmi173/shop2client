import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  NotificationType,
  RecurringBooking,
  ServiceRequestStatus,
} from '@prisma/client';
import { PrismaService } from '../prisma';
import { RedisService } from '../redis';
import { NotificationsService } from '../notifications';
import { ServiceRequestsService } from '../service-requests';
import { createLogger } from '../common/logger/app-logger';
import { Trace } from '../common/logger/trace.decorator';
import { CreateRecurringDto, UpdateRecurringDto } from './dto';

const MAX_RUNS_PER_TICK = 25;
const RUN_LOCK_KEY = 'lock:recurring:run';
const RUN_LOCK_MS = 60_000;

@Injectable()
export class RecurringService {
  private readonly logger = createLogger(RecurringService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly notifications: NotificationsService,
    private readonly serviceRequests: ServiceRequestsService,
  ) {}

  /**
   * Save a repeat plan for a finished job. The plan copies the worker, trade,
   * title and address of that job, so the next run needs no new form.
   */
  @Trace('Saving a repeat job for a finished request')
  async createPlan(userId: string, dto: CreateRecurringDto) {
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id: dto.requestId, userId, deletedAt: null },
      select: {
        id: true,
        workerId: true,
        professionId: true,
        title: true,
        description: true,
        paymentMethod: true,
        verificationMode: true,
        serviceAddress: true,
        serviceLatitude: true,
        serviceLongitude: true,
        status: true,
      },
    });

    if (!request) {
      throw new NotFoundException('Service request not found');
    }
    if (request.status !== ServiceRequestStatus.COMPLETED) {
      throw new BadRequestException('Only a completed job can repeat');
    }

    const existing = await this.prisma.recurringBooking.findFirst({
      where: { sourceRequestId: request.id, isActive: true },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('This job already repeats');
    }

    const plan = await this.prisma.recurringBooking.create({
      data: {
        userId,
        workerId: request.workerId,
        professionId: request.professionId,
        sourceRequestId: request.id,
        title: request.title,
        description: request.description,
        intervalDays: dto.intervalDays,
        autoBook: dto.autoBook,
        paymentMethod: request.paymentMethod ?? 'LATER',
        verificationMode: request.verificationMode,
        serviceAddress: request.serviceAddress,
        serviceLatitude: request.serviceLatitude,
        serviceLongitude: request.serviceLongitude,
        nextRunAt: this.addDays(new Date(), dto.intervalDays),
      },
      include: { profession: { select: { id: true, name: true, slug: true } } },
    });

    this.logger.log(
      `Repeat plan ${plan.id} saved for user ${userId} every ${plan.intervalDays} days (autoBook=${plan.autoBook})`,
    );

    return this.mapPlan(plan);
  }

  @Trace('Listing the repeat jobs of the user')
  async list(userId: string) {
    const plans = await this.prisma.recurringBooking.findMany({
      where: { userId },
      orderBy: [{ isActive: 'desc' }, { nextRunAt: 'asc' }],
      include: { profession: { select: { id: true, name: true, slug: true } } },
    });

    return plans.map((plan) => this.mapPlan(plan));
  }

  @Trace('Updating a repeat job of the user')
  async update(userId: string, planId: string, dto: UpdateRecurringDto) {
    const plan = await this.prisma.recurringBooking.findFirst({
      where: { id: planId, userId },
    });
    if (!plan) {
      throw new NotFoundException('Repeat job not found');
    }

    const updated = await this.prisma.recurringBooking.update({
      where: { id: plan.id },
      data: {
        ...(dto.intervalDays !== undefined
          ? {
              intervalDays: dto.intervalDays,
              // A new interval starts from today, not from the old schedule.
              nextRunAt: this.addDays(new Date(), dto.intervalDays),
            }
          : {}),
        ...(dto.autoBook !== undefined ? { autoBook: dto.autoBook } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { profession: { select: { id: true, name: true, slug: true } } },
    });

    return this.mapPlan(updated);
  }

  @Trace('Deleting a repeat job of the user')
  async remove(userId: string, planId: string) {
    const plan = await this.prisma.recurringBooking.findFirst({
      where: { id: planId, userId },
      select: { id: true },
    });
    if (!plan) {
      throw new NotFoundException('Repeat job not found');
    }

    await this.prisma.recurringBooking.delete({ where: { id: plan.id } });
    return { success: true };
  }

  /**
   * Run every plan that is due. A Redis lock makes sure that only one API
   * instance runs the plans at a time.
   */
  @Trace('Running the repeat jobs that are due')
  async runDue() {
    const lock = await this.redis
      .getClient()
      .set(RUN_LOCK_KEY, '1', 'PX', RUN_LOCK_MS, 'NX')
      .catch(() => null);
    if (!lock) {
      return { ran: 0, skipped: true };
    }

    try {
      const due = await this.prisma.recurringBooking.findMany({
        where: { isActive: true, nextRunAt: { lte: new Date() } },
        orderBy: { nextRunAt: 'asc' },
        take: MAX_RUNS_PER_TICK,
        include: { profession: { select: { name: true } } },
      });

      for (const plan of due) {
        try {
          await this.runPlan(plan);
        } catch (error) {
          this.logger.error(
            `Repeat plan ${plan.id} failed: ${
              error instanceof Error ? error.message : String(error)
            }`,
          );
        }
      }

      if (due.length > 0) {
        this.logger.log(`Ran ${due.length} repeat plans`);
      }
      return { ran: due.length, skipped: false };
    } finally {
      await this.redis
        .getClient()
        .del(RUN_LOCK_KEY)
        .catch(() => undefined);
    }
  }

  private async runPlan(
    plan: RecurringBooking & { profession: { name: string } },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: plan.userId },
      select: {
        id: true,
        isActive: true,
        isBlocked: true,
        deletedAt: true,
        firstName: true,
      },
    });

    if (!user || !user.isActive || user.isBlocked || user.deletedAt) {
      await this.prisma.recurringBooking.update({
        where: { id: plan.id },
        data: { isActive: false },
      });
      this.logger.warn(
        `Repeat plan ${plan.id} paused: user ${plan.userId} cannot book`,
      );
      return;
    }

    let requestId = plan.lastRequestId;
    let created = false;

    if (plan.autoBook) {
      const base = {
        professionId: plan.professionId,
        title: plan.title.slice(0, 200),
        description:
          `${plan.description}\n\nRepeat booking: this job runs every ${plan.intervalDays} days.`.slice(
            0,
            2000,
          ),
        urgency: 'NORMAL' as const,
        verificationMode: plan.verificationMode,
        serviceAddress: plan.serviceAddress ?? undefined,
        serviceLatitude: plan.serviceLatitude ?? undefined,
        serviceLongitude: plan.serviceLongitude ?? undefined,
        paymentMethod:
          (plan.paymentMethod as 'ONLINE' | 'CASH' | 'LATER' | null) ?? 'LATER',
      };

      let request;
      try {
        request = await this.serviceRequests.createRequest(plan.userId, {
          ...base,
          workerId: plan.workerId ?? undefined,
        });
      } catch (error) {
        // The saved worker may have left the platform. Fall back to an open
        // request so the customer still gets service.
        if (!plan.workerId) throw error;
        this.logger.warn(
          `Repeat plan ${plan.id}: worker ${plan.workerId} is not available, broadcasting instead`,
        );
        request = await this.serviceRequests.createRequest(plan.userId, base);
      }

      requestId = request.id;
      created = true;
    }

    await this.notifications.notify({
      userId: plan.userId,
      type: NotificationType.SERVICE_REQUEST,
      title: created
        ? 'Repeat booking created'
        : 'Time for your regular service',
      message: created
        ? `We booked your regular ${plan.profession.name} job again.${
            plan.workerId ? ' The professional has been asked to confirm.' : ''
          }`
        : `Your ${plan.profession.name} job is due. Book the same professional again in one tap.`,
      data: {
        recurringId: plan.id,
        ...(requestId ? { rebookRequestId: requestId } : {}),
      },
    });

    await this.prisma.recurringBooking.update({
      where: { id: plan.id },
      data: {
        lastRunAt: new Date(),
        lastRequestId: requestId,
        runsCount: { increment: 1 },
        // Advance from the old date to keep the rhythm, but never stay in the
        // past after a long downtime.
        nextRunAt: this.nextRunAfter(plan.nextRunAt, plan.intervalDays),
      },
    });
  }

  private nextRunAfter(previousRunAt: Date, intervalDays: number): Date {
    const now = new Date();
    let next = this.addDays(previousRunAt, intervalDays);
    while (next.getTime() <= now.getTime()) {
      next = this.addDays(next, intervalDays);
    }
    return next;
  }

  private addDays(from: Date, days: number): Date {
    const next = new Date(from);
    next.setDate(next.getDate() + days);
    return next;
  }

  private mapPlan(
    plan: RecurringBooking & {
      profession: { id: string; name: string; slug: string };
    },
  ) {
    return {
      id: plan.id,
      title: plan.title,
      intervalDays: plan.intervalDays,
      autoBook: plan.autoBook,
      isActive: plan.isActive,
      nextRunAt: plan.nextRunAt,
      lastRunAt: plan.lastRunAt,
      lastRequestId: plan.lastRequestId,
      runsCount: plan.runsCount,
      workerId: plan.workerId,
      profession: plan.profession,
      serviceAddress: plan.serviceAddress,
    };
  }
}
