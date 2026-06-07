import { PrismaClient } from '@prisma/client'
import { seedPolicyRules } from '@/lib/policy/rules'

const prisma = new PrismaClient()

async function main() {
  if (process.env.NODE_ENV === 'development') {
    console.log('Seeding database...')
  }

  // Seed policy rules
  await seedPolicyRules()

  // Create a sample client and application for testing
  const sampleClient = await prisma.client.create({
    data: {
      firstName: 'Applicant',
      lastName: 'Example',
      email: 'null',
      phone: 'null',
      postcode: 'POSTCODE_PLACEHOLDER'
    }
  })

  const sampleApplication = await prisma.application.create({
    data: {
      clientId: sampleClient.id,
      residenceYears: 1.8, // Nearly 2 years
      familyConnection: 'None reported',
      workConnection: 'No permanent work',
      currentPostcode: 'POSTCODE_PLACEHOLDER',
      localAuthority: 'Example Local Authority',
      circumstances: 'Currently living in overcrowded accommodation'
    }
  })

  if (process.env.NODE_ENV === 'development') {
    console.log('Database seeded successfully')
    console.log(`Created sample client id: ${sampleClient.id}`)
    console.log(`Created sample application: ${sampleApplication.id}`)
  }
}

main()
  .catch((e) => {
    console.error('Error seeding database:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
