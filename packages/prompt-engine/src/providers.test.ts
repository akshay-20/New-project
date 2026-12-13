import { describe, it, expect } from 'vitest'
import { getProvider, DEFAULT_MODELS } from './providers'
import type { AIProvider } from '@engineering-copilot/types'

describe('getProvider', () => {
  it('should return a model for all supported providers', () => {
    const providers: AIProvider[] = ['anthropic', 'openai', 'google', 'ollama']
    for (const provider of providers) {
      const model = getProvider(provider, DEFAULT_MODELS[provider])
      expect(model).toBeDefined()
    }
  })

  it('should use the model string passed in', () => {
    const model = getProvider('anthropic', 'claude-sonnet-4-5')
    expect(model).toBeDefined()
  })

  it('should use Ollama without an API key', () => {
    // Ollama uses a local endpoint — no key required
    const model = getProvider('ollama', 'llama3')
    expect(model).toBeDefined()
  })
})

describe('DEFAULT_MODELS', () => {
  it('should have a default model for every provider', () => {
    const providers: AIProvider[] = ['anthropic', 'openai', 'google', 'ollama']
    for (const provider of providers) {
      expect(DEFAULT_MODELS[provider]).toBeTruthy()
    }
  })
})
