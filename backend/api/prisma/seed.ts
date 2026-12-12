import 'dotenv/config';
import { PrismaClient, SubscriptionDuration } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  // 1. Seed 14 Course Categories (M04)
  const categories = [
    { name: 'AI & Machine Learning', slug: 'ai-machine-learning' },
    { name: 'Data Analytics', slug: 'data-analytics' },
    { name: 'Data Science', slug: 'data-science' },
    { name: 'Machine Learning Engineering', slug: 'machine-learning-engineering' },
    { name: 'Generative AI', slug: 'generative-ai' },
    { name: 'Large Language Models', slug: 'large-language-models' },
    { name: 'Vibe Coding', slug: 'vibe-coding' },
    { name: 'DevOps', slug: 'devops' },
    { name: 'Cybersecurity', slug: 'cybersecurity' },
    { name: 'Cloud Computing', slug: 'cloud-computing' },
    { name: 'Web Development', slug: 'web-development' },
    { name: 'Backend Development', slug: 'backend-development' },
    { name: 'Full-Stack Development', slug: 'full-stack-development' },
    { name: 'Software Development', slug: 'software-development' },
  ];

  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  // 2. Seed 3-, 6-, and 10-Month Subscription Plans (M11)
  const plans = [
    {
      code: 'ASTRA_PRO_3M',
      name: 'ASTRA Pro — 3 Months',
      duration: SubscriptionDuration.THREE_MONTHS,
      durationMonths: 3,
      pricePaise: 149900,
    },
    {
      code: 'ASTRA_PRO_6M',
      name: 'ASTRA Pro — 6 Months',
      duration: SubscriptionDuration.SIX_MONTHS,
      durationMonths: 6,
      pricePaise: 249900,
    },
    {
      code: 'ASTRA_PRO_10M',
      name: 'ASTRA Pro — 10 Months',
      duration: SubscriptionDuration.TEN_MONTHS,
      durationMonths: 10,
      pricePaise: 349900,
    },
  ];

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      update: {},
      create: plan,
    });
  }

  // 3. Seed Starter Badges (M06)
  const badges = [
    { code: 'FIRST_STEP', name: 'First Step', description: 'Completed your first lesson on ASTRA', xpBonus: 50 },
    { code: 'STREAK_7', name: '7-Day Streak', description: 'Maintained a 7-day learning streak', xpBonus: 150 },
    { code: 'DIAGNOSTIC_DONE', name: 'Self-Aware Learner', description: 'Completed your initial intelligence diagnostic', xpBonus: 100 },
  ];

  for (const badge of badges) {
    await prisma.badge.upsert({
      where: { code: badge.code },
      update: {},
      create: badge,
    });
  }

  console.log('ASTRA database seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });