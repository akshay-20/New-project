import { notFound } from 'next/navigation'
import { prisma } from '@engineering-copilot/db'
import { ReviewDetailClient } from '../../review/[id]/ReviewDetailClient'

interface DemoReviewPageProps {
  params: { id: string }
}

export default async function DemoReviewPage({ params }: DemoReviewPageProps) {
  const review = await prisma.review.findUnique({
    where: { id: params.id },
    include: {
      phases: { orderBy: { phaseIndex: 'asc' } },
      options: { orderBy: { optionIndex: 'asc' } },
      sections: { orderBy: { sectionIndex: 'asc' } },
    },
  })

  if (!review?.isPublic) notFound()

  return <ReviewDetailClient review={review} demo />
}

export async function generateMetadata({ params }: DemoReviewPageProps) {
  const review = await prisma.review.findUnique({
    where: { id: params.id },
    select: { title: true, isPublic: true },
  })

  return {
    title: review?.isPublic
      ? `${review.title} — Engineering Copilot Demo`
      : 'Demo Review — Engineering Copilot',
  }
}
