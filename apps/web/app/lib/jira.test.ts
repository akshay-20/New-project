import { describe, it, expect } from 'vitest'
import { extractJiraKey } from './jira'

describe('extractJiraKey', () => {
  it('should extract key from standard Jira Cloud URL', () => {
    expect(extractJiraKey('https://myorg.atlassian.net/browse/PROJ-123')).toBe('PROJ-123')
  })

  it('should extract key from Jira Server URL', () => {
    expect(extractJiraKey('https://jira.company.com/browse/ENG-456')).toBe('ENG-456')
  })

  it('should extract key from URL with extra path segments', () => {
    expect(extractJiraKey('https://myorg.atlassian.net/jira/software/projects/PAY/boards/browse/PAY-789')).toBe('PAY-789')
  })

  it('should return a plain ticket key as-is', () => {
    expect(extractJiraKey('PROJ-123')).toBe('PROJ-123')
    expect(extractJiraKey('ABC-1')).toBe('ABC-1')
  })

  it('should be case-insensitive for plain keys', () => {
    expect(extractJiraKey('proj-123')).toBe('proj-123')
  })

  it('should return null for a non-Jira URL', () => {
    expect(extractJiraKey('https://github.com/org/repo/issues/42')).toBeNull()
  })

  it('should return null for an empty string', () => {
    expect(extractJiraKey('')).toBeNull()
  })

  it('should return null for a URL with no issue key', () => {
    expect(extractJiraKey('https://myorg.atlassian.net/jira/projects')).toBeNull()
  })
})
