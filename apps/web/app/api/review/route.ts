import { NextRequest, NextResponse } from 'next/server'
import { auth } from '../../../auth'
import { prisma } from '@engineering-copilot/db'
import { inngest } from '../../lib/inngest'
import { fetchJiraIssue, formatJiraIssueForPrompt, extractJiraKey } from '../../lib/jira'
import { z } from 'zod'

const CreateReviewSchema = z.object({
  ticketText: z.string().min(10).optional(),
  ticketUrl: z.string().url().optional(),
  repoContext: z.string().optional(),
  aiProvider: z.enum(['anthropic', 'openai', 'google', 'ollama']).default('anthropic'),
  aiModel: z.string().default('claude-opus-4-5'),
}).refine((d) => d.ticketText || d.ticketUrl, {
  message: 'Either ticketText or ticketUrl is required',
})

export async function POST(req: NextRequest) {
  const session = await auth()

  // Support demo mode (no auth required)
  const isDemo = req.nextUrl.searchParams.get('demo') === '1'
  if (!session?.user?.id && !isDemo) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json()
  const parsed = CreateReviewSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 })
  }

  const { ticketText, ticketUrl, repoContext, aiProvider, aiModel } = parsed.data

  // If a Jira/ADO URL is given, attempt to fetch the ticket content
  let resolvedTicketText = ticketText
  let title: string

  if (ticketUrl && !resolvedTicketText) {
    // Try fetching from Jira if it looks like a Jira URL
    const isJiraUrl = /atlassian\.net|\/browse\/[A-Z]+-\d+/i.test(ticketUrl)
    if (isJiraUrl && extractJiraKey(ticketUrl)) {
      try {
        const issue = await fetchJiraIssue(ticketUrl)
        resolvedTicketText = formatJiraIssueForPrompt(issue)
        title = `${issue.key}: ${issue.summary}`
      } catch (err) {
        // Jira fetch failed — proceed with just the URL in the prompt
        console.warn('Jira fetch failed, proceeding with URL:', err instanceof Error ? err.message : err)
        resolvedTicketText = `Ticket URL: ${ticketUrl}\n\n(Could not fetch ticket content — please add Jira credentials to .env.local)`
        title = ticketUrl
      }
    } else {
      // Non-Jira URL: embed it in the text for the AI
      resolvedTicketText = `Ticket URL: ${ticketUrl}`
      title = ticketUrl
    }
  } else {
    // Derive a title from the pasted ticket text
    title = resolvedTicketText
      ? resolvedTicketText.slice(0, 80).replace(/\n/g, ' ').trim() + (resolvedTicketText.length > 80 ? '…' : '')
      : ticketUrl ?? 'Untitled Review'
  }

  let userId = session?.user?.id
  if (!userId && isDemo) {
    const demoUser = await prisma.user.upsert({
      where: { id: 'demo-user' },
      create: {
        id: 'demo-user',
        email: 'demo@engineering-copilot.local',
        name: 'Demo User',
        provider: 'demo',
      },
      update: {},
    })
    userId = demoUser.id
  }

  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const review = await prisma.review.create({
    data: {
      userId,
      title,
      ...(resolvedTicketText !== undefined && { ticketText: resolvedTicketText }),
      ...(ticketUrl !== undefined && { ticketUrl }),
      ...(repoContext !== undefined && { repoContext }),
      aiProvider,
      aiModel,
      isPublic: isDemo,
      status: 'ANALYZING',
    },
  })


  // Kick off background job
  await inngest.send({
    name: 'review/analyze',
    data: { reviewId: review.id },
  })

  return NextResponse.json({ reviewId: review.id }, { status: 201 })
}

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const reviews = await prisma.review.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: 'desc' },
    take: 20,
  })

  return NextResponse.json(reviews)
}
