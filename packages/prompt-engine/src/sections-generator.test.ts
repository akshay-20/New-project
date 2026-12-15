import { describe, it, expect } from 'vitest'
import { SECTION_DEFINITIONS } from './sections-generator'

describe('SECTION_DEFINITIONS', () => {
  it('should have exactly 28 sections', () => {
    expect(SECTION_DEFINITIONS).toHaveLength(28)
  })

  it('should be numbered 1 through 28 sequentially', () => {
    SECTION_DEFINITIONS.forEach((section, i) => {
      expect(section.index).toBe(i + 1)
    })
  })

  it('should have no empty titles or prompts', () => {
    for (const section of SECTION_DEFINITIONS) {
      expect(section.title.trim().length).toBeGreaterThan(0)
      expect(section.prompt.trim().length).toBeGreaterThan(0)
      expect(section.key.trim().length).toBeGreaterThan(0)
    }
  })

  it('should have unique section keys', () => {
    const keys = SECTION_DEFINITIONS.map((s) => s.key)
    const unique = new Set(keys)
    expect(unique.size).toBe(SECTION_DEFINITIONS.length)
  })

  it('should have unique section indices', () => {
    const indices = SECTION_DEFINITIONS.map((s) => s.index)
    const unique = new Set(indices)
    expect(unique.size).toBe(SECTION_DEFINITIONS.length)
  })

  it('should include critical engineering sections', () => {
    const keys = SECTION_DEFINITIONS.map((s) => s.key)
    const critical = ['rollback-runbook', 'canary-rollout-plan', 'migration-scripts', 'sign-off-checklist']
    for (const key of critical) {
      expect(keys).toContain(key)
    }
  })
})
