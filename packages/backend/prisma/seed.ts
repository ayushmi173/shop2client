import {
  PrismaClient,
  UserRole,
  VerificationStatus,
  DayOfWeek,
  SubscriptionTier,
  ServiceRequestStatus,
  ReviewStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import Redis from 'ioredis';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting seed...');

  // ============================================
  // PROFESSIONS
  // ============================================
  const professions = await Promise.all([
    prisma.profession.upsert({
      where: { slug: 'plumber' },
      update: {},
      create: {
        name: 'Plumber',
        slug: 'plumber',
        description: 'Expert in fixing pipes, faucets, and water systems',
        categoryGroup: 'Home Services',
        iconUrl: '/icons/plumber.svg',
        displayOrder: 1,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'electrician' },
      update: {},
      create: {
        name: 'Electrician',
        slug: 'electrician',
        description: 'Handles electrical wiring, repairs, and installations',
        categoryGroup: 'Home Services',
        iconUrl: '/icons/electrician.svg',
        displayOrder: 2,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'carpenter' },
      update: {},
      create: {
        name: 'Carpenter',
        slug: 'carpenter',
        description: 'Woodwork, furniture repair, and custom installations',
        categoryGroup: 'Home Services',
        iconUrl: '/icons/carpenter.svg',
        displayOrder: 3,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'painter' },
      update: {},
      create: {
        name: 'Painter',
        slug: 'painter',
        description: 'Interior and exterior painting services',
        categoryGroup: 'Home Services',
        iconUrl: '/icons/painter.svg',
        displayOrder: 4,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'mechanic' },
      update: {},
      create: {
        name: 'Mechanic',
        slug: 'mechanic',
        description: 'Vehicle repair and maintenance',
        categoryGroup: 'Vehicle Services',
        iconUrl: '/icons/mechanic.svg',
        displayOrder: 5,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'maid' },
      update: {},
      create: {
        name: 'Maid / House Helper',
        slug: 'maid',
        description: 'Household cleaning and daily chores',
        categoryGroup: 'Personal Services',
        iconUrl: '/icons/maid.svg',
        displayOrder: 6,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'cook' },
      update: {},
      create: {
        name: 'Cook',
        slug: 'cook',
        description: 'Home cooking and meal preparation',
        categoryGroup: 'Personal Services',
        iconUrl: '/icons/cook.svg',
        displayOrder: 7,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'milkman' },
      update: {},
      create: {
        name: 'Milkman',
        slug: 'milkman',
        description: 'Daily milk and dairy delivery',
        categoryGroup: 'Daily Essentials',
        iconUrl: '/icons/milkman.svg',
        displayOrder: 8,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'garbage-collector' },
      update: {},
      create: {
        name: 'Garbage Collector',
        slug: 'garbage-collector',
        description: 'Waste collection and disposal',
        categoryGroup: 'Daily Essentials',
        iconUrl: '/icons/garbage.svg',
        displayOrder: 9,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'laundry' },
      update: {},
      create: {
        name: 'Laundry / Dhobi',
        slug: 'laundry',
        description: 'Clothes washing and ironing',
        categoryGroup: 'Personal Services',
        iconUrl: '/icons/laundry.svg',
        displayOrder: 10,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'gardener' },
      update: {},
      create: {
        name: 'Gardener',
        slug: 'gardener',
        description: 'Garden maintenance and landscaping',
        categoryGroup: 'Home Services',
        iconUrl: '/icons/gardener.svg',
        displayOrder: 11,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'ac-technician' },
      update: {},
      create: {
        name: 'AC Technician',
        slug: 'ac-technician',
        description: 'Air conditioner installation, repair, and servicing',
        categoryGroup: 'Home Services',
        iconUrl: '/icons/ac.svg',
        displayOrder: 12,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'driver' },
      update: {},
      create: {
        name: 'Driver',
        slug: 'driver',
        description: 'Personal or commercial driving services',
        categoryGroup: 'Transport',
        iconUrl: '/icons/driver.svg',
        displayOrder: 13,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'security-guard' },
      update: {},
      create: {
        name: 'Security Guard',
        slug: 'security-guard',
        description: 'Property and personal security',
        categoryGroup: 'Security',
        iconUrl: '/icons/security.svg',
        displayOrder: 14,
      },
    }),
    prisma.profession.upsert({
      where: { slug: 'tutor' },
      update: {},
      create: {
        name: 'Tutor',
        slug: 'tutor',
        description: 'Home tutoring and educational support',
        categoryGroup: 'Education',
        iconUrl: '/icons/tutor.svg',
        displayOrder: 15,
      },
    }),
  ]);

  console.log(`✅ Created ${professions.length} professions`);

  // ============================================
  // ADMIN USER
  // ============================================
  const passwordHash = await bcrypt.hash('Admin@123', 10);

  const adminUser = await prisma.user.upsert({
    where: { phone: '+911234567890' },
    update: {
      avatarUrl: 'https://i.pravatar.cc/300?img=68',
    },
    create: {
      phone: '+911234567890',
      phoneVerified: true,
      email: 'admin@mistripe.com',
      emailVerified: true,
      passwordHash,
      firstName: 'Admin',
      lastName: 'User',
      avatarUrl: 'https://i.pravatar.cc/300?img=68',
      role: UserRole.ADMIN,
    },
  });

  console.log(`✅ Created admin user: ${adminUser.email}`);

  // ============================================
  // SAMPLE USERS
  // ============================================
  const user1 = await prisma.user.upsert({
    where: { phone: '+919876543210' },
    update: {
      avatarUrl: 'https://i.pravatar.cc/300?img=12',
    },
    create: {
      phone: '+919876543210',
      phoneVerified: true,
      firstName: 'Rahul',
      lastName: 'Sharma',
      avatarUrl: 'https://i.pravatar.cc/300?img=12',
      role: UserRole.USER,
    },
  });

  const user2 = await prisma.user.upsert({
    where: { phone: '+919876543211' },
    update: {
      avatarUrl: 'https://i.pravatar.cc/300?img=47',
    },
    create: {
      phone: '+919876543211',
      phoneVerified: true,
      firstName: 'Priya',
      lastName: 'Patel',
      avatarUrl: 'https://i.pravatar.cc/300?img=47',
      role: UserRole.USER,
    },
  });

  // Create locations for users
  await prisma.location.upsert({
    where: { userId: user1.id },
    update: {},
    create: {
      userId: user1.id,
      latitude: 28.6139,
      longitude: 77.209,
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      postalCode: '110001',
      formattedAddress: 'Connaught Place, New Delhi, Delhi 110001',
    },
  });

  await prisma.location.upsert({
    where: { userId: user2.id },
    update: {},
    create: {
      userId: user2.id,
      latitude: 19.076,
      longitude: 72.8777,
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400001',
      formattedAddress: 'Fort, Mumbai, Maharashtra 400001',
    },
  });

  console.log(`✅ Created ${2} sample users with locations`);

  // Optional geo index sync so location search works for seeded workers.
  let redis: Redis | null = null;
  try {
    const redisUrl = process.env.REDIS_URL;
    const redisOptions = {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
    };
    const redisTls = ['true', '1', 'yes', 'on'].includes(
      (process.env.REDIS_TLS || '').trim().toLowerCase(),
    )
      ? { tls: {} }
      : {};
    redis = redisUrl
      ? new Redis(redisUrl, redisOptions)
      : new Redis({
          ...redisOptions,
          host: process.env.REDIS_HOST || 'localhost',
          port: Number(process.env.REDIS_PORT) || 6379,
          password: process.env.REDIS_PASSWORD || undefined,
          db: Number(process.env.REDIS_DB) || 0,
          ...redisTls,
        });
    redis.on('error', () => {});
    await redis.connect();
  } catch {
    console.warn('⚠️  Redis unavailable, skipping worker geo index');
    redis = null;
  }

  // ============================================
  // SAMPLE WORKERS
  // ============================================
  const firstNames = [
    'Ramesh',
    'Suresh',
    'Lakshmi',
    'Mohammed',
    'Sunita',
    'Amit',
    'Priya',
    'Rahul',
    'Neha',
    'Vikram',
    'Anjali',
    'Rohit',
    'Deepa',
    'Sanjay',
    'Kavita',
    'Arjun',
    'Meena',
    'Imran',
    'Fatima',
    'Rajesh',
    'Pooja',
    'Manoj',
    'Seema',
    'Ajay',
    'Nisha',
    'Vivek',
    'Rekha',
    'Ashok',
    'Divya',
    'Karan',
    'Sneha',
    'Tarun',
    'Pallavi',
    'Nitin',
    'Bhavna',
    'Gaurav',
    'Swati',
    'Ravi',
    'Anita',
    'Sachin',
    'Komal',
    'Pradeep',
    'Ritu',
    'Varun',
    'Shweta',
    'Mohit',
    'Isha',
    'Deepak',
    'Neha',
    'Yogesh',
  ];
  const lastNames = [
    'Kumar',
    'Sharma',
    'Devi',
    'Salim',
    'Verma',
    'Singh',
    'Patel',
    'Iyer',
    'Nair',
    'Gupta',
    'Reddy',
    'Joshi',
    'Khan',
    'Das',
    'Mehta',
    'Chopra',
    'Bose',
    'Rao',
    'Pillai',
    'Yadav',
    'Malhotra',
    'Kapoor',
    'Agarwal',
    'Bansal',
    'Chauhan',
    'Thakur',
    'Mishra',
    'Pandey',
    'Tiwari',
    'Saxena',
    'Khanna',
    'Arora',
    'Bhatia',
    'Grover',
    'Sethi',
    'Ahuja',
    'Bajaj',
    'Chawla',
    'Dua',
    'Goyal',
    'Jain',
    'Khandelwal',
    'Luthra',
    'Mahajan',
    'Nanda',
    'Oberoi',
    'Puri',
    'Rastogi',
    'Sabharwal',
    'Tandon',
  ];
  const cities = [
    { city: 'New Delhi', state: 'Delhi', lat: 28.6139, lng: 77.209 },
    { city: 'Mumbai', state: 'Maharashtra', lat: 19.076, lng: 72.8777 },
    { city: 'Bangalore', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
    { city: 'Hyderabad', state: 'Telangana', lat: 17.385, lng: 78.4867 },
    { city: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
    { city: 'Kolkata', state: 'West Bengal', lat: 22.5726, lng: 88.3639 },
    { city: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
    { city: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714 },
    { city: 'Jaipur', state: 'Rajasthan', lat: 26.9124, lng: 75.7873 },
    { city: 'Lucknow', state: 'Uttar Pradesh', lat: 26.8467, lng: 80.9462 },
    { city: 'Kanpur', state: 'Uttar Pradesh', lat: 26.4499, lng: 80.3319 },
  ];
  const professionSlugs = professions.map((p) => p.slug);
  const workerData = Array.from({ length: 5000 }, (_, i) => {
    const city = cities[i % cities.length];
    const first = firstNames[i % firstNames.length];
    const last =
      lastNames[Math.floor(i / firstNames.length) % lastNames.length];
    const slugs = [professionSlugs[i % professionSlugs.length]];
    if (i % 3 === 0 && professionSlugs.length > 1)
      slugs.push(professionSlugs[(i + 1) % professionSlugs.length]);
    const rating = Math.round((3.5 + ((i * 13) % 16) / 10) * 10) / 10;
    const completedJobs = 5 + ((i * 37) % 396);
    return {
      phone: `+9192${String(10000000 + i).slice(-8)}`,
      firstName: first,
      lastName: last,
      avatarUrl: `https://i.pravatar.cc/300?img=${(i % 70) + 1}`,
      bio: `Experienced ${slugs[0]} professional serving ${city.city} and nearby areas.`,
      experience: 1 + (i % 20),
      serviceRadius: 5 + (i % 16),
      hourlyRate: 200 + (i % 21) * 25,
      professionSlugs: slugs,
      latitude: city.lat + ((i % 200) - 100) / 10000,
      longitude: city.lng + (((i * 3) % 200) - 100) / 10000,
      city: city.city,
      rating: Math.min(5, rating),
      completedJobs,
      leaderboardOptIn: i < 5,
    };
  });

  for (const data of workerData) {
    const worker = await prisma.user.upsert({
      where: { phone: data.phone },
      update: {
        firstName: data.firstName,
        lastName: data.lastName,
        avatarUrl: data.avatarUrl,
      },
      create: {
        phone: data.phone,
        phoneVerified: true,
        firstName: data.firstName,
        lastName: data.lastName,
        avatarUrl: data.avatarUrl,
        role: UserRole.WORKER,
      },
    });

    // Create location
    await prisma.location.upsert({
      where: { userId: worker.id },
      update: {},
      create: {
        userId: worker.id,
        latitude: data.latitude,
        longitude: data.longitude,
        city: data.city,
        state: data.city === 'New Delhi' ? 'Delhi' : 'Maharashtra',
        country: 'India',
      },
    });

    // Calculate trust score: (rating * 0.6) + (completed_jobs_normalized * 0.3) + (verification * 0.1)
    const normalizedJobs = Math.min(data.completedJobs / 100, 1) * 5;
    const verificationScore = 5; // Verified
    const trustScore =
      data.rating * 0.6 + normalizedJobs * 0.3 + verificationScore * 0.1;

    // Create worker profile
    const workerProfile = await prisma.workerProfile.upsert({
      where: { userId: worker.id },
      update: { leaderboardOptIn: data.leaderboardOptIn },
      create: {
        userId: worker.id,
        bio: data.bio,
        experience: data.experience,
        serviceRadius: data.serviceRadius,
        hourlyRate: data.hourlyRate,
        verificationStatus:
          data.phone.charCodeAt(data.phone.length - 1) % 5 === 0
            ? VerificationStatus.PENDING
            : VerificationStatus.VERIFIED,
        verifiedAt:
          data.phone.charCodeAt(data.phone.length - 1) % 5 === 0
            ? null
            : new Date(),
        totalJobs: data.completedJobs + Math.floor(Math.random() * 20),
        completedJobs: data.completedJobs,
        averageRating: data.rating,
        totalReviews: Math.floor(data.completedJobs * 0.7),
        trustScore: parseFloat(trustScore.toFixed(2)),
        leaderboardOptIn: data.leaderboardOptIn,
        isAvailable: true,
        profileComplete: true,
      },
    });

    // Link professions
    for (const slug of data.professionSlugs) {
      const profession = professions.find((p) => p.slug === slug);
      if (profession) {
        await prisma.workerProfession.upsert({
          where: {
            workerId_professionId: {
              workerId: workerProfile.id,
              professionId: profession.id,
            },
          },
          update: {},
          create: {
            workerId: workerProfile.id,
            professionId: profession.id,
            isPrimary: data.professionSlugs.indexOf(slug) === 0,
            yearsExperience: data.experience,
          },
        });
      }
    }

    // Create availability slots (Mon-Sat, 9am-6pm)
    await prisma.availabilitySlot.deleteMany({
      where: { workerId: workerProfile.id },
    });

    const workDays = [
      DayOfWeek.MONDAY,
      DayOfWeek.TUESDAY,
      DayOfWeek.WEDNESDAY,
      DayOfWeek.THURSDAY,
      DayOfWeek.FRIDAY,
      DayOfWeek.SATURDAY,
    ];
    for (const day of workDays) {
      await prisma.availabilitySlot.create({
        data: {
          workerId: workerProfile.id,
          dayOfWeek: day,
          startTime: '09:00',
          endTime: '18:00',
          isActive: true,
        },
      });
    }

    // Add worker tags
    const tags = ['Reliable', 'Punctual'];
    if (data.rating >= 4.7) tags.push('Top Rated');
    if (data.completedJobs > 100) tags.push('Experienced');

    for (const tag of tags) {
      await prisma.workerTag.upsert({
        where: {
          workerId_tag: {
            workerId: workerProfile.id,
            tag,
          },
        },
        update: {},
        create: {
          workerId: workerProfile.id,
          tag,
          isAutomatic: true,
          score: data.rating,
        },
      });
    }

    // Add worker identity documents
    await prisma.workerDocument.deleteMany({
      where: { workerId: workerProfile.id },
    });
    await prisma.workerDocument.createMany({
      data: [
        {
          workerId: workerProfile.id,
          documentType: 'AADHAAR_FRONT' as any,
          documentCategory: 'IDENTITY' as any,
          documentUrl: `https://example.com/docs/${worker.id}/aadhaar-front.jpg`,
          isVerified: data.phone.charCodeAt(data.phone.length - 1) % 5 !== 0,
          verifiedAt:
            data.phone.charCodeAt(data.phone.length - 1) % 5 !== 0
              ? new Date()
              : null,
        },
        {
          workerId: workerProfile.id,
          documentType: 'SELFIE' as any,
          documentCategory: 'IDENTITY' as any,
          documentUrl: `https://example.com/docs/${worker.id}/selfie.jpg`,
          isVerified: data.phone.charCodeAt(data.phone.length - 1) % 5 !== 0,
          verifiedAt:
            data.phone.charCodeAt(data.phone.length - 1) % 5 !== 0
              ? new Date()
              : null,
        },
      ],
    });

    // Keep the Redis geo index in sync so distance/location search works.
    if (redis) {
      try {
        await redis.geoadd(
          'workers:geo',
          data.longitude,
          data.latitude,
          worker.id,
        );
      } catch {
        // Ignore geo sync failures; search falls back to DB distance filtering.
      }
    }
  }

  console.log(`✅ Created ${workerData.length} sample workers with profiles`);

  // ============================================
  // LEADERBOARD DEMO ACTIVITY
  // ============================================
  // The normal development seed opts in only five clearly synthetic workers.
  // Their completed jobs and approved reviews make all three period boards
  // usable immediately without changing real worker accounts.
  const leaderboardWorkers = workerData.slice(0, 5);
  for (const [workerIndex, data] of leaderboardWorkers.entries()) {
    const worker = await prisma.user.findUniqueOrThrow({
      where: { phone: data.phone },
    });
    const profession = professions.find(
      (item) => item.slug === data.professionSlugs[0],
    );
    if (!profession) continue;

    for (let jobIndex = 0; jobIndex < 3; jobIndex += 1) {
      const requestNumber = `SEED-LB-${workerIndex + 1}-${jobIndex + 1}`;
      const author = jobIndex % 2 === 0 ? user1 : user2;
      const completedAt = new Date();
      const serviceRequest = await prisma.serviceRequest.upsert({
        where: { requestNumber },
        update: {
          userId: author.id,
          workerId: worker.id,
          professionId: profession.id,
          status: ServiceRequestStatus.COMPLETED,
          completedAt,
        },
        create: {
          requestNumber,
          userId: author.id,
          workerId: worker.id,
          professionId: profession.id,
          title: `Demo ${profession.name.toLowerCase()} service`,
          description: 'Synthetic development fixture for leaderboard preview.',
          status: ServiceRequestStatus.COMPLETED,
          createdAt: new Date(completedAt.getTime() - 60 * 60_000),
          completedAt,
          customerConfirmedAt: completedAt,
        },
      });

      if (jobIndex < 2) {
        await prisma.review.upsert({
          where: { serviceRequestId: serviceRequest.id },
          update: {
            authorId: author.id,
            targetId: worker.id,
            rating: Math.max(
              1,
              Math.min(5, Math.round(data.rating) - jobIndex),
            ),
            status: ReviewStatus.APPROVED,
            deletedAt: null,
          },
          create: {
            serviceRequestId: serviceRequest.id,
            authorId: author.id,
            targetId: worker.id,
            rating: Math.max(
              1,
              Math.min(5, Math.round(data.rating) - jobIndex),
            ),
            title: 'Demo customer review',
            comment:
              'Synthetic development fixture; not a real customer review.',
            status: ReviewStatus.APPROVED,
            isVerifiedPurchase: true,
            moderatedAt: completedAt,
          },
        });
      }
    }
  }
  console.log(
    '✅ Added demo leaderboard bookings and reviews for 5 opted-in sample workers',
  );

  // ============================================
  // FEATURE FLAGS
  // ============================================
  await prisma.featureFlag.upsert({
    where: { name: 'monetization' },
    update: {},
    create: {
      name: 'monetization',
      description: 'Enable premium features and monetization',
      isEnabled: false,
      enabledCities: ['Mumbai', 'Delhi', 'Bangalore'],
      enabledPercent: 0,
    },
  });

  await prisma.featureFlag.upsert({
    where: { name: 'instant_booking' },
    update: {},
    create: {
      name: 'instant_booking',
      description: 'Allow instant booking without worker confirmation',
      isEnabled: true,
      enabledCities: [],
      enabledPercent: 100,
    },
  });

  await prisma.featureFlag.upsert({
    where: { name: 'ai_recommendations' },
    update: {},
    create: {
      name: 'ai_recommendations',
      description: 'AI-powered worker recommendations',
      isEnabled: false,
      enabledCities: [],
      enabledPercent: 10,
    },
  });

  console.log(`✅ Created feature flags`);

  // ============================================
  // SUBSCRIPTION PLANS
  // ============================================
  const subscriptionPlans = await Promise.all([
    prisma.subscriptionPlan.upsert({
      where: { tier: SubscriptionTier.BASIC },
      update: {},
      create: {
        tier: SubscriptionTier.BASIC,
        name: 'Basic',
        price: 1000, // ₹10/month in paise
        currency: 'INR',
        interval: 'month',
        description: 'Verified badge emphasis and slight search priority',
        features: [
          'Verified badge emphasis',
          'Slight search priority boost',
          'Profile view analytics',
        ],
        isActive: true,
      },
    }),
    prisma.subscriptionPlan.upsert({
      where: { tier: SubscriptionTier.STANDARD },
      update: {},
      create: {
        tier: SubscriptionTier.STANDARD,
        name: 'Standard',
        price: 2000, // ₹20/month in paise
        currency: 'INR',
        interval: 'month',
        description: 'Highlighted card border and featured category placement',
        features: [
          'All Basic benefits',
          'Highlighted card border in listings',
          'Featured category placement',
          'Recently active emphasis label',
        ],
        isActive: true,
      },
    }),
    prisma.subscriptionPlan.upsert({
      where: { tier: SubscriptionTier.PREMIUM },
      update: {},
      create: {
        tier: SubscriptionTier.PREMIUM,
        name: 'Premium',
        price: 5000, // ₹50/month in paise
        currency: 'INR',
        interval: 'month',
        description: 'Top search slots and home screen banner',
        features: [
          'All Standard benefits',
          'Top 3 search result slots',
          'Home screen featured banner',
          'Emphasized WhatsApp call button',
          'Instant job-request notifications',
        ],
        isActive: true,
      },
    }),
  ]);

  console.log(`✅ Created ${subscriptionPlans.length} subscription plans`);

  if (redis) {
    await redis.quit();
  }

  console.log('🎉 Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
