import NewReviewPage from '../review/new/page'

/**
 * Public entry point for trying Engineering Copilot without signing in.
 */
export default function DemoPage() {
  return <NewReviewPage demo />
}

export const metadata = {
  title: 'Live Demo — Engineering Copilot',
  description: 'Try Engineering Copilot with no sign-in required. Paste a ticket and watch 10 analysis phases run live.',
}
