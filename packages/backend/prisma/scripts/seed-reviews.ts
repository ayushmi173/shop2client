/**
 * Seeds believable reviews for the demo workers.
 *
 * Creates a small pool of demo customers, one COMPLETED service request per
 * seeded review (a review must belong to a real finished job), the reviews
 * themselves and the matching report/helpful rows, then refreshes the
 * denormalised rating aggregates and job counters.
 *
 * Safe to run more than once: requests are keyed by requestNumber
 * (SR-SEED-*), reviews by serviceRequestId, and customers by phone, so a
 * second run updates nothing and adds nothing.
 *
 * Usage: npx ts-node prisma/scripts/seed-reviews.ts
 */
import {
  PrismaClient,
  UserRole,
  ReviewStatus,
  ServiceRequestStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

const CUSTOMERS = [
  { phone: '+919000010001', firstName: 'Priya', lastName: 'Sharma' },
  { phone: '+919000010002', firstName: 'Arjun', lastName: 'Mehta' },
  { phone: '+919000010003', firstName: 'Sneha', lastName: 'Iyer' },
  { phone: '+919000010004', firstName: 'Vikram', lastName: 'Nair' },
  { phone: '+919000010005', firstName: 'Ananya', lastName: 'Gupta' },
  { phone: '+919000010006', firstName: 'Rohit', lastName: 'Verma' },
];

// Ratings and copy are picked by index so reruns stay stable.
const REVIEW_POOL = [
  {
    rating: 5,
    title: 'Fast and tidy',
    comment:
      'Fixed the leaking pipe in under an hour and left the place spotless. Explained what caused it so it does not happen again.',
  },
  {
    rating: 5,
    title: 'Came on a Sunday',
    comment:
      'Diagnosed the wiring fault quickly and charged exactly what was quoted on the phone. Highly recommended.',
  },
  {
    rating: 4,
    title: 'Good work',
    comment:
      'Arrived about 20 minutes late but called ahead and finished everything properly.',
  },
  {
    rating: 4,
    title: 'Fair price',
    comment:
      'Reasonably priced and tidy. Would book again for the next repair.',
  },
  {
    rating: 4,
    title: 'Job done, finish could be better',
    comment:
      'The work was completed, though the finish on the wall could have been neater.',
  },
  {
    rating: 5,
    title: 'Explained everything',
    comment:
      'Very polite and explained what needed to be replaced before starting the job.',
  },
  {
    rating: 4,
    title: 'Took two visits',
    comment:
      'Needed two visits to fix the same problem and communication in between was slow.',
  },
  {
    rating: 4,
    title: 'Average',
    comment: 'Work was fine but the cleanup was left to me.',
  },
];

const WORKER_RESPONSE =
  'Thank you for the feedback — happy to help again anytime.';

async function main() {
  console.log('Seeding reviews...');

  const customers: Array<{ id: string }> = [];
  for (const customer of CUSTOMERS) {
    customers.push(
      await prisma.user.upsert({
        where: { phone: customer.phone },
        update: {},
        create: {
          ...customer,
          role: UserRole.USER,
          phoneVerified: true,
        },
      }),
    );
  }

  const workers = await prisma.workerProfile.findMany({
    where: {
      verificationStatus: 'VERIFIED',
      deletedAt: null,
      user: { deletedAt: null },
    },
    include: {
      user: true,
      professions: {
        include: { profession: true },
        orderBy: { isPrimary: 'desc' },
      },
    },
    orderBy: { createdAt: 'asc' },
  });

  if (workers.length === 0) {
    console.log('No verified workers found — run the main seed first.');
    return;
  }

  let requestsCreated = 0;
  let reviewsCreated = 0;
  const jobsByWorkerUserId = new Map<string, number>();

  for (const [workerIndex, worker] of workers.entries()) {
    const profession = worker.professions[0]?.profession;
    if (!profession) continue;

    const reviewCount = 1; // one review per worker => 5000+ reviews

    for (let n = 0; n < reviewCount; n++) {
      const poolIndex = (workerIndex * 3 + n) % REVIEW_POOL.length;
      const entry = REVIEW_POOL[poolIndex];
      const customer = customers[(workerIndex + n) % customers.length];
      const completedAt = new Date(
        Date.now() - (n + 1) * 9 * 24 * 60 * 60 * 1000,
      );
      const requestNumber = `SR-SEED-${workerIndex + 1}-${n + 1}`;

      const request = await prisma.serviceRequest.upsert({
        where: { requestNumber },
        update: {},
        create: {
          requestNumber,
          userId: customer.id,
          workerId: worker.userId,
          professionId: profession.id,
          title: `${profession.name} service`,
          description: `Seeded completed job used as the basis for a review of ${worker.user.firstName}.`,
          urgency: 'NORMAL',
          serviceAddress: 'Seeded demo address',
          status: ServiceRequestStatus.COMPLETED,
          acceptedAt: completedAt,
          startedAt: completedAt,
          completedAt,
          finalPrice: 250 + n * 50,
          createdAt: completedAt,
        },
      });

      const existing = await prisma.review.findUnique({
        where: { serviceRequestId: request.id },
      });

      if (existing) continue;

      // One worker gets a flagged review so moderation has something to show.
      const isFlagged = workerIndex === 1 && n === 0;

      await prisma.review.create({
        data: {
          serviceRequestId: request.id,
          authorId: customer.id,
          targetId: worker.userId,
          rating: isFlagged ? 1 : entry.rating,
          title: isFlagged ? 'Terrible' : entry.title,
          comment: isFlagged
            ? 'Absolute waste of money, do not hire this person!!!'
            : entry.comment,
          status: isFlagged ? ReviewStatus.FLAGGED : ReviewStatus.APPROVED,
          reportCount: isFlagged ? 2 : 0,
          helpfulCount: n === 0 ? 3 : n === 1 ? 1 : 0,
          isVerifiedPurchase: true,
          workerResponse: !isFlagged && n === 1 ? WORKER_RESPONSE : null,
          workerRespondedAt:
            !isFlagged && n === 1
              ? new Date(completedAt.getTime() + 86400000)
              : null,
          createdAt: new Date(completedAt.getTime() + 2 * 86400000),
          reports: isFlagged
            ? {
                create: [
                  { reporterId: customers[0].id, reason: 'Abusive language' },
                  {
                    reporterId: customers[1].id,
                    reason: 'Suspected fake review',
                  },
                ],
              }
            : undefined,
          helpfulMarks:
            n === 0
              ? {
                  create: customers
                    .filter((c) => c.id !== customer.id)
                    .slice(0, 3)
                    .map((c) => ({ userId: c.id })),
                }
              : undefined,
        },
      });

      requestsCreated++;
      reviewsCreated++;
      jobsByWorkerUserId.set(
        worker.userId,
        (jobsByWorkerUserId.get(worker.userId) || 0) + 1,
      );
    }

    // Refresh the worker's public rating cache from approved, live reviews.
    const aggregate = await prisma.review.aggregate({
      where: {
        targetId: worker.userId,
        status: ReviewStatus.APPROVED,
        deletedAt: null,
      },
      _avg: { rating: true },
      _count: { _all: true },
    });

    await prisma.workerProfile.update({
      where: { id: worker.id },
      data: {
        averageRating: Math.round((aggregate._avg.rating ?? 0) * 100) / 100,
        totalReviews: aggregate._count._all,
      },
    });

    console.log(
      `  ${worker.user.firstName} ${worker.user.lastName || ''}: ` +
        `${aggregate._count._all} published review(s), rating ${
          aggregate._avg.rating ?? 0
        }`,
    );
  }

  // Job counters advance only for the jobs this script actually created, so a
  // rerun does not inflate them.
  for (const [userId, created] of jobsByWorkerUserId) {
    await prisma.workerProfile.update({
      where: { userId },
      data: {
        completedJobs: { increment: created },
        totalJobs: { increment: created },
      },
    });
  }

  console.log(
    `Done: ${reviewsCreated} review(s) seeded, ${requestsCreated} completed job(s) created.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
