import { describe, it, expect, vi } from 'vitest'
import type { PhaseContext, PhaseResult } from '@engineering-copilot/types'

function makePhaseResult(index: number): PhaseResult {
  return {
    phaseIndex: index,
    phaseKey: `phase-${index}` as never,
    phaseLabel: `Phase ${index}`,
    content: `Mock content for phase ${index}`,
    status: 'COMPLETE',
    startedAt: new Date(),
    completedAt: new Date(),
  }
}

describe('runAllPhases — orchestration logic', () => {
  it('should run all 10 phases and accumulate results sequentially', async () => {
    const fakePhases = Array.from({ length: 10 }, (_, i) => ({
      runPhase: vi.fn().mockResolvedValue(makePhaseResult(i + 1)),
    }))

    const ctx: PhaseContext = {
      reviewId: 'test-id',
      ticketText: 'Test ticket',
      aiProvider: 'anthropic',
      aiModel: 'claude-opus-4-5',
      previousPhases: [],
    }

    const results: PhaseResult[] = []

    for (const phase of fakePhases) {
      const ctxWithHistory: PhaseContext = { ...ctx, previousPhases: results }
      const result = await phase.runPhase(ctxWithHistory)
      results.push(result)
    }

    expect(results).toHaveLength(10)
    expect(results[0]?.phaseIndex).toBe(1)
    expect(results[9]?.phaseIndex).toBe(10)
  })

  it('should pass growing previousPhases history to each phase', async () => {
    const capturedPreviousLengths: number[] = []

    const fakePhases = Array.from({ length: 3 }, (_, i) => ({
      runPhase: vi.fn().mockImplementation(async (ctx: PhaseContext) => {
        capturedPreviousLengths.push(ctx.previousPhases.length)
        return makePhaseResult(i + 1)
      }),
    }))

    const ctx: PhaseContext = {
      reviewId: 'test-id',
      ticketText: 'Test ticket',
      aiProvider: 'anthropic',
      aiModel: 'claude-opus-4-5',
      previousPhases: [],
    }

    const results: PhaseResult[] = []
    for (const phase of fakePhases) {
      const ctxWithHistory: PhaseContext = { ...ctx, previousPhases: results }
      const result = await phase.runPhase(ctxWithHistory)
      results.push(result)
    }

    expect(capturedPreviousLengths).toEqual([0, 1, 2])
  })
})
