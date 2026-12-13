import { describe, it, expect, vi } from 'vitest'
import { runPhase, PHASE_INDEX, PHASE_KEY, PHASE_LABEL } from './01-context'
import type { PhaseContext } from '@engineering-copilot/types'

describe('Phase 1: Context & Scope Analysis', () => {
  const mockContext: PhaseContext = {
    reviewId: 'test-review-1',
    ticketText: 'Add rate limiting to the payments API to prevent DDoS attacks',
    aiProvider: 'anthropic',
    aiModel: 'claude-opus-4-5',
    previousPhases: [],
  }

  it('should have correct metadata', () => {
    expect(PHASE_INDEX).toBe(1)
    expect(PHASE_KEY).toBe('context')
    expect(PHASE_LABEL).toBe('Context & Scope Analysis')
  })

  it('should return a PhaseResult with expected structure', async () => {
    // Note: This requires a real API key to test fully
    // For CI/CD, mock the AI SDK or skip if no key present
    if (!process.env.ANTHROPIC_API_KEY) {
      console.log('Skipping phase test: ANTHROPIC_API_KEY not set')
      return
    }

    const result = await runPhase(mockContext)

    expect(result.phaseIndex).toBe(1)
    expect(result.phaseKey).toBe('context')
    expect(result.phaseLabel).toBe('Context & Scope Analysis')
    expect(result.status).toBe('COMPLETE')
    expect(result.content).toBeTruthy()
    expect(result.content.length).toBeGreaterThan(50)
    expect(result.startedAt).toBeInstanceOf(Date)
    expect(result.completedAt).toBeInstanceOf(Date)
  }, 30000) // 30s timeout for AI call
})
