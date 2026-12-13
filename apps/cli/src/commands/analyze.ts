import fs from 'node:fs/promises'
import path from 'node:path'
import { stdin as stdin$ } from 'node:process'
import { createInterface } from 'node:readline'
import chalk from 'chalk'
import ora from 'ora'
import { runAllPhases, generateOptions, generateSections, getProvider, DEFAULT_MODELS } from '@engineering-copilot/prompt-engine'
import type { AIProvider, PhaseResult } from '@engineering-copilot/types'

interface AnalyzeOptions {
  file?: string
  url?: string
  repoContext?: string
  provider: string
  model?: string
  output?: string
}

export async function analyzeCommand(ticket: string | undefined, options: AnalyzeOptions) {
  // ── Load ticket text ────────────────────────────────────────────
  let ticketText = ''
  let ticketUrl: string | undefined

  if (options.url) {
    ticketUrl = options.url
    // If Jira configured, attempt to fetch
    ticketText = await tryFetchJira(options.url)
    if (!ticketText) {
      ticketText = `Ticket URL: ${options.url}`
    }
  } else if (options.file) {
    ticketText = await fs.readFile(path.resolve(options.file), 'utf-8')
  } else if (ticket) {
    ticketText = ticket
  } else if (!process.stdin.isTTY) {
    // Read from stdin pipe
    ticketText = await readStdin()
  } else {
    console.error(chalk.red('Error: Provide ticket text, --file, or --url'))
    process.exit(1)
  }

  // ── Load repo context ────────────────────────────────────────────
  let repoContext: string | undefined
  if (options.repoContext) {
    repoContext = await fs.readFile(path.resolve(options.repoContext), 'utf-8')
  }

  // ── Validate provider / model ────────────────────────────────────
  const provider = options.provider as AIProvider
  const validProviders: AIProvider[] = ['anthropic', 'openai', 'google', 'ollama']
  if (!validProviders.includes(provider)) {
    console.error(chalk.red(`Unknown provider "${provider}". Choose from: ${validProviders.join(', ')}`))
    process.exit(1)
  }

  const model = options.model ?? DEFAULT_MODELS[provider]

  // Check API key
  checkApiKey(provider)

  // ── Print header ─────────────────────────────────────────────────
  console.log('\n' + chalk.bold.hex('#6366f1')('  ⚡ Engineering Copilot'))
  console.log(chalk.dim(`  10-phase analysis · ${provider}/${model}\n`))
  console.log(chalk.dim('  ' + '─'.repeat(60)) + '\n')

  // ── Run all 10 phases ─────────────────────────────────────────────
  const ctx = {
    reviewId: `cli-${Date.now()}`,
    ticketText,
    ...(ticketUrl && { ticketUrl }),
    ...(repoContext && { repoContext }),
    aiProvider: provider,
    aiModel: model,
    previousPhases: [] as PhaseResult[],
  }

  const phaseSpinners: Record<number, ReturnType<typeof ora>> = {}
  const results: PhaseResult[] = []

  const spinner = ora({ text: 'Starting analysis engine…', color: 'magenta' }).start()
  spinner.stop()

  await runAllPhases(ctx, (phase) => {
    // Clear previous spinner
    const sp = ora({
      text: chalk.dim(`Phase ${phase.phaseIndex}/10: `) + chalk.white(phase.phaseLabel),
      color: 'cyan',
    })
    phaseSpinners[phase.phaseIndex] = sp
    sp.succeed(
      chalk.green(`✓`) +
      chalk.dim(` Phase ${String(phase.phaseIndex).padStart(2, '0')}/10: `) +
      chalk.white(phase.phaseLabel) +
      (phase.completedAt && phase.startedAt
        ? chalk.dim(` (${Math.round((phase.completedAt.getTime() - phase.startedAt.getTime()) / 1000)}s)`)
        : '')
    )
    results.push(phase)
  })

  console.log('\n' + chalk.bold('  Generating implementation options…'))
  const optSpinner = ora({ text: 'Analyzing tradeoffs…', indent: 2 }).start()
  const options_ = await generateOptions(ctx, results)
  optSpinner.succeed(chalk.green(`✓`) + chalk.dim(` ${options_.length} options generated`))

  // ── Print options ─────────────────────────────────────────────────
  console.log('\n' + chalk.bold.hex('#f59e0b')('  ⚡ Implementation Options\n'))
  for (const opt of options_) {
    console.log(
      chalk.bold(`  Option ${opt.optionIndex}: ${opt.title}`) +
      chalk.dim(` [${opt.tradeoffs.effort} effort / ${opt.tradeoffs.risk} risk]`)
    )
    console.log(chalk.dim('  ' + opt.summary.slice(0, 120) + (opt.summary.length > 120 ? '…' : '')))
    console.log()
  }

  // ── Option selection ──────────────────────────────────────────────
  const selectedIndex = await promptOptionSelection(options_.length)
  const selectedOption = options_.find((o) => o.optionIndex === selectedIndex)!

  console.log('\n' + chalk.bold('  Generating 28-section Engineering Review…'))
  console.log(chalk.dim('  This may take a few minutes.\n'))

  // ── Generate sections ─────────────────────────────────────────────
  const sections: Array<{ sectionIndex: number; sectionTitle: string; aiContent: string }> = []
  for await (const section of generateSections(ctx, results, selectedOption)) {
    process.stdout.write(
      chalk.green('  ✓') +
      chalk.dim(` Section ${String(section.sectionIndex).padStart(2, '0')}/28: `) +
      chalk.white(section.sectionTitle) + '\n'
    )
    sections.push(section)
  }

  // ── Build Markdown ────────────────────────────────────────────────
  const markdown = buildMarkdown(ticketText, provider, model, sections)

  if (options.output) {
    await fs.writeFile(path.resolve(options.output), markdown, 'utf-8')
    console.log('\n' + chalk.bold.green(`  ✓ Saved to ${options.output}`))
  } else {
    console.log('\n' + chalk.bold.hex('#6366f1')('  ─── Engineering Review ───\n'))
    console.log(markdown)
  }

  console.log('\n' + chalk.dim('  Analysis complete. ') + chalk.bold.green('✓\n'))
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function checkApiKey(provider: AIProvider) {
  const keys: Partial<Record<AIProvider, string>> = {
    anthropic: 'ANTHROPIC_API_KEY',
    openai: 'OPENAI_API_KEY',
    google: 'GOOGLE_GENERATIVE_AI_API_KEY',
  }
  const envKey = keys[provider]
  if (envKey && !process.env[envKey]) {
    console.error(chalk.red(`\n  Missing ${envKey} environment variable.`))
    console.error(chalk.dim(`  Set it with: export ${envKey}="your-key"\n`))
    process.exit(1)
  }
}

async function readStdin(): Promise<string> {
  const rl = createInterface({ input: stdin$ })
  const lines: string[] = []
  for await (const line of rl) {
    lines.push(line)
  }
  return lines.join('\n')
}

async function tryFetchJira(url: string): Promise<string> {
  const jiraBase = process.env.JIRA_BASE_URL
  const jiraEmail = process.env.JIRA_EMAIL
  const jiraToken = process.env.JIRA_API_TOKEN

  if (!jiraBase || !jiraEmail || !jiraToken) return ''

  try {
    const keyMatch = url.match(/\/browse\/([A-Z]+-\d+)/i)
    if (!keyMatch) return ''
    const key = keyMatch[1]

    const auth = Buffer.from(`${jiraEmail}:${jiraToken}`).toString('base64')
    const apiUrl = `${jiraBase.replace(/\/$/, '')}/rest/api/3/issue/${key}?fields=summary,description,issuetype,status,priority`

    const { default: fetch } = await import('node-fetch')
    const res = await fetch(apiUrl, {
      headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' },
    })

    if (!res.ok) return ''
    const data = await res.json() as any
    const desc = data.fields?.description ? extractAdfText(data.fields.description) : ''
    return `# ${key}: ${data.fields?.summary ?? ''}\n\n**Type:** ${data.fields?.issuetype?.name ?? ''}\n**Status:** ${data.fields?.status?.name ?? ''}\n\n## Description\n${desc}`
  } catch {
    return ''
  }
}

function extractAdfText(adf: any): string {
  if (!adf) return ''
  let text = ''
  function walk(node: any) {
    if (!node) return
    if (node.type === 'text') text += node.text ?? ''
    if (node.type === 'paragraph' || node.type === 'heading') text += '\n\n'
    if (Array.isArray(node.content)) node.content.forEach(walk)
  }
  walk(adf)
  return text.trim()
}

async function promptOptionSelection(count: number): Promise<number> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => {
    rl.question(
      chalk.bold('\n  Select an option ') + chalk.dim(`(1–${count}): `),
      (answer) => {
        rl.close()
        const n = parseInt(answer, 10)
        if (n >= 1 && n <= count) {
          resolve(n)
        } else {
          console.error(chalk.red(`  Invalid choice. Defaulting to option 1.`))
          resolve(1)
        }
      }
    )
  })
}

function buildMarkdown(
  ticketText: string,
  provider: string,
  model: string,
  sections: Array<{ sectionIndex: number; sectionTitle: string; aiContent: string }>
): string {
  const header = `# Engineering Review

> Generated by Engineering Copilot CLI · ${new Date().toLocaleString()}  
> Provider: ${provider} / ${model}

---

`
  const sectionText = sections
    .map((s) => `## ${String(s.sectionIndex).padStart(2, '0')}. ${s.sectionTitle}\n\n${s.aiContent}`)
    .join('\n\n---\n\n')

  return header + sectionText
}
