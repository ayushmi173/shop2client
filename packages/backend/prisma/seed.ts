import { PrismaClient, UserRole, VerificationStatus, DayOfWeek, SubscriptionTier } from '@prisma/client';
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
      longitude: 77.2090,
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
      latitude: 19.0760,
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
    redis = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined,
      db: Number(process.env.REDIS_DB) || 0,
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null,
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
  const workerData = [
    {
      phone: '+919111111111',
      firstName: 'Ramesh',
      lastName: 'Kumar',
      avatarUrl: 'https://i.pravatar.cc/300?img=33',
      bio: 'Experienced plumber with 10+ years in residential and commercial plumbing',
      experience: 10,
      serviceRadius: 8,
      hourlyRate: 300,
      professionSlugs: ['plumber'],
      latitude: 28.6280,
      longitude: 77.2183,
      city: 'New Delhi',
      rating: 4.7,
      completedJobs: 156,
    },
    {
      phone: '+919111111112',
      firstName: 'Suresh',
      lastName: 'Electricals',
      avatarUrl: 'https://i.pravatar.cc/300?img=52',
      bio: 'Certified electrician specializing in home wiring and appliance repair',
      experience: 8,
      serviceRadius: 10,
      hourlyRate: 350,
      professionSlugs: ['electrician', 'ac-technician'],
      latitude: 28.5672,
      longitude: 77.2100,
      city: 'New Delhi',
      rating: 4.8,
      completedJobs: 234,
    },
    {
      phone: '+919111111113',
      firstName: 'Lakshmi',
      lastName: 'Devi',
      avatarUrl: 'https://i.pravatar.cc/300?img=45',
      bio: 'Reliable house helper with experience in cooking and cleaning',
      experience: 5,
      serviceRadius: 5,
      hourlyRate: 200,
      professionSlugs: ['maid', 'cook'],
      latitude: 28.6350,
      longitude: 77.2250,
      city: 'New Delhi',
      rating: 4.9,
      completedJobs: 89,
    },
    {
      phone: '+919111111114',
      firstName: 'Mohammed',
      lastName: 'Salim',
      avatarUrl: 'https://i.pravatar.cc/300?img=14',
      bio: 'Expert mechanic for all types of two-wheelers and four-wheelers',
      experience: 15,
      serviceRadius: 12,
      hourlyRate: 400,
      professionSlugs: ['mechanic'],
      latitude: 19.0820,
      longitude: 72.8810,
      city: 'Mumbai',
      rating: 4.6,
      completedJobs: 312,
    },
    {
      phone: '+919111111115',
      firstName: 'Sunita',
      lastName: 'Verma',
      avatarUrl: 'https://i.pravatar.cc/300?img=49',
      bio: 'Professional painter with expertise in interior and exterior painting',
      experience: 7,
      serviceRadius: 15,
      hourlyRate: 350,
      professionSlugs: ['painter'],
      latitude: 19.0720,
      longitude: 72.8650,
      city: 'Mumbai',
      rating: 4.5,
      completedJobs: 78,
    },
  ];

  for (const data of workerData) {
    const worker = await prisma.user.upsert({
      where: { phone: data.phone },
      update: {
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
    const trustScore = (data.rating * 0.6) + (normalizedJobs * 0.3) + (verificationScore * 0.1);

    // Create worker profile
    const workerProfile = await prisma.workerProfile.upsert({
      where: { userId: worker.id },
      update: {},
      create: {
        userId: worker.id,
        bio: data.bio,
        experience: data.experience,
        serviceRadius: data.serviceRadius,
        hourlyRate: data.hourlyRate,
        verificationStatus: VerificationStatus.VERIFIED,
        verifiedAt: new Date(),
        totalJobs: data.completedJobs + Math.floor(Math.random() * 20),
        completedJobs: data.completedJobs,
        averageRating: data.rating,
        totalReviews: Math.floor(data.completedJobs * 0.7),
        trustScore: parseFloat(trustScore.toFixed(2)),
        isAvailable: true,
        profileComplete: true,
      },
    });

    // Link professions
    for (const slug of data.professionSlugs) {
      const profession = professions.find(p => p.slug === slug);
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

    const workDays = [DayOfWeek.MONDAY, DayOfWeek.TUESDAY, DayOfWeek.WEDNESDAY, DayOfWeek.THURSDAY, DayOfWeek.FRIDAY, DayOfWeek.SATURDAY];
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

    // Keep the Redis geo index in sync so distance/location search works.
    if (redis) {
      try {
        await redis.geoadd('workers:geo', data.longitude, data.latitude, worker.id);
      } catch {
        // Ignore geo sync failures; search falls back to DB distance filtering.
      }
    }
  }

  console.log(`✅ Created ${workerData.length} sample workers with profiles`);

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
